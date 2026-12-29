"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import BookingCalendar from "@/components/venue-page/BookingCalendar";
import { inboxUrl, problem } from "./model";
import { formatDate } from "@/lib/format";

type Props = {
  listing?: string;
  bid?: string;
  date?: string;
  blocked?: string[];
  suggestion?: string;
};
export default function Enquiry({
  listing,
  bid,
  date,
  blocked = [],
  suggestion,
}: Props) {
  const [day, setDay] = useState(date || ""),
    [notice, report] = useState(""),
    [busy, set] = useState(false),
    [sent, finish] = useState(false);
  if (sent)
    return (
      <p role="status">
        Forespørsel sendt.{" "}
        <a
          href={inboxUrl}
          className="underline"
          onClick={() => {
            if (bid) window.location.reload();
          }}
        >
          Åpne samtalen i Mine tilbud →
        </a>
      </p>
    );
  return (
    <details className="planner rounded-2xl border border-stone-200 bg-white p-5">
      <summary className="cursor-pointer font-semibold">
        {bid ? "Be om endelig tilbud" : "Send forespørsel"}
      </summary>
      <form
        className="mt-4 grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const brief = String(
            new FormData(e.currentTarget).get("brief"),
          ).trim();
          const form = e.currentTarget;
          set(true);
          report("");
          try {
            const db = createClient();
            const { data } = await db.auth.getUser();
            if (!data.user) {
              report("Logg inn og opprett et bryllup med dato først.");
              return;
            }
            const { error } = await db.rpc("no_booking_begin", {
              payload: { listing, bid, day, brief },
            });
            if (error) report(problem(error));
            else {
              delete form.dataset.draft;
              finish(true);
            }
          } catch {
            report("Sjekk nettforbindelsen.");
          } finally {
            set(false);
          }
        }}
      >
        <p>
          Test · Uforpliktende. Leverandøren får datoen og teksten i innboksen.
          Ingen e-post eller SMS sendes. Utelat personlige gjesteopplysninger.
        </p>
        {!bid && (
          <div className="max-w-sm">
            <BookingCalendar
              unavailable={blocked}
              selected={day}
              onSelect={setDay}
            />
          </div>
        )}
        <p>{day ? formatDate(day) : "Velg datoen fra Mitt bryllup"}</p>
        <label>
          Sted, gjesteantall, klokkeslett og ønsker
          <textarea
            required
            minLength={3}
            maxLength={1500}
            name="brief"
            rows={4}
            defaultValue={suggestion}
          />
        </label>
        {notice && (
          <p role="alert">
            {notice}{" "}
            <a className="underline" href={inboxUrl}>
              Mitt bryllup
            </a>
          </p>
        )}
        <button
          className="primary"
          disabled={!day || blocked.includes(day) || busy}
        >
          {busy ? "Sender …" : "Send testforespørsel"}
        </button>
      </form>
    </details>
  );
}
