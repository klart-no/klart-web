import { useState, useEffect } from "react";
import {
  canInvite,
  invitationText,
  parseGroup,
  recipient,
  type Channel,
} from "@/lib/invitations";
import { today, type Guest, type Wedding } from "@/lib/wedding";
type Props = {
  w: Wedding;
  guests: Guest[];
  demo: boolean;
  busy: boolean;
  add: (rows: Guest[]) => Promise<boolean>;
};
type Result = { id: string; state: "accepted" | "unknown" | "failed" };
const outcomes = {
  accepted: "Godtatt av tjenesten",
  unknown: "Uavklart · sjekk hos leverandøren",
  failed: "Avvist",
};
export default function Batch({ w, guests, demo, busy, add }: Props) {
  const [input, paste] = useState(""),
    [channel, choose] = useState<Channel>("sms"),
    [reminder, mode] = useState(false);
  const [enabled, enable] = useState({ sms: false, email: false }),
    [selected, select] = useState<string[]>([]),
    [preview, show] = useState(""),
    [notice, tell] = useState("");
  const [working, wait] = useState(false),
    [results, record] = useState<Result[]>([]);
  const [panel, open] = useState<"add" | "select" | "preview" | null>(null);
  useEffect(() => {
    if (!demo)
      fetch("/api/utsending", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((v) => {
          if (v) enable(v);
        })
        .catch(() => {});
  }, [demo]);
  const live = !demo && enabled[channel];
  const { rows, errors } = parseGroup(input, guests);
  const eligible = guests.filter((g) => canInvite(g, reminder));
  const counts = new Map<string, number>();
  for (const g of eligible) {
    const dest = recipient(g, channel);
    counts.set(dest, (counts.get(dest) || 0) + 1);
  }
  const allowed = (g: Guest) =>
    !!recipient(g, channel) && counts.get(recipient(g, channel)) === 1;
  const ready = eligible.filter(allowed);
  const chosen = ready.filter((g) => selected.includes(g.id));
  const version = JSON.stringify([
    w.revision,
    channel,
    reminder,
    live,
    chosen.map((g) => [g.id, g.revision]),
  ]);
  const expired = today() > (w.deadline || w.event_date);
  function reset() {
    select([]);
    show("");
    tell("");
    record([]);
  }
  function link(g: Guest) {
    return (
      (live ? "https://www.nordicoccasions.no" : location.origin) +
      "/invitasjon#" +
      (demo ? "demo-" : "") +
      g.token
    );
  }
  async function send() {
    if (!chosen.length || chosen.length > 50 || version !== preview || working)
      return;
    if (!live) {
      tell(
        "Test fullført · " +
          chosen.length +
          " personlige meldinger. Ingen meldinger ble sendt. Åpne en invitasjon nedenfor for å prøve svarskjemaet.",
      );
      return;
    }
    if (
      expired ||
      !confirm(
        "Send " +
          chosen.length +
          " separate " +
          (channel === "sms" ? "SMS-er" : "e-poster") +
          " nå? Dette kan koste penger. Sjekk at mottakerne ønsker invitasjonen og har tilgang til nettstedet.",
      )
    )
      return;
    wait(true);
    tell("");
    record([]);
    try {
      const res = await fetch("/api/utsending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirm: true,
          channel,
          reminder,
          owner: w.owner_id,
          revision: w.revision,
          targets: chosen.map((g) => ({ id: g.id, revision: g.revision })),
        }),
      });
      if (!res.ok) {
        tell(
          res.status === 409
            ? "Utsending stoppet. Sjekk tidligere utsendinger, svarfrist og dagsgrense, og oppdater listen."
            : "Kunne ikke bekrefte utsendingen. Kontroller status før du prøver igjen.",
        );
        return;
      }
      const { results }: { results: Result[] } = await res.json();
      record(results);
      tell(
        results.filter((r) => r.state === "accepted").length +
          " av " +
          results.length +
          " godtatt for sending. Levering er ikke bekreftet.",
      );
      open("select");
      select([]);
      document.dispatchEvent(new Event("visibilitychange"));
    } catch {
      tell("Uavklart utsending. Sjekk hos leverandøren før du gjør noe mer.");
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Invitasjoner</p>
          <h2 className="text-2xl">Inviter flere samtidig</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className="secondary"
            disabled={working}
            onClick={() => {
              reset();
              open(panel === "add" ? null : "add");
            }}
          >
            Legg til flere
          </button>
          <button
            className="primary"
            disabled={working}
            onClick={() => {
              reset();
              open(panel === "select" ? null : "select");
            }}
          >
            Velg mottakere
          </button>
        </div>
      </div>
      <p className="text-sm">
        Én personlig lenke per rad. Bruk én rad per person for individuelle
        svar. Velg opptil 50 mottakere om gangen.
      </p>
      {panel === "add" && (
        <div className="grid gap-3">
          <label>
            Lim inn navn, mobilnummer og/eller e-post
            <textarea
              value={input}
              rows={5}
              maxLength={350000}
              onChange={(e) => {
                paste(e.target.value);
                tell("");
              }}
              placeholder={
                "Kari Nordmann; 90000001; kari@example.no\nOla Nordmann; ola@example.no"
              }
            />
          </label>
          <p className="text-sm">
            Kopier kolonner fra Excel eller bruk semikolon. Én person per linje.
            For husstander kan du bruke Excel-malen nedenfor.
          </p>
          {errors.length > 0 && (
            <div role="alert" className="max-h-32 overflow-auto">
              {errors.map((e) => (
                <p key={e}>{e}</p>
              ))}
            </div>
          )}
          {rows.length > 0 && (
            <ul className="max-h-48 divide-y divide-stone-200 overflow-auto">
              {rows.map((r, i) => (
                <li key={i} className="py-2 text-sm">
                  {r.guest_name} · {r.phone} {r.email}
                </li>
              ))}
            </ul>
          )}
          {rows.length + guests.length > 1000 && (
            <p>Maks 1 000 invitasjoner per bryllup.</p>
          )}
          <button
            className="primary justify-self-start"
            disabled={
              busy ||
              !rows.length ||
              errors.length > 0 ||
              rows.length + guests.length > 1000
            }
            onClick={async () => {
              const next = rows.map((r) => ({
                ...r,
                id: crypto.randomUUID(),
                token: crypto.randomUUID(),
                attending: null,
                seats: 1,
                note: "",
              }));
              if (await add(next)) {
                const use =
                  next.filter((g) => g.phone).length >=
                  next.filter((g) => g.email).length
                    ? "sms"
                    : "email";
                choose(use);
                mode(false);
                select(
                  next
                    .filter((g) => recipient(g, use))
                    .slice(0, 50)
                    .map((g) => g.id),
                );
                paste("");
                open("select");
                tell(
                  next.length + " lagt til. Sjekk utvalget før du fortsetter.",
                );
              }
            }}
          >
            Legg til {rows.length} gjester
          </button>
        </div>
      )}
      {panel === "select" && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              Kanal
              <select
                value={channel}
                onChange={(e) => {
                  reset();
                  choose(e.target.value as Channel);
                }}
              >
                <option value="sms">SMS</option>
                <option value="email">E-post</option>
              </select>
            </label>
            <label>
              Type melding
              <select
                value={reminder ? "remind" : "invite"}
                onChange={(e) => {
                  reset();
                  mode(e.target.value === "remind");
                }}
              >
                <option value="invite">Invitasjon · ikke sendt</option>
                <option value="remind">Påminnelse · sendt uten svar</option>
              </select>
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong>{chosen.length} av 50 valgt</strong>
            <button
              className="minor"
              onClick={() => select(ready.slice(0, 50).map((g) => g.id))}
            >
              Velg opptil 50
            </button>
            <button className="minor" onClick={() => select([])}>
              Fjern valg
            </button>
          </div>
          <div className="max-h-64 divide-y divide-stone-200 overflow-auto">
            {!eligible.length && <p>Ingen mottakere i denne gruppen.</p>}
            {eligible.map((g) => {
              const dest = recipient(g, channel),
                ok = allowed(g);
              return (
                <label key={g.id} className="choice py-2">
                  <input
                    type="checkbox"
                    disabled={
                      !ok || (!selected.includes(g.id) && chosen.length >= 50)
                    }
                    checked={ok && selected.includes(g.id)}
                    onChange={(e) =>
                      select(
                        e.target.checked
                          ? [...selected, g.id]
                          : selected.filter((id) => id !== g.id),
                      )
                    }
                  />
                  <span>
                    {g.guest_name}
                    <small className="block text-stone-600">
                      {!dest
                        ? "Mangler gyldig " +
                          (channel === "sms" ? "mobilnummer" : "e-post")
                        : ok
                          ? dest
                          : "Samme kontakt på flere rader · sjekk gjestelisten"}
                    </small>
                  </span>
                </label>
              );
            })}
          </div>
          <button
            className="primary"
            disabled={!chosen.length}
            onClick={() => {
              show(version);
              open("preview");
              tell("");
              record([]);
            }}
          >
            Forhåndsvis {chosen.length} meldinger
          </button>
        </div>
      )}
      {(panel === "preview" || panel === "select") && (
        <p className="rounded-xl bg-gold-100 p-3 text-sm">
          {live
            ? "Aktiv utsending · hver mottaker får sin egen melding."
            : "Testmodus · ingen meldinger sendes. " +
              (demo
                ? "Demolenker virker bare i denne nettleseren."
                : "Utsending er ikke aktivert for denne kontoen.")}{" "}
          Nettstedets passord kreves i testperioden.
        </p>
      )}
      {notice && (
        <p role="status" className="font-medium">
          {notice}
        </p>
      )}
      {!!results.length && (
        <ul className="max-h-52 overflow-auto">
          {results.map((r) => (
            <li key={r.id}>
              {guests.find((g) => g.id === r.id)?.guest_name} ·{" "}
              {outcomes[r.state]}
            </li>
          ))}
        </ul>
      )}
      {panel === "preview" && (
        <div className="space-y-3">
          <h3 className="text-xl">
            {chosen.length} personlige{" "}
            {channel === "sms" ? "SMS-er" : "e-poster"}
          </h3>
          <div className="max-h-80 divide-y divide-stone-200 overflow-auto">
            {chosen.map((g) => (
              <article className="space-y-2 py-3 text-sm" key={g.id}>
                <b>{recipient(g, channel)}</b>
                <p>{invitationText(w, g, reminder, link(g))}</p>
                <a
                  className="minor"
                  href={link(g)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Åpne invitasjon
                </a>
              </article>
            ))}
          </div>
          {expired && (
            <p role="alert">
              Svarfristen er utløpt. Endre dato under Innstillinger.
            </p>
          )}
          {version !== preview && (
            <p role="alert">
              Utvalget er endret. Gå tilbake og kontroller mottakerne.
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              className="secondary"
              disabled={working}
              onClick={() => {
                open("select");
                tell("");
              }}
            >
              Tilbake til utvalget
            </button>
            <button
              className="primary"
              disabled={
                busy ||
                working ||
                !chosen.length ||
                version !== preview ||
                expired
              }
              onClick={send}
            >
              {working
                ? "Sender …"
                : live
                  ? "Send " + chosen.length + " meldinger"
                  : "Test " + chosen.length + " meldinger"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
