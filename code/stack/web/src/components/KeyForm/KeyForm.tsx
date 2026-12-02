import { useState } from 'react'
import { Button, KeyForm as KeyFormUI } from '@house/ui'
import { enterDemo, isGithubPages } from '@/demo/env'
import { DEMO_BUTTON_LABEL, DEMO_HINT, DEMO_ROW_CLASS, HINT } from './constants'
import type { KeyFormProps } from './types'

/** Saisie de la clé : le champ est vidé dès l'envoi, la clé ne reste pas dans le formulaire. Dessous, « Voir la démo » : la même WebApp sur de fausses données (sauf sur GitHub Pages, où elle l'est déjà). */
const KeyForm = ({ busy, onSubmit }: KeyFormProps) => {
  const [value, setValue] = useState('')
  const submit = () => {
    if (!value) return
    onSubmit(value)
    setValue('')
  }
  return (
    <>
      <KeyFormUI value={value} busy={busy} hint={HINT} onChange={setValue} onSubmit={submit} />
      {isGithubPages() ? null : (
        <p className={DEMO_ROW_CLASS}>
          <Button type="button" disabled={busy} onClick={enterDemo}>
            {DEMO_BUTTON_LABEL}
          </Button>
          {DEMO_HINT}
        </p>
      )}
    </>
  )
}

export default KeyForm
