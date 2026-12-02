import { useState } from 'react'
import type { ClipNameProps } from './types'
import ClipNameUI from './UI'

/**
 * Le nom d'un clip sauvegardé, modifiable : un champ texte sous le clip. Claude en propose un (« chat noir et blanc ») dans la minute qui suit la sauvegarde ; l'utilisateur le change quand il veut.
 * Entrée ou un clic ailleurs enregistre, Échap annule, un champ vide retire le nom.
 */
const ClipName = ({ name, onSave }: ClipNameProps) => {
  const [draft, setDraft] = useState<string | null>(null)

  // Le champ garde ce qui est tapé jusqu'à la réponse de l'API (le nom change alors dans la liste) ; un refus rend l'ancien nom.
  const finish = () => {
    if (draft === null) return
    const typed = draft.trim()
    if (typed === name) return setDraft(null)
    void onSave(typed)
      .catch(() => undefined)
      .finally(() => setDraft(null))
  }

  return <ClipNameUI value={draft ?? name} onChange={setDraft} onFinish={finish} onCancel={() => setDraft(null)} />
}

export default ClipName
