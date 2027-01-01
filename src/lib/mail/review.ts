import { supplierTypes, type Kind } from "../supplier.ts";

export const adminInbox = "admin@mail.nordicoccasions.no";
export type Submission = {
  id: string;
  updated_at: string;
  name: string;
  kind: Kind;
  region: string;
};

export function reviewAlert(row: Submission) {
  const field = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 120);
  return {
    recipient: adminInbox,
    key: `profile-review/${row.id}/${row.updated_at}`,
    notice: {
      subject: "Leverandørprofil venter på godkjenning",
      body: [field(row.name), supplierTypes[row.kind].label, field(row.region)]
        .filter(Boolean)
        .join(" · "),
      label: "Gå til leverandørkontroll",
      path: "/admin",
      footer:
        "Du får dette varselet når en leverandør sender inn en profil til vurdering.",
    },
  };
}

export function approvalNotice(kind: Kind) {
  const profile = {
    dj: "DJ-profilen",
    photographer: "Fotografprofilen",
    rental: "Utleieprofilen",
  }[kind];
  return {
    subject: profile + " din er godkjent",
    body: "Profilen din er nå publisert på NordicOccasions. Legg inn opptatte datoer i kalenderen og følg med på nye forespørsler i Min bedrift.",
    path: "/leverandor/min-bedrift",
    label: "Gå til Min bedrift",
  };
}
export const testNotice = {
  ...approvalNotice("dj"),
  subject: "TEST · DJ-profilen din er godkjent",
  body: "Dette er en test av godkjenningsvarselet til leverandører. Ingen profil er endret.",
  footer: "NordicOccasions · Intern e-posttest",
};

export const mailStates = {
  pending: "Venter på sending",
  sending: "Sender",
  failed: "Sending ikke bekreftet",
  off: "Varsling av",
  accepted: "Mottatt av Resend",
  sent: "Sendt",
  delivered: "Levert til e-postserver",
  delayed: "Forsinket",
  bounced: "Returnert",
  complained: "Merket som søppelpost",
  suppressed: "Blokkert",
  rejected: "Avvist av Resend",
};
export type MailRow = {
  id: string;
  event: "approval" | "review" | "test";
  listing_id: string | null;
  state: keyof typeof mailStates;
  created_at: string;
  attempted_at: string | null;
  attempts: number;
  current_event: boolean;
  provider_id: string | null;
};
export function canRetry(row: MailRow, now: number) {
  if (
    !row.current_event ||
    row.event === "test" ||
    row.provider_id ||
    row.attempts >= 4
  )
    return false;
  if (row.state === "pending") return true;
  if (now - Date.parse(row.created_at) >= 23 * 3600000) return false;
  return (
    row.state === "failed" ||
    row.state === "off" ||
    (row.state === "sending" &&
      !!row.attempted_at &&
      now - Date.parse(row.attempted_at) > 120000)
  );
}
export function providerStatus(event: string) {
  switch (event) {
    case "delivered":
    case "opened":
    case "clicked":
      return "delivered";
    case "delivery_delayed":
      return "delayed";
    case "failed":
      return "rejected";
    case "sent":
    case "bounced":
    case "complained":
    case "suppressed":
      return event;
    default:
      return null;
  }
}
