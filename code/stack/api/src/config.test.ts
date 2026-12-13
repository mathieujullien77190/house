import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { loadConfig, parseAcUnits, parseCameraZooms, parseShutters } from './config.ts'
import { withTempDir } from './testing/helpers.ts'

test('sans clé ou avec une clé trop courte, la configuration est refusée', () => {
  assert.throws(() => loadConfig({}), /API_KEY/)
  assert.throws(() => loadConfig({ API_KEY: '1234567' }), /API_KEY/)
})

test('les valeurs par défaut', () => {
  const config = loadConfig({ API_KEY: '12345678' })
  assert.equal(config.port, 8080)
  assert.equal(config.webDir, resolve('./web'))
  assert.equal(config.dataDir, resolve('./data'))
  assert.equal(config.stateDir, resolve('./state'))
  assert.deepEqual(config.go2rtcUrls, ['http://go2rtc:1984'])
  assert.equal(config.feederToken, '')
  assert.equal(config.switchPoe, null)
  assert.equal(config.hue, null)
  assert.equal(config.plug, null)
  assert.equal(config.freebox, null)
  assert.deepEqual(
    config.shutters.map((shutter) => shutter.id),
    ['1', '2', '3', '4'],
  )
  // par défaut, tous les volets ont l'action automatique ; sans ESP32, c'est la simulation
  assert.deepEqual(config.shuttersAuto, ['1', '2', '3', '4'])
  assert.equal(config.shuttersEspUrl, null)
  assert.deepEqual(config.shuttersServo, [2, 5, 6])
  assert.equal(config.syncUrl, '')
  assert.equal(config.syncServername, 'localhost')
  assert.equal(config.plugMotionSensor, 'motion interieur')
  assert.equal(config.plugTemperatureSensor, 'motion interieur')
  assert.deepEqual(config.housePosition, { latitude: 48.52, longitude: 2.64 })
  assert.equal(config.recorderUrl, null)
  assert.equal(config.tls, null)
  assert.equal(config.caCert, '')
})

test('toutes les variables renseignées', async () => {
  await withTempDir((dir) => {
    const cert = join(dir, 'c.pem')
    const key = join(dir, 'k.pem')
    writeFileSync(cert, 'c')
    writeFileSync(key, 'k')
    const config = loadConfig({
      API_KEY: '12345678',
      PORT: '9000',
      WEB_DIR: 'w',
      DATA_DIR: 'd',
      STATE_DIR: 's',
      GO2RTC_URLS: 'http://a:1984/, http://b:1984,,',
      SWITCH_PASSWORD: 'pw',
      SWITCH_URL: 'http://sw',
      SWITCH_USER: 'root',
      SWITCH_PORTS: 'cam1:3, cam2 : 4,bad:9,sans-port,:5,x:0',
      SWITCH2_URL: 'http://sw2',
      SWITCH2_USER: 'root2',
      SWITCH2_PASSWORD: 'pw2',
      SWITCH2_PORTS: 'cam3:1,bad:9',
      SWITCH2_FINGERPRINT: 'AB:CD',
      HUE_BRIDGE_IP: '1.2.3.4',
      HUE_APP_KEY: 'abc',
      FREEBOX_APP_TOKEN: 'jeton',
      PLUG_MOTION_SENSOR: 'autre',
      SHUTTERS: '5:Cave, 6 : Grenier ,mal',
      SHUTTERS_AUTO: ' 6, ,5',
      SHUTTERS_ESP_URL: 'http://esp//',
      PLUG_HOST: '192.168.1.200',
      PLUG_PORT: '1234',
      RECORDER_URL: 'http://motion:8080//',
      TLS_CERT: cert,
      TLS_KEY: key,
      CA_CERT: 'ca.pem',
    })
    assert.equal(config.port, 9000)
    assert.equal(config.webDir, resolve('w'))
    assert.deepEqual(config.go2rtcUrls, ['http://a:1984', 'http://b:1984'])
    assert.equal(loadConfig({ API_KEY: '12345678', FEEDER_TOKEN: 'jeton' }).feederToken, 'jeton')
    assert.deepEqual(config.switchPoe, { url: 'http://sw', user: 'root', password: 'pw', ports: { cam1: 3, cam2: 4 } })
    assert.deepEqual(config.switchPoe2, { url: 'http://sw2', user: 'root2', password: 'pw2', ports: { cam3: 1 }, fingerprint: 'AB:CD' })
    assert.deepEqual(config.hue, { url: 'http://1.2.3.4', key: 'abc' })
    assert.deepEqual(config.freebox, { url: 'http://mafreebox.freebox.fr', appId: 'fr.house.home', appToken: 'jeton' })
    const custom = loadConfig({ API_KEY: '12345678', FREEBOX_APP_TOKEN: ' t ', FREEBOX_URL: 'http://box', FREEBOX_APP_ID: 'mon.app' })
    assert.deepEqual(custom.freebox, { url: 'http://box', appId: 'mon.app', appToken: 't' })
    assert.deepEqual(config.shutters, [
      { id: '5', name: 'Cave', shadeId: 5 },
      { id: '6', name: 'Grenier', shadeId: 6 },
    ])
    // le temps de fermeture est facultatif ; zéro ne compte pas
    assert.deepEqual(parseShutters('1:Cuisine:19,2:Salon:0,3:Porte'), [
      { id: '1', name: 'Cuisine', shadeId: 1, closeSeconds: 19 },
      { id: '2', name: 'Salon', shadeId: 2 },
      { id: '3', name: 'Porte', shadeId: 3 },
    ])
    assert.deepEqual(config.shuttersAuto, ['6', '5'])
    assert.equal(config.shuttersEspUrl, 'http://esp')
    const servo = loadConfig({ API_KEY: '12345678', SHUTTERS_SERVO: '3, x,0,4.5,7', SYNC_URL: 'https://sync:8081//', SYNC_SERVERNAME: 'maison' })
    assert.deepEqual(servo.shuttersServo, [3, 7])
    assert.equal(servo.syncUrl, 'https://sync:8081')
    assert.equal(servo.syncServername, 'maison')
    // SHUTTERS_AUTO absent : tous les volets configurés
    assert.deepEqual(loadConfig({ API_KEY: '12345678', SHUTTERS: '7:A,8:B' }).shuttersAuto, ['7', '8'])
    assert.equal(config.plugMotionSensor, 'autre')
    // sans PLUG_TEMPERATURE_SENSOR, le détecteur du mouvement donne aussi la température
    assert.equal(config.plugTemperatureSensor, 'autre')
    assert.equal(loadConfig({ API_KEY: '12345678', PLUG_MOTION_SENSOR: 'a', PLUG_TEMPERATURE_SENSOR: 'b', HOUSE_LATITUDE: '10', HOUSE_LONGITUDE: '20' }).plugTemperatureSensor, 'b')
    assert.deepEqual(loadConfig({ API_KEY: '12345678', HOUSE_LATITUDE: '10', HOUSE_LONGITUDE: '20' }).housePosition, { latitude: 10, longitude: 20 })
    assert.deepEqual(config.plug, { host: '192.168.1.200', port: 1234, tapo: null })
    assert.equal(config.rackPlug, null)
    assert.equal(config.recorderUrl, 'http://motion:8080')
    assert.deepEqual(config.tls, { cert, key })
    assert.equal(config.caCert, 'ca.pem')
  })
})

test('GO2RTC_URL, le switch par défaut, la prise par défaut, un certificat absent', () => {
  const config = loadConfig({
    API_KEY: '12345678',
    GO2RTC_URL: 'http://solo:1984',
    SWITCH_PASSWORD: 'pw',
    PLUG_HOST: 'h',
    TLS_CERT: '/inexistant/c.pem',
    TLS_KEY: '/inexistant/k.pem',
  })
  assert.deepEqual(config.go2rtcUrls, ['http://solo:1984'])
  assert.deepEqual(config.switchPoe, { url: 'http://192.168.1.33', user: 'admin', password: 'pw', ports: {} })
  assert.deepEqual(config.plug, { host: 'h', port: 9999, tapo: null })
  assert.equal(config.tls, null)
})

test('les prises Tapo : celle de la baie avec TAPO_HOST et le compte, celle du chauffage avec PLUG_TYPE=tapo et le compte', () => {
  const account = { TAPO_EMAIL: 'moi@exemple.fr', TAPO_PASSWORD: 'secret' }
  const config = loadConfig({ API_KEY: '12345678', PLUG_HOST: 'h', PLUG_TYPE: 'tapo', TAPO_HOST: 'baie', ...account })
  assert.deepEqual(config.plug, { host: 'h', port: 9999, tapo: { email: 'moi@exemple.fr', password: 'secret' } })
  assert.deepEqual(config.rackPlug, { host: 'baie', email: 'moi@exemple.fr', password: 'secret' })
  // sans PLUG_TYPE=tapo, la prise du chauffage reste une Kasa ; sans compte complet, pas de Tapo
  assert.equal(loadConfig({ API_KEY: '12345678', PLUG_HOST: 'h', ...account }).plug?.tapo, null)
  assert.equal(loadConfig({ API_KEY: '12345678', PLUG_HOST: 'h', PLUG_TYPE: 'tapo', TAPO_EMAIL: 'a' }).plug?.tapo, null)
  assert.equal(loadConfig({ API_KEY: '12345678', PLUG_HOST: 'h', PLUG_TYPE: 'tapo', TAPO_PASSWORD: 'b' }).plug?.tapo, null)
  assert.equal(loadConfig({ API_KEY: '12345678', ...account }).rackPlug, null)
  assert.equal(loadConfig({ API_KEY: '12345678', TAPO_HOST: 'baie', TAPO_EMAIL: 'a' }).rackPlug, null)
  assert.equal(loadConfig({ API_KEY: '12345678', TAPO_HOST: 'baie', TAPO_PASSWORD: 'b' }).rackPlug, null)
})

test('le deuxième switch : facultatif, il lui faut une adresse et un mot de passe, l’utilisateur par défaut est admin', () => {
  assert.equal(loadConfig({ API_KEY: '12345678' }).switchPoe2, null)
  assert.equal(loadConfig({ API_KEY: '12345678', SWITCH2_PASSWORD: 'pw' }).switchPoe2, null)
  assert.equal(loadConfig({ API_KEY: '12345678', SWITCH2_URL: 'http://sw2' }).switchPoe2, null)
  assert.deepEqual(loadConfig({ API_KEY: '12345678', SWITCH2_URL: 'http://sw2', SWITCH2_PASSWORD: 'pw' }).switchPoe2, {
    url: 'http://sw2',
    user: 'admin',
    password: 'pw',
    ports: {},
    fingerprint: '',
  })
})

test('un certificat sans sa clé ne suffit pas', () => {
  assert.equal(loadConfig({ API_KEY: '12345678', TLS_CERT: 'seul.pem' }).tls, null)
})

test('par défaut, l’environnement du processus est lu', () => {
  const before = process.env.API_KEY
  process.env.API_KEY = 'processus-key'
  try {
    assert.equal(loadConfig().apiKey, 'processus-key')
  } finally {
    if (before === undefined) delete process.env.API_KEY
    else process.env.API_KEY = before
  }
})

test('parseShutters : numéro:nom, une entrée mal écrite est ignorée', () => {
  assert.deepEqual(parseShutters('1:Salon, 2 : Chambre ,x:Non,3:'), [
    { id: '1', name: 'Salon', shadeId: 1 },
    { id: '2', name: 'Chambre', shadeId: 2 },
  ])
  assert.deepEqual(parseShutters(''), [])
})

test('parseAcUnits : id:nom:adresse, une entrée mal écrite est ignorée', () => {
  assert.deepEqual(parseAcUnits('salon:Salon:192.168.1.130, chambre : Chambre invité : 192.168.1.6 ,x:Non:nom,y:Pas'), [
    { id: 'salon', name: 'Salon', host: '192.168.1.130' },
    { id: 'chambre', name: 'Chambre invité', host: '192.168.1.6' },
  ])
  assert.deepEqual(parseAcUnits(''), [])
  assert.deepEqual(loadConfig({ API_KEY: '12345678', AC_UNITS: 'a:A:1.2.3.4' }).acUnits, [{ id: 'a', name: 'A', host: '1.2.3.4' }])
})

test('CAMERA_ZOOMS : nom:numéro, adresse et compte pris dans CAMERA<n>_*, entrée incomplète ignorée', () => {
  const env = { CAMERA7_IP: ' 10.0.0.7 ', CAMERA7_USER: 'zoom', CAMERA7_PASSWORD: 'p7', CAMERA8_IP: '10.0.0.8', CAMERA8_PASSWORD: 'p8', CAMERA5_IP: '10.0.0.5', CAMERA6_PASSWORD: 'p6' }
  assert.deepEqual(parseCameraZooms('pommier:7, portail : 8 ,sans-mdp:5,sans-ip:6,absente:9,faux,autre:x', env), [
    { camera: 'pommier', host: '10.0.0.7', user: 'zoom', password: 'p7' },
    { camera: 'portail', host: '10.0.0.8', user: 'admin', password: 'p8' },
  ])
  assert.deepEqual(loadConfig({ API_KEY: '12345678' }).cameraZooms, [])
  assert.deepEqual(loadConfig({ API_KEY: '12345678', ...env }).cameraZooms.map((zoom) => zoom.camera), ['pommier', 'portail'])
  assert.deepEqual(loadConfig({ API_KEY: '12345678', ...env, CAMERA_ZOOMS: 'entree:8' }).cameraZooms, [{ camera: 'entree', host: '10.0.0.8', user: 'admin', password: 'p8' }])
  assert.deepEqual(loadConfig({ API_KEY: '12345678', ...env, CAMERA_ZOOMS: '' }).cameraZooms, [])
})


test('CAMERA_SPOTLIGHTS : même écriture que CAMERA_ZOOMS, « pommier » et « potager » par défaut', () => {
  const env = { CAMERA5_IP: '10.0.0.5', CAMERA5_PASSWORD: 'p5', CAMERA7_IP: '10.0.0.7', CAMERA7_PASSWORD: 'p7' }
  assert.deepEqual(loadConfig({ API_KEY: '12345678' }).cameraSpotlights, [])
  assert.deepEqual(loadConfig({ API_KEY: '12345678', ...env }).cameraSpotlights, [
    { camera: 'pommier', host: '10.0.0.7', user: 'admin', password: 'p7' },
    { camera: 'potager', host: '10.0.0.5', user: 'admin', password: 'p5' },
  ])
  assert.deepEqual(loadConfig({ API_KEY: '12345678', ...env, CAMERA_SPOTLIGHTS: 'none' }).cameraSpotlights, [])
})

test('la prise du frigo : FRIDGE_HOST avec le compte Tapo', () => {
  const account = { TAPO_EMAIL: 'moi@exemple.fr', TAPO_PASSWORD: 'secret' }
  assert.deepEqual(loadConfig({ API_KEY: '12345678', FRIDGE_HOST: 'frigo', ...account }).fridgePlug, { host: 'frigo', email: 'moi@exemple.fr', password: 'secret' })
  assert.equal(loadConfig({ API_KEY: '12345678', ...account }).fridgePlug, null)
  assert.equal(loadConfig({ API_KEY: '12345678', FRIDGE_HOST: 'frigo', TAPO_EMAIL: 'a' }).fridgePlug, null)
  assert.equal(loadConfig({ API_KEY: '12345678', FRIDGE_HOST: 'frigo', TAPO_PASSWORD: 'b' }).fridgePlug, null)
})

test('enceinte des alarmes : ALARM_HOST et CAST_MEDIA_HOST en IPv4, sinon éteinte ; même port que la télé', () => {
  const key = { API_KEY: '12345678' }
  const both = { ...key, ALARM_HOST: ' 192.168.1.50 ', CAST_MEDIA_HOST: '192.168.1.139' }
  assert.deepEqual(loadConfig(both).alarm, { host: '192.168.1.50', mediaHost: '192.168.1.139', mediaPort: 8083 })
  assert.equal(loadConfig({ ...both, CAST_PORT: '9099' }).alarm?.mediaPort, 9099)
  assert.equal(loadConfig(key).alarm, null)
  assert.equal(loadConfig({ ...key, ALARM_HOST: '192.168.1.50' }).alarm, null)
  assert.equal(loadConfig({ ...both, ALARM_HOST: 'enceinte' }).alarm, null)
  assert.equal(loadConfig({ ...both, CAST_MEDIA_HOST: 'mini.local' }).alarm, null)
})

test('la télé : deux adresses IPv4, sinon éteinte ; port 8083 par défaut', () => {
  const key = { API_KEY: '12345678' }
  const both = { ...key, CAST_HOST: ' 192.168.1.97 ', CAST_MEDIA_HOST: '192.168.1.139' }
  assert.deepEqual(loadConfig(both).cast, { host: '192.168.1.97', mediaHost: '192.168.1.139', mediaPort: 8083 })
  assert.equal(loadConfig({ ...both, CAST_PORT: '9099' }).cast?.mediaPort, 9099)
  assert.equal(loadConfig(key).cast, null)
  assert.equal(loadConfig({ ...key, CAST_HOST: '192.168.1.97' }).cast, null)
  assert.equal(loadConfig({ ...both, CAST_MEDIA_HOST: 'mini.local' }).cast, null)
  assert.equal(loadConfig({ ...both, CAST_HOST: 'chromecast' }).cast, null)
})

test('les prises du bureau et du lave-linge : DESK_HOST et WASHER_HOST avec le compte Tapo', () => {
  const account = { TAPO_EMAIL: 'moi@exemple.fr', TAPO_PASSWORD: 'secret' }
  const expected = (host: string) => ({ host, email: 'moi@exemple.fr', password: 'secret' })
  assert.deepEqual(loadConfig({ API_KEY: '12345678', DESK_HOST: 'bureau', WASHER_HOST: 'lave', ...account }).deskPlug, expected('bureau'))
  assert.deepEqual(loadConfig({ API_KEY: '12345678', DESK_HOST: 'bureau', WASHER_HOST: 'lave', ...account }).washerPlug, expected('lave'))
  assert.equal(loadConfig({ API_KEY: '12345678', ...account }).deskPlug, null)
  assert.equal(loadConfig({ API_KEY: '12345678', ...account }).washerPlug, null)
})

test('le bot Telegram demande le jeton et la conversation ; le courtier Zigbee est vide par défaut', () => {
  const defaults = loadConfig({ API_KEY: '12345678' })
  assert.deepEqual([defaults.telegram, defaults.mqttUrl], [null, ''])
  assert.equal(loadConfig({ API_KEY: '12345678', TELEGRAM_BOT_TOKEN: 't' }).telegram, null)
  const config = loadConfig({ API_KEY: '12345678', TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: '42', MQTT_URL: 'mqtt://mosquitto:1883' })
  assert.deepEqual(config.telegram, { token: 't', chatId: '42' })
  assert.equal(config.mqttUrl, 'mqtt://mosquitto:1883')
})
