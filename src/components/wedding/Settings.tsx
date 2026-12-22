import { today, type Wedding } from "@/lib/wedding";
export default function Settings({
  wedding: w,
  save,
  busy,
}: {
  wedding?: Wedding;
  busy: boolean;
  save: (w: Wedding) => Promise<boolean>;
}) {
  return (
    <form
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
          couple: get("couple"),
          event_date: get("event_date"),
          venue: get("venue"),
          deadline: get("deadline") || null,
          greeting: get("greeting"),
          budget: Number(get("budget")),
          costs: w?.costs ?? [],
          tasks:
            w?.tasks ??
            [
              "Velg lokale",
              "Finn fotograf",
              "Send invitasjoner",
              "Bekreft antall middagsgjester",
            ].map((name) => ({ name, done: false })),
        });
      }}
    >
      <h2 className="text-3xl sm:col-span-2">
        {w ? "Endre bryllup" : "Fortell om bryllupet"}
      </h2>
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
