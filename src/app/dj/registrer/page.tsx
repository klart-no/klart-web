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
            title: "Om deg som DJ",
            intro: "Dette er det kundene ser først.",
            content: <DjAboutStep />,
          },
          {
            title: "Bilder og video",
            intro:
              "Vis frem stemningen fra gigs du har spilt. Velg bilder eller video som du har rett til å dele.",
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
                Profilen sendes til vurdering. Ingenting vises offentlig før
                profilen er godkjent.
              </p>
            ),
          },
        ]}
      />
    </div>
  );
}
