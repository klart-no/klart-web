// Formatering av tall og datoer for visning.

// The site is shown in Norwegian ("nb", the default) and English ("en").
export const tagOf = (locale: string) => (locale === "en" ? "en-GB" : "nb-NO");

export function formatNok(amount: number, locale = "nb"): string {
  const n = amount.toLocaleString(tagOf(locale));
  return locale === "en" ? `NOK ${n}` : `${n} kr`;
}

export function formatPriceRange(min: number, max: number, locale = "nb") {
  const range = `${min.toLocaleString(tagOf(locale))}–${max.toLocaleString(tagOf(locale))}`;
  return locale === "en" ? `NOK ${range}` : `${range} kr`;
}

export function formatDate(iso: string, locale = "nb"): string {
  if (!iso) return locale === "en" ? "Date not decided" : "Dato ikke bestemt";
  return new Date(`${iso}T12:00:00`).toLocaleDateString(tagOf(locale), {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
