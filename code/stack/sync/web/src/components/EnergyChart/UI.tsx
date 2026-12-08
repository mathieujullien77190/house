import { Button, Collapsible, MultiLineChart, Notice, Tabs } from "@house/ui";
import EnergyTable from "@/components/EnergyTable";
import {
  BAR_CLASS,
  CHART_LABEL,
  DATES_CLASS,
  DEGREES_SUFFIX,
  EMPTY_TEXT,
  FROM_LABEL,
  INPUT_CLASS,
  NONE_TEXT,
  NOTE_CLASS,
  RANGES,
  RANGES_LABEL,
  SOURCES,
  SOURCES_LABEL,
  TITLE,
  TO_LABEL,
  WATTS_SUFFIX,
} from "./constants";
import { euroText, kwhText } from "./helpers";
import type { EnergyChartUIProps } from "./types";

/** Le graphique de la consommation : la période, la grandeur, les sources à cocher, les courbes, puis le total de chaque source sur la période. */
const EnergyChartUI = ({
  range,
  onRange,
  from,
  to,
  onFrom,
  onTo,
  shown,
  onToggle,
  series,
  domain,
  timeLabels,
  note,
  sum,
  tree,
  period,
  periodLabel,
}: EnergyChartUIProps) => (
  <>
    <Collapsible
      title={TITLE}
      detail={`${kwhText(sum.kwh)} · ${euroText(sum.cost)}`}
    >
      <div className={BAR_CLASS}>
        <Tabs
          label={RANGES_LABEL}
          options={RANGES}
          value={range}
          onChange={onRange}
          compact
        />
        {range === "custom" ? (
          <span className={DATES_CLASS}>
            {FROM_LABEL}
            <input
              type="date"
              aria-label={FROM_LABEL}
              className={INPUT_CLASS}
              value={from}
              max={to}
              onChange={(event) => onFrom(event.target.value)}
            />
            {TO_LABEL}
            <input
              type="date"
              aria-label={TO_LABEL}
              className={INPUT_CLASS}
              value={to}
              min={from}
              onChange={(event) => onTo(event.target.value)}
            />
          </span>
        ) : null}
      </div>
      <div className={BAR_CLASS} role="group" aria-label={SOURCES_LABEL}>
        {SOURCES.map((source) => (
          <Button
            key={source.id}
            variant={shown.includes(source.id) ? "active" : "default"}
            aria-pressed={shown.includes(source.id)}
            onClick={() => onToggle(source.id)}
          >
            {source.label}
          </Button>
        ))}
      </div>
      {shown.length === 0 ? (
        <Notice text={NONE_TEXT} />
      ) : (
        <>
          <MultiLineChart
            series={series}
            unit={WATTS_SUFFIX}
            rightUnit={DEGREES_SUFFIX}
            label={CHART_LABEL}
            domain={domain}
            timeLabels={timeLabels}
            emptyText={EMPTY_TEXT}
            pickable
          />
          <p className={NOTE_CLASS}>{note}</p>
        </>
      )}
    </Collapsible>
    <EnergyTable tree={tree} period={period} periodLabel={periodLabel} />
  </>
);

export default EnergyChartUI;
