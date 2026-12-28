import { useState, useRef } from "react";
import type { Wedding } from "@/lib/wedding";
import {
  defaultColumns,
  clock,
  dayOrder,
  scheduleEvents,
  changeColumn,
} from "@/lib/runSheet";
const hours = Array.from(
  { length: 24 },
  (_, i) => String(i).padStart(2, "0") + ":00",
);
type Props = {
  w: Wedding;
  save: (w: Wedding) => Promise<boolean>;
  busy: boolean;
};
export default function RunSheet(props: Props) {
  return <Editor key={props.w.revision} {...props} />;
}
function Editor({ w, save, busy }: Props) {
  const [columns, setColumns] = useState(
    w.run_sheet?.__columns ?? defaultColumns,
  );
  const [rows, setRows] = useState(w.run_sheet || {});
  const [added, add] = useState<string[]>([]);
  const [full, toggle] = useState(false);
  const [notice, tell] = useState("");
  const time = useRef<HTMLInputElement>(null),
    name = useRef<HTMLInputElement>(null),
    form = useRef<HTMLFormElement>(null);
  const events = scheduleEvents(w);
  const times = Array.from(
    new Set([
      ...events.keys(),
      ...Object.keys(rows).filter(
        (t) => clock.test(t) && rows[t].some(Boolean),
      ),
      ...added,
      ...(full ? hours : []),
    ]),
  ).sort(dayOrder);
  const labels = [...columns, "Internt program"];
  function mark() {
    if (form.current) form.current.dataset.draft = "1";
    tell("");
  }
  function adjust(i: number, label?: string) {
    if (
      label === undefined &&
      Object.entries(rows).some(([t, r]) => clock.test(t) && r[i]) &&
      !confirm("Fjerne kolonnen med alle notatene i den?")
    )
      return;
    mark();
    setRows(changeColumn(rows, i, label === undefined));
    setColumns(
      label === undefined
        ? columns.filter((_, j) => i !== j)
        : [...columns, label],
    );
  }
  return (
    <>
      <div className="panel space-y-4">
        <p className="eyebrow">Kun synlig for dere og medplanleggere</p>
        <h2 className="text-3xl">Privat kjøreplan</h2>
        <p>
          Gjesteprogrammet og avtalte leverandørtider vises automatisk. Notater
          her deles ikke med gjestene. Døgnet starter kl. 06.00.
        </p>
        <div className="flex flex-wrap gap-3 items-end">
          <label>
            Nytt tidspunkt
            <input type="time" ref={time} />
          </label>
          <button
            disabled={busy}
            className="secondary"
            onClick={() => {
              const t = time.current?.value;
              if (!t) return time.current?.focus();
              add([...added, t]);
              requestAnimationFrame(() =>
                document.getElementById("note-" + t)?.focus(),
              );
            }}
          >
            + Legg til tid
          </button>
          <button className="minor" onClick={() => toggle(!full)}>
            {full ? "Vis kun planlagte tider" : "Vis alle timer"}
          </button>
        </div>
        <details>
          <summary className="cursor-pointer">Tilpass kolonner</summary>
          <div className="flex flex-wrap gap-3 items-end py-3">
            <label>
              Leverandør eller rolle
              <input maxLength={40} ref={name} placeholder="Toastmaster" />
            </label>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => {
                const label = name.current?.value.trim();
                if (
                  !label ||
                  labels.some((l) => l.toLowerCase() === label.toLowerCase())
                )
                  return tell("Velg et nytt kolonnenavn.");
                adjust(columns.length, label);
                name.current!.value = "";
              }}
            >
              + Ny kolonne
            </button>
            {columns.map((c, i) => (
              <button
                key={i}
                disabled={busy}
                className="minor"
                onClick={() => adjust(i)}
              >
                Fjern {c}
              </button>
            ))}
          </div>
        </details>
        <form
          ref={form}
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const run_sheet = Object.fromEntries(
              Object.entries(rows).filter(
                ([t, r]) => !clock.test(t) || r.some((v) => v.trim()),
              ),
            );
            run_sheet.__columns = columns;
            if (await save({ ...w, run_sheet })) {
              if (form.current) delete form.current.dataset.draft;
              tell("Kjøreplanen er lagret.");
            } else tell("Kunne ikke lagre. Prøv igjen.");
          }}
        >
          {!times.length ? (
            <p>
              Legg til første tidspunkt eller fyll ut programmet for gjestene.
            </p>
          ) : (
            <div className="max-h-[65vh] overflow-auto">
              <table className="w-full text-sm text-left">
                <thead className="sticky top-0 z-10 bg-navy-900 text-white">
                  <tr>
                    {["Tid", "Fra planen", ...labels].map((l, i) => (
                      <th key={i} className="p-3">
                        {l}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {times.map((t) => (
                    <tr key={t} className="odd:bg-gold-50">
                      <th className="sticky left-0 bg-ivory p-2">
                        {t}
                        {t < "06:00" && <small className="block">+1 dag</small>}
                      </th>
                      <td className="min-w-40 p-2 whitespace-pre-line wrap-anywhere">
                        {events.get(t)?.join("\n")}
                      </td>
                      {labels.map((l, i) => (
                        <td key={i} className="min-w-36 p-1">
                          <textarea
                            disabled={busy}
                            id={i === 0 ? "note-" + t : undefined}
                            aria-label={t + " " + l}
                            rows={2}
                            maxLength={300}
                            value={rows[t]?.[i] || ""}
                            onChange={(e) => {
                              mark();
                              if (!added.includes(t)) add([...added, t]);
                              const row = labels.map(
                                (_, j) => rows[t]?.[j] || "",
                              );
                              row[i] = e.target.value;
                              setRows({ ...rows, [t]: row });
                            }}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            <button className="primary" disabled={busy}>
              Lagre kjøreplan
            </button>
            <button
              type="button"
              className="secondary"
              disabled={!times.length}
              onClick={() => window.print()}
            >
              Skriv ut for toastmaster
            </button>
          </div>
          <p className="text-sm">
            Utskriften inkluderer private notater og endringer som ennå ikke er
            lagret.
          </p>
          {notice && <p role="status">{notice}</p>}
        </form>
      </div>
      <div className="print-sheet hidden print:block">
        <h2 className="text-3xl">
          Kjøreplan · {w.couple} · {w.event_date}
        </h2>
        {times
          .filter((t) => events.has(t) || rows[t]?.some(Boolean))
          .map((t) => (
            <div
              className="break-inside-avoid border-b py-2 whitespace-pre-wrap wrap-anywhere"
              key={t}
            >
              <strong>
                {t}
                {t < "06:00" ? " (+1 dag)" : ""}
              </strong>
              <p>{events.get(t)?.join("\n")}</p>
              {labels.map(
                (l, i) =>
                  rows[t]?.[i] && (
                    <p key={i}>
                      {l} · {rows[t][i]}
                    </p>
                  ),
              )}
            </div>
          ))}
      </div>
    </>
  );
}
