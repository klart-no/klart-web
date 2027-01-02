"use client";

// Steg 2 for DJ-er: artistnavn, sted, pris, sjangre, hva som er inkludert, om deg.
import { useDraftDefaults } from "@/components/signup/Draft";
import { useState } from "react";
import { fieldClass, labelClass } from "@/components/ui/formStyles";
import { regions } from "@/data/regions";
import { useTranslations } from "next-intl";

// The stored values stay Norwegian; only the labels are translated.
const GENRES = [
  "Pop",
  "House",
  "Hip-hop",
  "Disco",
  "80-tall",
  "90-tall",
  "Norsk allsang",
  "Latin",
] as const;
const INCLUDED = [
  "Lydanlegg",
  "Lys",
  "Mikrofon til taler",
  "Musikk til seremonien",
] as const;

export default function DjAboutStep() {
  const t = useTranslations("Signup");
  const d = useTranslations("Signup.dj");
  const defaults = useDraftDefaults();
  const [genres, setGenres] = useState<string[]>(() =>
    GENRES.filter((tag) => defaults.tags?.includes(tag)).slice(
      0,
      GENRES.length,
    ),
  );
  const toggle = (g: string) =>
    setGenres(
      genres.includes(g) ? genres.filter((x) => x !== g) : [...genres, g],
    );

  return (
    <>
      <label className={labelClass}>
        {d("artist")}
        <input
          required
          name="name"
          placeholder={d("artistExample")}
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
            <option value="Nabofylker">{t("travelNeighbours")}</option>
            <option value="Hele Norge">{t("travelAll")}</option>
          </select>
        </label>
        <label className={labelClass}>
          {t("priceFrom")}
          <input
            name="priceMin"
            type="number"
            required
            max={2147483647}
            min={0}
            placeholder="8000"
            className={fieldClass}
          />
        </label>
        <label className={labelClass}>
          {t("priceTo")}
          <input
            name="priceMax"
            type="number"
            required
            max={2147483647}
            min={0}
            placeholder="15000"
            className={fieldClass}
          />
        </label>
      </div>
      <details
        className="rounded-xl bg-stone-50 p-4"
        open={
          !!(
            defaults.tags?.length ||
            defaults.included?.length ||
            defaults.about?.[0]
          )
        }
      >
        <summary className="cursor-pointer font-medium">
          {d("optional")}
        </summary>
        <div className="mt-4 space-y-4">
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-stone-700">
              {d("genres")}
            </legend>
            <div className="flex flex-wrap gap-2">
              {GENRES.map((g) => {
                const on = genres.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(g)}
                    className={`rounded-full border px-4 py-2 text-sm ${on ? "border-gold-500 bg-gold-50 font-semibold text-gold-800" : "border-stone-300 bg-white"}`}
                  >
                    {d(`genre.${g}`)}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-stone-700">
              {d("included")}
            </legend>
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              {INCLUDED.map((i) => (
                <label key={i} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    name="included"
                    value={i}
                    className="h-5 w-5"
                  />{" "}
                  {d(`incl.${i}`)}
                </label>
              ))}
            </div>
          </fieldset>
          <label className={labelClass}>
            {d("about")}
            <textarea
              name="about"
              rows={4}
              placeholder={d("aboutHint")}
              className={fieldClass}
            />
          </label>
        </div>
      </details>
    </>
  );
}
