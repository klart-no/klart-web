/** Manage opt-in requests. Only suppliers who explicitly opt in can be booked directly. */
import AcceptOffer from "./AcceptOffer";
import Enquiry from "../bookings/Enquiry";
import { issue } from "@/lib/diagnostics";
import RequestWizard from "./RequestWizard";
import { Comparison } from "./Breakdown";
import { evaluateOffer, type Details, type Line } from "@/lib/market";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { category, quotes, updateQuote, type Quote } from "@/lib/budget";
import { today, type Wedding } from "@/lib/wedding";
import {
  services,
  Summary,
  Terms,
  type Service,
  type Brief,
  type Bid,
} from "./shared";

type RequestRow = Brief & {
  active: boolean;
  closed?: boolean;
  paused?: boolean;
  bids: (Bid & { email: string })[];
};
type Props = {
  w: Wedding;
  demo: boolean;
  busy: boolean;
  save: (w: Wedding) => Promise<boolean>;
  forecast: number;
  initial?: Service;
  report: (value: number) => void;
  budget: () => void;
};
const demoKey = "no-market-demo";
function examples(r: Brief): RequestRow {
  return {
    ...r,
    active: true,
    bids: ["Eksempel A", "Eksempel B"].map((name, i) => ({
      name,
      id: crypto.randomUUID(),
      lines: [
        ...(r.details?.requirements || []).map((v, j): Line => ({
          name: v.name,
          state: i || j === 0 ? "included" : "extra",
          price: i || j === 0 ? 0 : 1200,
        })),
        { name: "Ekstra time", state: "extra" as const, price: 1500 },
      ],
      fixed: i ? 24500 : 21000,
      per: 0,
      email: "",
      valid_until: r.expires,
      included: i
        ? "Utvidet pakke med to ekstra timer"
        : "Standardpakke med utstyr",
      excluded: "Reise",
    })),
  };
}
export default function Couple({
  w,
  busy,
  demo,
  forecast,
  initial,
  report,
  save,
  budget,
}: Props) {
  const [request, showRequest] = useState(false);
  const [rows, set] = useState<RequestRow[]>([]),
    [working, wait] = useState(true),
    [notice, tell] = useState(""),
    [selected, pick] = useState<Record<string, string[]>>({});
  const manage = useCallback(
    async (
      action: string,
      payload: Record<string, string> = {},
      details?: Details,
    ) => {
      wait(true);
      tell("");
      try {
        if (demo) {
          let data: RequestRow[] = JSON.parse(
            localStorage.getItem(demoKey) || "[]",
          );
          if (action === "publish") {
            const r: Brief = {
              id: crypto.randomUUID(),
              details,
              area: payload.area,
              kind: payload.kind as Service,
              day: payload.day,
              expires: payload.expires,
              guests: +payload.guests,
              hours: +payload.hours,
              needs: payload.needs,
              priority: payload.priority,
              low: payload.low ? +payload.low : null,
              high: payload.high ? +payload.high : null,
            };
            data = [examples(r), ...data];
          }
          if (action === "pause" || action === "resume")
            data = data.map((r) =>
              r.id === payload.id ? { ...r, paused: action === "pause" } : r,
            );
          if (action === "close")
            data = data.map((r) =>
              r.id === payload.id ? { ...r, active: false, closed: true } : r,
            );
          if (action === "delete")
            data = data.filter((r) => r.id !== payload.id);
          localStorage.setItem(demoKey, JSON.stringify(data));
          set(data);
          if (
            action === "list" &&
            initial &&
            !data.some((row: RequestRow) => row.kind === initial && row.active)
          )
            showRequest(true);
        } else {
          const { data, error } = await createClient().rpc("no_market_manage", {
            action: action === "refresh" ? "list" : action,
            payload: { ...payload, details },
          });
          if (error) {
            tell(
              issue(
                action === "list" ? "OFFER-001" : "OFFER-002",
                "database",
                action === "list"
                  ? undefined
                  : error.code === "23505"
                    ? "Dere har allerede en åpen forespørsel i denne kategorien."
                    : "Kunne ikke oppdatere. Sjekk datoer og fjern kontaktinfo fra teksten.",
              ),
            );
            return false;
          }
          set(data);
          if (
            action === "list" &&
            initial &&
            !data.some((row: RequestRow) => row.kind === initial && row.active)
          )
            showRequest(true);
        }
        if (action !== "list" && action !== "refresh")
          tell(
            action === "publish"
              ? demo
                ? "To eksempeltilbud lagt til. Ingenting er delt."
                : "Forespørselen er publisert."
              : "Forespørselen er oppdatert.",
          );
        return true;
      } catch {
        tell(
          issue(action === "list" ? "OFFER-001" : "OFFER-002", "unavailable"),
        );
        return false;
      } finally {
        wait(false);
      }
    },
    [demo, initial],
  );
  useEffect(() => {
    void manage("list");
  }, [manage]);
  // Budget imports survive reloads. Uncommitted comparison choices are temporary.
  const savedSelections: Record<string, string[]> = Object.fromEntries(
    w.costs.flatMap((c) =>
      quotes(c).map((q) => [q.id, q.supplements?.map((x) => x.name) ?? []]),
    ),
  );
  const choices = { ...savedSelections, ...selected };
  const locked = busy || working;
  useEffect(() => {
    report(rows.reduce((n, r) => n + (r.active ? r.bids.length : 0), 0));
  }, [rows, report]);

  async function add(
    r: RequestRow,
    b: RequestRow["bids"][number],
    index: number,
  ) {
    const choice = evaluateOffer(
      r.details?.requirements || [],
      b.lines || [],
      choices[b.id] || [],
    );
    const previous = w.costs.findIndex((c) =>
      quotes(c).some((q) => q.id === b.id),
    );
    if (previous >= 0) {
      const old = quotes(w.costs[previous]).find((q) => q.id === b.id)!;
      if (
        old.status === "booked" ||
        !confirm(
          "Erstatte den importerte kopien, inkludert egne endringer, med dette utvalget?",
        )
      )
        return;
      index = previous;
    }
    const quote: Quote = {
      supplements: choice.extras.map((l) => ({
        name: l.name,
        fixed: l.price,
        per: 0,
      })),
      id: b.id,
      name: b.name,
      phone: "",
      email: b.email,
      status: "quoted",
      extra: 0,
      fixed: b.fixed,
      per: b.per,
      notes:
        b.included +
        " · Gyldig til " +
        b.valid_until +
        (choice.complete ? "" : " · Mangler krav – kontroller leveransen"),
      excluded: b.excluded,
      source: "NordicOccasions",
      validUntil: b.valid_until,
    };
    const costs = [...w.costs];
    const post = costs[index] || {
      kind: r.kind,
      name: services[r.kind],
      fixed: 0,
      per: 0,
    };
    costs[index < 0 ? costs.length : index] = updateQuote(post, quote);
    if (await save({ ...w, costs }))
      tell(
        "Tilbud lagt til. Avtal direkte med leverandøren før dere markerer det som bestilt.",
      );
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">
          Motta opptil fem private tilbud per forespørsel.
        </p>
        <button
          className="primary"
          disabled={locked}
          aria-expanded={request}
          onClick={() => {
            tell("");
            showRequest(!request);
          }}
        >
          {request ? "Tilbake til tilbud" : "+ Be om tilbud"}
        </button>
      </div>
      {request && (
        <RequestWizard
          key={w.event_date}
          initial={initial || "dj"}
          demo={demo}
          w={w}
          forecast={forecast}
          locked={locked}
          active={rows.filter((r) => r.active).map((r) => r.kind)}
          publish={async (values, details) => {
            const ok = await manage("publish", values, details);
            if (ok) showRequest(false);
            return ok;
          }}
        />
      )}
      {!request && (
        <>
          <button className="minor" onClick={budget}>
            Til budsjett →
          </button>
          <div className="flex justify-between gap-2">
            <h3 className="text-2xl">Deres forespørsler</h3>
            <button
              className="minor"
              disabled={locked}
              onClick={() => manage("refresh")}
            >
              Oppdater tilbud
            </button>
          </div>
          <p role="status">
            {working
              ? "Henter …"
              : notice || (!rows.length ? "Ingen forespørsler ennå." : "")}
          </p>
        </>
      )}
      {request && notice && <p role="alert">{notice}</p>}
      {!request &&
        [...rows]
          .sort(
            (a, b) => Number(b.kind === initial) - Number(a.kind === initial),
          )
          .map((r) =>
            r.bids.some((b) => b.decision === "accepted") ? (
              <article key={r.id} className="panel space-y-2">
                <h3 className="text-xl">
                  {services[r.kind]} ·{" "}
                  {r.bids.find((b) => b.decision === "accepted")?.name}
                </h3>
                <p>
                  Tilbud akseptert. Se oppdatert status og avtale i
                  bookingoversikten.
                </p>
                <button className="minor" onClick={budget}>
                  Se budsjettet →
                </button>
              </article>
            ) : (
              <article className="panel space-y-4" key={r.id}>
                <h3 className="text-xl">
                  {services[r.kind]} · {r.area}
                </h3>
                <details>
                  <summary className="minor cursor-pointer">
                    Se forespørselen
                  </summary>
                  <Summary r={r} />
                </details>
                <div className="flex flex-wrap gap-4 text-sm">
                  <b>
                    {r.closed
                      ? "Avsluttet"
                      : r.day !== w.event_date
                        ? "Dato endret"
                        : !r.active
                          ? "Tilbudsfrist utløpt"
                          : r.paused || r.bids.length === 5
                            ? "Stengt for nye tilbud"
                            : "Åpen"}{" "}
                    · {r.bids.length} av 5 tilbud
                  </b>
                  {r.active && r.bids.length < 5 && (
                    <button
                      className="minor"
                      disabled={locked}
                      onClick={() =>
                        manage(r.paused ? "resume" : "pause", { id: r.id })
                      }
                    >
                      {r.paused ? "Åpne for nye tilbud" : "Stopp nye tilbud"}
                    </button>
                  )}
                  {r.paused && !r.closed && r.day === w.event_date && (
                    <span>Dere kan fortsatt velge et gyldig tilbud.</span>
                  )}
                  <details>
                    <summary className="cursor-pointer">Flere valg</summary>
                    <div className="flex flex-wrap gap-4 py-2">
                      {!r.closed && (
                        <button
                          className="minor"
                          disabled={locked}
                          onClick={() => {
                            if (
                              confirm(
                                "Avslutte forespørselen permanent? Dere kan ikke lenger akseptere tilbudene.",
                              )
                            )
                              void manage("close", { id: r.id });
                          }}
                        >
                          Avslutt forespørsel
                        </button>
                      )}
                      <button
                        className="minor"
                        disabled={locked}
                        onClick={() => {
                          if (
                            confirm(
                              "Slette forespørselen og tilhørende tilbud? Kopier i budsjettet beholdes.",
                            )
                          )
                            void manage("delete", { id: r.id });
                        }}
                      >
                        Slett
                      </button>
                    </div>
                  </details>
                </div>
                <Comparison
                  r={r}
                  selected={choices}
                  toggle={(id, name) =>
                    pick((old) => {
                      const values = old[id] ?? savedSelections[id] ?? [];
                      return {
                        ...old,
                        [id]: values.includes(name)
                          ? values.filter((n) => n !== name)
                          : [...values, name],
                      };
                    })
                  }
                />
                <div className="grid gap-3 lg:grid-cols-2">
                  {r.bids.map((b) => {
                    const imported = w.costs.some((c) =>
                      quotes(c).some((q) => q.id === b.id),
                    );
                    const posts = w.costs
                      .map((c, i) => ({ c, i }))
                      .filter(({ c }) => category(c) === r.kind);
                    return (
                      <div
                        key={b.id}
                        id={"bid-" + b.id}
                        tabIndex={-1}
                        className="rounded-2xl bg-stone-50 p-4 space-y-3"
                      >
                        <Terms bid={b} guests={r.guests} />
                        {b.booking_terms ? (
                          !r.closed && r.day === w.event_date ? (
                            <AcceptOffer
                              bid={b}
                              request={r}
                              selected={choices[b.id] || []}
                              disabled={locked}
                              revision={w.revision}
                              wait={wait}
                            />
                          ) : (
                            <p>
                              Forespørselen er lukket eller datoen er endret.
                            </p>
                          )
                        ) : (
                          <>
                            {!demo &&
                              !r.closed &&
                              r.kind !== "venue" &&
                              b.valid_until >= today() &&
                              r.day === w.event_date && (
                                <Enquiry
                                  bid={b.id}
                                  date={r.day}
                                  suggestion={[
                                    r.area,
                                    r.guests + " gjester",
                                    r.hours + " timer",
                                    r.needs,
                                    "Ønsker endelig totalpris for " +
                                      b.included,
                                    ...(choices[b.id] || []),
                                  ]
                                    .join(" · ")
                                    .slice(0, 1500)}
                                />
                              )}
                            {b.email && (
                              <a
                                className="minor block"
                                href={
                                  "mailto:" +
                                  encodeURIComponent(b.email).replace(
                                    "%40",
                                    "@",
                                  )
                                }
                              >
                                Kontakt {b.name} via e-post →
                              </a>
                            )}
                            {r.kind !== "venue" && !demo ? (
                              <p className="text-sm">
                                Dette tilbudet krever ny bekreftelse fra
                                leverandøren.
                              </p>
                            ) : (
                              <>
                                {imported &&
                                  b.valid_until >= today() &&
                                  r.day === w.event_date &&
                                  !w.costs.some((c) =>
                                    quotes(c).some(
                                      (q) =>
                                        q.id === b.id && q.status === "booked",
                                    ),
                                  ) && (
                                    <button
                                      className="minor block"
                                      disabled={locked}
                                      onClick={() => add(r, b, -1)}
                                    >
                                      Importer på nytt med valgte tillegg
                                    </button>
                                  )}
                                {imported ? (
                                  <button className="minor" onClick={budget}>
                                    Lagt til · Se i budsjett →
                                  </button>
                                ) : b.valid_until < today() ||
                                  r.day !== w.event_date ? (
                                  <p>Utløpt eller endret dato</p>
                                ) : (
                                  <form
                                    className="space-y-2"
                                    onSubmit={async (e) => {
                                      e.preventDefault();
                                      const f = e.currentTarget;
                                      await add(
                                        r,
                                        b,
                                        Number(new FormData(f).get("post")),
                                      );
                                    }}
                                  >
                                    <label>
                                      Budsjettpost
                                      <select name="post">
                                        {posts.map(({ c, i }) => (
                                          <option key={i} value={i}>
                                            {c.name}
                                          </option>
                                        ))}
                                        <option value="-1">Ny post</option>
                                      </select>
                                    </label>
                                    <button
                                      disabled={locked}
                                      className="secondary"
                                    >
                                      Legg til som tilbud
                                    </button>
                                  </form>
                                )}
                              </>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </article>
            ),
          )}
    </div>
  );
}
