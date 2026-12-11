// La liste de toutes les routes montées de l'API, source du document OpenAPI (spec.ts) et de Swagger UI (/docs).
// Ajouter ou changer une route de src/routes/*.ts, c'est ajouter ou changer une ligne ici ; le test de ce dossier
// compare cette liste aux routes réellement montées et échoue si l'une manque ou n'existe plus.
import type { BodyDoc, QueryParam, RouteDoc, Schema } from './types.ts'

const text: Schema = { type: 'string' }
const flag: Schema = { type: 'boolean' }
const bool = (description: string): Schema => ({ type: 'boolean', description })

const CAMERA = { camera: 'Nom de la caméra (lettres, chiffres, tiret) : voliere-exterieur, voliere-interieur…' }
const ZOOM_CAMERA = { name: 'Nom d’une caméra à zoom optique : pommier, portail' }
const CLIP = { id: 'Identifiant de l’événement (lettres, chiffres, point, tiret)' }

const cameraQuery: QueryParam = { name: 'camera', description: 'Nom de la caméra', required: true, schema: text, example: 'voliere-exterieur' }
const seconds = (name: string, description: string): QueryParam => ({ name, description, schema: { type: 'number' } })

const onBody = (description: string): BodyDoc => ({
  description,
  schema: { type: 'object', properties: { on: flag }, required: ['on'] },
  example: { on: true },
})

const LIGHT_STATE: BodyDoc = {
  description: 'L’état voulu : on et/ou bri (luminosité de 1 à 254).',
  schema: { type: 'object', properties: { on: flag, bri: { type: 'integer', minimum: 1, maximum: 254 } } },
  example: { on: true, bri: 200 },
}

export const ROUTES: RouteDoc[] = [
  // Général
  { method: 'get', path: '/welcome', group: 'Général', summary: 'Bienvenue', description: 'L’API est là. Sans clé.', secured: false, ok: { description: 'Le service et l’heure.', example: { service: 'house-api', message: 'Welcome to House API', time: '2026-11-12T08:00:00.000Z' } } },
  { method: 'get', path: '/rootCA.crt', group: 'Général', summary: 'Certificat de la CA de la maison', description: 'Le certificat PUBLIC de l’autorité de la maison, à installer sur un téléphone pour qu’il fasse confiance au HTTPS. Jamais la clé privée. Sans clé.', secured: false, ok: { description: 'Le certificat.', contentType: 'application/x-x509-ca-cert' }, errors: [404] },
  { method: 'get', path: '/auth', group: 'Général', summary: 'Vérifier la clé et ouvrir la session', description: 'La clé est bonne : ouvre la session par cookie (renouvelée à chaque appel, 30 jours).', secured: true, ok: { description: 'Clé valide.', example: { ok: true }, headers: { 'Set-Cookie': 'Le cookie de session house_session (HttpOnly, Secure).' } } },
  { method: 'get', path: '/logout', group: 'Général', summary: 'Fermer la session', description: 'Efface le cookie de session. Sans clé.', secured: false, ok: { description: 'Session fermée.', example: { ok: true } } },
  { method: 'get', path: '/openapi.json', group: 'Général', summary: 'Ce document', description: 'La description OpenAPI 3 de l’API.', secured: true, ok: { description: 'Le document OpenAPI.' } },
  { method: 'get', path: '/docs', group: 'Général', summary: 'Swagger UI', description: 'La page de documentation interactive. Se charge avec le cookie de session (ouvrir d’abord la WebApp).', secured: true, ok: { description: 'La page HTML.', contentType: 'text/html' } },

  // Caméra
  { method: 'get', path: '/direct', group: 'Caméra', summary: 'Le direct de chaque caméra', description: 'Par caméra : adresse du direct (go2rtc), orientation, pluie (rain), recherche des yeux en route (eyes : 0 ou 1) et détection de mouvement en route (motion : booléen ; réglages de House Sync, pas de pluie, de brouillard ni de vent, pas de pause pour le zoom).', secured: true, ok: { description: 'Une entrée par caméra.' } },
  { method: 'get', path: '/image', group: 'Caméra', summary: 'La dernière image de chaque caméra', secured: true, ok: { description: 'Une adresse par caméra.' } },
  {
    method: 'get',
    path: '/events',
    group: 'Caméra',
    summary: 'Les événements de mouvement',
    description: 'Sans paramètre : les 200 derniers, du plus récent au plus ancien. Un événement porte saved, clip, clip_h264, clip_audio, clip_shapes, note, name, read (clip lu, sur n’importe quel appareil), orientation, labelled (étiquette pluie, feuillage ou mouvement calculée par l’enregistreur : label ne changera plus), checked (le scan de Claude a regardé le clip ou l’a repéré ; faux pour un clip qu’il dit vide, qui va être supprimé).',
    secured: true,
    query: [
      { name: 'last', description: '1 : le dernier événement de chaque caméra', schema: { type: 'string', enum: ['1'] } },
      { name: 'saved', description: '1 : seulement les clips sauvegardés', schema: { type: 'string', enum: ['1'] } },
      { name: 'camera', description: 'Une seule caméra', schema: text, example: 'voliere-exterieur' },
      seconds('from', 'Début de la fenêtre (secondes depuis 1970)'),
      seconds('to', 'Fin de la fenêtre (secondes depuis 1970)'),
      { name: 'limit', description: 'Nombre maximal (1000 au plus avec une fenêtre)', schema: { type: 'integer', minimum: 1 } },
    ],
    ok: { description: 'La liste des événements.' },
    errors: [400],
  },
  { method: 'get', path: '/clips/{id}', group: 'Caméra', summary: 'Le clip original (H.265, 4K)', secured: true, params: CLIP, ok: { description: 'La vidéo (Range accepté).', contentType: 'video/mp4' }, errors: [404] },
  { method: 'get', path: '/clips/{id}/h264', group: 'Caméra', summary: 'La copie légère du clip (H.264, 720p)', secured: true, params: CLIP, ok: { description: 'La vidéo (Range accepté).', contentType: 'video/mp4' }, errors: [404] },
  { method: 'get', path: '/clips/{id}/audio', group: 'Caméra', summary: 'Le son du clip', description: '404 pour une caméra sans micro ou un clip d’avant.', secured: true, params: CLIP, ok: { description: 'Le son AAC.', contentType: 'audio/aac' }, errors: [404] },
  { method: 'get', path: '/clips/{id}/shapes', group: 'Caméra', summary: 'Les contours du mouvement du clip', description: '404 pour un clip fait avant leur ajout.', secured: true, params: CLIP, ok: { description: 'Les contours (JSON).' }, errors: [404] },
  {
    method: 'put',
    path: '/clips/{id}/saved',
    group: 'Caméra',
    summary: 'Sauvegarder un clip',
    description: 'House Sync n’efface jamais un clip sauvegardé.',
    secured: true,
    params: CLIP,
    body: { description: 'Sauvegardé ou libéré.', schema: { type: 'object', properties: { saved: flag }, required: ['saved'] }, example: { saved: true } },
    ok: { description: 'Le nouvel état.', example: { id: 'e1', saved: true } },
    errors: [400, 404],
  },
  {
    method: 'put',
    path: '/clips/{id}/note',
    group: 'Caméra',
    summary: 'La note d’un clip',
    description: '200 caractères au plus ; vide : supprime la note.',
    secured: true,
    params: CLIP,
    body: { description: 'La note.', schema: { type: 'object', properties: { note: text }, required: ['note'] }, example: { note: 'renard' } },
    ok: { description: 'La note gardée.', example: { id: 'e1', note: 'renard' } },
    errors: [400, 404],
  },
  {
    method: 'put',
    path: '/clips/{id}/name',
    group: 'Caméra',
    summary: 'Le nom d’un clip sauvegardé',
    description: '60 caractères au plus ; vide ou null : retire le nom. Avec la clé de Claude : proposition, posée seulement si le clip n’a pas de nom (stored: false sinon).',
    secured: true,
    params: CLIP,
    body: { description: 'Le nom.', schema: { type: 'object', properties: { name: { type: 'string', nullable: true } }, required: ['name'] }, example: { name: 'chat noir et blanc' } },
    ok: { description: 'Le nom gardé.', example: { id: 'e1', name: 'chat noir et blanc' } },
    errors: [400, 404],
  },
  {
    method: 'put',
    path: '/clips/{id}/read',
    group: 'Caméra',
    summary: 'Clip lu',
    description: 'Gardé dans la base : un clip lu sur un appareil l’est sur tous (et son warning de la vue 3D s’efface).',
    secured: true,
    params: CLIP,
    body: { description: 'Lu ou non.', schema: { type: 'object', properties: { read: { type: 'boolean' } }, required: ['read'] }, example: { read: true } },
    ok: { description: 'L’état gardé.', example: { id: 'e1', read: true } },
    errors: [400, 404],
  },
  {
    method: 'put',
    path: '/clips/{id}/claude',
    group: 'Caméra',
    summary: 'Clip repéré par Claude',
    description: 'Le scan du mini PC (clé X-Claude-Key, ou la clé de la WebApp) marque un clip où il voit quelque chose, avec sa catégorie : person (humain), bird (oiseau), cat (chat), animal (autre animal), other (autre, inhabituel) ; un animal dont la note dit un chat ou un oiseau est rangé cat ou bird (ancien scan) (document claude-clips de house_state ; le clip est gardé : House Sync ne l’efface jamais, la frise le montre de la couleur de sa catégorie). Avec kind none, il est sûr de ne rien voir : la décision est rangée (document claude-empty-clips) et House Sync supprime le clip et son événement au tour suivant ; rien n’est rangé (stored false) si l’interrupteur emptyClips de /ai/automations est coupé, ou si le clip est sauvegardé ou déjà repéré.',
    secured: true,
    params: CLIP,
    body: { description: 'Ce que Claude a vu.', schema: { type: 'object', properties: { kind: { type: 'string', enum: ['person', 'bird', 'cat', 'animal', 'other', 'none'] }, note: { type: 'string', maxLength: 200 }, model: { type: 'string', maxLength: 40 } }, required: ['kind', 'note', 'model'] }, example: { kind: 'animal', note: 'renard qui traverse de gauche à droite', model: 'sonnet' } },
    ok: { description: 'Le clip repéré ; pour none : {id, kind, stored}.', example: { id: 'e1', kind: 'animal', note: 'renard', model: 'sonnet', at: 1796064125, decision: null } },
    errors: [400, 404],
  },
  {
    method: 'put',
    path: '/clips/{id}/checked',
    group: 'Caméra',
    summary: 'Clip regardé par Claude',
    description: 'Le scan du mini PC (clé X-Claude-Key, ou la clé de la WebApp) a regardé le clip, quoi qu’il y ait vu (personne, animal, rien, doute) : document claude-checked de house_state (les 5000 plus récents). Les événements portent alors checked, et la WebApp montre le clip. Corps facultatif {result: positive|negative|doubt, kind, note, model} : ce que Claude a vu ; l’analyse entre alors dans le journal claude-scan-log (une ligne par clip, l’heure est celle du serveur), que House Sync recopie dans la table claude_scans de la base. Sans corps (ancien scan) : seulement marqué regardé.',
    secured: true,
    params: CLIP,
    body: { description: 'Facultatif : ce que Claude a vu.', schema: { type: 'object', properties: { result: { type: 'string', enum: ['positive', 'negative', 'doubt'] }, kind: { type: 'string', nullable: true, enum: ['person', 'bird', 'cat', 'animal', 'other'] }, note: { type: 'string', maxLength: 200 }, model: { type: 'string', maxLength: 40 } }, required: ['result'] }, example: { result: 'positive', kind: 'cat', note: 'un chat traverse', model: 'sonnet' } },
    ok: { description: 'Le clip marqué.', example: { id: 'e1', checked: true } },
    errors: [400, 404],
  },
  { method: 'get', path: '/snapshots', group: 'Caméra', summary: 'Les instants couverts par une image', secured: true, query: [cameraQuery, seconds('from', 'Début (secondes)'), seconds('to', 'Fin (secondes)')], ok: { description: 'La liste des instants.' }, errors: [400] },
  { method: 'get', path: '/snapshot', group: 'Caméra', summary: 'L’image la plus proche d’un instant', description: 'Tolérance de 5 minutes. L’identifiant permanent de l’image est dans X-Snapshot-Code.', secured: true, query: [cameraQuery, { name: 'at', description: 'L’instant (secondes depuis 1970)', required: true, schema: { type: 'number' } }], ok: { description: 'L’image.', contentType: 'image/jpeg', headers: { 'X-Snapshot-At': 'L’instant de l’image (secondes)', 'X-Snapshot-Code': 'Le code permanent de l’image' } }, errors: [400, 404] },
  {
    method: 'get',
    path: '/stream',
    group: 'Caméra',
    summary: 'Le direct MJPEG',
    description: 'Relayé de go2rtc tant que le client reste connecté (flux continu : l’essai de Swagger ne se termine pas).',
    secured: true,
    query: [cameraQuery, { name: 'quality', description: 'hd : le flux principal', schema: { type: 'string', enum: ['hd'] } }, { name: 'screen', description: 'mobile : le flux réduit', schema: { type: 'string', enum: ['mobile'] } }],
    ok: { description: 'Le flux multipart.', contentType: 'multipart/x-mixed-replace' },
    errors: [400, 404, 502],
  },
  { method: 'get', path: '/frame', group: 'Caméra', summary: 'L’image à l’instant', secured: true, query: [cameraQuery, { name: 'quality', description: 'hd : le flux principal', schema: { type: 'string', enum: ['hd'] } }, { name: 'screen', description: 'mobile : le flux réduit', schema: { type: 'string', enum: ['mobile'] } }], ok: { description: 'L’image.', contentType: 'image/jpeg' }, errors: [400, 404, 502] },
  { method: 'get', path: '/audio', group: 'Caméra', summary: 'Le son en direct', description: 'AAC en flux continu, tant que le client reste connecté.', secured: true, query: [cameraQuery], ok: { description: 'Le flux audio.', contentType: 'audio/aac' }, errors: [400, 404, 502] },
  { method: 'get', path: '/poe', group: 'Caméra', summary: 'L’alimentation PoE de chaque caméra', description: 'Lue sur le switch : PoE activé, alimentée, watts, streaming.', secured: true, ok: { description: 'Une entrée par caméra.' }, errors: [503] },
  { method: 'get', path: '/cameras/{name}/zoom', group: 'Caméra', summary: 'Le zoom optique d’une caméra', description: 'La position de l’objectif motorisé (RLC-811A) et sa plage, lues sur la caméra. `paused` : les analyses de l’enregistreur (mouvement, yeux) sont en pause pour cette caméra, ce qui dure tant que le zoom n’est pas au grand angle (`min`). 404 : cette caméra n’a pas de zoom optique (CAMERA_ZOOMS).', secured: true, params: ZOOM_CAMERA, ok: { description: 'La position, sa plage, et si les analyses sont en pause.', example: { pos: 0, min: 0, max: 28, paused: false } }, errors: [404, 502] },
  {
    method: 'put',
    path: '/cameras/{name}/zoom',
    group: 'Caméra',
    summary: 'Régler le zoom optique d’une caméra',
    description: 'Une position hors de la plage est ramenée à sa borne. L’objectif met quelques secondes à bouger et refait la mise au point tout seul. Au-dessus du grand angle (`min`), l’enregistreur met tout de suite en pause les analyses de la caméra ; au retour à `min`, elles reprennent 20 s plus tard. Un enregistreur muet ne fait pas échouer le réglage.',
    secured: true,
    params: ZOOM_CAMERA,
    body: { description: 'La position voulue (entier).', schema: { type: 'object', properties: { pos: { type: 'integer', minimum: 0, maximum: 28 } }, required: ['pos'] }, example: { pos: 14 } },
    ok: { description: 'La position demandée à la caméra, sa plage, et si les analyses sont en pause.', example: { pos: 14, min: 0, max: 28, paused: true } },
    errors: [400, 404, 502],
  },
  { method: 'get', path: '/cast', group: 'Caméra', summary: 'La diffusion sur la télé', description: 'La caméra dont le direct est sur la télé (Chromecast), ou null. 503 : diffusion non configurée (CAST_HOST, CAST_MEDIA_HOST).', secured: true, ok: { description: 'La caméra diffusée.', example: { camera: null } }, errors: [503] },
  { method: 'post', path: '/cast/{camera}', group: 'Caméra', summary: 'Voir une caméra sur la télé', description: 'Lance le direct (flux léger, sans le son) sur la télé, à la place de ce qu’elle joue. S’arrête seul au bout d’une heure.', secured: true, params: CAMERA, ok: { description: 'La caméra diffusée.', example: { camera: 'voliere-exterieur' } }, errors: [404, 502, 503] },
  { method: 'delete', path: '/cast', group: 'Caméra', summary: 'Arrêter la diffusion sur la télé', secured: true, ok: { description: 'Plus rien de diffusé.', example: { camera: null } }, errors: [503] },

  // Alarmes de l'enceinte
  { method: 'get', path: '/alarms', group: 'Alarmes', summary: 'Les alarmes de l’enceinte Google Home', description: 'configured (ALARM_HOST et CAST_MEDIA_HOST donnés : l’enceinte peut sonner), slots (« HH:00 » ou « HH:30 », heure de Paris → son 1 à 4 ; un créneau absent est coupé), sounds (id et nom des quatre sons) et ringing (le son qui joue, ou null). Document alarms de house_state.', secured: true, ok: { description: 'Le planning.', example: { configured: true, slots: { '08:00': 1, '08:30': 2 }, sounds: [{ id: 1, name: 'Bip' }], ringing: null } }, errors: [503] },
  { method: 'put', path: '/alarms', group: 'Alarmes', summary: 'Changer des créneaux', description: 'Un son (1 à 4) active ou change le créneau, null le coupe ; les créneaux absents du corps ne changent pas.', secured: true, body: { description: 'Les créneaux à changer.', schema: { type: 'object', properties: { slots: { type: 'object', additionalProperties: { type: 'integer', nullable: true, minimum: 1, maximum: 4 } } }, required: ['slots'] }, example: { slots: { '08:00': 2, '08:30': null } } }, ok: { description: 'Le planning.' }, errors: [400, 503] },
  { method: 'post', path: '/alarms/ring', group: 'Alarmes', summary: 'Faire sonner l’enceinte maintenant', description: 'Essai : joue le son à l’enceinte, volume au maximum le temps du son (puis remis comme avant). Ce n’est pas une alarme native de la Google Home.', secured: true, body: { description: 'Le son.', schema: { type: 'object', properties: { sound: { type: 'integer', minimum: 1, maximum: 4 } }, required: ['sound'] }, example: { sound: 1 } }, ok: { description: 'Le planning, ringing au son joué.' }, errors: [400, 502, 503] },
  { method: 'delete', path: '/alarms/ring', group: 'Alarmes', summary: 'Arrêter le son', secured: true, ok: { description: 'Le planning, ringing à null.' }, errors: [503] },
  { method: 'get', path: '/spotlights', group: 'Caméra', summary: 'Le projecteur des caméras', description: 'Par caméra à projecteur (CAMERA_SPOTLIGHTS) : `on` vrai allumé, faux éteint, null si la caméra ne répond pas.', secured: true, ok: { description: 'Les projecteurs.', example: [{ camera: 'pommier', on: false }] } },
  { method: 'put', path: '/spotlights/{camera}', group: 'Caméra', summary: 'Allumer ou éteindre le projecteur d’une caméra', description: 'Commande manuelle de la lumière blanche de la caméra ; son mode automatique et sa luminosité ne sont pas touchés.', secured: true, params: CAMERA, body: onBody('true : allumer, false : éteindre.'), ok: { description: 'L’état demandé.', example: { camera: 'pommier', on: true } }, errors: [400, 404, 502] },
  { method: 'post', path: '/poe/{camera}', group: 'Caméra', summary: 'Allumer ou éteindre une caméra', description: 'Coupe ou rend le PoE de son port sur le switch.', secured: true, params: CAMERA, body: onBody('true : alimenter, false : couper.'), ok: { description: 'L’état de la caméra.' }, errors: [400, 404, 503] },
  { method: 'get', path: '/zones', group: 'Caméra', summary: 'Les zones de surveillance', description: 'Un polygone par caméra (3 à 1000 sommets, parts de l’image de 0 à 1). Sans entrée : toute l’image.', secured: true, ok: { description: 'Les zones par caméra.', example: { 'voliere-exterieur': [[0.1, 0.1], [0.9, 0.1], [0.9, 0.9]] } } },
  { method: 'put', path: '/zones/{camera}', group: 'Caméra', summary: 'Fixer la zone d’une caméra', secured: true, params: CAMERA, body: { description: 'Le polygone, ou null pour toute l’image.', schema: { type: 'object', properties: { points: { type: 'array', nullable: true, minItems: 3, maxItems: 1000, items: { type: 'array', minItems: 2, maxItems: 2, items: { type: 'number', minimum: 0, maximum: 1 } } } }, required: ['points'] }, example: { points: [[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9]] } }, ok: { description: 'Toutes les zones.' }, errors: [400] },
  { method: 'get', path: '/markers', group: 'Caméra', summary: 'Les repères de caméras', description: 'Pour chaque caméra, la place des icônes des autres sur son image (de -0,5 à 1,5).', secured: true, ok: { description: 'Les repères par caméra.' } },
  { method: 'put', path: '/markers/{camera}', group: 'Caméra', summary: 'Fixer les repères d’une caméra', secured: true, params: CAMERA, body: { description: 'Les repères (8 au plus), ou null pour les places de départ.', schema: { type: 'object', properties: { markers: { type: 'array', nullable: true, maxItems: 8, items: { type: 'object', properties: { target: text, x: { type: 'number', minimum: -0.5, maximum: 1.5 }, y: { type: 'number', minimum: -0.5, maximum: 1.5 } }, required: ['target', 'x', 'y'] } } }, required: ['markers'] }, example: { markers: [{ target: 'voliere-exterieur', x: 0.3, y: 0.5 }] } }, ok: { description: 'Tous les repères.' }, errors: [400] },
  { method: 'get', path: '/cables', group: 'Général', summary: 'Les câbles de la vue 3D', description: 'Les câbles dessinés dans la vue 3D de Home (mode édition) : chacun a un identifiant et ses sommets en mètres, dans le repère de la scène.', secured: true, ok: { description: 'Les câbles.', example: { cables: [{ id: 'c1', points: [[-5.43, 0.03, 5.9], [-5.43, 0.53, 5.9]] }] } } },
  { method: 'put', path: '/cables', group: 'Général', summary: 'Remplacer les câbles de la vue 3D', secured: true, body: { description: 'Tous les câbles (200 au plus, de 2 à 2000 sommets chacun, coordonnées de -100 à 100 m, identifiants distincts).', schema: { type: 'object', properties: { cables: { type: 'array', maxItems: 200, items: { type: 'object', properties: { id: text, points: { type: 'array', minItems: 2, maxItems: 2000, items: { type: 'array', minItems: 3, maxItems: 3, items: { type: 'number' } } } }, required: ['id', 'points'] } } }, required: ['cables'] }, example: { cables: [{ id: 'c1', points: [[-5.43, 0.03, 5.9], [-5.43, 0.53, 5.9]] }] } }, ok: { description: 'Les câbles gardés.' }, errors: [400] },
  { method: 'get', path: '/record/{camera}', group: 'Caméra', summary: 'L’enregistrement à la main : état', description: 'En cours ou non, et depuis quand (relayé de l’enregistreur).', secured: true, params: CAMERA, ok: { description: 'L’état de l’enregistrement.' }, errors: [400, 502, 503] },
  { method: 'post', path: '/record/{camera}', group: 'Caméra', summary: 'Commencer un clip à la main', description: 'Un mouvement fictif ; s’arrête seul au bout de 3 minutes. Le clip est sauvegardé d’office. Sans corps.', secured: true, params: CAMERA, ok: { description: 'L’enregistrement commence.' }, errors: [400, 409, 502, 503] },
  { method: 'delete', path: '/record/{camera}', group: 'Caméra', summary: 'Arrêter le clip à la main', description: '409 s’il n’y avait pas d’enregistrement. Sans corps.', secured: true, params: CAMERA, ok: { description: 'L’enregistrement est arrêté.' }, errors: [400, 409, 502, 503] },

  // Lumière
  { method: 'get', path: '/hue', group: 'Lumière', summary: 'Les pièces et leurs lampes', description: 'Chaque lampe : id, name, on, bri, reachable, color, watts (estimés).', secured: true, ok: { description: 'Les pièces.' }, errors: [503] },
  { method: 'get', path: '/hue/automations', group: 'Lumière', summary: 'Les règles du pont en phrases', secured: true, ok: { description: 'Les automatisations.' }, errors: [503] },
  { method: 'put', path: '/hue/automations/{id}', group: 'Lumière', summary: 'Activer ou couper une règle du pont', description: 'Onglet Automatisations : enabled de la behavior_instance (API v2 du pont). Règle de détecteur (que le pont refuse de désactiver) : ses tranches passent à « ne rien faire » puis sont remises.', secured: true, params: { id: 'Identifiant de la règle (behavior_instance)' }, body: { description: 'L’état voulu.', schema: { type: 'object', properties: { enabled: flag }, required: ['enabled'] }, example: { enabled: false } }, ok: { description: 'La règle.' }, errors: [400, 502, 503] },
  { method: 'get', path: '/hue/sensors', group: 'Lumière', summary: 'Les détecteurs avec température et luminosité', secured: true, ok: { description: 'Les détecteurs.' }, errors: [503] },
  { method: 'get', path: '/hue/positions', group: 'Lumière', summary: 'La position des ampoules sur le plan', secured: true, ok: { description: 'Les positions par lampe.' }, errors: [503] },
  { method: 'put', path: '/hue/positions', group: 'Lumière', summary: 'Garder la position des ampoules', description: 'Fusionnée avec celles déjà gardées.', secured: true, body: { description: 'Une position par id de lampe.', schema: { type: 'object', additionalProperties: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' } }, required: ['x', 'y'] } }, example: { '26': { x: 120, y: 80 } } }, ok: { description: 'Les positions gardées.' }, errors: [400, 503] },
  { method: 'put', path: '/hue/rooms/{id}', group: 'Lumière', summary: 'Allumer, éteindre ou régler une pièce', secured: true, params: { id: 'Identifiant de la pièce chez le pont' }, body: LIGHT_STATE, ok: { description: 'La pièce changée.' }, errors: [400, 404, 503] },
  { method: 'put', path: '/hue/lights/{id}', group: 'Lumière', summary: 'Allumer, éteindre ou régler une lampe', secured: true, params: { id: 'Identifiant de la lampe chez le pont' }, body: LIGHT_STATE, ok: { description: 'La lampe changée.' }, errors: [400, 404, 503] },
  { method: 'get', path: '/hue/lights/{id}/fade', group: 'Lumière', summary: 'L’extinction en douceur : état', description: 'fading, ends_at, started_at, duration_seconds, from_bri.', secured: true, params: { id: 'Identifiant de la lampe' }, ok: { description: 'L’état de l’extinction.' }, errors: [404, 503] },
  { method: 'post', path: '/hue/lights/{id}/fade', group: 'Lumière', summary: 'Lancer l’extinction en douceur', description: 'La luminosité descend au minimum, puis la lampe s’éteint et retrouve sa luminosité d’avant. Le pont fait tout (transition et minuteur) : l’API peut s’arrêter. 409 si la lampe est éteinte ou injoignable.', secured: true, params: { id: 'Identifiant de la lampe' }, body: { description: 'La durée (15 par défaut).', required: false, schema: { type: 'object', properties: { minutes: { type: 'number', minimum: 1, maximum: 60 } } }, example: { minutes: 15 } }, ok: { description: 'L’extinction commence.' }, errors: [400, 404, 409, 503] },
  { method: 'delete', path: '/hue/lights/{id}/fade', group: 'Lumière', summary: 'Annuler l’extinction en douceur', description: 'Supprime le minuteur et rend la luminosité d’avant en 2 s. Sans corps.', secured: true, params: { id: 'Identifiant de la lampe' }, ok: { description: 'L’extinction est annulée.' }, errors: [404, 503] },

  // Prise
  { method: 'get', path: '/desk', group: 'Prise', summary: 'La mesure de la prise du bureau (Tapo P110)', description: 'watts (puissance actuelle), todayWh, monthWh, on, rssi, model. Lecture seule : cette prise n’est jamais commandée. 503 si elle n’est pas configurée, 502 si elle ne répond pas.', secured: true, ok: { description: 'La mesure de la prise.' }, errors: [502, 503] },
  { method: 'get', path: '/washer', group: 'Prise', summary: 'La mesure de la prise de la machine à laver (Tapo P110)', description: 'watts (puissance actuelle), todayWh, monthWh, on, rssi, model. Lecture seule : cette prise n’est jamais commandée. 503 si elle n’est pas configurée, 502 si elle ne répond pas.', secured: true, ok: { description: 'La mesure de la prise.' }, errors: [502, 503] },
  { method: 'get', path: '/fridge', group: 'Prise', summary: 'La mesure de la prise du frigo (Tapo P110)', description: 'watts (puissance actuelle), todayWh, monthWh, on, rssi, model. Lecture seule : cette prise n’est jamais commandée. 503 si elle n’est pas configurée, 502 si elle ne répond pas.', secured: true, ok: { description: 'La mesure de la prise.' }, errors: [502, 503] },
  { method: 'get', path: '/rack', group: 'Prise', summary: 'La mesure de la prise de la baie réseau (Tapo P110)', description: 'watts (puissance actuelle), todayWh, monthWh (comptés par la prise), on, rssi, model. Lecture seule : cette prise ne se commande pas.', secured: true, ok: { description: 'La mesure de la prise.' }, errors: [502, 503] },
  { method: 'get', path: '/plug', group: 'Prise', summary: 'La prise connectée (chauffage)', description: 'alias, model, on, rssi, onTime, timerSeconds (ce qui reste du minuteur), offOnMotion, watts (puissance mesurée, prise Tapo seulement).', secured: true, ok: { description: 'L’état de la prise.' }, errors: [502, 503] },
  {
    method: 'post',
    path: '/plug',
    group: 'Prise',
    summary: 'Allumer (avec une durée) ou éteindre la prise',
    description: 'Allumer sans durée est refusé : la prise ne reste jamais allumée sans fin. Le minuteur est celui de la prise, elle s’éteint même si l’API tombe.',
    secured: true,
    body: {
      description: 'on, et minutes (1 à 120) pour allumer ; offOnMotion éteint au premier mouvement du détecteur intérieur.',
      schema: { type: 'object', properties: { on: flag, minutes: { type: 'integer', minimum: 1, maximum: 120 }, offOnMotion: flag }, required: ['on'] },
      example: { on: true, minutes: 5, offOnMotion: true },
    },
    ok: { description: 'L’état de la prise.' },
    errors: [400, 502, 503],
  },
  { method: 'get', path: '/plug/heating', group: 'Prise', summary: 'Le chauffage automatique : réglages et état', description: 'enabled, thresholdC, minutes, cooldownMinutes, motionGuard, lastActivationAt, nextAllowedAt, temperature, night, cold.', secured: true, ok: { description: 'La règle et son état.' }, errors: [503] },
  {
    method: 'put',
    path: '/plug/heating',
    group: 'Prise',
    summary: 'Changer les réglages du chauffage automatique',
    description: 'Une valeur absente garde l’ancienne.',
    secured: true,
    body: {
      description: 'Réglages de la règle.',
      schema: {
        type: 'object',
        properties: { beta: flag, enabled: flag, thresholdC: { type: 'number', minimum: -30, maximum: 30 }, minutes: { type: 'integer', minimum: 1, maximum: 120 }, cooldownMinutes: { type: 'integer', minimum: 1, maximum: 1440, description: 'Au moins minutes' }, motionGuard: { type: 'boolean', description: 'Un mouvement du détecteur intérieur éteint le chauffage' } },
      },
      example: { thresholdC: 3, minutes: 5, cooldownMinutes: 20 },
    },
    ok: { description: 'Les réglages et l’état.' },
    errors: [400, 503],
  },
  { method: 'get', path: '/plug/log', group: 'Prise', summary: 'Le journal des activations du chauffage', description: 'Le plus récent d’abord : at, origin (auto ou manuel), minutes, temperature, note, cost (euros).', secured: true, query: [{ name: 'limit', description: 'Nombre de lignes (1 à 500, 50 par défaut)', schema: { type: 'integer', minimum: 1, maximum: 500 } }], ok: { description: 'Les lignes du journal.' }, errors: [400, 503] },

  // Clim
  { method: 'get', path: '/ac', group: 'Clim', summary: 'Les climatisations Mitsubishi', description: 'Par unité : id, name, reachable, power, mode, targetTemp, roomTemp, fan, vane, wideVane, rssi (signal WiFi du module en dBm, null inconnu), watts (puissance électrique dite par l’unité, null inconnue ; chambre Matou : le groupe extérieur entier), energyKwh (compteur de l’unité depuis sa pose). Injoignable : reachable false.', secured: true, ok: { description: 'Les unités.' }, errors: [503] },
  { method: 'get', path: '/ac/schedule', group: 'Clim', summary: 'Les clims programmées', description: 'enabled, units, on et off (HH:MM, heure de Paris) ; par défaut les chambres de 8 h à 10 h. Document ac-schedule de house_state.', secured: true, ok: { description: 'Le réglage.', example: { enabled: true, units: ['chambre-invite', 'chambre-matou'], on: '08:00', off: '10:00' } }, errors: [503] },
  { method: 'put', path: '/ac/schedule', group: 'Clim', summary: 'Activer ou couper les clims programmées', secured: true, body: { description: 'L’état voulu.', schema: { type: 'object', properties: { enabled: flag }, required: ['enabled'] }, example: { enabled: false } }, ok: { description: 'Le réglage.' }, errors: [400, 503] },
  { method: 'get', path: '/ac/outdoor-rule', group: 'Clim', summary: 'La clim du salon selon le dehors', description: 'enabled, step (dernier palier envoyé : freezing (0 °C ou moins), cold (moins de 5), mild (5 à 15), off (plus de 15), ou null) et outsideTemp (°C, null inconnue). Document ac-outdoor de house_state.', secured: true, ok: { description: 'La règle.', example: { enabled: true, step: 'cold', outsideTemp: 3 } }, errors: [503] },
  { method: 'put', path: '/ac/outdoor-rule', group: 'Clim', summary: 'Activer ou couper la clim du salon selon le dehors', description: 'Couper n’envoie aucun ordre ; rallumer envoie le palier du moment.', secured: true, body: { description: 'L’état voulu.', schema: { type: 'object', properties: { enabled: flag }, required: ['enabled'] }, example: { enabled: false } }, ok: { description: 'enabled et step.' }, errors: [400, 503] },
  {
    method: 'post',
    path: '/ac/{id}',
    group: 'Clim',
    summary: 'Changer une climatisation',
    description: 'Un ou plusieurs réglages ; les autres ne bougent pas. Rend l’état d’avant avec le changement, sans relire le module (2 à 3 s).',
    secured: true,
    params: { id: 'Identifiant de l’unité (AC_UNITS)' },
    body: {
      description: 'Les réglages à changer.',
      schema: {
        type: 'object',
        properties: {
          on: flag,
          mode: { type: 'string', enum: ['heat', 'cool', 'dry', 'fan', 'auto'] },
          temperature: { type: 'number', minimum: 16, maximum: 31, description: 'Par pas de 0,5' },
          fan: { type: 'string', enum: ['auto', 'quiet', '1', '2', '3', '4'] },
          vane: { type: 'string', enum: ['auto', '1', '2', '3', '4', '5', 'swing'] },
          wideVane: { type: 'string', enum: ['left', 'left-center', 'center', 'right-center', 'right', 'swing'] },
        },
      },
      example: { on: true, mode: 'heat', temperature: 21, fan: 'auto' },
    },
    ok: { description: 'L’unité.' },
    errors: [400, 404, 502, 503],
  },

  // Volet
  { method: 'get', path: '/shutters', group: 'Volet', summary: 'Les volets roulants', description: 'mock vrai : simulation, aucun signal radio. Par volet : id, name, lastCommand, lastAt, closeSeconds, halfRunning, auto.', secured: true, ok: { description: 'Les volets.' }, errors: [503] },
  { method: 'post', path: '/shutters/{id}', group: 'Volet', summary: 'Envoyer un ordre à un volet', description: 'Tout autre ordre au même volet annule une fermeture à moitié en cours.', secured: true, params: { id: 'Identifiant du volet' }, body: { description: 'L’ordre.', schema: { type: 'object', properties: { command: { type: 'string', enum: ['up', 'down', 'stop'] } }, required: ['command'] }, example: { command: 'up' } }, ok: { description: 'Le volet.' }, errors: [400, 404, 502, 503] },
  { method: 'post', path: '/shutters/{id}/half', group: 'Volet', summary: 'Fermer à moitié', description: 'Monte, attend le temps de fermeture, descend puis stoppe à la moitié ; la suite tourne en tâche de fond. 409 sans temps de fermeture (SHUTTERS).', secured: true, params: { id: 'Identifiant du volet' }, ok: { status: 202, description: 'Commencé.' }, errors: [404, 409, 502, 503] },
  { method: 'put', path: '/shutters/{id}/auto', group: 'Volet', summary: 'L’action automatique d’un volet', description: 'open : ouvrir au lever du soleil, close : fermer à son coucher ; une option absente garde sa valeur.', secured: true, params: { id: 'Identifiant du volet' }, body: { description: 'Les options.', schema: { type: 'object', properties: { open: flag, close: flag } }, example: { open: true, close: true } }, ok: { description: 'Le volet.' }, errors: [400, 404, 503] },

  // Box
  { method: 'get', path: '/box', group: 'Box', summary: 'La Freebox', description: 'configured, reachable, model, firmware, uptime, connection, wifi, les appareils (dont signal : dBm mesuré par la box pour un appareil de son WiFi, null câblé ou absent ; band : bande du point d’accès) et signalAccess (stations WiFi lues : ok, denied faute de droit, error). Sans jeton : 200 avec configured false.', secured: true, ok: { description: 'L’état de la box.' } },
  { method: 'get', path: '/box/guest-wifi', group: 'Box', summary: 'Le WiFi invité', description: 'ssid, password, description, maxUses, users. Le mot de passe n’est pas dans GET /box.', secured: true, ok: { description: 'Le WiFi invité.' }, errors: [404, 502, 503] },
  { method: 'get', path: '/box/guests', group: 'Box', summary: 'Les invités de la box', description: 'Tout appareil hors de la maison (table box_known) : filterState (filtrage MAC du WiFi), guests (mac, name, ip, type, vendor, firstSeen, lastSeen, active, excluded) et events (connect ou disconnect, le plus récent d’abord).', secured: true, query: [{ name: 'limit', description: 'Nombre d’événements (1 à 500, 100 par défaut)', schema: { type: 'integer', minimum: 1, maximum: 500 } }], ok: { description: 'Le résumé, les invités et les événements.' }, errors: [400, 503] },
  { method: 'put', path: '/box/guests/{mac}/exclude', group: 'Box', summary: 'Exclure ou réadmettre un invité du WiFi', description: 'Filtrage par adresse MAC du WiFi de la box (liste noire) : ne coupe que le WiFi, pas un appareil branché par câble. Exige le droit « Modification des réglages » de l’application. 409 si la box est en liste blanche.', secured: true, params: { mac: 'Adresse MAC de l’invité' }, body: { description: 'Exclure ou réadmettre.', schema: { type: 'object', properties: { excluded: bool('true : exclu') }, required: ['excluded'] }, example: { excluded: true } }, ok: { description: 'L’état voulu.', example: { excluded: true } }, errors: [400, 404, 409, 502, 503] },
  { method: 'get', path: '/box/known', group: 'Box', summary: 'Les appareils de la maison', description: 'La liste {mac, name, ip} de la table box_known (photo des appareils actifs au premier tour de House Sync, puis ceux ajoutés).', secured: true, ok: { description: 'Les appareils de la maison.' }, errors: [503] },
  { method: 'put', path: '/box/known', group: 'Box', summary: 'Ajouter un appareil à la maison', description: 'Ajoute la MAC à la maison (table box_known), la retire des invités et efface ses connexions (la box n’est pas touchée).', secured: true, body: { description: 'La MAC de l’appareil.', schema: { type: 'object', properties: { mac: { type: 'string' } }, required: ['mac'] }, example: { mac: 'AA:BB:CC:DD:EE:FF' } }, ok: { description: 'L’appareil ajouté.' }, errors: [400, 503] },
  { method: 'delete', path: '/box/known/{mac}', group: 'Box', summary: 'Retirer un appareil de la maison', description: 'Sans toucher à la box : l’appareil sort de la liste de la maison et devient un invité (liste « Appareils invités »).', secured: true, params: { mac: 'Adresse MAC, par exemple 82:F4:D3:AA:32:29' }, ok: { description: 'La maison.' }, errors: [400, 404, 503] },
  { method: 'put', path: '/box/wifi', group: 'Box', summary: 'Allumer ou éteindre le WiFi', secured: true, body: { description: 'Le WiFi voulu.', schema: { type: 'object', properties: { enabled: bool('true : allumé') }, required: ['enabled'] }, example: { enabled: true } }, ok: { description: 'L’état du WiFi.', example: { enabled: true } }, errors: [400, 502, 503] },

  // TV

  // IA
  { method: 'get', path: '/ai', group: 'IA', summary: 'La conversation', description: 'Tous les messages (question, réponse, séparateur de nouvelle conversation), seenAt (jusqu’où le chat a été vu, commun à tous les appareils), les 30 derniers récaps (recaps) et ce que Claude fait pour la question en cours (progress : id, startedAt, steps ; null sans question). Pas avec la clé de Claude. Document ai-chat de house_state.', secured: true, ok: { description: 'messages et progress.', example: { messages: [{ id: 'q1', role: 'user', text: 'Combien de clips cette nuit ?', at: 1796064125, status: 'done' }, { id: 'a1', role: 'assistant', text: '12 clips.', at: 1796064140, status: 'done' }], progress: null } }, errors: [403, 503] },
  { method: 'put', path: '/ai/seen', group: 'IA', summary: 'Le chat est vu', description: 'La fenêtre du chat est ouverte sur un appareil : seenAt (secondes depuis 1970) avance pour **tous** les appareils, la pastille des non lus repart de zéro partout. Ne recule jamais. Pas avec la clé de Claude.', secured: true, ok: { description: 'seenAt.', example: { seenAt: 1796164632 } }, errors: [403, 503] },
  { method: 'post', path: '/ai', group: 'IA', summary: 'Poser une question', description: 'Une seule question à la fois (409 si une autre n’est pas répondue). Le service house-ai du mini PC la pose à Claude, en lecture seule. Pas avec la clé de Claude.', secured: true, body: { description: 'La question.', schema: { type: 'object', properties: { text: { type: 'string', maxLength: 8000 } }, required: ['text'] }, example: { text: 'Combien de clips cette nuit ?' } }, ok: { description: 'La conversation.' }, errors: [400, 403, 409, 503] },
  { method: 'post', path: '/ai/cancel', group: 'IA', summary: 'Abandonner la question en cours', description: 'La question passe en erreur ; le service arrête Claude à son prochain envoi (409).', secured: true, ok: { description: 'La conversation.' }, errors: [403, 409, 503] },
  { method: 'get', path: '/ai/next', group: 'IA', summary: 'La question à traiter', description: 'Pour le service house-ai (clé X-Claude-Key) : la question en attente ou en cours, avec la session de claude -p à reprendre ; 204 sans question.', secured: true, ok: { description: 'id, text, session, status.', example: { id: 'q1', text: 'Combien de clips cette nuit ?', session: null, status: 'pending' } }, errors: [503] },
  { method: 'put', path: '/ai/{id}/start', group: 'IA', summary: 'Le service commence la question', secured: true, params: { id: 'Identifiant de la question' }, ok: { description: 'La question est en cours.' }, errors: [400, 409, 503] },
  { method: 'put', path: '/ai/{id}/progress', group: 'IA', summary: 'Une étape du travail de Claude', description: 'Gardée en mémoire (30 dernières), montrée sous la question. 409 : la question n’est plus à traiter (annulée).', secured: true, params: { id: 'Identifiant de la question' }, body: { description: 'L’étape.', schema: { type: 'object', properties: { step: { type: 'string', maxLength: 200 } }, required: ['step'] }, example: { step: 'Lance un script Python' } }, ok: { description: 'Le nombre d’étapes.' }, errors: [400, 409, 503] },
  { method: 'put', path: '/ai/{id}/answer', group: 'IA', summary: 'La réponse de Claude', description: 'La réponse (ou l’erreur), et la session à reprendre pour la question suivante. 409 : la question n’est plus à traiter.', secured: true, params: { id: 'Identifiant de la question' }, body: { description: 'La réponse.', schema: { type: 'object', properties: { text: text, session: { type: 'string', nullable: true }, error: flag }, required: ['text'] }, example: { text: '12 clips.', session: '3f1c…', error: false } }, ok: { description: 'La question est répondue.' }, errors: [400, 409, 503] },

  { method: 'get', path: '/ai/automations', group: 'IA', summary: 'Les automatismes de Claude', description: 'recaps (les récaps de 8 h et 20 h), alerts (les alertes des caméras dans le chat) et emptyClips (la suppression des clips où le scan ne voit rien), activés par défaut. Aussi avec la clé de Claude. Document claude-automations de house_state.', secured: true, ok: { description: 'recaps, alerts et emptyClips.', example: { recaps: true, alerts: true, emptyClips: true } }, errors: [503] },
  { method: 'put', path: '/ai/automations', group: 'IA', summary: 'Activer ou couper un automatisme de Claude', description: 'Onglet Automatisations. Pas avec la clé de Claude.', secured: true, body: { description: 'Un ou plusieurs interrupteurs.', schema: { type: 'object', properties: { recaps: flag, alerts: flag, emptyClips: flag, scan: flag } }, example: { emptyClips: false } }, ok: { description: 'Les trois interrupteurs.' }, errors: [400, 403, 503] },
  { method: 'get', path: '/recaps', group: 'IA', summary: 'Les récaps', description: 'Les récaps de la nuit (à 8 h) et de la journée (à 20 h) écrits par le Claude du mini PC, le plus récent d’abord, avec la note de chaque point. Aussi dans GET /ai. Pas avec la clé de Claude. Document ai-recaps de house_state.', secured: true, ok: { description: 'recaps.' }, errors: [403, 503] },
  { method: 'post', path: '/recaps', group: 'IA', summary: 'Écrire un récap', description: 'Pour house-recap (clé X-Claude-Key). Un point est un texte (montré) ou {text, more} (more : rangé sous « Voir plus », pas intéressant pour l’utilisateur selon Claude). Un récap de même sorte et même période remplace l’ancien.', secured: true, body: { description: 'Le récap.', schema: { type: 'object', properties: { kind: { type: 'string', enum: ['night', 'day'] }, from: { type: 'number' }, to: { type: 'number' }, title: text, summary: text, points: { type: 'array', maxItems: 80, items: { oneOf: [text, { type: 'object', properties: { text, more: flag }, required: ['text'] }] } }, focus: { type: 'string', maxLength: 6000 } }, required: ['kind', 'from', 'to', 'title', 'summary', 'points'] }, example: { kind: 'night', from: 1796065200, to: 1796108400, title: 'Nuit calme', summary: 'Peu de passages.', points: ['🦊 Un renard au potager à 3 h 12'] } }, ok: { description: 'Le récap gardé.' }, errors: [400, 503] },
  { method: 'get', path: '/recaps/feedback', group: 'IA', summary: 'Les points notés', description: 'Pour house-recap (clé X-Claude-Key) : les 80 derniers points notés par l’utilisateur et la mémoire de Claude (focus : ce qu’il a appris de ce qui compte), pour garder ce qui l’intéresse.', secured: true, ok: { description: 'points (at, kind, text, rating) et focus.' }, errors: [503] },
  { method: 'put', path: '/recaps/{id}/points/{point}', group: 'IA', summary: 'Noter un point d’un récap', description: 'interesting, boring ou null (retire la note). Pas avec la clé de Claude.', secured: true, params: { id: 'Identifiant du récap', point: 'Identifiant du point' }, body: { description: 'La note.', schema: { type: 'object', properties: { rating: { type: 'string', enum: ['interesting', 'boring'], nullable: true } }, required: ['rating'] }, example: { rating: 'interesting' } }, ok: { description: 'La note gardée.' }, errors: [400, 403, 404, 503] },
  // Page invité du réseau (/chezmatou) : leur propre garde, pas la clé de la WebApp
  { method: 'get', path: '/guest-lan/link', group: 'Page du réseau', summary: 'L’adresse de la page du réseau', description: 'Derrière la clé de la WebApp : la SEULE route qui rend LAN_KEY (dans `url`), avec l’état des interrupteurs de House Sync (enabled, cameras, shutters, lights, ac).', secured: true, ok: { description: 'configured, url (null sans LAN_KEY) et les interrupteurs.' } },
  { method: 'get', path: '/lan/state', group: 'Page du réseau', summary: 'Ce que la page du réseau montre', description: 'access (les interrupteurs), cameras, shutters, lights, ac : une partie coupée vaut null. Sans la clé de la WebApp : réseau local ET en-tête X-Lan-Key (LAN_KEY) ; coupé dans House Sync : 403 {"error":"désactivé"}.', secured: false, ok: { description: 'L’état.' }, errors: [401, 403, 429, 503] },
  { method: 'get', path: '/lan/token', group: 'Page du réseau', summary: 'Le jeton des images (60 s)', description: 'La clé ne va jamais dans une adresse : la page l’échange contre un jeton signé de 60 s pour /lan/stream et /lan/frame. Sans la clé de la WebApp : réseau local ET en-tête X-Lan-Key (LAN_KEY) ; coupé dans House Sync : 403 {"error":"désactivé"}.', secured: false, ok: { description: 'token et expiresIn.' }, errors: [401, 403, 429, 503] },
  { method: 'get', path: '/lan/stream/{camera}', group: 'Page du réseau', summary: 'Le direct léger d’une caméra des perruches', description: 'MJPEG léger, voliere-interieur ou voliere-exterieur seulement ; `?t=` : le jeton de /lan/token (ou l’en-tête de la clé).', secured: false, params: { camera: 'voliere-interieur ou voliere-exterieur' }, query: [{ name: 't', description: 'Le jeton de /lan/token', schema: text }], ok: { description: 'Le flux MJPEG.', contentType: 'multipart/x-mixed-replace' }, errors: [401, 403, 404, 429, 502, 503] },
  { method: 'get', path: '/lan/frame/{camera}', group: 'Page du réseau', summary: 'L’image d’une caméra des perruches', description: 'Comme /lan/stream, une seule image.', secured: false, params: { camera: 'voliere-interieur ou voliere-exterieur' }, query: [{ name: 't', description: 'Le jeton de /lan/token', schema: text }], ok: { description: 'L’image.', contentType: 'image/jpeg' }, errors: [401, 403, 404, 429, 502, 503] },
  { method: 'post', path: '/lan/shutters/{id}', group: 'Page du réseau', summary: 'Un ordre à un volet', description: 'up, down ou stop. Sans la clé de la WebApp : réseau local ET en-tête X-Lan-Key (LAN_KEY) ; coupé dans House Sync : 403 {"error":"désactivé"}.', secured: false, params: { id: 'Identifiant du volet' }, body: { description: 'L’ordre.', schema: { type: 'object', properties: { command: { type: 'string', enum: ['up', 'down', 'stop'] } }, required: ['command'] }, example: { command: 'up' } }, ok: { description: 'Le volet.' }, errors: [400, 401, 403, 404, 429, 502, 503] },
  { method: 'put', path: '/lan/lights/{id}', group: 'Page du réseau', summary: 'Allumer ou éteindre une lampe', description: 'Seulement {"on": bool} ; allumer = puissance max. Sans la clé de la WebApp : réseau local ET en-tête X-Lan-Key (LAN_KEY) ; coupé dans House Sync : 403 {"error":"désactivé"}.', secured: false, params: { id: 'Identifiant de la lampe du pont' }, body: onBody('Allumer ou éteindre.'), ok: { description: 'La lampe.' }, errors: [400, 401, 403, 404, 429, 502, 503] },
  { method: 'post', path: '/lan/ac/{id}', group: 'Page du réseau', summary: 'Régler une clim', description: 'on, mode, temperature (16 à 31, pas de 0,5) et/ou fan ; pas les ailettes. Sans la clé de la WebApp : réseau local ET en-tête X-Lan-Key (LAN_KEY) ; coupé dans House Sync : 403 {"error":"désactivé"}.', secured: false, params: { id: 'Identifiant de l’unité' }, body: { description: 'Les réglages.', schema: { type: 'object', properties: { on: flag, mode: { type: 'string', enum: ['heat', 'cool', 'dry', 'fan', 'auto'] }, temperature: { type: 'number' }, fan: text } }, example: { on: true, temperature: 21 } }, ok: { description: 'L’unité.' }, errors: [400, 401, 403, 404, 429, 502, 503] },
]
