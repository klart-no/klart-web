import Link from "next/link";

export type Summary = { drafts: string[]; statuses: string[] };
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
      {drafts.length > 0 && (
        <p>
          Du har et lagret utkast. Velg bilder og video på nytt før du sender
          inn.
        </p>
      )}
      {(!statuses.length || drafts.length > 0) && (
        <div className="flex flex-wrap gap-3">
          {(!drafts.length || drafts.includes("dj")) && (
            <Link className="primary" href="/dj/registrer">
              {drafts.includes("dj")
                ? "Fortsett DJ-utkast"
                : "Opprett DJ-profil"}
            </Link>
          )}
          {(!drafts.length || drafts.includes("rental")) && (
            <Link className="primary" href="/utstyr/utleiere/registrer">
              {drafts.includes("rental")
                ? "Fortsett utleieutkast"
                : "Opprett utleieprofil"}
            </Link>
          )}
          {(!drafts.length || drafts.includes("photographer")) && (
            <Link className="primary" href="/fotograf/registrer">
              {drafts.includes("photographer")
                ? "Fortsett fotografutkast"
                : "Opprett fotografprofil"}
            </Link>
          )}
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
          En profil er avslått eller stanset. Du finner begrunnelsen i
          historikken.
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
