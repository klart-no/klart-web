/** Compare available supplier prices with a selected cost. Demo comparisons use example profiles. */
import { issue } from "@/lib/diagnostics";
import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatNok as nok } from "@/lib/format";
import type { Cost, Wedding } from "@/lib/wedding";
type Offer = {
  id: string;
  name: string;
  price_min: number;
  price_max: number;
  rating: number;
  rating_count: number;
  owner_user_id: string;
  contact_email?: string;
};
const labels: Record<string, string> = {
  dj: "DJ",
  photographer: "Fotograf",
  venue: "Lokale",
};
export default function Savings({
  cost,
  w,
  guests,
  demo,
}: {
  cost: Cost;
  w: Wedding;
  guests: number;
  demo: boolean;
}) {
  const [offers, list] = useState<Offer[]>([]),
    [error, warn] = useState("");
  const [price, quote] = useState(""),
    [fee, extra] = useState(0);
  const kind =
    cost.kind ||
    (/\bdj\b/i.test(cost.name)
      ? "dj"
      : /fotograf/i.test(cost.name)
        ? "photographer"
        : /lokale/i.test(cost.name)
          ? "venue"
          : "");
  const total = cost.fixed + cost.per * guests;
  useEffect(() => {
    let live = true;
    list([]);
    warn("");
    async function load() {
      if (!labels[kind]) return;
      if (demo) {
        if (kind === "dj")
          list(
            [21000, 24000, 25000, 29000, 33000].map((v, i) => ({
              id: String(i),
              owner_user_id: String(i),
              name: "Eksempel-DJ " + (i + 1),
              price_min: v - 2000,
              price_max: v,
              rating: 4.8,
              rating_count: 12,
            })),
          );
        return;
      }
      if (!w.region) return;
      const db = createClient();
      const [prices, checks] = await Promise.all([
        db.rpc("search_listings", {
          p_kind: kind,
          p_region: w.region,
          p_date: w.event_date,
          p_guests: kind === "venue" ? guests : null,
        }),
        db.from("no_price_checks").select("listing_id,rating,rating_count"),
      ]);
      if (!live) return;
      if (prices.error || checks.error) {
        warn(issue("BUD-003"));
        return;
      }
      const distinct = new Map<string, Offer>();
      for (const item of prices.data) {
        const check = checks.data.find((c) => c.listing_id === item.id);
        if (
          !item.owner_user_id ||
          !check ||
          item.price_min <= 0 ||
          item.price_max < item.price_min
        )
          continue;
        if (!distinct.has(item.owner_user_id))
          distinct.set(item.owner_user_id, { ...item, ...check });
      }
      list([...distinct.values()]);
    }
    void load().catch(() => {
      if (live) warn(issue("BUD-003"));
    });
    return () => {
      live = false;
    };
  }, [kind, w.region, w.event_date, demo, guests]);
  if (!labels[kind] || !total) return null;
  const sorted = offers
    .map((o) => (o.price_min + o.price_max) / 2)
    .sort((a, b) => a - b);
  const median =
    sorted.length >= 5
      ? Math.round(
          (sorted[Math.floor((sorted.length - 1) / 2)] +
            sorted[Math.floor(sorted.length / 2)]) /
            2,
        )
      : 0;
  const matches = offers
    .filter(
      (o) =>
        o.rating >= 4.5 &&
        o.rating_count >= 5 &&
        o.price_max + fee < total &&
        o.name.toLowerCase() !== cost.supplier?.trim().toLowerCase(),
    )
    .sort((a, b) => a.price_max - b.price_max)
    .slice(0, 3);
  const diff = total - Number(price) - fee;
  return (
    <div className="mt-3 space-y-3 rounded-2xl bg-stone-50 p-4 text-sm">
      <h3 className="font-serif text-xl">
        Kan dere spare på {labels[kind].toLowerCase()}?
      </h3>
      {demo && (
        <p className="font-semibold text-amber-900">
          Demo · fiktive priser og omtaler
        </p>
      )}
      <p>
        {cost.booked ? "Avtalt pris" : "Deres anslag"} · {nok(total)}
        {cost.supplier && " · " + cost.supplier}
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label>
          Alternativt tilbud (kr)
          <input
            value={price}
            type="number"
            min={0}
            onChange={(e) => quote(e.target.value)}
          />
        </label>
        <label>
          Tillegg og byttegebyr (kr)
          <input
            type="number"
            min={0}
            defaultValue={0}
            onChange={(e) => extra(Math.max(0, Number(e.target.value)))}
          />
        </label>
      </div>
      {price && Number(price) >= 0 && (
        <p className="font-semibold">
          {diff >= 0 ? "Mulig besparelse" : "Merkostnad"} ·{" "}
          {nok(Math.abs(diff))}
        </p>
      )}
      {error ? (
        <p role="alert">{error}</p>
      ) : !demo && !w.region ? (
        <p>Velg region i Innstillinger for å sammenligne.</p>
      ) : median ? (
        <p>
          {w.region} · Median av midtpunktene i {offers.length} kontrollerte
          prisintervaller er {nok(median)}.{" "}
          {total > median
            ? "Deres pris ligger " + nok(total - median) + " over dette."
            : ""}{" "}
          Dette er listepriser, ikke inngåtte avtaler.
        </p>
      ) : (
        <p>
          Vi trenger minst fem kontrollerte leverandører i regionen for å vise
          et prisnivå.
        </p>
      )}
      {matches.map((o) => (
        <div key={o.id} className="rounded-xl bg-white p-3">
          <b>
            {o.name} · ★ {Number(o.rating).toFixed(1)} ({o.rating_count})
          </b>
          <p>
            {nok(o.price_min)} – {nok(o.price_max)} · mulig besparelse{" "}
            {nok(total - o.price_max - fee)} ved øvre pris
          </p>
          <button
            className="minor mt-2"
            onClick={() => quote(String(o.price_max))}
          >
            Sammenlign øvre pris
          </button>
          {!demo &&
            o.contact_email &&
            /^[^@\s,;]+@[^@\s,;]+$/.test(o.contact_email) && (
              <a
                className="minor"
                href={
                  "mailto:" +
                  encodeURIComponent(o.contact_email) +
                  "?subject=" +
                  encodeURIComponent("Bryllup " + w.event_date)
                }
              >
                Be om tilbud
              </a>
            )}
        </div>
      ))}
      <p>
        Kontroller ledighet, timer, reise, utstyr og vilkår før dere bytter.{" "}
        {cost.booked &&
          "Be om en justert pakke før dere vurderer avbestilling."}
      </p>
      <details>
        <summary className="cursor-pointer font-medium">
          Forslag til melding om pris
        </summary>
        <p className="mt-2">
          Hei! Vi går gjennom bryllupsbudsjettet og ønsker å beholde dere som
          leverandør.{" "}
          {price && Number(price) > 0 && diff > 0
            ? "Er det mulig å komme nærmere " + nok(Number(price)) + "?"
            : "Har dere mulighet til å justere prisen på " +
              nok(total) +
              "?"}{" "}
          Kan dere spesifisere hva som er inkludert og hvilke tilvalg vi kan ta
          ut?
        </p>
      </details>
    </div>
  );
}
