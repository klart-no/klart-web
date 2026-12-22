"use client";
import { useState, useEffect } from "react";
import { demoKey, type Plan, type Invite, today } from "@/lib/wedding";
import { formatDate } from "@/lib/format";

async function request(count?: number, note = ""): Promise<Invite> {
  const token = window.location.hash.slice(1);
  if (token.startsWith("demo-")) {
    const raw = localStorage.getItem(demoKey);
    if (!raw)
      throw Error(
        "Demoinvitasjonen kan bare åpnes i nettleseren der den ble laget.",
      );
    const { wedding, guests }: Plan = JSON.parse(raw);
    const guest = guests.find((g) => g.token === token.slice(5));
    if (!guest) throw Error("Ugyldig invitasjon.");
    const deadline = wedding.deadline || wedding.event_date;
    const closed = today() > deadline;
    if (count !== undefined) {
      if (closed || count < 0 || count > guest.seats)
        throw Error("Svaret kunne ikke registreres.");
      guest.attending = count;
      guest.note = note;
      localStorage.setItem(demoKey, JSON.stringify({ wedding, guests }));
    }
    return { ...wedding, ...guest, deadline, closed };
  }
  if (!token) throw Error("Åpne hele lenken fra invitasjonen.");
  const r = await fetch("/api/invitasjon", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, count, note }),
    cache: "no-store",
  });
  if (!r.ok)
    throw Error(
      r.status === 401
        ? "Last inn siden på nytt og skriv inn nettstedets passord."
        : r.status === 503
          ? "Tjenesten er midlertidig utilgjengelig. Prøv igjen."
          : "Lenken er ugyldig eller svarfristen er utløpt.",
    );
  return r.json();
}
export default function Invitation() {
  const [info, setInfo] = useState<Invite | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    function reload() {
      location.reload();
    }
    window.addEventListener("hashchange", reload);
    request()
      .then((data) => {
        if (live) {
          setInfo(data);
          setCount(data.attending);
        }
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
      window.removeEventListener("hashchange", reload);
    };
  }, []);
  if (!info)
    return (
      <p role="status" className="p-10 text-center">
        {error || "Henter invitasjonen …"}
      </p>
    );
  return (
    <section className="planner mx-auto max-w-2xl overflow-hidden rounded-3xl bg-white text-center shadow-sm">
      <header className="wedding-photo p-9 text-white sm:py-16">
        <p className="eyebrow">Vi gifter oss</p>
        <h1 className="my-5 text-5xl">{info.couple}</h1>
        <p>{formatDate(info.event_date)}</p>
        <p>{info.venue}</p>
      </header>
      <div className="p-6 sm:p-10">
        <h2 className="text-3xl">Kjære {info.guest_name}</h2>
        <p className="my-4 whitespace-pre-line">{info.greeting}</p>
        {info.closed ? (
          <p>Svarfristen er utløpt. Ta kontakt med brudeparet.</p>
        ) : saved ? (
          <div role="status">
            <h2 className="my-4 text-2xl">Takk for svaret!</h2>
            <p>{count ? count + " kommer" : "Kommer ikke"}</p>
            <button className="minor mt-4" onClick={() => setSaved(false)}>
              Endre svar
            </button>
          </div>
        ) : (
          <form
            className="grid gap-5 text-left"
            onSubmit={async (e) => {
              e.preventDefault();
              if (count === null) return;
              const note = String(
                new FormData(e.currentTarget).get("note") ?? "",
              ).trim();
              setBusy(true);
              setError("");
              try {
                setInfo(await request(count, note));
                setSaved(true);
              } catch (e) {
                setError(e instanceof Error ? e.message : "Kunne ikke lagre.");
              } finally {
                setBusy(false);
              }
            }}
          >
            <fieldset disabled={busy} className="space-y-4">
              <legend className="mb-3 font-medium">Kommer du?</legend>
              <div className="grid grid-cols-2 gap-2">
                {["Ja, gjerne", "Kan ikke komme"].map((choice, i) => (
                  <button
                    key={choice}
                    type="button"
                    className="rounded-xl border border-gold-300 p-3 aria-pressed:bg-navy-900 aria-pressed:text-white"
                    aria-pressed={i ? count === 0 : !!count}
                    onClick={() => setCount(i ? 0 : count || 1)}
                  >
                    {choice}
                  </button>
                ))}
              </div>
              {!!count && info.seats > 1 && (
                <label>
                  Antall som kommer
                  <select
                    value={count}
                    onChange={(e) => setCount(Number(e.target.value))}
                  >
                    {Array.from({ length: info.seats }, (_, i) => (
                      <option key={i}>{i + 1}</option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Hilsen til brudeparet (valgfritt)
                <textarea
                  rows={3}
                  name="note"
                  maxLength={500}
                  defaultValue={info.note}
                />
              </label>
              <button
                disabled={count === null || busy}
                className="primary w-full"
              >
                {busy
                  ? "Lagrer …"
                  : info.attending === null
                    ? "Bekreft svar"
                    : "Oppdater svar"}
              </button>
            </fieldset>
            <p className="text-center text-sm">
              Svar innen {formatDate(info.deadline)}
            </p>
            {error && <p role="alert">{error}</p>}
          </form>
        )}
      </div>
    </section>
  );
}
