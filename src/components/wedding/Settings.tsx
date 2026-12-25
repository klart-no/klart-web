import { useEffect, useRef } from "react";
import { regions } from "@/data/regions";
import { scheduleTasks, today, type Wedding } from "@/lib/wedding";
export default function Settings({
  wedding: w,
  save,
  busy,
}: {
  wedding?: Wedding;
  busy: boolean;
  save: (w: Wedding) => Promise<boolean>;
}) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (w) return;
    function warn(e: BeforeUnloadEvent) {
      if (form.current?.dataset.draft) {
        e.preventDefault();
        e.returnValue = "";
      }
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [w]);
  return (
    <form
      ref={form}
      onInput={(e) => {
        if (!w) e.currentTarget.dataset.draft = "yes";
      }}
      className="panel mx-auto grid max-w-3xl gap-5 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const get = (key: string) => String(f.get(key) ?? "").trim();
        if (
          !get("couple") ||
          (get("deadline") && get("deadline") > get("event_date"))
        )
          return alert(
            "Skriv inn navn og velg en svarfrist senest på bryllupsdagen.",
          );
        void save({
          ...w,
          region: get("region"),
          estimate: Number(get("estimate")) || null,
          show_seats: f.has("show_seats"),
          couple: get("couple"),
          event_date: get("event_date"),
          venue: get("venue"),
          deadline: get("deadline") || null,
          greeting: get("greeting"),
          budget: Number(get("budget")),
          costs: w?.costs ?? [],
          tasks: w
            ? w.tasks.map((t) => {
                if (
                  !t.relative ||
                  (w.event_date === get("event_date") &&
                    w.deadline === (get("deadline") || null)) ||
                  t.done
                )
                  return t;
                const match = scheduleTasks(
                  get("event_date"),
                  get("deadline") || null,
                ).find(
                  (item) =>
                    item.name === t.name || (item.rule && item.rule === t.rule),
                );
                return match ? { ...t, due: match.due } : t;
              })
            : scheduleTasks(get("event_date"), get("deadline") || null),
        });
      }}
    >
      <h2 className="text-3xl sm:col-span-2">
        {w ? "Endre bryllup" : "Fortell om bryllupet"}
      </h2>
      {!w && (
        <p className="text-stone-600 sm:col-span-2">
          Du er logget inn. Fyll ut skjemaet og velg «Opprett bryllup» for å
          lagre planen. Du kan endre opplysningene senere.
        </p>
      )}
      <label>
        Navn på brudeparet
        <input
          required
          maxLength={100}
          placeholder="Emilie & Alexander"
          name="couple"
          defaultValue={w?.couple}
        />
      </label>
      <label>
        Sted
        <input name="venue" maxLength={180} defaultValue={w?.venue} />
      </label>
      <label>
        Region for prissammenligning
        <select name="region" defaultValue={w?.region || ""}>
          <option value="">Velg region</option>
          {regions.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      <label>
        Forventet antall gjester
        <input
          name="estimate"
          type="number"
          min={1}
          max={5000}
          defaultValue={w?.estimate || ""}
        />
      </label>
      <label className="choice sm:col-span-2">
        <input
          type="checkbox"
          name="show_seats"
          defaultChecked={w?.show_seats}
        />
        Vis egen bordplass på husstandens invitasjon når bordplanen er klar
      </label>
      <label>
        Bryllupsdato
        <input
          type="date"
          required
          name="event_date"
          min={w ? undefined : today()}
          defaultValue={w?.event_date}
        />
      </label>
      <label>
        Svarfrist (valgfritt)
        <input type="date" name="deadline" defaultValue={w?.deadline ?? ""} />
      </label>
      <label className="sm:col-span-2">
        Invitasjonstekst
        <textarea
          name="greeting"
          maxLength={800}
          rows={4}
          defaultValue={w?.greeting ?? "Vi håper du vil feire sammen med oss!"}
        />
      </label>
      <label>
        Budsjett (kr)
        <input
          name="budget"
          type="number"
          required
          min={0}
          max={100000000}
          defaultValue={w?.budget ?? 0}
        />
      </label>
      <button disabled={busy} className="primary self-end">
        {w ? "Lagre endringer" : "Opprett bryllup"}
      </button>
    </form>
  );
}
