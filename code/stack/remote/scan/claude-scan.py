#!/usr/bin/env python3
"""Le scan des clips par Claude, sur le mini PC (utilisateur Linux `claude`).

Liste les clips de toute couleur (sauf aux caméras de `--skip`), en fait des planches
contact (9 images par planche, 1 par seconde) et les montre à `claude -p`. Les clips où il voit quelque chose sont marqués dans House API
(`PUT /clips/<id>/claude`) avec leur catégorie (`KINDS` : humain, oiseau, chat, autre animal, autre) : la WebApp les montre de la couleur
de la catégorie ; ils sont gardés (House Sync ne les efface jamais).
Un clip où il est sûr de ne rien voir (réponse « none » explicite), ou un clip orange ou vert où il doute (hors volière), est signalé vide
(`kind: none` ; jamais une réponse manquante ou illisible, ni un clip pas regardé) : House Sync le supprime au tour suivant, si l'interrupteur « Supprimer les clips vides » est activé.
Chaque clip regardé (une catégorie, rien ou doute ; pas un clip illisible ni sans réponse) est ensuite marqué regardé (`PUT /clips/<id>/checked`) :
la WebApp ne montre un clip qu'une fois regardé (jamais un clip qui va être supprimé vide).

  claude-scan.sh --live [--model sonnet] [--skip a,b]      # chaque nouveau clip, dès qu'il est définitif (timer d'1 min)
  claude-scan.sh [--model sonnet] [--confirm <modèle>] [--clips id1,id2] [--from <epoch> --to <epoch>] [--camera c] [--skip a,b] [--dry-run] [--keep]

  claude-scan.sh --name-saved [--rename-generic] [--model sonnet] [--dry-run]  # propose un nom à chaque clip sauvegardé sans nom (le rattrapage, à la main ; --live le fait seul ensuite)

Sans `--live`, sans fenêtre ni `--clips` : de 8 h la veille à 8 h aujourd'hui (passage à la main).
`--dry-run` : montre ce que Claude a vu sans rien marquer ni signaler (pour comparer deux modèles sur les mêmes clips).
Détail : `remote/README.md`, « Scan des clips ».
"""
import argparse
import json
import math
import os
import re
import shutil
import ssl
import subprocess
import sys
import tempfile
import time
import unicodedata

# Les heures dans le journal et le prompt : celles de la maison (le mini PC est réglé en UTC).
os.environ.setdefault('TZ', 'Europe/Paris')
time.tzset()
import urllib.error
import urllib.request

API = os.environ.get('HOUSE_API', 'https://127.0.0.1:8080')
KEY_FILE = os.path.expanduser('~/.config/house/claude-key')
STATE_FILE = os.path.expanduser('~/.local/state/house-scan/last')
# Le mode --live : jusqu'où les clips ont été regardés, les identifiants déjà vus (5000 au plus), le verrou (deux passages ne se recouvrent jamais).
LIVE_STATE = os.path.expanduser('~/.local/state/house-scan/live')
LIVE_CHECKED = os.path.expanduser('~/.local/state/house-scan/live-checked')
LIVE_LOCK = os.path.expanduser('~/.cache/house-scan/live.lock')
LIVE_KEEP = 5000
# Un clip est définitif quand l'enregistreur l'a étiqueté (`labelled` de House API : pluie, feuillage ou mouvement, 1 à 2 min après sa fin,
# LABEL_DELAY_SECONDS de motion) et que House Sync l'a copié (`clip`). Avant l'étiquette, un clip orange peut encore devenir bleu ou vert :
# on ne le regarde jamais (une nuit de pluie, ce serait des centaines d'appels de Claude). Plus de fusion depuis le 1er déc 2026 : un clip ne grandit plus.
# On préfère sa copie légère H.264 (plus petite à télécharger et à décoder) : un clip étiqueté sans elle attend au plus LIVE_H264_WAIT_SECONDS.
LIVE_H264_WAIT_SECONDS = 10 * 60
# Les clips cherchés à chaque passage commencent au plus LIVE_MARGIN_SECONDS avant le passage précédent, et jamais plus de LIVE_MARGIN_SECONDS avant maintenant :
# un clip pas encore prêt (copie ou étiquette en retard, enregistreur arrêté un moment, clips copiés d'un coup à la fin de la pluie : House Sync ne copie rien
# pendant, un clip de 08:16 copié à 10:26 était sorti d'une fenêtre de 2 h) est repris au passage suivant. Un clip plus vieux n'est jamais repris tout seul
# (le rattrapage de l'historique se fait à la main). Les clips déjà regardés sont écartés : `checked` de House API, et LIVE_CHECKED (tentés, même sans réponse).
LIVE_MARGIN_SECONDS = 24 * 3600
# Premier passage (pas d'état) : seulement les clips de la dernière heure, pas tout l'historique.
LIVE_FIRST_SECONDS = 3600
CACHE = os.path.expanduser('~/.cache/house-scan')
HERE = os.path.dirname(os.path.abspath(__file__))
ZOOM = os.path.join(HERE, 'zoom.sh')
CLAUDE = shutil.which('claude') or os.path.expanduser('~/.local/bin/claude')
# Tous les clips sont regardés, pluie (bleu) et feuillage (vert) compris (essai du 1er déc 2026 : « on verra si ça tient » pour le quota).
IGNORED = set()
# Tout clip où Claude ne voit rien peut être signalé vide, quelle que soit sa couleur (orange, violet, bleu, vert) ; un sauvegardé ou repéré, jamais.
EMPTY_LABELS = {'motion', 'eyes', 'rain', 'foliage'}
# Un doute n'est pas gardé non plus sur un clip orange (mouvement) ou vert (feuillage), sauf aux caméras de la volière.
DOUBT_DROPPED_LABELS = {'motion', 'foliage'}
AVIARY_CAMERAS = {'voliere-interieur', 'voliere-exterieur'}
BATCH = 4  # Clips par appel : au-delà, le modèle perd les premières planches de vue (essai du 30 nov 2026 : 12 était trop).
SHEET = 9
# Au plus 15 planches par clip (135 images) : au-delà de 2 min 15 s, une image toutes les N secondes sur toute la durée.
MAX_SHEETS = 15
# Un clip de pluie ou de feuillage (rarement utile, souvent long) : une image toutes les 5 s au plus serrées, au lieu d'une par seconde.
COARSE_LABELS = {'rain', 'foliage'}
COARSE_STEP = 5
# Un clip de plus de 30 min est un clip resté ouvert par erreur (30 nov 2026 : deux de 1 h 15, 3,5 Go chacun) : pas regardé.
MAX_SECONDS = 1800
# Les catégories marquées « repéré » : humain, oiseau, chat, autre animal, autre (inhabituel, rare). House API accepte aussi l'ancien `animal`
# pour un chat ou un oiseau (il le range d'après la note).
KINDS = ('person', 'bird', 'cat', 'animal', 'other')
KIND_NAMES = {'person': 'humains', 'bird': 'oiseaux', 'cat': 'chats', 'animal': 'autres animaux', 'other': 'autres'}
# L'API écoute en local avec le certificat de la maison (pour mini.local) : en bouclage, pas de vérification du nom.
CONTEXT = ssl._create_unverified_context()

PROMPT = """Tu regardes des clips de caméras de surveillance d'une maison avec jardin et volière (perruches). Pour chaque clip, tu as des
planches contact : chaque planche = 9 images en grille 3 x 3, une image toutes les P secondes (P est donné pour chaque clip, 1 le plus souvent),
à lire de gauche à droite puis de haut en bas ; la planche n (n = 0, 1, 2...) commence à la seconde 9 x n x P du clip. Les images de nuit sont en noir et blanc (infrarouge).

Dis pour chaque clip ce que tu vois, par une catégorie :
- person : une PERSONNE (homme, femme, enfant), même partielle : une jambe, une silhouette ;
- bird : un OISEAU (y compris les perruches de la volière) ;
- cat : un CHAT ;
- animal : un AUTRE ANIMAL (renard, fouine, hérisson, rongeur, chien, chevreuil...) ;
- other : quelque chose de FRANCHEMENT INHABITUEL qui n'est ni une personne ni un animal (un drone, de la fumée, un objet qui bouge seul...).
  Très rare : jamais pour la pluie, le vent, les insectes, les araignées et leurs toiles sur l'objectif, les ombres, les phares, les feuilles,
  les reflets ou les variations de lumière ;
- none : rien de tout ça (ignore les insectes, les araignées et leurs toiles, les feuilles, la pluie, les reflets et les variations de lumière) ;
- doubt : tu n'es pas sûr.
Plusieurs choses dans un clip : une seule catégorie, dans cet ordre d'importance : person, animal, bird, cat, other.

En cas de doute sur une image (forme floue, deux yeux qui brillent), tu peux demander la vraie image en pleine résolution :
lance `{zoom} <id du clip> <seconde>`, il écrit le chemin d'une image JPEG que tu lis ensuite avec Read.

Les clips :
{clips}

Réponds UNIQUEMENT par un tableau JSON, un objet par clip, sans texte autour :
[{{"id": "<id>", "kind": "person" | "bird" | "cat" | "animal" | "other" | "none" | "doubt", "note": "<ce que c'est, en 1 à 4 mots, sans phrase : « homme », « 2 merles », « chat roux », « renard », « drone » ; pour none, vide ; pour doubt, ce qu'on croit voir : « forme sombre »>"}}]
"""


def log(text):
    print(text, flush=True)


def api(path, method='GET', body=None, key=''):
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(API + path, data=data, method=method, headers={'X-Claude-Key': key, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, context=CONTEXT, timeout=60) as res:
        return res.read()


def events_between(key, start, end):
    return json.loads(api(f'/events?from={int(start)}&to={int(end)}&limit=1000', key=key))


def events_by_slice(key, start, end, step=4 * 3600):
    """Les événements de la fenêtre, par tranches de 4 h (House API en rend 1000 au plus par requête : 24 h de pluie en font davantage) ; un événement à cheval sur deux tranches n'est rendu qu'une fois."""
    found = {}
    at = start
    while at < end:
        for event in events_between(key, at, min(at + step, end)):
            found[event['id']] = event
        at += step
    return list(found.values())


def wanted(event):
    return event.get('clip') and event.get('label') not in IGNORED


def time_of(clip_id):
    match = re.match(r'^(\d+(?:\.\d+)?)', clip_id)
    return float(match.group(1)) if match else None


def find_clips(key, ids):
    """Les événements de ces identifiants : cherchés autour de l'instant de leur nom, sinon dans les 7 derniers jours."""
    found = {}
    for clip_id in ids:
        at = time_of(clip_id)
        start, end = (at - 600, at + 600) if at else (time.time() - 7 * 86400, time.time())
        for event in events_between(key, start, end):
            if event['id'] == clip_id:
                found[clip_id] = event
    missing = [clip_id for clip_id in ids if clip_id not in found]
    if missing:
        log('Introuvables : ' + ', '.join(missing))
    return [found[clip_id] for clip_id in ids if clip_id in found]


def download(key, path, target):
    req = urllib.request.Request(API + path, headers={'X-Claude-Key': key})
    with urllib.request.urlopen(req, context=CONTEXT, timeout=300) as res, open(target, 'wb') as out:
        shutil.copyfileobj(res, out)


def sheets_of(key, event, work):
    """Les planches contact d'un clip (copie légère H.264 si elle existe), dans work/<id>/."""
    folder = os.path.join(work, event['id'])
    os.makedirs(folder, exist_ok=True)
    video = os.path.join(folder, 'clip.mp4')
    download(key, event.get('clip_h264') or event['clip'], video)
    probe = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video], capture_output=True, text=True)
    try:
        seconds = float(probe.stdout.strip())
    except ValueError:
        seconds = 0.0
    if seconds > MAX_SECONDS:
        os.remove(video)
        raise OSError(f'clip de {seconds / 60:.0f} min, trop long : ignoré')
    step = max(COARSE_STEP if event.get('label') in COARSE_LABELS else 1, math.ceil(seconds / (MAX_SHEETS * SHEET)))
    event['_step'] = step
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', video, '-vf', f'fps=1/{step},scale=480:-2,tile=3x{SHEET // 3}', os.path.join(folder, 'sheet-%02d.jpg')], check=True)
    os.remove(video)
    return sorted(os.path.join(folder, name) for name in os.listdir(folder) if name.startswith('sheet-'))


USAGE = {}


def ask(model, batch, work):
    lines = []
    for event, sheets in batch:
        start = time.strftime('%d/%m %H:%M', time.localtime(event.get('clip_started_at') or event['started_at']))
        lines.append(f"- id {event['id']} : caméra {event['camera']}, {start}, P = {event.get('_step', 1)} s, planches : " + ', '.join(sheets))
    prompt = PROMPT.format(zoom=ZOOM, clips='\n'.join(lines))
    answers = run_claude(model, prompt, work)
    return None if answers is None else {str(item.get('id')): item for item in answers if isinstance(item, dict)}


def run_claude(model, prompt, work):
    """Un appel de `claude -p` : la liste JSON de sa réponse (None si illisible) ; ce qu'il a consommé va dans USAGE."""
    env = dict(os.environ, HOUSE_SCAN_WORK=work)
    result = subprocess.run([CLAUDE, '-p', '--model', model, '--output-format', 'json', '--allowedTools', 'Read', f'Bash({ZOOM}:*)'], input=prompt, capture_output=True, text=True, cwd=work, env=env, timeout=1800)
    # La sortie JSON de `claude -p` : la réponse (`result`) et ce que l'appel a consommé (tokens, coût équivalent API, durée), cumulé dans USAGE.
    try:
        reply = json.loads(result.stdout)
    except json.JSONDecodeError:
        reply = {'result': result.stdout}
    text = str(reply.get('result', ''))
    usage = reply.get('usage') or {}
    for name in ('input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens', 'output_tokens'):
        USAGE[name] = USAGE.get(name, 0) + int(usage.get(name) or 0)
    USAGE['cost'] = USAGE.get('cost', 0) + float(reply.get('total_cost_usd') or 0)
    USAGE['turns'] = USAGE.get('turns', 0) + int(reply.get('num_turns') or 0)
    start, end = text.rfind('['), text.rfind(']')
    try:
        answers = json.loads(text[start:end + 1]) if start != -1 and end > start else []
    except json.JSONDecodeError:
        answers = []
    if not answers and '[]' not in text:
        log(f'Réponse illisible de {model} (code {result.returncode}) : {text[-500:]!r} {result.stderr[-300:]!r}')
        return None
    return answers or []


def look(model, items, work):
    """Ce que le modèle voit dans chaque clip, par lots de BATCH : {id: {kind, note}}."""
    seen = {}
    for index in range(0, len(items), BATCH):
        answers = ask(model, items[index:index + BATCH], work)
        if answers is None:
            raise RuntimeError(f'{model} n’a pas répondu')
        seen.update(answers)
    return seen


def read_checked():
    try:
        with open(LIVE_CHECKED) as file:
            return [line.strip() for line in file if line.strip()]
    except OSError:
        return []


def write_state(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path + '.tmp', 'w') as file:
        file.write(text)
    os.replace(path + '.tmp', path)


def ready(event, now):
    """Le clip est définitif : fini, copié, étiqueté par l'enregistreur, avec sa copie légère (ou elle tarde trop)."""
    if not event.get('ended_at') or not event.get('clip') or event.get('labelled') is not True:
        return False
    return bool(event.get('clip_h264')) or now - event['ended_at'] >= LIVE_H264_WAIT_SECONDS


def live_events(key, now, skipped):
    """Les clips définitifs pas encore regardés (mode --live), du plus ancien au plus récent."""
    try:
        with open(LIVE_STATE) as file:
            since = float(file.read().strip()) - LIVE_MARGIN_SECONDS
    except (OSError, ValueError):
        since = now - LIVE_FIRST_SECONDS
    since = max(since, now - LIVE_MARGIN_SECONDS)
    checked = set(read_checked())
    # `wanted` après `ready` : l'étiquette (bleu, vert) n'est lue qu'une fois calculée.
    events = [event for event in events_by_slice(key, since, now)
              if ready(event, now) and wanted(event) and not event.get('claude') and not event.get('checked') and event['camera'] not in skipped and event['id'] not in checked]
    return sorted(events, key=lambda event: event['started_at']), now


def discarded(event, kind, unsure):
    """Vrai si le clip n'est pas à garder : rien de vu (toute couleur), ou un doute sur un clip orange ou vert hors volière, ou vert à la volière extérieure."""
    if kind == 'doubt':
        label = event.get('label')
        kept = AVIARY_CAMERAS if label != 'foliage' else AVIARY_CAMERAS - {'voliere-exterieur'}
        return label in DOUBT_DROPPED_LABELS and event['camera'] not in kept
    return kind == 'none' and event['id'] not in unsure and event.get('label') in EMPTY_LABELS


def scan(args, key, events, work):
    """Regarde les clips, marque ceux où il voit quelque chose (`KINDS`), signale vides ceux où il est sûr de ne rien voir ;
    rend {kind: nombre} et le nombre de clips lus."""
    items = []
    for event in events:
        try:
            items.append((event, sheets_of(key, event, work)))
        except (subprocess.CalledProcessError, urllib.error.URLError, OSError) as error:
            log(f"Clip {event['id']} illisible : {error}")
    seen = look(args.model, items, work) if items else {}
    model = args.model
    # Les clips où un passage a vu quelque chose ou douté : jamais signalés vides, même si le second passage ne voit rien.
    unsure = set()
    if args.confirm:
        again = [item for item in items if seen.get(item[0]['id'], {}).get('kind') != 'none']
        if again:
            confirmed = look(args.confirm, again, work)
            for event, _ in again:
                unsure.add(event['id'])
                # Pas de réponse du second passage : rien (ni repéré, ni vide).
                seen[event['id']] = confirmed.get(event['id'], {})
            model = f'{args.model} + {args.confirm}'
    found = {kind: 0 for kind in KINDS + ('none',)}
    checked = 0
    for event, _ in items:
        answer = seen.get(event['id'])
        if not answer:
            # Le modèle n'a rien dit de ce clip : ni repéré ni vide (il sera revu à la main au besoin).
            log(f"{event['id']} ({event['camera']}) : pas de réponse")
            continue
        kind, note = answer.get('kind'), str(answer.get('note', ''))[:200]
        log(f"{event['id']} ({event['camera']}) : {kind}{' – ' + note if note else ''}")
        if kind in KINDS:
            found[kind] += 1
            if not args.dry_run:
                api(f"/clips/{event['id']}/claude", 'PUT', {'kind': kind, 'note': note, 'model': model[:40]}, key)
        elif not args.keep and discarded(event, kind, unsure) and not event.get('saved') and not event.get('claude'):
            # Rien à garder : signalé vide (House API range la décision si l'interrupteur est activé, House Sync supprime).
            found['none'] += 1
            if not args.dry_run:
                # Un refus (clip parti entre-temps) ne fait pas rater le passage : le clip n'est simplement pas signalé.
                try:
                    reply = json.loads(api(f"/clips/{event['id']}/claude", 'PUT', {'kind': 'none', 'note': '', 'model': model[:40]}, key))
                except urllib.error.HTTPError as error:
                    log(f"{event['id']} : vide, non signalé (HTTP {error.code})")
                    continue
                if not reply.get('stored'):
                    log(f"{event['id']} : vide, non rangé (interrupteur coupé ou clip protégé)")
        if (kind in KINDS or kind in ('none', 'doubt')) and not args.dry_run:
            # Regardé, quoi qu'il y ait vu : la WebApp peut le montrer (après le signalement vide : un clip qui va être supprimé n'est jamais montré).
            # Un refus (clip parti entre-temps) ne fait pas rater le passage.
            try:
                # Le résultat de l'analyse (positif, négatif, doute) : House API le journalise (`claude-scan-log`), House Sync le range dans la table `claude_scans`.
                result = 'positive' if kind in KINDS else 'negative' if kind == 'none' else 'doubt'
                api(f"/clips/{event['id']}/checked", 'PUT', {'result': result, 'kind': kind if kind in KINDS else None, 'note': note, 'model': model[:40]}, key)
                checked += 1
            except urllib.error.HTTPError as error:
                log(f"{event['id']} : non marqué regardé (HTTP {error.code})")
    found['checked'] = checked
    return found, len(items)


# Les noms des clips sauvegardés (« chat noir et blanc ») : une passe après chaque scan --live, et `--name-saved` à la main pour tous les clips déjà sauvegardés sans nom.
# Un seul appel de Claude pour NAME_BATCH clips ; aucun appel quand tous ont un nom. House API ne remplace jamais un nom posé (le sien ou celui de l'utilisateur).
NAME_BATCH = 4
NAME_SHEETS = 3  # Au plus 3 planches par clip (27 images, réparties sur toute la durée) : un nom n'en demande pas plus.
NAME_MAX_WORDS = 5
# Un clip que Claude n'arrive pas à nommer (illisible, pas de réponse) est repris au plus NAME_TRIES fois par le mode --live ; `--name-saved` les reprend tous.
NAME_TRIES = 3
NAME_TRIED = os.path.expanduser('~/.local/state/house-scan/named-tried')

NAME_PROMPT = """Tu regardes des clips de caméras de surveillance d'une maison avec jardin et volière (perruches). Pour chaque clip, tu as des
planches contact : chaque planche = 9 images en grille 3 x 3, prises à intervalles réguliers sur le clip, à lire de gauche à droite puis de haut en bas.
Les images de nuit sont en noir et blanc (infrarouge). Lis chaque planche avec Read.

Donne à chaque clip un NOM TRÈS SIMPLE : ce qu'on y voit de principal, en français, en 1 à 4 mots, en minuscules, sans ponctuation, sans phrase,
comme « chat noir et blanc », « corneille », « personne en rouge », « hérisson », « perruche bleue », « renard ». Ni la caméra, ni l'heure, ni « clip ».
Regarde vraiment la scène et nomme ce qu'on y VOIT : l'espèce de l'animal, sa couleur, ou la personne et son vêtement. Ne réponds JAMAIS « mouvement »,
« motion », « animal », « inconnu », « rien », « objet », « autre » ni « pluie » : ce sont des étiquettes d'un détecteur, pas une description. Si le clip ne montre
vraiment rien de reconnaissable, réponds avec un nom vide (""), le clip sera revu plus tard.

Les clips :
{clips}

Réponds UNIQUEMENT par un tableau JSON, un objet par clip, sans texte autour :
[{"id": "<id>", "name": "<le nom>"}]"""


# Les noms qui ne décrivent rien (étiquettes du détecteur, réponses vagues) : jamais posés, sans accent ni casse.
GENERIC_WORDS = {'mouvement', 'mouvements', 'motion', 'animal', 'animaux', 'inconnu', 'inconnue', 'rien', 'clip', 'objet', 'autre', 'eyes', 'pluie', 'feuillage',
                 'detecte', 'detectee', 'detection', 'pas', 'de', 'du', 'des', 'un', 'une', 'le', 'la', 'les', 'aucun', 'aucune', 'non', 'identifie', 'identifiee', 'visible', 'net'}


def plain(text):
    """Le texte en minuscules, sans accent."""
    return ''.join(char for char in unicodedata.normalize('NFD', str(text).lower()) if not unicodedata.combining(char))


def is_generic(text):
    """Vrai pour un nom qui ne décrit rien (« mouvement », « Animal », « pas de mouvement »…) : tous ses mots sont génériques."""
    words = re.sub(r"[^\w\s]|_", ' ', plain(text)).split()
    return bool(words) and all(word in GENERIC_WORDS for word in words)


def clean_name(text):
    """Le nom proposé, remis au propre : minuscules, sans ponctuation, 5 mots et 60 caractères au plus ; vide s'il n'y a rien ou s'il est générique."""
    words = re.sub(r"[^\w\s'’-]|_", ' ', str(text)).lower().split()
    name = ' '.join(words[:NAME_MAX_WORDS])[:60].strip()
    return '' if is_generic(name) else name


def read_name_tries():
    tries = {}
    try:
        with open(NAME_TRIED) as file:
            for line in file:
                if line.strip():
                    tries[line.strip()] = tries.get(line.strip(), 0) + 1
    except OSError:
        pass
    return tries


def remember_name_try(clip_id):
    os.makedirs(os.path.dirname(NAME_TRIED), exist_ok=True)
    with open(NAME_TRIED, 'a') as file:
        file.write(clip_id + '\n')


def name_saved(args, key, work, live, generic=False):
    """Propose un nom aux clips sauvegardés qui n'en ont pas (`GET /events?saved=1`, champ `name`) : une description très simple de ce que Claude y voit, posée
    par `PUT /clips/<id>/name`. Sans clip à nommer, aucun appel de Claude. En mode live, les clips déjà tentés NAME_TRIES fois sont laissés. Rend le nombre de noms posés.
    `generic` (--rename-generic) : reprend à la place les clips dont le nom est générique (« mouvement »), House API ne remplaçant qu'un nom posé par Claude."""
    tries = read_name_tries() if live else {}
    todo = [event for event in json.loads(api('/events?saved=1', key=key))
            if event.get('clip') and (is_generic(event.get('name')) if generic else not event.get('name')) and tries.get(event['id'], 0) < NAME_TRIES]
    if not todo:
        return 0
    log(f'{len(todo)} clips sauvegardés à nommer')
    named = 0
    for index in range(0, len(todo), NAME_BATCH):
        items = []
        for event in todo[index:index + NAME_BATCH]:
            try:
                sheets = sheets_of(key, event, work)
            except (subprocess.CalledProcessError, urllib.error.URLError, OSError) as error:
                log(f"Clip {event['id']} illisible : {error}")
                if live:
                    remember_name_try(event['id'])
                continue
            every = max(1, math.ceil(len(sheets) / NAME_SHEETS))
            items.append((event, sheets[::every][:NAME_SHEETS]))
        if not items:
            continue
        lines = [f"- id {event['id']} : planches : " + ', '.join(sheets) for event, sheets in items]
        answers = run_claude(args.model, NAME_PROMPT.replace('{clips}', '\n'.join(lines)), work) or []
        by_id = {str(item.get('id')): item for item in answers if isinstance(item, dict)}
        for event, _ in items:
            shutil.rmtree(os.path.join(work, event['id']), ignore_errors=True)
            name = clean_name((by_id.get(event['id']) or {}).get('name', ''))
            if not name:
                log(f"{event['id']} ({event['camera']}) : pas de nom")
                if live:
                    remember_name_try(event['id'])
                continue
            log(f"{event['id']} ({event['camera']}) : nom « {name} »")
            if args.dry_run:
                continue
            try:
                reply = json.loads(api(f"/clips/{event['id']}/name", 'PUT', {'name': name}, key))
            except urllib.error.HTTPError as error:
                log(f"{event['id']} : nom non posé (HTTP {error.code})")
                continue
            named += 1 if reply.get('stored') else 0
    log(f"{named} noms posés{' – rien posé (essai)' if args.dry_run else ''}")
    return named


def name_pass(args, key, live, generic=False):
    """Une passe des noms avec son dossier de travail. En mode live, une erreur est journalisée sans faire rater le scan ; à la main, elle remonte."""
    work = tempfile.mkdtemp(dir=CACHE)
    try:
        return name_saved(args, key, work, live, generic)
    except Exception as error:
        if not live:
            raise
        log(f'Noms des clips sauvegardés : {error}')
        return 0
    finally:
        shutil.rmtree(work, ignore_errors=True)


def scan_enabled(key):
    """L'interrupteur « Scan des clips » (onglet Automatisations). Illisible : le scan continue."""
    try:
        return json.loads(api('/ai/automations', key=key)).get('scan') is not False
    except (OSError, ValueError):
        return True


def main():
    parser = argparse.ArgumentParser(description='Le scan des clips par Claude')
    parser.add_argument('--model', default='sonnet')
    parser.add_argument('--confirm', default='')
    parser.add_argument('--clips', default='')
    parser.add_argument('--from', dest='start', type=float)
    parser.add_argument('--to', dest='end', type=float)
    parser.add_argument('--dry-run', action='store_true')
    parser.add_argument('--keep', action='store_true', help='ne signale aucun clip vide : rien ne sera supprimé (rattrapage de l\'historique)')
    parser.add_argument('--camera', default='', help='seulement cette caméra (fenêtre de temps)')
    parser.add_argument('--skip', default='', help='caméras ignorées, séparées par des virgules')
    parser.add_argument('--live', action='store_true', help='les nouveaux clips définitifs depuis le dernier passage (timer)')
    parser.add_argument('--name-saved', action='store_true', help='propose un nom à chaque clip sauvegardé qui n\'en a pas, puis s\'arrête (rattrapage)')
    parser.add_argument('--rename-generic', action='store_true', help='reprend les clips sauvegardés dont le nom (posé par Claude) est générique (« mouvement ») et propose un vrai nom, puis s\'arrête')
    args = parser.parse_args()
    with open(KEY_FILE) as file:
        key = file.read().strip()
    if args.name_saved or args.rename_generic:
        os.makedirs(CACHE, exist_ok=True)
        name_pass(args, key, False, args.rename_generic)
        return
    now = time.time()
    skipped = {name.strip() for name in args.skip.split(',') if name.strip()}
    os.makedirs(CACHE, exist_ok=True)
    lock = None
    if args.live:
        # Un passage encore en cours (Claude met plus de 2 min) : celui-ci s'arrête tout de suite, le suivant prendra la suite.
        import fcntl
        lock = open(LIVE_LOCK, 'w')
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            return
        if not scan_enabled(key):
            # Coupé : aucun appel de Claude (ni scan, ni noms des clips sauvegardés).
            if not args.dry_run:
                write_state(LIVE_STATE, str(int(now)))
            return
        events, final = live_events(key, now, skipped)
        if not events:
            if not args.dry_run:
                write_state(LIVE_STATE, str(int(final)))
            name_pass(args, key, True)
            return
        log(f'{len(events)} nouveaux clips à regarder')
    elif args.clips:
        events = find_clips(key, [clip_id.strip() for clip_id in args.clips.split(',') if clip_id.strip()])
    else:
        # La journée qui finit à 8 h (heure de Paris) : de 8 h la veille à 8 h aujourd'hui (avant 8 h : la journée d'avant).
        today = time.localtime(now)
        eight = time.mktime((today.tm_year, today.tm_mon, today.tm_mday, 8, 0, 0, 0, 0, -1))
        if now < eight:
            eight -= 86400
        start = args.start if args.start is not None else eight - 86400
        end = args.end if args.end is not None else (now if args.start is not None else eight)
        events = [event for event in events_between(key, start, end) if wanted(event) and not event.get('claude') and (not args.camera or event['camera'] == args.camera) and event['camera'] not in skipped]
        log(f'Fenêtre {time.strftime("%d/%m %H:%M", time.localtime(start))} → {time.strftime("%d/%m %H:%M", time.localtime(end))} : {len(events)} clips à regarder')
    work = tempfile.mkdtemp(dir=CACHE)
    try:
        found, seen_count = scan(args, key, events, work)
        if args.live and not args.dry_run:
            # Tous les clips regardés (même « rien », même sans réponse) ne sont plus jamais repris ; l'état note l'heure du passage (la marge reprend les clips pas encore prêts).
            checked = read_checked() + [event['id'] for event in events]
            write_state(LIVE_CHECKED, '\n'.join(checked[-LIVE_KEEP:]) + '\n')
            write_state(LIVE_STATE, str(int(final)))
        if USAGE:
            tokens = USAGE['input_tokens'] + USAGE['cache_creation_input_tokens'] + USAGE['cache_read_input_tokens']
            log(f"Consommé : {tokens} tokens lus ({USAGE['cache_read_input_tokens']} en cache), {USAGE['output_tokens']} écrits, {USAGE['turns']} tours, {USAGE['cost']:.3f} $ en prix API")
        total = sum(found[kind] for kind in KINDS)
        detail = ', '.join(f'{found[kind]} {KIND_NAMES[kind]}' for kind in KINDS)
        log(f"{seen_count} clips vus, {total} repérés ({detail}), {found['none']} vides, {found['checked']} marqués regardés{' – rien marqué (essai)' if args.dry_run else ''}")
        if args.live:
            name_pass(args, key, True)
    finally:
        shutil.rmtree(work, ignore_errors=True)
        if lock:
            lock.close()


if __name__ == '__main__':
    try:
        main()
    except Exception as error:  # Une ligne dans le journal, et un code d'échec pour systemd.
        log(f'Scan raté : {error}')
        sys.exit(1)
