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
  const slots = w.program || [];
  return (
    <div className="panel mx-auto max-w-3xl space-y-4">
      <h2 className="text-3xl">Program for dagen</h2>
      <p className="text-sm">
        Lag en personlig bryllupsside med dagens program. Endringer vises
        direkte på alle invitasjonene.
      </p>
      {slots.map((s, i) => (
        <div
          key={i}
          className="flex flex-wrap items-center gap-4 border-b border-stone-200 pb-3"
        >
          <strong>{s.time}</strong>
          <p className="flex-1 wrap-anywhere">{s.title}</p>
          <button
            disabled={busy}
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
        className="grid items-end gap-3 sm:grid-cols-[140px_1fr_auto]"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            f = new FormData(form);
          const slot = {
            time: String(f.get("time")),
            title: String(f.get("title")).trim(),
          };
          if (
            slot.title &&
            (await save({
              ...w,
              program: [...slots, slot].sort((a, b) =>
                a.time.localeCompare(b.time),
              ),
            }))
          )
            form.reset();
        }}
      >
        <label>
          Klokkeslett
          <input type="time" required name="time" />
        </label>
        <label>
          Hva skjer?
          <input
            maxLength={160}
            required
            name="title"
            placeholder="Vielse i Stavanger domkirke"
          />
        </label>
        <button className="primary" disabled={busy}>
          Legg til
        </button>
      </form>
    </div>
  );
}
