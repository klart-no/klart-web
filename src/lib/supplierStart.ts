import { regions } from "../data/regions.ts";
import { supplierTypes, type Kind } from "./supplier.ts";

export function isKind(value: unknown): value is Kind {
  return typeof value === "string" && Object.hasOwn(supplierTypes, value);
}
export function editorPath(kind: Kind) {
  return "/leverandor/min-bedrift/profil/" + kind;
}

// User-editable signup data is only a form default. It never grants access or approval.
export function supplierStart(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const { name, kind, region } = value as Record<string, unknown>;
  if (
    !isKind(kind) ||
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 100 ||
    typeof region !== "string" ||
    !regions.some((r) => r === region)
  )
    return null;
  return { kind, name: name.trim(), region };
}

type DraftRow = { kind: string; fields: unknown };
function field(fields: unknown, key: string) {
  const values = (fields as Record<string, unknown> | null)?.[key];
  return Array.isArray(values) && typeof values[0] === "string"
    ? values[0].trim()
    : "";
}
function priced(value: string) {
  return /^\d+$/.test(value) && Number(value) <= 2147483647;
}
function hasPrices(kind: Kind, fields: unknown) {
  const read = (name: string) => field(fields, name);
  if (kind === "dj") {
    const min = read("priceMin"),
      max = read("priceMax");
    return priced(min) && priced(max) && Number(min) <= Number(max);
  }
  const packages = Array.from({ length: 5 }, (_, i) =>
    ["name", "price", "includes"].map((k) => read("package-" + i + "-" + k)),
  ).filter((row) => row.some(Boolean));
  return (
    packages.length > 0 &&
    packages.every(([name, price]) => !!name && priced(price))
  );
}

export function profileProgress(
  drafts: DraftRow[],
  existing: string[],
  signup: unknown,
) {
  const start = supplierStart(signup);
  const rows = [...drafts];
  if (
    start &&
    !existing.includes(start.kind) &&
    !rows.some((row) => row.kind === start.kind)
  ) {
    rows.push({
      kind: start.kind,
      fields: { name: [start.name], region: [start.region] },
    });
  }
  return rows.flatMap(({ kind, fields }) => {
    if (!isKind(kind)) return [];
    const name = field(fields, "name").slice(0, 100),
      region = field(fields, "region");
    const basics = !!supplierStart({ kind, name, region });
    const prices = hasPrices(kind, fields);
    const steps = [
      { title: "Konto bekreftet", done: true },
      { title: "Navn og region", done: basics },
      { title: kind === "dj" ? "Priser" : "Pakker og priser", done: prices },
      {
        title:
          kind === "photographer"
            ? "Legg til minst fem bilder og send til godkjenning"
            : "Send til godkjenning",
        done: false,
      },
    ];
    return [
      {
        kind,
        name,
        steps,
        percent: Math.round(
          (100 * steps.filter((step) => step.done).length) / steps.length,
        ),
      },
    ];
  });
}
