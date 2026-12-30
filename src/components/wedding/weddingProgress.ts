/** One calculation for dashboard totals, task progress and due dates. Original indexes address saved tasks. */
import { people } from "@/lib/floor";

import { alreadyPlanned, bookingKind, supplierRows } from "@/lib/planning";
import {
  taskDone,
  today,
  totals,
  type Guest,
  type Wedding,
} from "@/lib/wedding";
export function weddingProgress(w: Wedding, guests: Guest[]) {
  const suppliers = supplierRows(w.costs, w.skipped_suppliers);
  const relevant = suppliers.filter((r) => !r.omitted);
  const booked = relevant.filter((r) => r.booked.length);
  const missing = booked.filter((r) => r.total === null);
  const { invited, yes, no, pending } = totals(guests);
  const forecast = Math.max(yes, w.estimate || yes + pending);
  const days = Math.round(
    (Date.parse(w.event_date) - Date.parse(today())) / 86400000,
  );
  const roster = people(guests);
  const seated = new Set(w.seating?.items.flatMap((t) => t.places));
  const unseated = roster.filter((p) => !seated.has(p.id)).length;
  const entries = w.tasks
    .map((task, index) => ({
      task,
      index,
      finished: taskDone(task, w, guests, unseated) || alreadyPlanned(w, task),
    }))
    .filter(
      ({ task }) =>
        !task.skipped &&
        !suppliers.some((row) => row.omitted && row.kind === bookingKind(task)),
    )
    .sort(
      (a, b) =>
        Number(a.finished) - Number(b.finished) ||
        (a.task.due || "9999").localeCompare(b.task.due || "9999") ||
        Number(!!b.task.priority) - Number(!!a.task.priority),
    );
  const complete = entries.filter((e) => e.finished).length;
  const progress = entries.length
    ? Math.round((100 * complete) / entries.length)
    : 0;
  const dueSoon = entries.filter(
    (e) =>
      !e.finished &&
      e.task.due &&
      Date.parse(e.task.due) <= Date.parse(today()) + 7 * 86400000,
  );
  return {
    invited,
    yes,
    no,
    pending,
    forecast,
    days,
    entries,
    complete,
    progress,
    dueSoon,
    unseated,
    missing,
    relevant,
    booked,
  };
}
