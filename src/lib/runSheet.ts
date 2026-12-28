import type { Wedding } from "./wedding";
import { quotes, category, categories } from "./budget.ts";

// Existing rows have three supplier entries and a final private program entry.
export const defaultColumns = ["Fotograf", "Lyd og lys", "DJ"];
export const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
export function dayOrder(a: string, b: string) {
  return Number(a < "06:00") - Number(b < "06:00") || a.localeCompare(b);
}
export function scheduleEvents(w: Wedding) {
  const events = new Map<string, string[]>();
  function add(time: string | undefined, label: string) {
    if (!time || !clock.test(time)) return;
    events.set(time, [...(events.get(time) || []), label]);
  }
  for (const slot of w.program || [])
    add(slot.time, "Gjesteprogram · " + slot.title);
  for (const c of w.costs)
    for (const q of quotes(c)) {
      if (q.status !== "booked") continue;
      const name = categories[category(c)] + " · " + q.name;
      add(q.arrival, name + " møter");
      add(q.departure, name + " avslutter");
    }
  return events;
}
export function changeColumn(
  rows: Record<string, string[]>,
  index: number,
  remove: boolean,
) {
  return Object.fromEntries(
    Object.entries(rows).map(([time, values]) => {
      if (!clock.test(time)) return [time, values];
      const row = [...values];
      if (remove) row.splice(index, 1);
      else row.splice(index, 0, "");
      return [time, row];
    }),
  );
}
