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
  photo?: string;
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
export type Guest = {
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
        done: t.name === "Velg lokale",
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
export type Slot = { time: string; title: string };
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
export function chairsFor(w: Wedding, g: Guest): Chair[] {
  if (!w.show_seats) return [];
  return (w.seating?.items || []).flatMap((t) =>
    t.places.flatMap((pid, i) => {
      const person = Array.from(
        { length: g.attending || 0 },
        (_, j) => g.id + "-" + (g.members?.[j]?.slot ?? j),
      ).indexOf(pid);
      return person >= 0 ? [{ person, table: t.label, seat: i + 1 }] : [];
    }),
  );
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

export function scheduleTasks(
  date: string,
  deadline: string | null,
  start = today(),
): Task[] {
  const steps: [number, string, Task["rule"]?][] = [
    [-450, "Sett bryllupsdato"],
    [-425, "Velg tematikk"],
    [-424, "Avklar seremonitype"],
    [-420, "Sett totalbudsjett"],
    [-410, "Kontakt kirken og bestill vielsesdato"],
    [-400, "Finn prest eller vigsler"],
    [-365, "Velg lokale"],
    [-300, "Finn fotograf"],
    [-270, "Bestill DJ eller musikere"],
    [-240, "Avklar meny og catering"],
    [-210, "Send hold av datoen"],
    [-180, "Bestill brudekjole"],
    [-160, "Bestill smoking"],
    [-120, "Bestill ringer"],
    [-70, "Kjøp hæler"],
    [-60, "Kjøp veske"],
    [-45, "Bestill annet tilbehør"],
    [-150, "Avklar transport og overnatting"],
    [-155, "Sett svarfrist (RSVP)"],
    [-145, "Velg utsendelsesdato"],
    [-142, "Registrer antall gjester"],
    [-120, "Utform invitasjonen", "design"],
    [-90, "Send invitasjoner", "sent"],
    [-49, "Følg opp manglende svar", "responses"],
    [-100, "Bekreft toastmaster"],
    [-65, "Planlegg kreative innslag"],
    [-42, "Lag detaljplan"],
    [-30, "Fyll ut kjøreplan"],
    [-35, "Lag program for dagen", "program"],
    [-28, "Bekreft antall middagsgjester"],
    [-21, "Ferdigstill bordplanen", "chairs"],
    [-14, "Registrer allergier og matbehov"],
    [-55, "Fordel ansvar"],
    [-40, "Lag transportplan"],
    [-38, "Avklar lyd"],
    [-37, "Avklar lys"],
    [-210, "Bestill sminkør"],
    [-209, "Bestill hårstylist"],
    [-170, "Bestill catering eller buffet"],
    [-7, "Bekreft tider med leverandørene"],
    [-3, "Skriv ut QR-koder til fotoalbumet"],
    [-1, "Del oppdatert serveringsliste", "kitchen"],
    [0, "Sjekk kontaktpersoner og kjøreplan"],
    [14, "Send takkekort og del bilder"],
  ];
  return steps.map(([offset, name, rule]) => {
    if (!date)
      return {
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
      name,
      category: groupFor({ name, rule, done: false }),
      done: false,
      rule,
      due: due < start ? start : due,
      relative: true,
    };
  });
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
    const match = schedule.find(
      (item) => item.name === t.name || (item.rule && item.rule === t.rule),
    );
    return match ? { ...t, due: match.due } : t;
  });
}
