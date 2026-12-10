# Alarms – l'onglet Alarmes

Les alarmes de l'enceinte Google Home : un créneau toutes les 30 min sur la journée (`SLOT_TIMES`, 48 lignes de `00:00` à `23:30`), chacun avec son ON / OFF (`Toggle small`). Pas de texte d'explication, **pas de choix du son** ni de plage d'un coup (retirés à la demande de l'utilisateur) : le son d'un créneau est choisi tout seul (`soundOf` : 1, 2, 3, 4 selon la place du créneau dans la journée). L'API sait encore tout cela (sons 1 à 4, créneaux par `PUT`), la page n'en montre rien. Routes, service et pièges (ce n'est pas une alarme native) : `../../../../api/src/routes/CLAUDE.md` (« Alarmes de l'enceinte »).

- **Données** : `GET /alarms` (`AlarmsState` de `types.ts` : `configured`, `slots`, `sounds`, `ringing`), relue toutes les 30 s (`POLL_MS`), page visible seulement (`usePageVisible`). Une lecture qui échoue laisse « Lecture des alarmes… ».
- **Changer** : `PUT /alarms` ne reçoit que le créneau touché (`null` le coupe). Il change tout de suite (`withPatch`) ; un refus de l'API relit le planning et affiche « Le changement n'a pas pu être envoyé. ».
- **Essai** : un bouton « Essai » (`POST /alarms/ring`, son `TEST_SOUND`, grisé sans `configured` ou pendant l'envoi) et « Arrêter » (`DELETE /alarms/ring`, grisé quand `ringing` est null, jamais bloqué par un envoi en route). Une enceinte muette : « L'enceinte n'a pas répondu. ». Les deux appels abandonnent au bout de 20 s (`AbortSignal.timeout`) : la page ne reste jamais bloquée.
- Pas dans la démo (`DEMO_TABS`) : l'onglet commande une vraie enceinte.
