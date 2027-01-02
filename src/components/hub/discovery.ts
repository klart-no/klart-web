import { formatNok, formatPriceRange } from "../../lib/format.ts";
import { section, str, tags, packages, type Listing } from "./model.ts";

export const supplierNames = {
  dj: "DJ-er",
  photographer: "Fotografer",
  rental: "Utstyrsutleie",
};
const services = {
  nb: { both: "Foto og video", video: "Video", photo: "Foto" },
  en: { both: "Photo and video", video: "Video", photo: "Photo" },
};
export function prices(
  row: Pick<Listing, "price_min" | "price_max">,
  locale = "nb",
) {
  return row.price_min === row.price_max
    ? formatNok(row.price_min, locale)
    : formatPriceRange(row.price_min, row.price_max, locale);
}

export function summary(
  row: Pick<
    Listing,
    | "id"
    | "name"
    | "kind"
    | "slug"
    | "region"
    | "price_min"
    | "price_max"
    | "details"
  >,
  locale = "nb",
) {
  const words = locale === "en" ? services.en : services.nb;
  const { id, name, region, kind, details: d } = row;
  return {
    id,
    name,
    kind,
    region,
    price: prices(row, locale),
    href: section(kind) + "/" + encodeURIComponent(row.slug),
    focus: tags(d.styles ?? d.genres).join(", ") || str(d.equipment),
    travel: str(d.travel),
    service:
      kind === "photographer"
        ? d.service === "begge"
          ? words.both
          : d.service === "video"
            ? words.video
            : words.photo
        : "",
    delivery: str(d.deliveryTime),
    includes: tags(d.included).join(", "),
    packages: packages(d.packages).map(
      (p) =>
        p.name +
        " · " +
        formatNok(+p.price, locale) +
        (p.includes ? " — " + p.includes : ""),
    ),
  };
}
export type Comparison = ReturnType<typeof summary>;
export function searchQuery(
  filters: Record<string, string | number | undefined>,
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters))
    if (value) params.set(key, String(value));
  return params.size ? "?" + params.toString() : "";
}
export function savedIds(input: unknown) {
  if (!Array.isArray(input) || input.length > 50) return [];
  return [
    ...new Set(
      input.filter(
        (v): v is string =>
          typeof v === "string" &&
          /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v),
      ),
    ),
  ];
}
export function keywordMatch(r: Listing, term: string) {
  if (!term) return true;
  const d = r.details;
  const text = [
    r.name,
    r.about,
    r.region,
    str(d.equipment),
    ...tags(d.genres),
    ...tags(d.styles),
    ...tags(d.included),
    ...packages(d.packages).flatMap((p) => [p.name, p.includes]),
  ]
    .join(" ")
    .toLowerCase();
  return term
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
