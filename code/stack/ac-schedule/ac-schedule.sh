#!/usr/bin/env bash
# Allume ou éteint les clims des chambres par House API (POST /ac/<id>), lancé par house-ac-on.timer (8 h) et house-ac-off.timer (10 h).
#   ac-schedule.sh on|off
# Allumer garde le mode, la consigne et le ventilateur réglés en dernier sur chaque clim. La clé de la WebApp est lue dans le .env de la pile.
set -euo pipefail
ACTION="${1:?on ou off}"
STACK="${HOUSE_STACK:-$HOME/house/code/phase0}"
UNITS="${AC_SCHEDULE_UNITS:-chambre-invite chambre-matou}"
case "$ACTION" in on) ON=true ;; off) ON=false ;; *) echo "on ou off" >&2; exit 2 ;; esac
KEY=$(grep '^API_KEY=' "$STACK/.env" | cut -d= -f2- | tr -d '"\r')
status=0
for unit in $UNITS; do
  code=$(curl -sk -o /dev/null -w '%{http_code}' -m 20 -X POST -H "X-House-Key: $KEY" -H 'Content-Type: application/json' \
    -d "{\"on\": $ON}" "https://127.0.0.1:8080/ac/$unit") || code=000
  echo "$unit : $ACTION ($code)"
  [ "$code" = 200 ] || status=1
done
exit $status
