/** Validate supplier profiles and media before a listing draft is submitted for review. */
import { DisplayError } from "./diagnostics.ts";
export const bucket = "no-supplier-media";
export const minPortfolio = 5;
export const maxBytes = 50 * 1024 * 1024;
export const types: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
};
export const supplierTypes = {
  dj: { label: "DJ", slug: "dj", path: "/dj" },
  photographer: { label: "Fotograf", slug: "fotograf", path: "/fotograf" },
  rental: { label: "Utleie", slug: "utleie", path: "/utstyr/utleiere" },
} as const;
export type Kind = keyof typeof supplierTypes;
/**
 * The only free-text form fields that are stored in a profile's `details`.
 * A field must be listed here to be saved; anything else in the form is dropped.
 * Add a name here when you add an input to a wizard step, and add it to text_keys in
 * no_supplier_details_valid with a new migration. The database refuses unknown keys.
 */
export const detailKeys = [
  "travel",
  "service",
  "languages",
  "education",
  "awards",
  "published",
  "yearsExperience",
  "weddingsShot",
  "deliveryTime",
  "memberships",
  "instagram",
  "website",
  "equipment",
  "secondShooter",
  "filmLink",
  "albumLink",
  "videoLink",
] as const;
export function pickDetails(data: FormData) {
  return Object.fromEntries(
    detailKeys.flatMap((key) => {
      const v = data.get(key);
      return typeof v === "string" ? [[key, v]] : [];
    }),
  );
}
export function media(form: HTMLFormElement, kind: Kind, kept: string[] = []) {
  const limits = kind !== "photographer" ? [1, 10, 3] : [1, 150, 6];
  return Array.from(
    form.querySelectorAll<HTMLInputElement>("input[type=file]"),
  ).flatMap((input, i) => {
    const files = Array.from(input.files ?? []);
    const count =
      files.length +
      kept.filter((g) => g === ["profile", "gallery", "video"][i]).length;
    if (count > limits[i])
      throw new DisplayError(
        "Velg maksimalt " + limits[i] + " filer i dette feltet.",
      );
    if (i === 1 && kind === "photographer" && count < minPortfolio)
      throw new DisplayError(
        "Velg minst " + minPortfolio + " porteføljebilder.",
      );
    return files.map((file) => {
      if (
        !Object.hasOwn(types, file.type) ||
        !file.type.startsWith(i === 2 ? "video/" : "image/") ||
        !file.size ||
        file.size > maxBytes
      )
        throw new DisplayError(
          "Sjekk filtype og størrelse for " + file.name + " (maks 50 MB).",
        );
      return { file, group: ["profile", "gallery", "video"][i] };
    });
  });
}
export function profile(form: HTMLFormElement, kind: Kind) {
  const data = new FormData(form);
  const value = (name: string) => String(data.get(name) ?? "").trim();
  const packages = Array.from({ length: 5 }, (_, i) => ({
    name: value("package-" + i + "-name"),
    includes: value("package-" + i + "-includes"),
    price: value("package-" + i + "-price"),
  })).filter((p) => p.name || p.includes || p.price);
  if (
    kind !== "dj" &&
    (!packages.length || packages.some((p) => !p.name || !p.price))
  )
    throw new DisplayError(
      "Fyll ut navn og pris for hver pakke. Du trenger minst én pakke.",
    );
  const prices =
    kind === "dj"
      ? [value("priceMin"), value("priceMax")]
      : packages.map((p) => p.price);
  if (
    prices.some((p) => !p || !Number.isInteger(+p) || +p < 0 || +p > 2147483647)
  )
    throw new DisplayError("Oppgi priser i hele kroner.");
  const details = pickDetails(data);
  const tags = Array.from(
    form.querySelectorAll("button[aria-pressed=true]"),
    (b) => b.textContent,
  );
  tags.push(
    ...data
      .getAll("tags")
      .map(String)
      .flatMap((v) => v.split(","))
      .map((s) => s.trim())
      .filter(Boolean),
  );
  return {
    kind,
    name: value("name"),
    region: value("region"),
    about: value("about"),
    price_min: Math.min(...prices.map(Number)),
    price_max: Math.max(...prices.map(Number)),
    details: {
      ...details,
      ...(kind === "dj"
        ? { genres: tags, included: data.getAll("included") }
        : { styles: tags, packages }),
    },
  };
}
