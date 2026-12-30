/** Checklist editor and compact overview. Resolve legacy task identity before changing editable names. */
import { formatDate } from "@/lib/format";
import type { PlannerPage } from "@/lib/plannerPages";
import {
  groupFor,
  scheduleTasks,
  taskGroups,
  taskId,
  today,
  type Task,
  type Wedding,
} from "@/lib/wedding";
import { useState } from "react";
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
  go: (page: PlannerPage) => void;
}) {
  const [filter, show] = useState("all"),
    [edit, open] = useState<number | null>(null);
  const [group, setGroup] = useState("");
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
          taskId(old) === t.id ||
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
                Legg til standardoppgaver · {upcoming.length} forslag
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
                  id: current ? taskId(current) : null,
                  name: field("task"),
                  category: field("category"),
                  responsible: field("person"),
                  due: field("due"),
                  note: field("note"),
                  priority: f.has("priority"),
                  relative:
                    !!current?.relative && (current.due || "") === field("due"),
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
                Kategori
                <select
                  name="category"
                  defaultValue={
                    current ? groupFor(current) : group || taskGroups[0]
                  }
                >
                  {taskGroups.map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </label>
              <label>
                Dato (frist)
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
      {!compact && (
        <label>
          Kategori
          <select value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">Alle kategorier</option>
            {taskGroups.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
      )}
      {compact ? (
        <ul>
          {list.map(({ task: t, index }) => (
            <li className="border-b border-stone-100 py-3" key={index}>
              <button className="text-left" onClick={() => go("checklist")}>
                {t.name} · {t.due && formatDate(t.due)} {t.responsible}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="overflow-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                {["Kategori", "Oppgave", "Status", "Dato", "Ansvarlig"].map(
                  (h) => (
                    <th key={h} className="bg-stone-100 p-3">
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            {taskGroups
              .filter((g) => !group || group === g)
              .map((g) => {
                const rows = list.filter((e) => groupFor(e.task) === g);
                return (
                  <tbody key={g}>
                    {rows.map(({ task: t, index, finished }, i) => (
                      <tr key={index} className="border-b border-stone-200">
                        {i === 0 && (
                          <th
                            rowSpan={rows.length}
                            scope="rowgroup"
                            className="bg-gold-50 p-3 align-top"
                          >
                            {g}
                          </th>
                        )}
                        <td className="min-w-48 p-3">
                          <p
                            className={
                              finished
                                ? "text-stone-500 line-through"
                                : "font-medium"
                            }
                          >
                            {t.name}
                          </p>
                          {t.priority && <b>Høy prioritet </b>}
                          {t.note}
                          <div className="flex gap-3">
                            {t.rule && (
                              <button
                                className="minor"
                                onClick={() =>
                                  go(
                                    (
                                      {
                                        design: "design",
                                        sent: "invitations",
                                        responses: "invitations",
                                        program: "program",
                                        chairs: "seating",
                                        kitchen: "catering",
                                      } as const
                                    )[t.rule!],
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
                                  void commit(
                                    w.tasks.filter((_, i) => i !== index),
                                  );
                              }}
                            >
                              Fjern
                            </button>
                          </div>
                        </td>
                        <td className="p-3">
                          <input
                            type="checkbox"
                            aria-label={t.name}
                            className="size-5 accent-navy-900"
                            disabled={busy || (finished && !t.done)}
                            checked={finished}
                            onChange={() =>
                              commit(
                                w.tasks.map((v, i) =>
                                  i === index ? { ...v, done: !t.done } : v,
                                ),
                              )
                            }
                          />
                          {finished && !t.done && (
                            <small className="block">Automatisk</small>
                          )}
                        </td>
                        <td
                          className={
                            "p-3 " +
                            (!finished && t.due && t.due < today()
                              ? "text-red-800"
                              : "")
                          }
                        >
                          <input
                            type="date"
                            aria-label={"Dato for " + t.name}
                            className="min-w-36 cursor-pointer"
                            value={t.due || ""}
                            disabled={busy || edit !== null}
                            onClick={(e) => {
                              try {
                                e.currentTarget.showPicker?.();
                              } catch {
                                /* Native input remains keyboard accessible. */
                              }
                            }}
                            onChange={(e) => {
                              const due = e.currentTarget.value;
                              if (
                                due === (t.due || "") ||
                                !e.currentTarget.validity.valid
                              )
                                return;
                              // An explicit date (including clearing it) must survive a wedding date change.
                              void commit(
                                w.tasks.map((v, i) =>
                                  i === index
                                    ? {
                                        ...v,
                                        id: taskId(v),
                                        due,
                                        relative: false,
                                      }
                                    : v,
                                ),
                              );
                            }}
                          />
                        </td>
                        <td className="p-3">{t.responsible || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                );
              })}
          </table>
        </div>
      )}
      {!list.some((e) => compact || !group || groupFor(e.task) === group) && (
        <p className="text-stone-600">Ingen oppgaver i denne visningen.</p>
      )}
      {compact && (
        <button className="minor" onClick={() => go("checklist")}>
          Se hele sjekklisten →
        </button>
      )}
    </section>
  );
}
