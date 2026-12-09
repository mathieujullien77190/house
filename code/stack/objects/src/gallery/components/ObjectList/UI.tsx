import type { Category } from '@/gallery/components/App/types'
import { CLASSES } from './constants'

interface Props {
  categories: Category[]
  selected: string
  onSelect: (id: string) => void
}

const UI = ({ categories, selected, onSelect }: Props) => (
  <nav className={CLASSES.list} aria-label="Objets">
    {categories.map((category) => (
      <section key={category.name}>
        <h2 className={CLASSES.category}>{category.name}</h2>
        <ul>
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
