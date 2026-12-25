import { formatDate, formatNok } from "@/lib/format";
export const services = { dj: "DJ", photographer: "Fotograf", venue: "Lokale" };
export type Service = keyof typeof services;
export type Brief = {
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
            {services[r.kind]} · #{r.id.slice(0, 8)}
          </p>
          <h3 className="mt-1 text-2xl">
            {r.area} · {formatDate(r.day)}
          </h3>
        </div>
        <span className="self-start rounded-full bg-gold-50 px-3 py-2 text-sm">
          {r.high
            ? formatNok(r.low || 0) + " – " + formatNok(r.high)
            : "Budsjett ikke delt"}
        </span>
      </div>
      <p className="text-sm text-stone-600">
        {r.guests} gjester · {r.hours} timer · {r.priority} · Tilbudsfrist{" "}
        {formatDate(r.expires)}
      </p>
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
      <p>Gyldig til {formatDate(bid.valid_until)}</p>
    </div>
  );
}
