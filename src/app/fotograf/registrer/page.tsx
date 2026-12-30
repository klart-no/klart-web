import PackagesStep from "@/components/photographer/PackagesStep";
import PhotographerAboutStep from "@/components/photographer/PhotographerAboutStep";
import PhotographerCvStep from "@/components/photographer/PhotographerCvStep";
import PortfolioStep from "@/components/photographer/PortfolioStep";
import SignupWizard from "@/components/signup/SignupWizard";

export const metadata = {
  title: "Legg til din fotografprofil – NordicOccasions",
};

export default function PhotographerSignupPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <SignupWizard
        kind="photographer"
        steps={[
          {
            title: "Fotografprofil",
            label: "Profil",
            intro: "Fyll inn navn og region. Resten er valgfritt.",
            content: (
              <>
                <PhotographerAboutStep />
                <details className="rounded-xl bg-stone-50 p-4">
                  <summary className="cursor-pointer font-medium">
                    Erfaring, lenker og CV (valgfritt)
                  </summary>
                  <div className="mt-4 space-y-4">
                    <PhotographerCvStep />
                  </div>
                </details>
              </>
            ),
          },
          {
            title: "Pakker og priser",
            label: "Priser",
            intro: "Prispakkene viser brudeparet hva de får for pengene.",
            content: <PackagesStep />,
          },
          {
            title: "Portefølje",
            label: "Bilder",
            intro: "Velg bilder du har rett til å dele.",
            media: true,
            content: <PortfolioStep />,
          },
          {
            title: "Se over profilen",
            label: "Sjekk",
            intro: "Du kan endre opplysningene før du sender inn.",
            content: null,
          },
        ]}
      />
    </div>
  );
}
