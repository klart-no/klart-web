"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Thread } from "./model";

export function useInbox(seller: boolean) {
  const [rows, update] = useState<Thread[]>([]),
    [email, pref] = useState(false),
    [error, show] = useState(""),
    [loaded, done] = useState(false);
  const saving = useRef(false);
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const version = ++generation.current;
    try {
      const { data, error } = await createClient().rpc("no_booking_inbox", {
        as_supplier: seller,
      });
      if (version !== generation.current) return;
      if (error || !Array.isArray(data?.rows)) throw Error();
      update(data.rows);
      pref(data.email);
      show("");
      done(true);
    } catch {
      if (version === generation.current)
        show("Innboksen kunne ikke oppdateres. Prøv på nytt.");
    }
  }, [seller]);
  useEffect(() => {
    const invalidate = () => {
      generation.current += 1;
    };
    void refresh();
    const check = () => {
      if (!document.hidden) void refresh();
    };
    const timer = setInterval(check, 30000);
    window.addEventListener("focus", check);
    return () => {
      invalidate();
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [refresh]);
  async function preference(enabled: boolean) {
    if (saving.current) return;
    saving.current = true;
    try {
      const { error } = await createClient().rpc("no_booking_preference", {
        enabled,
      });
      if (error) throw error;
      await refresh();
    } catch {
      show("Kunne ikke lagre innstillingen. Prøv igjen.");
    } finally {
      saving.current = false;
    }
  }
  return { rows, email, loaded, error, refresh, preference };
}
