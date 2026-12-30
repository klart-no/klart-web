/** Shared support codes. Only this allowlist, a coarse reason and a random reference enter logs.
 * Never pass request bodies, URLs, account identifiers, exceptions or form values to the logger.
 * Failures that happen in the browser are also sent to /api/diagnostics (see failureReport.ts) so
 * the reference a person quotes can be found in the server log.
 */
export const messages = {
  "PRIV-001":
    "Handlingen kunne ikke bekreftes. Last inn siden på nytt og kontroller hva som er lagret.",
  "AUTH-001": "Kunne ikke opprette konto. Sjekk e-post og passord.",
  "AUTH-002": "Kunne ikke logge inn. Sjekk at e-postadressen er bekreftet.",
  "AUTH-003": "Kunne ikke tilbakestille passordet. Be om en ny lenke.",
  "AUTH-004": "Kunne ikke logge ut. Prøv igjen.",
  "PLAN-001": "Kunne ikke hente bryllupsplanen. Sjekk forbindelsen.",
  "PLAN-002":
    "Kunne ikke bekrefte lagringen. Kontroller planen før du prøver igjen.",
  "PLAN-003":
    "Planen er endret. Kopier ulagrede endringer før du henter siste versjon.",
  "PLAN-004":
    "Kunne ikke endre tilgang. Sjekk at partnerens konto er bekreftet.",
  "PLAN-005": "Kunne ikke hente medplanleggere. Prøv igjen.",
  "PLAN-006": "Innlogging er midlertidig utilgjengelig. Prøv igjen senere.",
  "GUEST-001":
    "Kunne ikke bekrefte endringen. Kontroller gjestelisten før du prøver igjen.",
  "GUEST-002": "Kunne ikke hente gjestelisten. Prøv igjen.",
  "GUEST-003":
    "Kunne ikke bekrefte importen. Kontroller gjestelisten før du prøver igjen.",
  "GUEST-004": "Kunne ikke opprette Excel-filen. Prøv igjen.",
  "INV-001":
    "Kunne ikke bekrefte utsendingen. Kontroller status før du prøver igjen.",
  "INV-002": "Kunne ikke hente utsendingshistorikken. Oppdater siden.",
  "INV-003": "Kunne ikke kontrollere om utsending er aktivert. Oppdater siden.",
  "INV-004":
    "Leveringen er uavklart. Sjekk hos leverandøren før du sender på nytt.",
  "RSVP-001":
    "Kunne ikke bekrefte svaret. Åpne invitasjonen på nytt og sjekk svaret.",
  "RSVP-002": "Kunne ikke åpne invitasjonen. Sjekk lenken og prøv igjen.",
  "FOOD-001":
    "Kunne ikke åpne serveringslisten. Sjekk forbindelsen eller be om ny lenke.",
  "BUD-001":
    "Kunne ikke bekrefte lagringen. Kontroller budsjettet før du prøver igjen.",
  "BUD-002": "Kunne ikke eksportere budsjettet. Prøv igjen.",
  "BUD-003": "Kunne ikke hente prissammenligninger. Prøv igjen senere.",
  "SUP-001":
    "Kunne ikke bekrefte innsendingen. Sjekk profilstatus før du prøver igjen.",
  "SUP-002": "Kunne ikke laste opp mediene. Sjekk filene og prøv igjen.",
  "SUP-003": "Kunne ikke hente leverandører. Prøv igjen senere.",
  "SUP-004": "Kunne ikke hente bedriftsdata. Prøv igjen senere.",
  "SUP-005": "Kunne ikke bekrefte endringen. Kontroller profilstatus.",
  "SUP-006": "Kunne ikke endre datoen. Sjekk om den allerede er registrert.",
  "CAL-001":
    "Kunne ikke lagre eller hente kalenderen. Prøv igjen senere.",
  "OFFER-001": "Kunne ikke hente tilbud. Prøv igjen.",
  "OFFER-002":
    "Kunne ikke oppdatere forespørselen. Kontroller status før du prøver igjen.",
  "OFFER-003": "Kunne ikke hente oppdrag. Oppdater siden.",
  "OFFER-004": "Kunne ikke bekrefte tilbudet. Sjekk om det allerede er sendt.",
  "PHOTO-001":
    "Kunne ikke bekrefte opplastingen. Oppdater albumet og sjekk bildene.",
  "PHOTO-002": "Kunne ikke åpne albumet. Sjekk lenken og prøv igjen.",
  "PHOTO-003": "Kunne ikke bekrefte endringen. Oppdater albumet.",
  "PHOTO-004": "Oppdater albumet og prøv å laste ned bildet på nytt.",
  "APP-001": "Kunne ikke vise siden. Prøv igjen.",
} as const;
export type Code = keyof typeof messages;
export const reasons = [
  "unavailable",
  "conflict",
  "access",
  "limit",
  "validation",
  "storage",
  "unknown",
  "provider",
  "dispatch",
  "configuration",
  "network",
  "database",
  "render",
] as const;
type Reason = (typeof reasons)[number];
export function reasonFor(status: number): Reason {
  switch (status) {
    case 401:
    case 403:
      return "access";
    case 409:
      return "conflict";
    case 429:
      return "limit";
    case 400:
    case 413:
    case 415:
    case 422:
      return "validation";
    default:
      return "unavailable";
  }
}
function known(code: unknown): code is Code {
  return typeof code === "string" && Object.hasOwn(messages, code);
}
export function recordFailure(code: Code, reason: Reason = "unknown") {
  const safeCode = known(code) ? code : "APP-001";
  const reference = globalThis.crypto?.randomUUID?.().slice(0, 8);
  const event = {
    code: safeCode,
    reason: reasons.includes(reason) ? reason : "unknown",
    reference,
  };
  console.warn("NordicOccasions", event);
  report(event);
  return event;
}
// A browser failure never reaches a server log by itself. Send the same three allowed fields so the
// reference shown to the person can be found by support. Server-side failures are logged where they happen.
let reported = 0;
function report(event: { code: string; reason: string; reference?: string }) {
  if (typeof window === "undefined" || !event.reference || reported >= 10)
    return;
  reported++;
  try {
    const body = JSON.stringify({
      code: event.code,
      reason: event.reason,
      reference: event.reference,
    });
    const blob = new Blob([body], { type: "application/json" });
    if (!navigator.sendBeacon?.("/api/diagnostics", blob))
      void fetch("/api/diagnostics", {
        method: "POST",
        body,
        headers: { "Content-Type": "application/json" },
        keepalive: true,
      }).catch(() => {});
  } catch {}
}
function format(code: Code, reference?: string, detail?: string) {
  return (
    (detail || messages[code]) +
    " (Feilkode " +
    code +
    (reference ? " · " + reference : "") +
    ")"
  );
}
// Detail is local UI copy only. It is never logged.
export function issue(code: Code, reason: Reason = "unknown", detail?: string) {
  const event = recordFailure(code, reason);
  return format(event.code, event.reference, detail);
}
// A refusal the person can fix themselves (wrong password, too many attempts) is not a failure on
// our side: show the plain advice, with no code, no log line and no report. Anything else is a
// failure and gets a code and reference.
export function issueUnlessFixable(
  status: number,
  code: Code,
  detail: string,
) {
  if (status >= 400 && status < 500) return detail;
  return issue(code, reasonFor(status), detail);
}
// Preserve the existing null error body. Use headers for correlation across the API boundary.
export function failureResponse(
  code: Code,
  status: number,
  reason: Reason = reasonFor(status),
) {
  const event = recordFailure(code, reason);
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "X-Error-Code": event.code,
  });
  if (event.reference) headers.set("X-Error-Reference", event.reference);
  return Response.json(null, { status, headers });
}
export function responseIssue(
  response: Response,
  fallback: Code,
  detail?: string,
) {
  const code = response.headers.get("X-Error-Code");
  const ref = response.headers.get("X-Error-Reference");
  if (known(code) && ref && /^[0-9a-f]{8}$/.test(ref))
    return format(code, ref, detail);
  return issue(fallback, reasonFor(response.status), detail);
}
// Only explicitly authored validation messages may pass through catch blocks.
export class DisplayError extends Error {}
export function explain(error: unknown, code: Code) {
  return error instanceof DisplayError ? error.message : issue(code);
}
