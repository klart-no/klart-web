"use client";
import ConfirmEmail, { useConfirmation } from "@/components/auth/ConfirmEmail";
import { confirmationFor } from "@/lib/signupConfirmation";
import { issue, issueUnlessFixable } from "@/lib/diagnostics";
import { Link } from "@/i18n/navigation";
import { regions } from "@/data/regions";
import type { Kind } from "@/lib/supplier";
import { supplierStart } from "@/lib/supplierStart";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { fieldClass, labelClass } from "@/components/ui/formStyles";
export default function StepAccount({
  loginFirst = false,
  kind,
}: { loginFirst?: boolean; kind?: Kind } = {}) {
  const [signup, toggle] = useState(!!kind && !loginFirst),
    [busy, setBusy] = useState(false),
    [notice, show] = useState("");
  const [forgot, setForgot] = useState(false);
  const [email, setEmail] = useState("");
  const { pending, setPending, resume, backToLogin } = useConfirmation();
  const redirectTo = () =>
    location.origin + (kind ? location.pathname : "/leverandor/min-bedrift");
  if (pending)
    return (
      <ConfirmEmail
        pending={pending}
        redirectTo={redirectTo()}
        onLogin={(retryAt) => {
          backToLogin(retryAt);
          toggle(false);
        }}
      />
    );
  return (
    <section className="space-y-3 rounded-2xl bg-white p-6 shadow-sm">
      <h2 className="text-3xl">
        {forgot ? "Glemt passord?" : signup ? "Opprett konto" : "Logg inn"}
      </h2>
      {!forgot &&
        (!kind ? (
          <Link className="inline-block underline" href="/leverandor">
            Ny hos oss? Bli leverandør
          </Link>
        ) : (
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
        ))}
      {forgot ? (
        <p>
          Skriv inn e-postadressen til leverandørkontoen din. Du kan åpne lenken
          på mobilen eller datamaskinen.
        </p>
      ) : (
        <p>
          {signup
            ? "Legg inn priser og bilder senere i Min bedrift. E-posten blir kontaktadresse når profilen publiseres."
            : "Har du Mitt bryllup? Bruk samme konto."}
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
          const start = supplierStart({
            kind,
            name: data.get("company"),
            region: data.get("region"),
          });
          if (signup && !start) {
            show("Fyll inn navn og velg region.");
            return;
          }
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
            if (signup && resume(credentials.email)) return;
            const result = signup
              ? await db.auth.signUp({
                  ...credentials,
                  options: {
                    data: { supplier_start: start },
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
              if (next.reason === "unconfirmed" && resume(credentials.email))
                return;
              setEmail(credentials.email);
              setPending(next);
              return;
            }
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
            else if (kind) {
              location.assign("/leverandor/min-bedrift");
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
        {signup && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              {kind === "dj" ? "Artist- eller bedriftsnavn" : "Bedriftsnavn"}
              <input
                type="text"
                name="company"
                maxLength={100}
                required
                autoComplete="organization"
                className={fieldClass}
              />
            </label>
            <label className={labelClass}>
              Region
              <select
                name="region"
                required
                defaultValue=""
                className={fieldClass}
              >
                <option value="">Velg region</option>
                {regions.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
          </div>
        )}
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
                ? "Opprett gratis konto"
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
    </section>
  );
}
