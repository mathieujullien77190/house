import { acUnit, contactSensor, espBoard, espCamera, freebox, googleMini, hueBridge, hueBulb, hueSpot, miniPc, poeSwitch, smartphone, smartPlug, tvPlayer, zigbeeKey, type BulbShape, chromecast, laptop, monitor, pcTower } from '../../builders/devices'
import { color, entry, flagOf, hexOf, select, textOf, toggle } from './params'
import type { Entry } from './types'

const connected = entry('Domotique')

/** Les appareils connectés de la maison, chacun seul. */
export const CONNECTED: Entry[] = [
  connected('bulb', 'Ampoule Hue', [select('shape', 'Modèle', [['e27', 'Boule E27'], ['candle', 'Flamme'], ['gu10', 'Spot GU10']]), color('color', 'Couleur de la lumière', 0xffd9a0), toggle('on', 'Allumée', true)], (v) =>
    hueBulb({ shape: textOf(v, 'shape') as BulbShape, color: hexOf(v, 'color'), on: flagOf(v, 'on') }),
  ),
  connected('spot', 'Spot Hue plat', [color('color', 'Couleur de la lumière', 0xffd9a0), toggle('on', 'Allumé', true)], (v) => hueSpot({ color: hexOf(v, 'color'), on: flagOf(v, 'on') })),
  connected('bridge', 'Pont Hue', [], hueBridge),
  connected('contact', 'Détecteur d’ouverture', [color('color', 'Boîtier', 0xd4d7da)], (v) => contactSensor({ color: hexOf(v, 'color') })),
  connected('zigbee', 'Clé Zigbee', [], zigbeeKey),
  connected('plug', 'Prise connectée', [], smartPlug),
  connected('tower', 'Tour de PC', [], pcTower),
  connected('monitor', 'Écran', [], monitor),
  connected('laptop', 'Ordinateur portable', [], laptop),
  connected('chromecast', 'Chromecast', [], chromecast),
  connected('freebox', 'Box internet', [], freebox),
  connected('player', 'Box de la télé', [], tvPlayer),
  connected('minipc', 'Mini PC', [], miniPc),
  connected('switch', 'Switch PoE', [], poeSwitch),
  connected('esp32', 'Carte ESP32', [toggle('antenna', 'Antenne radio', true)], (v) => espBoard({ antenna: flagOf(v, 'antenna') })),
  connected('espcam', 'Caméra du salon (ESP32)', [], espCamera),
  connected('speaker', 'Enceinte Google Home', [color('color', 'Tissu', 0x9a9da1)], (v) => googleMini({ color: hexOf(v, 'color') })),
  connected('aircon', 'Clim (unité intérieure)', [], acUnit),
  connected('phone', 'Téléphone', [], smartphone),
]
