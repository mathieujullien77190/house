let counter = 0

/** Un id neuf pour chaque dessin : Mermaid pose un élément de ce nom dans la page pendant qu'il dessine. */
export const nextId = (): string => {
  counter += 1
  return `mermaid-${counter}`
}
