import type { Details, Line } from "@/lib/market";
import { formatDate, formatNok } from "@/lib/format";
export const services = {
  dj: "DJ",
  photographer: "Fotograf",
  rental: "Utstyr",
  venue: "Lokale",
};
export type Service = keyof typeof services;
export type Brief = {
  details?: Details;
  id: string;
  kind: Service;
  area: string;
  day: string;
  guests: number;
  hours: number;
  needs: string;
  priority: string;
  low: number | null;
  high: number | null;
  expires: string;
};
export type Bid = {
  booking_terms?: { start: string; finish: string; terms: string } | null;
  decision?: "accepted" | "declined" | null;
  lines?: Line[];
  id: string;
  name: string;
  fixed: number;
  per: number;
  included: string;
  excluded: string;
  valid_until: string;
};
export function Summary({ r }: { r: Brief }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <p className="eyebrow text-gold-700">
            {services[r.kind]} ·{" "}
            {r.id === "forhåndsvisning"
              ? "Forhåndsvisning"
              : "#" + r.id.slice(0, 8)}
          </p>
          <h3 className="mt-1 text-2xl">
            {r.area} · {formatDate(r.day)}
          </h3>
        </div>
        <span className="self-start rounded-full bg-gold-50 px-3 py-2 text-sm">
          {r.high
            ? (r.low ? formatNok(r.low) + " – " : "Maks ") + formatNok(r.high)
            : "Budsjett ikke delt"}
        </span>
      </div>
      <p className="text-sm text-stone-600">
        {r.guests} gjester · {r.details?.time || r.hours + " timer"} ·{" "}
        {r.priority} · Tilbudsfrist {formatDate(r.expires)}
      </p>
      {r.details && (
        <div className="space-y-2 text-sm">
          <p>{r.details.facts.join(" · ")}</p>
          {(["must", "wish"] as const).map((level) => {
            const names = r
              .details!.requirements.filter((v) => v.level === level)
              .map((v) => v.name);
            return names.length ? (
              <div key={level}>
                <b>{level === "must" ? "Må ha" : "Ønskelig"}</b>
                <div className="mt-1 flex flex-wrap gap-1">
                  {names.map((n) => (
                    <span
                      className={
                        level === "must"
                          ? "rounded-xl bg-gold-50 px-3 py-1"
                          : "rounded-xl bg-stone-100 px-3 py-1"
                      }
                      key={n}
                    >
                      {n}
                    </span>
                  ))}
                </div>
              </div>
            ) : null;
          })}
        </div>
      )}
      <p className="whitespace-pre-wrap">{r.needs}</p>
    </div>
  );
}
export function Terms({ bid, guests }: { bid: Bid; guests: number }) {
  return (
    <div className="space-y-1 text-sm">
      <h4 className="text-lg font-semibold">{bid.name}</h4>
      <p>
        <strong className="text-lg">
          {formatNok(bid.fixed + bid.per * guests)}
        </strong>{" "}
        · {formatNok(bid.fixed)} fast + {formatNok(bid.per)} per gjest
      </p>
      <p>
        <b>Inkludert</b> · {bid.included}
      </p>
      <p>
        <b>Utenom</b> · {bid.excluded}
      </p>
      {!!bid.lines?.length && (
        <details>
          <summary className="cursor-pointer">
            Spesifiserte tjenester og tillegg
          </summary>
          {bid.lines.map((l) => (
            <p key={l.name}>
              {l.name} ·{" "}
              {l.state === "extra"
                ? "+" + formatNok(l.price)
                : l.state === "included"
                  ? "Inkludert"
                  : "Tilbys ikke"}
            </p>
          ))}
        </details>
      )}
      <p>Gyldig til {formatDate(bid.valid_until)}</p>
    </div>
  );
}
