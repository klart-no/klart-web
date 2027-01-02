/** Sign-in, confirmation and password recovery screens. Session changes are handled by Planner. */
"use client";
import ConfirmEmail, { useConfirmation } from "@/components/auth/ConfirmEmail";
import { confirmationFor } from "@/lib/signupConfirmation";
import { issue, issueUnlessFixable } from "@/lib/diagnostics";
import { createClient } from "@/lib/supabase/client";
import { useState } from "react";
export default function PlannerAuth({
  db,
  owner,
  setOwner,
  recover,
  recovery,
  error,
  setError,
  busy,
  setBusy,
  info,
  setInfo,
}: {
  db: ReturnType<typeof createClient> | null;
  owner: string;
  setOwner: (id: string) => void;
  recover: boolean;
  recovery: (next: boolean) => void;
  error: string;
  setError: (s: string) => void;
  busy: boolean;
  setBusy: (b: boolean) => void;
  info: string;
  setInfo: (s: string) => void;
}) {
  const [forgot, reset] = useState(false);
  const [signup, setSignup] = useState(false);
  const [accountEmail, emailForLogin] = useState("");
  const { pending, setPending, resume, backToLogin } = useConfirmation();
  const redirectTo = () => location.origin + "/mitt-bryllup";
  if (pending && !owner)
    return (
      <ConfirmEmail
        pending={pending}
        redirectTo={redirectTo()}
        onLogin={(retryAt) => {
          backToLogin(retryAt);
          setSignup(false);
        }}
      />
    );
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
              issue(
                "AUTH-003",
                "unknown",
                "Kunne ikke oppdatere passordet. Prøv et annet passord eller be om ny lenke.",
              ),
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
                      "Hvis kontoen finnes, får du en lenke på e-post. Du kan åpne den på mobil eller datamaskin.",
                    );
                    return;
                  }
                  if (signup && resume(credentials.email)) return;
                  const result = signup
                    ? await db.auth.signUp({
                        ...credentials,
                        options: {
                          emailRedirectTo: redirectTo(),
                        },
                      })
                    : await db.auth.signInWithPassword(credentials);
                  const next = confirmationFor(
                    credentials.email,
                    signup,
                    result.error,
                    !!result.data?.session,
                    Date.now(),
                  );
                  if (next) {
                    if (
                      next.reason === "unconfirmed" &&
                      resume(credentials.email)
                    )
                      return;
                    setPending(next);
                    return;
                  }
                  if (result.error)
                    setError(
                      issueUnlessFixable(
                        result.error.status ?? 0,
                        signup ? "AUTH-001" : "AUTH-002",
                        result.error.status === 429
                          ? "For mange forsøk. Vent litt før du prøver igjen."
                          : signup
                            ? "Kunne ikke opprette konto. Sjekk opplysningene eller prøv å logge inn hvis du allerede har konto."
                            : "Sjekk e-post, passord og om kontoen er bekreftet.",
                      ),
                    );
                } catch {
                  setError(
                    issue(
                      forgot ? "AUTH-003" : signup ? "AUTH-001" : "AUTH-002",
                      "network",
                      "Kunne ikke koble til. Prøv igjen.",
                    ),
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label>
                E-post
                <input
                  type="email"
                  readOnly={busy}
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
  return null;
}
