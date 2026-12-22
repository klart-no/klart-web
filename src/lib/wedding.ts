export type Cost = { name: string; fixed: number; per: number };
export type Task = { name: string; done: boolean };
export type Design = {
  theme?: string;
  heading?: string;
  time?: string;
  details?: string;
  accent?: string;
  modern?: boolean;
};
export type Wedding = {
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
  id: string;
  guest_name: string;
  token: string;
  seats: number;
  attending: number | null;
  note: string;
};
/** What the couple can do with one guest. "edit" changes name, seats, reply and note by hand. */
export type GuestAction = "add" | "remove" | "renew" | "edit";
export type Invite = Pick<
  Wedding,
  "couple" | "event_date" | "venue" | "greeting" | "invitation"
> &
  Pick<Guest, "guest_name" | "attending" | "seats" | "note"> & {
    deadline: string;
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
