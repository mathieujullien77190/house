// La règle « pompe à chaleur du salon selon le dehors » (onglet Automatisations de la WebApp) : la température lue par le groupe extérieur choisit un palier,
// et le salon reçoit l'ordre du palier SEULEMENT quand le palier change (un réglage fait à la main reste jusqu'au palier suivant). Document `ac-outdoor` de
// `house_state`, `{enabled, step}` : activée par défaut, `step` est le dernier palier envoyé (il survit à un redémarrage). Un tour toutes les 3 min.
import type { DocStore } from '../lib/docStore.ts'
import type { AcPatch } from '../lib/mitsubishiClient.ts'
import type { AcService } from './acService.ts'

export type AcOutdoorStep = 'freezing' | 'cold' | 'mild' | 'off'

export interface AcOutdoorState {
  enabled: boolean
  /** Le dernier palier envoyé au salon ; null : aucun depuis l'activation. */
  step: AcOutdoorStep | null
}

export interface AcOutdoorStatus extends AcOutdoorState {
  /** La température du dehors en °C ; null : aucune unité ne la donne. */
  outsideTemp: number | null
}

export const OUTDOOR_UNIT = 'salon'
/** Il faut dépasser une limite d'au moins autant pour quitter le palier en cours. */
export const HYSTERESIS = 0.5
export const TICK_MS = 3 * 60_000

export const STEP_PATCHES: Record<AcOutdoorStep, AcPatch> = {
  freezing: { power: true, mode: 'heat', temperature: 22.5, vane: 'swing', fan: '3' },
  cold: { power: true, mode: 'heat', temperature: 22.5, vane: 'swing', fan: '2' },
  mild: { power: true, mode: 'heat', temperature: 22, vane: 'auto', fan: 'quiet' },
  off: { power: false },
}

const STEP_LOGS: Record<AcOutdoorStep, string> = {
  freezing: 'chaud 22,5 °C, ventilateur 3, ailette en va-et-vient',
  cold: 'chaud 22,5 °C, ventilateur 2, ailette en va-et-vient',
  mild: 'chaud 22 °C, ventilateur silencieux, ailette en auto',
  off: 'éteinte',
}

const DEFAULT_STATE: AcOutdoorState = { enabled: true, step: null }

/** Le palier d'une température, sans mémoire. */
export const stepOf = (celsius: number): AcOutdoorStep => {
  if (celsius <= 0) return 'freezing'
  if (celsius < 5) return 'cold'
  return celsius <= 15 ? 'mild' : 'off'
}

/** Le palier à tenir : celui en cours tant que la température n'en est pas sortie d'au moins `HYSTERESIS`. */
export const nextStep = (current: AcOutdoorStep | null, celsius: number): AcOutdoorStep =>
  current !== null && (stepOf(celsius - HYSTERESIS) === current || stepOf(celsius + HYSTERESIS) === current) ? current : stepOf(celsius)

/** Le document, ou les défauts s'il manque ou est abîmé. Une base pas prête lève : on ne sait pas si la règle est coupée. */
export const readAcOutdoor = (store: DocStore): AcOutdoorState => {
  let text: string
  try {
    text = store.read()
  } catch (error) {
    if ((error as { code?: string }).code !== 'ENOENT') throw error
    return { ...DEFAULT_STATE }
  }
  let parsed: Partial<Record<keyof AcOutdoorState, unknown>> | null
  try {
    parsed = JSON.parse(text) as typeof parsed
  } catch {
    return { ...DEFAULT_STATE }
  }
  const step = parsed?.step
  return {
    enabled: typeof parsed?.enabled === 'boolean' ? parsed.enabled : DEFAULT_STATE.enabled,
    step: typeof step === 'string' && Object.hasOwn(STEP_PATCHES, step) ? (step as AcOutdoorStep) : null,
  }
}

interface Options {
  ac: AcService
  store: DocStore
  log?: (message: string) => void
}

export const createAcOutdoor = ({ ac, store, log = (message) => console.log(message) }: Options) => {
  /** La première unité qui répond et donne le dehors (le même choix que le relevé `clim_exterieur` de House Sync). */
  const outside = async (): Promise<number | null> =>
    (await ac.state()).find((unit) => unit.reachable && Number.isFinite(unit.outsideTemp))?.outsideTemp ?? null

  const run = async () => {
    if (!readAcOutdoor(store).enabled) return
    const celsius = await outside()
    if (celsius === null) return
    // Relu après l'attente : la règle a pu être coupée entre-temps.
    const state = readAcOutdoor(store)
    const step = nextStep(state.step, celsius)
    if (!state.enabled || step === state.step) return
    try {
      await ac.update(OUTDOOR_UNIT, STEP_PATCHES[step])
    } catch {
      // Rien n'est noté : le tour suivant réessaie.
      log(`clim selon le dehors : ${OUTDOOR_UNIT} n'a pas répondu`)
      return
    }
    log(`clim selon le dehors : ${String(celsius).replace('.', ',')} °C, ${OUTDOOR_UNIT} ${STEP_LOGS[step]}`)
    if (readAcOutdoor(store).enabled) store.write(JSON.stringify({ enabled: true, step }))
  }

  // Les tours passent un par un : jamais deux fois le même ordre.
  let queue: Promise<void> = Promise.resolve()
  const tick = (): Promise<void> => (queue = queue.then(run).catch(() => log('clim selon le dehors : tour raté')))

  return {
    tick,
    status: async (): Promise<AcOutdoorStatus> => {
      const celsius = await outside()
      return { ...readAcOutdoor(store), outsideTemp: celsius }
    },
    /** Active ou coupe la règle. La coupure n'envoie rien ; l'activation oublie le palier et envoie tout de suite celui du moment. */
    setEnabled: (enabled: boolean): AcOutdoorState => {
      const current = readAcOutdoor(store)
      if (current.enabled === enabled) return current
      const next: AcOutdoorState = { enabled, step: null }
      store.write(JSON.stringify(next))
      if (enabled) void tick()
      return next
    },
    start: () => {
      const timer = setInterval(() => void tick(), TICK_MS)
      timer.unref()
      return () => clearInterval(timer)
    },
  }
}

export type AcOutdoorService = ReturnType<typeof createAcOutdoor>
