"use client";
import { issue, issueUnlessFixable } from "@/lib/diagnostics";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { fieldClass, labelClass } from "@/components/ui/formStyles";
export default function StepAccount({
  loginFirst = false,
}: { loginFirst?: boolean } = {}) {
  const [signup, toggle] = useState(!loginFirst),
    [busy, setBusy] = useState(false),
    [notice, show] = useState("");
  const [forgot, setForgot] = useState(false);
  const [email, setEmail] = useState("");
  return (
    <section className="space-y-5 rounded-2xl bg-white p-6 shadow-sm">
      <p className="text-sm font-medium text-gold-700">
        Leverandør · NordicOccasions
      </p>
      <h2 className="text-3xl">
        {forgot ? "Glemt passord?" : signup ? "Opprett konto" : "Logg inn"}
      </h2>
      {forgot ? (
        <p>
          Skriv inn e-postadressen til leverandørkontoen din. Du kan åpne lenken
          på mobilen eller datamaskinen.
        </p>
      ) : (
        <p>
          Bruk samme konto som i Mitt bryllup hvis du allerede er registrert.
          E-postadressen brukes som kontaktadresse for profilen.
        </p>
      )}
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const credentials = {
            email: String(data.get("email")).trim(),
            password: String(data.get("password")),
          };
          setBusy(true);
          show("");
          try {
            const db = createClient();
            if (forgot) {
              // The shared Supabase recovery template opens the isolated reset page.
              const { error } = await db.auth.resetPasswordForEmail(
                credentials.email,
              );
              if (error) {
                show(
                  issueUnlessFixable(
                    error.status ?? 0,
                    "AUTH-003",
                    error.status === 429
                      ? "For mange forsøk. Vent litt og prøv igjen."
                      : "Kunne ikke sende lenken. Prøv igjen senere.",
                  ),
                );
              } else {
                show(
                  "Hvis kontoen finnes, får du en lenke på e-post. Etter at du har valgt nytt passord, velg «Min bedrift».",
                );
              }
              return;
            }
            const result = signup
              ? await db.auth.signUp({
                  ...credentials,
                  options: {
                    emailRedirectTo: location.origin + location.pathname,
                  },
                })
              : await db.auth.signInWithPassword(credentials);
            if (result.error)
              show(
                issueUnlessFixable(
                  result.error.status ?? 0,
                  signup ? "AUTH-001" : "AUTH-002",
                  result.error.status === 429
                    ? "For mange forsøk. Vent litt og prøv igjen."
                    : signup
                      ? "Kunne ikke opprette konto. Sjekk e-post og passord eller prøv å logge inn."
                      : "Sjekk e-post og passord og at du har bekreftet e-postadressen.",
                ),
              );
            else if (!result.data.session) {
              toggle(false);
              show(
                "Sjekk innboksen og bekreft e-postadressen. Gå deretter tilbake hit og logg inn. Har du allerede konto, kan du logge inn nå.",
              );
            }
          } catch {
            show(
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
        <label className={labelClass}>
          E-post
          <input
            className={fieldClass}
            name="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            readOnly={busy}
            type="email"
            autoComplete="email"
            required
          />
        </label>
        {!forgot && (
          <label className={labelClass}>
            {signup ? "Passord (minst 8 tegn)" : "Passord"}
            <input
              className={fieldClass}
              key={signup ? "signup" : "login"}
              name="password"
              type="password"
              minLength={signup ? 8 : 1}
              autoComplete={signup ? "new-password" : "current-password"}
              required
            />
          </label>
        )}
        <p role="status">{notice}</p>
        <button
          disabled={busy}
          className="w-full rounded-lg bg-navy-900 px-5 py-3 text-white"
        >
          {busy
            ? "Vent litt …"
            : forgot
              ? "Send lenke"
              : signup
                ? "Opprett konto"
                : "Logg inn"}
        </button>
      </form>
      {!signup && (
        <button
          type="button"
          disabled={busy}
          className="block underline"
          onClick={() => {
            setForgot(!forgot);
            show("");
          }}
        >
          {forgot ? "Tilbake til innlogging" : "Glemt passord?"}
        </button>
      )}
      {!forgot && (
        <button
          type="button"
          disabled={busy}
          className="underline"
          onClick={() => {
            toggle(!signup);
            show("");
          }}
        >
          {signup ? "Har du konto? Logg inn" : "Ny hos oss? Opprett konto"}
        </button>
      )}
    </section>
  );
}
