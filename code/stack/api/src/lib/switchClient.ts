// Client de la page web du switch TP-Link ES208GP (HTTP, aucune API officielle sans contrôleur Omada).
// On se connecte comme la page (POST logon.cgi, qui donne un cookie), on lit l'état des ports dans
// poe_port_config.cgi et on le change avec la même requête que le bouton Apply de la page. Chaque appel ouvre puis
// ferme sa session (le switch en limite le nombre) et les appels se font à la file. Les commandes viennent de la
// page du firmware 1.0.1 : un autre firmware peut les changer.
// node:http plutôt que fetch : le switch coupe la connexion d'un POST de fetch (undici), pas celle de node:http.
import http from 'node:http'
import tls from 'node:tls'

export interface SwitchConfig {
  url: string
  user: string
  password: string
  /** Pour une adresse https : l'empreinte SHA-256 du certificat du switch (il est auto-signé). Sans elle, la connexion est refusée. */
  fingerprint?: string
}

export interface PortStatus {
  port: number
  /** Le PoE du port est activé dans la configuration du switch. */
  enabled: boolean
  /** Le switch alimente bien un appareil sur ce port. */
  powered: boolean
  watts: number
}

const PORT_COUNT = 8
/** Puissance maximale par défaut d'un port (classe 4) : l'option de la page qui la représente. */
const CLASS_4_WATTS = 30
const CLASS_4_OPTION = 4
const MANUAL_OPTION = 5
const TIMEOUT_MS = 8000
/** Après un refus de connexion, le switch n'est pas relancé pendant ce temps : on répond le même refus sans le déranger. */
const REFUSED_COOLDOWN_MS = 60_000
const LOGOUT_ATTEMPTS = 3
const LOGOUT_RETRY_MS = 1_000
const REFUSED_TEXT = 'switch : connexion refusée (compte ou mot de passe)'

const arrayOf = (script: string, name: string): number[] => {
  const match = new RegExp(`${name}:\\s*\\[([^\\]]*)\\]`).exec(script)
  if (!match) throw new Error(`switch : champ ${name} introuvable`)
  return match[1]
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map(Number)
}

/** Lit l'état des ports dans la page poe_port_config.cgi (une variable JavaScript, portConfig). */
export const parsePorts = (html: string): { statuses: PortStatus[]; priority: number[]; limit: number[] } => {
  const start = html.indexOf('var portConfig')
  if (start < 0) throw new Error('switch : page PoE inattendue (session refusée ?)')
  const script = html.slice(start, html.indexOf('};', start))
  const state = arrayOf(script, 'state')
  const power = arrayOf(script, 'power')
  const powerStatus = arrayOf(script, 'powerstatus')
  const statuses = state.slice(0, PORT_COUNT).map((value, index) => ({
    port: index + 1,
    enabled: value === 1,
    powered: powerStatus[index] === 2,
    watts: power[index] / 10,
  }))
  return { statuses, priority: arrayOf(script, 'priority'), limit: arrayOf(script, 'powerlimit') }
}

interface Reply {
  status: number
  cookies: string[]
  text: string
}

/** Le corps d'une réponse `Transfer-Encoding: chunked` (taille en hexadécimal, données, retour à la ligne, jusqu'au morceau vide) ; null si elle est coupée. */
export const unchunk = (data: Buffer): Buffer | null => {
  const parts: Buffer[] = []
  let at = 0
  for (;;) {
    const lineEnd = data.indexOf('\r\n', at)
    if (lineEnd < 0) return null
    const size = parseInt(data.subarray(at, lineEnd).toString('ascii').split(';')[0], 16)
    if (Number.isNaN(size)) return null
    if (size === 0) return Buffer.concat(parts)
    const start = lineEnd + 2
    if (start + size > data.length) return null
    parts.push(data.subarray(start, start + size))
    at = start + size + 2
  }
}

export const createSwitchClient = (config: SwitchConfig) => {
  const target = new URL(config.url)
  let queue: Promise<unknown> = Promise.resolve()

  const secure = target.protocol === 'https:'
  const pinned = (config.fingerprint ?? '').replace(/[:\s]/g, '').toLowerCase()

  /**
   * Pour https : ouvre la connexion TLS et vérifie l'empreinte du certificat **avant** d'envoyer quoi que ce soit (identifiant, cookie).
   * Le certificat du switch est auto-signé : la chaîne n'est pas validée, c'est l'empreinte épinglée qui fait foi (jamais de contournement général).
   */
  const pinnedSocket = (): Promise<tls.TLSSocket> =>
    new Promise((resolve, reject) => {
      if (!pinned) return reject(new Error('switch : adresse https sans empreinte de certificat (SWITCH2_FINGERPRINT)'))
      const socket = tls.connect({ host: target.hostname, port: Number(target.port) || 443, rejectUnauthorized: false, timeout: TIMEOUT_MS })
      socket.once('error', reject)
      socket.once('timeout', () => socket.destroy(new Error('switch : pas de réponse')))
      socket.once('secureConnect', () => {
        if (socket.getPeerCertificate().fingerprint256?.replace(/:/g, '').toLowerCase() !== pinned) {
          socket.destroy()
          return reject(new Error('switch : certificat inattendu (empreinte différente)'))
        }
        resolve(socket)
      })
    })

  /**
   * La même requête en https : écrite à la main sur la connexion épinglée (le switch réinitialise une requête de `node:http` posée sur une
   * connexion TLS déjà ouverte). Il ferme la connexion après sa réponse (`Connection: close`) : le corps va jusque-là.
   */
  const sendSecure = async (path: string, cookie: string, body = ''): Promise<Reply> => {
    const socket = await pinnedSocket()
    return new Promise((resolve, reject) => {
      const lines = [`${body ? 'POST' : 'GET'} ${path} HTTP/1.1`, `Host: ${target.host}`, 'Connection: close']
      if (cookie) lines.push(`Cookie: ${cookie}`)
      if (body) lines.push('Content-Type: application/x-www-form-urlencoded', `Content-Length: ${Buffer.byteLength(body)}`)
      const chunks: Buffer[] = []
      socket.on('data', (chunk: Buffer) => chunks.push(chunk))
      socket.on('error', reject)
      socket.on('close', () => {
        const raw = Buffer.concat(chunks)
        const end = raw.indexOf('\r\n\r\n')
        if (end < 0) return reject(new Error('switch : réponse coupée'))
        const head = raw.subarray(0, end).toString('utf8').split('\r\n')
        const rest = raw.subarray(end + 4)
        const body = head.some((line) => /^transfer-encoding:.*chunked/i.test(line)) ? unchunk(rest) : rest
        if (!body) return reject(new Error('switch : réponse coupée'))
        const text = body.toString('utf8')
        const length = head.map((line) => /^content-length:\s*(\d+)/i.exec(line)?.[1]).find(Boolean)
        if (length !== undefined && body.length < Number(length)) return reject(new Error('switch : réponse coupée'))
        const cookies = head.filter((line) => /^set-cookie:/i.test(line)).map((line) => line.slice(line.indexOf(':') + 1).trim().split(';')[0])
        resolve({ status: Number(head[0].split(' ')[1]) || 0, cookies, text })
      })
      socket.write(`${lines.join('\r\n')}\r\n\r\n${body}`)
    })
  }

  const sendPlain = (path: string, cookie: string, body = ''): Promise<Reply> =>
    new Promise((resolve, reject) => {
      const headers: Record<string, string | number> = { Connection: 'close' }
      if (cookie) headers.Cookie = cookie
      if (body) {
        headers['Content-Type'] = 'application/x-www-form-urlencoded'
        headers['Content-Length'] = Buffer.byteLength(body)
      }
      const request = http.request(
        { host: target.hostname, port: target.port || 80, path, method: body ? 'POST' : 'GET', agent: false, headers, timeout: TIMEOUT_MS },
        (res) => {
          let text = ''
          res.setEncoding('utf8')
          res.on('data', (chunk: string) => (text += chunk))
          // Réponse coupée en route : on échoue (sinon la file des demandes au switch attendrait pour toujours).
          res.on('close', () => {
            if (!res.complete) reject(new Error('switch : réponse coupée'))
          })
          res.on('end', () => resolve({ status: res.statusCode ?? 0, cookies: (res.headers['set-cookie'] ?? []).map((c) => c.split(';')[0]), text }))
        },
      )
      request.on('error', reject)
      request.on('timeout', () => request.destroy(new Error('switch : pas de réponse')))
      if (body) request.write(body)
      request.end()
    })

  const send = secure ? sendSecure : sendPlain

  let refusedUntil = 0
  const login = async (): Promise<string> => {
    if (Date.now() < refusedUntil) throw new Error(REFUSED_TEXT)
    const body = new URLSearchParams({ username: config.user, password: config.password, logon: 'Login' }).toString()
    const reply = await send('/logon.cgi', '', body)
    // La page de réponse porte « allow = 1 » quand la connexion est acceptée.
    if (!/allow\s*=\s*1/.test(reply.text)) {
      refusedUntil = Date.now() + REFUSED_COOLDOWN_MS
      throw new Error(REFUSED_TEXT)
    }
    refusedUntil = 0
    return reply.cookies.join('; ')
  }

  // La session doit être fermée : le switch en limite le nombre et ne la libère jamais seul. Un coup de réseau pendant la fermeture
  // (le 2 déc 2026, au redéploiement) a laissé une session ouverte : toutes les connexions suivantes ont été refusées. On réessaie donc.
  const logout = async (cookie: string): Promise<void> => {
    for (let attempt = 0; attempt < LOGOUT_ATTEMPTS; attempt++) {
      try {
        await send('/logout.cgi', cookie)
        return
      } catch {
        await new Promise((resolve) => setTimeout(resolve, LOGOUT_RETRY_MS))
      }
    }
  }

  const session = async <T>(work: (cookie: string) => Promise<T>): Promise<T> => {
    const cookie = await login()
    try {
      return await work(cookie)
    } finally {
      await logout(cookie)
    }
  }

  const readPorts = async (cookie: string) => parsePorts((await send('/poe_port_config.cgi', cookie)).text)

  // Les opérations passent une par une : deux sessions en parallèle se gêneraient.
  const serial = <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work, work)
    queue = next.catch(() => undefined)
    return next
  }

  return {
    ports: (): Promise<PortStatus[]> => serial(() => session(async (cookie) => (await readPorts(cookie)).statuses)),
    /** Active ou coupe le PoE d'un port ; rend son état relu après le changement. */
    setPoe: (port: number, on: boolean): Promise<PortStatus> =>
      serial(() =>
        session(async (cookie) => {
          const before = await readPorts(cookie)
          // La requête de la page change aussi la priorité et la puissance : on renvoie celles du port, inchangées.
          const watts = before.limit[port - 1] / 10
          const isClass4 = watts === CLASS_4_WATTS
          const query = new URLSearchParams({
            poe_status: on ? '1' : '0',
            poe_priority: String(before.priority[port - 1]),
            power_limit: String(isClass4 ? CLASS_4_OPTION : MANUAL_OPTION),
            power_limit_value: String(watts),
            selBit: String(1 << (port - 1)),
          })
          await send(`/poe_port_config.cgi?${query.toString()}`, cookie)
          const after = (await readPorts(cookie)).statuses[port - 1]
          if (after.enabled !== on) throw new Error(`switch : le port ${port} n'a pas changé d'état`)
          return after
        }),
      ),
  }
}

export type SwitchClient = ReturnType<typeof createSwitchClient>
