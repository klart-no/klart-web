"use client";
import { useState } from "react";
import { saveBooking } from "./actions";
import BookingCalendar from "@/components/venue-page/BookingCalendar";
import { inboxUrl } from "./model";
import { todayIso } from "@/lib/dates";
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
    <div className="planner space-y-4 rounded-2xl border border-stone-200 bg-white p-5">
      {!bid && (
        <>
          <h2 className="text-2xl">Sjekk dato</h2>
          <BookingCalendar
            unavailable={blocked}
            selected={day}
            onSelect={setDay}
          />
          <p className="text-sm" role="status">
            {day
              ? formatDate(day) +
                " · " +
                (blocked.includes(day)
                  ? "Opptatt"
                  : day < todayIso()
                    ? "Velg en fremtidig dato"
                    : "Bekreft ledighet med leverandøren.")
              : "Velg datoen fra Mitt bryllup"}
          </p>
        </>
      )}
      <details>
        <summary
          className={
            bid
              ? "cursor-pointer font-semibold"
              : "primary cursor-pointer list-none text-center"
          }
        >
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
              const error = await saveBooking({ listing, bid, day, brief });
              if (error) report(error);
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
            Test · Uforpliktende. Leverandøren får datoen og teksten i
            innboksen. E-postvarsler er valgfrie. Utelat personlige
            gjesteopplysninger.
          </p>
          {bid && (
            <p>{day ? formatDate(day) : "Velg datoen fra Mitt bryllup"}</p>
          )}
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
            disabled={
              !day ||
              blocked.includes(day) ||
              (!bid && day < todayIso()) ||
              busy
            }
          >
            {busy ? "Sender …" : "Send testforespørsel"}
          </button>
        </form>
      </details>
    </div>
  );
}
