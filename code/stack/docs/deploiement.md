# Déploiement

Le déploiement se fait **à la main, depuis le PC, par SSH sur le réseau local** (`deploy.sh`). Le mini PC ne parle jamais à GitHub : pas de runner, pas de déploiement déclenché par un push.

## À la main : `deploy.sh`

Depuis `code/stack` (Git Bash) :

```
./deploy.sh                 # les services changés depuis le dernier déploiement
./deploy.sh api sync        # ceux-là seulement
./deploy.sh site            # le site (site/), compilé ici (port 8082)
./deploy.sh --all           # tout
./deploy.sh --dry-run       # montre le plan, n'envoie rien
./deploy.sh --skip-checks   # sans typecheck / lint / tests
./deploy.sh --compose       # envoie aussi docker-compose.yml
```

Ce qu'il fait, dans l'ordre :

1. Choisit les services : `web` et `ui` passent par `api` (la WebApp est compilée dans son image), `ui` aussi par `sync`. `site` est le site React (`code/stack/site/`, sources dans `site/src`). Sans argument, il compare le commit déployé (`.deployed-commit` sur le mini PC) au dépôt local, fichiers non suivis compris.
2. Lance typecheck, lint (`site` compris : typecheck et lint), tests (la couverture à 100 % quand le paquet en a une) et build pour les apps, de chaque paquet concerné, `ui` compris ; un script absent est ignoré, un échec arrête tout.
3. Pour `site` : compile sur le PC le Storybook de `@house/ui` (`npm run build:storybook`) puis le site (`npm run build`, tous deux dans `site/`), et copie `site/dist` dans `site/www` (ignoré par git). Seuls `Dockerfile`, `nginx.conf`, `CLAUDE.md` et `www/` du dossier partent au mini PC, pas les sources.
4. Envoie par `tar` les dossiers des services, **sans** `data/`, `.env`, `node_modules`, `dist`, `coverage`, `storybook-static`. `sync/web` part avec `sync`. Les dossiers envoyés deviennent le **reflet exact du dépôt** : un fichier du mini PC qui n'y est plus (supprimé, renommé, déplacé) est retiré, avec les mêmes exclusions (jamais `data/`, `.env`, `node_modules` ni les builds) ; garde-fou : rien n'est retiré si la liste locale compte moins de 10 fichiers.
5. Reconstruit dans l'ordre sync, motion, go2rtc, api, site (`docker compose up -d --build --no-deps <service>` : `--no-deps` évite de redémarrer `motion` pour rien ; `go2rtc` est seulement relancé).
6. Attend (90 s au plus) que chaque conteneur soit `healthy` (healthcheck du compose : port ouvert pour `api`, `sync`, `motion`, appel `/api` pour `go2rtc`, requête HTTPS locale pour `site`), lit les erreurs des 30 dernières secondes ; sort en erreur sinon.
7. Écrit le commit déployé dans `.deployed-commit`.

Variables : `DEPLOY_HOST` (`mathieu@192.168.1.139` par défaut), `DEPLOY_DIR` (`house/code/phase0`).

**Retour arrière** : `git checkout <commit>` puis `./deploy.sh --all --skip-checks`. Les données (`data/`) ne sont jamais touchées ; une migration de base (colonne ajoutée par `sync`) n'est pas annulée.

## Le nom `chezmatou.local`

Le lien de la page « Chez Matou » (`LAN_HOST`, `chezmatou.local`) est un **alias mDNS** : le service systemd `chezmatou-mdns` du mini PC annonce ce nom sur le réseau (même adresse que `mini.local`). Il faut que le certificat de la maison le contienne (`CERT_HOSTS` de `certs/`, puis redémarrer les services qui le lisent). Les appareils qui ne résolvent pas le mDNS ouvrent la page par l'adresse IP du mini PC.

## GitHub : seulement les vérifications

`.github/workflows/stack.yml` lance typecheck, lint, tests et build de chaque paquet sur les serveurs de GitHub à chaque push et pull request sous `code/stack/`. Il ne touche pas au mini PC.
