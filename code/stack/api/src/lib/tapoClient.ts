// Les prises TP-Link Tapo P110 de la maison, en local, sans le cloud TP-Link. Deux clients sur la même session :
// - `createTapoClient` : la prise de la BAIE RÉSEAU (mini PC, switchs, box, pont Hue), LECTURE SEULE de sa mesure. Ce client n'a volontairement AUCUN ordre
//   marche / arrêt : couper cette prise couperait toute la maison connectée, y compris ce programme.
// - `createTapoPlugClient` : la prise du CHAUFFAGE de la volière, qui se commande (marche, arrêt, extinction automatique) et se mesure ; même forme que le client Kasa.
// Protocole local « KLAP » (port 80, firmware 1.4) : deux poignées de main dérivées du compte Tapo (e-mail et mot de passe, jamais journalisés ni rendus),
// puis des requêtes JSON chiffrées en AES-128-CBC et signées, numérotées (`seq`). L'appli Tapo doit autoriser la « compatibilité tierce » (sinon 403).
// Une session est gardée et rouverte une fois si la prise la refuse (elle l'oublie au bout d'un moment ou quand elle redémarre).
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import http from 'node:http'
import type { PlugInfo } from './kasaClient.ts'

export interface TapoConfig {
  host: string
  email: string
  password: string
}

/** La mesure de la prise : puissance actuelle (W), énergie du jour et du mois (Wh, comptées par la prise), allumée, signal WiFi (dBm), modèle. */
export interface TapoReading {
  watts: number
  todayWh: number
  monthWh: number
  on: boolean
  rssi: number | null
  model: string | null
}

export interface TapoClient {
  read: () => Promise<TapoReading>
}

export interface TapoResponse {
  status: number
  cookie: string | null
  body: Buffer
}

/** Un envoi à la prise : chemin, corps, cookie de session. */
export type TapoPost = (path: string, body: Buffer, cookie: string | null) => Promise<TapoResponse>

const TIMEOUT_MS = 8000

const sha256 = (...parts: Buffer[]): Buffer => createHash('sha256').update(Buffer.concat(parts)).digest()
const sha1 = (text: string): Buffer => createHash('sha1').update(text, 'utf8').digest()

const httpPost = (host: string): TapoPost => (path, body, cookie) =>
  new Promise((resolve, reject) => {
    const request = http.request(
      { hostname: host, path, method: 'POST', headers: { 'Content-Length': body.length, ...(cookie ? { Cookie: cookie } : {}) }, timeout: TIMEOUT_MS },
      (response) => {
        const chunks: Buffer[] = []
        response.on('data', (chunk: Buffer) => chunks.push(chunk))
        response.on('end', () => resolve({ status: response.statusCode ?? 0, cookie: String(response.headers['set-cookie']?.[0] ?? '').split(';')[0] || null, body: Buffer.concat(chunks) }))
      },
    )
    request.on('timeout', () => request.destroy(new Error('timeout')))
    request.on('error', reject)
    request.end(body)
  })

interface Session {
  cookie: string | null
  key: Buffer
  iv: Buffer
  sig: Buffer
  seq: number
}

/** Une session KLAP avec une prise : `request` envoie une méthode (une à la fois, session rouverte une fois si la prise la refuse) et rend son résultat. */
const createTapoSession = (config: TapoConfig, post: TapoPost, random: (size: number) => Buffer) => {
  const authHash = sha256(sha1(config.email), sha1(config.password))
  let session: Session | null = null

  const open = async (): Promise<Session> => {
    const local = random(16)
    const first = await post('/app/handshake1', local, null)
    if (first.status !== 200 || first.body.length !== 48) throw new Error(`tapo handshake1: status ${first.status}`)
    const remote = first.body.subarray(0, 16)
    if (!first.body.subarray(16).equals(sha256(local, remote, authHash))) throw new Error('tapo handshake1: credentials refused')
    const second = await post('/app/handshake2', sha256(remote, local, authHash), first.cookie)
    if (second.status !== 200) throw new Error(`tapo handshake2: status ${second.status}`)
    const iv = sha256(Buffer.from('iv'), local, remote, authHash)
    return {
      cookie: first.cookie,
      key: sha256(Buffer.from('lsk'), local, remote, authHash).subarray(0, 16),
      iv: iv.subarray(0, 12),
      sig: sha256(Buffer.from('ldk'), local, remote, authHash).subarray(0, 28),
      seq: iv.readInt32BE(28),
    }
  }

  /** Une requête de lecture dans la session `s` ; échoue si la prise la refuse. */
  const call = async (s: Session, method: string, params?: Record<string, unknown>): Promise<Record<string, unknown>> => {
    s.seq += 1
    const counter = Buffer.alloc(4)
    counter.writeInt32BE(s.seq)
    const iv = Buffer.concat([s.iv, counter])
    const cipher = createCipheriv('aes-128-cbc', s.key, iv)
    const data = Buffer.concat([cipher.update(JSON.stringify(params ? { method, params } : { method }), 'utf8'), cipher.final()])
    const response = await post(`/app/request?seq=${s.seq}`, Buffer.concat([sha256(s.sig, counter, data), data]), s.cookie)
    if (response.status !== 200) throw new Error(`tapo request: status ${response.status}`)
    const decipher = createDecipheriv('aes-128-cbc', s.key, iv)
    const answer = JSON.parse(Buffer.concat([decipher.update(response.body.subarray(32)), decipher.final()]).toString('utf8')) as { error_code?: number; result?: Record<string, unknown> }
    if (answer.error_code !== 0) throw new Error(`tapo ${method}: error ${answer.error_code}`)
    return answer.result ?? {}
  }

  /** Une suite de requêtes à la fois : deux suites mêlées dans la même session feraient refuser leur numéro. */
  let queue: Promise<unknown> = Promise.resolve()
  const run = <T>(work: (request: (method: string, params?: Record<string, unknown>) => Promise<Record<string, unknown>>) => Promise<T>): Promise<T> => {
    const next = queue.then(async () => {
      if (session) {
        const current = session
        try {
          return await work((method, params) => call(current, method, params))
        } catch {
          // Session oubliée par la prise : on en rouvre une, une seule fois.
          session = null
        }
      }
      const opened = await open()
      const result = await work((method, params) => call(opened, method, params))
      session = opened
      return result
    })
    queue = next.catch(() => undefined)
    return next
  }
  return { run }
}

/** La mesure d'une prise, lue dans une session. */
const readerOf = (session: ReturnType<typeof createTapoSession>) => (): Promise<TapoReading> =>
    session.run(async (request) => {
      const energy = await request('get_energy_usage')
      const info = await request('get_device_info')
      if (typeof energy.current_power !== 'number') throw new Error('tapo: no power in the answer')
      return {
        // `current_power` est en milliwatts.
        watts: energy.current_power / 1000,
        todayWh: typeof energy.today_energy === 'number' ? energy.today_energy : 0,
        monthWh: typeof energy.month_energy === 'number' ? energy.month_energy : 0,
        on: info.device_on === true,
        rssi: typeof info.rssi === 'number' ? info.rssi : null,
        model: typeof info.model === 'string' ? info.model : null,
      }
    })

/** La prise de la baie réseau : sa mesure, rien d'autre. */
export const createTapoClient = (config: TapoConfig, post: TapoPost = httpPost(config.host), random: (size: number) => Buffer = randomBytes): TapoClient => ({ read: readerOf(createTapoSession(config, post, random)) })

/** Une prise mesurée qu'on peut aussi allumer et éteindre (la prise du frigo, depuis le mode vacances : l'utilisateur l'a demandé le 12 décembre 2026). */
export interface TapoSwitchClient extends TapoClient {
  set: (on: boolean) => Promise<void>
}

export const createTapoSwitchClient = (config: TapoConfig, post: TapoPost = httpPost(config.host), random: (size: number) => Buffer = randomBytes): TapoSwitchClient => {
  const session = createTapoSession(config, post, random)
  return {
    read: readerOf(session),
    set: (on) =>
      session.run(async (request) => {
        await request('set_device_info', { device_on: on })
      }),
  }
}

/** Ce que la prise du chauffage dit d'elle : comme la Kasa, plus la puissance mesurée (W). */
export type TapoPlugInfo = PlugInfo & { watts: number | null }

export interface TapoPlugClient {
  info: () => Promise<TapoPlugInfo>
  set: (on: boolean) => Promise<void>
  startTimer: (seconds: number) => Promise<void>
}

/**
 * La prise du chauffage de la volière. Le minuteur est l'« extinction automatique » de la prise (`set_auto_off_config`, en minutes entières) : c'est la prise
 * elle-même qui s'éteint, même si le mini PC ou l'API tombent pendant le chauffage. Elle reste réglée après coup : allumée à la main (bouton, appli Tapo),
 * la prise s'éteint aussi au bout de la dernière durée choisie.
 */
export const createTapoPlugClient = (config: TapoConfig, post: TapoPost = httpPost(config.host), random: (size: number) => Buffer = randomBytes): TapoPlugClient => {
  const session = createTapoSession(config, post, random)
  return {
    info: () =>
      session.run(async (request) => {
        const info = await request('get_device_info')
        // Une mesure illisible ne doit pas empêcher de voir la prise.
        const energy = await request('get_energy_usage').catch(() => ({}) as Record<string, unknown>)
        const on = info.device_on === true
        return {
          alias: typeof info.nickname === 'string' ? Buffer.from(info.nickname, 'base64').toString('utf8') : '',
          model: String(info.model ?? ''),
          on,
          rssi: Number(info.rssi ?? 0),
          onTime: on ? Number(info.on_time ?? 0) : 0,
          timerSeconds: on && info.auto_off_status === 'on' && typeof info.auto_off_remain_time === 'number' && info.auto_off_remain_time > 0 ? info.auto_off_remain_time : null,
          watts: typeof energy.current_power === 'number' ? energy.current_power / 1000 : null,
        }
      }),
    /** Allume ou éteint pour de bon : l'extinction automatique est coupée avant d'allumer (sinon elle éteindrait plus tard une prise qu'on vient d'allumer). */
    set: (on) =>
      session.run(async (request) => {
        if (on) await request('set_auto_off_config', { enable: false, delay_min: 1 })
        await request('set_device_info', { device_on: on })
      }),
    /** Allume la prise pour `seconds` secondes (arrondies à la minute au-dessus). Elle est d'abord éteinte, puis réglée, puis allumée : le décompte part de l'allumage. Si le décompte ne tourne pas, elle est rééteinte : jamais allumée sans fin par accident. */
    startTimer: (seconds) =>
      session.run(async (request) => {
        await request('set_device_info', { device_on: false })
        await request('set_auto_off_config', { enable: true, delay_min: Math.max(1, Math.ceil(seconds / 60)) })
        try {
          await request('set_device_info', { device_on: true })
          const info = await request('get_device_info')
          if (info.auto_off_status !== 'on') throw new Error('la prise a refusé le minuteur')
        } catch (error) {
          await request('set_device_info', { device_on: false }).catch(() => undefined)
          throw error
        }
      }),
  }
}
