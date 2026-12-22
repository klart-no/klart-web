import PackagesStep from "@/components/photographer/PackagesStep";
import PhotographerAboutStep from "@/components/photographer/PhotographerAboutStep";
import PhotographerCvStep from "@/components/photographer/PhotographerCvStep";
import PortfolioStep from "@/components/photographer/PortfolioStep";
import SignupWizard from "@/components/signup/SignupWizard";

export const metadata = {
  title: "Legg til din fotografprofil – NordicOccasions",
};

// «Legg til din profil i fotograf-listen». Innsending lagres når Supabase er koblet på.
export default function PhotographerSignupPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <SignupWizard
        steps={[
          {
            title: "Om deg og stilen din",
            intro:
              "Kort om hvem du er. Kundene ser porteføljen først, så hold det kort.",
            content: <PhotographerAboutStep />,
          },
          {
            title: "Portefølje",
            intro:
              "Bilder og film er det kundene velger ut fra. Vis ditt beste arbeid.",
            content: <PortfolioStep />,
          },
          {
            title: "CV og kompetanse",
            intro:
              "Erfaring, utdanning og utmerkelser gjør at kundene stoler på deg.",
            content: <PhotographerCvStep />,
          },
          {
            title: "Pakker og priser",
            intro:
              "Gjør det enkelt å sammenligne: hva får paret, og hva koster det?",
            content: <PackagesStep />,
          },
          {
            title: "Din profil",
            intro: "Se gjennom opplysningene dine.",
            content: (
              <p>
                Dette er en lokal forhåndsvisning. Profilen og filene forsvinner
                når du forlater siden.
              </p>
            ),
          },
        ]}
      />
    </div>
  );
}
