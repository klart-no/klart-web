/** Filter without changing the original task indexes used for updates. */
import TaskEditor from "./TaskEditor";
import TaskDate from "./TaskDate";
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
  go,
}: {
  w: Wedding;
  entries: Entry[];
  busy: boolean;
  save: (w: Wedding) => Promise<boolean>;
  go: (page: PlannerPage) => void;
}) {
  const [filter, show] = useState("active"),
    [edit, open] = useState<number | null>(null);
  const [group, setGroup] = useState("");
  const done = entries.filter((e) => e.finished).length;
  const pending = entries.filter((e) => !e.finished);
  const day = today();
  const missed = pending.filter((e) => e.task.due && e.task.due < day);
  const skipped = w.tasks.flatMap((task, index) =>
    task.skipped ? [{ task, index, finished: false }] : [],
  );
  const list =
    filter === "hidden"
      ? skipped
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
    if (await save({ ...w, tasks })) {
      if (edit === -1) {
        setGroup("");
        show("active");
      }
      open(null);
    }
  }
  const todayISO = day;
  const sections = taskGroups
    .filter((g) => !group || g === group)
    .map((g) => ({
      title: g,
      rows: list.filter((e) => groupFor(e.task) === g),
    }))
    .filter((s) => s.rows.length);
  function update(index: number, changes: Partial<Task>) {
    void commit(
      w.tasks.map((v, i) => (i === index ? { ...v, ...changes } : v)),
    );
  }
  return (
    <section className="panel space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-36 flex-1">
          <p className="text-sm font-medium">
            {done} av {entries.length} fullført
          </p>
          <div className="mt-2 h-1.5 max-w-80 rounded-full bg-stone-100">
            <div
              className="h-full rounded-full bg-gold-500"
              style={{
                width: (100 * done) / Math.max(1, entries.length) + "%",
              }}
            />
          </div>
        </div>
        <button className="primary" disabled={busy} onClick={() => open(-1)}>
          + Ny oppgave
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {[
          ["active", "Åpne"],
          ["late", "Forfalt (" + missed.length + ")"],
          ["done", "Fullført"],
          ["all", "Alle"],
          ...(skipped.length
            ? [["hidden", "Ikke relevant (" + skipped.length + ")"]]
            : []),
        ].map(([id, title]) => (
          <button
            key={id}
            aria-pressed={filter === id}
            className="rounded-full border border-stone-200 px-3 py-1.5 text-sm aria-pressed:bg-navy-900 aria-pressed:text-white"
            onClick={() => {
              show(id);
              setGroup("");
            }}
          >
            {title}
          </button>
        ))}
        <div className="ml-auto">
          <select
            aria-label="Kategori"
            value={group}
            onChange={(e) => setGroup(e.target.value)}
          >
            <option value="">Alle kategorier</option>
            {taskGroups.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </div>
      </div>
      {edit !== null && (
        <TaskEditor
          {...{ edit, w, group, busy, commit }}
          close={() => open(null)}
        />
      )}
      {!sections.length && (
        <p className="text-sm text-stone-600">
          {filter === "active" && !group
            ? "Ingen åpne oppgaver."
            : "Ingen oppgaver i denne visningen."}
        </p>
      )}
      {sections.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-stone-600">
              <tr>
                <th className="py-2 pl-2" colSpan={2}>
                  Oppgave
                </th>
                <th className="w-36">Frist</th>
                <th className="w-1/5">Ansvarlig</th>
              </tr>
            </thead>
            {sections.map(({ title, rows }) => (
              <TaskSection
                key={filter + group + title}
                {...{ title, rows, busy, go, open, update, todayISO }}
              />
            ))}
          </table>
        </div>
      )}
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
    </section>
  );
}
const destinations = {
  design: "design",
  sent: "invitations",
  responses: "invitations",
  program: "program",
  chairs: "seating",
  kitchen: "catering",
} as const;
function TaskSection({
  title,
  rows,
  busy,
  go,
  open,
  update,
  todayISO,
}: {
  title: string;
  rows: Entry[];
  busy: boolean;
  go: (page: PlannerPage) => void;
  open: (i: number) => void;
  update: (i: number, v: Partial<Task>) => void;
  todayISO: string;
}) {
  const [expanded, toggle] = useState(true);
  return (
    <tbody>
      <tr>
        <th colSpan={4} scope="rowgroup">
          <button
            className="w-full rounded-lg bg-gold-50 px-2 py-2 text-left font-semibold"
            aria-expanded={expanded}
            onClick={() => toggle(!expanded)}
          >
            <span aria-hidden="true">{expanded ? "▾" : "▸"}</span> {title}{" "}
            <span className="ml-1 font-normal text-stone-600">
              {rows.length}
            </span>
          </button>
        </th>
      </tr>
      {expanded &&
        rows.map(({ index, task: t, finished }) => (
          <tr
            key={index}
            className="border-b border-stone-100 hover:bg-stone-50"
          >
            <td className="w-9 px-2">
              {!t.skipped && (
                <input
                  type="checkbox"
                  aria-label={t.name}
                  disabled={busy || (finished && !t.done)}
                  checked={finished}
                  className="size-4 cursor-pointer accent-navy-900"
                  onChange={() => update(index, { done: !t.done })}
                />
              )}
            </td>
            <td className="pr-3">
              <div className="flex items-center gap-2">
                {t.skipped ? (
                  <>
                    <span className="flex-1 py-3">{t.name}</span>
                    <button
                      disabled={busy}
                      className="minor"
                      onClick={() => update(index, { skipped: false })}
                    >
                      Gjenopprett
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      className={
                        "min-w-36 flex-1 py-2.5 text-left hover:underline wrap-anywhere " +
                        (finished
                          ? "text-stone-500 line-through"
                          : "font-medium")
                      }
                      disabled={busy}
                      onClick={() => open(index)}
                    >
                      {t.name}
                      {t.priority && (
                        <span className="ml-2 text-xs text-gold-800">
                          Høy prioritet
                        </span>
                      )}
                      {t.note && (
                        <span className="block text-xs font-normal text-stone-600">
                          {t.note}
                        </span>
                      )}
                    </button>
                    {finished && !t.done && <small>Automatisk</small>}
                    {t.rule && (
                      <button
                        className="minor"
                        onClick={() => go(destinations[t.rule!])}
                      >
                        Åpne →
                      </button>
                    )}
                  </>
                )}
              </div>
            </td>
            <td
              className={
                !finished && !t.skipped && t.due && t.due < todayISO
                  ? "text-red-800"
                  : ""
              }
            >
              <TaskDate
                task={t}
                disabled={busy || !!t.skipped}
                change={(due) =>
                  update(index, { due, relative: false, id: taskId(t) })
                }
              />
            </td>
            <td className="max-w-44 wrap-anywhere">{t.responsible || "—"}</td>
          </tr>
        ))}
    </tbody>
  );
}
