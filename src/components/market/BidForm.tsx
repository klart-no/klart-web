import { useState } from "react";
import { issue } from "@/lib/diagnostics";
import { createClient } from "@/lib/supabase/client";
import { formatNok } from "@/lib/format";
import { today } from "@/lib/wedding";
import { Breakdown, readLines } from "./Breakdown";
import Inclusions from "./Inclusions";
import type { Job, Profile } from "./Supplier";

export default function BidForm({
  job,
  account,
  profiles,
  done,
}: {
  job: Job;
  account: string;
  profiles: Profile[];
  done: () => void;
}) {
  const [fixed, base] = useState(""),
    [per, rate] = useState("0"),
    [variable, toggle] = useState(false),
    [busy, wait] = useState(false),
    [error, show] = useState("");
  const bookable =
    job.kind === "dj" || job.kind === "photographer" || job.kind === "rental";
  const times = job.details?.time.match(/(\d{2}:\d{2})–(\d{2}:\d{2})/);
  const total = Number(fixed) + job.guests * (variable ? Number(per) : 0);
  return (
    <details className="border-t border-stone-200 pt-4">
      <summary className="primary w-fit cursor-pointer list-none">
        Gi privat tilbud →
      </summary>
      <form
        className="mt-4 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || !total) return;
          const fields = new FormData(e.currentTarget);
          const values = Object.fromEntries(fields);
          if (
            String(values.included).trim().length < 3 ||
            String(values.included).length > 600
          ) {
            show(
              "Velg hva som er inkludert, eller skriv 3–600 tegn under Annet.",
            );
            return;
          }
          if (bookable && values.start === values.finish) {
            show("Velg ulike klokkeslett for start og slutt.");
            return;
          }
          const lines = readLines(fields, job.details?.requirements || []);
          if (
            new Set(lines.map((l) => l.name.toLowerCase())).size !==
            lines.length
          ) {
            show("Bruk et unikt navn for hvert tillegg.");
            return;
          }
          if (
            !confirm(
              "Sende tilbud med grunnpris på " +
                formatNok(total) +
                " til bryllup #" +
                job.id.slice(0, 8) +
                "? Du kan sende ett tilbud per forespørsel.",
            )
          )
            return;
          wait(true);
          show("");
          try {
            const { error } = await createClient().rpc(
              bookable ? "no_market_offer" : "no_market_bid",
              {
                payload: { ...values, lines, request: job.id },
              },
            );
            if (error) throw error;
            done();
          } catch {
            show(
              issue(
                "OFFER-004",
                "unknown",
                "Kunne ikke sende. Oppdater listen og sjekk om forespørselen fortsatt er åpen, eller om tilbudet allerede er sendt.",
              ),
            );
          } finally {
            wait(false);
          }
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {profiles.length === 1 ? (
            <input type="hidden" name="listing" value={profiles[0].id} />
          ) : (
            <label className="sm:col-span-2">
              Profil
              <select required name="listing">
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Fast pris inkl. avgifter (kr)
            <input
              name="fixed"
              type="number"
              required
              min={0}
              max={100000000}
              value={fixed}
              onChange={(e) => base(e.target.value)}
            />
          </label>
          <label>
            Tilbudet gjelder til
            <input
              name="valid_until"
              type="date"
              min={today()}
              max={job.day}
              required
            />
          </label>
          <label className="choice sm:col-span-2">
            <input
              type="checkbox"
              checked={variable}
              onChange={(e) => toggle(e.target.checked)}
            />
            Legg til pris per gjest
          </label>
          {variable ? (
            <label>
              Per gjest inkl. avgifter (kr)
              <input
                name="per"
                type="number"
                required
                min={0}
                max={1000000}
                value={per}
                onChange={(e) => rate(e.target.value)}
              />
            </label>
          ) : (
            <input type="hidden" name="per" value="0" />
          )}
        </div>
        {bookable && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              Fra
              <input
                type="time"
                required
                name="start"
                defaultValue={times?.[1]}
              />
            </label>
            <label>
              Til
              <input
                type="time"
                required
                name="finish"
                defaultValue={times?.[2]}
              />
            </label>
            <input type="hidden" name="bookable" value="yes" />
          </div>
        )}
        <Inclusions kind={job.kind} />
        <label>
          Ikke inkludert
          <textarea
            rows={1}
            name="excluded"
            required
            maxLength={400}
            defaultValue="Ingen"
          />
        </label>
        {bookable && (
          <label className="sm:col-span-2">
            Vilkår
            <textarea
              rows={2}
              name="terms"
              required
              minLength={3}
              maxLength={900}
              defaultValue="Privat testbooking uten betaling eller bindende avtale."
            />
          </label>
        )}
        <Breakdown requirements={job.details?.requirements || []} />
        <p className="rounded-xl bg-gold-50 p-4 font-semibold">
          {profiles.length === 1 && (
            <span className="block text-sm">{profiles[0].name}</span>
          )}
          Grunnpris uten tillegg · {formatNok(total)} for {job.guests} gjester
        </p>
        <label className="choice">
          <input type="checkbox" required name="consent" value="yes" />
          Jeg deler tilbudet, profilnavnet og {account} med paret. Dette er{" "}
          {bookable
            ? "en test. Ved aksept blir datoen automatisk reservert i kalenderen min. Ingen betaling eller bindende avtale."
            : "ingen bestilling."}
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy || total <= 0}>
          {busy ? "Sender …" : "Send privat tilbud"}
        </button>
      </form>
    </details>
  );
}
