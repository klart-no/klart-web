"use client";

// Restore extra rows for returning photographers.
import { useDraftDefaults } from "@/components/signup/Draft";
import { useState } from "react";
import { fieldClass, labelClass } from "@/components/ui/formStyles";
import { useTranslations } from "next-intl";

const MAX_PACKAGES = 5;

export default function PackagesStep({
  rental = false,
}: { rental?: boolean } = {}) {
  const t = useTranslations("Signup.packages");
  const examples = [
    { name: t("ex1"), includes: t("ex1Inc") },
    { name: t("ex2"), includes: t("ex2Inc") },
  ];
  const defaults = useDraftDefaults();
  const [count, setCount] = useState(() =>
    Math.max(
      1,
      ...Array.from({ length: MAX_PACKAGES }, (_, i) =>
        defaults["package-" + i + "-name"] ? i + 1 : 0,
      ),
    ),
  );

  return (
    <>
      <p className="text-stone-700">
        {t("intro")}
      </p>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="grid gap-3 sm:grid-cols-[1.2fr_2fr_1fr]">
          <label className={labelClass}>
            {t("pack", { n: i + 1 })}
            <input
              name={`package-${i}-name`}
              placeholder={
                (rental ? t("rentalName") : examples[i]?.name) ?? t("name")
              }
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            {t("includes")}
            <input
              name={`package-${i}-includes`}
              placeholder={
                (rental ? t("rentalInc") : examples[i]?.includes) ??
                t("includesHint")
              }
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            {t("priceFrom")}
            <input
              name={`package-${i}-price`}
              type="number"
              min={0}
              className={fieldClass}
            />
          </label>
        </div>
      ))}
      {count < MAX_PACKAGES && (
        <button
          type="button"
          onClick={() => setCount(count + 1)}
          className="self-start rounded-lg border border-stone-300 bg-white px-4 py-2.5 font-semibold hover:bg-stone-50"
        >
          {t("add")}
        </button>
      )}
    </>
  );
}
