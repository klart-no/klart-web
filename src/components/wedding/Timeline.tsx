import { useState } from "react";
import { scheduleTasks, today, type Wedding, type Task } from "@/lib/wedding";
import { formatDate } from "@/lib/format";
type Entry = { task: Task; index: number; finished: boolean };
export default function Timeline({
  w,
  entries,
  busy,
  save,
  compact,
  go,
}: {
  w: Wedding;
  entries: Entry[];
  busy: boolean;
  save: (w: Wedding) => Promise<boolean>;
  compact: boolean;
  go: (i: number) => void;
}) {
  const [filter, show] = useState("all"),
    [edit, open] = useState<number | null>(null);
  const done = entries.filter((e) => e.finished).length;
  const pending = entries.filter((e) => !e.finished);
  const missed = pending.filter((e) => e.task.due && e.task.due < today());
  const list = compact
    ? pending.slice(0, 4)
    : filter === "all"
      ? entries
      : filter === "late"
        ? missed
        : filter === "done"
          ? entries.filter((e) => e.finished)
          : pending;
  const upcoming = scheduleTasks(w.event_date, w.deadline).filter(
    (t) =>
      !w.tasks.some(
        (old) =>
          old.name.toLowerCase() === t.name.toLowerCase() ||
          (t.rule && t.rule === old.rule),
      ),
  );
  async function commit(tasks: Task[]) {
    if (await save({ ...w, tasks })) open(null);
  }
  const current = edit !== null ? w.tasks[edit] : undefined;
  return (
    <section className="panel space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl">
          {compact ? "Kommende oppgaver" : "Sjekkliste"}
        </h2>
        <span className="rounded-full bg-gold-100 px-3 py-1 text-sm">
          {done} av {entries.length} fullført
        </span>
      </div>
      {!compact && (
        <>
          <div className="flex flex-wrap gap-2">
            {[
              ["all", "Alle"],
              ["active", "Åpne"],
              ["late", "Forfalt (" + missed.length + ")"],
              ["done", "Fullført"],
            ].map(([id, title]) => (
              <button
                key={id}
                aria-pressed={filter === id}
                className="rounded-full border border-stone-200 px-4 py-2 text-sm aria-pressed:bg-navy-900 aria-pressed:text-white"
                onClick={() => show(id)}
              >
                {title}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-3">
            <button className="primary" onClick={() => open(-1)}>
              + Ny oppgave
            </button>
            {!!upcoming.length && (
              <button
                className="secondary"
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      "Legg til " +
                        upcoming.length +
                        " oppgaver med frister tilpasset datoen? Eksisterende oppgaver beholdes.",
                    )
                  )
                    void commit([...w.tasks, ...upcoming]);
                }}
              >
                Bruk tidslinje · {upcoming.length} forslag
              </button>
            )}
          </div>
          {edit !== null && (
            <form
              key={edit}
              className="grid gap-4 rounded-2xl bg-stone-50 p-4 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const field = (k: string) => String(f.get(k) || "").trim();
                const t = {
                  ...current,
                  name: field("task"),
                  responsible: field("person"),
                  due: field("due"),
                  note: field("note"),
                  priority: f.has("priority"),
                  relative: !!current?.relative && current.due === field("due"),
                  done: current?.done || false,
                };
                if (t.name)
                  void commit(
                    edit === -1
                      ? [...w.tasks, t]
                      : w.tasks.map((v, i) => (i === edit ? t : v)),
                  );
              }}
            >
              <label className="sm:col-span-2">
                Oppgave
                <input
                  name="task"
                  required
                  defaultValue={current?.name}
                  maxLength={160}
                />
              </label>
              <label>
                Frist
                <input type="date" name="due" defaultValue={current?.due} />
              </label>
              <label>
                Ansvarlig
                <input
                  name="person"
                  maxLength={80}
                  defaultValue={current?.responsible}
                />
              </label>
              <label className="sm:col-span-2">
                Notat
                <textarea
                  name="note"
                  maxLength={500}
                  defaultValue={current?.note}
                />
              </label>
              <label className="choice">
                <input
                  type="checkbox"
                  name="priority"
                  defaultChecked={current?.priority}
                />
                Høy prioritet
              </label>
              <div className="flex flex-wrap gap-3">
                <button className="primary" disabled={busy}>
                  Lagre oppgave
                </button>
                <button
                  type="button"
                  className="minor"
                  onClick={() => open(null)}
                >
                  Avbryt
                </button>
              </div>
            </form>
          )}
        </>
      )}
      <ul className="divide-y divide-stone-100">
        {list.map(({ task: t, index, finished }) => {
          const automatic = finished && !t.done;
          return (
            <li key={index} className="flex flex-wrap items-center gap-3 py-4">
              <input
                className="size-5 accent-navy-800"
                aria-label={t.name}
                type="checkbox"
                checked={finished}
                disabled={busy || automatic}
                onChange={() =>
                  commit(
                    w.tasks.map((v, i) =>
                      i === index ? { ...v, done: !t.done } : v,
                    ),
                  )
                }
              />
              <div className="min-w-36 flex-1">
                <p
                  className={
                    finished ? "text-stone-500 line-through" : "font-medium"
                  }
                >
                  {t.name}
                </p>
                <div className="mt-1 flex flex-wrap gap-x-3 text-sm text-stone-600">
                  {t.due && (
                    <span
                      className={
                        !finished && t.due < today() ? "text-red-800" : ""
                      }
                    >
                      {!finished && t.due < today() ? "Forfalt · " : ""}
                      {formatDate(t.due)}
                    </span>
                  )}
                  {t.responsible && <span>{t.responsible}</span>}
                  {t.priority && <b>Høy prioritet</b>}
                  {automatic && <span>Automatisk</span>}
                </div>
                {!compact && t.note && (
                  <p className="mt-1 whitespace-pre-line text-sm">{t.note}</p>
                )}
              </div>
              {!compact && (
                <div className="flex gap-3">
                  {t.rule && (
                    <button
                      className="minor"
                      onClick={() =>
                        go(
                          {
                            design: 5,
                            sent: 1,
                            responses: 1,
                            program: 9,
                            chairs: 6,
                            kitchen: 8,
                          }[t.rule!],
                        )
                      }
                    >
                      Åpne →
                    </button>
                  )}
                  <button
                    className="minor"
                    onClick={() => {
                      open(index);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    Rediger
                  </button>
                  <button
                    className="minor"
                    disabled={busy}
                    onClick={() => {
                      if (confirm("Fjerne oppgaven?"))
                        void commit(w.tasks.filter((_, i) => i !== index));
                    }}
                  >
                    Fjern
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {!list.length && (
        <p className="text-stone-600">Ingen oppgaver i denne visningen.</p>
      )}
      {compact && (
        <button className="minor" onClick={() => go(3)}>
          Se hele sjekklisten →
        </button>
      )}
    </section>
  );
}
