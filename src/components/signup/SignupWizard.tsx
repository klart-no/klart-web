"use client";
import { useState, useRef } from "react";
import ProgressBar from "./ProgressBar";
type WizardStep = { title: string; intro: string; content: React.ReactNode };
export default function SignupWizard({ steps }: { steps: WizardStep[] }) {
  const [index, setIndex] = useState(0);
  const [preview, setPreview] = useState<string[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const last = index === steps.length - 1;
  function move(next: number) {
    setIndex(next);
    requestAnimationFrame(() => heading.current?.focus());
  }
  function advance(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (last) return;
    const form = event.currentTarget;
    const fields = form.querySelectorAll<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >(
      '[data-active="true"] input, [data-active="true"] select, [data-active="true"] textarea',
    );
    const min = form.querySelector<HTMLInputElement>("[name=priceMin]");
    const max = form.querySelector<HTMLInputElement>("[name=priceMax]");
    if (max && min)
      max.setCustomValidity(
        max.valueAsNumber < min.valueAsNumber
          ? "Maksprisen må være minst like høy som minsteprisen."
          : "",
      );
    for (const field of fields) {
      if (field.name === "name")
        field.setCustomValidity(field.value.trim() ? "" : "Skriv inn et navn.");
      if (!field.reportValidity()) return;
    }
    if (index === steps.length - 2) {
      const rows: string[] = [];
      form
        .querySelectorAll<
          | HTMLInputElement
          | HTMLSelectElement
          | HTMLTextAreaElement
          | HTMLButtonElement
        >("input,select,textarea,button[aria-pressed=true]")
        .forEach((field) => {
          if (field instanceof HTMLButtonElement) {
            rows.push(field.innerText || field.textContent || "");
            return;
          }
          if (field instanceof HTMLInputElement) {
            if (field.type === "file") {
              for (const file of Array.from(field.files ?? []))
                rows.push(file.name);
              return;
            }
            if (field.type === "checkbox" && !field.checked) return;
          }
          const value =
            field instanceof HTMLSelectElement
              ? field.selectedOptions[0]?.text
              : field.value;
          if (!value?.trim()) return;
          const label = field.closest("label")?.firstChild?.textContent?.trim();
          rows.push(
            label && field.type !== "checkbox" ? label + " · " + value : value,
          );
        });
      setPreview(rows);
    }
    move(index + 1);
  }
  return (
    <form onSubmit={advance} noValidate className="space-y-6">
      <div>
        <p className="text-sm font-medium text-gold-700">
          Forhåndsvisning · Steg {index + 1} av {steps.length}
        </p>
        <h1 ref={heading} tabIndex={-1} className="mt-2 text-3xl font-bold">
          {steps[index].title}
        </h1>
        <p className="mt-2 text-stone-600">{steps[index].intro}</p>
      </div>
      <ProgressBar current={index} total={steps.length} />
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        {steps.map((step, i) => (
          <div
            key={step.title}
            hidden={index !== i}
            data-active={index === i}
            className="space-y-4"
          >
            {step.content}
          </div>
        ))}
        {last && (
          <ul className="mt-4 divide-y divide-stone-200">
            {preview.map((item, i) => (
              <li key={i} className="py-3 wrap-anywhere">
                {item}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex justify-between gap-3">
        <button
          type="button"
          disabled={!index}
          onClick={() => move(index - 1)}
          className="rounded-lg border border-stone-300 bg-white px-5 py-3 disabled:opacity-40"
        >
          Tilbake
        </button>
        {last ? (
          <button
            type="button"
            onClick={() => move(0)}
            className="rounded-lg bg-navy-900 px-5 py-3 text-white"
          >
            Rediger profil
          </button>
        ) : (
          <button
            type="submit"
            className="rounded-lg bg-navy-900 px-5 py-3 text-white"
          >
            {index === steps.length - 2 ? "Se profil" : "Neste"}
          </button>
        )}
      </div>
    </form>
  );
}
