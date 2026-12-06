# motion – l'enregistreur

TypeScript (Node 24, sans dépendance, ffmpeg dans l'image). Enregistre, détecte le mouvement et fabrique les clips, par caméra. **Pas de détection d'objets** : un mouvement est un mouvement.

L'API (port 8080 interne, sans mot de passe) n'est jamais publiée : seuls House Sync et House API la parlent (`../docs/securite.md`). Elle a la forme de l'ancienne API de Frigate.

## En bref

Pour chaque caméra de `CAMERAS` : segments du flux principal (copie, gardés 6 h), détection sur le flux léger, clip de chaque événement fini, étiquette (pluie, feuillage) 1 min après la fin, fusion après coup (30 min) des clips qui se chevauchent. House Sync commande détection, sensibilité, zone, yeux, enregistrement manuel, son ; House API met en pause les analyses tant que le zoom optique n'est pas au grand angle. Détail, routes, règles : `src/CLAUDE.md` (fusion § 4, rattrapage manuel § 4 bis, pause § 5 bis).

`closeOrphans` (`events.ts`) ferme au démarrage les événements restés ouverts, sinon ils seraient « en cours » pour toujours.

## Régler

- Le plus simple : les curseurs « Sensibilité du mouvement » et « Durée minimale d'un mouvement » de House Sync, par caméra.
- Trop d'événements : monter `AREA_THRESHOLD` ou `PIXEL_THRESHOLD`. Mouvements ratés : les baisser. Autres variables : défauts commentés dans `docker-compose.yml`.
- Nouvelle caméra : une entrée dans `CAMERAS`, ses flux dans `go2rtc/go2rtc.yaml`.

Vérifications : `npm run typecheck && npm run lint && npm test` (pas de `test:coverage` ; `retroMerge.ts` est couvert à 100 % : `node --test --experimental-test-coverage --test-coverage-include=src/retroMerge.ts src/retroMerge.test.ts`). Après un changement : `docker compose up -d --build motion`.
