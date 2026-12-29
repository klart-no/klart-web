"use client";

import { useEffect, useState } from "react";
import { issue } from "@/lib/diagnostics";
import "./globals.css";

// Last resort when the root layout itself fails. It replaces the whole page, so it must render
// its own <html> and <body> and cannot use the header or footer. Like error.tsx it shows only a
// support code, never the exception.
export default function GlobalError({ reset }: { reset: () => void }) {
  const [message, setMessage] = useState("");
  useEffect(() => {
    setMessage(issue("APP-001", "render"));
  }, []);
  return (
    <html lang="nb">
      <body className="bg-ivory text-navy-950 antialiased">
        <main className="mx-auto max-w-xl space-y-4 px-5 py-16">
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
        </main>
      </body>
    </html>
  );
}
