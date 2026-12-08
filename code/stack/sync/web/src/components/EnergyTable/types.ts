import type { EnergyNode } from "@/types";

/** L'énergie et le coût d'une ligne sur la période du graphique. */
export interface PeriodFigures {
  kwh: number;
  cost: number;
}

export interface EnergyTableProps {
  /** L'arbre de la consommation (la racine) ; null : rien à montrer. */
  tree: EnergyNode | null;
  /** Par identifiant de ligne de l'arbre (`ac`, `heating`, `rack`, `cameras`, `machine`, `lamps`) : sa consommation sur la période du graphique. */
  period: Record<string, PeriodFigures>;
  /** Le nom de la période, pour l'en-tête de sa colonne (« 7 jours »). */
  periodLabel: string;
}

/** Une ligne du tableau, prête à dessiner. */
export interface EnergyRow {
  id: string;
  label: string;
  /** Le niveau dans l'arbre (0 : une catégorie). */
  depth: number;
  /** A des sous-lignes ; `open` : elles sont montrées. */
  expandable: boolean;
  open: boolean;
  watts: string;
  period: string;
  total: string;
  /** Le coût estimé d'une année à la puissance du moment (baie réseau et caméras seulement ; « — » ailleurs). */
  year: string;
  on: string;
  /** L'infobulle du temps allumé (depuis quand la ligne est suivie). */
  onTitle?: string;
}

export interface EnergyTableUIProps {
  rows: EnergyRow[];
  /** La ligne du total (la racine de l'arbre). */
  sum: EnergyRow;
  periodLabel: string;
  onToggle: (id: string) => void;
}
