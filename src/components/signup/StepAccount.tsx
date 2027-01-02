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
import { useTranslations } from "next-intl";
export default function StepAccount({
  loginFirst = false,
  kind,
}: { loginFirst?: boolean; kind?: Kind } = {}) {
  const t = useTranslations("Signup");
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
        {forgot
          ? t("forgotTitle")
          : signup
            ? t("signupTitle")
            : t("loginTitle")}
      </h2>
      {!forgot &&
        (!kind ? (
          <Link className="inline-block underline" href="/leverandor">
            {t("newHere")}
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
            {signup ? t("haveAccount") : t("newAccount")}
          </button>
        ))}
      {forgot ? (
        <p>{t("forgotText")}</p>
      ) : (
        <p>{signup ? t("signupText") : t("loginText")}</p>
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
            show(t("needNameRegion"));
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
                    error.status === 429 ? t("tooMany") : t("sendFail"),
                  ),
                );
              } else {
                show(t("resetSent"));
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
                    ? t("tooMany")
                    : signup
                      ? t("signupFail")
                      : t("loginFail"),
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
                t("connectFail"),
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
              {kind === "dj" ? t("artistName") : t("companyName")}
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
              {t("region")}
              <select
                name="region"
                required
                defaultValue=""
                className={fieldClass}
              >
                <option value="">{t("chooseRegion")}</option>
                {regions.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
          </div>
        )}
        <label className={labelClass}>
          {t("email")}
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
            {signup ? t("passwordNew") : t("password")}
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
            ? t("wait")
            : forgot
              ? t("sendLink")
              : signup
                ? t("createFree")
                : t("login")}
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
          {forgot ? t("backLogin") : t("forgotLink")}
        </button>
      )}
    </section>
  );
}
