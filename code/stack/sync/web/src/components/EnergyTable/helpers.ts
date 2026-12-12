import { formatDuration } from "@/lib/format";
import type { EnergyNode } from "@/types";
import {
  NO_VALUE,
  RACK_ID,
  RACK_INSIDE_IDS,
  RACK_REST_ID,
  YEAR_AC_ID,
  YEAR_AC_KWH,
  YEAR_AVERAGE_MIN_HOURS,
  YEAR_NOW_IDS,
  YEAR_ESTIMATED_NOTES,
  YEAR_WASHER_CYCLES,
  YEAR_WASHER_CYCLE_KWH,
  YEAR_WASHER_ID,
  YEAR_WASHER_STANDBY_WATTS,
  YEAR_VMC_FAST_WATTS,
  YEAR_VMC_ID,
  YEAR_VMC_SLOW_WATTS,
  YEAR_HEATING_ID,
  YEAR_HEATING_KWH,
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

const numberText = (value: number, digits = 0): string =>
  value.toLocaleString("fr-FR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
const PRICE_TEXT = `${numberText(YEAR_PRICE, 3)} €/kWh (8 h creuses à 0,1589 €, 16 h pleines à 0,2142 €)`;

/** Une estimation par an : l'énergie d'une année (kWh) et la phrase qui dit comment elle est calculée. */
export interface YearEstimate {
  kwh: number;
  method: string;
}

/**
 * L'estimation d'une année d'une ligne, ou null (« — ») : à la puissance du moment pour la baie et les caméras ; une constante saisonnière pour le chauffage de la volière
 * et les pompes à chaleur ; sinon la moyenne mesurée depuis le début du suivi (frigo, bureau, mini PC, lampes Hue), la puissance du moment pendant les premières heures
 * pour le frigo et le bureau.
 */
export const yearEstimate = (
  node: EnergyNode,
  now: number = Date.now(),
): YearEstimate | null => {
  if (YEAR_IDS.includes(node.id) && node.watts !== null) {
    return {
      kwh: (node.watts / 1000) * YEAR_HOURS,
      method: `Puissance du moment (${numberText(node.watts, 1)} W) × 8 760 heures dans l'année, en supposant que cet appareil reste branché en permanence à la même puissance.`,
    };
  }
  if (node.id === YEAR_VMC_ID && node.watts !== null) {
    return {
      kwh: (node.watts / 1000) * YEAR_HOURS,
      method: `Non mesurée : puissance moyenne de la fiche du fabricant (${numberText(node.watts, 1)} W, entre ${numberText(YEAR_VMC_SLOW_WATTS, 1)} W en petite vitesse et ${numberText(YEAR_VMC_FAST_WATTS, 1)} W en grande vitesse) × 8 760 heures, la VMC tournant toute l'année. Le « depuis le début » compte cette même puissance depuis le plus ancien suivi.`,
    };
  }
  if (node.id in YEAR_ESTIMATED_NOTES && node.watts !== null) {
    return {
      kwh: (node.watts / 1000) * YEAR_HOURS,
      method: `Non mesuré, estimation : ${YEAR_ESTIMATED_NOTES[node.id]}, soit ${numberText(node.watts, 1)} W en moyenne × 8 760 heures. Le « depuis le début » compte cette même puissance depuis le plus ancien suivi.`,
    };
  }
  if (node.id === YEAR_WASHER_ID) {
    const standby = (YEAR_WASHER_STANDBY_WATTS / 1000) * YEAR_HOURS;
    return {
      kwh: YEAR_WASHER_CYCLE_KWH * YEAR_WASHER_CYCLES + standby,
      method: `D'après un cycle mesuré le 11 décembre 2026 (${numberText(YEAR_WASHER_CYCLE_KWH * 1000)} Wh, toujours le même programme) × ${YEAR_WASHER_CYCLES} lavages par an (2 lavages toutes les 3 semaines), plus la veille (${numberText(YEAR_WASHER_STANDBY_WATTS, 2)} W en continu, ${numberText(standby, 1)} kWh). La moyenne mesurée ne convient pas : la machine ne tourne que quelques heures par semaine.`,
    };
  }
  if (node.id === YEAR_HEATING_ID) {
    return {
      kwh: YEAR_HEATING_KWH,
      method: `Estimation saisonnière : ${numberText(YEAR_HEATING_KWH)} kWh par an (entre 200 et 420). Le chauffage ne tourne presque qu'en hiver : on compte les nuits où la volière passe sous 7 °C d'après le climat de la maison (environ 0,7 kWh par degré manquant et par nuit, mesuré sur la nuit du 7 décembre), de octobre à mai. Les chauffes de jour ne sont pas comptées.`,
    };
  }
  if (node.id === YEAR_AC_ID) {
    return {
      kwh: YEAR_AC_KWH,
      method: `Estimation d'après le compteur Linky : environ ${numberText(YEAR_AC_KWH)} kWh par an. La pompe à chaleur consomme de novembre à mars, un peu en octobre et en avril, et rien de mai à septembre (relevés de décembre 2025 à décembre 2026) ; son niveau vient de ce que House a mesuré en décembre (environ 25 kWh par jour moins 1,2 kWh par degré dehors), corrigé du rapport du compteur (× 0,77). À refaire avec une année de mesures.`,
    };
  }
  if (node.since) {
    const hours = (now - Date.parse(node.since)) / 3_600_000;
    if (hours >= YEAR_AVERAGE_MIN_HOURS) {
      const average = node.kwh / hours;
      return {
        kwh: average * YEAR_HOURS,
        method: `Moyenne mesurée depuis le ${new Date(node.since).toLocaleDateString("fr-FR")} : ${numberText(node.kwh, 2)} kWh en ${numberText(hours)} heures, soit ${numberText(average * 1000)} W en moyenne, × 8 760 heures dans l'année. Cela suppose un usage stable toute l'année.`,
      };
    }
  }
  // Trop peu de suivi : le frigo et le bureau, toujours branchés, donnent leur puissance du moment.
  if (YEAR_NOW_IDS.includes(node.id) && node.watts !== null) {
    return {
      kwh: (node.watts / 1000) * YEAR_HOURS,
      method: `Pas encore assez de suivi (moins de ${YEAR_AVERAGE_MIN_HOURS} heures) : puissance du moment (${numberText(node.watts, 1)} W) × 8 760 heures. La moyenne mesurée la remplacera.`,
    };
  }
  return null;
};

/** Le coût d'une année, au prix moyen d'une journée ; « — » sans estimation. */
export const yearText = (
  node: EnergyNode,
  now: number = Date.now(),
): string => {
  const estimate = yearEstimate(node, now);
  return estimate
    ? `≈ ${Math.round(estimate.kwh * YEAR_PRICE).toLocaleString("fr-FR")} €`
    : NO_VALUE;
};

/** Comment l'estimation est calculée (le texte du « i ») ; null sans estimation. */
export const yearMethod = (
  node: EnergyNode,
  now: number = Date.now(),
): string | null => {
  const estimate = yearEstimate(node, now);
  return estimate
    ? `${estimate.method} Énergie : ${numberText(estimate.kwh)} kWh par an × prix moyen du kWh, ${PRICE_TEXT} = ${Math.round(estimate.kwh * YEAR_PRICE).toLocaleString("fr-FR")} €.`
    : null;
};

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
  total: figuresText(node),
  year: yearText(node),
  yearMethod: yearMethod(node) ?? undefined,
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
