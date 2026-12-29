import { labels, type Act, type Thread } from "./model";
import { Summary } from "./Quote";
export function Conversation({ row, act }: { row: Thread; act: Act }) {
  return (
    <details>
      <summary className="cursor-pointer">
        Meldinger og historikk ({row.events.length})
      </summary>
      <ol className="my-4 space-y-3">
        {row.events.map((e, i) => (
          <li key={i} className="border-l-2 border-gold-200 pl-3">
            <p className="text-xs">
              {e.mine ? "Du" : "Motparten"} ·{" "}
              {new Date(e.at).toLocaleString("nb-NO", {
                timeZone: "Europe/Oslo",
              })}{" "}
              · {labels[e.action]}
            </p>
            {e.snapshot &&
              ("price" in e.snapshot ? (
                <Summary terms={e.snapshot} />
              ) : (
                <strong>{e.snapshot.stars}/5</strong>
              ))}
            {e.body && <p className="whitespace-pre-wrap">{e.body}</p>}
          </li>
        ))}
      </ol>
      <Note act={act} action="message" />
    </details>
  );
}
export function Note({
  act,
  action,
}: {
  act: Act;
  action: "cancel" | "message" | "review";
}) {
  const label = {
    cancel: "Be om avbestilling",
    message: "Send melding",
    review: "Send privat anmeldelse",
  }[action];
  return (
    <form
      className="grid gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        if (
          await act(
            action,
            Object.fromEntries(new FormData(form)) as Record<string, string>,
          )
        )
          form.reset();
      }}
    >
      {action === "review" && (
        <label>
          Vurdering
          <select name="stars">
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      )}
      <label>
        {action === "cancel"
          ? "Begrunnelse"
          : action === "review"
            ? "Din erfaring"
            : "Ny melding"}
        <textarea name="body" required maxLength={1500} />
      </label>
      <button className="secondary">{label}</button>
    </form>
  );
}
