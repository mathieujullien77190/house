#!/usr/bin/env python3
"""Le scan des clips par Claude, sur le mini PC (utilisateur Linux `claude`).

Liste les clips orange (mouvement) et violets (yeux), jamais les bleus (pluie) ni les verts (feuillage), en fait des planches
contact (9 images par planche, 1 par seconde) et les montre à `claude -p`. Les clips où il voit une personne ou un animal sont
marqués dans House API (`PUT /clips/<id>/claude`) : la WebApp les montre en rouge et dans « Repérés par Claude ».

  claude-scan.sh --live [--model sonnet] [--skip a,b]      # chaque nouveau clip, dès qu'il est définitif (timer de 2 min)
  claude-scan.sh [--model sonnet] [--confirm <modèle>] [--clips id1,id2] [--from <epoch> --to <epoch>] [--camera c] [--skip a,b] [--dry-run]

Sans `--live`, sans fenêtre ni `--clips` : de 8 h la veille à 8 h aujourd'hui (passage à la main).
`--dry-run` : montre ce que Claude a vu sans rien marquer (pour comparer deux modèles sur les mêmes clips).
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
# Un clip n'est définitif qu'une fois fusionné et étiqueté par l'enregistreur, 30 min après sa fin (MERGE_DELAY_MINUTES de motion) :
# on attend 32 min. Avant, il peut encore grandir (fusion) ou devenir bleu ou vert (pluie, feuillage).
LIVE_FINAL_SECONDS = 32 * 60
# Premier passage (pas d'état) : seulement les clips de la dernière heure, pas tout l'historique.
LIVE_FIRST_SECONDS = 3600
CACHE = os.path.expanduser('~/.cache/house-scan')
HERE = os.path.dirname(os.path.abspath(__file__))
ZOOM = os.path.join(HERE, 'zoom.sh')
CLAUDE = shutil.which('claude') or os.path.expanduser('~/.local/bin/claude')
# Les clips ignorés : pluie (bleu) et feuillage (vert).
IGNORED = {'rain', 'foliage'}
BATCH = 4  # Clips par appel : au-delà, le modèle perd les premières planches de vue (essai du 30 nov 2026 : 12 était trop).
SHEET = 9
# Au plus 15 planches par clip (135 images) : au-delà de 2 min 15 s, une image toutes les N secondes sur toute la durée.
MAX_SHEETS = 15
# Un clip de plus de 30 min est un clip resté ouvert par erreur (30 nov 2026 : deux de 1 h 15, 3,5 Go chacun) : pas regardé.
MAX_SECONDS = 1800
# L'API écoute en local avec le certificat de la maison (pour mini.local) : en bouclage, pas de vérification du nom.
CONTEXT = ssl._create_unverified_context()

PROMPT = """Tu regardes des clips de caméras de surveillance d'une maison avec jardin et volière (perruches). Pour chaque clip, tu as des
planches contact : chaque planche = 9 images en grille 3 x 3, une image toutes les P secondes (P est donné pour chaque clip, 1 le plus souvent),
à lire de gauche à droite puis de haut en bas ; la planche n (n = 0, 1, 2...) commence à la seconde 9 x n x P du clip. Les images de nuit sont en noir et blanc (infrarouge).

Cherche dans chaque clip une PERSONNE (même partielle : une jambe, une silhouette) ou un ANIMAL de toute espèce : oiseau (y compris
les perruches de la volière), chat, renard, fouine, hérisson, rongeur, chien... Ignore les insectes, les araignées et leurs toiles sur
l'objectif, les feuilles, la pluie, les reflets et les variations de lumière.

En cas de doute sur une image (forme floue, deux yeux qui brillent), tu peux demander la vraie image en pleine résolution :
lance `{zoom} <id du clip> <seconde>`, il écrit le chemin d'une image JPEG que tu lis ensuite avec Read.

Les clips :
{clips}

Réponds UNIQUEMENT par un tableau JSON, un objet par clip, sans texte autour :
[{{"id": "<id>", "kind": "none" | "person" | "animal" | "doubt", "note": "<ce que c'est, en 1 à 4 mots, sans phrase : « chat roux », « homme », « 2 merles », « renard » ; pour none, vide ; pour doubt, ce qu'on croit voir : « forme sombre »>"}}]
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
    step = max(1, math.ceil(seconds / (MAX_SHEETS * SHEET)))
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


def live_events(key, now, skipped):
    """Les clips définitifs pas encore regardés (mode --live), du plus ancien au plus récent."""
    try:
        with open(LIVE_STATE) as file:
            since = float(file.read().strip())
    except (OSError, ValueError):
        since = now - LIVE_FINAL_SECONDS - LIVE_FIRST_SECONDS
    checked = set(read_checked())
    final = now - LIVE_FINAL_SECONDS
    # Une heure de marge avant `since` : un clip fusionné garde l'identifiant (et le début) du plus ancien de sa chaîne.
    events = [event for event in events_between(key, since - 3600, now)
              if wanted(event) and not event.get('claude') and event['camera'] not in skipped and event['id'] not in checked
              and event.get('ended_at') and event['ended_at'] <= final]
    return sorted(events, key=lambda event: event['started_at']), final


def scan(args, key, events, work):
    """Regarde les clips, marque ceux où il y a une personne ou un animal ; rend {kind: nombre} et le nombre de clips lus."""
    items = []
    for event in events:
        try:
            items.append((event, sheets_of(key, event, work)))
        except (subprocess.CalledProcessError, urllib.error.URLError, OSError) as error:
            log(f"Clip {event['id']} illisible : {error}")
    seen = look(args.model, items, work) if items else {}
    model = args.model
    if args.confirm:
        again = [item for item in items if seen.get(item[0]['id'], {}).get('kind', 'none') != 'none']
        if again:
            confirmed = look(args.confirm, again, work)
            for event, _ in again:
                seen[event['id']] = confirmed.get(event['id'], {'kind': 'none', 'note': ''})
            model = f'{args.model} + {args.confirm}'
    found = {'person': 0, 'animal': 0}
    for event, _ in items:
        answer = seen.get(event['id'], {})
        kind, note = answer.get('kind', 'none'), str(answer.get('note', ''))[:200]
        log(f"{event['id']} ({event['camera']}) : {kind}{' – ' + note if note else ''}")
        if kind not in found:
            continue
        found[kind] += 1
        if not args.dry_run:
            api(f"/clips/{event['id']}/claude", 'PUT', {'kind': kind, 'note': note, 'model': model[:40]}, key)
    return found, len(items)


def main():
    parser = argparse.ArgumentParser(description='Le scan des clips par Claude')
    parser.add_argument('--model', default='sonnet')
    parser.add_argument('--confirm', default='')
    parser.add_argument('--clips', default='')
    parser.add_argument('--from', dest='start', type=float)
    parser.add_argument('--to', dest='end', type=float)
    parser.add_argument('--dry-run', action='store_true')
    parser.add_argument('--camera', default='', help='seulement cette caméra (fenêtre de temps)')
    parser.add_argument('--skip', default='', help='caméras ignorées, séparées par des virgules')
    parser.add_argument('--live', action='store_true', help='les nouveaux clips définitifs depuis le dernier passage (timer)')
    args = parser.parse_args()
    with open(KEY_FILE) as file:
        key = file.read().strip()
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
        events, final = live_events(key, now, skipped)
        if not events:
            if not args.dry_run:
                write_state(LIVE_STATE, str(int(final)))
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
            # Tous les clips regardés (même « rien ») ne sont plus jamais repris ; l'état avance jusqu'au dernier clip définitif.
            checked = read_checked() + [event['id'] for event in events]
            write_state(LIVE_CHECKED, '\n'.join(checked[-LIVE_KEEP:]) + '\n')
            write_state(LIVE_STATE, str(int(final)))
        if USAGE:
            tokens = USAGE['input_tokens'] + USAGE['cache_creation_input_tokens'] + USAGE['cache_read_input_tokens']
            log(f"Consommé : {tokens} tokens lus ({USAGE['cache_read_input_tokens']} en cache), {USAGE['output_tokens']} écrits, {USAGE['turns']} tours, {USAGE['cost']:.3f} $ en prix API")
        total = found['person'] + found['animal']
        log(f"{seen_count} clips vus, {total} repérés ({found['animal']} animaux, {found['person']} personnes){' – rien marqué (essai)' if args.dry_run else ''}")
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
