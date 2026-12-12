export const TITLE = "Consommation par appareil";
export const MISSING_TEXT = "Consommation électrique indisponible.";
export const NAME_HEADER = "Appareil";
export const WATTS_HEADER = "En ce moment";
export const TOTAL_HEADER = "Depuis le début";
export const ON_HEADER = "Allumé";
export const YEAR_HEADER = "Par an (estimé)";
/** Les lignes qui ont une estimation par an : la baie réseau et les caméras (branchées en permanence, puissance stable). */
export const YEAR_IDS = ["rack", "cameras"];
/** Toutes les autres lignes suivies (`since` posé : frigo, bureau, mini PC, lampes Hue, pompe à chaleur) : la moyenne depuis le début du suivi, sur une année (le frigo démarre et s'arrête : sa puissance du moment ne dit rien). */
/** Il faut au moins ce temps de suivi (heures) avant d'annoncer une moyenne par an. */
export const YEAR_AVERAGE_MIN_HOURS = 6;
/** Avant ce délai, le frigo et le bureau (toujours branchés) donnent leur puissance du moment sur une année. */
export const YEAR_NOW_IDS = ["fridge", "desk"];
/**
 * Le chauffage de la volière : pas de moyenne possible (il ne tourne presque qu'en hiver), une estimation saisonnière à 7 °C de seuil, pour le climat de la
 * maison (Seine-et-Marne) : environ 280 kWh (200 à 420). À refaire si le seuil change.
 */
/** La VMC (sans prise) : sa fiche donne 24,4 W en moyenne, 22,8 W en petite vitesse et 87,2 W en grande vitesse ; elle tourne toute l'année. */
export const YEAR_VMC_ID = "vmc";
export const YEAR_VMC_SLOW_WATTS = 22.8;
export const YEAR_VMC_FAST_WATTS = 87.2;
/** La machine à laver : toujours le même programme, 2 lavages toutes les 3 semaines (environ 35 par an) ; un cycle mesuré le 11 décembre 2026 a pris 651 Wh (567 + 84 Wh sur deux heures), la veille 0,22 W le reste du temps. */
export const YEAR_WASHER_ID = "washer";
export const YEAR_WASHER_CYCLE_KWH = 0.651;
export const YEAR_WASHER_CYCLES = 35;
export const YEAR_WASHER_STANDBY_WATTS = 0.22;
/** Les appareils estimés sans prise (hors VMC), et ce qu'on a supposé de chacun. */
export const YEAR_ESTIMATED_NOTES: Record<string, string> = {
  "google-home": "un Google Home en veille permanente, environ 2 W",
};
export const YEAR_HEATING_ID = "heating";
export const YEAR_HEATING_KWH = 280;
/**
 * Les pompes à chaleur : leur énergie brute est mesurée (24 kWh le 8 décembre à 0 °C, 12 kWh à 10 °C : environ 25 − 1,17 × température dehors, par jour) mais
 * une moyenne d'hiver sur toute l'année dirait près de 4 500 kWh. Ce chiffre vient du profil de l'année du compteur Linky (relevés de décembre 2025 à décembre 2026 : pompes
 * à chaleur allumées de novembre à mars, un peu en octobre et en avril, coupées de mai à septembre), appliqué à cette droite, avec le rapport du compteur (0,77) :
 * environ 2 300 kWh par an. À refaire avec une année de mesures.
 */
export const YEAR_AC_ID = "ac";
export const YEAR_AC_KWH = 2300;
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

/** Le « i » à côté d'une estimation par an : un clic montre, sous la ligne, comment elle est calculée. */
export const INFO_LABEL = "Comment cette estimation est calculée";
export const INFO_MARK = "i";
export const INFO_BUTTON_CLASS =
  "ml-1.5 inline-flex size-4 cursor-pointer items-center justify-center rounded-full border border-line bg-transparent p-0 font-sans text-[0.65rem] font-semibold italic leading-none text-muted";
export const INFO_ROW_CLASS = "border-b border-line bg-bg";
export const INFO_TEXT_CLASS =
  "whitespace-normal px-3 py-2 text-[0.8rem] text-muted";
