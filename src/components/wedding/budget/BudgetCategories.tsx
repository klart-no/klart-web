/** Expand individual costs and offers. Booking a quote replaces its estimate exactly once. */
import { services, type Service } from "@/components/market/shared";
import {
  amount,
  categories,
  category,
  effective,
  expired,
  price,
  priced,
  quotes,
  savings,
  stages,
  updateQuote,
} from "@/lib/budget";
import { formatDate, formatNok as nok } from "@/lib/format";
import Savings from "../Savings";

import type { BudgetModel, BudgetProps } from "./useBudget";
type Props = Pick<BudgetProps, "w" | "demo" | "busy" | "market"> &
  Pick<
    BudgetModel,
    | "costs"
    | "groups"
    | "guestCount"
    | "openEditor"
    | "forecast"
    | "saveCosts"
    | "total"
    | "allocated"
  >;
export default function BudgetCategories({
  w,
  demo,
  busy,
  market,
  costs,
  groups,
  guestCount,
  openEditor,
  forecast,
  saveCosts,
  total,
  allocated,
}: Props) {
  return (
    <>
      <div className="rounded-2xl bg-white p-3 sm:p-5 space-y-2">
        <p className="text-sm text-stone-600">
          Bestillinger fra Mine tilbud oppdaterer budsjettet automatisk. Avvik
          viser beregnet kostnad minus budsjett. En strek betyr at en ramme
          mangler.
        </p>
        <div className="grid grid-cols-[1.3fr_1fr_1fr_1fr] gap-1 py-2 text-xs sm:text-sm text-right font-semibold">
          <span className="text-left">Kategori</span>
          <span>Budsjett</span>
          <span>Beregnet</span>
          <span>Avvik</span>
        </div>
        {!costs.length && <p>Begynn med en kostnad eller leverandør.</p>}
        {groups.map((g) => {
          const cost = g.rows[0];
          if (
            g.rows.length === 1 &&
            (g.id === "dj" || g.id === "photographer")
          ) {
            const index = costs.indexOf(cost);
            const linked = quotes(cost).find(
              (q) =>
                q.status === "booked" && q.source === "NordicOccasions · test",
            );
            const booked = effective(cost).booked;
            return (
              <section key={g.id} className="border-t border-stone-200 py-4">
                <div className="grid grid-cols-[1.3fr_1fr_1fr_1fr] gap-1 text-right text-xs sm:text-base wrap-anywhere">
                  <strong className="text-left">{g.title}</strong>
                  <span>{g.complete ? nok(g.target) : "—"}</span>
                  <strong>{nok(g.sum)}</strong>
                  <span>{g.complete ? nok(g.sum - g.target) : "—"}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                  {linked ? (
                    <span className="text-emerald-800">
                      Bestilt · {linked.name}
                    </span>
                  ) : (
                    <>
                      {!booked && market && (
                        <button
                          className="minor"
                          onClick={() => market(g.id as Service)}
                        >
                          Be om tilbud
                        </button>
                      )}
                      <button
                        className="minor"
                        onClick={() => openEditor({ mode: "cost", index })}
                      >
                        Endre budsjett
                      </button>
                      <button
                        className="minor"
                        onClick={() => openEditor({ mode: "quote", index })}
                      >
                        Legg til selv
                      </button>
                    </>
                  )}
                  {quotes(cost)
                    .filter((q) => q !== linked)
                    .map((q) => (
                      <button
                        className="minor"
                        key={q.id}
                        onClick={() => openEditor({ mode: "quote", index, q })}
                      >
                        {q.name} · {stages[q.status]}
                      </button>
                    ))}
                </div>
              </section>
            );
          }
          return (
            <details className="border-t border-stone-200" key={g.id}>
              <summary className="cursor-pointer grid grid-cols-[1.3fr_1fr_1fr_1fr] gap-1 py-4 text-xs sm:text-base text-right wrap-anywhere hover:bg-gold-50">
                <strong className="text-left">
                  ▸ {g.title} ({g.rows.length})
                </strong>
                <span>{g.complete ? nok(g.target) : "—"}</span>
                <strong>{nok(g.sum)}</strong>
                <span
                  className={
                    g.complete && g.sum > g.target ? "text-red-800" : ""
                  }
                >
                  {g.complete
                    ? (g.sum > g.target ? "+" : "") + nok(g.sum - g.target)
                    : "—"}
                </span>
              </summary>
              {costs.map((c, i) => {
                if (category(c) !== g.id) return null;
                const linked = quotes(c).some(
                  (q) =>
                    q.status === "booked" &&
                    q.source === "NordicOccasions · test",
                );
                const active = effective(c),
                  base = amount(c, guestCount);
                return (
                  <section className="panel space-y-4" key={i + ":" + c.name}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="eyebrow text-gold-700">
                          {categories[category(c)]}{" "}
                          {c.subcategory && "· " + c.subcategory} ·{" "}
                          {active.booked
                            ? "Bestilt"
                            : quotes(c).some((q) => q.status === "quoted")
                              ? "Anslag · tilbud mottatt"
                              : "Anslag"}
                        </p>
                        <h3 className="mt-1 text-2xl">{c.name}</h3>
                        <p className="text-sm text-stone-600">
                          {nok(active.fixed)} fast + {nok(active.per)} per gjest
                        </p>
                      </div>
                      <div>
                        <b className="text-xl">{nok(base)}</b>
                        {c.target !== undefined && (
                          <p className="text-sm">Ramme · {nok(c.target)}</p>
                        )}
                      </div>
                    </div>
                    {savings(c, guestCount) > 0 && (
                      <p className="text-sm font-medium text-emerald-800">
                        Mulig å spare {nok(savings(c, guestCount))} på denne
                        posten
                      </p>
                    )}
                    <div className="flex flex-wrap gap-4">
                      <button
                        className="minor"
                        disabled={linked}
                        onClick={() => openEditor({ mode: "cost", index: i })}
                      >
                        Rediger post
                      </button>
                      {market && Object.hasOwn(services, category(c)) && (
                        <button
                          className="minor"
                          onClick={() => market(category(c) as Service)}
                        >
                          Be om alternative tilbud →
                        </button>
                      )}
                      <button
                        className="minor"
                        onClick={() => openEditor({ mode: "quote", index: i })}
                      >
                        + Legg til tilbud
                      </button>
                    </div>
                    {!!quotes(c).length && (
                      <details>
                        <summary className="cursor-pointer font-medium">
                          Avtaler og tilbud ({quotes(c).length}) ·{" "}
                          {active.supplier || "Se detaljer"}
                        </summary>
                        {quotes(c)
                          .slice()
                          .sort(
                            (a, b) =>
                              price(a, guestCount) - price(b, guestCount),
                          )
                          .map((q) => (
                            <div
                              key={q.id}
                              className="grid gap-3 border-t border-stone-200 pt-4 sm:grid-cols-[1fr_auto]"
                            >
                              <div>
                                <span className="rounded-full bg-gold-100 px-3 py-1 text-xs">
                                  {q.status === "booked" && !priced(q)
                                    ? "Pris mangler · bruker anslag"
                                    : stages[q.status]}
                                </span>
                                <h4 className="mt-2 font-semibold">{q.name}</h4>
                                <p className="text-sm">
                                  {q.email} {q.phone}
                                </p>
                                <p className="text-sm text-stone-600">
                                  {q.notes}
                                </p>
                                {q.validUntil &&
                                  !q.verified &&
                                  !expired(q) &&
                                  q.status === "quoted" && (
                                    <p className="text-sm text-gold-700">
                                      Velg «Rediger leverandør» og bekreft
                                      vilkår og tillegg under «Sammenlign
                                      tilbud» før dere vurderer besparelsen.
                                    </p>
                                  )}
                                <div className="mt-2 flex flex-wrap gap-4">
                                  <button
                                    className="minor"
                                    disabled={
                                      q.source === "NordicOccasions · test"
                                    }
                                    onClick={() =>
                                      openEditor({ mode: "quote", index: i, q })
                                    }
                                  >
                                    Rediger leverandør
                                  </button>
                                  {!demo &&
                                    w.event_date &&
                                    q.email &&
                                    /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(
                                      q.email,
                                    ) && (
                                      <a
                                        className="minor"
                                        href={
                                          "mailto:" +
                                          encodeURIComponent(q.email) +
                                          "?subject=" +
                                          encodeURIComponent(
                                            "Tilbud til bryllup " +
                                              w.event_date,
                                          ) +
                                          "&body=" +
                                          encodeURIComponent(
                                            "Hei! Kan dere sende oss et spesifisert tilbud på " +
                                              c.name +
                                              " for " +
                                              forecast +
                                              " gjester den " +
                                              formatDate(w.event_date) +
                                              "? Ta gjerne med reise, tillegg og avbestillingsvilkår.",
                                          )
                                        }
                                      >
                                        Be om tilbud i e-postappen →
                                      </a>
                                    )}
                                </div>
                              </div>
                              <div className="text-sm sm:text-right">
                                <b>
                                  {priced(q)
                                    ? nok(price(q, guestCount))
                                    : "Pris mangler"}
                                </b>
                                <p>Inkl. {nok(q.extra)} i tillegg</p>
                                {expired(q) && q.status === "quoted" && (
                                  <p>Tilbudet er utløpt</p>
                                )}
                                {!linked &&
                                  q.status === "quoted" &&
                                  !expired(q) &&
                                  (!q.validUntil || q.verified) &&
                                  (![
                                    "food",
                                    "venue",
                                    "drinks",
                                    "catering",
                                  ].includes(category(c)) ||
                                    q.verified) &&
                                  (!q.capacity || guestCount <= q.capacity) &&
                                  price(q, guestCount) > 0 && (
                                    <>
                                      <p>
                                        {nok(
                                          Math.abs(base - price(q, guestCount)),
                                        )}{" "}
                                        {price(q, guestCount) > base
                                          ? "dyrere"
                                          : "lavere"}{" "}
                                        enn{" "}
                                        {active.booked ? "avtalen" : "anslaget"}
                                      </p>
                                      <button
                                        className="minor mt-2"
                                        disabled={busy}
                                        onClick={() => {
                                          if (
                                            confirm(
                                              "Registrere " +
                                                q.name +
                                                " som bestilt og bruke prisen i budsjettet? Dette erstatter eventuelt tidligere valg. Ingen leverandør kontaktes.",
                                            )
                                          )
                                            void saveCosts(
                                              costs.map((v, j) =>
                                                j === i
                                                  ? updateQuote(v, {
                                                      ...q,
                                                      status: "booked",
                                                    })
                                                  : v,
                                              ),
                                            );
                                        }}
                                      >
                                        Marker som bestilt
                                      </button>
                                    </>
                                  )}
                              </div>
                            </div>
                          ))}
                      </details>
                    )}
                    {w.event_date &&
                      ["venue", "dj", "photographer"].includes(category(c)) &&
                      base > 0 && (
                        <details>
                          <summary className="cursor-pointer font-medium text-gold-800">
                            Sammenlign markedspriser og forhandle
                          </summary>
                          <Savings
                            key={active.supplier + ":" + base}
                            cost={{ ...active, kind: category(c) }}
                            w={w}
                            guests={guestCount}
                            demo={demo}
                          />
                        </details>
                      )}
                  </section>
                );
              })}
            </details>
          );
        })}
        <div className="grid grid-cols-[1.3fr_1fr_1fr_1fr] gap-1 text-xs sm:text-base text-right wrap-anywhere border-t pt-3 font-semibold">
          <span className="text-left">Totalt</span>
          <span>{w.budget ? nok(w.budget) : "—"}</span>
          <span>{nok(total)}</span>
          <span>
            {w.budget
              ? (total > w.budget ? "+" : "") + nok(total - w.budget)
              : "—"}
          </span>
        </div>
        <p className="text-xs">
          Totalt sammenlignes med totalbudsjettet. Fordelt på poster ·{" "}
          {nok(allocated)}.
        </p>
        {w.budget > 0 && allocated > w.budget && (
          <p role="alert">Summen av rammene overstiger totalbudsjettet.</p>
        )}
      </div>
    </>
  );
}
