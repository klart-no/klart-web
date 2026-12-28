import { createClient } from "@/lib/supabase/client";
import ContactGrid, { blank } from "./ContactGrid";
import { useState, useEffect } from "react";
import {
  canInvite,
  invitationText,
  destinationOwners,
  batchLimit,
  validateContacts,
  type Contact,
  recipient,
  type Channel,
} from "@/lib/invitations";
import { today, type Guest, type Wedding } from "@/lib/wedding";
type Props = {
  follow?: boolean;
  actor: string;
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
export default function Batch({
  follow = false,
  actor,
  w,
  guests,
  demo,
  busy,
  add,
}: Props) {
  const key = "no-contacts-" + actor + "-" + (w.owner_id || "demo");
  const [restored] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(key) || "null");
    } catch {
      return null;
    }
  });
  const [groupName, rename] = useState<string>(restored?.groupName || "");
  const [group, filter] = useState("");
  const [custom, write] = useState<string>(restored?.custom || "");
  const [input, paste] = useState<Contact[]>(
      () => restored?.input || Array.from({ length: 3 }, blank),
    ),
    [reading, setReading] = useState(false),
    [channel, choose] = useState<Channel>("sms"),
    [reminder, mode] = useState(follow);
  const [enabled, enable] = useState({ sms: false, email: false }),
    [selected, select] = useState<string[]>([]),
    [preview, show] = useState(""),
    [notice, tell] = useState("");
  const [working, wait] = useState(false),
    [results, record] = useState<Result[]>([]);
  const dirty = input.some((row) => row.some(Boolean));
  const [storageError, warn] = useState(false);
  useEffect(() => {
    try {
      if (dirty || custom || groupName)
        sessionStorage.setItem(
          key,
          JSON.stringify({ input, custom, groupName }),
        );
      else sessionStorage.removeItem(key);
      warn(false);
    } catch {
      warn(true);
    }
  }, [input, custom, groupName, dirty, key]);
  const groups = [
    ...new Set(guests.map((g) => g.circle).filter(Boolean)),
  ].sort();
  type Log = {
    id: string;
    channel: Channel;
    state: Result["state"] | "reserved";
    at: string;
    reminder: boolean;
    current: boolean;
  };
  const [summary, report] = useState<{ used: number; history: Log[] } | null>(
    null,
  );
  useEffect(() => {
    if (demo || !w.owner_id) return;
    let active = true;
    const db = createClient();
    const sync = async () => {
      try {
        const { data, error } = await db.rpc("no_delivery_summary", {
          wid: w.owner_id,
        });
        if (active) report(error ? null : data);
      } catch {
        if (active) report(null);
      }
    };
    void sync();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void sync();
    }, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [demo, w.owner_id, working]);
  const [panel, open] = useState<"add" | "select" | "preview" | null>(
    follow ? "select" : null,
  );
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
  const { rows, errors } = validateContacts(input, guests);
  const blocked = new Set(
    summary?.history
      .filter(
        (h) => h.current && h.reminder === reminder && h.state !== "failed",
      )
      .map((h) => h.id),
  );
  const eligible = guests.filter(
    (g) =>
      canInvite(g, reminder) &&
      !blocked.has(g.id) &&
      (!group || g.circle === group),
  );
  const remaining = Math.max(0, batchLimit - (summary?.used || 0));
  const capacity = live ? remaining : batchLimit;
  const owners = destinationOwners(guests, channel);
  const allowed = (g: Guest) => owners.get(recipient(g, channel))?.length === 1;
  const ready = eligible.filter(allowed);
  const chosen = ready.filter((g) => selected.includes(g.id));
  const version = JSON.stringify([
    w.revision,
    custom,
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
    if (
      !chosen.length ||
      chosen.length > batchLimit ||
      version !== preview ||
      working
    )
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
          template: custom,
          channel,
          reminder,
          owner: w.owner_id,
          revision: w.revision,
          targets: chosen.map((g) => ({ id: g.id, revision: g.revision })),
        }),
      });
      if (!res.ok) {
        tell(
          res.status === 422
            ? "Delt kontakt i gjestelisten. Oppdater listen og kontroller alle grupper."
            : res.status === 429
              ? "Utvalget overstiger grensen på 300 forsøk siste 24 timer. Velg færre eller prøv senere."
              : res.status === 409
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
            disabled={working || reading}
            onClick={() => {
              reset();
              open(panel === "add" ? null : "add");
            }}
          >
            Legg til flere
          </button>
          <button
            className="primary"
            disabled={working || reading}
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
        svar. Velg opptil {batchLimit} mottakere om gangen. Maks {batchLimit}{" "}
        utsendingsforsøk per bryllup i løpet av 24 timer, inkludert påminnelser.
      </p>
      {storageError ? (
        <p role="alert">
          Mellomlagring er utilgjengelig. Fullfør før du bytter side.
        </p>
      ) : (
        (dirty || custom || groupName) && (
          <p role="status" className="text-sm text-gold-800">
            Utkast lagret i denne fanen. Det fjernes ved utlogging.
            {dirty && panel !== "add" && (
              <button className="minor ml-3" onClick={() => open("add")}>
                Fortsett med {input.filter((r) => r.some(Boolean)).length} rader
                →
              </button>
            )}
          </p>
        )
      )}
      {!demo && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">
            Utsendingshistorikk ·{" "}
            {summary
              ? remaining + " av 300 forsøk igjen siste 24 timer"
              : "Kvoten er ikke tilgjengelig"}
          </summary>
          <p className="my-2">
            Gjelder automatiske utsendinger. Testmeldinger bruker ingen forsøk.
            Godtatt betyr at tjenesten har mottatt meldingen. Levering er ikke
            bekreftet.
          </p>
          <ul className="max-h-60 divide-y divide-stone-100 overflow-auto">
            {summary?.history.map((h, i) => (
              <li key={i} className="py-2">
                {new Date(h.at).toLocaleString("nb-NO")} ·{" "}
                {guests.find((g) => g.id === h.id)?.guest_name} ·{" "}
                {h.channel === "sms" ? "SMS" : "E-post"} ·{" "}
                {h.reminder ? "Påminnelse" : "Invitasjon"} ·{" "}
                {h.state === "reserved"
                  ? "Avventer bekreftelse"
                  : outcomes[h.state]}
                {!h.current && " · Tidligere QR-kode"}
              </li>
            ))}
          </ul>
        </details>
      )}
      {panel === "add" && (
        <div className="grid min-w-0 gap-3">
          <label className="max-w-sm">
            Gruppe for nye gjester (valgfritt)
            <input
              list="grupper"
              placeholder="F.eks. Familie"
              value={groupName}
              maxLength={60}
              onChange={(e) => rename(e.target.value)}
            />
            <datalist id="grupper">
              {groups.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <ContactGrid
            cells={input}
            update={paste}
            errors={errors}
            busy={busy}
            loading={reading}
            wait={setReading}
          />
          {rows.length + guests.length > 1000 && (
            <p>Maks 1 000 invitasjoner per bryllup.</p>
          )}
          <button
            className="primary justify-self-start"
            disabled={
              busy ||
              reading ||
              !rows.length ||
              errors.length > 0 ||
              rows.length + guests.length > 1000
            }
            onClick={async () => {
              const next = rows.map((r) => ({
                ...r,
                circle: groupName.trim(),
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
                filter(groupName.trim());
                rename("");
                choose(use);
                mode(false);
                select(
                  next
                    .filter((g) => recipient(g, use))
                    .slice(0, batchLimit)
                    .map((g) => g.id),
                );
                paste(Array.from({ length: 3 }, blank));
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
          {!!groups.length && (
            <label>
              Velg gruppe
              <select
                value={group}
                onChange={(e) => {
                  filter(e.target.value);
                  select([]);
                }}
              >
                <option value="">Alle grupper</option>
                {groups.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            Personlig melding (valgfritt)
            <textarea
              rows={3}
              maxLength={600}
              value={custom}
              onChange={(e) => write(e.target.value)}
              placeholder="Bruk standardmeldingen eller skriv din egen tekst"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {["navn", "fornavn", "dato", "svarfrist", "brudepar", "lenke"].map(
              (tag) => (
                <button
                  className="rounded-full bg-gold-100 px-3 py-1 text-sm"
                  key={tag}
                  onClick={() =>
                    write((custom + " {" + tag + "}").trim().slice(0, 600))
                  }
                >
                  {"{" + tag + "}"}
                </button>
              ),
            )}
          </div>
          <p className="text-sm text-stone-600">
            Hver gjest får en personlig svarlenke. Vi legger den til hvis den
            mangler. {ready.length} klare · {eligible.length - ready.length}{" "}
            mangler gyldig eller unik kontaktinfo for valgt kanal.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong>
              {chosen.length} av {batchLimit} valgt
            </strong>
            <button
              className="minor"
              onClick={() => select(ready.slice(0, capacity).map((g) => g.id))}
            >
              Velg opptil {batchLimit}
            </button>
            <button className="minor" onClick={() => select([])}>
              Fjern valg
            </button>
          </div>
          <div className="max-h-64 divide-y divide-stone-200 overflow-auto">
            <div className="hidden sm:grid sm:grid-cols-[1.2fr_1fr_1.6fr] gap-2 text-xs font-semibold text-stone-600 pl-7 py-2 sticky top-0 bg-white">
              <span>Fullt navn</span>
              <span>Telefonnummer</span>
              <span>E-post</span>
            </div>
            {!eligible.length && <p>Ingen mottakere i denne gruppen.</p>}
            {eligible.map((g) => {
              const dest = recipient(g, channel),
                ok = allowed(g);
              return (
                <label key={g.id} className="choice py-2">
                  <input
                    type="checkbox"
                    disabled={
                      !ok ||
                      (!selected.includes(g.id) && chosen.length >= capacity)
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
                  <span className="grid flex-1 min-w-0 gap-2 sm:grid-cols-[1.2fr_1fr_1.6fr]">
                    <span className="wrap-anywhere">{g.guest_name}</span>
                    <span>{g.phone || "—"}</span>
                    <span className="break-all">{g.email || "—"}</span>
                    {!ok && (
                      <small className="sm:col-span-3 text-amber-800">
                        {!dest
                          ? "Mangler gyldig " +
                            (channel === "sms" ? "mobilnummer" : "e-post")
                          : "Delt kontakt med " +
                            guests
                              .filter(
                                (other) =>
                                  other.id !== g.id &&
                                  recipient(other, channel) === dest,
                              )
                              .map((other) => other.guest_name)
                              .join(", ") +
                            ". Rett kontaktinfo eller bruk en annen kanal."}
                      </small>
                    )}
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
                <p className="whitespace-pre-line">
                  {invitationText(w, g, reminder, link(g), custom)}
                </p>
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
          {live && (!summary || chosen.length > capacity) && (
            <p role="alert">Kontroller dagens kvote og velg færre mottakere.</p>
          )}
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
              disabled={working || reading}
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
                (live && (!summary || chosen.length > capacity)) ||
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
