"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { issue } from "@/lib/diagnostics";
import { syncAdvice } from "@/lib/ical/advice";
import { createClient } from "@/lib/supabase/client";
import {
  connectCalendar,
  disconnectCalendar,
  syncCalendar,
  type CalendarResult,
} from "./calendarActions";

type Status = {
  host: string;
  status: "pending" | "active" | "error";
  last_error: string | null;
  last_synced_at: string | null;
  day_count: number | null;
};

// Connect a private calendar link (iCal). The link is sent to the server once
// and never shown again: this screen only knows the site name and the result.
export default function CalendarLink({ listing }: { listing: string }) {
  const [status, setStatus] = useState<Status | null | undefined>(undefined);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const router = useRouter();

  async function load() {
    const { data, error } = await createClient().rpc(
      "no_calendar_feed_status",
      {
        p_listing: listing,
      },
    );
    if (error) {
      setLoadFailed(true);
      setMessage(issue("CAL-001", "database"));
      return;
    }
    setLoadFailed(false);
    setStatus((data as Status[] | null)?.[0] ?? null);
  }
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listing]);

  async function act(run: () => Promise<CalendarResult>, done: string) {
    setBusy(true);
    setMessage("");
    let result: CalendarResult;
    try {
      result = await run();
    } catch {
      result = { ok: false, message: issue("CAL-001") };
    }
    setMessage(result.ok ? done : result.message);
    await load();
    // Refresh the busy days from the server without leaving this page.
    if (result.ok) {
      setFormKey((k) => k + 1);
      router.refresh();
    }
    setBusy(false);
  }

  const synced = status?.last_synced_at
    ? new Date(status.last_synced_at).toLocaleString("nb-NO", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : null;

  return (
    <section className="space-y-3" aria-labelledby={`cal-${listing}`}>
      <h4 id={`cal-${listing}`} className="text-lg">
        Koble kalenderen din
      </h4>
      <p>
        Lim inn den private iCal-lenken fra Google, Outlook eller Apple. Vi
        henter bare datoer du er opptatt, aldri tittel, sted eller deltakere.
        Avtaler markert som «ledig» blokkerer ikke datoen.
      </p>
      {status === undefined && !loadFailed && <p>Henter status…</p>}
      {status && (
        <p role="status">
          Koblet til {status.host}.{" "}
          {status.status === "active" && synced
            ? `Sist oppdatert ${synced} · ${status.day_count ?? 0} opptatte datoer.`
            : status.status === "error"
              ? syncAdvice(status.last_error ?? "other")
              : "Venter på første henting."}
        </p>
      )}
      {status !== undefined && (
        <form
          key={formKey}
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const link = String(new FormData(form).get("link") ?? "");
            void act(
              () => connectCalendar(listing, link),
              "Kalenderen er koblet til.",
            );
          }}
        >
          <label className="block space-y-1 font-medium">
            <span>
              {status ? "Ny kalenderlenke" : "Privat kalenderlenke (iCal)"}
            </span>
            <input
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-3 font-normal focus:border-gold-500 focus:outline-none"
              required
              name="link"
              type="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="https://…"
            />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button
              className="rounded-lg bg-navy-900 px-6 py-3 font-medium text-white hover:opacity-90 disabled:opacity-50"
              disabled={busy}
            >
              {busy ? "Kobler til…" : status ? "Bytt lenke" : "Koble til"}
            </button>
            {status && (
              <>
                <button
                  type="button"
                  className="rounded-lg border border-gold-500 bg-white px-5 py-3 font-medium text-navy-900 hover:bg-gold-50 disabled:opacity-50"
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () => syncCalendar(listing),
                      "Kalenderen er oppdatert.",
                    )
                  }
                >
                  Oppdater nå
                </button>
                <button
                  type="button"
                  className="rounded-lg border border-gold-500 bg-white px-5 py-3 font-medium text-navy-900 hover:bg-gold-50 disabled:opacity-50"
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () => disconnectCalendar(listing),
                      "Kalenderen er koblet fra.",
                    )
                  }
                >
                  Koble fra
                </button>
              </>
            )}
          </div>
        </form>
      )}
      <details>
        <summary className="cursor-pointer font-medium">
          Hvor finner jeg lenken?
        </summary>
        <ul className="mt-2 list-inside list-disc space-y-1">
          <li>
            Google: Innstillinger → velg kalender → «Hemmelig adresse i
            iCal-format»
          </li>
          <li>
            Outlook: Innstillinger → Kalender → Delte kalendere → Publiser
          </li>
          <li>Apple: Kalender i iCloud → Del → Offentlig kalender</li>
        </ul>
      </details>
      <p className="text-sm">
        Lenken er hemmelig: alle som har den kan se kalenderen din. Vi lagrer
        den kryptert og viser den aldri igjen. Du kan når som helst koble fra
        eller lage en ny lenke hos kalenderleverandøren.
      </p>
      {message && <p role="alert">{message}</p>}
    </section>
  );
}
