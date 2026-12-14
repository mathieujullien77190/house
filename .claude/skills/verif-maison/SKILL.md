---
name: verif-maison
description: Vérifier la maison : chaque appareil du réseau est bien dans House (appareils de la Box), chaque adresse IP est dans House Sync et dans la doc, les adresses du .env répondent. Liste de contrôles que l'utilisateur complète au fil du temps. À utiliser quand l'utilisateur dit "vérifie la maison", "verif maison", "contrôle tout", "est-ce qu'il y a tout".
---

# Vérifier la maison

**Lecture seule** : le skill constate et rapporte. Rien n'est corrigé, déployé ni changé sur la Freebox sans que l'utilisateur le demande.

## Lancer

Depuis la racine du dépôt :

```
node .claude/skills/verif-maison/check.mjs
```

Puis faire les contrôles de la liste ci-dessous qui ne sont pas dans le script.

## Contrôles

Dans le script (`check.mjs`) :

1. Tout appareil de la maison en ligne est dans la liste des adresses de House Sync (`sync/web/src/components/App/constants.ts`, `ADDRESS_ROWS`).
2. Et dans la page `docs/1-vue-ensemble/reseau/`.
3. Et déclaré appareil de la maison (Box) ou avec un bail fixe.
4. Toute adresse de House Sync répond (sinon : éteint, débranché, ou adresse changée).
5. House Sync et la doc listent les mêmes adresses.
6. Chaque adresse du `.env` du mini PC a un appareil en ligne (jamais afficher le reste du `.env`).
7. Chaque appareil de la maison a un composant dans la bibliothèque 3D (`@house/objects`, table `MODELS` du script : un nouvel appareil s'y ajoute).
8. Et la vue 3D de la maison le dessine. Le script voit qu'un composant est appelé, pas combien de fois : avec plusieurs exemplaires (prises, caméras, cartes, répéteurs), vérifier à la main que chacun a sa place.

Les téléphones et portables de passage sont ignorés (`GUESTS` dans le script) : un nouvel invité s'y ajoute.

À la main, en plus : aucun pour l'instant.

## Rapport

Court, en français : ce qui est bon, puis chaque écart avec l'adresse, le nom et la correction proposée. Un appareil hors ligne n'est pas forcément un défaut (box télé en veille, PC éteint) : le dire.

## Ajouter un contrôle

L'utilisateur en ajoute au fil des demandes : une ligne dans « Contrôles », et dans `check.mjs` si ça s'automatise (un `report(titre, lignes)` de plus).
