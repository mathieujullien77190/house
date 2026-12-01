# remote – une session Claude Code permanente sur le mini PC

Une session Claude Code tourne en permanence sur le mini PC (sous tmux, lancée par systemd). On la retrouve depuis le téléphone (appli Claude, onglet **Code**, session « Maison », ou claude.ai/code) pour lire les logs, modifier le code et redéployer. **Elle ne peut supprimer aucune donnée.**

## Comment ça marche

```
Téléphone (appli Claude)  ──HTTPS──▶  Anthropic  ◀──HTTPS sortant──  mini PC : tmux > claude --remote-control Maison
```

- Le mini PC fait seulement des connexions **sortantes** (443). Aucun port ouvert, le VPN WireGuard n'est pas utilisé pour ça.
- Il faut un abonnement Pro, Max, Team ou Enterprise et une connexion complète (`/login`). Une clé API ne marche pas.
- Le téléphone voit les messages, valide ou refuse les demandes de permission. Le mode « bypass » n'y est pas proposé.

## Ce que Claude peut et ne peut pas faire

L'utilisateur Linux `claude` n'est ni dans le groupe `sudo` ni dans `docker`.

| | |
|---|---|
| Lire | tout le dossier de la pile, `data/` compris (sauf `.env` et la clé privée de la CA) |
| Écrire | le code : `api`, `web`, `sync`, `motion`, `go2rtc`, `ui` |
| Docker | seulement `sudo house-docker-ctl ps \| logs <svc> [n] \| restart <svc> \| build <svc>` (`go2rtc`, `motion`, `sync`, `api`) |
| Jamais | écrire dans `data/`, toucher `.env`, `docker-compose.yml`, `power/`, `.git`, le pare-feu, redémarrer la machine, `rm`, `docker compose down` |

Trois couches, de la plus solide à la plus faible :
1. **Droits Linux (ACL)** : supprimer un fichier demande d'écrire dans son dossier, ce que `claude` ne peut pas faire dans `data/`.
2. **`settings.json`** (règles `deny`, copiées dans `~claude/.claude/`) : bloque `rm`, `docker`, `sqlite3`, etc., dans tous les modes.
3. **`claude-rules.md`** (copié dans `~claude/.claude/CLAUDE.md`) : les règles expliquées. Une consigne, pas une protection.

Limite connue : `docker-compose.yml` et `.env` sont modifiables seulement par le propriétaire. Un compose modifié pourrait monter `/` dans un conteneur et contourner tout le reste, d'où cette règle.

## Mise en place (une fois)

Sur le PC de développement, envoyer le dossier :

```
scp -r code/stack/remote mathieu@192.168.1.139:~/remote-claude
```

Sur le mini PC (SSH, compte du propriétaire) :

```
cd ~/remote-claude
sed -i 's/\r$//' setup.sh                 # si le fichier vient de Windows
sudo bash setup.sh mathieu /home/mathieu/house/code/phase0
```

Le script (`setup.sh <propriétaire> <dossier de la pile>`) :
1. installe `acl` et `tmux`, crée l'utilisateur `claude` ;
2. installe `/usr/local/bin/house-docker-ctl` et `/etc/sudoers.d/house-claude` (seule commande `sudo` permise) ;
3. pose les droits (voir le tableau) ;
4. copie `claude-rules.md` (sous le nom `CLAUDE.md`) et `settings.json` dans `/home/claude/.claude/` ;
5. clone le dépôt en lecture seule dans `~/house-repo` (pour que Claude lise les `CLAUDE.md`) ;
6. écrit l'unité `house-claude.service` (**non activée**).

Puis, toujours sur le mini PC :

```
sudo -iu claude
curl -fsSL https://claude.ai/install.sh | bash
cd /home/mathieu/house/code/phase0
claude                  # /login (lien à ouvrir sur le téléphone), accepter la confiance du dossier, /exit
exit
sudo systemctl enable --now house-claude
```

Vérifier :
- `sudo -u claude tmux attach -t claude` : la session affiche « /remote-control is active » (`Ctrl+b` puis `d` pour sortir).
- Téléphone : onglet Code, session **Maison** (point vert).
- Protections : `sudo -u claude touch <pile>/data/clips/x` doit répondre « Permission denied ».
- Docker : `sudo -u claude docker ps` doit être refusé, `sudo -u claude sudo -n house-docker-ctl ps` doit marcher.

## Au quotidien

- **Mettre à jour la documentation vue par Claude** : `cd ~/house-repo && git pull` (compte `mathieu`).
- **Changer les règles** : modifier `claude-rules.md` ou `settings.json` ici, les recopier dans `/home/claude/.claude/`, puis `sudo systemctl restart house-claude` (le lien de la session change, le nom « Maison » reste).
- **Changer le nom** : l'option `--remote-control Maison` dans `/etc/systemd/system/house-claude.service` (et dans `setup.sh`).
- **Journal** : `sudo journalctl -u house-claude -n 30`.

## Après une coupure de courant

Le service est activé, donc la session revient au démarrage (système, réseau, Docker, puis tmux et Claude ; la connexion est gardée dans `/home/claude`). Si Claude se ferme, systemd le relance au bout de 30 s. Le lien de la session change, la retrouver par son nom.

À régler dans le **BIOS** : « Restore on AC Power Loss » sur **Power On**, sinon le mini PC reste éteint après une coupure. Réglage non vérifié sur le K1.

## À savoir

- Le service (`tmux` + `claude --remote-control`) a été vérifié au démarrage et au redémarrage manuel du service, pas après une vraie coupure de courant.
- Le mode serveur `claude remote-control` s'arrête après environ 10 minutes sans réseau ; le mode choisi ici (`claude --remote-control`, interactif) se reconnecte seul.
- La session reste sur le compte claude.ai connecté : mot de passe fort et double authentification, car ce compte donne accès à la machine.
- Sauvegarder `data/` hors du mini PC : aucune règle ne protège d'une panne de disque.

## Scan des clips (personnes et animaux)

`scan/` : **chaque nouveau clip** est regardé par le Claude du mini PC dès qu'il est définitif : clips **orange** (mouvement) et **violets** (yeux), jamais les bleus (pluie) ni les verts (feuillage), ni les caméras des perruches (`voliere-interieur`, `voliere-exterieur`). Chaque clip devient des planches contact (9 images par planche, 1 par seconde, 15 planches au plus : au-delà, une image toutes les N secondes ; plus de 30 min : ignoré) montrées à `claude -p` (Sonnet : Haiku a raté un chat en plein jour) ; en cas de doute, il demande une image en pleine résolution (`zoom.sh`). Les clips où il voit une **personne** ou un **animal** sont marqués dans House API (`PUT /clips/<id>/claude`) : la WebApp les montre **en rouge** (frise, warnings de la vue 3D) et dans la section « Repérés par Claude » de l'onglet Caméras, où l'utilisateur les garde ou les jette.

- **Définitif** : l'enregistreur fusionne et étiquette un clip 30 min après sa fin (`MERGE_DELAY_MINUTES`, `motion/src/CLAUDE.md` § 4 et § 10) ; avant, il peut encore grandir ou devenir bleu ou vert. Le scan attend donc **32 min après la fin du clip** : un clip est regardé 32 à 34 min après qu'il s'est fini.
- `house-claude-live.timer` (toutes les 2 min, `OnUnitInactiveSec`) → `house-claude-live.service` : `claude-scan.sh --live --model sonnet --skip voliere-interieur,voliere-exterieur`. Sans nouveau clip, le passage s'arrête tout de suite, sans appeler Claude. Un verrou (`~claude/.cache/house-scan/live.lock`) : un passage encore en cours fait sauter le suivant. État dans `~claude/.local/state/house-scan/` : `live` (jusqu'où c'est regardé ; premier passage : la dernière heure) et `live-checked` (les 5000 derniers clips regardés, même vides : jamais repris).
- `claude-scan.sh` (enveloppe) → `claude-scan.py` : `--live`, `--model` (défaut `sonnet`), `--confirm <modèle>` (second passage sur les clips où le premier a vu quelque chose ou a un doute), `--clips id1,id2` (essai sur ces clips), `--from`/`--to` (secondes), `--camera <nom>`, `--skip a,b`, `--dry-run` (montre ce qu'il voit sans rien marquer : comparer deux modèles). Sans `--live` ni fenêtre : de 8 h la veille à 8 h aujourd'hui (passage à la main) ; `--from` seul va jusqu'à maintenant. Notes courtes (« chat roux », « homme »), lots de 4 clips (12 : le modèle perdait les premières planches). La consommation de chaque passage est écrite à la fin (tokens, équivalent en prix API).
- Clips lus par House API avec la **clé de Claude** (`CLAUDE_KEY` du `.env`, copiée dans `~claude/.config/house/claude-key`) : elle ne permet que de lister les clips, les lire et en marquer un (`api/src/routes/CLAUDE.md`). Rien n'est lu dans `data/` directement.
- Travail dans `~claude/.cache/house-scan/` (effacé à la fin). Le journal : `journalctl -u house-claude-live`.
- Le passage du matin (timer de 8 h) a été remplacé par le scan à la volée le 1er déc 2026 ; le passage d'une journée reste possible à la main (sans `--live`).

Mise en place (une fois, compte du propriétaire) :

```
sudo apt install -y ffmpeg
# CLAUDE_KEY=<clé> dans ~/house/code/phase0/.env (openssl rand -hex 24), puis : cd ~/house/code/phase0 && docker compose up -d api
sudo install -d -o claude -g claude -m 700 /home/claude/.config/house /home/claude/scan
echo '<la même clé>' | sudo -u claude tee /home/claude/.config/house/claude-key >/dev/null
sudo chmod 600 /home/claude/.config/house/claude-key
sudo install -o claude -g claude -m 755 ~/remote-claude/scan/claude-scan.sh ~/remote-claude/scan/claude-scan.py ~/remote-claude/scan/zoom.sh /home/claude/scan/
sudo install -m 644 ~/remote-claude/scan/house-claude-live.service ~/remote-claude/scan/house-claude-live.timer /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now house-claude-live.timer
```

Essai sur quelques clips : `sudo -u claude /home/claude/scan/claude-scan.sh --clips <id>,<id> --dry-run` (sans `--dry-run`, ils sont marqués).

## Chat de Claude de la WebApp (questions à Claude, lecture seule)

`ai/` : le **chat de Claude** de la WebApp (une fenêtre) est une conversation avec le Claude du mini PC (abonnement, pas de clé API). La WebApp écrit la question dans House API (`POST /ai`, document `ai-chat` de `house_state`) ; `house-ai.service` (utilisateur `claude`, toujours en marche) la prend toutes les 3 s (`GET /ai/next`, clé de Claude), la pose à `claude -p` (`--resume` : le fil de la conversation est toujours gardé, il n'y a qu'une conversation), envoie chaque étape (`PUT /ai/<id>/progress`, montrée sous la question) puis la réponse (`PUT /ai/<id>/answer`). Une question à la fois, 20 min au plus (`HOUSE_AI_TIMEOUT`), modèle `opus` (`HOUSE_AI_MODEL`) ; « Annuler » dans la WebApp arrête Claude.

**Lecture seule, imposée par l'unité systemd** (pas une consigne) : `ProtectSystem=strict` (tout le disque en lecture seule sauf `/home/claude`, où ses scripts, règles, binaires et clés restent en lecture seule), `NoNewPrivileges` (pas de sudo, donc pas de `house-docker-ctl`), `IPAddressDeny` du réseau de la maison, des conteneurs, du VPN et de Tailscale (internet et `127.0.0.1` seulement). Claude peut écrire et lancer ses scripts dans `~claude/.cache/house-ai/work` (fichiers de plus de 7 jours effacés). Il lit la base en Python avec `?immutable=1`. Vérifié le 1er déc 2026 : `touch` dans la pile refusé, prise (192.168.1.200) injoignable, sudo refusé, base lue. Limite connue : il peut lire la clé de Claude, donc marquer un clip ou répondre à sa propre question par l'API.

Mise en place (une fois, compte du propriétaire) :

```
scp -r code/stack/remote/ai mathieu@192.168.1.139:~/remote-claude/
sed -i 's/\r$//' ~/remote-claude/ai/*
sudo install -d -o claude -g claude -m 755 /home/claude/ai
sudo install -o claude -g claude -m 755 ~/remote-claude/ai/house-ai.sh ~/remote-claude/ai/house-ai.py /home/claude/ai/
sudo install -m 644 ~/remote-claude/ai/house-ai.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now house-ai
```

Journal : `journalctl -u house-ai` (une ligne par question, durée et équivalent en prix API).

### Récaps de la nuit et de la journée

`house-recap.timer` (8 h et 20 h, heure de Paris, `Persistent=true` : un passage manqué est rattrapé) → `house-recap.service` (oneshot, même boîte en lecture seule que `house-ai.service`) : `house-ai.sh --recap auto` (avant 14 h la nuit, de 20 h la veille à 8 h ; sinon la journée, de 8 h à 20 h ; `night` ou `day` pour forcer). Claude passe en revue toutes les tables de la base sur la période et écrit 3 à 12 points (`POST /recaps`), montrés dans la conversation du chat de Claude, où l’utilisateur note chacun (👍 intéressant, 👎 pas intéressant) ; tout ce que Claude trouve est dans le récap, ce qu’il juge pas intéressant pour l’utilisateur est rangé sous « Voir plus ». Au récap suivant, il reçoit les 80 derniers points notés et sa **mémoire** (`focus`, ce qu'il a appris de ce qui compte, qu'il réécrit à chaque récap ; `GET /recaps/feedback`). Un récap de même période remplace le précédent. Mise en place : copier `house-recap.service` et `house-recap.timer` dans `/etc/systemd/system/`, `daemon-reload`, `enable --now house-recap.timer`. Journal : `journalctl -u house-recap`.
