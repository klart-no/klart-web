"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { isolatedClient } from "@/lib/supabase/isolated";

export default function ConfirmEmail() {
  const token = useRef<string | null>(null);
  const [state, set] = useState<
    "loading" | "ready" | "busy" | "done" | "invalid" | "retry"
  >("loading");
  useEffect(() => {
    if (token.current !== null) return;
    token.current =
      new URLSearchParams(location.hash.slice(1)).get("token_hash") ?? "";
    history.replaceState(history.state, "", location.pathname);
    set(token.current ? "ready" : "invalid");
  }, []);
  // Opening the message or previewing a link must never consume a confirmation.
  async function confirm() {
    if (!token.current || (state !== "ready" && state !== "retry")) return;
    set("busy");
    try {
      const client = isolatedClient("signup");
      const { data, error } = await client.auth.verifyOtp({
        type: "signup",
        token_hash: token.current,
      });
      if (error || !data.user?.email_confirmed_at) {
        set(
          error &&
            (!error.status || error.status >= 500 || error.status === 429)
            ? "retry"
            : "invalid",
        );
        return;
      }
      token.current = "";
      set("done");
      if (data.session)
        void client.auth.signOut({ scope: "local" }).catch(() => {});
    } catch {
      set("retry");
    }
  }
  return (
    <section className="planner mx-auto my-10 max-w-lg space-y-5 rounded-3xl bg-white p-8">
      <h1 className="text-3xl">
        {state === "done"
          ? "E-postadressen er bekreftet"
          : "Bekreft e-postadressen din"}
      </h1>
      {state === "loading" && <p>Åpner lenken …</p>}
      {state === "retry" && (
        <p role="alert">Kunne ikke bekrefte nå. Vent litt og prøv igjen.</p>
      )}
      {state === "invalid" || state === "done" ? (
        <>
          {state === "invalid" ? (
            <p role="alert">
              Lenken er utløpt, ugyldig eller brukt. Prøv å logge inn hvis du
              allerede har bekreftet adressen.
            </p>
          ) : (
            <p role="status">
              Du kan nå logge inn her eller på en annen enhet.
            </p>
          )}
          <Link className="block underline" href="/leverandor/min-bedrift">
            Logg inn på Min bedrift
          </Link>
          <Link className="block underline" href="/mitt-bryllup">
            Logg inn på Mitt bryllup
          </Link>
        </>
      ) : (
        <button
          className="primary"
          disabled={state === "loading" || state === "busy"}
          onClick={confirm}
        >
          {state === "busy" ? "Bekrefter …" : "Bekreft e-post"}
        </button>
      )}
    </section>
  );
}
