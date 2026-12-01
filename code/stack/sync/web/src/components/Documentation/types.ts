import type { DocCatalog } from '@/docs'

export interface DocumentationProps {
  /** Le sommaire et ses pages ; celui du dépôt par défaut (les essais en passent un plus petit). */
  catalog?: DocCatalog
}
