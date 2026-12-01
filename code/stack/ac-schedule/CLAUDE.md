# ac-schedule – les clims des chambres le matin

Hors Docker, sur le mini PC (compte `mathieu`), comme `power/`. Tous les jours, **heure de Paris** :

- `house-ac-on.timer` (8 h) → `house-ac-on.service` → `ac-schedule.sh on` ;
- `house-ac-off.timer` (10 h) → `house-ac-off.service` → `ac-schedule.sh off`.

`ac-schedule.sh` envoie `POST /ac/<id>` `{"on": true|false}` à House API (`https://127.0.0.1:8080`, clé `API_KEY` lue dans le `.env` de la pile) pour chaque clim de `AC_SCHEDULE_UNITS` (défaut `chambre-invite chambre-matou`). Allumer **garde le mode, la consigne et le ventilateur** réglés en dernier sur chaque clim (chauffage 22,5 °C le 1er déc 2026). Sortie 1 si une clim n'a pas répondu 200.

- Pas de `Persistent` : un 8 h manqué (mini PC éteint) n'allume pas la clim en retard.
- Extinction à 10 h même si la clim a été allumée à la main entre-temps.
- Journal : `journalctl -u house-ac-on -u house-ac-off`.

Mise en place (une fois) :

```
scp -r code/stack/ac-schedule mathieu@192.168.1.139:~/house/code/phase0/
cd ~/house/code/phase0/ac-schedule && sed -i 's/\r$//' * && chmod 755 ac-schedule.sh
sudo install -m 644 house-ac-*.service house-ac-*.timer /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now house-ac-on.timer house-ac-off.timer
```

Changer les heures : `OnCalendar=` des deux `.timer`, puis les recopier et `daemon-reload`. Arrêter : `sudo systemctl disable --now house-ac-on.timer house-ac-off.timer`.
