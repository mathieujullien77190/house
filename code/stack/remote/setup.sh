#!/bin/bash
# Prépare le compte `claude` du mini PC (scan des clips, chat, récaps : `claude -p`), en lecture seule : il ne peut rien supprimer.
# Usage : sudo ./setup.sh <propriétaire> <dossier de la pile>
#   ex. : sudo ./setup.sh mathieu /home/mathieu/house/code/phase0
set -euo pipefail

[ "$(id -u)" = 0 ] || { echo "À lancer avec sudo." >&2; exit 1; }
OWNER="${1:?utilisateur propriétaire de la pile}"
STACK_DIR="$(readlink -f "${2:?dossier de la pile}")"
HERE="$(cd "$(dirname "$0")" && pwd)"
CLAUDE_USER=claude

[ -f "$STACK_DIR/docker-compose.yml" ] || { echo "Pas de docker-compose.yml dans $STACK_DIR" >&2; exit 1; }
command -v setfacl >/dev/null || apt-get install -y acl

# 1. Un utilisateur dédié : ni sudo, ni groupe docker (le socket Docker donne un accès root).
id "$CLAUDE_USER" >/dev/null 2>&1 || useradd -m -s /bin/bash "$CLAUDE_USER"
gpasswd -d "$CLAUDE_USER" docker >/dev/null 2>&1 || true
gpasswd -d "$CLAUDE_USER" sudo >/dev/null 2>&1 || true

# 2. Droits : lecture seule de la pile, jamais d'écriture ; pas d'accès à .env.
setfacl -m "u:$CLAUDE_USER:x" "$(dirname "$STACK_DIR")" "$(dirname "$(dirname "$STACK_DIR")")" "$(dirname "$(dirname "$(dirname "$STACK_DIR")")")" 2>/dev/null || true
setfacl -m "u:$CLAUDE_USER:rx" "$STACK_DIR"
setfacl -R -m "u:$CLAUDE_USER:rX" "$STACK_DIR/data" "$STACK_DIR/docker-compose.yml" "$STACK_DIR/power" "$STACK_DIR/certs"
for d in api web sync motion go2rtc ui; do
  [ -d "$STACK_DIR/$d" ] && setfacl -R -m "u:$CLAUDE_USER:rX" "$STACK_DIR/$d"
done
setfacl -x "u:$CLAUDE_USER" "$STACK_DIR/.env" 2>/dev/null || true
chmod 600 "$STACK_DIR/.env"
chown "$OWNER" "$STACK_DIR/.env"
# Le certificat privé de la CA : pas même en lecture.
chmod 600 "$STACK_DIR"/data/certs/rootCA-key.pem 2>/dev/null || true   # la clé de la CA : seul le propriétaire (les conteneurs de service n'en ont pas besoin)
if TOP="$(git -C "$STACK_DIR" rev-parse --show-toplevel 2>/dev/null)"; then
  sudo -u "$CLAUDE_USER" git config --global --add safe.directory "$TOP"
fi

# 3. Les règles de Claude.
install -d -o "$CLAUDE_USER" -g "$CLAUDE_USER" "/home/$CLAUDE_USER/.claude"
install -m 644 -o "$CLAUDE_USER" -g "$CLAUDE_USER" "$HERE/claude-rules.md" "/home/$CLAUDE_USER/.claude/CLAUDE.md"
install -m 644 -o "$CLAUDE_USER" -g "$CLAUDE_USER" "$HERE/settings.json" "/home/$CLAUDE_USER/.claude/settings.json"

# 4. Une copie du dépôt en lecture seule, pour que Claude lise les CLAUDE.md (git pull par le propriétaire).
REPO_DIR="$(getent passwd "$OWNER" | cut -d: -f6)/house-repo"
if [ ! -d "$REPO_DIR" ]; then
  sudo -u "$OWNER" git clone -q "${REPO_URL:-https://github.com/mathieujullien77190/house.git}" "$REPO_DIR"
fi
setfacl -R -m "u:$CLAUDE_USER:rX" "$REPO_DIR"

cat <<EOF

Fait. Il reste, une seule fois :
  1. sudo -iu $CLAUDE_USER   puis installer Claude Code, lancer 'claude', '/login', puis '/exit'
  2. installer ai/ et scan/ comme README.md le dit (chat, scan des clips, récaps)
Test des protections : sudo -u $CLAUDE_USER touch $STACK_DIR/data/clips/x  doit répondre 'Permission denied'.
EOF
