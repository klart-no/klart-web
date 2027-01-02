"use client";

// Steg: bilder og video. Viser hvor mange filer som er valgt.
import { useState } from "react";
import { fieldClass, labelClass } from "@/components/ui/formStyles";
import UploadField from "./UploadField";
import { useTranslations } from "next-intl";

type Props = { maxImages: number; maxVideos: number; videoHint: string };

export default function StepMedia({ maxImages, maxVideos, videoHint }: Props) {
  const t = useTranslations("Signup");
  const [profile, setProfile] = useState("");
  const [images, setImages] = useState(0);
  const [videos, setVideos] = useState(0);

  return (
    <>
      <UploadField
        label={t("mediaProfile")}
        hint={profile || t("mediaProfileHint")}
        accept="image/*"
        onFiles={(f) => setProfile(f[0]?.name ?? "")}
      />
      <UploadField
        label={t("mediaImages", { max: maxImages })}
        hint={
          images
            ? t("imagesPicked", { count: Math.min(images, maxImages) })
            : t("pickImages")
        }
        accept="image/*"
        multiple
        onFiles={(f) => setImages(f.length)}
      />
      <UploadField
        label={t("mediaVideos", { max: maxVideos })}
        hint={
          videos
            ? t("videosPicked", { count: Math.min(videos, maxVideos) })
            : videoHint
        }
        accept="video/*"
        multiple
        onFiles={(f) => setVideos(f.length)}
      />
      <label className={labelClass}>
        {t("videoLink")}
        <input name="videoLink" placeholder="https://" className={fieldClass} />
      </label>
    </>
  );
}
