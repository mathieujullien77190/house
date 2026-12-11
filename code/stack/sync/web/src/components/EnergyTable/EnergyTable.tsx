import { useState } from "react";
import { Notice } from "@house/ui";
import { MISSING_TEXT } from "./constants";
import { rowOf, visibleRows } from "./helpers";
import type { EnergyTableProps } from "./types";
import EnergyTableUI from "./UI";

/** La consommation en un seul tableau : par catégorie, la puissance du moment, l'énergie et le coût de la période du graphique et depuis le début du suivi ; un clic sur une catégorie montre ses sous-lignes. */
const EnergyTable = ({ tree, period, periodLabel }: EnergyTableProps) => {
  const [opened, setOpened] = useState<string[]>([]);
  const [infoId, setInfoId] = useState<string | null>(null);
  if (!tree) return <Notice text={MISSING_TEXT} />;
  return (
    <EnergyTableUI
      rows={visibleRows(tree.children, opened, period)}
      sum={rowOf(tree, 0, false, period)}
      periodLabel={periodLabel}
      infoId={infoId}
      onInfo={(id) => setInfoId((current) => (current === id ? null : id))}
      onToggle={(id) =>
        setOpened((current) =>
          current.includes(id)
            ? current.filter((open) => open !== id)
            : [...current, id],
        )
      }
    />
  );
};

export default EnergyTable;
