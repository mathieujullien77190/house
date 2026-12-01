import type { Automation, AutomationService } from './types'

/**
 * Le catalogue de toutes les automatisations de la maison : ce qui agit ou tourne tout seul, sans clic. **Seule source** de cette liste, écrite à la main
 * d'après le code (`source`) : à tenir à jour quand une automatisation est ajoutée, retirée ou change de rythme. Les règles du pont Hue vivent dans le pont :
 * leur état est celui de `docs/hue.md`.
 */
export const AUTOMATIONS: Automation[] = [
  // ---- House Sync ----
  { id: 'sync-poll', service: 'sync', source: 'sync/src/poll.ts', name: 'Tour de polling', what: 'Interroge l’enregistreur : la liste des caméras, leurs dernières images et l’adresse de leurs directs.', when: 'Toutes les 5 s (POLL_INTERVAL_SECONDS du compose ; 30 s sans compose)' },
  { id: 'sync-events', service: 'sync', source: 'sync/src/events.ts', name: 'Copie des événements et des clips', what: 'Note chaque mouvement dans la base (en cours compris) et copie son clip sur le disque backup 20 s après la fin.', when: 'À chaque tour ; un clip manquant est retenté pendant 6 h' },
  { id: 'sync-extras', service: 'sync', source: 'sync/src/clips.ts', name: 'Copie légère, son et contours', what: 'Récupère la copie H.264 720p, le son et les contours de chaque clip dès que l’enregistreur les a faits.', when: 'À chaque tour, tant que l’enregistreur garde le clip (6 h)' },
  { id: 'sync-labels', service: 'sync', source: 'sync/src/events.ts', name: 'Étiquettes', what: 'Recopie les étiquettes (pluie, feuillage) calculées par l’enregistreur sur les 6 dernières heures, avec l’instant du calcul que le scan de Claude attend.', when: 'À chaque tour' },
  { id: 'sync-detection', service: 'sync', source: 'sync/src/control.ts', live: 'clips', name: 'Détection selon les clips', what: 'Allume ou coupe la détection de chaque caméra selon son mode de clips (toujours, la nuit, jamais) et les modes pluie, brouillard ou vent.', when: 'À chaque changement et chaque minute' },
  { id: 'sync-detection-settings', service: 'sync', source: 'sync/src/control.ts', live: 'sensitivity', name: 'Réglages de détection renvoyés', what: 'Renvoie à l’enregistreur la sensibilité, la durée minimale, la zone surveillée et les seuils feuillage et pluie (il les perd s’il redémarre).', when: 'À chaque changement et chaque minute' },
  { id: 'sync-link', service: 'sync', source: 'sync/src/control.ts', live: 'link', name: 'Clip sur la caméra liée', what: 'Dit à l’enregistreur quelles caméras sont liées : un mouvement sur l’une fait aussi un clip sur les autres de son groupe.', when: 'À chaque changement et chaque minute' },
  { id: 'sync-eyes', service: 'sync', source: 'sync/src/control.ts', live: 'eyes', name: 'Recherche des yeux la nuit', what: 'Allume la recherche des yeux qui brillent de 30 min après le coucher à 30 min avant le lever, sur les caméras où elle est réglée.', when: 'Chaque minute' },
  { id: 'sync-fps', service: 'sync', source: 'sync/src/control.ts', live: 'fps', name: 'Cadence des directs', what: 'Remet dans go2rtc la cadence choisie de chaque direct (4K, léger, téléphone) : go2rtc revient à 25 images/s quand il redémarre.', when: 'À chaque changement et chaque minute' },
  { id: 'sync-snapshots', service: 'sync', source: 'sync/src/snapshots.ts', name: 'Images des caméras', what: 'Garde une image 720 px de chaque caméra sur le disque backup, le même rythme pour toutes (plus de réglage par caméra).', when: 'Toutes les 10 s (SNAPSHOT_INTERVAL_SECONDS), 5 s en mode pluie, brouillard ou vent (minuteur d’une seconde)' },
  { id: 'sync-empty-clips', service: 'sync', source: 'sync/src/clips.ts', name: 'Suppression des clips vides', what: 'Supprime le clip (ses deux versions, son son et ses contours) et l’événement que le scan de Claude dit vides, sauf un clip sauvegardé, repéré ou encore en cours (toutes les couleurs : orange, violet, bleu, vert). Une ligne de journal par clip.', when: 'À chaque tour, si l’interrupteur « Supprimer les clips vides » de la WebApp est activé' },
  { id: 'sync-rain', service: 'sync', source: 'sync/src/weather.ts', live: 'rain', name: 'Mode pluie', what: 'Lit la météo : sous la pluie, les caméras en mode pluie n’ont plus de clips et prennent une image toutes les 5 s.', when: 'Toutes les 10 min (Open-Meteo)' },
  { id: 'sync-fog', service: 'sync', source: 'sync/src/settings.ts', live: 'fog', name: 'Mode brouillard', what: 'Sous le brouillard, la nuit seulement (du coucher au lever du soleil), les caméras en mode brouillard font comme en mode pluie.', when: 'Toutes les 10 min (Open-Meteo)' },
  { id: 'sync-wind', service: 'sync', source: 'sync/src/weather.ts', live: 'wind', name: 'Mode vent', what: 'Au-dessus de 20 km/h de vent (WIND_THRESHOLD_KMH), les caméras en mode vent font comme en mode pluie.', when: 'Toutes les 10 min (Open-Meteo)' },
  { id: 'sync-purge', service: 'sync', source: 'sync/src/clips.ts', live: 'retention', name: 'Ménage quotidien', what: 'Efface les clips non sauvegardés, les images, les événements sans clip, le journal Hue et les traces des anciennes fusions plus vieux que la durée de garde.', when: 'Chaque jour à 04:00 (Paris), ou dès que possible après' },
  { id: 'sync-sunset', service: 'sync', source: 'sync/src/sunsetLights.ts', live: 'sunset', name: 'Allumage au coucher du soleil', what: 'Fait allumer à pleine puissance le salon, la cuisine et l’entrée par House API, à l’heure du coucher que House Sync calcule.', when: 'Une fois par jour, 30 min avant le coucher (vérifié chaque minute, rattrapage d’une heure)' },
  { id: 'sync-box', service: 'sync', source: 'sync/src/boxWatcher.ts', name: 'Surveillance de la box', what: 'Note les appareils connectés à la Freebox, les invités et chaque connexion ou déconnexion.', when: 'Toutes les 15 s' },
  { id: 'sync-energy', service: 'sync', source: 'sync/src/cameraEnergy.ts', name: 'Consommation électrique', what: 'Relève la puissance des caméras (PoE), des lampes Hue et du processeur, et cumule énergie et coût par heure.', when: 'Chaque minute' },
  { id: 'sync-temperatures', service: 'sync', source: 'sync/src/temperatureLog.ts', name: 'Relevé des températures', what: 'Garde une ligne par heure : la météo, chaque pompe à chaleur et chaque détecteur Hue.', when: 'Chaque minute, tant que l’heure n’a pas sa ligne' },
  { id: 'sync-hue-log', service: 'sync', source: 'sync/src/hueLog.ts', name: 'Journal des lampes Hue', what: 'Écoute le pont et note chaque changement de lampe, scène, interrupteur et mouvement, avec une origine devinée.', when: 'En continu (reconnexion seule ; noms et règles du pont relus toutes les 10 min)' },
  { id: 'sync-journals', service: 'sync', source: 'sync/src/heatingLog.ts', name: 'Journaux du chauffage et des volets', what: 'Range dans la base chaque activation du chauffage et chaque ordre de volet que House API lui envoie.', when: 'À chaque envoi de House API' },
  // ---- L'enregistreur ----
  { id: 'motion-segments', service: 'motion', source: 'motion/src/segments.ts', name: 'Segments continus', what: 'Enregistre sans arrêt le flux 4K de chaque caméra en morceaux de 10 s.', when: 'En continu ; ffmpeg relancé seul s’il s’arrête' },
  { id: 'motion-detection', service: 'motion', source: 'motion/src/watcher.ts', name: 'Détection de mouvement', what: 'Compare les images du flux léger (5 par seconde) et ouvre un événement quand un mouvement dure assez.', when: 'En continu, sauf détection coupée ou caméra en pause ; ffmpeg muet 20 s relancé' },
  { id: 'motion-clips', service: 'motion', source: 'motion/src/clips.ts', name: 'Fabrication des clips', what: 'Assemble les segments autour de chaque mouvement fini en un clip MP4, puis sa copie légère, son son et ses contours.', when: 'Toutes les 5 s ; un clip qui échoue est retenté après une minute' },
  { id: 'motion-labels', service: 'motion', source: 'motion/src/stats.ts', live: 'labels', name: 'Étiquettes feuillage et pluie', what: 'Étiquette chaque mouvement (feuillage en vert, pluie en bleu) d’après ses zones, une fois son clip fait.', when: 'Toutes les 5 s, 1 min après la fin du mouvement (LABEL_DELAY_SECONDS)' },
  { id: 'motion-prune', service: 'motion', source: 'motion/src/index.ts', name: 'Ménage des 6 heures', what: 'Efface les segments, le son, les contours, les événements et les clips de l’enregistreur plus vieux que 6 h.', when: 'Chaque minute' },
  { id: 'motion-manual', service: 'motion', source: 'motion/src/index.ts', name: 'Fin de l’enregistrement manuel', what: 'Arrête au bout de 3 minutes un enregistrement lancé à la main et jamais arrêté.', when: 'Toutes les 5 s' },
  { id: 'motion-audio', service: 'motion', source: 'motion/src/audio.ts', name: 'Son des clips', what: 'Enregistre le micro des caméras de AUDIO_CAMERAS (voliere-interieur) en morceaux de 10 s, pour le son des clips.', when: 'En continu' },
  // ---- House API ----
  { id: 'api-heating', service: 'api', source: 'api/src/services/heatingService.ts', name: 'Chauffage automatique de la volière', what: 'La nuit, s’il fait plus froid que le seuil dans la volière, allume la prise quelques minutes (3 °C, 5 min, au plus toutes les 20 min par défaut).', when: 'Chaque minute, si la règle est activée dans la WebApp' },
  { id: 'api-plug-timer', service: 'api', source: 'api/src/services/plugService.ts', name: 'Minuteur de la prise', what: 'Chaque allumage pour une durée pose un compte à rebours dans la prise, qui s’éteint seule ensuite.', when: 'À chaque allumage (règle ou WebApp)' },
  { id: 'api-motion-guard', service: 'api', source: 'api/src/services/plugService.ts', name: 'Coupure du chauffage au mouvement', what: 'Tant qu’elle est armée, un mouvement vu par « motion interieur » éteint la prise ; si la règle l’avait allumée, la règle se désactive.', when: 'Toutes les 3 s tant que la garde est armée' },
  { id: 'api-shutters', service: 'api', source: 'api/src/services/shuttersAutoService.ts', name: 'Volets automatiques', what: 'Ouvre au lever et ferme au coucher du soleil les volets de SHUTTERS_AUTO où l’option est cochée, une minute d’écart entre deux volets.', when: 'Chaque minute ; un lever ou coucher manqué est rattrapé pendant 2 h' },
  { id: 'api-zoom-pause', service: 'api', source: 'api/src/services/zoomPauseService.ts', name: 'Pause des analyses au zoom', what: 'Met en pause les analyses d’une caméra tant que son zoom optique n’est pas au grand angle, et les reprend 20 s après le retour.', when: 'Chaque minute et à chaque zoom ; coupé en production (CAMERA_ZOOMS=none)' },
  { id: 'api-zoom-idle', service: 'api', source: 'api/src/services/zoomIdleService.ts', name: 'Retour du zoom à ×1', what: 'Remet le zoom optique d’une caméra au grand angle quand personne n’a regardé son direct depuis 5 min (les analyses reprennent 20 s après).', when: 'Toutes les 30 s ; coupé sans caméra à zoom (CAMERA_ZOOMS=none)' },
  // ---- Le pont Hue ----
  { id: 'hue-off-all', service: 'hue', source: 'docs/hue.md', name: '« Eteind tout »', what: 'Éteint toutes les pièces, cage à perruches comprise.', when: 'Tous les jours à 10:00' },
  { id: 'hue-cage-on', service: 'hue', source: 'docs/hue.md', name: '« Allume perruche 16h »', what: 'Lance la scène « Lumineux » de la Volière.', when: 'Tous les jours à 16:00' },
  { id: 'hue-cage-off', service: 'hue', source: 'docs/hue.md', name: '« Eteind perruche 18h »', what: 'Éteint la lampe de la cage en 15 minutes.', when: 'Tous les jours à 18:00' },
  { id: 'hue-cage-motion', service: 'hue', source: 'docs/hue.md', name: '« Capteur perruche milieu »', what: 'La nuit, un mouvement de « motion interieur » allume « Lumineux » ; sans mouvement 20 min la nuit (40 min le jour), tout s’éteint.', when: 'À chaque mouvement ; jour et nuit à heures fixes (07:39, 17:27)' },
  { id: 'hue-bathroom', service: 'hue', source: 'docs/hue.md', name: '« Capteur sdb et wc »', what: 'Un mouvement allume « Lumineux » dans la salle de bain et le WC ; sans mouvement 10 min, tout s’éteint.', when: 'À chaque mouvement, à toute heure' },
  // ---- L'hôte ----
  { id: 'host-power', service: 'host', source: 'power/house-power.sh', name: 'house-power', what: 'Mesure la puissance du processeur (RAPL) et l’écrit pour House Sync.', when: 'Toutes les 5 s ; relancé par systemd s’il s’arrête' },
  { id: 'host-docker', service: 'host', source: 'power/house-docker.py', name: 'house-docker', what: 'Lit l’état des conteneurs pour l’onglet Docker, sans aucun secret.', when: 'Toutes les 10 s, après le démarrage de Docker' },
  { id: 'host-claude-live', service: 'host', source: 'remote/scan/claude-scan.py', name: 'house-claude-live (scan des clips)', what: 'Montre à Claude (Sonnet) chaque nouveau clip, de toute couleur (orange, violet, bleu, vert), sauf ceux des caméras de la volière : ce qu’il voit le marque de la couleur de sa catégorie (humain, oiseau, chat, autre animal, autre), « rien » le signale vide (supprimé par House Sync).', when: 'Toutes les minutes (timer systemd), 1 à 3 min après la fin du clip' },
  { id: 'host-claude', service: 'host', source: 'remote/setup.sh', name: 'house-claude', what: 'Garde ouverte une session Claude Code sur le mini PC, joignable depuis le téléphone.', when: 'Au démarrage ; relancée 30 s après un arrêt' },
  // ---- Docker ----
  { id: 'docker-restart', service: 'docker', source: 'docker-compose.yml', name: 'Redémarrage des conteneurs', what: 'Docker relance go2rtc, motion, sync et api s’ils s’arrêtent, et au démarrage du mini PC.', when: 'restart: unless-stopped' },
  { id: 'docker-health', service: 'docker', source: 'docker-compose.yml', name: 'Contrôles de santé', what: 'Vérifie que chaque service répond sur son port et le marque « unhealthy » sinon (sans le relancer).', when: 'Toutes les 30 s' },
  { id: 'docker-certs', service: 'docker', source: 'certs/make-certs.sh', name: 'Certificats', what: 'Crée la CA si elle manque et refait le certificat si les hôtes changent ou à moins de 30 jours de l’expiration ; sync et api attendent sa fin.', when: 'À chaque docker compose up' },
]

/** Les groupes, dans l'ordre de la page : le titre et le détail de chaque service. */
export const SERVICES: { service: AutomationService; title: string; detail: string }[] = [
  { service: 'sync', title: 'House Sync', detail: 'conteneur sync' },
  { service: 'motion', title: 'Enregistreur', detail: 'conteneur motion' },
  { service: 'api', title: 'House API', detail: 'conteneur api' },
  { service: 'hue', title: 'Pont Hue', detail: 'règles de l’appli Hue, état de docs/hue.md' },
  { service: 'host', title: 'Mini PC', detail: 'services systemd de l’hôte' },
  { service: 'docker', title: 'Docker', detail: 'docker-compose.yml' },
]

export const INTRO_TEXT =
  'Tout ce qui agit ou tourne tout seul, sans clic. La liste est écrite d’après le code ; l’état en direct ne vient que des réglages que House Sync connaît (caméras, allumage au coucher du soleil).'
export const WHEN_LABEL = 'Quand'
export const SOURCE_LABEL = 'Code'
export const OFF_EVERYWHERE = 'Coupé partout'
export const ON_PREFIX = 'Activé : '
export const NOW_PREFIX = 'en cours : '
export const SUNSET_OFF = 'Coupé'
export const SUNSET_ON = 'Activé'
export const SUNSET_NEXT = 'prochain : '
export const CLIP_MODE_TEXT = { always: 'toujours', night: 'la nuit', off: 'jamais' } as const
export const RAIN_LEVEL_TEXT = { rain: 'pluie', heavy: 'forte pluie', fog: 'brouillard', wind: 'vent' } as const
export const SEPARATOR = ' · '

export const COUNT_TEXT = (count: number): string => `${count} automatisation${count > 1 ? 's' : ''}`
export const WRAP_CLASS = 'flex flex-col'
export const ROW_CLASS = 'flex flex-col gap-1 border-b border-line py-3 last:border-b-0'
export const HEAD_CLASS = 'flex flex-wrap items-baseline justify-between gap-2'
export const NAME_CLASS = 'text-[0.9rem] font-semibold text-fg'
export const STATE_CLASS = 'font-mono text-[0.78rem] text-accent'
export const WHAT_CLASS = 'text-[0.85rem] text-fg'
export const META_CLASS = 'text-[0.78rem] text-muted'
export const CODE_CLASS = 'font-mono text-[0.78rem] text-muted'
