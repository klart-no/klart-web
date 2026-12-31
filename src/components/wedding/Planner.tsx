/** Own the authenticated session, active plan and write lock. Mount a fresh Session when the account changes. */
"use client";
import dynamic from "next/dynamic";
import { issue, type Code } from "@/lib/diagnostics";
import { createClient } from "@/lib/supabase/client";
import { demoKey } from "@/lib/wedding";
import { useEffect, useMemo, useRef, useState } from "react";

import PlannerAuth from "./PlannerAuth";
import Privacy from "./Privacy";
import { Team } from "./Team";
import { useWeddingSync } from "./useWeddingSync";
import { weddingWrites } from "./weddingWrites";
import Welcome from "./Welcome";
// Load the selected workspace only when it is opened.
function Loading() {
  return (
    <p role="status" className="py-4">
      Laster inn …
    </p>
  );
}
const Board = dynamic(() => import("./Board"), { loading: Loading });

function clearDrafts() {
  try {
    for (const key of Object.keys(sessionStorage))
      if (key.startsWith("no-contacts-") || key.startsWith("no-design-"))
        sessionStorage.removeItem(key);
  } catch {}
}
export default function Planner({ configured }: { configured: boolean }) {
  const db = useMemo(() => (configured ? createClient() : null), [configured]);
  const [owner, setOwner] = useState("");
  const [loading, setLoading] = useState(true);
  const [recover, recovery] = useState(false);
  const activeAccount = useRef("");
  useEffect(() => {
    if (!db) {
      setLoading(false);
      return;
    }
    const { data } = db.auth.onAuthStateChange((_event, session) => {
      if (_event === "PASSWORD_RECOVERY" && session) {
        recovery(true);
        setOwner(session.user.id);
      }
      const next = session?.user.id ?? "";
      if (activeAccount.current && activeAccount.current !== next) {
        clearDrafts();
        if (_event !== "PASSWORD_RECOVERY") recovery(false);
      }
      activeAccount.current = next;
      setOwner((old) => (old === "demo" ? old : next));
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, [db]);
  if (loading) return <p role="status">Åpner planleggeren …</p>;
  // A new account gets a fresh component. Late responses cannot fill another user's plan.
  return (
    <Session
      key={owner}
      db={db}
      owner={owner}
      setOwner={setOwner}
      recover={recover}
      recovery={recovery}
    />
  );
}
// The public demo never creates a database client or changes a signed-in session.
export function PlannerDemo() {
  return (
    <Session
      db={null}
      owner="demo"
      setOwner={() => window.location.assign("/mitt-bryllup")}
      recover={false}
      recovery={() => {}}
    />
  );
}
function Session({
  db,
  owner,
  setOwner,
  recover,
  recovery,
}: {
  db: ReturnType<typeof createClient> | null;
  owner: string;
  setOwner: (id: string) => void;
  recover: boolean;
  recovery: (next: boolean) => void;
}) {
  const [info, setInfo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const sync = useWeddingSync(db, owner, setError);
  const {
    plan,
    setPlan,
    loaded,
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
  } = sync;
  useEffect(() => {
    if (!busy || !owner) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy, owner]);
  // Increment the request generation at both edges of a write to invalidate stale reads.
  async function run(fn: () => Promise<void>, code: Code) {
    if (busy || saving.current) return false;
    saving.current = true;
    setSaved("");
    setBusy(true);
    setError("");
    setInfo("");
    writeGeneration.current++;
    try {
      await fn();
      setSaved(
        demo
          ? "Lagret i demoen på denne enheten"
          : "Endringen er lagret i bryllupsplanen",
      );
      return true;
    } catch (err) {
      const conflict = err instanceof Error && err.message === "conflict";
      if (conflict) stalePlan(true);
      setError(
        conflict
          ? issue("PLAN-003", "conflict")
          : issue(code, demo ? "storage" : "unknown"),
      );
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
      writeGeneration.current++;
    }
  }
  const { save, change, importGuests } = weddingWrites(db, sync, run);
  if (!owner || (recover && db))
    return (
      <PlannerAuth
        {...{
          db,
          owner,
          setOwner,
          recover,
          recovery,
          error,
          setError,
          busy,
          setBusy,
          info,
          setInfo,
        }}
      />
    );
  const privacy =
    !demo && !selected && loaded && db ? (
      <Privacy
        key={plan ? "plan" : "account"}
        plan={plan}
        account={owner}
        busy={busy || stale || !!syncError}
        lock={(value) => {
          saving.current = value;
          setBusy(value);
          writeGeneration.current++;
          setSaved("");
        }}
        done={(action) => {
          clearDrafts();
          setPlan(null);
          if (action === "account") {
            void db.auth
              .signOut({ scope: "local" })
              .finally(() => setOwner(""));
            setOwner("");
          } else {
            setInfo("Bryllupet er slettet. Du har fortsatt kontoen din.");
            history.replaceState(null, "", location.pathname);
            reload(generation + 1);
          }
        }}
      />
    ) : null;
  return (
    <section className="planner space-y-6">
      {(busy || saved) && (
        <p
          className="fixed bottom-24 lg:bottom-5 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 rounded-xl bg-navy-900 px-5 py-3 text-center text-sm text-white shadow-lg"
          role="status"
        >
          {busy ? "Lagrer …" : saved}
        </p>
      )}
      {info && <p role="status">{info}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <strong className="eyebrow">
          {demo ? "Mitt bryllup · Demo" : "Mitt bryllup"}
        </strong>
        <button
          type="button"
          className="underline"
          disabled={busy}
          onClick={async () => {
            if (saving.current) return;
            if (
              document.querySelector(
                ".planner form[data-draft], [data-room-dirty=true]",
              ) &&
              !confirm("Avslutte? Ulagrede endringer går tapt.")
            )
              return;
            if (!demo && db) {
              const { error } = await db.auth
                .signOut({ scope: "local" })
                .catch(() => ({ error: true }));
              if (error) {
                setError(issue("AUTH-004"));
                return;
              }
            }
            setError("");
            clearDrafts();
            setOwner("");
            setPlan(null);
          }}
        >
          {demo ? "Avslutt demo" : "Logg ut"}
        </button>
      </div>
      {demo && (
        <div className="rounded-xl bg-gold-100 p-4 text-sm">
          Demoen lagres kun i denne nettleseren. Bruk eksempeldata. QR-koder og
          svar virker kun her.{" "}
          <button
            className="underline"
            onClick={() => {
              if (confirm("Tilbakestille demoen?")) {
                localStorage.removeItem(demoKey);
                localStorage.removeItem("no-market-demo");
                localStorage.removeItem("nordic-album-demo");
                clearDrafts();
                setOwner("");
                setPlan(null);
              }
            }}
          >
            Tilbakestill
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="sticky top-2 z-40">
          {error}
        </p>
      )}
      {syncError && (
        <div role="alert">
          {syncError}
          {loaded && " Viser sist hentede data. Vi prøver igjen automatisk."}
          {!loaded && (
            <button
              className="secondary"
              onClick={() => reload(generation + 1)}
            >
              Prøv igjen
            </button>
          )}
        </div>
      )}
      {!demo && team.some((t) => t.partner_id === owner) && (
        <label>
          Velg bryllup
          <select
            disabled={busy}
            value={selected}
            onChange={(e) => {
              if (confirm("Bytt plan? Ulagrede endringer går tapt."))
                selectPlan(e.target.value);
            }}
          >
            <option value="">Mitt eget bryllup</option>
            {team
              .filter((t) => t.partner_id === owner)
              .map((t, i) => (
                <option key={t.owner_id} value={t.owner_id}>
                  Delt bryllup {i + 1}
                </option>
              ))}
          </select>
        </label>
      )}
      {stale && (
        <div role="alert" className="panel">
          Planen er endret på en annen enhet. Last inn siste versjon før du
          fortsetter.{" "}
          <button
            className="minor"
            disabled={busy}
            onClick={() => {
              if (confirm("Hent siste plan? Ulagrede endringer går tapt."))
                reload(generation + 1);
            }}
          >
            Hent siste plan
          </button>
        </div>
      )}
      {!loaded ? (
        !syncError && <p>Henter planen …</p>
      ) : plan ? (
        <Board
          actor={owner}
          key={target}
          team={
            !demo && !selected ? (
              <>
                {" "}
                <Team
                  disabled={busy}
                  member={team.find((t) => t.owner_id === owner)}
                  refresh={() => reload(generation + 1)}
                />
                {privacy}
              </>
            ) : !demo && selected ? (
              <Team
                disabled={busy}
                leaving
                member={team.find(
                  (t) => t.owner_id === target && t.partner_id === owner,
                )}
                refresh={() => selectPlan("")}
              />
            ) : null
          }
          plan={plan}
          busy={busy}
          save={save}
          change={change}
          importGuests={importGuests}
          demo={demo}
        />
      ) : (
        <>
          <Welcome busy={busy} save={save} />
          {privacy}
        </>
      )}
    </section>
  );
}
