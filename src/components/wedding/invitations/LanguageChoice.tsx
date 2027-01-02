import {
  guestLanguages,
  readyGuestLanguages,
  type GuestLanguage,
} from "@/i18n/languages";
export default function LanguageChoice({
  value,
  change,
  options = readyGuestLanguages,
}: {
  value: GuestLanguage;
  change: (value: GuestLanguage) => void;
  options?: readonly GuestLanguage[];
}) {
  return (
    <fieldset className="my-3">
      <legend className="mb-2 text-sm font-medium">
        Språk for melding og invitasjon
      </legend>
      <div className="inline-flex flex-wrap rounded-full bg-stone-100 p-1">
        {options.map((lang) => (
          <button
            type="button"
            key={lang}
            className="rounded-full px-5 py-2 text-sm aria-pressed:bg-navy-900 aria-pressed:text-white"
            aria-pressed={value === lang}
            onClick={() => change(lang)}
          >
            {guestLanguages[lang].name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
