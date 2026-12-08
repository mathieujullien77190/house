// Client d'une prise TP-Link Kasa (HS100) sur le réseau de la maison, en local, sans le cloud TP-Link.
// Le protocole : du JSON sur TCP (port 9999), chiffré par un XOR en chaîne (clé de départ 171), précédé de sa longueur
// sur 4 octets. Chaque appel ouvre puis ferme sa connexion.
import net from 'node:net'

export interface KasaConfig {
  host: string
  port: number
}

/** Ce que la prise dit d'elle (get_sysinfo), réduit à ce qu'on affiche. */
export interface PlugInfo {
  alias: string
  model: string
  /** Le relais est fermé : la prise alimente ce qui y est branché. */
  on: boolean
  /** Le signal WiFi, en dBm (-50 très bon, -75 faible). */
  rssi: number
  /** Secondes depuis l'allumage ; 0 quand elle est éteinte. */
  onTime: number
  /** Secondes avant que son minuteur ne l'éteigne, ou null s'il n'y en a pas. */
  timerSeconds: number | null
  /** La puissance mesurée (W) : seulement une prise qui mesure (Tapo P110) ; absente ou null sinon. */
  watts?: number | null
}

/** Une règle de minuteur de la prise (count_down) : `act` 0 = éteindre au bout de `delay` secondes, `remain` ce qui reste. */
interface CountdownRule {
  enable?: number
  delay?: number
  act?: number
  remain?: number
}

const INITIAL_KEY = 171
const TIMEOUT_MS = 5000

/** Chiffre une commande : la longueur sur 4 octets, puis chaque octet XOR l'octet chiffré précédent. */
export const encrypt = (text: string): Buffer => {
  const body = Buffer.from(text)
  const out = Buffer.alloc(4 + body.length)
  out.writeUInt32BE(body.length, 0)
  let key = INITIAL_KEY
  for (let index = 0; index < body.length; index += 1) {
    key ^= body[index]
    out[4 + index] = key
  }
  return out
}

/** Déchiffre une réponse (sans les 4 octets de longueur). */
export const decrypt = (data: Buffer): string => {
  const out = Buffer.alloc(data.length)
  let key = INITIAL_KEY
  for (let index = 0; index < data.length; index += 1) {
    out[index] = data[index] ^ key
    key = data[index]
  }
  return out.toString()
}

export type KasaClient = ReturnType<typeof createKasaClient>

export const createKasaClient = (config: KasaConfig) => {
  // L'adresse de la prise est fixe (réservée sur la box) : pas de recherche sur le réseau.
  const send = (command: unknown): Promise<Record<string, unknown>> =>
    new Promise((resolve, reject) => {
      const socket = net.createConnection({ host: config.host, port: config.port })
      const chunks: Buffer[] = []
      let received = 0
      const fail = (error: Error) => {
        socket.destroy()
        reject(error)
      }
      socket.setTimeout(TIMEOUT_MS, () => fail(new Error('la prise ne répond pas')))
      socket.on('error', fail)
      // Fermée avant la réponse complète : la demande échoue (sans effet une fois la réponse reçue).
      socket.on('close', () => fail(new Error('la prise a fermé la connexion')))
      socket.on('connect', () => socket.write(encrypt(JSON.stringify(command))))
      socket.on('data', (chunk: Buffer) => {
        chunks.push(chunk)
        received += chunk.length
        const all = Buffer.concat(chunks)
        if (received < 4 || received < 4 + all.readUInt32BE(0)) return
        socket.end()
        try {
          resolve(JSON.parse(decrypt(all.subarray(4, 4 + all.readUInt32BE(0)))) as Record<string, unknown>)
        } catch (error) {
          reject(error)
        }
      })
    })

  const sysinfo = async (): Promise<Record<string, unknown>> => {
    const reply = (await send({ system: { get_sysinfo: {} } })) as { system?: { get_sysinfo?: Record<string, unknown> } }
    const info = reply.system?.get_sysinfo
    if (!info) throw new Error('réponse inattendue de la prise')
    return info
  }

  // Le minuteur de la prise : c'est la prise elle-même qui éteint (même si le mini PC ou l'API tombent pendant le chauffage).
  const countdownRules = async (): Promise<CountdownRule[]> => {
    const reply = (await send({ count_down: { get_rules: null } })) as { count_down?: { get_rules?: { rule_list?: CountdownRule[] } } }
    return reply.count_down?.get_rules?.rule_list ?? []
  }
  const clearCountdown = async (): Promise<void> => {
    await send({ count_down: { delete_all_rules: null } })
  }

  return {
    info: async (): Promise<PlugInfo> => {
      const info = await sysinfo()
      // Un minuteur illisible ne doit pas empêcher de voir la prise : on dit alors « pas de minuteur ».
      const rules = await countdownRules().catch(() => [])
      const running = rules.find((rule) => rule.enable === 1 && rule.act === 0 && typeof rule.remain === 'number' && rule.remain > 0)
      return {
        alias: String(info.alias ?? ''),
        model: String(info.model ?? ''),
        on: info.relay_state === 1,
        rssi: Number(info.rssi ?? 0),
        onTime: Number(info.on_time ?? 0),
        timerSeconds: running?.remain ?? null,
      }
    },
    /** Allume ou éteint pour de bon : un minuteur en cours est annulé (sinon il éteindrait plus tard une prise qu'on vient d'allumer). */
    set: async (on: boolean): Promise<void> => {
      await clearCountdown()
      await send({ system: { set_relay_state: { state: on ? 1 : 0 } } })
    },
    /** Allume la prise et programme son extinction dans `seconds` secondes. Si le minuteur ne se programme pas, la prise est rééteinte : jamais allumée sans fin par accident. */
    startTimer: async (seconds: number): Promise<void> => {
      await clearCountdown()
      await send({ system: { set_relay_state: { state: 1 } } })
      try {
        const reply = (await send({ count_down: { add_rule: { enable: 1, delay: seconds, act: 0, name: 'house' } } })) as { count_down?: { add_rule?: { err_code?: number } } }
        if (reply.count_down?.add_rule?.err_code !== 0) throw new Error('la prise a refusé le minuteur')
      } catch (error) {
        await send({ system: { set_relay_state: { state: 0 } } }).catch(() => undefined)
        throw error
      }
    },
  }
}
