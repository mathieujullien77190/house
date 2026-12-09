import { useState } from 'react'
import type { Category } from '@/gallery/components/App/types'
import UI from './UI'

interface Props {
  categories: Category[]
  selected: string
  onSelect: (id: string) => void
}

const ObjectList = ({ categories, selected, onSelect }: Props) => {
  // À l'ouverture, seul le premier rayon est déplié.
  const [open, setOpen] = useState<string[]>(() => [categories[0].name])
  const toggle = (name: string) => setOpen((all) => (all.includes(name) ? all.filter((item) => item !== name) : [...all, name]))
  return <UI categories={categories} open={open} selected={selected} onToggle={toggle} onSelect={onSelect} />
}

export default ObjectList
