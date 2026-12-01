[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Onglet Docker

L'onglet Docker montre les conteneurs qui font tourner la maison et la configuration du moteur Docker du mini PC, sans jamais montrer de secret.

## D'où viennent les informations

House Sync n'a pas accès à Docker (ce serait un accès complet à la machine). Un petit service du mini PC, `house-docker`, lit l'état des conteneurs toutes les 10 s et l'écrit dans un fichier que House Sync lit.

Note en bas de page : « Lu par un service de l'hôte (House Sync n'a jamais accès au socket Docker). Les variables d'environnement n'apparaissent que par leur nom, les processus que par leur nom de programme : ni mots de passe ni adresses de caméras. »

Si ce service ne répond pas, un message le dit en haut : « Les conteneurs et la configuration du moteur manquent : le service house-docker de l'hôte ne répond pas… Le docker-compose.yml, lui, est lu directement. » Voir [Dépannage](../../../6-exploitation/depannage/README.md).

## Configuration globale

- Lignes du moteur : Version, Hôte (système et noyau), Stockage, Pilotes (journaux, cgroups), Ressources vues (threads, mémoire), Conteneurs, Images.
- **Images** : chaque image Docker et sa taille.
- **Réseaux** : les réseaux internes de Docker.
- **Espace utilisé par Docker** : images, conteneurs, volumes, cache de construction.
- **Réglages (.env)** : chaque variable du fichier `.env` par son nom. Les mots de passe et les clés s'affichent « •••••••• (masquée) », une variable vide « (vide) ». Rappel : « Les mots de passe et les clés sont masqués : leur valeur n'est jamais lue. »

## docker-compose.yml

Le fichier qui décrit tous les conteneurs, affiché tel quel.

## Conteneurs

Un bloc par conteneur, avec à droite le service, l'état (`running`, `exited`…) et depuis combien de temps il tourne. Dedans :

| Ligne | Contenu |
|---|---|
| Image | l'image utilisée |
| Commande | le programme lancé |
| État | l'état, le code de sortie s'il est arrêté, la règle de redémarrage |
| Ressources | CPU, RAM, réseau, disque |
| Écrit dans le conteneur | ce qui a été écrit hors des volumes |
| Ports | les ports publiés |
| Réseaux | les réseaux Docker du conteneur |
| Volumes | chaque dossier monté, en lecture seule ou en lecture et écriture |
| Variables (noms) | les noms des variables, jamais leurs valeurs |
| Processus | numéro, utilisateur, CPU, RAM et nom du programme |

## Les conteneurs de la maison

| Conteneur | Rôle |
|---|---|
| `certs` | crée la CA et le certificat de la maison, puis s'arrête (état `exited`, normal) |
| `go2rtc` | les flux des caméras, une connexion par caméra |
| `motion` | l'enregistreur : segments, détection, clips |
| `sync` | House Sync et sa page (port 8081) |
| `api` | House API et la WebApp (port 8080) |

Tous sauf `certs` redémarrent seuls s'ils s'arrêtent et au démarrage du mini PC. Ce qu'il faut faire si l'un est arrêté ou « unhealthy » : [Dépannage](../../../6-exploitation/depannage/README.md).

---

Précédente : [Onglet Machine](../sync-machine/README.md) · Suivante : [Onglet Automatisations](../sync-automatisations/README.md)
