export type Cost = {
  kind?: string;
  supplier?: string;
  booked?: boolean;
  name: string;
  fixed: number;
  per: number;
};
export type Task = { name: string; done: boolean };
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
      tasks: [
        { name: "Velg lokale", done: true },
        { name: "Send invitasjoner", done: false },
        { name: "Bestill fotograf", done: false },
      ],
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
      const person = Number(pid.slice(g.id.length + 1));
      return pid.startsWith(g.id + "-") &&
        person >= 0 &&
        person < (g.attending || 0)
        ? [{ person, table: t.label, seat: i + 1 }]
        : [];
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
                ...(positions.get(g.id + "-" + i) || {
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
