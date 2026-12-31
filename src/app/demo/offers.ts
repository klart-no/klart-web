import { catalog } from "./catalog.ts";
export type Offer = {
  slug: string;
  day: string;
  index: number;
  booked: boolean;
};
export function validDay(day: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().slice(0, 10) === day
  );
}
export function resolveOffer(o: Offer) {
  const supplier = catalog.find((s) => s.slug === o?.slug);
  const pack = Number.isInteger(o?.index)
    ? supplier?.packages[o.index]
    : undefined;
  if (!supplier || !pack || !validDay(o.day) || typeof o.booked !== "boolean")
    return null;
  return { supplier, pack };
}
export function sameOffer(a: Offer, b: Offer) {
  return a.day === b.day && a.slug === b.slug && a.index === b.index;
}
export function reserved(rows: Offer[], offer: Offer) {
  const kind = resolveOffer(offer)?.supplier.kind;
  return rows.some(
    (r) =>
      r.day === offer.day &&
      r.booked &&
      resolveOffer(r)?.supplier.kind === kind,
  );
}
export function change(
  rows: Offer[],
  action: "add" | "book" | "remove" | "cancel",
  offer: Offer,
  today: string,
) {
  if (!resolveOffer(offer)) return rows;
  const existing = rows.find((r) => sameOffer(r, offer));
  if (action === "remove")
    return rows.filter((r) => r.booked || !sameOffer(r, offer));
  if (action === "cancel")
    return rows.map((r) => (sameOffer(r, offer) ? { ...r, booked: false } : r));
  if (offer.day < today || reserved(rows, offer)) return rows;
  if (action === "add" && !existing)
    return [...rows, { ...offer, booked: false }];
  if (action === "book" && existing)
    return rows.map((r) => (sameOffer(r, offer) ? { ...r, booked: true } : r));
  return rows;
}
