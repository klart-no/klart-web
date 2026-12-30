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

  incomplete,
  total,
  setNotice,
}: Props) {
  const remaining = w.budget - total;
  const over = remaining < 0 && w.budget > 0;
  return (
    <>
      <section className="rounded-3xl bg-navy-900 p-5 text-white sm:p-7">
        <div className="flex flex-wrap justify-between gap-2 text-sm text-gold-200">
          <span>
            {!w.budget
              ? "Planlagte utgifter"
              : over
                ? "Over budsjett"
                : "Igjen av budsjettet"}
          </span>
          {simulatedCount !== null ? (
            <button
              className="underline"
              onClick={() => setSimulatedCount(null)}
            >
              Simulering · Tilbake til {forecast} gjester
            </button>
          ) : (
            <span>
              {guestCount} {guestCount === 1 ? "gjest" : "gjester"}
            </span>
          )}
        </div>
        <h2
          className={
            "mt-1 text-3xl sm:text-4xl wrap-anywhere " +
            (over ? "text-orange-200" : "")
          }
        >
          {nok(Math.abs(remaining))}
        </h2>
        {w.budget > 0 && (
          <>
            <div className="my-4 h-2 overflow-hidden rounded-full bg-white/20">
              <div
                className={"h-full " + (over ? "bg-orange-300" : "bg-gold-300")}
                style={{ width: Math.min(100, (total * 100) / w.budget) + "%" }}
              />
            </div>
            <div className="flex flex-wrap justify-between gap-2 text-sm">
              <span>
                Planlagt <b>{nok(total)}</b>
              </span>
              <span>
                Budsjett <b>{nok(w.budget)}</b>
              </span>
            </div>
          </>
        )}
      </section>
      {incomplete.length > 0 && (
        <p role="alert">
          Mangler avtalepris for {incomplete.map((c) => c.name).join(", ")}.
          Bruker anslag.{" "}
          <button className="underline" onClick={go}>
            Legg inn pris
          </button>
        </p>
      )}
      <details
        key={w.budget + "-" + w.estimate}
        open={!w.budget}
        className="space-y-3"
      >
        <summary className="cursor-pointer text-sm font-medium py-1">
          {w.budget ? "Endre budsjett eller gjesteantall" : "Sett budsjett"}
        </summary>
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
              if (form.dataset.draft === version) {
                delete form.dataset.draft;
                form.closest("details")?.removeAttribute("open");
              }
              setSimulatedCount(null);
              setNotice("Budsjettet er oppdatert.");
            }
          }}
        >
          <label className="min-w-28 flex-1">
            Totalbudsjett (kr)
            <input
              name="budget"
              type="number"
              required
              min={0}
              max={2147483647}
              placeholder="F.eks. 180000"
              defaultValue={w.budget || ""}
            />
          </label>
          <label className="min-w-28 flex-1">
            Antall gjester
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
            Lagre budsjett
          </button>
        </form>
        <p className="text-xs text-stone-600">
          La gjestefeltet stå tomt for å følge gjestelisten ({yes} bekreftet +{" "}
          {pending} uten svar). Bekreftede gjester teller alltid med.
        </p>
      </details>
    </>
  );
}
