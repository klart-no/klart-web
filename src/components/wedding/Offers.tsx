/** Compare package inclusions, extras and headcount scenarios using the shared budget rules. */
import { useState } from "react";
import {
  expired,
  category,
  quotes,
  price,
  priced,
  crossover,
  fullRate,
  categories,
  type Quote,
} from "@/lib/budget";
import type { Cost } from "@/lib/wedding";
import { formatNok as nok } from "@/lib/format";

const types: Record<string, string[]> = {
  food: [
    "Forrett",
    "Hovedrett",
    "Dessert",
    "Buffet",
    "Nattmat",
    "To retter",
    "Tre retter",
  ],
  drinks: ["Alkoholholdig", "Alkoholfritt", "Velkomstdrikk", "Drikkepakke"],
  catering: [
    "To retter med drikke",
    "Tre retter med drikke",
    "Buffet med drikke",
    "Full pakke",
  ],
};
export function CostCategory({ kind, sub }: { kind: string; sub?: string }) {
  const [value, set] = useState(kind);
  return (
    <>
      <label>
        Kategori
        <select name="kind" value={value} onChange={(e) => set(e.target.value)}>
          {Object.entries(categories).map(([id, title]) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </select>
      </label>
      {types[value] && (
        <label>
          Underkategori
          <select
            key={value}
            name="subcategory"
            defaultValue={value === kind ? sub : ""}
          >
            <option value="">Annet</option>
            {types[value].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
export function PackageFields({ q }: { q?: Quote }) {
  const [rows, set] = useState(
    (q?.supplements || []).map((s, id) => ({ ...s, id })),
  );
  return (
    <details
      open={!!q?.verified || !!rows.length}
      className="sm:col-span-2 rounded-xl bg-gold-50 p-4 space-y-3"
    >
      <summary className="cursor-pointer font-medium">
        Sammenlign tilbud · vilkår og tillegg
      </summary>
      <div className="grid gap-3 sm:grid-cols-3">
        <label>
          Ikke inkludert
          <textarea
            name="excluded"
            maxLength={800}
            defaultValue={q?.excluded}
          />
        </label>
        <label>
          Medbrakt mat og drikke
          <input
            name="outside"
            maxLength={160}
            defaultValue={q?.outside}
            placeholder="Tillatt, gebyr eller forbud"
          />
        </label>
        <label>
          Maks antall gjester
          <input
            name="capacity"
            type="number"
            min="1"
            max="100000"
            defaultValue={q?.capacity}
          />
        </label>
      </div>
      <p className="text-sm">
        Legg inn kostnader utenfor pakken, for eksempel egen mat, drikke og
        servering. Bruk 0 der prisen er null. Ved bestilling inngår tilleggene i
        budsjettet. Unngå å føre dem som egne poster også.
      </p>
      {rows.map((r) => (
        <div key={r.id} className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]">
          <label>
            Tillegg
            <input
              required
              pattern={".*\\S.*"}
              maxLength={100}
              name="addName"
              defaultValue={r.name}
            />
          </label>
          {(["fixed", "per"] as const).map((k) => (
            <label key={k}>
              {k === "fixed" ? "Fast (kr)" : "Per gjest (kr)"}
              <input
                required
                type="number"
                min="0"
                max="100000000"
                name={"add" + k}
                defaultValue={r[k] || undefined}
              />
            </label>
          ))}
          <button
            type="button"
            className="minor"
            onClick={() => set(rows.filter((v) => v.id !== r.id))}
          >
            Fjern
          </button>
        </div>
      ))}
      <button
        type="button"
        className="secondary"
        onClick={() =>
          set([
            ...rows,
            { id: (rows.at(-1)?.id ?? -1) + 1, name: "", fixed: 0, per: 0 },
          ])
        }
      >
        + Legg til tillegg
      </button>
      <label className="choice">
        <input type="checkbox" name="verified" defaultChecked={q?.verified} />
        Jeg har sjekket innholdet og alle nødvendige priser for sammenligningen.
      </label>
    </details>
  );
}
export function readPackage(f: FormData) {
  const fixed = f.getAll("addfixed"),
    per = f.getAll("addper");
  return {
    excluded: String(f.get("excluded") || "").trim(),
    outside: String(f.get("outside") || "").trim(),
    capacity: Number(f.get("capacity")) || undefined,
    verified: f.has("verified"),
    supplements: f.getAll("addName").map((name, i) => ({
      name: String(name).trim(),
      fixed: Number(fixed[i]),
      per: Number(per[i]),
    })),
  };
}
export default function Offers({ costs, n }: { costs: Cost[]; n: number }) {
  const kinds = [
    ...new Set([
      "venue",
      "dj",
      "photographer",
      "rental",
      "food",
      "drinks",
      "catering",
      ...costs.map(category),
    ]),
  ];
  const [kind, set] = useState(
    () =>
      kinds.find(
        (k) =>
          costs.filter((c) => category(c) === k).flatMap(quotes).length >= 2,
      ) || "venue",
  );
  const offers = costs.flatMap((c, i) =>
    category(c) === kind
      ? quotes(c).map((q) => ({ q, key: i + "-" + q.id, post: c.name }))
      : [],
  );
  const [left, a] = useState(""),
    [right, b] = useState("");
  const first = offers.find((o) => o.key === left) || offers[0];
  const second =
    offers.find((o) => o.key === right && o !== first) ||
    offers.find((o) => o !== first);
  const pair = [first, second].filter((o) => o !== undefined);
  const ready =
    first &&
    second &&
    pair.every(
      ({ q }) => !expired(q) && priced(q) && q.verified && q.notes.trim(),
    );
  const cross = ready ? crossover(first.q, second.q) : null;
  const valid = (q: Quote, num: number) => !q.capacity || num <= q.capacity;
  const scenarios = [
    ...new Set([
      n,
      Math.round(n * 0.75),
      Math.round(n * 1.25),
      ...(cross
        ? [Math.ceil(cross) - 1, Math.ceil(cross), Math.floor(cross) + 1]
        : []),
    ]),
  ]
    .filter((v) => v > 0 && v <= 100000)
    .sort((x, y) => x - y);
  return (
    <section className="panel space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">Sammenlign tilbud</h2>
        <select
          aria-label="Tilbudskategori"
          className="max-w-60"
          value={kind}
          onChange={(e) => {
            set(e.target.value);
            a("");
            b("");
          }}
        >
          {kinds.map((k) => (
            <option key={k} value={k}>
              {categories[k]}
            </option>
          ))}
        </select>
      </div>
      <p className="text-sm">
        Legg inn tilbud under samme kategori via «Mine leverandører». Oppgi hva
        som inngår og legg til eksterne kostnader. Sammenlign like behov.
        Beregningen bruker faste beløp + pris per gjest, uten mengderabatter.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {pair.map(({ q, key }, i) => (
          <div
            key={key}
            className="rounded-xl bg-stone-50 p-4 space-y-2 text-sm wrap-anywhere"
          >
            <label>
              Alternativ {i + 1}
              <select
                value={key}
                onChange={(e) => (i ? b(e.target.value) : a(e.target.value))}
              >
                {offers.map((o) => (
                  <option
                    key={o.key}
                    value={o.key}
                    disabled={i === 1 && o === first}
                  >
                    {o.q.name} · {o.post}
                  </option>
                ))}
              </select>
            </label>
            <p>
              <b>Inkludert</b> · {q.notes || "Uavklart"}
            </p>
            <p>
              <b>Utenom</b> · {q.excluded || "Ikke oppgitt"}
            </p>
            <p>Medbrakt · {q.outside || "Ikke oppgitt"}</p>
            <p>Kapasitet · {q.capacity || "Ukjent"}</p>
            <p>
              Grunnpris ·{" "}
              {priced(q)
                ? nok(q.fixed + q.extra) + " + " + nok(q.per) + " per gjest"
                : "Mangler"}
            </p>
            {q.supplements?.map((s, j) => (
              <p key={j}>
                {s.name} · {nok(s.fixed)} + {nok(s.per)} per gjest
              </p>
            ))}
            {priced(q) && (
              <p>
                <b>
                  {nok(fullRate(q).fixed)} + {nok(fullRate(q).per)} per gjest
                </b>
                {n > 0 && valid(q, n) && (
                  <>
                    {" "}
                    · {nok(Math.round(price(q, n) / n))} per person ved {n}{" "}
                    gjester
                  </>
                )}
              </p>
            )}
            {(expired(q) || !q.verified || !q.notes.trim() || !priced(q)) && (
              <p className="text-amber-900">
                Sjekk gyldighet, pris, innhold og bekreftelse
              </p>
            )}
          </div>
        ))}
      </div>
      {pair.length < 2 && (
        <p>Legg inn {2 - pair.length} tilbud til for å se prisforskjellen.</p>
      )}
      {ready && (
        <>
          {!n && <p>Velg antall gjester for å se totalen.</p>}
          {cross && cross <= 100000 && pair.every((o) => valid(o.q, cross)) && (
            <p>
              Tilbudene koster like mye ved ca.{" "}
              {cross.toLocaleString("nb-NO", { maximumFractionDigits: 2 })}{" "}
              gjester. Over dette er{" "}
              {fullRate(first.q).per < fullRate(second.q).per
                ? first.q.name
                : second.q.name}{" "}
              rimeligst innenfor kapasiteten.
            </p>
          )}
          <div className="overflow-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  {["Gjester", first.q.name, second.q.name, "Lavest pris"].map(
                    (v, i) => (
                      <th key={i} className="p-2">
                        {v}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {scenarios.map((num) => {
                  const d = price(first.q, num) - price(second.q, num);
                  return (
                    <tr
                      key={num}
                      className={
                        num === n
                          ? "bg-gold-100 font-medium"
                          : "border-t border-stone-100"
                      }
                    >
                      <td className="p-2">{num}</td>
                      {pair.map(({ q, key }) => (
                        <td className="p-2 whitespace-nowrap" key={key}>
                          {valid(q, num)
                            ? nok(price(q, num))
                            : "Over kapasitet"}
                        </td>
                      ))}
                      <td className="p-2">
                        {!pair.every((o) => valid(o.q, num))
                          ? "Kan ikke sammenlignes"
                          : d === 0
                            ? "Samme pris"
                            : (d < 0 ? first : second).q.name +
                              " · " +
                              nok(Math.abs(d)) +
                              " lavere"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
