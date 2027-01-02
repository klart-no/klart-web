type Row = { label: string; value: string };
export type ReviewGroup = { title: string; rows: Row[] };

export type ReviewLabels = {
  style: string;
  included: string;
  files: string;
  oneFile: string;
  manyFiles: (count: number) => string;
};
import { useTranslations } from "next-intl";

// Read the visible labels from the same fields used for submission.
export function summarize(
  form: HTMLFormElement,
  titles: string[],
  words: ReviewLabels,
): ReviewGroup[] {
  return Array.from(form.querySelectorAll<HTMLElement>("[data-active]"))
    .slice(0, -1)
    .map((step, index) => {
      const rows: Row[] = [];
      const selected = (selector: string) =>
        Array.from(step.querySelectorAll<HTMLElement>(selector), (el) =>
          el.textContent?.trim(),
        )
          .filter(Boolean)
          .join(", ");
      const tags = selected("button[aria-pressed=true]");
      if (tags) rows.push({ label: words.style, value: tags });
      const included = Array.from(
        step.querySelectorAll<HTMLInputElement>("input[name=included]:checked"),
        (el) => el.value,
      );
      if (included.length)
        rows.push({ label: words.included, value: included.join(", ") });
      step
        .querySelectorAll<
          HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
        >("input,select,textarea")
        .forEach((field) => {
          if (field instanceof HTMLInputElement && field.type === "file") {
            const count = field.files?.length ?? 0;
            if (count)
              rows.push({
                label: field.getAttribute("aria-label") ?? words.files,
                value: count === 1 ? words.oneFile : words.manyFiles(count),
              });
            return;
          }
          if (!field.name || field.type === "checkbox" || !field.value.trim())
            return;
          const label =
            field.closest("label")?.firstChild?.textContent?.trim() ||
            field.name;
          const value =
            field instanceof HTMLSelectElement
              ? field.selectedOptions[0]?.text
              : field.value.trim();
          if (value) rows.push({ label, value });
        });
      return { title: titles[index], rows };
    });
}

export default function ReviewSummary({
  groups,
  email,
  edit,
  disabled,
}: {
  groups: ReviewGroup[];
  email: string;
  edit: (step: number) => void;
  disabled: boolean;
}) {
  const t = useTranslations("Signup");
  return (
    <div className="divide-y divide-stone-200">
      {groups.map(({ title, rows }, i) => (
        <section key={title} className="py-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-xl">{title}</h2>
            <button
              type="button"
              className="text-sm underline underline-offset-4"
              disabled={disabled}
              aria-label={t("revChangeAria", { title })}
              onClick={() => edit(i)}
            >
              {t("revChange")}
            </button>
          </div>
          {!rows.length && (
            <p className="text-sm text-stone-500">{t("revNone")}</p>
          )}
          <dl className="space-y-2 text-sm">
            {rows.map(({ label, value }, n) => (
              <div key={n} className="grid gap-1 sm:grid-cols-[10rem_1fr]">
                <dt className="text-stone-600">{label}</dt>
                <dd className="min-w-0 whitespace-pre-line break-words">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <p className="break-words pt-4 text-sm">
        {t("revContact")} <strong>{email}</strong>
      </p>
    </div>
  );
}
