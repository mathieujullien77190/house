# CameraSpotlights – les projecteurs des caméras (onglet Lumière)

Sous les lampes Hue de l'onglet Lumière (`../Lights`) : un interrupteur par caméra à projecteur (`GET /spotlights`, relu toutes les 10 s ; `PUT /spotlights/<caméra>`). API : `../../../../api/src/routes/CLAUDE.md` (« Projecteur des caméras »).

- Rien n'est montré sans caméra à projecteur (liste vide).
- Une caméra qui ne répond pas (`on: null` : API HTTP coupée sur la caméra, caméra éteinte) : interrupteur grisé, « (injoignable) ».
- Seul l'allumage manuel est commandé ; le mode automatique et la luminosité restent ceux de l'appli de la caméra.
- Aussi commandé par un rond ampoule posé sur la vidéo en direct des caméras `pommier` et `potager` (`lib/useSpotlight.ts`, `../CameraIndicators`).
- La vue 3D montre l'état (`../House3D/spotlights.ts`), sans commande.
