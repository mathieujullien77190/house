[← Documentation](../../../README.md) · [↑ Applications](../../README.md)

# Onglet Invité

L'onglet **Invité** de la WebApp sert à donner la page « Chez Matou » à quelqu'un qui est à la maison : un QR code à scanner, l'adresse à copier, l'état de ce que la page permet et un aperçu en direct. La page elle-même : [Chez Matou](../../chez-matou/chez-matou/README.md).

## Ce que montre l'onglet

Sous le titre **Invité du réseau**, de haut en bas : le QR code, l'adresse, **Ce que la page permet**, puis **Aperçu en direct**. L'onglet est fait pour le téléphone (une colonne, l'adresse coupée en fin de ligne).

> L'onglet n'existe pas dans la démo en ligne.

## Le QR code et l'adresse

- **Le QR code** (noir sur fond blanc, lisible en thème clair comme en sombre) contient l'adresse complète de la page, **clé comprise** : `https://chezmatou.local:8080/chezmatou?k=…`.
- Dessous : « À scanner depuis le Wi-Fi de la maison : le lien contient la clé de la page. »
- **L'adresse** en texte (soulignée) : un clic l'ouvre dans un nouvel onglet.
- **Copier** : copie l'adresse ; le bouton dit **Copié ✓** pendant 2,5 s, ou **Copie impossible** si le navigateur refuse.

Le nom `chezmatou.local` est un second nom du mini PC sur le réseau local : il ne marche que depuis le WiFi (ou le câble) de la maison. La page refuse toute connexion qui ne vient pas du réseau local, et rien n'est ouvert à internet.

> **La clé de la page est différente de celle de la WebApp.** Elle n'ouvre que la page « Chez Matou », et seulement depuis la maison. Partager le QR code ne donne aucun accès à la WebApp.

## Ce que la page permet

Une ligne par fonction, avec **Activé** ou **Coupé** :

| Ligne | Ce qu'elle couvre sur la page de l'invité |
|---|---|
| **Page** | l'interrupteur général : coupé, la page entière est désactivée |
| **Caméras des perruches** | le direct des deux caméras de la volière |
| **Volets** | les boutons des volets |
| **Lampes** | les lampes par zone (sans la lampe des perruches) |
| **Climatisations** | la marche, le mode (chaud ou froid) et la consigne (18 à 24 °C) des clims |

**Cet onglet ne fait que lire** : « Les interrupteurs sont dans House Sync (Réglages, « Invité du réseau »). » Pour ouvrir ou fermer une fonction, voir [Réglages de House Sync](../../house-sync/sync-reglages/README.md). Tout est coupé par défaut.

## Aperçu en direct

Un cadre de la hauteur d'un téléphone montre **la vraie page de l'invité**, telle qu'il la verra, en direct. Il ne se charge qu'en approchant de l'écran. Si la page est coupée dans House Sync, le cadre montre son message « désactivée ».

Tout ce qu'on fait dans l'aperçu est réel : un volet ou une lampe commandés depuis le cadre bougent vraiment.

## Messages

| Message | Cause |
|---|---|
| Lecture de l'adresse… | lecture en cours |
| L'API ne répond pas. | House API ne répond pas |
| La page n'est pas configurée : LAN_KEY est absente du .env du mini PC (16 caractères au moins). | la clé de la page n'est pas réglée : pas de QR code |

---

Précédente : [Onglet Box](../webapp-box/README.md) · Suivante : [Onglet Automatisations](../webapp-automatisations/README.md)
