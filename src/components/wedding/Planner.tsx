"use client";
import { useEffect, useState, useMemo, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  demoKey,
  demoPlan,
  type Wedding,
  type Guest,
  type GuestAction,
  type Plan,
} from "@/lib/wedding";
import Board from "./Board";
import Settings from "./Settings";

// A reply registered by hand gets a timestamp, just like one sent through the QR code.
const repliedAt = (g: Guest) =>
  g.attending === null ? null : new Date().toISOString();

export default function Planner({ configured }: { configured: boolean }) {
  const db = useMemo(() => (configured ? createClient() : null), [configured]);
  const [owner, setOwner] = useState("");
  const [loading, setLoading] = useState(true);
  const [signup, setSignup] = useState(false);
  const [info, setInfo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loaded, setLoaded] = useState(false);
  const revision = useRef(0);
  const demo = owner === "demo";
  useEffect(() => {
    if (!db) {
      setLoading(false);
      return;
    }
    const { data } = db.auth.onAuthStateChange((_event, session) => {
      const next = session?.user.id ?? "";
      setOwner((old) => (old === "demo" ? old : next));
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, [db]);
  useEffect(() => {
    let stopped = false;
    if (!owner) {
      setPlan(null);
      setLoaded(false);
      return;
    }
    setLoaded(false);
    setPlan(null);
    const refresh = async (initial = false) => {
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
        const [a, b] = await Promise.all([
          db
            .from("no_weddings")
            .select("*")
            .eq("owner_id", owner)
            .maybeSingle(),
          db
            .from("no_guests")
            .select("*")
            .eq("owner_id", owner)
            .order("created_at"),
        ]);
        if (stopped || version !== revision.current) return;
        if (a.error || b.error) throw Error();
        if (initial)
          setPlan(a.data ? { wedding: a.data, guests: b.data } : null);
        else setPlan((old) => (old ? { ...old, guests: b.data } : old));
        setLoaded(true);
      } catch {
        if (!stopped)
          setError(
            demo
              ? "Tillat lokal lagring for å prøve demoen."
              : "Kunne ikke hente bryllupet. Sjekk databasetilkoblingen og last inn på nytt.",
          );
      }
    };
    void refresh(true);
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
  }, [owner, db, demo]);
  async function run(fn: () => Promise<void>) {
    if (busy) return false;
    setBusy(true);
    setError("");
    setInfo("");
    revision.current++;
    try {
      await fn();
      return true;
    } catch {
      setError("Kunne ikke lagre endringen. Prøv igjen.");
      return false;
    } finally {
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
              k !== "owner_id" &&
              (!plan || v !== plan.wedding[k as keyof Wedding]),
          ),
        );
        const { error } = plan
          ? await db
              .from("no_weddings")
              .update(updates)
              .eq("owner_id", owner)
              .select("owner_id")
              .single()
          : await db
              .from("no_weddings")
              .insert({ ...wedding, owner_id: owner });
        if (error) throw error;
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
        const { error } = await db
          .from("no_guests")
          .insert(rows.map((g) => ({ ...g, owner_id: owner })));
        if (error) throw error;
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
        const op =
          action === "add"
            ? table.insert({
                ...guest,
                owner_id: owner,
                replied_at: repliedAt(guest),
              })
            : action === "renew"
              ? table.update({ token: guest.token }).eq("id", guest.id)
              : action === "edit"
                ? table
                    .update({
                      guest_name: guest.guest_name,
                      seats: guest.seats,
                      attending: guest.attending,
                      note: guest.note,
                      replied_at: repliedAt(guest),
                    })
                    .eq("id", guest.id)
                : table.delete().eq("id", guest.id);
        const { error } = await op.select("id").single();
        if (error) throw error;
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
  if (loading) return <p role="status">Åpner planleggeren …</p>;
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
            {signup ? "Opprett konto" : "Logg inn"}
          </h2>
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
                setError("");
                setBusy(true);
                setInfo("");
                try {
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
                      signup
                        ? "Kunne ikke opprette konto. Kontroller e-post og passord."
                        : "Sjekk e-post, passord og om kontoen er bekreftet.",
                    );
                  else if (signup && !result.data.session)
                    setInfo(
                      "Sjekk e-posten din og bekreft kontoen før du logger inn.",
                    );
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
                  autoComplete="email"
                  required
                  name="email"
                />
              </label>
              <label>
                Passord{signup ? " (minst 8 tegn)" : ""}
                <input
                  name="password"
                  type="password"
                  required
                  minLength={signup ? 8 : 1}
                  autoComplete={signup ? "new-password" : "current-password"}
                />
              </label>
              <button disabled={busy} className="primary w-full">
                {signup ? "Opprett konto" : "Logg inn"}
              </button>
              <button
                type="button"
                className="underline"
                onClick={() => {
                  setSignup(!signup);
                  setError("");
                  setInfo("");
                }}
              >
                {signup ? "Har du konto? Logg inn" : "Ny her? Opprett konto"}
              </button>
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <strong className="eyebrow">
          {demo ? "Mitt bryllup · Demo" : "Mitt bryllup"}
        </strong>
        <button
          type="button"
          className="underline"
          onClick={async () => {
            if (!demo && db) {
              const { error } = await db.auth.signOut({ scope: "local" });
              if (error) {
                setError("Utsjekking mislyktes. Prøv igjen.");
                return;
              }
            }
            setError("");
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
                localStorage.removeItem("nordic-album-demo");
                setOwner("");
                setPlan(null);
              }
            }}
          >
            Tilbakestill
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {!loaded ? (
        !error && <p>Henter planen …</p>
      ) : plan ? (
        <Board
          plan={plan}
          busy={busy}
          save={save}
          change={change}
          importGuests={importGuests}
          demo={demo}
        />
      ) : (
        <Settings busy={busy} save={save} />
      )}
    </section>
  );
}
