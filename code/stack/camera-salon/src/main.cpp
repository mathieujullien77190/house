// Caméra du salon (carte de l'ancien projet de mangeoire), sans servo. Carte Freenove ESP32-S3 WROOM CAM. Broches caméra : celles de l'exemple CameraWebServer de Freenove.
//  - port 80 : `/` (une image qui se rafraîchit), `/capture` (une image JPEG), `/diff` (le changement de l'image depuis le dernier appel : la détection de mouvement de House Sync).
//  - port 81 : `/stream`, le flux MJPEG (un client à la fois : go2rtc), dans sa propre tâche, qui ne bloque jamais le port 80.
#include <Arduino.h>
#include <WiFiManager.h>
#include <WebServer.h>
#include <ESPmDNS.h>
#include "esp_camera.h"

static const char *HOSTNAME = "camera-salon";

static WebServer server(80);

// Le jeton d'accès (`?k=<jeton>`), mis dans le firmware à la compilation (variable d'environnement `CAMERA_SALON_TOKEN`, voir platformio.ini) : sans lui, aucune page ni flux n'est servi.
#ifndef ACCESS_TOKEN
#error "ACCESS_TOKEN manquant : definir CAMERA_SALON_TOKEN avant de compiler"
#endif
static bool tokenOk(const String &given) {
  const String expected = ACCESS_TOKEN;
  if (given.length() != expected.length()) return false;
  uint8_t diff = 0;
  for (size_t i = 0; i < expected.length(); i++) diff |= given[i] ^ expected[i];
  return diff == 0;
}
/** Refuse (401) une demande sans le bon jeton. */
static bool authorized() {
  if (tokenOk(server.arg("k"))) return true;
  server.send(401, "text/plain", "jeton");
  return false;
}
static WiFiServer streamServer(81);
static SemaphoreHandle_t cameraLock;

static bool sensorHasJpeg = true;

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

// Rend une image JPEG (à libérer avec free). Le tampon caméra est rendu avant l'envoi : le garder pendant l'envoi bloque la carte.
static bool grabJpeg(uint8_t **jpg, size_t *len, int quality) {
  xSemaphoreTake(cameraLock, portMAX_DELAY);
  camera_fb_t *fb = esp_camera_fb_get();
  bool ok = false;
  if (fb) {
    if (sensorHasJpeg) {
      *jpg = static_cast<uint8_t *>(ps_malloc(fb->len));
      if (*jpg) memcpy(*jpg, fb->buf, fb->len);
      *len = fb->len;
      ok = *jpg != nullptr;
    } else {
      *jpg = nullptr;
      *len = 0;
      ok = frame2jpg(fb, quality, jpg, len);
    }
    esp_camera_fb_return(fb);
  }
  xSemaphoreGive(cameraLock);
  return ok;
}

// --- Port 80 ------------------------------------------------------------------------------------

static const char PAGE[] PROGMEM =
    "<!doctype html><meta name=viewport content='width=device-width,initial-scale=1'><title>Salon</title>"
    "<body style='margin:0;background:#111'><img id=i style='width:100%'>"
    "<script>const i=document.getElementById('i');const f=()=>{i.onload=()=>setTimeout(f,300);i.onerror=()=>setTimeout(f,2000);i.src='/capture?'+Date.now()};f()</script>";

// Le WiFi lit mal dans la PSRAM : l'image passe par la mémoire normale avant l'envoi.
static void handleCapture() {
  uint8_t *jpg = nullptr;
  size_t len = 0;
  if (!grabJpeg(&jpg, &len, 80)) {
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
  free(jpg);
}

// /diff?px=20 : la part de l'image (0 à 1) qui a changé depuis le dernier appel. L'image est réduite à 80 x 60 en niveaux de gris (un point sur quatre),
// un point compte comme changé quand son niveau varie de plus de `px` (1 à 255, 20 par défaut). Le premier appel rend 0. Sans capteur RGB565 : 501.
static const int DIFF_W = 80;
static const int DIFF_H = 60;
static uint8_t previousGray[DIFF_W * DIFF_H];
static bool hasPrevious = false;

static void handleDiff() {
  if (sensorHasJpeg) {
    server.send(501, "text/plain", "capteur JPEG");
    return;
  }
  int px = server.hasArg("px") ? constrain(server.arg("px").toInt(), 1, 255) : 20;
  xSemaphoreTake(cameraLock, portMAX_DELAY);
  camera_fb_t *fb = esp_camera_fb_get();
  if (!fb) {
    xSemaphoreGive(cameraLock);
    server.send(503, "text/plain", "camera");
    return;
  }
  const int stepX = fb->width / DIFF_W;
  const int stepY = fb->height / DIFF_H;
  int changed = 0;
  for (int y = 0; y < DIFF_H; y++) {
    for (int x = 0; x < DIFF_W; x++) {
      const uint8_t *p = fb->buf + 2 * ((y * stepY) * fb->width + x * stepX);
      // Niveau de gris du point RGB565 (octet de poids fort en premier) : 30 % rouge, 59 % vert, 11 % bleu.
      const uint16_t v = (static_cast<uint16_t>(p[0]) << 8) | p[1];
      const uint8_t gray = ((((v >> 11) & 31) << 3) * 30 + (((v >> 5) & 63) << 2) * 59 + ((v & 31) << 3) * 11) / 100;
      if (hasPrevious && abs(static_cast<int>(gray) - previousGray[y * DIFF_W + x]) > px) changed++;
      previousGray[y * DIFF_W + x] = gray;
    }
  }
  const bool first = !hasPrevious;
  hasPrevious = true;
  esp_camera_fb_return(fb);
  xSemaphoreGive(cameraLock);
  server.sendHeader("Cache-Control", "no-store");
  server.send(200, "application/json", String("{\"changed\":") + String(first ? 0.0f : static_cast<float>(changed) / (DIFF_W * DIFF_H), 4) + "}");
}

// --- Port 81 : le flux MJPEG, dans sa propre tâche ------------------------------------------------

static void streamTask(void *) {
  for (;;) {
    WiFiClient client = streamServer.available();
    if (!client) {
      vTaskDelay(pdMS_TO_TICKS(50));
      continue;
    }
    client.setNoDelay(true);
    // On lit la première ligne de la requête (le chemin ne compte pas : le port 81 ne sert que le flux) ; sans le bon jeton, 401.
    unsigned long begin = millis();
    while (client.connected() && millis() - begin < 1000 && client.available() == 0) vTaskDelay(pdMS_TO_TICKS(5));
    String line = client.readStringUntil('\n');
    while (client.available()) client.read();
    const int at = line.indexOf("k=");
    String given = "";
    if (at >= 0) {
      const int end = line.indexOf(' ', at);
      given = line.substring(at + 2, end < 0 ? line.length() : end);
      const int amp = given.indexOf('&');
      if (amp >= 0) given = given.substring(0, amp);
    }
    if (!tokenOk(given)) {
      client.print("HTTP/1.1 401 Unauthorized\r\nContent-Length: 0\r\n\r\n");
      client.stop();
      continue;
    }
    client.print("HTTP/1.1 200 OK\r\nContent-Type: multipart/x-mixed-replace; boundary=frame\r\nCache-Control: no-store\r\n\r\n");
    while (client.connected()) {
      uint8_t *jpg = nullptr;
      size_t len = 0;
      if (!grabJpeg(&jpg, &len, 60)) {
        vTaskDelay(pdMS_TO_TICKS(100));
        continue;
      }
      client.printf("--frame\r\nContent-Type: image/jpeg\r\nContent-Length: %u\r\n\r\n", static_cast<unsigned>(len));
      const size_t sent = client.write(jpg, len);
      client.print("\r\n");
      free(jpg);
      if (sent != len) break;
      vTaskDelay(pdMS_TO_TICKS(1));
    }
    client.stop();
  }
}

// --- Démarrage ----------------------------------------------------------------------------------

void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("\ncamera-salon : demarrage");
  Serial.printf("PSRAM : %u octets\n", ESP.getPsramSize());

  cameraLock = xSemaphoreCreateMutex();
  if (!initCamera()) {
    Serial.println("camera : echec init (PSRAM OPI ? nappe ?)");
  } else {
    Serial.println("camera : OK");
  }

  WiFi.setHostname(HOSTNAME);
  WiFiManager wm;
  wm.setConfigPortalTimeout(300);
  if (!wm.autoConnect("camera-salon-setup")) {
    ESP.restart();
  }
  WiFi.setSleep(false);
  Serial.print("WiFi OK, IP : ");
  Serial.println(WiFi.localIP());
  MDNS.begin(HOSTNAME);

  server.on("/", []() {
    if (authorized()) server.send_P(200, "text/html", PAGE);
  });
  server.on("/capture", []() {
    if (authorized()) handleCapture();
  });
  server.on("/diff", []() {
    if (authorized()) handleDiff();
  });
  server.begin();
  streamServer.begin();
  xTaskCreate(streamTask, "stream", 8192, nullptr, 1, nullptr);
}

void loop() {
  server.handleClient();
}
