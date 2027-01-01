import type { Cell, Worksheet } from "exceljs";
import { contactHeader, recipient } from "./invitations.ts";
import type { Guest } from "./wedding";

export const columns = {
  name: "Navn",
  phone: "Telefon",
  email: "E-post",
  seats: "Antall inviterte",
  circle: "Gruppe",
};
export const fields = { ...columns, reply: "Kommer", note: "Internt notat" };
export type Field = keyof typeof fields;
export type SheetRow = { line: number } & Record<Field, string>;

export function setupTemplate(ws: Worksheet) {
  ws.columns = Object.values(columns).map((header, i) => ({
    header,
    width: [34, 24, 36, 22, 24][i],
  }));
  ws.getColumn(2).numFmt = "@";
  ws.autoFilter = "A1:E1";
}

function heading(text: string): Field | undefined {
  const key = text.toLowerCase().replace(/[.\s_-]/g, "");
  const contact = contactHeader(key);
  if (
    contact === 0 ||
    ["navnpågjest", "navnpågjestellerhusstand", "husstand"].includes(key)
  )
    return "name";
  if (contact === 1 || key === "mobilnr" || key === "telefonnr") return "phone";
  if (contact === 2) return "email";
  if (
    [
      "inviterte",
      "antall",
      "antallinviterte",
      "antallgjester",
      "antallpersoner",
      "seats",
    ].includes(key)
  )
    return "seats";
  if (["gruppe", "bordgruppe", "group"].includes(key)) return "circle";
  if (["kommer", "antallsomkommer", "attending"].includes(key)) return "reply";
  if (["hilsen", "note", "notat", "interntnotat"].includes(key)) return "note";
}

const unsupported = "Ugyldig Excel-verdi";
function readCell(cell: Cell) {
  const value = cell.value;
  if (value == null) return "";
  if (typeof value === "number" || typeof value === "string")
    return String(value).trim();
  if (
    typeof value === "object" &&
    ("hyperlink" in value || "richText" in value)
  )
    return cell.text.trim();
  // A formula result can be stale. Never evaluate formulas or use them as contact details.
  return unsupported;
}

export function readSheet(ws: Worksheet): SheetRow[] {
  const map = new Map<Field, number>();
  let status = 0;
  ws.getRow(1).eachCell((cell, i) => {
    const label = cell.text.trim();
    if (label.toLowerCase() === "status") status = i;
    const field = heading(label);
    if (!field) return;
    if (map.has(field))
      throw Error("Flere kolonner for " + fields[field] + ". Behold bare én.");
    map.set(field, i);
  });
  if (!map.has("name"))
    throw Error("Mangler kolonnen Navn på første rad i det første arket.");
  const rows: SheetRow[] = [];
  ws.eachRow((row, line) => {
    if (line === 1) return;
    function get(field: Field) {
      const i = map.get(field);
      return i ? readCell(row.getCell(i)) : "";
    }
    const data = {
      name: get("name"),
      phone: get("phone"),
      email: get("email"),
      seats: get("seats"),
      circle: get("circle"),
      reply: get("reply") || (status ? readCell(row.getCell(status)) : ""),
      note: get("note"),
    };
    if (!Object.values(data).some(Boolean)) return;
    if (rows.length === 1000)
      throw Error("Velg en fil med maks 1 000 utfylte rader.");
    rows.push({ line, ...data });
  });
  return rows;
}

function mobile(value: string) {
  const raw = value.replace(/[\s().-]/g, "").replace(/^00/, "+");
  const phone = /^47[49]\d{7}$/.test(raw) ? "+" + raw : raw;
  if (phone.startsWith("+47") && !/^\+47[49]\d{7}$/.test(phone)) return "";
  return recipient({ phone }, "sms");
}

const key = (name: string) =>
  name.trim().replace(/\s+/g, " ").toLocaleLowerCase("nb-NO");
function attendance(value: string, seats: number) {
  const reply = key(value);
  if (["", "venter", "ikke sendt", "ubesvart"].includes(reply)) return null;
  if (["ja", "kommer", "yes"].includes(reply)) return seats;
  if (["nei", "kommer ikke", "no"].includes(reply)) return 0;
  return /^\d+$/.test(reply) ? Number(reply) : NaN;
}

export function reviewRows(rows: SheetRow[], guests: Guest[]) {
  const names = new Set(guests.map((g) => key(g.guest_name)));
  const contacts = new Set(
    guests
      .flatMap((g) => [recipient(g, "sms"), recipient(g, "email")])
      .filter(Boolean),
  );
  return rows.map((row) => {
    const name = row.name.trim(),
      phone = mobile(row.phone),
      email = recipient({ email: row.email }, "email");
    const seats = row.seats.trim() ? Number(row.seats) : 1;
    const attending = attendance(row.reply, seats);
    const errors: Partial<Record<Field, string>> = {};
    if (!name || name.length > 100)
      errors.name = "Skriv et navn på 1–100 tegn.";
    if (row.phone.trim() && !phone)
      errors.phone = "Sjekk mobilnummeret. Bruk 8 sifre eller + og landskode.";
    if (row.email.trim() && !email) errors.email = "Sjekk e-postadressen.";
    if (!Number.isInteger(seats) || seats < 1 || seats > 12)
      errors.seats = "Velg 1–12 inviterte.";
    else if (
      attending !== null &&
      (!Number.isInteger(attending) || attending > seats)
    )
      errors.reply = "Skriv ja, nei eller et antall fra 0 til " + seats + ".";
    if (row.circle.length > 60) errors.circle = "Gruppe kan ha maks 60 tegn.";
    if (row.note.length > 500) errors.note = "Notatet kan ha maks 500 tegn.";
    for (const field of Object.keys(fields) as Field[])
      if (row[field] === unsupported)
        errors[field] =
          "Erstatt formelen eller celleverdien med vanlig tekst eller tall.";
    const invalid = Object.keys(errors).length > 0;
    if (!invalid) {
      if (contacts.has(phone))
        errors.phone = "Mobilnummeret er allerede i bruk.";
      if (contacts.has(email))
        errors.email = "E-postadressen er allerede i bruk.";
      if (!phone && !email && names.has(key(name)))
        errors.name = "Navnet finnes allerede. Legg til unik kontaktinfo.";
    }
    const duplicate = !invalid && Object.keys(errors).length > 0;
    const guest =
      invalid || duplicate
        ? null
        : {
            guest_name: name,
            seats,
            attending,
            phone,
            email,
            circle: row.circle.trim(),
            note: row.note.trim(),
          };
    if (guest) {
      names.add(key(name));
      if (phone) contacts.add(phone);
      if (email) contacts.add(email);
    }
    return { row, guest, errors, duplicate };
  });
}
