import type { Category } from '@/gallery/components/App/types'
import { CLASSES } from './constants'

interface Props {
  categories: Category[]
  open: string[]
  selected: string
  onToggle: (name: string) => void
  onSelect: (id: string) => void
}

const UI = ({ categories, open, selected, onToggle, onSelect }: Props) => (
  <nav className={CLASSES.list} aria-label="Objets">
    {categories.map((category) => (
      <section key={category.name}>
        <h2>
          <button type="button" className={CLASSES.category} aria-expanded={open.includes(category.name)} onClick={() => onToggle(category.name)}>
            {category.name}
            <span aria-hidden="true">{open.includes(category.name) ? '▾' : '▸'}</span>
          </button>
        </h2>
        <ul hidden={!open.includes(category.name)}>
          {category.items.map((item) => (
            <li key={item.id}>
              <button type="button" className={item.id === selected ? CLASSES.selected : CLASSES.item} aria-current={item.id === selected} onClick={() => onSelect(item.id)}>
                {item.name}
              </button>
            </li>
          ))}
        </ul>
      </section>
    ))}
  </nav>
)

export default UI
