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
    <section className="panel mx-auto max-w-xl space-y-4">
      <h1 className="text-3xl">Noe gikk galt</h1>
      <p role="alert">{message}</p>
      <p>
        Hvis feilen fortsetter, oppgi feilkoden og tidspunktet når du ber om
        hjelp. Ikke del invitasjonslenker eller personopplysninger.
      </p>
      <button className="primary" onClick={reset}>
        Prøv igjen
      </button>
    </section>
  );
}
