"use client";

// Steg 2 for fotografer: navn, sted, tjeneste, språk, stil (opptil 3) og om meg.
import { useDraftDefaults } from "@/components/signup/Draft";
import { useState } from "react";
import { fieldClass, labelClass } from "@/components/ui/formStyles";
import { regions } from "@/data/regions";
import { STYLES } from "@/lib/photographers";
import { useTranslations } from "next-intl";

const MAX_STYLES = 3;

export default function PhotographerAboutStep() {
  const t = useTranslations("Signup");
  const p = useTranslations("Signup.photo");
  const s = useTranslations("Suppliers");
  const defaults = useDraftDefaults();
  const [styles, setStyles] = useState<string[]>(() =>
    STYLES.filter((tag) => defaults.tags?.includes(tag)).slice(0, MAX_STYLES),
  );
  const toggle = (s: string) => {
    if (styles.includes(s)) setStyles(styles.filter((x) => x !== s));
    else if (styles.length < MAX_STYLES) setStyles([...styles, s]);
  };

  return (
    <>
      <label className={labelClass}>
        {p("name")}
        <input
          required
          name="name"
          placeholder={p("nameExample")}
          className={fieldClass}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          {t("home")}
          <select required name="region" className={fieldClass}>
            <option value="">{t("chooseRegion")}</option>
            {regions.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          {t("travelsTo")}
          <select name="travel" className={fieldClass}>
            <option value="Kun egen region">{t("travelOwn")}</option>
            <option value="Hele Norge">{t("travelAll")}</option>
            <option value="Hele Norge og utlandet">{t("travelAbroad")}</option>
          </select>
        </label>
        <label className={labelClass}>
          {p("service")}
          <select name="service" className={fieldClass}>
            <option value="foto">{s("label.photo")}</option>
            <option value="video">{s("label.video")}</option>
            <option value="begge">{s("label.both")}</option>
          </select>
        </label>
        <label className={labelClass}>
          {p("languages")}
          <input
            name="languages"
            placeholder={p("languagesExample")}
            className={fieldClass}
          />
        </label>
      </div>
      <details
        className="rounded-xl bg-stone-50 p-4"
        open={!!(defaults.tags?.length || defaults.about?.[0])}
      >
        <summary className="cursor-pointer font-medium">
          {p("styleSummary")}
        </summary>
        <div className="mt-4 space-y-4">
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-stone-700">
              {p("styleLegend", { max: MAX_STYLES })}
            </legend>
            <div className="flex flex-wrap gap-2">
              {STYLES.map((st) => {
                const on = styles.includes(st);
                return (
                  <button
                    key={st}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(st)}
                    className={`rounded-full border px-4 py-2 text-sm ${on ? "border-gold-500 bg-gold-50 font-semibold text-gold-800" : "border-stone-300 bg-white"}`}
                  >
                    {s(`styles.${st}`)}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <label className={labelClass}>
            {p("about")}
            <textarea
              name="about"
              rows={4}
              placeholder={p("aboutHint")}
              className={fieldClass}
            />
          </label>
        </div>
      </details>
    </>
  );
}
