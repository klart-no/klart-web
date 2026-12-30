/** Expand individual costs and offers. Booking a quote replaces its estimate exactly once. */
import { services, type Service } from "@/components/market/shared";
import {
  amount,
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
type Props = Pick<
  BudgetProps,
  "w" | "demo" | "busy" | "market" | "offers" | "go"
> &
  Pick<
    BudgetModel,
    | "costs"
    | "guestCount"
    | "openEditor"
    | "forecast"
    | "saveCosts"
    | "allocated"
  >;
export default function BudgetCategories({
  w,
  demo,
  busy,
  market,
  offers,
  go,
  costs,

  guestCount,
  openEditor,
  forecast,
  saveCosts,

  allocated,
}: Props) {
  return (
    <section className="panel">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <h2 className="text-2xl">Utgifter</h2>
        <button
          className="primary"
          disabled={busy}
          onClick={() => openEditor({ mode: "cost", index: -1 })}
        >
          + Ny utgift
        </button>
      </div>
      {!costs.length && (
        <p className="text-sm text-stone-600">
          Legg til den første utgiften, for eksempel lokale eller middag.
        </p>
      )}
      {costs.map((c, i) => {
        const booking = quotes(c).find((q) => q.status === "booked");
        const linked = booking?.source === "NordicOccasions · test";
        const active = effective(c),
          base = amount(c, guestCount);
        const action = linked
          ? "Se bestilling"
          : booking
            ? "Endre avtale"
            : "Endre";
        return (
          <article
            key={i + ":" + c.name}
            className="border-t border-stone-200 py-3"
          >
            <button
              className="flex w-full items-center justify-between gap-3 text-left py-1"
              disabled={busy}
              onClick={() => {
                if (linked) return (offers ?? go)();
                if (booking)
                  return openEditor({ mode: "quote", index: i, q: booking });
                openEditor({ mode: "cost", index: i });
              }}
            >
              <span className="min-w-0 wrap-anywhere">
                <strong>{c.name}</strong>
                {booking && (
                  <span className="block text-sm text-stone-600">
                    {active.booked ? "Bestilt" : "Pris mangler"} ·{" "}
                    {booking.name}
                  </span>
                )}
                {active.per > 0 && (
                  <span className="block text-sm text-stone-600">
                    {active.fixed > 0 && nok(active.fixed) + " + "}
                    {nok(active.per)} × {guestCount}{" "}
                    {guestCount === 1 ? "gjest" : "gjester"}
                  </span>
                )}
              </span>
              <span className="text-right tabular-nums wrap-anywhere">
                <b>{nok(base)}</b>
                <span className="minor block">{action}</span>
              </span>
            </button>
            {c.target !== undefined && base > c.target && (
              <p className="text-sm text-red-800">
                {nok(base - c.target)} over grensen for denne utgiften
              </p>
            )}
            <details className="space-y-3 text-sm">
              <summary className="cursor-pointer text-stone-600 py-1">
                Tilbud
                {quotes(c).length > 0 ? " (" + quotes(c).length + ")" : ""} og
                detaljer
              </summary>
              {c.target !== undefined && <p>Grense · {nok(c.target)}</p>}
              {savings(c, guestCount) > 0 && (
                <p className="text-sm font-medium text-emerald-800">
                  Mulig å spare {nok(savings(c, guestCount))} på denne posten
                </p>
              )}
              <div className="flex flex-wrap gap-4">
                {booking && !linked && (
                  <button
                    className="minor"
                    onClick={() => openEditor({ mode: "cost", index: i })}
                  >
                    Endre anslag
                  </button>
                )}
                {market && Object.hasOwn(services, category(c)) && (
                  <button
                    className="minor"
                    onClick={() => market(category(c) as Service)}
                  >
                    Be om tilbud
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
                <div>
                  <p className="font-medium">
                    Avtaler og tilbud ({quotes(c).length}) ·{" "}
                    {active.supplier || "Se detaljer"}
                  </p>
                  {quotes(c)
                    .slice()
                    .sort((a, b) => price(a, guestCount) - price(b, guestCount))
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
                          <p className="text-sm text-stone-600">{q.notes}</p>
                          {q.validUntil &&
                            !q.verified &&
                            !expired(q) &&
                            q.status === "quoted" && (
                              <p className="text-sm text-gold-700">
                                Velg «Rediger leverandør» og bekreft vilkår og
                                tillegg under «Sammenlign tilbud» før dere
                                vurderer besparelsen.
                              </p>
                            )}
                          <div className="mt-2 flex flex-wrap gap-4">
                            <button
                              className="minor"
                              disabled={q.source === "NordicOccasions · test"}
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
                                      "Tilbud til bryllup " + w.event_date,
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
                            (!["food", "venue", "drinks", "catering"].includes(
                              category(c),
                            ) ||
                              q.verified) &&
                            (!q.capacity || guestCount <= q.capacity) &&
                            price(q, guestCount) > 0 && (
                              <>
                                <p>
                                  {nok(Math.abs(base - price(q, guestCount)))}{" "}
                                  {price(q, guestCount) > base
                                    ? "dyrere"
                                    : "lavere"}{" "}
                                  enn {active.booked ? "avtalen" : "anslaget"}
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
                </div>
              )}
              {w.event_date &&
                ["venue", "dj", "photographer", "rental"].includes(
                  category(c),
                ) &&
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
            </details>
          </article>
        );
      })}
      {w.budget > 0 && allocated > w.budget && (
        <p role="alert">Summen av utgiftsgrensene overstiger budsjettet.</p>
      )}
    </section>
  );
}
