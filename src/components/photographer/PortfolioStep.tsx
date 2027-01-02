"use client";

import { minPortfolio } from "@/lib/supplier";
import { useState } from "react";
import UploadField from "@/components/signup/UploadField";
import { fieldClass, labelClass } from "@/components/ui/formStyles";
import { useTranslations } from "next-intl";

export const MIN_PORTFOLIO = minPortfolio;
const MAX_PORTFOLIO = 150;

export default function PortfolioStep() {
  const t = useTranslations("Signup.photo");
  const c = useTranslations("Signup");
  const [images, setImages] = useState(0);
  const [films, setFilms] = useState(0);
  const missing = Math.max(0, MIN_PORTFOLIO - images);

  return (
    <>
      <p className="rounded-lg bg-stone-50 p-3 text-sm text-stone-700">
        {t.rich("portfolioIntro", {
          min: MIN_PORTFOLIO,
          b: (chunks) => <strong>{chunks}</strong>,
        })}
      </p>
      <UploadField
        label={t("yourPhoto")}
        hint={t("yourPhotoHint")}
        accept="image/*"
        onFiles={() => {}}
      />
      <UploadField
        label={t("portfolioImages", { min: MIN_PORTFOLIO, max: MAX_PORTFOLIO })}
        hint={
          images
            ? c("imagesPicked", { count: Math.min(images, MAX_PORTFOLIO) })
            : c("pickImages")
        }
        accept="image/*"
        multiple
        onFiles={(f) => setImages(f.length)}
      />
      <p className={`text-sm ${missing ? "text-amber-800" : "text-green-800"}`}>
        {missing ? t("missing", { count: missing }) : t("enough")}
      </p>
      <UploadField
        label={t("films")}
        hint={
          films
            ? t("filmsPicked", { count: Math.min(films, 6) })
            : t("uploadFilm")
        }
        accept="video/*"
        multiple
        onFiles={(f) => setFilms(f.length)}
      />
      <label className={labelClass}>
        {t("filmLink")}
        <input name="filmLink" placeholder="https://" className={fieldClass} />
      </label>
      <label className={labelClass}>
        {t("albumLink")}
        <input name="albumLink" placeholder="https://" className={fieldClass} />
      </label>
    </>
  );
}
