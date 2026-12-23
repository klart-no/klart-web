import type { Cost } from "./wedding";
export type Quote = {
  id: string;
  name: string;
  email: string;
  phone: string;
  notes: string;
  status: "saved" | "asked" | "quoted" | "booked";
  fixed: number;
  per: number;
  extra: number;
  source?: string;
  confirmedFree?: boolean;
};
export const categories: Record<string, string> = {
  venue: "Lokale",
  catering: "Mat og drikke",
  dj: "DJ",
  photographer: "Fotograf",
  rental: "Utstyr",
  flowers: "Blomster og pynt",
  outfit: "Antrekk",
  transport: "Transport",
  other: "Annet",
};
export const stages = {
  saved: "Lagret",
  asked: "Kontaktet",
  quoted: "Tilbud mottatt",
  booked: "Bestilt",
};
export function category(c: Cost) {
  return (
    c.kind ||
    (/lokale/i.test(c.name)
      ? "venue"
      : /middag|catering|mat og drikke/i.test(c.name)
        ? "catering"
        : /fotograf/i.test(c.name)
          ? "photographer"
          : /\bdj\b/i.test(c.name)
            ? "dj"
            : "other")
  );
}
export function quotes(c: Cost): Quote[] {
  if (c.quotes) return c.quotes;
  return c.supplier || c.booked
    ? [
        {
          id: "original",
          name: c.supplier || "Tidligere bestilling",
          email: "",
          phone: "",
          notes: "",
          status: c.booked ? "booked" : "saved",
          fixed: c.fixed,
          per: c.per,
          extra: 0,
        },
      ]
    : [];
}
// Missing amounts must never silently replace an estimate with zero.
export function priced(q: Quote) {
  return q.fixed > 0 || q.per > 0 || q.extra > 0 || q.confirmedFree === true;
}
export function effective(c: Cost) {
  const chosen = quotes(c).find((q) => q.status === "booked");
  if (chosen && !priced(chosen))
    return { ...c, supplier: chosen.name, booked: false };
  return chosen
    ? {
        ...c,
        booked: true,
        supplier: chosen.name,
        fixed: chosen.fixed + chosen.extra,
        per: chosen.per,
      }
    : c;
}
export function updateQuote(c: Cost, q: Quote): Cost {
  if (q.status === "booked" && !priced(q))
    throw Error("Bekreft at avtalen er gratis eller oppgi pris.");
  const list = quotes(c)
    .filter((v) => v.id !== q.id)
    .map((v) =>
      q.status === "booked" && v.status === "booked"
        ? { ...v, status: "quoted" as const }
        : v,
    );
  return { ...c, supplier: "", booked: false, quotes: [...list, q] };
}
export function price(q: Quote, n: number) {
  return q.fixed + q.extra + n * q.per;
}
export function amount(c: Cost, n: number) {
  const v = effective(c);
  return v.fixed + v.per * n;
}
export function savings(c: Cost, n: number) {
  const base = amount(c, n);
  return quotes(c).reduce(
    (best, q) =>
      q.status === "quoted" && price(q, n) > 0
        ? Math.max(best, base - price(q, n))
        : best,
    0,
  );
}
export function totalsFor(costs: Cost[], n: number) {
  const total = costs.reduce((s, c) => s + amount(c, n), 0);
  const booked = costs.reduce(
    (s, c) => s + (effective(c).booked ? amount(c, n) : 0),
    0,
  );
  const possible = costs.reduce((s, c) => s + savings(c, n), 0);
  return { total, booked, possible };
}
