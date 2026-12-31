export const stages = {
  inquiry: "Ny forespørsel",
  quoted: "Tilbud klart",
  requested: "Venter på leverandøren",
  ready: "Venter på brudeparet",
  confirmed: "Bekreftet",
  cancel_pending: "Avbestilling foreslått",
  cancelled: "Avbestilt",
  declined: "Avsluttet",
};
export const labels = {
  inquiry: "Forespørsel sendt",
  quote: "Tilbud sendt",
  request: "Booking ønsket",
  ready: "Tilgjengelighet bekreftet",
  confirm: "Testbooking bekreftet",
  revise: "Endring foreslått",
  decline_change: "Endring avslått",
  message: "Melding",
  cancel: "Avbestilling foreslått",
  keep: "Avtalen beholdes",
  release: "Avbestilt",
  decline: "Avsluttet",
  review: "Anmeldelse",
};
export type Terms = {
  extras?: { name: string; price: number }[];
  lines?: { name: string; state: string }[];
  price: number;
  start: string;
  finish: string;
  expires: string;
  included: string;
  excluded: string;
  terms: string;
};
export type Entry = {
  action: keyof typeof labels;
  mine: boolean;
  at: string;
  body: string;
  unread: boolean;
  snapshot: Terms | { stars: number } | null;
};
export type Thread = {
  id: string;
  revision: number;
  stage: keyof typeof stages;
  day: string;
  name: string;
  kind: string;
  brief: string;
  agreement: Terms | null;
  proposal: Terms | null;
  myCancellation: boolean;
  events: Entry[];
};
export type Act = (
  action: keyof typeof labels | "read",
  payload?: Record<string, string>,
) => Promise<boolean>;
export const unread = (t: Thread) => t.events.some((e) => e.unread);
export const needsReply = (t: Thread) =>
  t.stage === "inquiry" || t.stage === "requested";
export const needsAttention = (t: Thread) =>
  needsReply(t) ||
  unread(t) ||
  (t.stage === "cancel_pending" && !t.myCancellation);
export const changed = (t: Thread) =>
  !!t.agreement && JSON.stringify(t.agreement) !== JSON.stringify(t.proposal);
export const reserved = (t: Thread) =>
  t.stage === "confirmed" || t.stage === "cancel_pending";
export const inboxUrl = "/mitt-bryllup#plan-13";
export function problem(error: { message: string; code?: string }) {
  if (error.code === "23505")
    return "Det finnes allerede en forespørsel eller booking. Sjekk innboksen og kalenderen.";
  return (
    (
      {
        unavailable:
          "Sjekk at datoen er ledig og at profilen er publisert. Dere kan ikke booke egen profil.",
        wedding_date:
          "Velg samme fremtidige dato som i Mitt bryllup. Bare eieren av planen kan sende forespørsler.",
        stale: "Samtalen er endret. Oppdater og se gjennom siste tilbud.",
        expired: "Tilbudet har utløpt. Be om et nytt tilbud.",
        terms:
          "Sjekk pris, gyldighet og klokkeslett. Start og slutt må være ulike.",
        budget_conflict:
          "Kategorien har allerede en bestilling. Kontroller budsjettet først.",
        limit: "For mange forsøk. Prøv senere.",
      } as Record<string, string>
    )[error.message] ||
    "Kunne ikke lagre. Sjekk innlogging og oppdater siden før du prøver igjen."
  );
}

export function upcomingBookings(rows: Thread[], today: string) {
  return rows
    .filter((r) => reserved(r) && r.day >= today)
    .sort(
      (a, b) =>
        a.day.localeCompare(b.day) ||
        (a.agreement?.start || "24:00").localeCompare(
          b.agreement?.start || "24:00",
        ),
    );
}
