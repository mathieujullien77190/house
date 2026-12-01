#!/usr/bin/env bash
# Le service de l'onglet IA de la WebApp (voir house-ai.py), lancé par house-ai.service.
set -euo pipefail
export PATH="$HOME/.local/bin:/usr/local/bin:/usr/bin:/bin"
cd "$HOME"
exec python3 -u "$(dirname "$(readlink -f "$0")")/house-ai.py" "$@"
