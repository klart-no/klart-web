import { useState } from "react";
import { supplierRows } from "@/lib/planning";
import {
  categories,
  stages,
  price,
  priced,
  expired,
  type Quote,
} from "@/lib/budget";
import { formatNok, formatDate } from "@/lib/format";
import type { Wedding } from "@/lib/wedding";
import { services, type Service } from "@/components/market/shared";
import Offers from "./Offers";

export default function SupplierList({
  w,
  n,
  busy,
  save,
  edit,
  add,
  market,
  requests,
  findPage,
  go,
}: {
  w: Wedding;
  n: number;
  busy: boolean;
  save: (w: Wedding) => Promise<boolean>;
  edit: (index: number, q?: Quote) => void;
  add: (kind: string) => void;
  requests: Record<string, number>;
  market?: (kind: Service) => void;
  findPage: () => void;
  go: () => void;
}) {
  const rows = supplierRows(w.costs, w.skipped_suppliers, n);
  const [active, open] = useState("");
  const [more, expand] = useState(false);
  const included = rows.filter((row) => !row.omitted);
  const skipped = w.skipped_suppliers || [];
  function skip(kind: string, omit: boolean) {
    void save({
      ...w,
      skipped_suppliers: omit
        ? [...new Set([...skipped, kind])]
        : skipped.filter((k) => k !== kind),
    });
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="mt-1 text-sm text-stone-600">
            {included.filter((r) => r.booked.length).length} av{" "}
            {included.length} kategorier bestilt ·{" "}
            {Object.keys(requests).length} aktive forespørsler
          </p>
        </div>
        <button className="primary" onClick={findPage}>
          Finn leverandør →
        </button>
      </div>
      <div className="divide-y divide-stone-100 overflow-hidden rounded-3xl border border-stone-200 bg-white">
        <div className="hidden grid-cols-[minmax(0,1fr)_9rem] gap-3 bg-stone-50 px-5 py-3 text-sm text-stone-600 md:grid">
          <div className="grid grid-cols-[1.25fr_1.4fr_1fr_1fr_16px] gap-3">
            <span>Kategori</span>
            <span>Leverandør</span>
            <span>Status</span>
            <span className="text-right">Avtalt pris</span>
          </div>
          <span className="text-right">Handling</span>
        </div>
        {included.map((row) => {
          const { kind, list, booked, total, status } = row,
            chosen = booked.length ? booked : list;
          const expanded = active === kind;
          const requestCount = requests[kind];
          const marketplace =
            market && Object.hasOwn(services, kind) && !booked.length;
          const label = booked.length
            ? "Se avtale"
            : requestCount !== undefined
              ? requestCount
                ? "Se tilbud"
                : "Se forespørsel"
              : marketplace
                ? "Be om tilbud"
                : list.length
                  ? "Se detaljer"
                  : "Legg til";
          return (
            <div key={kind}>
              <div className="grid items-center md:grid-cols-[minmax(0,1fr)_9rem]">
                <button
                  onClick={() => open(expanded ? "" : kind)}
                  aria-expanded={expanded}
                  className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-4 text-left hover:bg-gold-50 md:grid-cols-[1.25fr_1.4fr_1fr_1fr_16px] md:gap-3 md:px-5 md:py-4"
                >
                  <strong className="font-medium">
                    {categories[kind] || kind}
                  </strong>
                  <span className="row-start-2 truncate text-sm text-stone-600 md:row-auto">
                    {chosen.map((x) => x.q.name).join(", ") || "—"}
                  </span>
                  <span
                    className={
                      "w-fit rounded-full px-3 py-1 text-xs " +
                      (booked.length
                        ? "bg-emerald-50 text-emerald-800"
                        : list.length
                          ? "bg-gold-100 text-gold-800"
                          : "bg-stone-100")
                    }
                  >
                    {requestCount !== undefined && !booked.length
                      ? requestCount
                        ? requestCount + " tilbud"
                        : "Venter på tilbud"
                      : status}
                  </span>
                  <span className="text-right text-sm">
                    {total !== null
                      ? formatNok(total)
                      : booked.length
                        ? "Pris mangler"
                        : "—"}
                  </span>
                  <span className="hidden md:block" aria-hidden="true">
                    {expanded ? "−" : "+"}
                  </span>
                </button>
                <button
                  className="minor mr-5 mb-3 text-right md:mb-0"
                  disabled={busy}
                  aria-label={label + " · " + categories[kind]}
                  onClick={() => {
                    if (marketplace) market(kind as Service);
                    else if (list.length) open(expanded ? "" : kind);
                    else add(kind);
                  }}
                >
                  {expanded && !marketplace && list.length ? "Lukk" : label}
                </button>
              </div>
              {expanded && (
                <div className="space-y-4 bg-stone-50 p-5">
                  {list.map(({ q, index }) => (
                    <section
                      key={index + q.id}
                      className="space-y-2 rounded-2xl bg-white p-4 text-sm break-words"
                    >
                      <div className="flex flex-wrap justify-between gap-2">
                        <b>{q.name}</b>
                        <span>
                          {stages[q.status]} ·{" "}
                          {priced(q) ? formatNok(price(q, n)) : "Pris mangler"}
                        </span>
                      </div>
                      <p>
                        {w.costs[index].name} · {formatNok(q.fixed)} fast +{" "}
                        {formatNok(q.per)} per gjest
                      </p>
                      {(q.email || q.phone) && (
                        <p>
                          {q.email} {q.phone}
                        </p>
                      )}
                      {(q.arrival || q.departure) && (
                        <p>
                          Oppmøte {q.arrival || "—"} · Slutt{" "}
                          {q.departure || "—"}
                        </p>
                      )}
                      {q.notes && (
                        <p className="whitespace-pre-line">{q.notes}</p>
                      )}
                      {q.excluded && <p>Ikke inkludert · {q.excluded}</p>}
                      {q.validUntil && (
                        <p>
                          {expired(q) ? "Utløpt" : "Gyldig til"}{" "}
                          {formatDate(q.validUntil)}
                        </p>
                      )}
                      {q.source === "NordicOccasions · test" ? (
                        <p>Administreres under Mine tilbud</p>
                      ) : (
                        <button
                          className="minor"
                          onClick={() => edit(index, q)}
                        >
                          Rediger pris og avtale →
                        </button>
                      )}
                    </section>
                  ))}
                  <div className="flex flex-wrap items-center gap-4">
                    {Object.hasOwn(services, kind) && (
                      <>
                        <button className="secondary" onClick={findPage}>
                          Finn leverandør
                        </button>
                        {market &&
                          requestCount === undefined &&
                          !booked.length && (
                            <button
                              className="secondary"
                              onClick={() => market(kind as Service)}
                            >
                              Be om tilbud
                            </button>
                          )}
                      </>
                    )}
                    <button className="minor" onClick={() => add(kind)}>
                      + Legg til selv
                    </button>
                    {!list.length && (
                      <button
                        className="minor"
                        disabled={busy}
                        onClick={() => skip(kind, true)}
                      >
                        Ikke aktuelt
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {rows.some((r) => r.omitted) && (
        <details>
          <summary className="cursor-pointer">
            Ikke aktuelt ({rows.length - included.length})
          </summary>
          {rows
            .filter((r) => r.omitted)
            .map((r) => (
              <button
                key={r.kind}
                className="minor mr-4 mt-3"
                disabled={busy}
                onClick={() => skip(r.kind, false)}
              >
                Vis {categories[r.kind]} igjen
              </button>
            ))}
        </details>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button onClick={go} className="minor">
          Se i budsjettet →
        </button>
        {rows.some((r) => r.list.length > 1) && (
          <button
            className="secondary"
            aria-expanded={more}
            onClick={() => expand(!more)}
          >
            {more ? "Lukk sammenligning" : "Sammenlign tilbud"}
          </button>
        )}
      </div>
      {more && <Offers costs={w.costs} n={n} />}
    </>
  );
}
