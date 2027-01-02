import { useState } from "react";
import { dayOrder } from "@/lib/runSheet";
import type { Wedding } from "@/lib/wedding";
export default function Day({
  w,
  save,
  busy,
}: {
  w: Wedding;
  save: (w: Wedding) => Promise<boolean>;
  busy: boolean;
}) {
  const slots = [...(w.program || [])].sort((a, b) => dayOrder(a.time, b.time));
  const [edit, setEdit] = useState<number | null>(null);
  return (
    <div className="panel mx-auto max-w-3xl space-y-4">
      <p className="eyebrow">Synlig for gjestene</p>
      <h2 className="text-3xl">Program for gjestene</h2>
      <p className="text-sm">
        Lagrede tider vises på invitasjonene og i den private kjøreplanen. Legg
        interne beskjeder i kjøreplanen.
      </p>
      {slots.map((s, i) => (
        <div
          key={i}
          className="flex flex-wrap items-center gap-4 border-b border-stone-200 pb-3"
        >
          <strong>
            {s.time}
            {s.time < "06:00" ? " (+1 dag)" : ""}
          </strong>
          <p className="flex-1 wrap-anywhere">{s.title}</p>
          <button
            className="minor"
            disabled={busy || edit !== null}
            onClick={() => setEdit(i)}
          >
            Rediger
          </button>
          <button
            disabled={busy || edit !== null}
            className="minor"
            onClick={() =>
              void save({ ...w, program: slots.filter((_, n) => n !== i) })
            }
          >
            Fjern
          </button>
        </div>
      ))}
      <form
        key={edit ?? "new"}
        className="grid items-end gap-3 sm:grid-cols-[140px_1fr_auto]"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            f = new FormData(form);
          const slot = {
            time: String(f.get("time")),
            title: String(f.get("title")).trim(),
            titleEn: String(f.get("titleEn")).trim(),
          };
          if (
            slot.title &&
            (await save({
              ...w,
              program: [...slots.filter((_, i) => i !== edit), slot].sort(
                (a, b) => dayOrder(a.time, b.time),
              ),
            }))
          ) {
            form.reset();
            setEdit(null);
          }
        }}
      >
        <label>
          Klokkeslett
          <input
            type="time"
            required
            disabled={busy}
            defaultValue={edit === null ? "" : slots[edit]?.time}
            name="time"
          />
        </label>
        <label>
          Hva skjer?
          <input
            maxLength={160}
            required
            disabled={busy}
            defaultValue={edit === null ? "" : slots[edit]?.title}
            name="title"
            placeholder="Vielse i Stavanger domkirke"
          />
        </label>
        <label className="sm:col-start-2">
          Engelsk tekst (valgfritt)
          <input
            name="titleEn"
            maxLength={160}
            disabled={busy}
            defaultValue={edit === null ? "" : slots[edit]?.titleEn}
          />
        </label>
        <button className="primary" disabled={busy}>
          {edit === null ? "Legg til" : "Lagre endring"}
        </button>
        {edit !== null && (
          <button
            type="button"
            className="minor"
            disabled={busy}
            onClick={() => setEdit(null)}
          >
            Avbryt
          </button>
        )}
      </form>
    </div>
  );
}
