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
export function invitationText(
  w: Pick<Wedding, "couple" | "event_date" | "deadline">,
  g: Guest,
  reminder: boolean,
  link: string,
) {
  const date = (iso: string) => iso.split("-").reverse().join(".");
  return (
    "Hei " +
    g.guest_name +
    "! " +
    (reminder ? "En liten påminnelse om bryllupet vårt" : "Vi gifter oss") +
    " " +
    date(w.event_date) +
    ". Svar innen " +
    date(w.deadline || w.event_date) +
    ": " +
    link +
    " Hilsen " +
    w.couple
  );
}
export function parseGroup(text: string, guests: Guest[]) {
  const rows: Pick<Guest, "guest_name" | "phone" | "email">[] = [],
    errors: string[] = [];
  const used = new Set(
    guests
      .flatMap((g) => [recipient(g, "sms"), recipient(g, "email")])
      .filter(Boolean),
  );
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const [guest_name, a = "", b = "", ...rest] = line
      .split(/[\t;,]/)
      .map((s) => s.trim());
    if (
      i === 0 &&
      /^navn$/i.test(guest_name) &&
      /^(telefon|mobil|e-post)$/i.test(a)
    )
      return;
    const entry = {
      guest_name,
      phone: a.includes("@") ? b : a,
      email: a.includes("@") ? a : b,
    };
    const mobile = recipient(entry, "sms"),
      mail = recipient(entry, "email");
    if (
      !guest_name ||
      guest_name.length > 100 ||
      rest.length ||
      (!mobile && !mail) ||
      (entry.phone && !mobile) ||
      (entry.email && !mail)
    )
      errors.push("Rad " + (i + 1) + " · sjekk navn og kontaktinfo.");
    else if (used.has(mobile) || used.has(mail))
      errors.push(
        "Rad " + (i + 1) + " · telefon eller e-post finnes allerede.",
      );
    else {
      if (mobile) used.add(mobile);
      if (mail) used.add(mail);
      rows.push({ guest_name, phone: mobile, email: mail });
    }
  });
  return { rows, errors };
}
