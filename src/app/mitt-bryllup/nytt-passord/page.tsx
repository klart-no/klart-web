"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";

// Keep recovery separate from any planner account already open in this browser.
function recoveryClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        storageKey: "no-password-recovery",
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
}

export default function ResetPassword() {
  const token = useRef<string | null>(null);
  const verified = useRef<SupabaseClient | null>(null);
  const [state, setState] = useState<
    "loading" | "ready" | "saving" | "invalid" | "done"
  >("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    // The Reset Password template puts token_hash in the fragment, outside HTTP requests.
    if (token.current !== null) return;
    token.current =
      new URLSearchParams(location.hash.slice(1)).get("token_hash") ?? "";
    history.replaceState(history.state, "", location.pathname);
    setState(token.current ? "ready" : "invalid");
  }, []);

  // A second email link opened in the same tab must start with a fresh session.
  useEffect(() => {
    const restart = () => {
      if (location.hash.startsWith("#token_hash=")) location.reload();
    };
    window.addEventListener("hashchange", restart);
    return () => window.removeEventListener("hashchange", restart);
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state !== "ready") return;
    const fields = new FormData(event.currentTarget);
    const password = String(fields.get("password"));
    if (password !== fields.get("repeat")) {
      setError("Passordene er ikke like.");
      return;
    }
    setError("");
    setState("saving");
    try {
      // Only consume the one-time link on submission. Reuse this session for password retries.
      if (!verified.current) {
        const client = recoveryClient();
        const { data, error } = await client.auth.verifyOtp({
          type: "recovery",
          token_hash: token.current!,
        });
        if (error || !data.session) {
          if (
            error &&
            (!error.status || error.status >= 500 || error.status === 429)
          )
            throw error;
          setState("invalid");
          return;
        }
        token.current = "";
        verified.current = client;
      }
      const client = verified.current;
      const { error } = await client.auth.updateUser({ password });
      if (error) {
        if (error.status === 401 || error.status === 403) {
          setState("invalid");
          return;
        }
        if (error.status !== 422) throw error;
        setError("Velg et annet passord med minst 8 tegn og prøv igjen.");
        setState("ready");
        return;
      }
      verified.current = null;
      setState("done");
      void client.auth.signOut({ scope: "local" }).catch(() => {});
    } catch {
      setError(
        "Kunne ikke lagre passordet. Prøv igjen eller be om en ny lenke via «Glemt passord».",
      );
      setState("ready");
    }
  }

  return (
    <section className="planner mx-auto my-10 max-w-md space-y-5 rounded-3xl bg-white p-8">
      <h1 className="text-3xl">
        {state === "done" ? "Passordet er oppdatert" : "Velg nytt passord"}
      </h1>
      {state === "loading" && <p role="status">Åpner lenken …</p>}
      {state === "invalid" && (
        <p role="alert">
          Lenken er ugyldig, utløpt eller allerede brukt. Velg «Glemt passord»
          på innloggingssiden for å få en ny lenke.
        </p>
      )}
      {(state === "ready" || state === "saving") && (
        <form className="space-y-5" onSubmit={save}>
          <label>
            Nytt passord · minst 8 tegn
            <input
              type="password"
              autoComplete="new-password"
              name="password"
              required
              minLength={8}
            />
          </label>
          <label>
            Gjenta passord
            <input
              type="password"
              autoComplete="new-password"
              name="repeat"
              required
              minLength={8}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={state === "saving"}>
            {state === "saving" ? "Lagrer …" : "Lagre passord"}
          </button>
        </form>
      )}
      <Link className="block underline" href="/leverandor/min-bedrift">
        {state === "done"
          ? "Logg inn på Min bedrift"
          : "Tilbake til Min bedrift"}
      </Link>
      <Link className="block underline" href="/mitt-bryllup">
        {state === "done"
          ? "Logg inn på Mitt bryllup"
          : "Tilbake til Mitt bryllup"}
      </Link>
    </section>
  );
}
