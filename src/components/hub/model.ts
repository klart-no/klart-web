import { type Kind, supplierTypes } from "../../lib/supplier.ts";

export type Asset = { path: string; group: string; url?: string };
export type Listing = {
  id: string;
  owner_user_id: string;
  kind: Kind;
  status: "pending" | "draft" | "published" | "rejected";
  slug: string;
  name: string;
  region: string;
  about: string;
  contact_email: string;
  price_min: number;
  price_max: number;
  updated_at: string;
  details: Record<string, unknown>;
  listing_busy_dates: { date: string; source: string }[];
};
export function assets(row: Listing): Asset[] {
  const files = row.details?.media;
  if (!Array.isArray(files)) return [];
  const prefix = row.owner_user_id + "/" + row.id + "/";
  return files
    .filter(
      (f) =>
        typeof f?.path === "string" &&
        f.path.startsWith(prefix) &&
        /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(
          f.path.slice(prefix.length).split(".")[0],
        ) &&
        (f.group === "video"
          ? /^[a-f0-9-]+\.(mp4|mov|webm)$/
          : /^[a-f0-9-]+\.(jpg|webp|png|avif)$/
        ).test(f.path.slice(prefix.length)) &&
        ["profile", "gallery", "video"].includes(f.group),
    )
    .slice(0, 157)
    .map(({ path, group }) => ({ path, group }));
}
export function str(v: unknown) {
  return typeof v === "string" ? v : "";
}
export function tags(v: unknown) {
  return Array.isArray(v) ? v.map(str).filter(Boolean) : [];
}
export function packages(v: unknown) {
  return Array.isArray(v)
    ? v.slice(0, 5).map((p) => ({
        name: str(p?.name),
        price: str(p?.price),
        includes: str(p?.includes),
      }))
    : [];
}
export function link(v: unknown) {
  try {
    const u = new URL(str(v));
    return u.protocol === "https:" && !u.username && !u.password
      ? u.href
      : null;
  } catch {
    return null;
  }
}
export const section = (kind: Kind) => supplierTypes[kind].path;
export function matches(
  row: Listing,
  s: {
    region?: string;
    maxPrice?: number;
    date?: string;
    service?: string;
    style?: string;
  },
) {
  return (
    (!s.region ||
      row.region === s.region ||
      str(row.details.travel).startsWith("Hele Norge")) &&
    (!s.maxPrice || row.price_min <= s.maxPrice) &&
    (!s.date || !row.listing_busy_dates.some((d) => d.date === s.date)) &&
    (!s.service ||
      row.details.service === "begge" ||
      row.details.service === s.service) &&
    (!s.style || tags(row.details.styles).includes(s.style))
  );
}
export const fields = {
  travel: "Reiseområde",
  languages: "Språk",
  yearsExperience: "År med erfaring",
  weddingsShot: "Bryllup fotografert",
  deliveryTime: "Leveringstid",
  education: "Utdanning",
  awards: "Utmerkelser",
  published: "Publikasjoner",
  memberships: "Medlemskap",
  equipment: "Utstyr",
  secondShooter: "Ekstra fotograf",
  instagram: "Instagram",
} as const;
export type FieldKey = keyof typeof fields;
export const links = {
  website: "Nettside",
  albumLink: "Galleri",
  filmLink: "Film",
  videoLink: "Video",
} as const;
export type LinkKey = keyof typeof links;
