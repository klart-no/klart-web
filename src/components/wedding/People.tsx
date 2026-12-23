import { allergyLabels } from "@/lib/wedding";
import { useState } from "react";
import type { Member } from "@/lib/wedding";
const choices = [
  "Peanøtter",
  "Fisk",
  "Laktose",
  "Melk",
  "Egg",
  "Gluten",
  "Hvete",
  "Mandler",
  "Hasselnøtter",
  "Cashewnøtter",
  "Valnøtter",
  "Pistasjnøtter",
  "Skalldyr",
  "Bløtdyr",
  "Soya",
  "Sesam",
  "Selleri",
  "Sennep",
  "Lupin",
  "Sulfitter",
];
function Person({
  i,
  member,
  guest,
}: {
  i: number;
  member?: Member;
  guest: boolean;
}) {
  const [name, rename] = useState(member?.name || "");
  const changed =
    !!member?.name &&
    name.trim().toLowerCase() !== member.name.trim().toLowerCase();
  const initial = allergyLabels(member?.allergy || "");
  const [answer, respond] = useState(
    initial.length ? "yes" : guest ? "" : "no",
  );
  const [checked, select] = useState(
    initial.filter((x) => choices.includes(x)),
  );
  const [other, typeOther] = useState(
    (member?.allergy || "")
      .split(/[,;\n]/)
      .filter((item) => !choices.includes(allergyLabels(item)[0]))
      .join(", ")
      .trim(),
  );
  const [diet, change] = useState(member?.diet || "");
  const allergy =
    answer === "yes"
      ? [...checked, other.trim()].filter(Boolean).join(", ")
      : "";
  return (
    <fieldset className="grid gap-3 rounded-xl bg-stone-50 p-4 text-left">
      <legend className="font-semibold">Gjest {i + 1}</legend>
      <label>
        Fullt navn
        <input
          name={"person" + i}
          required={guest || !!(allergy || diet)}
          value={name}
          onChange={(e) => rename(e.target.value)}
          maxLength={100}
        />
      </label>
      {changed && (
        <label className="choice text-sm rounded-lg bg-amber-50 p-3">
          <input required type="checkbox" key={name} />
          Jeg har kontrollert matbehov og samtykke for {name || "gjesten"}. Ved
          navnebytte må bordplassen kontrolleres.
        </label>
      )}
      <fieldset className="space-y-3">
        <legend className="font-medium">
          Har du allergier eller intoleranser?
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {["no", "yes"].map((value) => (
            <label
              className={
                "choice rounded-xl border p-3 " +
                (answer === value
                  ? "border-navy-900 bg-white"
                  : "border-stone-200")
              }
              key={value}
            >
              <input
                required
                type="radio"
                name={"needs" + i}
                value={value}
                checked={answer === value}
                onChange={() => respond(value)}
              />
              {value === "yes" ? "Ja" : "Nei"}
            </label>
          ))}
        </div>
        <input type="hidden" name={"allergy" + i} value={allergy} />
        {answer === "yes" && (
          <>
            <p className="text-sm">
              Velg alle som gjelder, eller skriv inn andre behov.
            </p>
            <div className="flex flex-wrap gap-2">
              {choices.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={checked.includes(item)}
                  className="rounded-full border border-stone-300 bg-white px-3 py-2 text-sm aria-pressed:bg-navy-900 aria-pressed:text-white"
                  onClick={() =>
                    select((old) =>
                      old.includes(item)
                        ? old.filter((x) => x !== item)
                        : [...old, item],
                    )
                  }
                >
                  {item}
                </button>
              ))}
            </div>
            <label>
              Andre allergier eller presiseringer
              <input
                value={other}
                required={!checked.length}
                pattern={checked.length ? undefined : ".*[^,;\\s].*"}
                onChange={(e) => typeOther(e.target.value)}
                maxLength={250}
                placeholder="Skill flere med komma"
              />
            </label>
            {allergy.length > 250 && (
              <p role="alert">Kort ned opplysningene til 250 tegn.</p>
            )}
          </>
        )}
      </fieldset>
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
  const [picks, pick] = useState<number[]>([]);
  const named = (members || [])
    .map((m, i) => ({ i, name: m.name }))
    .filter((m) => m.name);
  const selecting = count > 0 && named.length > count;
  return (
    <div className="grid min-w-0 gap-3">
      {selecting && (
        <p className="text-sm">
          Velg hvem som kommer. Lagret plass og matbehov følger navnet.
          Kontroller opplysningene før du lagrer.
        </p>
      )}
      {Array.from({ length: Math.min(12, count) }, (_, i) => (
        <div key={i} className="grid gap-3">
          {selecting && (
            <label>
              Hvem kommer som gjest {i + 1}?
              <select
                required
                value={picks[i] ?? ""}
                onChange={(e) => {
                  const next = picks.slice(0, count);
                  next[i] = Number(e.target.value);
                  pick(next);
                }}
              >
                <option value="" disabled>
                  Velg person
                </option>
                {named.map((n) => (
                  <option
                    key={n.i}
                    value={n.i}
                    disabled={picks
                      .slice(0, count)
                      .some((j, index) => index !== i && j === n.i)}
                  >
                    {n.name}
                    {named.filter(
                      (x) =>
                        x.name.trim().toLowerCase() ===
                        n.name.trim().toLowerCase(),
                    ).length > 1
                      ? " · gjest " + (n.i + 1)
                      : ""}
                  </option>
                ))}
                <option value={-1}>En annen person</option>
              </select>
            </label>
          )}
          {members?.[selecting ? picks[i] : i] && (
            <input
              type="hidden"
              name={"slot" + i}
              value={
                members[selecting ? picks[i] : i].slot ??
                String(selecting ? picks[i] : i)
              }
            />
          )}
          {(!selecting || picks[i] !== undefined) && (
            <Person
              key={selecting ? "pick" + picks[i] : "default"}
              i={i}
              member={members?.[selecting ? picks[i] : i]}
              guest={guest}
            />
          )}
        </div>
      ))}
      {count > 0 && (
        <p className="text-sm">
          Alle med husstandens invitasjonslenke kan se og endre svaret. Velg
          «Nei» og tøm matønsker for å fjerne opplysningene, og lagre på nytt.
          Etter fristen kan du kontakte brudeparet.
        </p>
      )}
    </div>
  );
}
