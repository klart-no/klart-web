"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { retrySeconds, type Confirmation } from "@/lib/signupConfirmation";

// Retain the cooldown while switching between signup and login in this form.
export function useConfirmation() {
  const [pending, setPending] = useState<Confirmation | null>(null);
  const last = useRef<Confirmation | null>(null);
  function resume(email: string) {
    const previous = last.current;
    if (
      !previous ||
      previous.email.toLowerCase() !== email.toLowerCase() ||
      previous.retryAt <= Date.now()
    )
      return false;
    setPending({ ...previous, reason: "waiting" });
    return true;
  }
  function backToLogin(retryAt: number) {
    if (pending) last.current = { ...pending, retryAt };
    setPending(null);
  }
  return { pending, setPending, resume, backToLogin };
}

export default function ConfirmEmail({
  pending,
  onLogin,
  redirectTo,
}: {
  pending: Confirmation;
  onLogin: (retryAt: number) => void;
  redirectTo: string;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [until, setUntil] = useState(pending.retryAt);
  const [now, setNow] = useState(Date.now);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const seconds = Math.max(0, Math.ceil((until - now) / 1000));
  const waiting = seconds > 0;
  useEffect(() => {
    heading.current?.focus();
  }, []);
  useEffect(() => {
    if (!waiting) return;
    const update = () => setNow(Date.now());
    const timer = setInterval(update, 1000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [waiting]);

  async function resend() {
    if (sending || Date.now() < until) return;
    setSending(true);
    setMessage("");
    setError("");
    try {
      const result = await createClient().auth.resend({
        type: "signup",
        email: pending.email,
        options: { emailRedirectTo: redirectTo },
      });
      if (result.error && result.error.status !== 429) throw result.error;
      const time = Date.now();
      setNow(time);
      setUntil(time + retrySeconds(result.error ?? undefined) * 1000);
      if (result.error)
        setError(
          "Vent før du ber om en ny lenke. Sjekk om du allerede har fått en e-post.",
        );
      else setMessage("Vi har bedt om en ny lenke. Bruk den nyeste e-posten.");
    } catch {
      setError(
        "Kunne ikke sende en ny lenke. Sjekk forbindelsen og prøv igjen.",
      );
    } finally {
      setSending(false);
    }
  }
  return (
    <section className="mx-auto max-w-md space-y-5 rounded-3xl bg-white p-7 text-center shadow-sm sm:p-10">
      <div className="mx-auto grid size-14 place-items-center rounded-full bg-gold-100 text-navy-900">
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <path d="m3 6 9 7 9-7" />
        </svg>
      </div>
      <h2 ref={heading} tabIndex={-1} className="text-3xl outline-none">
        Sjekk e-posten din
      </h2>
      <div className="space-y-2 leading-relaxed">
        <p>
          {pending.reason === "signup"
            ? "Fullfør registreringen med lenken i e-posten til"
            : pending.reason === "waiting"
              ? "Vent litt før du ber om en ny lenke. Sjekk innboksen til"
              : "Bekreft e-postadressen før du logger inn. Sjekk innboksen til"}
          <strong className="block break-all">{pending.email}</strong>
        </p>
        <p className="text-sm text-stone-600">
          Sjekk også søppelpost. Har du allerede bekreftet e-posten, kan du
          logge inn.
        </p>
      </div>
      <div role="status" className="text-sm text-emerald-900">
        {message}
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
      )}
      <button
        type="button"
        className="w-full rounded-xl bg-navy-900 px-4 py-3 font-medium text-white disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-600"
        disabled={sending || waiting}
        onClick={resend}
      >
        {sending ? "Sender …" : "Send ny bekreftelseslenke"}
        {waiting && " (" + seconds + " sek)"}
      </button>
      <button
        type="button"
        disabled={sending}
        className="font-medium underline underline-offset-4"
        onClick={() => onLogin(until)}
      >
        Gå til innlogging
      </button>
    </section>
  );
}
