import { Fragment, useEffect, useState } from "react";
import { DataTable, MultiLineChart, TableFilters } from "@house/ui";
import { fetchTable } from "@/lib/api";
import { NO_FILTER } from "@/lib/filter";
import { useFilter } from "@/lib/useFilter";
import type { FilteredPage, Row } from "@/types";
import { curvePoints, curveSummary, sumsText } from "./helpers";
import { renderCell } from "./UI";
import {
  CLEAR_LABEL,
  CURVE_CLASS,
  CURVE_COLUMNS,
  CURVE_EMPTY_TEXT,
  CURVE_MIN_WATTS,
  CURVE_NOTE_CLASS,
  DATE_LABEL,
  DETAIL_LABEL_CLASS,
  DETAIL_VALUE_CLASS,
  DERIVED_COLUMNS,
  DETAILS_CLASS,
  HIDDEN_COLUMNS,
  MAIN_COLUMNS,
  MATCH_ALL,
  MATCH_LABELS,
  PAGE_SIZE,
} from "./constants";
import type { TableSectionProps } from "./types";

/**
 * Une table de la base, paginée, repliée par défaut (toutes, sans exception) : elle ne charge sa page qu'une fois dépliée,
 * et la recharge quand la page de House Sync se rafraîchit.
 */
const TableSection = ({ table, refreshTick, onOpen }: TableSectionProps) => {
  const [page, setPage] = useState(0);
  const [collapsed, setCollapsed] = useState(true);
  const [data, setData] = useState<FilteredPage<Row> | null>(null);
  const { filter, change } = useFilter(() => setPage(0));
  // La ligne dépliée (tables à colonnes principales seulement).
  const [openKey, setOpenKey] = useState<string | null>(null);

  useEffect(() => {
    if (collapsed) return;
    let cancelled = false;
    fetchTable(table.name, page, PAGE_SIZE, filter)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [table.name, page, refreshTick, collapsed, filter]);

  const rows = data?.items ?? [];
  const kinds = table.filters;
  const filters = kinds ? (
    <TableFilters
      match={
        kinds.match
          ? {
              label: MATCH_LABELS[kinds.match],
              allLabel: MATCH_ALL[kinds.match],
              value: filter.match,
              options: data?.options ?? [],
              onChange: (match) => change({ match }),
            }
          : undefined
      }
      date={
        kinds.date
          ? {
              label: DATE_LABEL,
              value: filter.day,
              onChange: (day) => change({ day }),
            }
          : undefined
      }
      clear={{ label: CLEAR_LABEL, onClear: () => change(NO_FILTER) }}
    />
  ) : undefined;
  // Une table à colonnes principales montre celles-là (dans l'ordre de MAIN_COLUMNS) dans la ligne et le reste dans le détail, au clic.
  const main = MAIN_COLUMNS[table.name];
  const derived = DERIVED_COLUMNS[table.name];
  const stored = main
    ? main.filter((column) => table.columns.includes(column))
    : table.columns;
  const columns = derived ? [...stored, derived.name] : stored;
  // La colonne calculée : la valeur d'origine × le facteur ; vide si l'origine n'est pas un nombre.
  const cellOf = (row: Row, column: string) => {
    if (column !== derived?.name) return row[column] ?? null;
    const source = row[derived.from];
    return typeof source === "number" ? source * derived.factor : null;
  };
  const secondary = main
    ? table.columns.filter((column) => !main.includes(column) && !HIDDEN_COLUMNS[table.name]?.includes(column))
    : [];
  // La courbe du détail (les puissances d'une chauffe) : seulement si la ligne porte des mesures.
  const curve = CURVE_COLUMNS[table.name];
  const curveOf = (row: Row) => {
    if (!curve) return null;
    const points = curvePoints(
      row[curve.column],
      row[curve.start],
      curve.stepSeconds,
      CURVE_MIN_WATTS,
    );
    if (points.length === 0) return null;
    return (
      <div className={CURVE_CLASS}>
        <MultiLineChart
          series={[
            { id: curve.column, label: curve.label, tone: "orange", points },
          ]}
          unit={curve.unit}
          label={curve.label}
          emptyText={CURVE_EMPTY_TEXT}
          zoomable
        />
        <p className={CURVE_NOTE_CLASS}>{curveSummary(points, curve.unit)}</p>
      </div>
    );
  };
  const keyOf = (row: Row, index: number) =>
    String(row.id ?? `${row.camera ?? ""}-${row.taken_at ?? index}`);
  return (
    <DataTable
      title={table.name}
      detail={`${data?.total ?? table.count} ligne(s)${sumsText(data?.sums ?? table.sums)}`}
      columns={columns}
      rows={rows.map((row) =>
        columns.map((column) =>
          renderCell(column, cellOf(row, column), onOpen),
        ),
      )}
      keys={rows.map(keyOf)}
      details={
        main
          ? rows.map((row) => (
              <>
                <dl className={DETAILS_CLASS}>
                  {secondary.map((column) => (
                    <Fragment key={column}>
                      <dt className={DETAIL_LABEL_CLASS}>{column}</dt>
                      <dd className={DETAIL_VALUE_CLASS}>
                        {renderCell(column, row[column] ?? null, onOpen)}
                      </dd>
                    </Fragment>
                  ))}
                </dl>
                {curveOf(row)}
              </>
            ))
          : undefined
      }
      filters={filters}
      openKey={openKey}
      onRowClick={(key) =>
        setOpenKey((current) => (current === key ? null : key))
      }
      page={page}
      size={PAGE_SIZE}
      total={data?.total ?? table.count}
      onPage={setPage}
      collapsed={collapsed}
      onToggle={() => setCollapsed((value) => !value)}
    />
  );
};

export default TableSection;
