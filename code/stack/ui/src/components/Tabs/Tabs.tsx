import { BLOCK_GROUP_CLASS, GROUP_CLASS, ICON_LABEL_CLASS } from './constants'
import { tabClass } from './helpers'
import type { TabsProps } from './types'

/** Une barre d'onglets (rôles tablist et tab) ; l'état est au parent. */
const Tabs = <T extends string>({ label, options, value, onChange, compact = false, tiny = false, block = false, disabled = false }: TabsProps<T>) => {
  return (
    <div className={block ? BLOCK_GROUP_CLASS : GROUP_CLASS} role="tablist" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="tab"
          disabled={disabled}
          aria-selected={option.id === value}
          aria-label={option.title}
          title={option.title}
          className={tabClass(option.id === value, compact, tiny, block)}
          onClick={() => onChange(option.id)}
        >
          {option.icon ? (
            <span className={ICON_LABEL_CLASS}>
              {option.icon}
              {option.label}
            </span>
          ) : (
            option.label
          )}
        </button>
      ))}
    </div>
  )
}

export default Tabs
