/** Single source for cost totals, package extras and savings. An unpriced booking keeps its estimate. */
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
  arrival?: string;
  departure?: string;
  confirmedFree?: boolean;
  validUntil?: string;
  excluded?: string;
  outside?: string;
  capacity?: number;
  supplements?: { name: string; fixed: number; per: number }[];
  verified?: boolean;
};
export const categories: Record<string, string> = {
  venue: "Lokale",
  catering: "Mat og drikke · pakker",
  food: "Mat",
  drinks: "Drikke",
  hair: "Hårstylist",
  makeup: "Sminkør",
  music: "Musikere",
  video: "Videograf",
  toast: "Toastmaster",
  sound: "Lyd og lys",
  cake: "Bryllupskake",
  ceremony: "Vielse",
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
      : /middag|dessert|forrett/i.test(c.name)
        ? "food"
        : /catering|mat og drikke/i.test(c.name)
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
export function fullRate(q: Quote) {
  return (q.supplements || []).reduce(
    (v, s) => ({ fixed: v.fixed + s.fixed, per: v.per + s.per }),
    { fixed: q.fixed + q.extra, per: q.per },
  );
}
export function crossover(a: Quote, b: Quote) {
  const x = fullRate(a),
    y = fullRate(b);
  if (x.per === y.per) return null;
  const guests = (y.fixed - x.fixed) / (x.per - y.per);
  return guests > 0 ? guests : null;
}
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
        ...fullRate(chosen),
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
  const rate = fullRate(q);
  return rate.fixed + n * rate.per;
}
export function amount(c: Cost, n: number) {
  const v = effective(c);
  return v.fixed + v.per * n;
}
export function expired(q: Quote) {
  return (
    !!q.validUntil &&
    q.validUntil <
      new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Oslo" })
  );
}
export function savings(c: Cost, n: number) {
  const base = amount(c, n);
  return quotes(c).reduce(
    (best, q) =>
      q.status === "quoted" &&
      !expired(q) &&
      (!q.validUntil || q.verified) &&
      (!["venue", "food", "drinks", "catering"].includes(category(c)) ||
        q.verified) &&
      (!q.capacity || n <= q.capacity) &&
      price(q, n) > 0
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

// Hidden optional fields must survive a quick edit. Only the selected price inputs are submitted.
export function readExpense(
  form: FormData,
  name: string,
  current?: Cost,
): Cost {
  const value = (field: string) => String(form.get(field) ?? "").trim();
  const rates = {
    name,
    fixed: Number(value("fixed")),
    per: Number(value("per")),
  };
  const kind = value("kind") || category(current ?? rates);
  return {
    ...current,
    ...rates,
    kind,
    subcategory: form.has("subcategory")
      ? value("subcategory")
      : current && category(current) === kind
        ? current.subcategory
        : undefined,
    target: form.has("target")
      ? value("target")
        ? Number(value("target"))
        : undefined
      : current?.target,
  };
}
