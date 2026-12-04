// Mangeoire : caméra de la gamelle et deux servos (remplir, vider), pilotés par une petite page web.
// Carte Freenove ESP32-S3 WROOM CAM. Broches caméra : celles de l'exemple CameraWebServer de Freenove.
#include <Arduino.h>
#include <WiFiManager.h>
#include <WebServer.h>
#include <ESPmDNS.h>
#include "esp_camera.h"
#include "page.h"

static const char *HOSTNAME = "mangeoire";

static WebServer server(80);

static bool sensorHasJpeg = true;

// --- Servos -------------------------------------------------------------------------------------

static const int SERVO_COUNT = 2;
static const int SERVO_PIN[SERVO_COUNT] = {1, 2};
// Canaux LEDC 2 et 4 : le canal 0 et le timer 0 sont pris par l'horloge de la caméra.
static const int SERVO_CHANNEL[SERVO_COUNT] = {2, 4};
static const int PULSE_MIN_US = 500;   // 0 degré
static const int PULSE_MAX_US = 2400;  // 180 degrés

// Le plus petit pas du signal : 14 bits sur 20 ms, soit 20000 / 16383 = 1,22 µs (environ 0,11 degré). Le servo 2 se règle en pas, pas en degrés.
static const int STEP_MIN = PULSE_MIN_US * 16383L / 20000;  // 0 degré (410)
static const int STEP_MAX = PULSE_MAX_US * 16383L / 20000;  // 180 degrés (1966)

// Servo 2 : position de repos (au démarrage et après le va-et-vient) et amplitude du va-et-vient, en pas du signal.
static const int REST_STEP = 1238;
static const int SHAKE_AMPLITUDE = 100;
static const int SHAKE_COUNT = 5;
// Va-et-vient lent : 25 ms par pas, soit 5 s pour aller d'un côté à l'autre (200 pas).
static const unsigned long SLOW_MS_PER_STEP = 25;
static const unsigned long SHAKE_PAUSE_MS = 1000;  // une seconde de pause de chaque côté (et avant la coupure du signal)

static void servoMoveStep(int i, int step) {
  ledcWrite(SERVO_CHANNEL[i], constrain(step, STEP_MIN, STEP_MAX));
}
static void servoMove(int i, float degrees) {
  degrees = constrain(degrees, 0.0f, 180.0f);
  float us = PULSE_MIN_US + (PULSE_MAX_US - PULSE_MIN_US) * degrees / 180.0f;
  servoMoveStep(i, static_cast<int>(us * 16383.0f / 20000.0f + 0.5f));
}

static void servoSetup() {
  for (int i = 0; i < SERVO_COUNT; i++) {
    ledcSetup(SERVO_CHANNEL[i], 50, 14);
    ledcAttachPin(SERVO_PIN[i], SERVO_CHANNEL[i]);
    ledcWrite(SERVO_CHANNEL[i], 0);
  }
  servoMoveStep(1, REST_STEP);  // le servo 2 prend sa position de repos et la garde
}

// /servo?n=1&deg=90  (n = 1 ou 2, deg = 0 à 180)  ou  /servo?n=2&step=1188  (step = 410 à 1966, un pas de signal, le plus petit réglage possible)
static void handleServo() {
  if (!server.hasArg("n") || !(server.hasArg("deg") || server.hasArg("step"))) {
    server.send(400, "text/plain", "n et deg ou step");
    return;
  }
  int n = server.arg("n").toInt();
  if (server.hasArg("step")) {
    int step = server.arg("step").toInt();
    if (n < 1 || n > SERVO_COUNT || step < STEP_MIN || step > STEP_MAX) {
      server.send(400, "text/plain", "n 1-2, step 410-1966");
      return;
    }
    servoMoveStep(n - 1, step);
    server.send(200, "text/plain", String(step));
    return;
  }
  float deg = server.arg("deg").toFloat();
  if (n < 1 || n > SERVO_COUNT || deg < 0 || deg > 180) {
    server.send(400, "text/plain", "n 1-2, deg 0-180");
    return;
  }
  servoMove(n - 1, deg);
  server.send(200, "text/plain", String(deg, 0));
}

// Va-et-vient lent : le servo traverse pas à pas (5 s d'un côté à l'autre), 1 s de pause à chaque bout, 5 allers-retours, retour au repos, signal coupé.
static void slowSweep(int from, int to) {
  int dir = to > from ? 1 : -1;
  for (int step = from; step != to; step += dir) {
    servoMoveStep(1, step + dir);
    delay(SLOW_MS_PER_STEP);
  }
}

static void slowShake() {
  int top = REST_STEP + SHAKE_AMPLITUDE;
  int bottom = REST_STEP - SHAKE_AMPLITUDE;
  slowSweep(REST_STEP, top);
  delay(SHAKE_PAUSE_MS);
  for (int k = 0; k < SHAKE_COUNT; k++) {
    slowSweep(top, bottom);
    delay(SHAKE_PAUSE_MS);
    slowSweep(bottom, top);
    delay(SHAKE_PAUSE_MS);
  }
  slowSweep(top, REST_STEP);
  delay(SHAKE_PAUSE_MS);
  ledcWrite(SERVO_CHANNEL[1], 0);
}

// /shake?n=2 : le servo va à repos + 100, repos - 100, 5 fois, puis revient au repos et le signal est coupé (bloque le serveur environ 11 s).
static void handleShake() {
  int n = server.arg("n").toInt();
  if (n != 2) {
    server.send(400, "text/plain", "n 2");
    return;
  }
  if (server.hasArg("slow")) {  // /shake?n=2&slow=1 : la version lente (environ 70 s)
    slowShake();
    server.send(200, "text/plain", String(REST_STEP));
    return;
  }
  for (int k = 0; k < SHAKE_COUNT; k++) {
    servoMoveStep(1, REST_STEP + SHAKE_AMPLITUDE);
    delay(SHAKE_PAUSE_MS);
    servoMoveStep(1, REST_STEP - SHAKE_AMPLITUDE);
    delay(SHAKE_PAUSE_MS);
  }
  servoMoveStep(1, REST_STEP);
  delay(SHAKE_PAUSE_MS);
  ledcWrite(SERVO_CHANNEL[1], 0);  // le servo a fini : on coupe le signal, il ne bourdonne plus
  server.send(200, "text/plain", String(REST_STEP));
}

// --- Caméra -------------------------------------------------------------------------------------

static camera_config_t baseConfig() {
  camera_config_t c = {};
  c.ledc_channel = LEDC_CHANNEL_0;
  c.ledc_timer = LEDC_TIMER_0;
  c.pin_d0 = 11;
  c.pin_d1 = 9;
  c.pin_d2 = 8;
  c.pin_d3 = 10;
  c.pin_d4 = 12;
  c.pin_d5 = 18;
  c.pin_d6 = 17;
  c.pin_d7 = 16;
  c.pin_xclk = 15;
  c.pin_pclk = 13;
  c.pin_vsync = 6;
  c.pin_href = 7;
  c.pin_sccb_sda = 4;
  c.pin_sccb_scl = 5;
  c.pin_pwdn = -1;
  c.pin_reset = -1;
  c.xclk_freq_hz = 20000000;
  c.jpeg_quality = 12;
  c.fb_location = CAMERA_FB_IN_PSRAM;
  c.grab_mode = CAMERA_GRAB_LATEST;
  return c;
}

// Capteur avec JPEG (OV2640, OV5640) sinon image brute RGB565 compressée par la carte (GC0308 de cette carte).
static bool initCamera() {
  camera_config_t c = baseConfig();
  c.pixel_format = PIXFORMAT_JPEG;
  c.frame_size = FRAMESIZE_UXGA;
  c.fb_count = 2;
  if (esp_camera_init(&c) == ESP_OK) {
    sensorHasJpeg = true;
    return true;
  }
  c = baseConfig();
  c.pixel_format = PIXFORMAT_RGB565;
  c.frame_size = FRAMESIZE_QVGA;
  c.fb_count = 2;
  c.xclk_freq_hz = 10000000;
  sensorHasJpeg = false;
  if (esp_camera_init(&c) != ESP_OK) return false;
  Serial.printf("capteur PID=0x%04x, sans JPEG : compression par la carte\n", esp_camera_sensor_get()->id.PID);
  return true;
}

// Rend une image JPEG (à libérer avec free si own). Le tampon caméra est rendu avant l'envoi :
// le garder pendant l'envoi bloque la carte.
static bool grabJpeg(uint8_t **jpg, size_t *len, bool *own, int quality) {
  camera_fb_t *fb = esp_camera_fb_get();
  if (!fb) return false;
  if (sensorHasJpeg) {
    // Copie : le tampon est rendu tout de suite.
    *jpg = static_cast<uint8_t *>(ps_malloc(fb->len));
    if (*jpg) memcpy(*jpg, fb->buf, fb->len);
    *len = fb->len;
    *own = true;
    esp_camera_fb_return(fb);
    return *jpg != nullptr;
  }
  *jpg = nullptr;
  *len = 0;
  *own = true;
  bool ok = frame2jpg(fb, quality, jpg, len);
  esp_camera_fb_return(fb);
  return ok;
}

// Le WiFi lit mal dans la PSRAM : l'image passe par la mémoire normale avant l'envoi.
static void handleCapture() {
  uint8_t *jpg = nullptr;
  size_t len = 0;
  bool own = false;
  if (!grabJpeg(&jpg, &len, &own, 80)) {
    server.send(503, "text/plain", "camera");
    return;
  }
  String body;
  if (body.reserve(len)) {
    body.concat(reinterpret_cast<const char *>(jpg), len);
    server.sendHeader("Cache-Control", "no-store");
    server.send(200, "image/jpeg", body);
  } else {
    server.send(507, "text/plain", "memoire");
  }
  if (own) free(jpg);
}

// Flux MJPEG. Bloque la carte tant qu'un client le regarde : la page d'accueil utilise /capture à la place.
static void handleStream() {
  WiFiClient client = server.client();
  client.print("HTTP/1.1 200 OK\r\nContent-Type: multipart/x-mixed-replace; boundary=frame\r\nCache-Control: no-store\r\n\r\n");
  while (client.connected()) {
    uint8_t *jpg = nullptr;
    size_t len = 0;
    bool own = false;
    if (!grabJpeg(&jpg, &len, &own, 70)) break;
    String body;
    body.reserve(len);
    body.concat(reinterpret_cast<const char *>(jpg), len);
    if (own) free(jpg);
    client.printf("--frame\r\nContent-Type: image/jpeg\r\nContent-Length: %u\r\n\r\n", static_cast<unsigned>(len));
    client.write(reinterpret_cast<const uint8_t *>(body.c_str()), len);
    client.print("\r\n");
    delay(1);
  }
}

// --- Démarrage ----------------------------------------------------------------------------------

void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("\nmangeoire : demarrage");
  Serial.printf("PSRAM : %u octets\n", ESP.getPsramSize());

  servoSetup();

  if (!initCamera()) {
    Serial.println("camera : echec init (PSRAM OPI ? nappe ?)");
  } else {
    Serial.println("camera : OK");
  }

  WiFi.setHostname(HOSTNAME);
  WiFiManager wm;
  wm.setConfigPortalTimeout(300);
  if (!wm.autoConnect("mangeoire-setup")) {
    ESP.restart();
  }
  WiFi.setSleep(false);
  Serial.print("WiFi OK, IP : ");
  Serial.println(WiFi.localIP());
  MDNS.begin(HOSTNAME);

  server.on("/", []() { server.send_P(200, "text/html", PAGE); });
  server.on("/capture", handleCapture);
  server.on("/stream", handleStream);
  server.on("/servo", handleServo);
  server.on("/shake", handleShake);
  server.begin();
}

void loop() {
  server.handleClient();
}
