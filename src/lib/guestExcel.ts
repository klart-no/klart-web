import type { Cell, Worksheet } from "exceljs";
import { contactHeader, recipient } from "./invitations.ts";
import type { Guest } from "./wedding";

export const columns = {
  name: "Navn",
  phone: "Telefon",
  email: "E-post",
  seats: "Antall inviterte",
  circle: "Gruppe",
  number: "Invitasjonsnr.",
  label: "Navn på invitasjonen",
};
export const fields = { ...columns, reply: "Kommer", note: "Internt notat" };
export type Field = keyof typeof fields;
export type SheetRow = { line: number } & Record<Field, string>;

export function setupTemplate(ws: Worksheet) {
  ws.columns = Object.values(columns).map((header, i) => ({
    header,
    width: [34, 24, 36, 22, 24, 20, 35][i],
  }));
  ws.getColumn(2).numFmt = "@";
  ws.autoFilter = "A1:G1";
}

function heading(text: string): Field | undefined {
  const key = text.toLowerCase().replace(/[.\s_-]/g, "");
  if (
    [
      "invitasjonsnr",
      "invitasjonnr",
      "invitasjonsnummer",
      "invitationno",
      "invitationnumber",
    ].includes(key)
  )
    return "number";
  if (["navnpåinvitasjonen", "invitasjonsnavn", "invitationname"].includes(key))
    return "label";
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
      number: get("number"),
      label: get("label"),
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

function groupInvitations(rows: SheetRow[]) {
  const groups = new Map<string, SheetRow[]>();
  for (const row of rows) {
    const id = row.number.trim();
    const key = /^[0-9]{1,6}$/.test(id)
      ? String(Number(id))
      : "row-" + row.line;
    const group = groups.get(key) || [];
    group.push(row);
    groups.set(key, group);
  }
  return Array.from(groups.values());
}
export function reviewRows(
  rows: SheetRow[],
  guests: Guest[],
  recipients: Record<number, number> = {},
) {
  const names = new Set(guests.map((g) => key(g.guest_name)));
  const contacts = new Set(
    guests
      .flatMap((g) => [recipient(g, "sms"), recipient(g, "email")])
      .filter(Boolean),
  );
  return groupInvitations(rows).map((group) => {
    const row = group[0],
      number = row.number.trim(),
      grouped = !!number;
    const options = group.filter((r) => r.phone.trim() || r.email.trim());
    const contact =
      options.find((r) => r.line === recipients[row.line]) || options[0] || row;
    const distinct = (field: Field) =>
      Array.from(new Set(group.map((r) => r[field].trim()).filter(Boolean)));
    const labels = distinct("label");
    const name = labels[0] || contact.name.trim(),
      phone = mobile(contact.phone),
      email = recipient({ email: contact.email }, "email");
    const seats = grouped
      ? group.length
      : row.seats.trim()
        ? Number(row.seats)
        : 1;
    const replies = group.map((r) => attendance(r.reply, 1));
    const attending =
      grouped && group.length > 1
        ? replies.every((a) => a === null)
          ? null
          : replies.every((a) => a === 0 || a === 1)
            ? replies.filter((a) => a === 1).length
            : NaN
        : attendance(row.reply, seats);
    const ordered =
      grouped && attending !== null
        ? [...group].sort(
            (a, b) =>
              Number(attendance(b.reply, 1)) - Number(attendance(a.reply, 1)),
          )
        : group;
    const errors: Partial<Record<Field, string>> = {};
    if (!name || name.length > 100)
      errors.name = "Skriv et navn på 1–100 tegn.";
    if (contact.phone.trim() && !phone)
      errors.phone = "Sjekk mobilnummeret. Bruk 8 sifre eller + og landskode.";
    if (contact.email.trim() && !email) errors.email = "Sjekk e-postadressen.";
    if (!Number.isInteger(seats) || seats < 1 || seats > 12)
      errors.seats = "Velg 1–12 inviterte.";
    else if (
      attending !== null &&
      (!Number.isInteger(attending) || attending > seats)
    )
      errors.reply = "Skriv ja, nei eller et antall fra 0 til " + seats + ".";
    if (grouped) {
      if (!/^[0-9]{1,6}$/.test(number) || Number(number) < 1)
        errors.number = "Bruk et nummer fra 1 til 999999.";
      else if (guests.some((g) => g.invitation_no === Number(number)))
        errors.number =
          "Nummeret finnes allerede. Rediger husstanden i gjestelisten.";
      if (group.some((r) => !r.name.trim() || r.name.trim().length > 100))
        errors.name = "Skriv ett fullt navn per rad.";
      if (group.some((r) => r.seats.trim() && Number(r.seats) !== 1))
        errors.seats = "Bruk én rad per person og la antall stå tomt.";
      if (group.length > 1 && Number.isNaN(attending))
        errors.reply =
          "Skriv ja eller nei for hver person, eller la alle svar stå tomme.";
      if (
        distinct("circle").length > 1 ||
        group.some((r) => r.circle.length > 60)
      )
        errors.circle = "Velg én felles gruppe på maks 60 tegn.";
      if (distinct("note").length > 1 || group.some((r) => r.note.length > 500))
        errors.note = "Bruk ett felles notat på maks 500 tegn.";
      if (
        options.length > 1 &&
        !options.some((r) => r.line === recipients[row.line])
      )
        errors.phone = "Velg én mottaker for husstanden.";
    }
    if (
      labels.length > 1 ||
      labels[0]?.length > 100 ||
      (!grouped && labels.length)
    )
      errors.label = "Bruk ett felles navn og fyll inn invitasjonsnr.";
    if (row.circle.length > 60) errors.circle = "Gruppe kan ha maks 60 tegn.";
    if (row.note.length > 500) errors.note = "Notatet kan ha maks 500 tegn.";
    for (const field of Object.keys(fields) as Field[])
      if (group.some((r) => r[field] === unsupported))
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
            circle: distinct("circle")[0] || "",
            note: distinct("note")[0] || "",
            ...(grouped
              ? {
                  invitation_no: Number(number),
                  members: ordered.map((r, i) => ({
                    name: r.name.trim(),
                    slot: String(i),
                    diet: "",
                    allergy: "",
                    consent: false,
                  })),
                }
              : {}),
          };
    if (guest) {
      names.add(key(name));
      if (phone) contacts.add(phone);
      if (email) contacts.add(email);
    }
    return { row, group, options, contact, guest, errors, duplicate };
  });
}
