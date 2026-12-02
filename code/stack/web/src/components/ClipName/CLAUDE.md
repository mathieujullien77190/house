# ClipName – le nom d'un clip sauvegardé

Un champ texte sous le clip (vignette de la liste, et au-dessus du lecteur d'un clip ouvert, `../SavedClips/CLAUDE.md`). Il remplace l'ancien emoji.

- Le nom vient de **Claude** (un mot ou quatre, « chat noir et blanc », proposé dans la minute qui suit la sauvegarde, `remote/README.md`) et l'utilisateur le **change** quand il veut ; son nom gagne toujours, Claude ne le remplace jamais.
- Tant que Claude n'a pas proposé de nom : champ vide, texte discret « nom en cours… ».
- Entrée ou clic ailleurs enregistre, Échap annule, champ vide retire le nom (Claude en reproposera un). 60 caractères au plus.
- `PUT /clips/<id>/name`, gardé par l'API dans le document `clip-names` de `house_state`. Le champ garde ce qui est tapé jusqu'à la réponse ; un refus rend l'ancien nom.
