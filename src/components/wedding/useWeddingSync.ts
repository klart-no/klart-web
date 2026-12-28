/** Refresh guest replies every 15 seconds. Ignore late requests and flag remote plan revisions without overwriting local edits. */
"use client";
import { issue, type Code } from "@/lib/diagnostics";
import type { createClient } from "@/lib/supabase/client";
import { demoKey, demoPlan, type Plan } from "@/lib/wedding";
import { useEffect, useRef, useState } from "react";
import { type TeamRow } from "./Team";
import { fromRow } from "@/lib/wedding";
export function useWeddingSync(
  db: ReturnType<typeof createClient> | null,
  owner: string,
  setError: (s: string) => void,
) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loaded, setLoaded] = useState(false);
  const lastSavedRevision = useRef<number | undefined>(undefined);
  const writeGeneration = useRef(0);
  const [team, updateTeam] = useState<TeamRow[]>([]),
    [selected, selectPlan] = useState(""),
    [generation, reload] = useState(0);
  const target = selected || owner;
  const [stale, stalePlan] = useState(false);
  const demo = owner === "demo";

  const saving = useRef(false);
  const [syncError, syncFailed] = useState("");
  const [saved, setSaved] = useState("");
  useEffect(() => {
    if (!saved) return;
    const id = window.setTimeout(() => setSaved(""), 4000);
    return () => window.clearTimeout(id);
  }, [saved]);
  useEffect(() => {
    let stopped = false;
    if (!owner) {
      setPlan(null);
      setLoaded(false);
      selectPlan("");
      updateTeam([]);
      return;
    }
    stalePlan(false);
    syncFailed("");
    setError("");
    setSaved("");
    let lastFailure: Code | undefined;
    let fetched = false,
      reading = false;
    setLoaded(false);
    setPlan(null);
    const refresh = async () => {
      if (reading || saving.current || stopped) return;
      reading = true;
      const initial = !fetched;
      const version = writeGeneration.current;
      let code: Code = "PLAN-001";
      try {
        if (demo) {
          const raw = localStorage.getItem(demoKey);
          const data: Plan = raw ? JSON.parse(raw) : demoPlan();
          if (!raw) localStorage.setItem(demoKey, JSON.stringify(data));
          lastFailure = undefined;
          syncFailed("");
          setPlan(data);
          setLoaded(true);
          return;
        }
        if (!db) return;
        const [weddingResult, guestResult, teamResult] = await Promise.all([
          db
            .from("no_weddings")
            .select("*")
            .eq("owner_id", target)
            .maybeSingle(),
          db
            .from("no_guests")
            .select("*")
            .eq("owner_id", target)
            .order("created_at"),
          db.from("no_partners").select("*"),
        ]);
        if (stopped || version !== writeGeneration.current) return;
        if (weddingResult.error) throw Error();
        if (guestResult.error) {
          code = "GUEST-002";
          throw Error();
        }
        if (teamResult.error) {
          code = "PLAN-005";
          throw Error();
        }
        lastFailure = undefined;
        fetched = true;
        syncFailed("");
        updateTeam(teamResult.data);
        if (selected && !weddingResult.data) {
          selectPlan("");
          setPlan(null);
          return;
        }
        // Never replace an in-progress form with another tab's newly created plan.
        if (initial) {
          lastSavedRevision.current = weddingResult.data?.revision;
          setPlan(
            weddingResult.data
              ? {
                  wedding: fromRow(weddingResult.data),
                  guests: guestResult.data,
                }
              : null,
          );
        } else if (!weddingResult.data) {
          lastSavedRevision.current = undefined;
          setPlan(null);
        } else {
          if (lastSavedRevision.current !== weddingResult.data.revision)
            stalePlan(true);
          setPlan((old) => (old ? { ...old, guests: guestResult.data } : null));
        }
        setLoaded(true);
      } catch {
        // Only log once per outage, even when the 15-second poll keeps failing.
        if (
          !stopped &&
          version === writeGeneration.current &&
          code !== lastFailure
        ) {
          lastFailure = code;
          syncFailed(
            demo
              ? issue(
                  code,
                  "storage",
                  "Tillat lokal lagring for å prøve demoen.",
                )
              : issue(code, "unavailable"),
          );
        }
      } finally {
        reading = false;
      }
    };
    void refresh();
    function sync() {
      if (document.visibilityState === "visible") void refresh();
    }
    const timer = window.setInterval(sync, 15000);
    window.addEventListener("storage", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener("storage", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [owner, db, demo, selected, generation, target, setError]);
  return {
    plan,
    setPlan,
    loaded,
    lastSavedRevision,
    writeGeneration,
    team,
    selected,
    selectPlan,
    generation,
    reload,
    target,
    stale,
    stalePlan,
    demo,
    saving,
    syncError,
    saved,
    setSaved,
  };
}
