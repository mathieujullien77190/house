#!/usr/bin/env bash
# Une image en pleine résolution d'un clip, pour le scan de Claude (claude-scan.py) : zoom.sh <id du clip> <seconde>.
# Télécharge une fois l'original (4K) par House API dans le dossier de travail du scan, en tire l'image de cette seconde et écrit son chemin.
set -euo pipefail
id="${1:?id du clip}"
second="${2:?seconde}"
[[ "$id" =~ ^[A-Za-z0-9_.-]+$ ]] || { echo "id invalide" >&2; exit 2; }
[[ "$second" =~ ^[0-9]+([.][0-9]+)?$ ]] || { echo "seconde invalide" >&2; exit 2; }
work="${HOUSE_SCAN_WORK:?dossier de travail absent}"
api="${HOUSE_API:-https://127.0.0.1:8080}"
key="$(cat ~/.config/house/claude-key)"
mkdir -p "$work/$id"
original="$work/$id/original.mp4"
# L'API écoute en local avec le certificat de la maison (pour mini.local) : en bouclage, pas de vérification du nom (-k).
[ -s "$original" ] || curl -sfk -H "X-Claude-Key: $key" -o "$original" "$api/clips/$id"
out="$work/$id/zoom-$second.jpg"
ffmpeg -loglevel error -y -ss "$second" -i "$original" -frames:v 1 -q:v 3 "$out"
echo "$out"
