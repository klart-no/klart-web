"use client";

import { useEffect, useState } from "react";
import { issue } from "@/lib/diagnostics";

// Avoid exposing framework exceptions or server digests in the recovery view.
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  const [message, setMessage] = useState("");
  useEffect(() => {
    setMessage(issue("APP-001", "render"));
  }, [error]);
  return (
    <section className="mx-auto max-w-xl space-y-4 rounded-2xl bg-white p-7 shadow-sm">
      <h1 className="text-3xl">Noe gikk galt</h1>
      <p role="alert">{message}</p>
      <p>
        Hvis feilen fortsetter, oppgi feilkoden og tidspunktet når du ber om
        hjelp. Ikke del invitasjonslenker eller personopplysninger.
      </p>
      <button
        onClick={reset}
        className="rounded-full bg-navy-900 px-5 py-2.5 text-sm font-semibold text-gold-50 hover:bg-navy-800"
      >
        Prøv igjen
      </button>
    </section>
  );
}
