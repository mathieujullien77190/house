// Le serveur de l'API : HTTPS avec le certificat de la maison s'il est configuré, HTTP sinon (développement), et son arrêt.
// En HTTPS, le serveur parle HTTP/2 (et HTTP/1.1 aux clients qui ne savent pas faire mieux) : le navigateur fait passer tous ses flux par une seule
// connexion, au lieu de six connexions au plus par hôte en HTTP/1.1 (chaque direct MJPEG en garde une). Express ne sait pas répondre aux requêtes
// HTTP/2 de Node : un relais, dans le même processus, les renvoie au serveur Express, qui n'écoute que sur 127.0.0.1 (port choisi par le système).
// Le relais écrase les en-têtes X-Forwarded-* reçus et donne la vraie adresse du client (X-Forwarded-For) : Express ne les croit que venant de
// 127.0.0.1 (`trust proxy` loopback, voir app.ts), donc `req.ip` est l'adresse du client.
import { readFileSync } from 'node:fs'
import http from 'node:http'
import http2 from 'node:http2'
import type { AddressInfo, Socket } from 'node:net'
import type { Config } from './config.ts'

export interface AppServer {
  listen: (port: number, ready: () => void) => void
  close: (done: () => void) => void
  closeAllConnections: () => void
}

/** Les en-têtes propres à une connexion (interdits en HTTP/2) et ceux que seul le relais écrit : ils ne passent pas. */
const HOP_BY_HOP = new Set(['connection', 'keep-alive', 'proxy-connection', 'transfer-encoding', 'upgrade', 'host', 'http2-settings', 'te', 'trailer'])

const passes = (name: string): boolean => !name.startsWith(':') && !HOP_BY_HOP.has(name) && !name.startsWith('x-forwarded-')

type Incoming = http.IncomingMessage | http2.Http2ServerRequest
type Outgoing = http.ServerResponse | http2.Http2ServerResponse

/** Relaie une requête (HTTP/2 ou HTTP/1.1) vers le serveur Express de 127.0.0.1, et sa réponse, flux compris ; le client parti, la requête relayée est coupée. */
export const createRelay =
  (port: () => number, agent: http.Agent) =>
  (req: Incoming, client: Outgoing): void => {
    // Les deux sortes de réponse (HTTP/1.1, HTTP/2) ont les mêmes writeHead, end et destroy : une seule signature pour TypeScript.
    const res = client as http.ServerResponse
    const headers: http.OutgoingHttpHeaders = {}
    for (const [name, value] of Object.entries(req.headers)) if (passes(name)) headers[name] = value
    headers.host = (req.headers[':authority'] as string | undefined) ?? req.headers.host
    headers['x-forwarded-for'] = req.socket.remoteAddress ?? ''
    headers['x-forwarded-proto'] = 'https'
    const upstream = http.request({ host: '127.0.0.1', port: port(), method: req.method, path: req.url, headers, agent }, (answer) => {
      const out: http.OutgoingHttpHeaders = {}
      for (const [name, value] of Object.entries(answer.headers)) if (passes(name)) out[name] = value
      res.writeHead(answer.statusCode ?? 502, out)
      // Une réponse coupée en cours de route par Express (un flux fermé exprès) : `pipe` ne fermerait jamais le client, on le coupe aussi.
      answer.on('close', () => {
        if (!answer.complete) res.destroy()
      })
      answer.pipe(res)
    })
    upstream.on('error', () => {
      if (res.headersSent) return void res.destroy()
      res.writeHead(502)
      res.end()
    })
    // Toujours couper la requête relayée à la fermeture : un flux HTTP/2 annulé par le navigateur (RST_STREAM) se dit « fini » (`writableFinished`), il ne faut
    // donc pas s'y fier. Une réponse déjà finie n'y perd rien (l'agent ne garde pas les connexions).
    res.on('close', () => upstream.destroy())
    req.pipe(upstream)
  }

const relayServer = (tls: NonNullable<Config['tls']>, app: http.RequestListener): AppServer => {
  const inner = http.createServer(app)
  const front = http2.createSecureServer({ cert: readFileSync(tls.cert), key: readFileSync(tls.key), allowHTTP1: true })
  const sockets = new Set<Socket>()
  front.on('secureConnection', (socket: Socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
  })
  front.on('request', createRelay(() => (inner.address() as AddressInfo).port, new http.Agent({ keepAlive: false })))
  return {
    listen: (port, ready) => void inner.listen(0, '127.0.0.1', () => front.listen(port, ready)),
    close: (done) => void front.close(() => inner.close(() => done())),
    closeAllConnections: () => {
      for (const socket of sockets) socket.destroy()
      inner.closeAllConnections()
    },
  }
}

export const createAppServer = (config: Pick<Config, 'tls'>, app: http.RequestListener): AppServer =>
  config.tls ? relayServer(config.tls, app) : http.createServer(app)

/** Les flux du direct restent ouverts : sans les fermer, l'arrêt attendrait qu'un onglet les quitte. */
export const stopServer = (server: Pick<AppServer, 'close' | 'closeAllConnections'>, exit: (code: number) => void): void => {
  server.close(() => exit(0))
  server.closeAllConnections()
}
