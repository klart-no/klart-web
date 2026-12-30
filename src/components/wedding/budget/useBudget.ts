/** Share one headcount and category breakdown. Only explicit edits call save. Simulations stay local. */
import { type Service } from "@/components/market/shared";
import {
  categories,
  category,
  priced,
  quotes,
  totalsFor,
  type Quote,
} from "@/lib/budget";
import { type Cost, type Wedding } from "@/lib/wedding";
import { useState } from "react";

export type BudgetProps = {
  w: Wedding;
  yes: number;
  pending: number;
  demo: boolean;
  busy: boolean;
  save: (w: Wedding) => Promise<boolean>;
  suppliers: boolean;
  requests: Record<string, number>;
  offers?: () => void;
  market?: (kind: Service) => void;
  finding: boolean;
  findPage: () => void;
  go: () => void;
};
export type SupplierCandidate = {
  name: string;
  kind: string;
  email?: string;
  source?: string;
  notes?: string;
};
export function useBudget({ w, yes, pending, save, suppliers }: BudgetProps) {
  const forecast = Math.max(yes, w.estimate || yes + pending);
  const [simulatedCount, setSimulatedCount] = useState<number | null>(null);
  const guestCount = simulatedCount ?? forecast;
  const costs = w.costs;
  const { total, booked, possible } = totalsFor(costs, guestCount);
  const [edit, setEditor] = useState<{
    mode: "cost" | "quote";
    index: number;
    q?: Quote;
    seed?: SupplierCandidate;
  } | null>(null);
  const [notice, setNotice] = useState("");
  const incomplete = costs.filter((c) =>
    quotes(c).some((q) => q.status === "booked" && !priced(q)),
  );
  const groups = Object.entries(categories)
    .map(([id, title]) => {
      const rows = costs.filter((c) => category(c) === id);
      return {
        id,
        title,
        rows,
        sum: totalsFor(rows, guestCount).total,
        target: rows.reduce((s, c) => s + (c.target ?? 0), 0),
        complete: rows.every((c) => c.target !== undefined),
      };
    })
    .filter((g) => g.rows.length);
  const allocated = groups.reduce((s, g) => s + g.target, 0);
  function openEditor(next: typeof edit) {
    if (
      edit &&
      next &&
      document.querySelector("#budget-editor[data-draft]") &&
      !confirm("Forkaste endringene i skjemaet?")
    )
      return;
    setEditor(next);
    setNotice("");
    requestAnimationFrame(() =>
      document
        .getElementById("budget-editor")
        ?.scrollIntoView({ block: "center" }),
    );
  }
  function add(seed: SupplierCandidate) {
    openEditor({
      mode: "quote",
      seed,
      index: costs.findIndex((c) => category(c) === seed.kind),
    });
  }
  async function saveCosts(next: Cost[]) {
    if (
      await save({
        ...w,
        costs: next,
        skipped_suppliers: w.skipped_suppliers?.filter(
          (k) => !next.some((c) => category(c) === k && quotes(c).length),
        ),
      })
    ) {
      setEditor(null);
      setNotice(
        suppliers
          ? "Endringen er lagret. Avtalte priser oppdateres i budsjettet."
          : "Lagret i bryllupsplanen.",
      );
    } else setNotice("Endringen ble ikke lagret. Kontroller planen.");
  }
  return {
    forecast,
    simulatedCount,
    setSimulatedCount,
    guestCount,
    costs,
    total,
    booked,
    possible,
    edit,
    setEditor,
    notice,
    setNotice,
    incomplete,
    groups,
    allocated,
    openEditor,
    add,
    saveCosts,
  };
}
export type BudgetModel = ReturnType<typeof useBudget>;
