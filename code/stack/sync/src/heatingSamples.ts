// Toutes les valeurs d'une chauffe : pendant une activation du journal `heating_log`, la puissance mesurée par la prise du chauffage (`GET /plug` de House API)
// est relue toutes les 10 secondes et ajoutée à la liste de la ligne (colonne `watts`, des watts entiers séparés par des virgules, dans l'ordre).
// Hors activation, la prise n'est pas interrogée (seul le relevé de chaque minute de `rackEnergy.ts` continue). Une lecture ratée est sautée : rien n'est inventé.
import { type Context } from './context.ts'
import { fetchHeatingPower, type ApiTarget } from './power.ts'
import type { RackFetcher } from './rackEnergy.ts'

/** Le rythme des relevés pendant une chauffe. */
export const HEATING_SAMPLE_MS = 10_000
/** On relève encore un peu après la fin prévue : la descente à 0 W. */
const AFTER_SECONDS = 30

export const createHeatingSamples = (ctx: Context, targetOf: () => ApiTarget | null, fetchHeating: RackFetcher = fetchHeatingPower) => {
  const { db } = ctx
  const running = db.prepare('SELECT id FROM heating_log WHERE started_at <= :now AND started_at + minutes * 60 + :after > :now ORDER BY started_at DESC LIMIT 1')
  const append = db.prepare("UPDATE heating_log SET watts = CASE WHEN watts IS NULL THEN :value ELSE watts || ', ' || :value END WHERE id = :id")

  /** Un relevé ; rend vrai si une valeur a été ajoutée à l'activation en cours. */
  const sample = async (): Promise<boolean> => {
    const target = targetOf()
    if (!target) return false
    const row = running.get({ now: Math.floor(ctx.now() / 1000), after: AFTER_SECONDS }) as { id: number } | undefined
    if (!row) return false
    try {
      const plug = await fetchHeating(target)
      append.run({ id: row.id, value: String(Math.round(plug.watts)) })
      return true
    } catch {
      return false
    }
  }
  return { sample }
}
