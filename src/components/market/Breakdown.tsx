import { useState } from "react";
import type { Line, Requirement } from "@/lib/market";
import { evaluateOffer } from "@/lib/market";
import { today } from "@/lib/wedding";
import { formatDate, formatNok as nok } from "@/lib/format";
import type { Brief, Bid } from "./shared";

export const answers = {
  included: "Inkludert",
  extra: "Tillegg",
  no: "Tilbys ikke",
};
export function Breakdown({ requirements }: { requirements: Requirement[] }) {
  const [extras, setExtras] = useState<number[]>([]);
  const [states, set] = useState<Record<number, string>>({});
  return (
    <div className="space-y-3">
      {requirements.length > 0 && (
        <>
          {" "}
          <h4 className="text-xl">Bekreft leveransen</h4>
          <p className="text-sm">
            Angi engangsbeløp inkl. avgifter for tillegg. Ikke før samme tillegg
            to ganger.
          </p>
        </>
      )}
      {requirements.length > 1 && (
        <button
          type="button"
          className="minor"
          onClick={() =>
            set(Object.fromEntries(requirements.map((_, i) => [i, "included"])))
          }
        >
          Merk alle som inkludert
        </button>
      )}
      {requirements.map((r, i) => (
        <div
          key={r.name}
          className="grid gap-2 rounded-xl bg-stone-50 p-3 sm:grid-cols-[1fr_12rem_8rem] sm:items-center"
        >
          <p>
            {r.name}
            <small className="block text-stone-600">
              {r.level === "must" ? "Må ha" : "Ønskelig"}
            </small>
          </p>
          <select
            aria-label={r.name}
            name={"answer" + i}
            required
            value={states[i] || ""}
            onChange={(e) => set({ ...states, [i]: e.target.value })}
          >
            <option value="">Velg svar</option>
            {Object.entries(answers).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          {states[i] === "extra" && (
            <input
              aria-label={"Pris for " + r.name}
              placeholder="Pris i kr"
              name={"cost" + i}
              required
              type="number"
              min={1}
              max={10000000}
            />
          )}
        </div>
      ))}
      {extras.map((id) => (
        <div
          key={id}
          className="grid items-end gap-3 sm:grid-cols-[1fr_10rem_auto]"
        >
          <label>
            Valgfritt tillegg
            <input
              required
              maxLength={100}
              name="optional"
              pattern={".*\\S.*"}
            />
          </label>
          <label>
            Pris i kr
            <input
              type="number"
              min={1}
              max={10000000}
              name="optionalCost"
              required
            />
          </label>
          <button
            type="button"
            className="minor"
            onClick={() => setExtras(extras.filter((n) => n !== id))}
          >
            Fjern
          </button>
        </div>
      ))}
      <button
        type="button"
        className="secondary"
        disabled={extras.length >= 8}
        onClick={() => setExtras([...extras, (extras.at(-1) || 0) + 1])}
      >
        + Eget valgfritt tillegg
      </button>
    </div>
  );
}
export function readLines(f: FormData, requirements: Requirement[]): Line[] {
  const lines = requirements.map(({ name }, i) => ({
    name,
    state: f.get("answer" + i) as Line["state"],
    price: Number(f.get("cost" + i)),
  }));
  const costs = f.getAll("optionalCost");
  f.getAll("optional").forEach((name, i) =>
    lines.push({
      name: String(name).trim(),
      state: "extra",
      price: Number(costs[i]),
    }),
  );
  return lines;
}
export function Comparison({
  r,
  selected,
  toggle,
}: {
  r: Brief & { bids: Bid[] };
  selected: Record<string, string[]>;
  toggle: (id: string, name: string) => void;
}) {
  const requirements = r.details?.requirements || [];
  const rows = r.bids.map((b) => {
    const result = evaluateOffer(
      requirements,
      b.lines || [],
      selected[b.id] || [],
    );
    return {
      ...result,
      b,
      total: b.fixed + r.guests * b.per + result.additional,
      live: b.valid_until >= today(),
    };
  });
  const mandatory = requirements.filter((i) => i.level === "must").length;
  const eligible = rows.filter((row) => row.complete && row.live);
  const lowest = Math.min(...eligible.map((v) => v.total));
  const most = Math.max(...eligible.map((v) => v.wish));
  if (!rows.length) return null;
  const optional = Array.from(
    new Set(rows.flatMap((row) => row.b.lines?.map((l) => l.name) || [])),
  ).filter((name) => !requirements.some((v) => v.name === name));
  return (
    <div className="space-y-3">
      <h3 className="text-2xl">Sammenlign tilbud</h3>
      <p className="text-sm">
        Pris for {r.guests} gjester. Velg tillegg for å oppdatere summen.
        Laveste pris gjelder gyldige tilbud som dekker alle krav.
      </p>
      <div className="overflow-x-auto rounded-xl border border-stone-200">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy-900 text-white">
            <tr>
              <th className="p-3">Leveranse</th>
              {rows.map(({ b }) => (
                <th key={b.id} className="min-w-44 p-3">
                  {b.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th className="p-3">Grunnpris</th>
              {rows.map(({ b }) => (
                <td className="p-3" key={b.id}>
                  {nok(b.fixed + r.guests * b.per)}
                </td>
              ))}
            </tr>
            {[
              ["Inkludert", "included"],
              ["Ikke inkludert", "excluded"],
              ["Gyldig til", "valid_until"],
            ].map(([label, key]) => (
              <tr key={key} className="border-t border-stone-100">
                <th className="p-3">{label}</th>
                {rows.map(({ b }) => (
                  <td key={b.id} className="p-3 align-top wrap-anywhere">
                    {key === "valid_until"
                      ? formatDate(b.valid_until)
                      : key === "included"
                        ? b.included
                        : b.excluded || "Ikke oppgitt"}
                  </td>
                ))}
              </tr>
            ))}
            {[
              ...requirements,
              ...optional.map((name) => ({ name, level: "other" })),
            ].map((item) => (
              <tr
                key={item.name}
                className="border-t border-stone-100 even:bg-stone-50"
              >
                <th className="min-w-36 p-3 font-normal">
                  {item.name}
                  <small className="block text-stone-500">
                    {item.level === "must"
                      ? "Må ha"
                      : item.level === "wish"
                        ? "Ønskelig"
                        : "Ekstra"}
                  </small>
                </th>
                {rows.map(({ b, live }) => {
                  const line = b.lines?.find((l) => l.name === item.name);
                  return (
                    <td key={b.id} className="p-3">
                      {line?.state === "extra" ? (
                        <label className="choice">
                          <input
                            type="checkbox"
                            aria-label={b.name + " · " + line.name}
                            checked={!!selected[b.id]?.includes(line.name)}
                            disabled={!live}
                            onChange={() => toggle(b.id, line.name)}
                          />
                          + {nok(line.price)}
                        </label>
                      ) : line ? (
                        answers[line.state]
                      ) : (
                        "—"
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
            {mandatory > 0 && (
              <tr>
                <th className="p-3">Krav oppfylt</th>
                {rows.map(({ b, must, wish }) => (
                  <td key={b.id} className="p-3">
                    {must} av {mandatory} · {wish} ønsker
                  </td>
                ))}
              </tr>
            )}
            <tr className="bg-gold-50">
              <th className="p-3">Valgt total</th>
              {rows.map(({ b, total, live, complete, wish }) => (
                <td className="p-3" key={b.id}>
                  <strong className="text-lg">{nok(total)}</strong>
                  {total > b.fixed + r.guests * b.per && (
                    <small className="block">
                      Herav tillegg {nok(total - b.fixed - r.guests * b.per)}
                    </small>
                  )}
                  <div>
                    {!live
                      ? "Utløpt"
                      : !complete
                        ? "Mangler krav"
                        : eligible.length > 1 && total === lowest
                          ? "Laveste pris"
                          : ""}
                  </div>
                  {live &&
                    complete &&
                    eligible.length > 1 &&
                    most > 0 &&
                    wish === most && <div>Flest ønsker oppfylt</div>}
                  {r.high && (
                    <div>
                      {total > r.high
                        ? nok(total - r.high) + " over rammen"
                        : "Innenfor rammen"}
                    </div>
                  )}
                </td>
              ))}
            </tr>
            <tr>
              <th className="p-3">Detaljer</th>
              {rows.map(({ b }) => (
                <td key={b.id} className="p-3">
                  <button
                    className="minor"
                    onClick={() => {
                      const card = document.getElementById("bid-" + b.id);
                      card?.focus();
                      card?.scrollIntoView({ block: "center" });
                    }}
                  >
                    Se {b.name} ↓
                  </button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      {rows.some(({ b }) => !b.booking_terms) && (
        <p className="text-xs text-stone-600">
          Valg her endrer ikke tidligere importerte tilbud. Importer på nytt for
          å lagre endrede tillegg.
        </p>
      )}
    </div>
  );
}
