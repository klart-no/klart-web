import DjAboutStep from "@/components/dj/DjAboutStep";
import SignupWizard from "@/components/signup/SignupWizard";
import StepMedia from "@/components/signup/StepMedia";

export const metadata = { title: "Legg til din DJ-profil – NordicOccasions" };

export default function DjSignupPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <SignupWizard
        kind="dj"
        steps={[
          {
            title: "DJ-profil",
            label: "Profil",
            intro:
              "Fyll inn artistnavn, region og priser. Resten er valgfritt.",
            content: <DjAboutStep />,
          },
          {
            title: "Bilder og video",
            label: "Bilder",
            media: true,
            intro:
              "Valgfritt. Velg filer du har rett til å dele, eller gå rett til oppsummeringen.",
            content: (
              <StepMedia
                maxImages={10}
                maxVideos={3}
                videoHint="Last opp video (maks 1 minutt)"
              />
            ),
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
