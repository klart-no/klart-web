"use client";
import { issue, reasonFor } from "@/lib/diagnostics";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { fieldClass, labelClass } from "@/components/ui/formStyles";
export default function StepAccount({
  loginFirst = false,
}: { loginFirst?: boolean } = {}) {
  const [signup, toggle] = useState(!loginFirst),
    [busy, setBusy] = useState(false),
    [notice, show] = useState("");
  return (
    <section className="space-y-5 rounded-2xl bg-white p-6 shadow-sm">
      <p className="text-sm font-medium text-gold-700">
        Leverandør · NordicOccasions
      </p>
      <h2 className="text-3xl">{signup ? "Opprett konto" : "Logg inn"}</h2>
      <p>
        Bruk samme konto som i Mitt bryllup hvis du allerede er registrert.
        E-postadressen brukes som kontaktadresse for profilen.
      </p>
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
                issue(
                  signup ? "AUTH-001" : "AUTH-002",
                  reasonFor(result.error.status ?? 0),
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
                signup ? "AUTH-001" : "AUTH-002",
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
            type="email"
            autoComplete="email"
            required
          />
        </label>
        <label className={labelClass}>
          {signup ? "Passord (minst 8 tegn)" : "Passord"}
          <input
            className={fieldClass}
            name="password"
            type="password"
            minLength={signup ? 8 : 1}
            autoComplete={signup ? "new-password" : "current-password"}
            required
          />
        </label>
        <p role="status">{notice}</p>
        <button
          disabled={busy}
          className="rounded-lg bg-navy-900 px-5 py-3 text-white"
        >
          {busy ? "Vent litt …" : signup ? "Opprett konto" : "Logg inn"}
        </button>
      </form>
      <button
        disabled={busy}
        className="underline"
        onClick={() => {
          toggle(!signup);
          show("");
        }}
      >
        {signup ? "Har du konto? Logg inn" : "Ny hos oss? Opprett konto"}
      </button>
    </section>
  );
}
