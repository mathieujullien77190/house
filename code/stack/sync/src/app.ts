// L'assemblage de House Sync : ouvre la base, branche les modules, démarre la page, le journal Hue et le polling.
// Tout ce qui touche au système (environnement, réseau, horloge, arrêt du processus) est passé en paramètre : index.ts donne les vrais,
// les essais donnent des faux.
import { mkdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { createClips } from './clips.ts'
import { loadConfig } from './config.ts'
import { messageOf, type Context, type Fetch } from './context.ts'
import { createControl } from './control.ts'
import { initDatabase } from './database.ts'
import { createEvents } from './events.ts'
import { createFeederCamera, createFeederTable } from './feederCamera.ts'
import { createHueLog } from './hueLog.ts'
import { apiTargetOf, createPage, createPageServer } from './page.ts'
import { createPoller } from './poll.ts'
import { createScanLog } from './scanLog.ts'
import { createRecorder } from './recorder.ts'
import { createSettings } from './settings.ts'
import { createSnapshots } from './snapshots.ts'
import { createWeather, WEATHER_POLL_MS } from './weather.ts'
import { createAcEnergy, createAcEnergyTable } from './acEnergy.ts'
import { createCameraEnergy, createCameraEnergyTable } from './cameraEnergy.ts'
import { createTemperatureLog, createTemperatureTable } from './temperatureLog.ts'
import { createLampEnergy, createLampEnergyTable } from './lampEnergy.ts'
import { createLiveSeries } from './liveSeries.ts'
import { createMachineEnergy, createMachineEnergyTable } from './machineEnergy.ts'
import { createDeskEnergy, createFridgeEnergy, createHeatingMeter, createRackEnergy, createTvEnergy, createWasherEnergy } from './rackEnergy.ts'
import { createHeatingSamples, HEATING_SAMPLE_MS } from './heatingSamples.ts'
import { createHeatingLogTable } from './heatingLog.ts'
import { createShutterLogTable } from './shutterLog.ts'
import { createOpeningLogTable } from './openingLog.ts'
import { createHouseStateTable, migrateHouseState } from './houseState.ts'
import { createBoxTables, createBoxWatcher, migrateBoxFiles, WATCH_INTERVAL_MS } from './boxWatcher.ts'
import { createSunsetLights } from './sunsetLights.ts'
import type { ApiTarget } from './power.ts'

export interface AppDeps {
  env: NodeJS.ProcessEnv
  fetch: Fetch
  /** L'heure, en millisecondes depuis 1970. */
  now: () => number
  log: (message: string) => void
  /** Ferme le processus (après l'arrêt propre). */
  exit: (code: number) => void
}

const STOP_WAIT_MS = 5000

/** Démarre House Sync ; rend de quoi l'arrêter proprement. */
export const startApp = async (deps: AppDeps) => {
  const config = loadConfig(deps.env)
  mkdirSync(config.dataDir, { recursive: true })
  const db = new DatabaseSync(`${config.dataDir}/events.db`)
  // L'API écrit parfois (actions de l'utilisateur) : attendre son tour plutôt qu'échouer.
  db.exec('PRAGMA busy_timeout = 5000')
  initDatabase(db, config.dataDir, deps.now)
  const settings = createSettings(db, config, deps.now)
  const ctx: Context = { db, config, settings, fetch: deps.fetch, now: deps.now, log: deps.log }

  // Le journal des lampes Hue : l'écoute du flux d'événements du pont, gardée dans la table hue_events (hueLog.ts).
  // Il lui faut l'adresse du pont et sa clé d'application (HUE_BRIDGE_IP et HUE_APP_KEY) ; sans l'une, il reste inactif.
  const hueLog = createHueLog(db, { address: config.hueAddress, key: config.hueKey, log: deps.log, now: deps.now })
  // Les réglages de l'application (clé, valeur). La table guest_visits de l'ancienne page invité publique (supprimée le 30 nov 2026) reste dans la base, plus lue ni écrite.
  db.exec('CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
  createHeatingLogTable(db)
  createShutterLogTable(db)
  createOpeningLogTable(db)
  createBoxTables(db)
  createHouseStateTable(db)
  const adopted = migrateHouseState(db, config.houseDir, Math.floor(deps.now() / 1000), { servos: config.servosFile })
  if (adopted > 0) deps.log(`Maison : ${adopted} document(s) repris des anciens fichiers de House API`)
  const migrated = migrateBoxFiles(db, config.boxKnownFile, config.boxGuestsFile)
  if (migrated > 0) deps.log(`Box : ${migrated} ligne(s) reprise(s) des anciens fichiers de House API`)
  createCameraEnergyTable(db)
  createLampEnergyTable(db)
  createMachineEnergyTable(db)
  createAcEnergyTable(db)
  createTemperatureTable(db)
  createFeederTable(db)

  const rec = createRecorder(ctx)
  const clips = createClips(ctx, rec)
  const events = createEvents(ctx, rec, clips)
  // L'adresse et la clé de House API (lues à chaque appel).
  const apiTarget = (): ApiTarget | null => apiTargetOf(config)
  const control = createControl(ctx)
  const snapshots = createSnapshots(ctx, rec)
  // La caméra du salon : inscrite à chaque tour de polling (à la suite des caméras de l'enregistreur), mouvement mesuré chaque seconde quand la maison est vide.
  const feeder = createFeederCamera(ctx)
  feeder.register()
  const feederTimer = setInterval(() => void feeder.tick(), 1_000)
  const cameraEnergy = createCameraEnergy(ctx, apiTarget)
  const lampEnergy = createLampEnergy(ctx, apiTarget)
  const machineEnergy = createMachineEnergy(ctx)
  const acEnergy = createAcEnergy(ctx, apiTarget)
  const rackEnergy = createRackEnergy(ctx, apiTarget)
  const fridgeEnergy = createFridgeEnergy(ctx, apiTarget)
  const deskEnergy = createDeskEnergy(ctx, apiTarget, lampEnergy.current)
  const washerEnergy = createWasherEnergy(ctx, apiTarget)
  const tvEnergy = createTvEnergy(ctx, apiTarget)
  const heatingMeter = createHeatingMeter(ctx, apiTarget)
  const heatingSamples = createHeatingSamples(ctx, apiTarget)
  const heatingSamplesTimer = setInterval(() => void heatingSamples.sample(), HEATING_SAMPLE_MS)
  const temperatures = createTemperatureLog(ctx, apiTarget)
  const poller = createPoller(ctx, { rec, events, clips, control, snapshots, scanLog: createScanLog(ctx) })
  // Les images toutes les 5, 10 ou 15 s : un minuteur à part (chaque seconde, pour tomber à une seconde près), car le tour de polling est de 30 s.
  const snapshotTimer = setInterval(() => void snapshots.again(), 1_000)
  // La pluie, pour le mode pluie automatique des caméras : la météo chez soi, relue toutes les 10 minutes.
  const weather = createWeather(ctx)
  void weather.poll()
  const weatherTimer = setInterval(() => void weather.poll(), WEATHER_POLL_MS)
  const sunset = createSunsetLights(ctx, apiTarget)
  // La vue « Instant » du graphique : la dernière puissance de chaque source, gardée une heure en mémoire.
  const liveSeries = createLiveSeries({ cameras: cameraEnergy.current, lamps: lampEnergy.current, machine: machineEnergy.current, ac: acEnergy.current, rack: rackEnergy.current, fridge: fridgeEnergy.current, desk: deskEnergy.current, washer: washerEnergy.current, tv: tvEnergy.current, heating: heatingMeter.current }, ctx.now)
  const page = createPage(ctx, { live: liveSeries.read, hueLog, resetLiveFpsCheck: control.resetLiveFpsCheck, watts: { cameras: cameraEnergy.current, lamps: lampEnergy.current, machine: machineEnergy.current, cameraOn: cameraEnergy.currentOn, lampOn: lampEnergy.currentOn, ac: acEnergy.current, acOn: acEnergy.currentOn, acNames: acEnergy.names, rack: rackEnergy.current, fridge: fridgeEnergy.current, desk: deskEnergy.current, washer: washerEnergy.current, tv: tvEnergy.current, heating: heatingMeter.current }, sunsetNext: sunset.next })

  // La surveillance de la box : les appareils connus et invités, leurs connexions (via GET /box de House API).
  const boxWatcher = createBoxWatcher(ctx, apiTarget)
  void boxWatcher.poll()
  const boxTimer = setInterval(() => void boxWatcher.poll(), WATCH_INTERVAL_MS)

  const { server, secure } = createPageServer(config, page.handlePage)
  server.listen(config.pagePort, () => deps.log(`Page de House Sync en ${secure ? 'HTTPS' : 'HTTP'} sur le port ${config.pagePort}`))

  // L'énergie des caméras (estimation) : un relevé de la puissance PoE par minute.
  // Celle des lampes Hue (la puissance estimée par House API), celle du mini PC (le processeur seul) et celle des pompes à chaleur (la puissance dite par chaque unité) suivent le même rythme.
  // Les points « Instant » sont pris une fois tous les relevés du tour terminés.
  const sampleEnergy = (): void => {
    void Promise.allSettled([cameraEnergy.sample(), lampEnergy.sample(), machineEnergy.sample(), acEnergy.sample(), rackEnergy.sample(), fridgeEnergy.sample(), deskEnergy.sample(), washerEnergy.sample(), tvEnergy.sample(), heatingMeter.sample()]).then(liveSeries.record)
    void temperatures.sample()
  }
  sampleEnergy()
  const energyTimer = setInterval(sampleEnergy, 60_000)

  // L'allumage des lampes au coucher du soleil : un tour par minute (l'heure prévue, une fois par jour).
  void sunset.tick()
  const sunsetTimer = setInterval(() => void sunset.tick(), 60_000)

  // ---- Le polling ----
  deps.log(`House Sync démarré (${config.dataDir}/events.db, toutes les ${config.intervalMs / 1000} s)`)
  hueLog.start()
  await poller.poll()
  const timer = setInterval(poller.poll, config.intervalMs)

  const stop = async (): Promise<void> => {
    poller.stop()
    clearInterval(timer)
    clearInterval(snapshotTimer)
    clearInterval(feederTimer)
    clearInterval(weatherTimer)
    clearInterval(boxTimer)
    clearInterval(energyTimer)
    clearInterval(heatingSamplesTimer)
    clearInterval(sunsetTimer)
    hueLog.stop()
    server.closeAllConnections()
    server.close()
    // Le tour de polling en cours finit avant la fermeture de la base (sinon ses écritures échouent).
    for (let waited = 0; poller.isBusy() && waited < STOP_WAIT_MS; waited += 100) await new Promise((done) => setTimeout(done, 100))
    db.close()
    deps.exit(0)
  }
  return { stop, server, db, poller, page }
}

/** Une promesse rejetée oubliée est notée dans le journal : elle ne tue pas House Sync. */
export const unhandledRejectionMessage = (reason: unknown): string => `Erreur non gérée : ${messageOf(reason)}`
