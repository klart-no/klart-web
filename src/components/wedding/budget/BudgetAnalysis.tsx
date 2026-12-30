/** Compare savings, simulate headcounts and export the current scenario. */
import { issue } from "@/lib/diagnostics";
import { categories, category, quotes, savings, totalsFor } from "@/lib/budget";
import { formatNok as nok } from "@/lib/format";
import Offers from "../Offers";

import { download } from "./budgetExport";
import type { BudgetModel, BudgetProps } from "./useBudget";
type Props = Pick<BudgetProps, "yes" | "pending" | "w"> &
  Pick<
    BudgetModel,
    | "possible"
    | "guestCount"
    | "costs"
    | "setSimulatedCount"
    | "total"
    | "forecast"
    | "booked"
    | "groups"
    | "allocated"
    | "setNotice"
  >;
export default function BudgetAnalysis({
  yes,
  pending,
  w,
  possible,
  guestCount,
  costs,
  setSimulatedCount,
  total,
  forecast,
  booked,
  groups,
  allocated,
  setNotice,
}: Props) {
  return (
    <>
      <details className="panel space-y-4">
        <summary className="cursor-pointer font-medium">
          Slik kan dere spare {possible > 0 && "· " + nok(possible)}
        </summary>
        {possible > 0 && (
          <section className="rounded-2xl bg-gold-100 p-6">
            <h2 className="text-2xl">Mulig besparelse · {nok(possible)}</h2>
            <p className="mt-2 text-sm">
              Vi sammenligner med det rimeligste mottatte tilbudet over 0 kr per
              post, inkludert registrerte tillegg ved {guestCount} gjester.
              Sjekk at pakkene er sammenlignbare. Besparelsen trekkes ikke fra
              budsjettet.
            </p>
          </section>
        )}

        {!possible && (
          <p>
            Ingen rimeligere, sammenlignbare tilbud registrert. Åpne «Tilbud og
            detaljer» på en utgift for å legge til tilbud.
          </p>
        )}
        {costs.map(
          (c, i) =>
            savings(c, guestCount) > 0 && (
              <p key={i}>
                {categories[category(c)]} · {c.name} ·{" "}
                {nok(savings(c, guestCount))} mulig besparelse
              </p>
            ),
        )}
      </details>
      <details
        className="panel space-y-4"
        onToggle={(e) => {
          if (!e.currentTarget.open) setSimulatedCount(null);
        }}
      >
        <summary className="cursor-pointer font-medium">
          Hva hvis? · Prøv et annet gjesteantall
        </summary>
        <p>
          Ved {guestCount} gjester blir det {nok(total)} totalt{" "}
          {guestCount > 0 &&
            "· " + nok(Math.round(total / guestCount)) + " per gjest"}
          . Lukk for å nullstille.
        </p>
        <label>
          Prøv med {guestCount} gjester
          <input
            type="range"
            className="accent-navy-900"
            min={0}
            max={Math.max(300, forecast + 50, yes + pending, guestCount)}
            value={guestCount}
            onChange={(e) => setSimulatedCount(Number(e.target.value))}
          />
        </label>
        <label>
          Antall i sammenligning
          <input
            type="number"
            min={0}
            max={5000}
            value={guestCount}
            onChange={(e) =>
              setSimulatedCount(
                Math.max(0, Math.min(5000, Math.floor(Number(e.target.value)))),
              )
            }
          />
        </label>
        <div className="flex flex-wrap gap-3">
          {[
            [yes, "Bekreftet"],
            [forecast, "Forventet"],
            [yes + pending, "Alle som kan komme"],
          ].map(([v, t]) => (
            <button
              key={t}
              className="minor"
              onClick={() =>
                setSimulatedCount(v === forecast ? null : Number(v))
              }
            >
              {t} · {v}
            </button>
          ))}
        </div>
        <p className="rounded-xl bg-gold-50 p-4 text-sm">
          {guestCount === forecast
            ? "Endre antallet for å se hva som skjer med kostnadene."
            : nok(Math.abs(total - totalsFor(costs, forecast).total)) +
              (total < totalsFor(costs, forecast).total ? " mindre" : " mer") +
              " enn ved " +
              forecast +
              " gjester."}{" "}
          Simuleringen endrer ikke gjestelisten eller avtaler.
        </p>

        <button className="secondary" onClick={() => setSimulatedCount(null)}>
          Nullstill
        </button>
      </details>
      <details className="panel space-y-4">
        <summary className="cursor-pointer font-medium">
          Detaljert analyse · tilbud og Excel
        </summary>
        <p>
          Bestilt · {nok(booked)}. Anslag · {nok(total - booked)}. {guestCount}{" "}
          gjester.
        </p>
        <h2 className="text-2xl">Fordeling</h2>
        {groups.map((g) => (
          <div key={g.id} className="space-y-1">
            <div className="flex flex-wrap justify-between gap-2 text-sm">
              <span>
                {g.title}{" "}
                {guestCount > 0 &&
                  "· " + nok(Math.round(g.sum / guestCount)) + " per gjest"}
              </span>
              <b>{nok(g.sum)}</b>
            </div>
            <div className="h-2 rounded-full bg-stone-100">
              <div
                className="h-full rounded-full bg-navy-700"
                style={{ width: (total ? (100 * g.sum) / total : 0) + "%" }}
              />
            </div>
            {g.complete && (
              <p
                className={
                  "text-xs " +
                  (g.sum > g.target ? "text-red-800" : "text-stone-600")
                }
              >
                Ramme {nok(g.target)} · {nok(Math.abs(g.sum - g.target))}{" "}
                {g.sum > g.target ? "over" : "igjen"}
              </p>
            )}
          </div>
        ))}
        <p className="text-sm">
          Fordelt på poster · {nok(allocated)} av {nok(w.budget)}
        </p>
        {w.budget > 0 && allocated > w.budget && (
          <p role="alert">Summen av rammene overstiger totalbudsjettet.</p>
        )}
        {costs.some((c) => quotes(c).length > 1) && (
          <details>
            <summary className="cursor-pointer font-medium">
              Sammenlign tilbud
            </summary>
            <Offers costs={costs} n={guestCount} />
          </details>
        )}
        <button
          className="minor"
          onClick={() =>
            download(w, guestCount).catch(() => setNotice(issue("BUD-002")))
          }
        >
          Eksporter til Excel
        </button>
      </details>
    </>
  );
}
