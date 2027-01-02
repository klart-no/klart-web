/** Shared client and API rules for recipient identity, message text and the per-batch limit. */
import type { Guest, Wedding } from "./wedding";
export type Channel = "sms" | "email";
export function recipient(g: Pick<Guest, "phone" | "email">, channel: Channel) {
  if (channel === "email") {
    const email = g.email?.trim().toLowerCase() || "";
    return email.length <= 254 &&
      /^[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)
      ? email
      : "";
  }
  const raw = (g.phone || "").replace(/[ ()-]/g, "").replace(/^00/, "+");
  const phone = /^[49]\d{7}$/.test(raw) ? "+47" + raw : raw;
  return /^\+[1-9]\d{7,14}$/.test(phone) ? phone : "";
}
export function canInvite(g: Guest, reminder: boolean) {
  return (
    g.attending === null &&
    (reminder ? !!g.sent_at && !g.reminded_at : !g.sent_at)
  );
}
export type Language = "nb" | "en";
export function invitationPath(language: Language, token: string) {
  return (language === "en" ? "/invitasjon?lang=en#" : "/invitasjon#") + token;
}
export function englishDate(iso: string) {
  return iso
    ? new Date(iso + "T12:00:00").toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "Date to be confirmed";
}
export function invitationText(
  w: Pick<Wedding, "couple" | "event_date" | "deadline">,
  g: Guest,
  reminder: boolean,
  link: string,
  template = "",
  language: Language = "nb",
) {
  const date = (iso: string) =>
    language === "en" ? englishDate(iso) : iso.split("-").reverse().join(".");
  const plural = g.seats > 1 || /^familien\s/i.test(g.guest_name);
  if (template.trim()) {
    const vars: Record<string, string> = {
      navn: g.guest_name,
      fornavn: plural ? g.guest_name : g.guest_name.split(/\s+/)[0],
      du: language === "en" ? "you" : plural ? "dere" : "du",
      dato: date(w.event_date),
      svarfrist: date(w.deadline || w.event_date),
      brudepar: w.couple,
      lenke: link,
    };
    const text = template
      .trim()
      .replace(
        /\{(navn|fornavn|du|dato|svarfrist|brudepar|lenke)\}/g,
        (_, key: string) => vars[key],
      );
    return text + (template.includes("{lenke}") ? "" : "\n" + link);
  }
  if (language === "en") {
    const event = date(w.event_date);
    const intro = reminder
      ? "Just a reminder about our wedding on " + event + "."
      : "We’re getting married on " + event + " and would love you to join us!";
    return (
      "Hi " +
      g.guest_name +
      "! " +
      intro +
      " Please RSVP by " +
      date(w.deadline || w.event_date) +
      ": " +
      link +
      " — " +
      w.couple
    );
  }
  return (
    "Hei " +
    g.guest_name +
    "! " +
    (reminder ? "En liten påminnelse om bryllupet vårt" : "Vi gifter oss") +
    " " +
    date(w.event_date) +
    (reminder
      ? "."
      : plural
        ? " og håper dere vil feire med oss."
        : " og håper du vil feire med oss.") +
    " Svar innen " +
    date(w.deadline || w.event_date) +
    ": " +
    link +
    " Hilsen " +
    w.couple
  );
}
export const batchLimit = 300;
export type Contact = [string, string, string];
export const headers = ["Fullt navn", "Telefonnummer", "E-post"];
export function contactHeader(value: string) {
  const key = value.toLowerCase().replace(/[\s_\-]/g, "");
  if (
    [
      "navn",
      "fulltnavn",
      "name",
      "fullname",
      "guestname",
      "gjest",
      "gjestenavn",
    ].includes(key)
  )
    return 0;
  if (
    [
      "telefon",
      "telefonnummer",
      "mobil",
      "mobilnummer",
      "phone",
      "phonenumber",
      "mobile",
      "mobilenumber",
      "tlf",
      "tlfnr",
    ].includes(key)
  )
    return 1;
  if (["epost", "email", "epostadresse", "emailaddress"].includes(key))
    return 2;
  return -1;
}
export function clipboardRows(text: string) {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\n+$/, "")
    .split("\n")
    .map((line) =>
      line.split(line.includes("\t") ? "\t" : line.includes(";") ? ";" : ","),
    );
}
// Preserve empty cells so pasting an email column never shifts addresses to another guest.
export function alignContacts(input: string[][], start = 0) {
  const cells = input.map((row) => row.map((c) => c.trim()));
  const headings: number[] = cells[0]?.map(contactHeader) || [];
  const named =
    headings.includes(0) && (headings.includes(1) || headings.includes(2));
  if (named && start) throw Error("Lim inn listen i navnekolonnen.");
  if (
    named &&
    [0, 1, 2].some((n) => headings.filter((h) => h === n).length > 1)
  )
    throw Error("Flere kolonner har samme overskrift.");
  const source = named ? cells.slice(1) : cells;
  if (!source.some((row) => row.some(Boolean)))
    throw Error("Fant ingen gjester.");
  return source.map((row) => {
    if (
      named &&
      headings.join() === "0,1,2" &&
      row.length === 2 &&
      row[1].includes("@")
    )
      return [row[0], "", row[1]];
    if (named) return [0, 1, 2].map((n) => row[headings.indexOf(n)] || "");
    if (row.slice(3 - start).some(Boolean))
      throw Error(
        "Velg bare navn, telefon og e-post, eller ta med overskriftene.",
      );
    if (!start && row.length === 2 && row[1].includes("@"))
      return [row[0], "", row[1]];
    return row.slice(0, 3 - start);
  });
}
export function validateContacts(input: Contact[], guests: Guest[]) {
  const rows: Pick<Guest, "guest_name" | "phone" | "email">[] = [],
    errors: string[] = [];
  const used = new Set(
    guests
      .flatMap((g) => [recipient(g, "sms"), recipient(g, "email")])
      .filter(Boolean),
  );
  input.forEach((r, i) => {
    const [guest_name, phone, email] = r.map((c) => c.trim());
    if (!guest_name && !phone && !email) return;
    const mobile = recipient({ phone }, "sms"),
      mail = recipient({ email }, "email");
    let problem = "";
    if (!guest_name || guest_name.length > 100) problem = "Sjekk fullt navn";
    else if (phone && !mobile) problem = "Sjekk telefonnummer";
    else if (email && !mail) problem = "Sjekk e-post";
    else if (!mobile && !mail) problem = "Legg inn telefon eller e-post";
    else if (used.has(mobile) || used.has(mail))
      problem = "Telefon eller e-post finnes allerede";
    if (problem) {
      errors[i] = "Rad " + (i + 1) + " · " + problem;
      return;
    }
    if (mobile) used.add(mobile);
    if (mail) used.add(mail);
    rows.push({ guest_name, phone: mobile, email: mail });
  });
  return { rows, errors };
}

// Group filters are for display only. A destination may belong to another household.
export function destinationOwners(
  guests: Pick<Guest, "id" | "phone" | "email">[],
  channel: Channel,
) {
  const owners = new Map<string, string[]>();
  for (const g of guests) {
    const dest = recipient(g, channel);
    if (dest) owners.set(dest, [...(owners.get(dest) || []), g.id]);
  }
  return owners;
}

// Only normalized international numbers may become a messaging-app destination.
export function smsDraft(phone: string, body: string, apple: boolean) {
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) throw new Error("Ugyldig mobilnummer");
  return (
    "sms:" + phone + (apple ? "&" : "?") + "body=" + encodeURIComponent(body)
  );
}

/** One prefilled chat per household. Never send the token to a group or a contact picker. */
export function whatsappDraft(phone: string, body: string) {
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) throw new Error("Ugyldig mobilnummer");
  return (
    "https://wa.me/" + phone.slice(1) + "?text=" + encodeURIComponent(body)
  );
}
