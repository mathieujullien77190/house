export const TITLE = "Consommation par appareil";
export const MISSING_TEXT = "Consommation électrique indisponible.";
export const NAME_HEADER = "Appareil";
export const WATTS_HEADER = "En ce moment";
export const TOTAL_HEADER = "Depuis le début";
export const ON_HEADER = "Allumé";
export const YEAR_HEADER = "Par an (estimé)";
/** Les lignes qui ont une estimation par an : la baie réseau et les caméras (branchées en permanence, puissance stable). */
export const YEAR_IDS = ["rack", "cameras"];
/**
 * Le prix moyen du kWh sur une journée entière (€) : 8 h creuses à 0,1589 et 16 h pleines à 0,2142 (les tarifs de House Sync, `sync/src/cameraEnergy.ts` :
 * à tenir d'accord).
 */
export const YEAR_PRICE = (8 * 0.1589 + 16 * 0.2142) / 24;
export const YEAR_HOURS = 365 * 24;
export const SUM_LABEL = "Total";
export const NO_VALUE = "—";
/** Les lignes dont la consommation sur la période est déduite : la baie moins ce qu'elle contient. */
export const RACK_ID = "rack";
export const RACK_REST_ID = "rack-rest";
export const RACK_INSIDE_IDS = ["machine", "cameras"];

/** Le tableau défile dans son bloc sur un écran étroit : la page, elle, ne défile jamais de côté. */
export const SCROLL_CLASS =
  "mt-3 overflow-x-auto rounded-xl border border-line bg-card";
export const TABLE_CLASS = "w-full border-collapse text-[0.85rem]";
export const HEAD_CLASS =
  "whitespace-nowrap border-b border-line px-3 py-2 text-left text-[0.75rem] font-semibold text-muted";
export const HEAD_NUMBER_CLASS =
  "whitespace-nowrap border-b border-line px-3 py-2 text-right text-[0.75rem] font-semibold text-muted";
export const ROW_CLASS = "border-b border-line";
export const GROUP_ROW_CLASS =
  "cursor-pointer border-b border-line hover:bg-bg";
export const SUM_ROW_CLASS = "font-semibold";
export const NAME_CLASS = "px-3 py-2";
export const NUMBER_CLASS =
  "whitespace-nowrap px-3 py-2 text-right font-mono text-[0.8rem] tabular-nums";
export const TOGGLE_CLASS =
  "flex w-full cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-left text-[0.85rem] font-semibold text-fg";
export const LEAF_NAME_CLASS = "flex items-center gap-1.5";
export const CHEVRON_CLASS = "inline-block w-3 shrink-0 text-muted";
/** Le retrait d'une sous-ligne, par niveau (classes complètes, pour que Tailwind les trouve). */
export const INDENT_CLASS = ["pl-0", "pl-5", "pl-10", "pl-14"];
export const OPEN_MARK = "▾";
export const CLOSED_MARK = "▸";
