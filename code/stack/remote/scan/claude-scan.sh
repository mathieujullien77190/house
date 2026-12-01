#!/usr/bin/env bash
# Le scan des clips par Claude (voir claude-scan.py) : lancé par house-claude-live.timer toutes les 2 min (--live), ou à la main pour un essai :
#   sudo -u claude /home/claude/scan/claude-scan.sh --clips <id>,<id> [--dry-run]
set -euo pipefail
export PATH="$HOME/.local/bin:/usr/local/bin:/usr/bin:/bin"
cd "$HOME"
exec python3 "$(dirname "$(readlink -f "$0")")/claude-scan.py" "$@"
