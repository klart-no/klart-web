import DjAboutStep from "@/components/dj/DjAboutStep";
import SignupWizard from "@/components/signup/SignupWizard";
import StepMedia from "@/components/signup/StepMedia";

export const metadata = { title: "Legg til din DJ-profil – NordicOccasions" };

// «Legg til din profil i DJ-listen». Innsending lagres når Supabase er koblet på.
export default function DjSignupPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <SignupWizard
        steps={[
          {
            title: "Om deg som DJ",
            intro: "Dette er det kundene ser først. Du kan endre alt senere.",
            content: <DjAboutStep />,
          },
          {
            title: "Bilder og video",
            intro:
              "Vis frem stemningen fra gigs du har spilt. Velg bilder eller video for å teste profilen.",
            content: (
              <StepMedia
                maxImages={10}
                maxVideos={3}
                videoHint="Last opp video (maks 1 minutt)"
              />
            ),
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
