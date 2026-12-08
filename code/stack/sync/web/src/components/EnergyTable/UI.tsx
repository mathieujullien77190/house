import { Collapsible } from "@house/ui";
import {
  CHEVRON_CLASS,
  CLOSED_MARK,
  GROUP_ROW_CLASS,
  HEAD_CLASS,
  HEAD_NUMBER_CLASS,
  INDENT_CLASS,
  LEAF_NAME_CLASS,
  NAME_CLASS,
  NAME_HEADER,
  NUMBER_CLASS,
  ON_HEADER,
  OPEN_MARK,
  ROW_CLASS,
  SCROLL_CLASS,
  SUM_LABEL,
  SUM_ROW_CLASS,
  TABLE_CLASS,
  TITLE,
  TOGGLE_CLASS,
  TOTAL_HEADER,
  WATTS_HEADER,
  YEAR_HEADER,
} from "./constants";
import type { EnergyTableUIProps } from "./types";

/** Le tableau de la consommation : une ligne par catégorie, ses sous-lignes au clic, le total en bas. */
const EnergyTableUI = ({
  rows,
  sum,
  periodLabel,
  onToggle,
}: EnergyTableUIProps) => (
  <Collapsible title={TITLE} detail={`${sum.watts} · ${sum.period}`}>
    <div className={SCROLL_CLASS}>
      <table className={TABLE_CLASS}>
        <thead>
          <tr>
            <th scope="col" className={HEAD_CLASS}>
              {NAME_HEADER}
            </th>
            <th scope="col" className={HEAD_NUMBER_CLASS}>
              {WATTS_HEADER}
            </th>
            <th scope="col" className={HEAD_NUMBER_CLASS}>
              {periodLabel}
            </th>
            <th scope="col" className={HEAD_NUMBER_CLASS}>
              {TOTAL_HEADER}
            </th>
            <th scope="col" className={HEAD_NUMBER_CLASS}>
              {YEAR_HEADER}
            </th>
            <th scope="col" className={HEAD_NUMBER_CLASS}>
              {ON_HEADER}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className={row.expandable ? GROUP_ROW_CLASS : ROW_CLASS}
              onClick={row.expandable ? () => onToggle(row.id) : undefined}
            >
              <td className={NAME_CLASS}>
                <div
                  className={
                    INDENT_CLASS[Math.min(row.depth, INDENT_CLASS.length - 1)]
                  }
                >
                  {row.expandable ? (
                    <button
                      type="button"
                      className={TOGGLE_CLASS}
                      aria-expanded={row.open}
                    >
                      <span className={CHEVRON_CLASS} aria-hidden="true">
                        {row.open ? OPEN_MARK : CLOSED_MARK}
                      </span>
                      {row.label}
                    </button>
                  ) : (
                    <span className={LEAF_NAME_CLASS}>
                      <span className={CHEVRON_CLASS} aria-hidden="true" />
                      {row.label}
                    </span>
                  )}
                </div>
              </td>
              <td className={NUMBER_CLASS}>{row.watts}</td>
              <td className={NUMBER_CLASS}>{row.period}</td>
              <td className={NUMBER_CLASS}>{row.total}</td>
              <td className={NUMBER_CLASS}>{row.year}</td>
              <td className={NUMBER_CLASS} title={row.onTitle}>
                {row.on}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className={SUM_ROW_CLASS}>
            <td className={NAME_CLASS}>{SUM_LABEL}</td>
            <td className={NUMBER_CLASS}>{sum.watts}</td>
            <td className={NUMBER_CLASS}>{sum.period}</td>
            <td className={NUMBER_CLASS}>{sum.total}</td>
            <td className={NUMBER_CLASS}>{sum.year}</td>
            <td className={NUMBER_CLASS}>{sum.on}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  </Collapsible>
);

export default EnergyTableUI;
