import type { Act, Terms } from "./model";
import { formatDate, formatNok } from "@/lib/format";
import { today } from "@/lib/wedding";
export function Summary({ terms: q }: { terms: Terms }) {
  return (
    <div className="space-y-1 rounded-xl bg-stone-50 p-4 text-sm">
      <strong className="text-lg">
        {formatNok(q.price)} · {q.start}–{q.finish}
        {q.finish < q.start ? " (+1 dag)" : ""}
      </strong>
      <p>Inkludert · {q.included}</p>
      {q.lines
        ?.filter((l) => l.state === "included")
        .map((l) => (
          <p key={l.name}>✓ {l.name}</p>
        ))}
      {q.extras?.map((l) => (
        <p key={l.name}>
          Valgt tillegg · {l.name} ({formatNok(l.price)})
        </p>
      ))}
      <p>Utenom · {q.excluded}</p>
      <p>Vilkår · {q.terms}</p>
      <p>Tilbudsfrist · {formatDate(q.expires)}</p>
    </div>
  );
}
export function Quote({
  act,
  day,
  previous,
  revision,
}: {
  act: Act;
  day: string;
  previous: Terms | null;
  revision: boolean;
}) {
  return (
    <details>
      <summary className="cursor-pointer font-semibold underline">
        {revision
          ? "Foreslå endring"
          : previous
            ? "Oppdater tilbud"
            : "Lag tilbud"}
      </summary>
      <form
        className="mt-3 grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          void act(
            revision ? "revise" : "quote",
            Object.fromEntries(new FormData(e.currentTarget)) as Record<
              string,
              string
            >,
          );
        }}
      >
        <label>
          Totalpris i kr inkl. alle tillegg og ev. mva.
          <input
            type="number"
            name="price"
            min={1}
            max={100000000}
            defaultValue={previous?.price}
            required
          />
        </label>
        <label>
          Gyldig til
          <input
            type="date"
            name="expires"
            min={today()}
            max={day}
            defaultValue={previous?.expires}
            required
          />
        </label>
        <label>
          Fra
          <input
            type="time"
            required
            name="start"
            defaultValue={previous?.start}
          />
        </label>
        <label>
          Til (tidligere betyr neste dag)
          <input
            type="time"
            required
            name="finish"
            defaultValue={previous?.finish}
          />
        </label>
        <label>
          Inkludert
          <textarea
            name="included"
            required
            minLength={3}
            maxLength={800}
            defaultValue={previous?.included}
          />
        </label>
        <label>
          Ikke inkludert
          <textarea
            name="excluded"
            required
            maxLength={500}
            defaultValue={previous?.excluded}
          />
        </label>
        <label className="sm:col-span-2">
          Betaling, avbestilling, levering og overtid
          <textarea
            name="terms"
            required
            minLength={3}
            maxLength={900}
            defaultValue={previous?.terms}
          />
        </label>
        <button className="primary">
          Send {revision ? "endring" : "tilbud"}
        </button>
      </form>
    </details>
  );
}
