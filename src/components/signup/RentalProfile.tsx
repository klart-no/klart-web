import SignupWizard from "@/components/signup/SignupWizard";
import StepMedia from "@/components/signup/StepMedia";
import PackagesStep from "@/components/photographer/PackagesStep";
import { fieldClass, labelClass } from "@/components/ui/formStyles";
import { regions } from "@/data/regions";
import { getTranslations } from "next-intl/server";
export default async function RentalSignup() {
  const t = await getTranslations("Signup.rental");
  const c = await getTranslations("Signup");
  return (
    <div className="mx-auto max-w-2xl">
      <SignupWizard
        kind="rental"
        steps={[
          {
            title: t("step1Title"),
            label: t("step1Label"),
            intro: t("step1Intro"),
            content: (
              <>
                <label className={labelClass}>
                  {t("name")}
                  <input name="name" className={fieldClass} required />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className={labelClass}>
                    {c("region")}
                    <select name="region" className={fieldClass} required>
                      <option value="">{c("chooseRegion")}</option>
                      {regions.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </label>
                  <label className={labelClass}>
                    {t("delivery")}
                    <select name="travel" className={fieldClass}>
                      <option value="Kun egen region">{c("travelOwn")}</option>
                      <option value="Hele Norge">{c("travelAll")}</option>
                    </select>
                  </label>
                </div>
                <PackagesStep rental />
                <label className={labelClass}>
                  {t("about")}
                  <textarea
                    name="about"
                    className={fieldClass}
                    placeholder={t("aboutHint")}
                  />
                </label>
              </>
            ),
          },
          {
            title: t("step2Title"),
            label: t("step2Label"),
            media: true,
            intro: t("step2Intro"),
            content: (
              <StepMedia
                maxImages={10}
                maxVideos={3}
                videoHint={t("videoHint")}
              />
            ),
          },
          {
            title: t("step3Title"),
            label: t("step3Label"),
            intro: t("step3Intro"),
            content: null,
          },
        ]}
      />
    </div>
  );
}
