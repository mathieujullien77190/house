import { formatDuration } from "@/lib/format";
import type { EnergyNode } from "@/types";
import {
  NO_VALUE,
  RACK_ID,
  RACK_INSIDE_IDS,
  RACK_REST_ID,
  YEAR_HOURS,
  YEAR_IDS,
  YEAR_PRICE,
} from "./constants";
import type { EnergyRow, PeriodFigures } from "./types";

const kwhText = (kwh: number): string =>
  `${kwh.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kWh`;
const euroText = (euros: number): string =>
  `${euros.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const figuresText = (figures: PeriodFigures | null): string =>
  figures ? `${kwhText(figures.kwh)} · ${euroText(figures.cost)}` : NO_VALUE;
const wattsText = (watts: number | null): string =>
  watts === null
    ? `${NO_VALUE} W`
    : `${watts.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} W`;

/**
 * La consommation d'une ligne sur la période : celle de sa source ; pour un groupe sans source, la somme de ses sous-lignes connues ; le « reste » de la baie,
 * la baie moins ce qu'elle contient (jamais sous zéro) ; null si rien n'est connu (une caméra, une lampe : le suivi par période est par catégorie).
 */
export const periodOf = (
  node: EnergyNode,
  period: Record<string, PeriodFigures>,
): PeriodFigures | null => {
  const own = period[node.id];
  if (own) return own;
  if (node.id === RACK_REST_ID) {
    const rack = period[RACK_ID];
    if (!rack) return null;
    const inside = RACK_INSIDE_IDS.map((id) => period[id]).filter(
      (figures): figures is PeriodFigures => figures !== undefined,
    );
    return {
      kwh: Math.max(
        0,
        rack.kwh - inside.reduce((sum, figures) => sum + figures.kwh, 0),
      ),
      cost: Math.max(
        0,
        rack.cost - inside.reduce((sum, figures) => sum + figures.cost, 0),
      ),
    };
  }
  const known = node.children
    .map((child) => periodOf(child, period))
    .filter((figures): figures is PeriodFigures => figures !== null);
  return known.length > 0
    ? {
        kwh: known.reduce((sum, figures) => sum + figures.kwh, 0),
        cost: known.reduce((sum, figures) => sum + figures.cost, 0),
      }
    : null;
};

/**
 * Le coût d'une année à la puissance du moment (toute l'année, au prix moyen d'une journée), pour les lignes de `YEAR_IDS` seulement ;
 * « — » pour les autres, ou sans puissance connue.
 */
export const yearText = (node: EnergyNode): string =>
  YEAR_IDS.includes(node.id) && node.watts !== null
    ? `≈ ${Math.round((node.watts / 1000) * YEAR_HOURS * YEAR_PRICE).toLocaleString("fr-FR")} €`
    : NO_VALUE;

/** Le temps allumé d'un appareil, ou « n / m allumés » pour un groupe. */
const onText = (node: EnergyNode): string => {
  if (node.lit) return `${node.lit.on} / ${node.lit.total}`;
  return node.onSeconds === null ? NO_VALUE : formatDuration(node.onSeconds);
};

/** Une ligne du tableau à partir d'un nœud de l'arbre. */
export const rowOf = (
  node: EnergyNode,
  depth: number,
  open: boolean,
  period: Record<string, PeriodFigures>,
): EnergyRow => ({
  id: node.id,
  label: node.label,
  depth,
  expandable: node.children.length > 0,
  open,
  watts: wattsText(node.watts),
  period: figuresText(periodOf(node, period)),
  total:
    node.estimatedCost === undefined
      ? figuresText(node)
      : `${figuresText(node)} (${euroText(node.estimatedCost)} estimé)`,
  year: yearText(node),
  on: onText(node),
  onTitle: node.onSince
    ? `suivi depuis le ${new Date(node.onSince).toLocaleString("fr-FR")}`
    : undefined,
});

/** Les lignes visibles : les catégories, et sous chaque ligne dépliée ses sous-lignes, dans l'ordre de l'arbre. */
export const visibleRows = (
  nodes: EnergyNode[],
  opened: string[],
  period: Record<string, PeriodFigures>,
  depth = 0,
): EnergyRow[] =>
  nodes.flatMap((node) => {
    const open = opened.includes(node.id);
    return [
      rowOf(node, depth, open, period),
      ...(open ? visibleRows(node.children, opened, period, depth + 1) : []),
    ];
  });
