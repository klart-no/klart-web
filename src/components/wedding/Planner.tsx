"use client";
import { useEffect, useState, useMemo, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  preservePeople,
  demoKey,
  demoPlan,
  type Wedding,
  type Guest,
  type GuestAction,
  type Plan,
} from "@/lib/wedding";
import { Team, type TeamRow } from "./Team";
import Board from "./Board";
import Welcome from "./Welcome";

// Date inputs use an empty string while Postgres stores an undecided date as null.
function fromRow(row: Wedding) {
  return { ...row, event_date: row.event_date ?? "" };
}

// A reply registered by hand gets a timestamp, just like one sent through the QR code.
function clearDrafts() {
  try {
    for (const key of Object.keys(sessionStorage))
      if (key.startsWith("no-contacts-") || key.startsWith("no-design-"))
        sessionStorage.removeItem(key);
  } catch {}
}
const repliedAt = (g: Guest) =>
  g.attending === null ? null : new Date().toISOString();

export default function Planner({ configured }: { configured: boolean }) {
  const db = useMemo(() => (configured ? createClient() : null), [configured]);
  const [owner, setOwner] = useState("");
  const [loading, setLoading] = useState(true);
  const [recover, recovery] = useState(false);
  const activeAccount = useRef("");
  useEffect(() => {
    if (!db) {
      setLoading(false);
      return;
    }
    const { data } = db.auth.onAuthStateChange((_event, session) => {
      if (_event === "PASSWORD_RECOVERY" && session) {
        recovery(true);
        setOwner(session.user.id);
      }
      const next = session?.user.id ?? "";
      if (activeAccount.current && activeAccount.current !== next) {
        clearDrafts();
        if (_event !== "PASSWORD_RECOVERY") recovery(false);
      }
      activeAccount.current = next;
      setOwner((old) => (old === "demo" ? old : next));
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, [db]);
  if (loading) return <p role="status">Åpner planleggeren …</p>;
  // A new account gets a fresh component. Late responses cannot fill another user's plan.
  return (
    <Session
      key={owner}
      db={db}
      owner={owner}
      setOwner={setOwner}
      recover={recover}
      recovery={recovery}
    />
  );
}
function Session({
  db,
  owner,
  setOwner,
  recover,
  recovery,
}: {
  db: ReturnType<typeof createClient> | null;
  owner: string;
  setOwner: (id: string) => void;
  recover: boolean;
  recovery: (next: boolean) => void;
}) {
  const [forgot, reset] = useState(false);
  const [signup, setSignup] = useState(false);
  const [info, setInfo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loaded, setLoaded] = useState(false);
  const last = useRef<number | undefined>(undefined);
  const revision = useRef(0);
  const [team, updateTeam] = useState<TeamRow[]>([]),
    [selected, selectPlan] = useState(""),
    [generation, reload] = useState(0);
  const target = selected || owner;
  const [stale, stalePlan] = useState(false);
  const demo = owner === "demo";

  const saving = useRef(false);
  const [syncError, syncFailed] = useState(false);
  const [saved, setSaved] = useState("");
  const [accountEmail, emailForLogin] = useState("");
  useEffect(() => {
    if (!saved) return;
    const id = window.setTimeout(() => setSaved(""), 4000);
    return () => window.clearTimeout(id);
  }, [saved]);
  useEffect(() => {
    if (!busy || !owner) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy, owner]);
  useEffect(() => {
    let stopped = false;
    if (!owner) {
      setPlan(null);
      setLoaded(false);
      selectPlan("");
      updateTeam([]);
      return;
    }
    stalePlan(false);
    syncFailed(false);
    setError("");
    setSaved("");
    let fetched = false,
      reading = false;
    setLoaded(false);
    setPlan(null);
    const refresh = async () => {
      if (reading || saving.current || stopped) return;
      reading = true;
      const initial = !fetched;
      const version = revision.current;
      try {
        if (demo) {
          const raw = localStorage.getItem(demoKey);
          const data: Plan = raw ? JSON.parse(raw) : demoPlan();
          if (!raw) localStorage.setItem(demoKey, JSON.stringify(data));
          setPlan(data);
          setLoaded(true);
          return;
        }
        if (!db) return;
        const [a, b, t] = await Promise.all([
          db
            .from("no_weddings")
            .select("*")
            .eq("owner_id", target)
            .maybeSingle(),
          db
            .from("no_guests")
            .select("*")
            .eq("owner_id", target)
            .order("created_at"),
          db.from("no_partners").select("*"),
        ]);
        if (stopped || version !== revision.current) return;
        if (a.error || b.error || t.error) throw Error();
        fetched = true;
        syncFailed(false);
        updateTeam(t.data);
        if (selected && !a.data) {
          selectPlan("");
          setPlan(null);
          return;
        }
        // Never replace an in-progress form with another tab's newly created plan.
        if (initial) {
          last.current = a.data?.revision;
          setPlan(a.data ? { wedding: fromRow(a.data), guests: b.data } : null);
        } else if (!a.data) {
          last.current = undefined;
          setPlan(null);
        } else {
          if (last.current !== a.data.revision) stalePlan(true);
          setPlan((old) => (old ? { ...old, guests: b.data } : null));
        }
        setLoaded(true);
      } catch {
        if (!stopped && version === revision.current) syncFailed(true);
      } finally {
        reading = false;
      }
    };
    void refresh();
    function sync() {
      if (document.visibilityState === "visible") void refresh();
    }
    const timer = window.setInterval(sync, 15000);
    window.addEventListener("storage", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener("storage", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [owner, db, demo, selected, generation, target]);
  async function run(fn: () => Promise<void>) {
    if (busy || saving.current) return false;
    saving.current = true;
    setSaved("");
    setBusy(true);
    setError("");
    setInfo("");
    revision.current++;
    try {
      await fn();
      setSaved(
        demo
          ? "Lagret i demoen på denne enheten"
          : "Endringen er lagret i bryllupsplanen",
      );
      return true;
    } catch (err) {
      const conflict = err instanceof Error && err.message === "conflict";
      if (conflict) stalePlan(true);
      setError(
        conflict
          ? "Endringen ble ikke lagret. Kopier det du vil ta vare på før du henter siste plan."
          : "Kunne ikke bekrefte lagring. Sjekk forbindelsen og kontroller planen før du prøver igjen.",
      );
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
      revision.current++;
    }
  }
  function save(wedding: Wedding) {
    return run(async () => {
      if (!demo && db) {
        const updates = Object.fromEntries(
          Object.entries(wedding).filter(
            ([k, v]) =>
              k !== "revision" &&
              k !== "owner_id" &&
              (!plan || v !== plan.wedding[k as keyof Wedding]),
          ),
        );
        const { data, error } = plan
          ? await db
              .from("no_weddings")
              .update(updates)
              .eq("owner_id", target)
              .eq("revision", wedding.revision ?? 0)
              .select("*")
              .single()
          : await db
              .from("no_weddings")
              .insert({
                ...wedding,
                event_date: wedding.event_date || null,
                owner_id: target,
              })
              .select("*")
              .single();
        if (error)
          throw Error(
            error.code === "PGRST116" || error.code === "23505"
              ? "conflict"
              : "failed",
          );
        last.current = data.revision;
        wedding = fromRow(data);
      }
      if (demo)
        localStorage.setItem(
          demoKey,
          JSON.stringify({ wedding, guests: plan?.guests ?? [] }),
        );
      setPlan((old) => ({ wedding, guests: old?.guests ?? [] }));
    });
  }
  function importGuests(rows: Guest[]) {
    return run(async () => {
      if (!plan || !rows.length || plan.guests.length + rows.length > 1000)
        throw Error();
      if (!demo && db) {
        const { data, error } = await db
          .from("no_guests")
          .insert(rows.map((g) => ({ ...g, owner_id: target })))
          .select("*");
        if (error || data.length !== rows.length) throw Error();
        // Keep the server-assigned guest revisions and seat identifiers immediately.
        rows = data;
      }
      const next = { ...plan, guests: [...plan.guests, ...rows] };
      if (demo) localStorage.setItem(demoKey, JSON.stringify(next));
      setPlan(next);
    });
  }
  function change(guest: Guest, action: GuestAction) {
    return run(async () => {
      if (!plan) throw Error();
      if (!demo && db) {
        const table = db.from("no_guests");
        const patch =
          action === "renew"
            ? { token: guest.token, sent_at: null, reminded_at: null }
            : action === "delivery"
              ? {
                  sent_at: guest.sent_at ?? null,
                  reminded_at: guest.reminded_at ?? null,
                }
              : {
                  guest_name: guest.guest_name,
                  seats: guest.seats,
                  attending: guest.attending,
                  note: guest.note,
                  circle: guest.circle,
                  phone: guest.phone,
                  email: guest.email,
                  members: guest.members,
                  ...(guest.attending !==
                  plan.guests.find((x) => x.id === guest.id)?.attending
                    ? { replied_at: repliedAt(guest) }
                    : {}),
                };
        const op =
          action === "add"
            ? table.insert({
                ...guest,
                owner_id: target,
                replied_at: repliedAt(guest),
              })
            : (action === "remove" ? table.delete() : table.update(patch))
                .eq("owner_id", target)
                .eq("id", guest.id)
                .eq("revision", guest.revision ?? 0);
        const { error, data } = await op.select("*").single();
        if (error)
          throw Error(error.code === "PGRST116" ? "conflict" : "failed");
        guest = data;
      } else {
        const previous = plan.guests.find((g) => g.id === guest.id);
        if (previous && action === "edit" && guest.members)
          guest = {
            ...guest,
            members: preservePeople(previous, guest.members),
          };
        guest = { ...guest, revision: (guest.revision || 0) + 1 };
      }
      // "renew" and "edit" both replace the guest in the list.
      const guests =
        action === "add"
          ? [...plan.guests, guest]
          : action === "remove"
            ? plan.guests.filter((g) => g.id !== guest.id)
            : plan.guests.map((g) => (g.id === guest.id ? guest : g));
      const next = { ...plan, guests };
      if (demo) localStorage.setItem(demoKey, JSON.stringify(next));
      setPlan(next);
    });
  }

  if (recover && db && owner)
    return (
      <form
        className="planner mx-auto max-w-md space-y-5 rounded-3xl bg-white p-8"
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const password = String(data.get("new"));
          if (password !== data.get("repeat")) {
            setError("Passordene er ikke like.");
            return;
          }
          setBusy(true);
          try {
            const { error } = await db.auth.updateUser({ password });
            if (error) throw error;
            setError("");
            recovery(false);
            reset(false);
            setInfo("Passordet er oppdatert.");
          } catch {
            setError(
              "Kunne ikke oppdatere passordet. Prøv et annet passord eller be om ny lenke.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <h1 className="text-3xl">Velg nytt passord</h1>
        <label>
          Nytt passord · minst 8 tegn
          <input
            required
            minLength={8}
            autoComplete="new-password"
            name="new"
            type="password"
          />
        </label>
        <label>
          Gjenta passord
          <input
            name="repeat"
            autoComplete="new-password"
            type="password"
            required
            minLength={8}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="primary">
          Lagre passord
        </button>
        <button type="button" className="minor" onClick={() => recovery(false)}>
          Avbryt
        </button>
      </form>
    );
  if (!owner)
    return (
      <section className="planner mx-auto grid max-w-6xl overflow-hidden rounded-3xl bg-white shadow-sm lg:grid-cols-[1.2fr_1fr]">
        <div className="wedding-photo flex flex-col justify-end p-7 text-white sm:min-h-96 sm:p-12">
          <p className="eyebrow">Nordic Occasions</p>
          <h1 className="my-5 text-5xl sm:text-6xl">Mitt bryllup</h1>
          <p className="max-w-sm leading-7">
            Lag én invitasjon per husstand. Når gjestene svarer, oppdateres
            gjestelisten og budsjettet automatisk.
          </p>
          <button
            disabled={busy}
            onClick={() => {
              setError("");
              setOwner("demo");
            }}
            className="mt-7 self-start rounded-full bg-gold-200 px-6 py-3 font-medium text-navy-950"
          >
            Prøv med eksempeldata →
          </button>
        </div>
        <div className="p-6 sm:p-12">
          <h2 className="mb-6 text-3xl">
            {forgot ? "Glemt passord" : signup ? "Opprett konto" : "Logg inn"}
          </h2>
          {signup && !forgot && (
            <p className="mb-5 text-sm text-stone-600">
              Har du allerede en NordicOccasions-konto? Logg inn med samme
              e-post. Etter bekreftelse kan du opprette bryllupet og lagre
              planen på kontoen.
            </p>
          )}
          {db ? (
            <form
              className="space-y-5"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const credentials = {
                  email: String(f.get("email")).trim(),
                  password: String(f.get("password")),
                };
                emailForLogin(credentials.email);
                setError("");
                setBusy(true);
                setInfo("");
                try {
                  if (forgot) {
                    const { error } = await db.auth.resetPasswordForEmail(
                      credentials.email,
                      { redirectTo: location.origin + "/mitt-bryllup" },
                    );
                    if (error) throw error;
                    setInfo(
                      "Hvis kontoen finnes, får du en lenke på e-post. Åpne den i samme nettleser.",
                    );
                    return;
                  }
                  const result = signup
                    ? await db.auth.signUp({
                        ...credentials,
                        options: {
                          emailRedirectTo: location.origin + "/mitt-bryllup",
                        },
                      })
                    : await db.auth.signInWithPassword(credentials);
                  if (result.error)
                    setError(
                      result.error.status === 429
                        ? "For mange forsøk. Vent litt før du prøver igjen."
                        : result.error.code === "email_not_confirmed"
                          ? "Bekreft e-postadressen før du logger inn. Sjekk også søppelpost."
                          : signup
                            ? "Kunne ikke opprette konto. Sjekk opplysningene eller prøv å logge inn hvis du allerede har konto."
                            : "Sjekk e-post, passord og om kontoen er bekreftet.",
                    );
                  else if (signup && !result.data.session) {
                    setSignup(false);
                    setInfo(
                      "Sjekk innboksen og søppelpost. For en ny konto må du bekrefte e-posten og deretter logge inn her. Har du allerede konto, kan du logge inn nå.",
                    );
                  }
                } catch {
                  setError("Kunne ikke koble til. Prøv igjen.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label>
                E-post
                <input
                  type="email"
                  value={accountEmail}
                  onChange={(e) => emailForLogin(e.target.value)}
                  autoComplete="email"
                  required
                  name="email"
                />
              </label>
              {!forgot && (
                <label>
                  Passord{signup ? " (minst 8 tegn)" : ""}
                  <input
                    key={signup ? "signup" : "login"}
                    name="password"
                    type="password"
                    required
                    minLength={signup ? 8 : 1}
                    autoComplete={signup ? "new-password" : "current-password"}
                  />
                </label>
              )}
              <button disabled={busy} className="primary w-full">
                {forgot ? "Send lenke" : signup ? "Opprett konto" : "Logg inn"}
              </button>
              <button
                type="button"
                disabled={busy}
                className="underline"
                onClick={() => {
                  if (forgot) reset(false);
                  else setSignup(!signup);
                  setError("");
                  setInfo("");
                }}
              >
                {forgot
                  ? "Tilbake til innlogging"
                  : signup
                    ? "Har du konto? Logg inn"
                    : "Ny her? Opprett konto"}
              </button>
              {!forgot && !signup && (
                <button
                  type="button"
                  disabled={busy}
                  className="block underline"
                  onClick={() => {
                    reset(true);
                    setInfo("");
                    setError("");
                  }}
                >
                  Glemt passord?
                </button>
              )}
            </form>
          ) : (
            <p>
              Kontotilgang er ikke konfigurert ennå. Prøv demoen for å utforske
              planleggeren.
            </p>
          )}
          {info && <p role="status">{info}</p>}
          {error && <p role="alert">{error}</p>}
        </div>
      </section>
    );
  return (
    <section className="planner space-y-6">
      {(busy || saved) && (
        <p
          className="fixed bottom-24 lg:bottom-5 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 rounded-xl bg-navy-900 px-5 py-3 text-center text-sm text-white shadow-lg"
          role="status"
        >
          {busy ? "Lagrer …" : saved}
        </p>
      )}
      {info && <p role="status">{info}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <strong className="eyebrow">
          {demo ? "Mitt bryllup · Demo" : "Mitt bryllup"}
        </strong>
        <button
          type="button"
          className="underline"
          disabled={busy}
          onClick={async () => {
            if (saving.current) return;
            if (
              document.querySelector(
                ".planner form[data-draft], [data-room-dirty=true]",
              ) &&
              !confirm("Avslutte? Ulagrede endringer går tapt.")
            )
              return;
            if (!demo && db) {
              const { error } = await db.auth.signOut({ scope: "local" });
              if (error) {
                setError("Utsjekking mislyktes. Prøv igjen.");
                return;
              }
            }
            setError("");
            clearDrafts();
            setOwner("");
            setPlan(null);
          }}
        >
          {demo ? "Avslutt demo" : "Logg ut"}
        </button>
      </div>
      {demo && (
        <div className="rounded-xl bg-gold-100 p-4 text-sm">
          Demoen lagres kun i denne nettleseren. Bruk eksempeldata. QR-koder og
          svar virker kun her.{" "}
          <button
            className="underline"
            onClick={() => {
              if (confirm("Tilbakestille demoen?")) {
                localStorage.removeItem(demoKey);
                localStorage.removeItem("no-market-demo");
                localStorage.removeItem("nordic-album-demo");
                clearDrafts();
                setOwner("");
                setPlan(null);
              }
            }}
          >
            Tilbakestill
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="sticky top-2 z-40">
          {error}
        </p>
      )}
      {syncError && (
        <div role="alert">
          {demo
            ? "Tillat lokal lagring for å prøve demoen."
            : loaded
              ? "Oppdateringen mislyktes. Viser sist hentede data. Vi prøver igjen automatisk."
              : "Kunne ikke hente planen. Sjekk forbindelsen."}
          {!loaded && (
            <button
              className="secondary"
              onClick={() => reload(generation + 1)}
            >
              Prøv igjen
            </button>
          )}
        </div>
      )}
      {!demo && team.some((t) => t.partner_id === owner) && (
        <label>
          Velg bryllup
          <select
            disabled={busy}
            value={selected}
            onChange={(e) => {
              if (confirm("Bytt plan? Ulagrede endringer går tapt."))
                selectPlan(e.target.value);
            }}
          >
            <option value="">Mitt eget bryllup</option>
            {team
              .filter((t) => t.partner_id === owner)
              .map((t, i) => (
                <option key={t.owner_id} value={t.owner_id}>
                  Delt bryllup {i + 1}
                </option>
              ))}
          </select>
        </label>
      )}
      {stale && (
        <div role="alert" className="panel">
          Planen er endret på en annen enhet. Last inn siste versjon før du
          fortsetter.{" "}
          <button
            className="minor"
            disabled={busy}
            onClick={() => {
              if (confirm("Hent siste plan? Ulagrede endringer går tapt."))
                reload(generation + 1);
            }}
          >
            Hent siste plan
          </button>
        </div>
      )}
      {!loaded ? (
        !syncError && <p>Henter planen …</p>
      ) : plan ? (
        <Board
          actor={owner}
          key={target}
          team={
            !demo && !selected ? (
              <Team
                member={team.find((t) => t.owner_id === owner)}
                refresh={() => reload(generation + 1)}
              />
            ) : null
          }
          plan={plan}
          busy={busy}
          save={save}
          change={change}
          importGuests={importGuests}
          demo={demo}
        />
      ) : (
        <Welcome busy={busy} save={save} />
      )}
    </section>
  );
}
