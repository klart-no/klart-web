/** Personal account operations are only shown on the owner's plan or welcome screen. */
import { useState } from "react";
import { confirmations } from "@/lib/privacy";
import { albumOpen } from "@/lib/guestAccess";
import { today, type Plan } from "@/lib/wedding";
import { formatDate } from "@/lib/format";
import { responseIssue, issue } from "@/lib/diagnostics";
import type { PlannerPage } from "@/lib/plannerPages";

export function Sharing({
  plan,
  go,
}: {
  plan: Plan;
  go: (tab: PlannerPage) => void;
}) {
  const { wedding: w, guests } = plan;
  const day = today();
  const kitchen =
    w.kitchen_token &&
    w.kitchen_until &&
    Date.parse(w.kitchen_until) > Date.now();
  const rows: [PlannerPage, string, string][] = [
    [
      "guests",
      "Invitasjoner",
      !w.event_date || day > w.event_date
        ? "Ingen aktive lenker"
        : guests.length +
          " husstander · " +
          (day > (w.deadline || w.event_date)
            ? "Svar skjult"
            : "Svarfrist " + formatDate(w.deadline || w.event_date)),
    ],
    [
      "catering",
      "Catering",
      kitchen
        ? "Åpen til " +
          new Date(w.kitchen_until!).toLocaleString("nb-NO", {
            timeZone: "Europe/Oslo",
          }) +
          " (norsk tid)"
        : "Ikke delt",
    ],
    [
      "album",
      "Fotoalbum",
      w.album_token && albumOpen(w)
        ? w.album_until
          ? "Åpent ut " + formatDate(w.album_until)
          : "Åpent uten sluttdato"
        : "Ikke delt",
    ],
  ];
  return (
    <section className="panel mx-auto max-w-3xl space-y-3">
      <h2 className="text-2xl">Delte lenker</h2>
      <p>
        Velg hva du vil administrere. Listen viser tilgjengelige lenker, også de
        som ennå ikke er sendt.
      </p>
      {rows.map(([page, label, status]) => (
        <button
          key={page}
          type="button"
          className="flex w-full flex-wrap justify-between gap-2 border-t border-stone-200 py-3 text-left"
          onClick={() => go(page)}
        >
          <strong className="underline">{label}</strong>
          <span>{status} →</span>
        </button>
      ))}
      <p className="text-sm">
        For å stoppe en gammel invitasjon, åpne husstanden i gjestelisten og
        bytt QR-kode.
      </p>
    </section>
  );
}

export default function Privacy({
  account,
  plan,
  busy,
  lock,
  done,
}: {
  account: string;
  plan: Plan | null;
  busy: boolean;
  lock: (value: boolean) => void;
  done: (action: "wedding" | "account") => void;
}) {
  const [message, setMessage] = useState("");
  const [confirming, confirm] = useState(false);
  const action = plan ? "wedding" : "account";
  async function run(
    kind: "export" | "wedding" | "account",
    form?: HTMLFormElement,
  ) {
    if (busy) return;
    const fields = form ? new FormData(form) : null;
    form?.reset();
    lock(true);
    setMessage("Vennligst vent …");
    try {
      const res = await fetch("/api/personvern", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          account,
          action: kind,
          revision: plan?.wedding.revision,
          password: fields?.get("password"),
          confirmation: fields?.get("confirmation"),
        }),
      });
      if (!res.ok) {
        setMessage(
          res.status === 423
            ? "Kontoen krever manuell gjennomgang. Sjekk egne planer, leverandørprofil, filer, administratorrolle eller tofaktorinnlogging."
            : res.status === 403
              ? "Bekreftelsen mislyktes. Kontroller passordet og prøv igjen."
              : res.status === 401
                ? "Logg inn på nytt."
                : res.status === 400
                  ? "Kontroller bekreftelsesteksten og kontoen."
                  : res.status === 409
                    ? "Planen er endret eller det gjenstår filer. Last inn siden på nytt før du fortsetter."
                    : responseIssue(res, "PRIV-001"),
        );
        return;
      }
      const data = await res.json();
      if (kind === "export") {
        const url = URL.createObjectURL(
          new Blob([JSON.stringify(data, null, 2)], {
            type: "application/json",
          }),
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = "NordicOccasions-" + today() + ".json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
        setMessage("Nedlastingen er startet. Oppbevar filen trygt.");
      } else if (data.removed === kind) {
        confirm(false);
        done(kind);
      } else throw Error();
    } catch {
      setMessage(issue("PRIV-001"));
    } finally {
      lock(false);
    }
  }
  return (
    <details
      className="panel mx-auto max-w-3xl"
      onToggle={(e) => {
        if (!e.currentTarget.open) confirm(false);
      }}
    >
      <summary className="cursor-pointer font-medium">
        Personvern og konto
      </summary>
      <div className="mt-4 space-y-4">
        <a
          href="/personvern"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          Les om personvern (utkast)
        </a>
        <h3 className="text-xl">Last ned mine data</h3>
        <p>
          JSON-filen inneholder kontoinformasjon og din egen lagrede plan,
          inkludert gjestesvar, matbehov, tilbud og en liste over bildefiler.
          Last ned selve bildene fra albumet. Andre pars planer og
          leverandørprofiler er ikke med.
        </p>
        <button className="minor" disabled={busy} onClick={() => run("export")}>
          Last ned JSON
        </button>
        <div className="border-t border-stone-200 pt-4">
          <h3 className="text-xl">{plan ? "Slett bryllup" : "Slett konto"}</h3>
          <p className="my-2">
            {plan
              ? "Planen, gjestesvarene, alle bildene, forespørslene og tilbudene slettes permanent. Partneren mister tilgangen. Du beholder kontoen. Vil du også slette kontoen, åpne Personvern og konto igjen på startsiden etterpå."
              : "Kontoen og tilgangen til delte planer fjernes permanent. Andres bryllup beholdes. Leverandører og administratorer trenger manuell gjennomgang."}
          </p>
          {!confirming ? (
            <button
              className="minor text-red-800"
              disabled={busy}
              onClick={() => {
                setMessage("");
                confirm(true);
              }}
            >
              Vis slettevalg
            </button>
          ) : (
            <form
              className="grid gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                void run(action, e.currentTarget);
              }}
            >
              <p className="text-red-800">
                Dette kan ikke angres. Ta vare på data og bilder først.
                {plan &&
                  " Ved avbrudd kan enkelte bilder allerede være slettet."}
              </p>
              <label>
                Passord
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  maxLength={1024}
                />
              </label>
              <label>
                Skriv {confirmations[action]} for å bekrefte
                <input
                  name="confirmation"
                  autoComplete="off"
                  pattern={confirmations[action]}
                  required
                />
              </label>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  className="minor"
                  disabled={busy}
                  onClick={() => confirm(false)}
                >
                  Avbryt
                </button>
                <button
                  className="rounded-xl bg-red-800 px-4 py-2 text-white"
                  disabled={busy}
                >
                  Slett {plan ? "bryllupet" : "kontoen"} permanent
                </button>
              </div>
            </form>
          )}
        </div>
        <p role="status">{message}</p>
      </div>
    </details>
  );
}
