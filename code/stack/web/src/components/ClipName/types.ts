export interface ClipNameProps {
  /** Le nom du clip, vide tant que personne n'en a posé (Claude en propose un, l'utilisateur le change). */
  name: string
  /** Appelé avec le nom tapé (vide : le retire) ; la promesse refusée laisse l'ancien. */
  onSave: (name: string) => Promise<unknown>
}

export interface ClipNameUIProps {
  /** Ce que le champ montre : le nom, ou ce que l'utilisateur est en train de taper. */
  value: string
  onChange: (value: string) => void
  onFinish: () => void
  onCancel: () => void
}
