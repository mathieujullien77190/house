// « Night club » (onglet Automatisations) : une couleur, rien d'autre. Activé, la lampe de dehors est rose quand elle est allumée ; l'allumage,
// le détecteur et l'extinction au bout de 10 min restent les mêmes. Un témoin virtuel du pont (`night club`, CLIPGenericStatus) le dit à la
// règle Hue qui la met en rose à l'allumage (`../../docs/hue.md`).
import type { HueClient } from '../lib/hueClient.ts'

/** La lampe « Entrée dehors » (identifiant du pont). */
export const NIGHT_CLUB_LIGHT = '15'
export const NIGHT_CLUB_FLAG = 'night club'
const PINK = { bri: 254, hue: 58000, sat: 230 }
/** Le blanc chaud, à fond, rendu à la lampe quand on quitte le mode. */
const WHITE = { bri: 254, ct: 366 }

export class NightClubNotReady extends Error {}

export const createNightClub = (hue: Pick<HueClient, 'sensors' | 'lights' | 'setLight' | 'setSensorStatus'>) => {
  const read = async (): Promise<{ flag: string; enabled: boolean; on: boolean; pink: boolean }> => {
    const [sensors, lights] = await Promise.all([hue.sensors(), hue.lights()])
    const flag = Object.entries(sensors).find(([, sensor]) => sensor.type === 'CLIPGenericStatus' && sensor.name === NIGHT_CLUB_FLAG)
    if (!flag) throw new NightClubNotReady('témoin « night club » absent du pont')
    const state = lights[NIGHT_CLUB_LIGHT]?.state
    // La teinte gardée par la lampe, même éteinte : du rose si elle en a reçu pendant le mode.
    const pink = state?.colormode !== 'ct' && (state?.hue ?? 0) > 50_000 && (state?.sat ?? 0) > 150
    return { flag: flag[0], enabled: flag[1].state.status === 1, on: state?.on === true, pink }
  }
  return {
    get: async (): Promise<{ enabled: boolean }> => ({ enabled: (await read()).enabled }),
    setEnabled: async (enabled: boolean): Promise<{ enabled: boolean }> => {
      const { flag, on, pink } = await read()
      // Le témoin d'abord : la règle le voit avant tout changement de la lampe. Éteinte, elle le reste : la règle la mettra en rose à l'allumage.
      await hue.setSensorStatus(flag, enabled ? 1 : 0)
      if (enabled) {
        if (on) await hue.setLight(NIGHT_CLUB_LIGHT, PINK)
      } else if (on) await hue.setLight(NIGHT_CLUB_LIGHT, WHITE)
      else if (pink) {
        // Éteinte mais le rose en mémoire : un bref allumage pour lui rendre le blanc.
        await hue.setLight(NIGHT_CLUB_LIGHT, { on: true, ...WHITE })
        await hue.setLight(NIGHT_CLUB_LIGHT, { on: false })
      }
      return { enabled }
    },
  }
}

export type NightClub = ReturnType<typeof createNightClub>
