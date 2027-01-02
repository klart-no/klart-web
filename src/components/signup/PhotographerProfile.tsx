import PackagesStep from "@/components/photographer/PackagesStep";
import PhotographerAboutStep from "@/components/photographer/PhotographerAboutStep";
import PhotographerCvStep from "@/components/photographer/PhotographerCvStep";
import PortfolioStep from "@/components/photographer/PortfolioStep";
import SignupWizard from "@/components/signup/SignupWizard";
import { getTranslations } from "next-intl/server";

export default async function PhotographerSignupPage() {
  const t = await getTranslations("Signup.photo");
  return (
    <div className="mx-auto max-w-2xl">
      <SignupWizard
        kind="photographer"
        steps={[
          {
            title: t("step1Title"),
            label: t("step1Label"),
            intro: t("step1Intro"),
            content: (
              <>
                <PhotographerAboutStep />
                <details className="rounded-xl bg-stone-50 p-4">
                  <summary className="cursor-pointer font-medium">
                    {t("cvSummary")}
                  </summary>
                  <div className="mt-4 space-y-4">
                    <PhotographerCvStep />
                  </div>
                </details>
              </>
            ),
          },
          {
            title: t("step2Title"),
            label: t("step2Label"),
            intro: t("step2Intro"),
            content: <PackagesStep />,
          },
          {
            title: t("step3Title"),
            label: t("step3Label"),
            intro: t("step3Intro"),
            media: true,
            content: <PortfolioStep />,
          },
          {
            title: t("step4Title"),
            label: t("step4Label"),
            intro: t("step4Intro"),
            content: null,
          },
        ]}
      />
    </div>
  );
}
