import { useState } from "react";
import type { Member } from "@/lib/wedding";
function Person({
  i,
  member,
  guest,
}: {
  i: number;
  member?: Member;
  guest: boolean;
}) {
  const [allergy, set] = useState(member?.allergy || ""),
    [diet, change] = useState(member?.diet || "");
  return (
    <fieldset className="grid gap-3 rounded-xl bg-stone-50 p-4 text-left">
      <legend className="font-semibold">Gjest {i + 1}</legend>
      <label>
        Fullt navn
        <input
          name={"person" + i}
          required={guest || !!(allergy || diet)}
          defaultValue={member?.name}
          maxLength={100}
        />
      </label>
      <label>
        Allergier (valgfritt)
        <input
          name={"allergy" + i}
          value={allergy}
          onChange={(e) => set(e.target.value)}
          maxLength={250}
          placeholder="F.eks. peanøtter"
        />
      </label>
      <label>
        Matønsker (valgfritt)
        <input
          name={"diet" + i}
          value={diet}
          onChange={(e) => change(e.target.value)}
          maxLength={250}
          placeholder="F.eks. vegetar"
        />
      </label>
      {(allergy || diet) && (
        <label className="choice text-sm">
          <input
            type="checkbox"
            required
            name={"consent" + i}
            defaultChecked={member?.consent}
          />
          {guest
            ? "Jeg samtykker til at navn, matopplysninger og plassering deles med brudeparet og deres cateringfirma. Jeg har tillatelse til å svare for denne personen."
            : "Jeg har fått tillatelse til å registrere og dele disse opplysningene med cateringfirmaet."}
        </label>
      )}
    </fieldset>
  );
}
export default function People({
  members,
  count,
  guest = false,
}: {
  members?: Member[];
  count: number;
  guest?: boolean;
}) {
  return (
    <div className="grid min-w-0 gap-3">
      {Array.from({ length: Math.min(12, count) }, (_, i) => (
        <Person key={i} i={i} member={members?.[i]} guest={guest} />
      ))}
      {count > 0 && (
        <p className="text-sm">
          Alle med husstandens invitasjonslenke kan se og endre svaret. Fjern
          matopplysninger ved å tømme feltene og lagre på nytt. Etter fristen
          kan du kontakte brudeparet.
        </p>
      )}
    </div>
  );
}
