import type { Wedding, Cost } from "./wedding";
import { category, quotes, price, priced, expired } from "./budget.ts";

export const coreSuppliers = [
  "venue",
  "photographer",
  "dj",
  "catering",
  "hair",
  "makeup",
  "flowers",
];
export const bookingTasks: Record<string, string> = {
  "Velg lokale": "venue",
  "Finn fotograf": "photographer",
  "Bestill DJ eller musikere": "dj",
  "Bestill catering eller buffet": "catering",
  "Bestill hårstylist": "hair",
  "Bestill sminkør": "makeup",
  "Bekreft toastmaster": "toast",
};
export function supplierRows(costs: Cost[], skipped: string[] = [], n = 0) {
  const kinds = new Set([
    ...coreSuppliers,
    ...costs.filter((c) => quotes(c).length).map(category),
  ]);
  return [...kinds].map((kind) => {
    const posts = costs.flatMap((c, index) =>
      category(c) === kind ? [{ c, index }] : [],
    );
    const list = posts.flatMap(({ c, index }) =>
      quotes(c).map((q) => ({ q, index })),
    );
    const booked = list.filter((x) => x.q.status === "booked");
    const offers = list.filter((x) => x.q.status === "quoted" && !expired(x.q));
    const omitted = !list.length && skipped.includes(kind);
    const status = booked.length
      ? "Bestilt"
      : offers.length
        ? offers.length + " tilbud"
        : list.some((x) => x.q.status === "asked")
          ? "Kontaktet"
          : list.length
            ? "Lagret"
            : omitted
              ? "Ikke aktuelt"
              : "Ikke valgt";
    const total =
      booked.length && booked.every((x) => priced(x.q))
        ? booked.reduce((s, x) => s + price(x.q, n), 0)
        : null;
    return { kind, posts, list, booked, offers, omitted, status, total };
  });
}
export function starterCosts(bookings: string[], venue: string): Cost[] {
  return bookings.map((kind) => ({
    kind,
    name: (
      {
        dj: "DJ",
        venue: "Lokale",
        photographer: "Fotograf",
        catering: "Catering",
        hair: "Hårstylist",
        makeup: "Sminkør",
        flowers: "Blomster og pynt",
      } as Record<string, string>
    )[kind],
    fixed: 0,
    per: 0,
    quotes: [
      {
        id: crypto.randomUUID(),
        name: kind === "venue" && venue ? venue : "Navn ikke oppgitt",
        status: "booked",
        phone: "",
        email: "",
        notes: "",
        fixed: 0,
        per: 0,
        extra: 0,
      },
    ],
  }));
}
export function alreadyPlanned(w: Wedding, name: string) {
  if (name === "Sett bryllupsdato") return !!w.event_date;
  if (name === "Sett totalbudsjett") return w.budget > 0;
  if (name === "Sett svarfrist (RSVP)") return !!w.deadline;
  if (name === "Registrer antall gjester") return !!w.estimate;
  const kind = bookingTasks[name];
  return (
    !!kind &&
    w.costs.some(
      (c) =>
        (category(c) === kind || (kind === "dj" && category(c) === "music")) &&
        quotes(c).some((q) => q.status === "booked"),
    )
  );
}
