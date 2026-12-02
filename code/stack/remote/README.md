# remote – Claude sur le mini PC (scan, chat, récaps)

Le Claude du mini PC lance `claude -p` (abonnement, pas de clé API) pour trois usages, décrits plus bas : le **scan des clips**, le **chat de la WebApp** (`ai/`) et les **récaps**. Il n'y a plus de session Claude Code ouverte : aucune connexion à distance. La session Claude Code permanente (Remote Control) a été retirée le 2 déc 2026.

## Droits de l'utilisateur `claude`

- Lecture seule de la pile (`api`, `web`, `sync`, `motion`, `go2rtc`, `ui`, `power`, `certs`, compose) et de `data/` ; pas d'écriture, donc rien à supprimer. Pas d'accès à `.env` ni à la clé privée de la CA.
- Aucun `sudo`, pas dans le groupe `docker` (le socket Docker donne un accès root).
- Le chat et les récaps tournent en plus dans une boîte systemd en lecture seule (détail plus bas).
- Il lit la doc dans `~/house-repo` (copie en lecture seule du dépôt, mise à jour par `git pull` avec le compte `mathieu`).
- `claude-rules.md` (copié dans `~claude/.claude/CLAUDE.md`) donne les consignes ; `settings.json` (même dossier) bloque `rm`, `docker`, `sqlite3`, etc.

## Mise en place du compte (une fois)

```
scp -r code/stack/remote mathieu@192.168.1.139:~/remote-claude
cd ~/remote-claude
sed -i 's/\r$//' setup.sh
sudo bash setup.sh mathieu /home/mathieu/house/code/phase0
```

`setup.sh` crée l'utilisateur `claude` (ni `sudo` ni `docker`), pose les droits de lecture, copie `claude-rules.md` et `settings.json` dans `/home/claude/.claude/` et clone le dépôt en lecture seule. Ensuite : `sudo -iu claude`, installer Claude Code (`curl -fsSL https://claude.ai/install.sh | bash`), lancer `claude`, `/login`, `/exit`, puis installer `scan/` et `ai/` comme ci-dessous.

Changer les règles : modifier `claude-rules.md` ou `settings.json`, les recopier dans `/home/claude/.claude/`.

Sauvegarder `data/` hors du mini PC : aucune règle ne protège d'une panne de disque.

## Scan des clips (humains, oiseaux, chats, autres animaux, autres)

`scan/` : **chaque nouveau clip** est regardé par le Claude du mini PC dès qu'il est définitif : **tous les clips, quelle que soit leur couleur** (orange mouvement, violet yeux, bleu pluie, vert feuillage : `IGNORED` est vide), sauf ceux des caméras des perruches (`voliere-interieur`, `voliere-exterieur`). Chaque clip devient des planches contact (9 images par planche, 1 par seconde, 15 planches au plus : au-delà, une image toutes les N secondes ; plus de 30 min : ignoré) montrées à `claude -p` (Sonnet : Haiku a raté un chat en plein jour) ; en cas de doute, il demande une image en pleine résolution (`zoom.sh`). Les clips où il voit quelque chose sont marqués dans House API (`PUT /clips/<id>/claude`) avec leur **catégorie** (`kind`, `KINDS` du script) : `person` (humain : homme, femme, enfant), `bird` (oiseau), `cat` (chat), `animal` (autre animal : renard, hérisson, chien, rongeur…), `other` (autre chose de franchement inhabituel, rare : jamais pluie, vent, insectes, ombres, phares, feuilles) ; plusieurs dans un clip : une seule, dans l'ordre person, animal, other, cat, bird. La WebApp les montre de la **couleur de la catégorie** (frise, warnings de la vue 3D : humain rouge, oiseau cyan, chat jaune, autre animal marron, autre fuchsia). Un clip repéré est **gardé** : House Sync ne l'efface jamais (plus de section « Repérés par Claude » ni de jugement garder/jeter depuis le 1er déc 2026). **Clips vides** (essai depuis le 1er déc 2026) : un clip (de **toute couleur**) où Claude répond explicitement « rien » (`none`) est signalé vide (`PUT /clips/<id>/claude` `{"kind": "none"}`) ; House API range la décision si l'interrupteur « Supprimer les clips vides » (onglet Automatisations de la WebApp, activé par défaut) est activé, et **House Sync** supprime le clip et son événement au tour suivant (`sync/src/CLAUDE.md`, « Clips où Claude ne voit rien »). Jamais signalé : un doute (`doubt`), un clip sans réponse (absent de la réponse, réponse illisible, erreur de téléchargement ou de planches), un clip sauvegardé ou déjà repéré, ni (avec `--confirm`) un clip où un des deux passages a vu quelque chose ou douté. **Clips regardés** (depuis le 1er déc 2026) : chaque clip où Claude a répondu (une catégorie, rien ou doute) est ensuite marqué regardé (`PUT /clips/<id>/checked`, après le marquage ou le signalement vide) : la WebApp ne montre un clip qu'une fois regardé, jamais un clip qui va être supprimé vide (règle et exceptions : `web/src/lib/clipShown.ts`, qui recopie la liste `--skip` du service dans `CLAUDE_SKIPPED_CAMERAS`). Un clip sans réponse ou illisible n'est pas marqué (ni repris : `live-checked`) ; la WebApp le montre 15 min après sa fin, comme tous les clips quand le scan est en panne. Un refus de House API (clip parti entre-temps) est journalisé sans faire rater le passage. Le journal finit par « N clips vus, N repérés (N humains, N oiseaux, N chats, N autres animaux, N autres), N vides, N marqués regardés ». Un scan lancé avec l'ancien script (avant le 1er déc 2026, `person` ou `animal` seulement) reste accepté : House API range un `animal` en chat ou oiseau d'après sa note (`api/src/routes/CLAUDE.md`).

- **Définitif** : quand House API rend l'événement avec `clip` (copié par House Sync) et `labelled: true` (étiquette calculée par l'enregistreur, `LABEL_DELAY_SECONDS` = 60 s après la fin, `motion/src/CLAUDE.md` § 10, recopiée par House Sync en 5 s), plus sa copie légère `clip_h264` (ou 10 min passées sans elle). Le scan ne se fie à aucune durée : un clip pas encore étiqueté n'est jamais regardé (avant, il peut encore devenir bleu ou vert ; l'étiquette ne change rien à son passage, mais un clip ne se regarde qu'une fois définitif). Le quota de l'abonnement Claude est plus sollicité (une nuit de pluie peut donner des centaines de clips bleus) : essai « on verra si ça tient », l'interrupteur « Supprimer les clips vides » coupe les suppressions. Un clip est regardé **1 à 3 min** après sa fin (étiquette vers 65 s, passage toutes les minutes). La fusion des clips a été retirée le 1er déc 2026 : un clip ne grandit plus.
- `house-claude-live.timer` (toutes les minutes, `OnUnitInactiveSec`) → `house-claude-live.service` : `claude-scan.sh --live --model sonnet --skip voliere-interieur,voliere-exterieur`. Sans nouveau clip, le passage s'arrête tout de suite, sans appeler Claude. Un verrou (`~claude/.cache/house-scan/live.lock`) : un passage encore en cours fait sauter le suivant. État dans `~claude/.local/state/house-scan/` : `live` (l'heure du dernier passage ; chaque passage relit les clips commencés jusqu'à 2 h avant, pour reprendre ceux qui n'étaient pas prêts ; premier passage : la dernière heure) et `live-checked` (les 5000 derniers clips regardés, même vides : jamais repris).
- `claude-scan.sh` (enveloppe) → `claude-scan.py` : `--live`, `--model` (défaut `sonnet`), `--confirm <modèle>` (second passage sur les clips où le premier a vu quelque chose ou a un doute), `--clips id1,id2` (essai sur ces clips), `--from`/`--to` (secondes), `--camera <nom>`, `--skip a,b`, `--dry-run` (montre ce qu'il voit sans rien marquer ni signaler vide : comparer deux modèles). Sans `--live` ni fenêtre : de 8 h la veille à 8 h aujourd'hui (passage à la main) ; `--from` seul va jusqu'à maintenant. Une catégorie et une note courte (« chat roux », « homme », « 2 merles »), lots de 4 clips (12 : le modèle perdait les premières planches). La consommation de chaque passage est écrite à la fin (tokens, équivalent en prix API).
- Clips lus par House API avec la **clé de Claude** (`CLAUDE_KEY` du `.env`, copiée dans `~claude/.config/house/claude-key`) : elle ne permet que de lister les clips, les lire et en marquer un (repéré, vide, regardé) (`api/src/routes/CLAUDE.md`). Rien n'est lu dans `data/` directement.
- **Journal des analyses** : chaque clip lu est marqué regardé par `PUT /clips/:id/checked` avec son résultat `{"result": "positive"|"negative"|"doubt", "kind", "note", "model"}` (positif : il a vu quelque chose, avec sa catégorie ; négatif : rien ; doute). L'API l'ajoute avec son heure au document `claude-scan-log` et House Sync le recopie dans la table `claude_scans` de la base (onglet Base : heure, caméra, résultat). Un clip non lu (erreur, réponse illisible ou absente) n'est ni marqué ni journalisé : il est repris plus tard. Un ancien script qui appelle `checked` sans corps marche toujours (rien n'est journalisé). Le scan garde le modèle Sonnet.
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

**Lecture seule, imposée par l'unité systemd** (pas une consigne) : `ProtectSystem=strict` (tout le disque en lecture seule sauf `/home/claude`, où ses scripts, règles, binaires et clés restent en lecture seule), `NoNewPrivileges` (pas de sudo), `IPAddressDeny` du réseau de la maison, des conteneurs, du VPN et de Tailscale (internet et `127.0.0.1` seulement). Claude peut écrire et lancer ses scripts dans `~claude/.cache/house-ai/work` (fichiers de plus de 7 jours effacés). Il lit la base en Python avec `?immutable=1`. Vérifié le 1er déc 2026 : `touch` dans la pile refusé, prise (192.168.1.200) injoignable, sudo refusé, base lue. Limite connue : il peut lire la clé de Claude, donc marquer un clip ou répondre à sa propre question par l'API.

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
