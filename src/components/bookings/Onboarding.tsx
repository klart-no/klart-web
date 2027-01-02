import { Link } from "@/i18n/navigation";
import { editorPath, type profileProgress } from "@/lib/supplierStart";
import { supplierTypes } from "@/lib/supplier";

export type Summary = {
  drafts: ReturnType<typeof profileProgress>;
  statuses: string[];
};
export default function Onboarding({
  summary,
  open,
}: {
  summary: Summary;
  open: () => void;
}) {
  const { drafts, statuses } = summary;
  const working = statuses.includes("draft");
  const waiting = statuses.includes("pending");
  const rejected = statuses.includes("rejected");
  if (!drafts.length && !working && !waiting && !rejected && statuses.length)
    return null;
  return (
    <section className="panel space-y-3">
      <h3 className="text-xl">
        {drafts.length
          ? "Fortsett registreringen"
          : statuses.length
            ? "Profilstatus"
            : "Opprett leverandørprofil"}
      </h3>
      {!statuses.length && !drafts.length && (
        <p>
          Velg tjeneste og legg inn prisene dine. Fotografer trenger minst fem
          bilder. Du kan lagre underveis.
        </p>
      )}
      {drafts.map(({ kind, name, percent, steps }) => (
        <article
          key={kind}
          className="space-y-3 border-t border-stone-200 py-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="break-words">
              {supplierTypes[kind].label}
              {name && " · " + name}
            </strong>
            <span>{percent} % fullført</span>
          </div>
          <progress
            className="block h-2 w-full accent-navy-900"
            value={percent}
            max={100}
            aria-label={"Profil for " + supplierTypes[kind].label}
          />
          <p>
            Neste steg ·{" "}
            <strong>{steps.find((step) => !step.done)?.title}</strong>
          </p>
          <details className="text-sm">
            <summary className="cursor-pointer text-gold-700">
              Vis alle steg
            </summary>
            <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              {steps.map((step) => (
                <li
                  key={step.title}
                  className={step.done ? "text-green-800" : "text-navy-900"}
                >
                  <span aria-hidden="true">{step.done ? "✓ " : "○ "}</span>
                  <span className="sr-only">
                    {step.done ? "Fullført. " : "Gjenstår. "}
                  </span>
                  {step.title}
                </li>
              ))}
            </ul>
            <p className="text-sm text-stone-600">
              Du kan legge til en beskrivelse. Velg eventuelle filer på nytt når
              du skal sende inn.
            </p>
          </details>
          <Link href={editorPath(kind)} className="primary inline-block">
            Fullfør{" "}
            {kind === "dj"
              ? "DJ-profil"
              : kind === "rental"
                ? "utleieprofil"
                : "fotografprofil"}{" "}
            →
          </Link>
        </article>
      ))}
      {!statuses.length && !drafts.length && (
        <div className="flex flex-wrap gap-3">
          {Object.entries(supplierTypes).map(([kind, { label, path }]) => (
            <Link className="primary" key={kind} href={path + "/registrer"}>
              {label} →
            </Link>
          ))}
        </div>
      )}
      {waiting && (
        <p>Vi har mottatt profilen din. Følg vurderingen under Min profil.</p>
      )}
      {working && (
        <p>
          Du har en profil som kan redigeres. Se historikken før du sender den
          inn på nytt.
        </p>
      )}
      {rejected && (
        <p>
          En profil er avslått eller stanset. Se tilbakemeldingen under Min
          profil.
        </p>
      )}
      {!!statuses.length && (
        <button className="underline" onClick={open}>
          Se status under Min profil
        </button>
      )}
    </section>
  );
}
