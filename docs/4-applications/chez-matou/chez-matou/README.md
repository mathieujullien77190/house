[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Chez Matou, la page invité

« Chez Matou » est une page simple pour un invité de la maison : il voit les perruches en direct et, si on l'autorise, il commande les volets, les lampes et les clims, depuis le Wi-Fi de la maison seulement.

## L'adresse et la clé

- Adresse : `https://chezmatou.local:8080/chezmatou?k=<clé>`. La clé est `LAN_KEY` (fichier `.env` du mini PC), distincte de la clé de la WebApp.
- Le lien complet, avec la clé, est dans le **QR code** de l'onglet [Invité](../../webapp/webapp-invite/README.md) de la WebApp : on le fait scanner à l'invité.
- `chezmatou.local` est un second nom du mini PC, annoncé sur le réseau par le service `chezmatou-mdns`. Un appareil qui ne connaît pas ce nom peut ouvrir la page par l'adresse IP du mini PC (`https://192.168.1.139:8080/chezmatou?k=…`).
- À l'ouverture, la page retient la clé pour l'onglet puis l'**efface de la barre d'adresse** : elle ne reste pas visible et ne part jamais dans l'adresse des appels.
- Le cadenas n'apparaît que si la CA de la maison est installée sur le téléphone de l'invité ; sinon le navigateur affiche un avertissement (voir [Sécurité](../../../6-exploitation/securite/README.md)).

## Qui peut entrer

Deux conditions, toutes les deux obligatoires :

1. Être sur le **réseau local** de la maison (Wi-Fi ou câble). Depuis internet, la page est refusée : rien de la maison n'est ouvert à internet.
2. Connaître la **clé**. 10 clés fausses depuis la même adresse en 15 min bloquent les essais un moment.

Puis House Sync décide de ce qui est ouvert (onglet [Réglages](../../house-sync/sync-reglages/README.md), bloc « Invité », interrupteurs « Invité du réseau » et suivants) : un interrupteur général et un par fonction, **tout coupé au départ**. Un changement vaut aussitôt.

## Ce que voit l'invité

Le titre **Chez Matou**, puis, seulement pour ce qui est activé :

| Bloc | Ce qu'on peut faire |
|---|---|
| Les perruches | les deux caméras de la volière (`voliere-interieur`, `voliere-exterieur`) en direct léger, en portrait si elles sont réglées ainsi. Un toucher agrandit la caméra en plein écran et passe en **4K** ; refermer revient au léger. Zoom au doigt (numérique seulement : l'objectif ne bouge pas). |
| Volets | monter, stop, descendre (pas de fermeture à moitié, pas de réglage automatique) |
| Lumières | allumer ou éteindre chaque zone (pas de luminosité, pas de « Tout allumer »). La lampe des perruches n'y est pas. |
| Climatisation | marche, consigne de 18 à 24 °C, mode chaud ou froid, ventilateur (pas les ailettes) |

Rien d'autre : ni clips, ni box, ni télévision, ni prise, ni réglages. La page se relit toutes les 5 s. Les images/s des caméras se règlent par caméra dans House Sync (« Images par seconde (Chez Matou) », 2 au départ). Un seul direct 4K à la fois : en ouvrir un second coupe le premier.

## Les messages

| Message | Cause |
|---|---|
| « Il manque la clé de la page : ouvre le lien ou le QR code que tu as reçu. » | pas de clé ou clé fausse |
| « Cette page est désactivée pour le moment. » | interrupteur général coupé dans House Sync |
| « Cette page ne s'ouvre que depuis le Wi-Fi de la maison. » | l'appareil n'est pas sur le réseau local (données mobiles, par exemple) |
| « Cette page n'est pas encore configurée. » | `LAN_KEY` absente du `.env` du mini PC |
| « La maison ne répond pas. Réessaie dans un instant. » | House API muette |
| « Rien n'est ouvert sur cette page pour le moment. » | la page est activée mais aucune fonction ne l'est |
| « L'ordre n'est pas parti. Réessaie. » | un volet, une lampe ou une clim n'a pas répondu |
| « Image indisponible » | le direct d'une caméra ne vient pas |

## Pour retirer l'accès

- Couper l'interrupteur général dans House Sync : tout est refusé tout de suite.
- Pour qu'un lien déjà donné ne marche plus du tout, changer `LAN_KEY` dans le `.env` du mini PC puis relancer l'API (`docker compose up -d api`) : le QR code de la WebApp donne alors le nouveau lien.

---

Précédente : [Onglet Documentation](../../house-sync/sync-documentation/README.md) · Suivante : [Volets Somfy : ESP32 + CC1101](../../../5-electronique/elec-volets-somfy/README.md)
