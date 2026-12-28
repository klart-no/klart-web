/** Show forecast figures and save the total spending limit and headcount. */
import { formatNok as nok } from "@/lib/format";

import type { BudgetModel, BudgetProps } from "./useBudget";
type Props = Pick<
  BudgetProps,
  "go" | "w" | "save" | "yes" | "pending" | "busy"
> &
  Pick<
    BudgetModel,
    | "simulatedCount"
    | "guestCount"
    | "setSimulatedCount"
    | "forecast"
    | "openEditor"
    | "incomplete"
    | "total"
    | "setNotice"
  >;
export default function BudgetOverview({
  go,
  w,
  save,
  yes,
  pending,
  busy,
  simulatedCount,
  guestCount,
  setSimulatedCount,
  forecast,
  openEditor,
  incomplete,
  total,
  setNotice,
}: Props) {
  return (
    <>
      <section className="rounded-3xl bg-navy-900 p-6 text-white sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-2xl">
            {simulatedCount === null ? "Budsjett" : "Simulering"} · {guestCount}{" "}
            gjester
          </h2>
          {simulatedCount !== null && (
            <button
              className="underline"
              onClick={() => setSimulatedCount(null)}
            >
              Tilbake til {forecast} gjester
            </button>
          )}
          <button
            className="rounded-full bg-gold-200 px-5 py-3 font-medium text-navy-950"
            onClick={() => openEditor({ mode: "cost", index: -1 })}
          >
            + Ny kostnad
          </button>
        </div>
        {incomplete.length > 0 && (
          <p className="mt-4 rounded-xl bg-gold-100 p-3 text-sm text-navy-900">
            Pris mangler for {incomplete.map((c) => c.name).join(", ")}. Summen
            bruker eventuelle anslag.{" "}
            <button className="underline" onClick={go}>
              Fyll inn avtalepris
            </button>
          </p>
        )}
        <div
          hidden={!w.budget}
          className="my-5 h-2 overflow-hidden rounded-full bg-white/20"
        >
          <div
            className={
              "h-full " + (total > w.budget ? "bg-orange-300" : "bg-gold-300")
            }
            style={{
              width: Math.min(100, (total * 100) / (w.budget || 1)) + "%",
            }}
          />
        </div>
        <div className="grid gap-4 text-sm grid-cols-2 xl:grid-cols-4 mt-4">
          {[
            ["Totalbudsjett", w.budget ? nok(w.budget) : "Ikke satt"],
            ["Beregnet kostnad", nok(total)],
            [
              w.budget && total > w.budget ? "Over budsjett" : "Disponibelt",
              w.budget ? nok(Math.abs(w.budget - total)) : "—",
            ],
            [
              "Per gjest",
              guestCount ? nok(Math.round(total / guestCount)) : "—",
            ],
          ].map(([label, value]) => (
            <div key={label}>
              <p className="text-stone-300">{label}</p>
              <strong className="text-lg wrap-anywhere">{value}</strong>
            </div>
          ))}
        </div>
      </section>
      <details className="panel space-y-3">
        <summary className="cursor-pointer font-medium">
          Endre totalbudsjett og forventet gjesteantall
        </summary>{" "}
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const version = form.dataset.draft;
            const f = new FormData(form);
            if (
              await save({
                ...w,
                budget: Number(f.get("budget")),
                estimate: Number(f.get("estimate")) || null,
              })
            ) {
              if (form.dataset.draft === version) delete form.dataset.draft;
              setSimulatedCount(null);
              setNotice("Budsjettet er oppdatert.");
            }
          }}
        >
          <label className="min-w-28 flex-1">
            Totalramme (kr)
            <input
              name="budget"
              type="number"
              required
              min={0}
              max={2147483647}
              defaultValue={w.budget}
            />
          </label>
          <label className="min-w-28 flex-1">
            Forventet antall
            <input
              name="estimate"
              type="number"
              min={1}
              max={5000}
              placeholder={String(yes + pending)}
              defaultValue={w.estimate ?? ""}
            />
          </label>
          <button className="secondary" disabled={busy}>
            Oppdater
          </button>
        </form>
        <p className="text-xs text-stone-600">
          Uten eget anslag bruker vi bekreftede og ubesvarte plasser. Prognosen
          inkluderer alltid alle bekreftede.
        </p>
      </details>
    </>
  );
}
