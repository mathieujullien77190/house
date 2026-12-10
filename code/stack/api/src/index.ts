// House API : elle lit la base SQLite et les clips écrits par House Sync (jamais elle n'y écrit), relaie le direct
// et l'image à l'instant depuis go2rtc (réseau Docker), et commande le pont Hue, la prise et le PoE du switch.
// Services : auth (clé → cookie de session), direct, image, events, clips, snapshots, snapshot, stream, frame,
// derrière la clé X-House-Key ou la session (voir routes/). HTTPS avec le certificat de la maison.
// poe : allume ou éteint une caméra en coupant le PoE de son port sur le switch (page web du switch, SWITCH_*).
// Point d'entrée : il ouvre le port et écoute les signaux, donc il n'est pas mesuré par les tests ; la logique est dans app.ts et server.ts.
import { createServer, type RequestListener } from 'node:http'
import { createApp } from './app.ts'
import { loadConfig } from './config.ts'
import { createAppServer, stopServer } from './server.ts'

const config = loadConfig()
const app = createApp(config)
const server = createAppServer(config, app)

server.listen(config.port, () => console.log(`House API en ${config.tls ? 'HTTPS' : 'HTTP'} sur le port ${config.port}`))

// La vidéo pour la télé : un serveur HTTP à part qui ne sait rien servir d'autre (lib/castMedia.ts), en IPv4 seulement.
const castMedia = app.locals.castMedia as RequestListener | undefined
const media = config.cast ?? config.alarm
if (media && castMedia) {
  const { mediaPort } = media
  createServer(castMedia).listen(mediaPort, '0.0.0.0', () => console.log(`Vidéo pour la télé et sons de l'enceinte en HTTP sur le port ${mediaPort}`))
}

const stop = () => stopServer(server, process.exit)
process.on('SIGTERM', stop)
process.on('SIGINT', stop)
