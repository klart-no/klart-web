import DjAboutStep from "@/components/dj/DjAboutStep";
import SignupWizard from "@/components/signup/SignupWizard";
import StepMedia from "@/components/signup/StepMedia";
import { getTranslations } from "next-intl/server";

export default async function DjSignupPage() {
  const t = await getTranslations("Signup.dj");
  return (
    <div className="mx-auto max-w-2xl">
      <SignupWizard
        kind="dj"
        steps={[
          {
            title: t("step1Title"),
            label: t("step1Label"),
            intro: t("step1Intro"),
            content: <DjAboutStep />,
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
