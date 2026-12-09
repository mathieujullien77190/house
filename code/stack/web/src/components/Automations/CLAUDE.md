# Automations – l'onglet Automatisations

Ce que la maison fait toute seule, chaque automatisation avec son interrupteur ON / OFF (`Toggle small` de `@house/ui`). L'onglet n'active ou ne coupe que : les réglages de chaque automatisation restent où ils sont. Routes : `../../../../api/src/routes/CLAUDE.md` (« Automatisations »).

- **Groupes**, dans l'ordre (`groupsOf` de `helpers.ts`) : Lumières (règles du pont Hue, `/hue/automations`), Clim (clims programmées des chambres, `/ac/schedule` ; clim du salon selon le dehors, `/ac/outdoor-rule`, avec ses paliers `steps`, celui en cours en gras, et la température du dehors), Chauffage (prise de la volière, `/plug/heating`), Volets (ouverture au lever et fermeture au coucher du soleil, une ligne par sens et par volet automatique, `/shutters`), Claude (récaps, alertes des caméras, suppression des clips vides, `/ai/automations`).
- Chaque source est lue à part (`readSources`) : une source qui ne répond pas cache seulement son groupe ; aucune : « Aucune automatisation. ». Relue toutes les 30 s (`POLL_MS`), page visible seulement (`usePageVisible`).
- **Interrupteur** : change tout de suite (`withToggle`), grisé pendant l'envoi ; un refus de l'API le remet comme avant avec « Le changement n'a pas pu être envoyé. ». L'ordre dépend de l'identifiant de la ligne (`hue:<règle>`, `ac`, `acOutdoor`, `heating`, `shutter:<volet>:open|close`, `claude:recaps|alerts|emptyClips`).
- Dans la démo (`DEMO_TABS`) : fausses données, rien n'est commandé.
