import type { Language } from "@/lib/invitations";
export default function LanguageChoice({
  value,
  change,
}: {
  value: Language;
  change: (value: Language) => void;
}) {
  return (
    <fieldset className="my-3">
      <legend className="mb-2 text-sm font-medium">
        Språk for melding og invitasjon
      </legend>
      <div className="inline-flex rounded-full bg-stone-100 p-1">
        {(["nb", "en"] as const).map((lang) => (
          <button
            type="button"
            key={lang}
            className="rounded-full px-5 py-2 text-sm aria-pressed:bg-navy-900 aria-pressed:text-white"
            aria-pressed={value === lang}
            onClick={() => change(lang)}
          >
            {lang === "en" ? "English" : "Norsk"}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
