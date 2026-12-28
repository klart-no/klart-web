import type { Wedding } from "@/lib/wedding";
import { category, quotes, categories } from "@/lib/budget";
const columns = ["Fotograf", "Lyd og lys", "DJ", "Program"];
// Start at 06 and keep the early hours of the next day together after midnight.
const hours = Array.from(
  { length: 24 },
  (_, i) => String((i + 6) % 24).padStart(2, "0") + ":00",
);
export default function RunSheet({
  w,
  save,
  busy,
}: {
  w: Wedding;
  save: (w: Wedding) => Promise<boolean>;
  busy: boolean;
}) {
  const shifts = w.costs.flatMap((c) =>
    quotes(c)
      .filter((q) => q.status === "booked" && (q.arrival || q.departure))
      .map((q) => ({ kind: category(c), q })),
  );
  return (
    <form
      className="panel space-y-4"
      key={w.revision}
      onInput={(e) => (e.currentTarget.dataset.draft = "yes")}
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget,
          f = new FormData(form);
        const run_sheet: Record<string, string[]> = {};
        for (const h of hours) {
          const row = columns.map((c) => String(f.get(h + c) || "").trim());
          if (row.some(Boolean)) run_sheet[h] = row;
        }
        if (await save({ ...w, run_sheet })) delete form.dataset.draft;
      }}
    >
      <div className="flex flex-wrap justify-between gap-3">
        <h2 className="text-3xl">Kjøreplan</h2>
        <button className="primary" disabled={busy}>
          Lagre kjøreplan
        </button>
      </div>
      <p>
        Kun for planleggere. Fyll inn navn, oppmøte og sluttid i de aktuelle
        timene. Gjestenes program vises som forslag i siste kolonne.
      </p>
      {shifts.length > 0 && (
        <section className="rounded-2xl bg-gold-50 p-4">
          <h3 className="mb-2 text-xl">Avtalte tider fra Leverandører</h3>
          {shifts.map(({ kind, q }, i) => (
            <p key={i}>
              {categories[kind]} · {q.name} · {q.arrival || "—"} –{" "}
              {q.departure || "—"}
              {q.arrival && q.departure && q.departure < q.arrival
                ? " (+1 dag)"
                : ""}
            </p>
          ))}
        </section>
      )}
      <div className="max-h-[65vh] overflow-auto">
        <table className="w-full text-sm text-left">
          <thead className="sticky top-0 z-10 bg-navy-900 text-white">
            <tr>
              {["Tid", ...columns].map((c) => (
                <th className="p-3" key={c}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {hours.map((h, i) => (
              <tr key={h} className="odd:bg-gold-50">
                <th className="sticky left-0 bg-ivory p-2">
                  {h}
                  {i >= 18 && <small className="block">+1 dag</small>}
                </th>
                {columns.map((c, j) => (
                  <td key={c} className="min-w-40 p-1">
                    <textarea
                      rows={2}
                      maxLength={300}
                      disabled={busy}
                      name={h + c}
                      aria-label={h + " " + c}
                      placeholder={
                        j === 3
                          ? w.program
                              ?.filter(
                                (s) => s.time.slice(0, 2) === h.slice(0, 2),
                              )
                              .map((s) => s.time + " " + s.title)
                              .join(", ")
                          : ""
                      }
                      defaultValue={w.run_sheet?.[h]?.[j]}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </form>
  );
}
