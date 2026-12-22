"use client";
import { useState } from "react";
import { todayIso } from "@/lib/dates";
import { fieldClass, labelClass } from "@/components/ui/formStyles";
export default function VenueQuestion({
  name,
  capacity,
  date,
}: {
  name: string;
  capacity: number;
  date?: string;
}) {
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState(false);
  return (
    <form
      className="space-y-4 rounded-2xl bg-white p-6 shadow-sm"
      onChange={() => {
        setDraft("");
        setCopied(false);
      }}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        setDraft(
          `Hei! Vi planlegger ${data.get("event")} for ${data.get("guests")} gjester${data.get("date") ? " den " + data.get("date") : " (dato ikke bestemt)"}. Har dere ledig på ${name}, og hva er inkludert i prisen?\n${data.get("message")}`,
        );
      }}
    >
      <h2 className="text-2xl">Spør om pris og ledighet</h2>
      <p className="text-sm text-stone-600">
        Lag et utkast uten å avtale befaring. Ingen melding sendes.
      </p>
      <label className={labelClass}>
        Anledning
        <select name="event" className={fieldClass}>
          {[
            "bryllup",
            "bursdag",
            "firmafest",
            "konfirmasjon",
            "et arrangement",
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        Dato (valgfritt)
        <input
          className={fieldClass}
          name="date"
          type="date"
          defaultValue={date}
          min={todayIso()}
        />
      </label>
      <label className={labelClass}>
        Antall gjester
        <input
          required
          name="guests"
          type="number"
          min="1"
          max={capacity}
          placeholder={"Maks " + capacity}
          className={fieldClass}
        />
      </label>
      <label className={labelClass}>
        Andre spørsmål
        <textarea name="message" rows={2} className={fieldClass} />
      </label>
      <button className="w-full rounded-lg bg-navy-900 p-3 text-white">
        Lag forespørsel
      </button>
      {draft && (
        <div aria-live="polite">
          <p className="mb-3 whitespace-pre-line wrap-anywhere">{draft}</p>
          <button
            type="button"
            className="underline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(draft);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? "Kopiert" : "Kopier tekst"}
          </button>
        </div>
      )}
    </form>
  );
}
