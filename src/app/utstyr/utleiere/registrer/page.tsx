import SignupWizard from "@/components/signup/SignupWizard";
import StepMedia from "@/components/signup/StepMedia";
import PackagesStep from "@/components/photographer/PackagesStep";
import { fieldClass, labelClass } from "@/components/ui/formStyles";
import { regions } from "@/data/regions";
export const metadata = { title: "Utleieprofil | NordicOccasions" };
export default function RentalSignup() {
  return (
    <div className="mx-auto max-w-2xl">
      <SignupWizard
        kind="rental"
        steps={[
          {
            title: "Hva leier du ut?",
            label: "Utleie",
            intro:
              "Oppgi pris per arrangement. En booking reserverer hele profilen på datoen.",
            content: (
              <>
                <label className={labelClass}>
                  Navn på utleier
                  <input name="name" className={fieldClass} required />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className={labelClass}>
                    Region
                    <select name="region" className={fieldClass} required>
                      <option value="">Velg region</option>
                      {regions.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </label>
                  <label className={labelClass}>
                    Leveringsområde
                    <select name="travel" className={fieldClass}>
                      <option>Kun egen region</option>
                      <option>Hele Norge</option>
                    </select>
                  </label>
                </div>
                <PackagesStep rental />
                <label className={labelClass}>
                  Praktisk informasjon (valgfritt)
                  <textarea
                    name="about"
                    className={fieldClass}
                    placeholder="Antall, henting, levering og retur"
                  />
                </label>
              </>
            ),
          },
          {
            title: "Bilder og video",
            label: "Bilder",
            media: true,
            intro: "Vis utstyret ditt eller gå videre uten bilder.",
            content: (
              <StepMedia maxImages={10} maxVideos={3} videoHint="Velg video" />
            ),
          },
          {
            title: "Se over profilen",
            label: "Sjekk",
            intro: "Kontroller priser og hva som er inkludert.",
            content: null,
          },
        ]}
      />
    </div>
  );
}
