"use client";
import { useState, useEffect, useRef } from "react";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";
import { supplierStart } from "@/lib/supplierStart";
import { isolatedClient } from "@/lib/supabase/isolated";

export default function ConfirmEmail() {
  const verified = useRef<ReturnType<typeof isolatedClient> | null>(null);
  const [businessEmail, setEmail] = useState("");
  const [opening, open] = useState(false);
  const [message, notice] = useState("");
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
      if (
        data.session &&
        data.user.email &&
        supplierStart(data.user.user_metadata?.supplier_start)
      ) {
        verified.current = client;
        setEmail(data.user.email);
      } else if (data.session)
        void client.auth.signOut({ scope: "local" }).catch(() => {});
    } catch {
      set("retry");
    }
  }
  // Only transfer the freshly verified session on an explicit sign-in.
  // A confirmation opened on a shared device must not replace another account.
  async function enterBusiness() {
    if (!verified.current || opening) return;
    open(true);
    try {
      const client = createClient();
      const {
        data: { session },
        error,
      } = await verified.current.auth.getSession();
      if (error || !session) throw Error();
      const current = await client.auth.getSession();
      if (current.error) throw Error();
      if (
        current.data.session &&
        current.data.session.user.id !== session.user.id
      ) {
        notice(
          "En annen konto er allerede innlogget. Logg ut av den først, eller åpne Min bedrift på en annen enhet.",
        );
        return;
      }
      if (!current.data.session) {
        const login = await client.auth.setSession({
          access_token: session.access_token,
          refresh_token: session.refresh_token,
        });
        if (login.error || !login.data.session) throw Error();
      }
      verified.current = null;
      window.location.assign("/leverandor/min-bedrift");
    } catch {
      notice(
        "Kunne ikke åpne kontoen. Logg inn med passordet ditt i Min bedrift.",
      );
    } finally {
      open(false);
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
      {state === "done" && businessEmail ? (
        <div className="space-y-4">
          <p className="break-all">
            Fortsett som {businessEmail} for å fullføre leverandørprofilen din.
          </p>
          <button
            disabled={opening}
            onClick={enterBusiness}
            className="primary"
          >
            {opening ? "Åpner …" : "Logg inn og åpne Min bedrift"}
          </button>
          {message && <p role="alert">{message}</p>}
          <Link className="block underline" href="/leverandor/min-bedrift">
            Gå til Min bedrift
          </Link>
        </div>
      ) : state === "invalid" || state === "done" ? (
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
