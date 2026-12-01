# ClaudeClips – les clips repérés par Claude

Sous les clips sauvegardés de l'onglet **Caméras** (`App/UI.tsx`). Rien ne s'affiche tant qu'aucun clip n'attend (liste vide, pas encore lue ou illisible).

- `GET /events?claude=1` : les clips où le Claude du mini PC (`remote/scan/`, à la volée : chaque nouveau clip devenu définitif, toutes les 2 min ; détail dans `remote/README.md`) a vu une **personne** (👤) ou un **animal** (🐾), pas encore jugés ; champ `claude` de l'événement (`{kind, note, model, at, decision}`).
- Une vignette comme les clips sauvegardés (`components/ClipThumb`, image fixe), la note de Claude et le modèle qui l'a vue.
- Un clic ouvre le détail de la caméra sur ce clip (`onOpenCamera`).
- **Garder** (`PUT /clips/<id>/claude/decision {"decision":"keep"}`) : le clip est aussi sauvegardé (il apparaît dans les clips sauvegardés au prochain chargement de l'onglet). **Jeter** (`drop`) : il retourne au ménage habituel. Dans les deux cas il quitte la liste ; un échec le laisse avec un message.
- Tant qu'il n'est pas jugé, House Sync n'efface jamais le clip (`readClaudePendingIds`, `sync/src/savedClips.ts`).
