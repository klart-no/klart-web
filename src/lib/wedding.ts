/** Wedding data contracts and pure planning rules. Keep readers compatible with older JSON stored in Supabase. */
import { taskTemplates, type TaskId } from "./taskCatalog.ts";
import type { GuestLanguage } from "../i18n/languages.ts";
export type { TaskId } from "./taskCatalog.ts";
export type Cost = {
  target?: number;
  quotes?: import("./budget").Quote[];
  kind?: string;
  subcategory?: string;
  supplier?: string;
  booked?: boolean;
  name: string;
  fixed: number;
  per: number;
};
export const taskGroups = [
  "Grunnleggende",
  "Invitasjon",
  "Program",
  "Logistikk",
  "Booking",
  "Bestillinger",
];
export function groupFor(t: Task) {
  if (t.category) return t.category;
  if (/fordel ansvar|avklar lyd|avklar lys/i.test(t.name)) return "Logistikk";
  if (/detaljplan|kreative innslag/i.test(t.name)) return "Program";
  if (/utsendelsesdato|antall gjester|RSVP/i.test(t.name)) return "Invitasjon";
  if (/hæler|veske|tilbehør/i.test(t.name)) return "Bestillinger";
  if (t.rule === "program" || /program|toastmaster|kjøreplan/i.test(t.name))
    return "Program";
  if (
    t.rule === "chairs" ||
    t.rule === "kitchen" ||
    /transport|bordplan|QR-kod|leverandør/i.test(t.name)
  )
    return "Logistikk";
  if (
    t.rule ||
    /invitas|svar|hold av|middagsgjester|matbehov|takkekort/i.test(t.name)
  )
    return "Invitasjon";
  if (/lokale|fotograf|catering|DJ|stylist|sminkør/i.test(t.name))
    return "Booking";
  if (/antrekk|ringer|kjole|smoking/i.test(t.name)) return "Bestillinger";
  return "Grunnleggende";
}
export type Task = {
  skipped?: boolean;
  id?: TaskId | null;
  category?: string;
  name: string;
  done: boolean;
  due?: string;
  responsible?: string;
  note?: string;
  priority?: boolean;
  relative?: boolean;
  rule?: "design" | "sent" | "responses" | "program" | "chairs" | "kitchen";
};
export type Design = {
  headingEn?: string;
  greetingEn?: string;
  detailsEn?: string;
  photo?: string;
  frame?: string;
  theme?: string;
  heading?: string;
  time?: string;
  details?: string;
  accent?: string;
  modern?: boolean;
};
export type Wedding = {
  skipped_suppliers?: string[];
  run_sheet?: Record<string, string[]>;
  owner_id?: string;
  revision?: number;
  program?: Slot[];
  region?: string;
  estimate?: number | null;
  show_seats?: boolean;
  kitchen_token?: string | null;
  kitchen_until?: string | null;
  invitation?: Design;
  album_until?: string | null;
  album_closed?: boolean;
  album_token?: string | null;
  seating?: import("./floor").Room | null;
  couple: string;
  event_date: string;
  venue: string;
  deadline: string | null;
  greeting: string;
  budget: number;
  costs: Cost[];
  tasks: Task[];
};
// Date inputs use an empty string while Postgres stores an undecided date as null.
export function fromRow(row: Wedding) {
  return { ...row, event_date: row.event_date ?? "" };
}

export type Guest = {
  language?: GuestLanguage;
  invitation_no?: number | null;
  replied_at?: string | null;
  revision?: number;
  members?: Member[];
  message?: string;
  email?: string;
  circle?: string;
  phone?: string;
  sent_at?: string | null;
  reminded_at?: string | null;
  id: string;
  guest_name: string;
  token: string;
  seats: number;
  attending: number | null;
  note: string;
};
/** What the couple can do with one guest. "edit" changes name, seats, reply and note by hand. */
export type GuestAction = "add" | "remove" | "renew" | "edit" | "delivery";
export type Invite = Pick<
  Wedding,
  "couple" | "event_date" | "venue" | "greeting" | "invitation"
> &
  Pick<Guest, "guest_name" | "attending" | "seats" | "note"> & {
    deadline: string;
    revision?: number;
    members?: Member[];
    program?: Slot[];
    chairs?: Chair[];
    closed: boolean;
  };
export function today() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Oslo" });
}
export function totals(guests: Guest[]) {
  const invited = guests.reduce((n, g) => n + g.seats, 0);
  const yes = guests.reduce((n, g) => n + (g.attending ?? 0), 0);
  const pending = guests.reduce(
    (n, g) => n + (g.attending === null ? g.seats : 0),
    0,
  );
  return { invited, yes, pending, no: invited - yes - pending };
}
export const demoKey = "nordic-wedding-demo-v1";
export type Plan = { wedding: Wedding; guests: Guest[] };
export function demoPlan(): Plan {
  const year = new Date().getFullYear() + 1;
  return {
    wedding: {
      couple: "Emilie & Alexander",
      event_date: year + "-08-14",
      deadline: year + "-06-01",
      venue: "Stavanger",
      budget: 180000,
      greeting: "Vi gleder oss til å feire dagen sammen med deg!",
      costs: [
        { name: "Lokale", fixed: 35000, per: 0 },
        { name: "Middag", fixed: 0, per: 950 },
      ],
      tasks: scheduleTasks(year + "-08-14", year + "-06-01").map((t) => ({
        ...t,
        done: t.id === "venue",
      })),
    },
    guests: ["Nora & Elias", "Maja", "Andreas", "Sofie & Emma"].map(
      (guest_name, i) => ({
        guest_name,
        id: crypto.randomUUID(),
        token: crypto.randomUUID(),
        seats: [2, 1, 1, 2][i],
        attending: [2, null, 0, null][i],
        note: "",
      }),
    ),
  };
}
export type Member = {
  slot?: string;
  name: string;
  allergy: string;
  diet: string;
  consent: boolean;
};
export type Slot = { titleEn?: string; time: string; title: string };
export type Chair = { person: number; table: string; seat: number };
export function readMembers(data: FormData, count: number): Member[] {
  return Array.from({ length: count }, (_, i) => {
    const at = (key: string) => String(data.get(key + i) ?? "").trim();
    return {
      ...(at("slot") ? { slot: at("slot") } : {}),
      name: at("person"),
      allergy: at("allergy"),
      diet: at("diet"),
      consent: data.has("consent" + i),
    };
  });
}
/** Only the public RSVP uses a shared confirmation. Keep the dietary flags per person. */
export function readRsvpMembers(
  data: FormData,
  count: number,
): Member[] | null {
  if (count > 0 && data.get("householdConsent") !== "yes") return null;
  return readMembers(data, count).map((member) => ({
    ...member,
    consent: Boolean(member.allergy || member.diet),
  }));
}
export function validMembers(value: unknown, count: number): value is Member[] {
  return (
    Array.isArray(value) &&
    value.length === count &&
    value.every(
      (m) =>
        m &&
        (m.slot === undefined ||
          (typeof m.slot === "string" && m.slot.length <= 36)) &&
        typeof m.name === "string" &&
        m.name.trim() &&
        m.name.length <= 100 &&
        typeof m.allergy === "string" &&
        m.allergy.length <= 250 &&
        typeof m.diet === "string" &&
        m.diet.length <= 250 &&
        typeof m.consent === "boolean" &&
        (!(m.allergy || m.diet) || m.consent),
    )
  );
}
/** Build once per room. Slot IDs survive a household changing RSVP order. */
export function chairIndex(seating: Wedding["seating"]) {
  const index = new Map<
    string,
    { table: string; seat: number; order: number }
  >();
  let order = 0;
  for (const table of seating?.items ?? []) {
    table.places.forEach((id, i) => {
      if (id && !index.has(id))
        index.set(id, { table: table.label, seat: i + 1, order: order++ });
    });
  }
  return index;
}
export function chairsFor(
  w: Wedding,
  g: Guest,
  index = chairIndex(w.seating),
): Chair[] {
  if (!w.show_seats) return [];
  const found = [];
  for (let person = 0; person < (g.attending ?? 0); person++) {
    const place = index.get(g.id + "-" + (g.members?.[person]?.slot ?? person));
    if (place) found.push({ ...place, person });
  }
  return found
    .sort((a, b) => a.order - b.order)
    .map(({ person, table, seat }) => ({ person, table, seat }));
}
export function meals(rows: Guest[], seating: Wedding["seating"]) {
  const positions = new Map<string, { place: string; spot: string }>();
  for (const [n, item] of (seating?.items || []).entries())
    item.places.forEach((id, i) => {
      if (id)
        positions.set(id, {
          place: item.label + " · plass " + (i + 1),
          spot: n + "-" + i,
        });
    });
  return rows
    .flatMap((g) =>
      (g.members || []).slice(0, g.attending || 0).flatMap((m, i) =>
        m?.consent === true && (m.allergy || m.diet)
          ? [
              {
                name: String(m.name),
                allergy: String(m.allergy || ""),
                diet: String(m.diet || ""),
                ...(positions.get(g.id + "-" + (m.slot ?? i)) || {
                  place: "Mangler plass",
                  spot: "",
                }),
              },
            ]
          : [],
      ),
    )
    .sort((a, b) => a.place.localeCompare(b.place, "nb", { numeric: true }));
}

// Strip all identifiers, private labels and occupants before sharing geometry.
export function serviceMap(room: Wedding["seating"]) {
  if (!room) return null;
  return {
    width: room.width,
    height: room.height,
    items: room.items.map(({ kind, x, y, width, height, angle, places }) => ({
      kind,
      x,
      y,
      width,
      height,
      angle,
      count: places.length,
    })),
  };
}

// Summary keys only. Keep the original wording in the guest's row.
export function allergyLabels(text: string) {
  const labels = new Set<string>();
  for (const part of text.split(/[,;\n]/)) {
    const key = part
      .normalize("NFC")
      .trim()
      .replace(/\s+/g, " ")
      .toLocaleLowerCase("nb-NO");
    if (!key) continue;
    labels.add(
      key === "lactose"
        ? "Laktose"
        : key[0].toLocaleUpperCase("nb-NO") + key.slice(1),
    );
  }
  return [...labels];
}
export function allergySummary(food: { allergy: string }[]) {
  const counts = new Map<string, number>();
  for (const guest of food) {
    for (const label of allergyLabels(guest.allergy))
      counts.set(label, (counts.get(label) || 0) + 1);
  }
  return [...counts].sort(
    ([a, n], [b, m]) => m - n || a.localeCompare(b, "nb"),
  );
}

// Match the database trigger in the offline demo. Never reuse a named chair on an ambiguous change.
// Attendees come first for seating and catering. A decline clears all food data.
export function keepInvitees(
  before: Pick<Guest, "members" | "seats">,
  attendees: Member[],
  seats = before.seats,
) {
  const rest = (before.members || []).flatMap((m, i) => {
    const slot = m.slot ?? String(i);
    if (
      !m.name.trim() ||
      attendees.some(
        (p) =>
          p.slot === slot ||
          (p.slot === undefined &&
            p.name.trim().toLowerCase() === m.name.trim().toLowerCase()),
      )
    )
      return [];
    return [{ slot, name: m.name, allergy: "", diet: "", consent: false }];
  });
  return [
    ...attendees,
    ...rest.slice(0, Math.max(0, seats - attendees.length)),
  ];
}
export function preservePeople(before: Guest, next: Member[]) {
  const old = before.members || [];
  const key = (m: Member) => m.name.trim().toLowerCase();
  const used = new Set<string>();
  return next.map((m, i) => {
    const matches = old
      .map((p, j) => (key(m) && key(p) === key(m) ? j : -1))
      .filter((j) => j >= 0);
    // Trust a submitted slot only when it belongs to this household and the name still matches.
    const hint = matches.find((j) => (old[j].slot ?? String(j)) === m.slot);
    const sameCount = old.length === next.length;
    const found =
      hint ??
      (matches.length === 1 &&
      next.filter((n) => key(n) === key(m)).length === 1
        ? matches[0]
        : sameCount && matches.includes(i)
          ? i
          : -1);
    const slot =
      found >= 0
        ? (old[found].slot ?? String(found))
        : !old.length && before.attending !== 0
          ? String(i)
          : old[i] && !old[i].name
            ? (old[i].slot ?? String(i))
            : crypto.randomUUID();
    if (used.has(slot)) throw Error("Velg ulike personer.");
    used.add(slot);
    return { ...m, slot };
  });
}

// Older plans only have labels and, for some tasks, an automation rule.
// A new custom task explicitly stores null to avoid acquiring a rule by name.
export function taskId(
  task: Pick<Task, "id" | "name" | "rule">,
): TaskId | null {
  if (task.id !== undefined) return task.id;
  return (
    taskTemplates.find((t) =>
      task.rule ? t.rule === task.rule : t.name === task.name,
    )?.id ?? null
  );
}
export function scheduleTasks(
  date: string,
  deadline: string | null,
  start = today(),
): Task[] {
  const tasks: Task[] = taskTemplates.map(({ id, offset, name, rule }) => {
    if (!date)
      return {
        id,
        name,
        category: groupFor({ name, rule, done: false }),
        done: false,
        rule,
        relative: true,
      };
    const base =
      deadline && (rule === "responses" || rule === "sent" || rule === "design")
        ? deadline
        : date;
    const days =
      base === date
        ? offset
        : rule === "responses"
          ? -7
          : rule === "sent"
            ? -45
            : -60;
    const due = new Date(Date.parse(base) + days * 86400000)
      .toISOString()
      .slice(0, 10);
    return {
      id,
      name,
      category: groupFor({ name, rule, done: false }),
      done: false,
      rule,
      due,
      relative: true,
    };
  });
  // Spread missed milestones over the first three weeks of a new plan.
  // Keep upcoming deadlines intact and finish before the next milestone.
  const early = tasks
    .filter((t) => t.due && t.due < start)
    .sort((a, b) => a.due!.localeCompare(b.due!));
  if (early.length) {
    const next =
      [date, deadline, ...tasks.map((t) => t.due)]
        .filter((d): d is string => !!d && d >= start)
        .sort()[0] || start;
    const span = Math.max(
      0,
      Math.min(
        21,
        (early.length - 1) * 2,
        (Date.parse(next) - Date.parse(start)) / 86400000 - 1,
      ),
    );
    early.forEach((t, i) => {
      const offset = Math.round((span * i) / Math.max(1, early.length - 1));
      t.due = new Date(Date.parse(start) + offset * 86400000)
        .toISOString()
        .slice(0, 10);
    });
  }
  return tasks;
}
export function taskDone(
  t: Task,
  w: Wedding,
  guests: Guest[],
  unseated: number,
) {
  if (t.done) return true;
  switch (t.rule) {
    case "design":
      return !!w.invitation && Object.keys(w.invitation).length > 0;
    case "sent":
      return (
        guests.length > 0 &&
        guests.every((g) => !!g.sent_at || g.attending !== null)
      );
    case "responses":
      return guests.length > 0 && guests.every((g) => g.attending !== null);
    case "program":
      return !!w.program?.length;
    case "chairs":
      return guests.some((g) => !!g.attending) && !unseated;
    case "kitchen":
      return (
        !!w.kitchen_token &&
        !!w.kitchen_until &&
        Date.parse(w.kitchen_until) > Date.now()
      );
    default:
      return false;
  }
}

// Only move open deadlines still linked to the original schedule.
export function rescheduleTasks(
  w: Wedding,
  date: string,
  deadline: string | null,
) {
  if (w.event_date === date && w.deadline === deadline) return w.tasks;
  const schedule = scheduleTasks(date, deadline);
  return w.tasks.map((t) => {
    if (!t.relative || t.done) return t;
    const id = taskId(t);
    const match = schedule.find((item) => item.id === id);
    return match ? { ...t, due: match.due } : t;
  });
}
