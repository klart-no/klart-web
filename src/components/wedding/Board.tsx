/** Mount one workspace at a time. Save operations stay in the account session above this component. */
import Couple from "@/components/market/Couple";
import Budget from "./Budget";
import Day from "./Day";
import Kitchen from "./Kitchen";
import RunSheet from "./RunSheet";
import Timeline from "./Timeline";

import { pageHash, type PlannerPage } from "@/lib/plannerPages";
import { createClient } from "@/lib/supabase/client";
import {
  type Guest,
  type GuestAction,
  type Plan,
  type Wedding,
} from "@/lib/wedding";
import { useEffect, useState } from "react";
import Album from "./Album";
import Batch from "./Batch";
import Dashboard from "./Dashboard";
import FloorPlanner from "./floor/FloorPlanner";
import GuestList, { useGuestFilters } from "./GuestList";
import { Navigation, Subnav } from "./Navigation";
import Settings from "./Settings";
import { useWeddingNavigation } from "./useWeddingNavigation";
import { weddingProgress } from "./weddingProgress";

type Props = {
  actor: string;
  team: React.ReactNode;
  importGuests: (rows: Guest[]) => Promise<boolean>;
  plan: Plan;
  busy: boolean;
  save: (w: Wedding) => Promise<boolean>;
  change: (g: Guest, action: GuestAction) => Promise<boolean>;
  demo: boolean;
};
export default function Board({
  actor,
  plan: { wedding: w, guests },
  team,
  importGuests,
  busy,
  save,
  change,
  demo,
}: Props) {
  const { tab, showTab, service, remind, panel, dirty, markDirty, setTab } =
    useWeddingNavigation(busy);
  const filters = useGuestFilters();
  const summaryData = weddingProgress(w, guests);
  const { forecast, yes, pending, entries, dueSoon } = summaryData;
  const [offers, countOffers] = useState(0);
  const canPublish = demo || w.owner_id === actor;
  useEffect(() => {
    if (
      !canPublish ||
      !w.event_date ||
      !["overview", "suppliers", "findSupplier"].includes(tab)
    )
      return;
    let active = true;
    async function load() {
      try {
        const rows = demo
          ? JSON.parse(localStorage.getItem("no-market-demo") || "[]")
          : (
              await createClient().rpc("no_market_manage", {
                action: "list",
                payload: {},
              })
            ).data;
        if (active && Array.isArray(rows))
          countOffers(
            rows.reduce((n, r) => n + (r.active ? r.bids.length : 0), 0),
          );
      } catch {
        /* Keep the overview usable if offers are unavailable. */
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [tab, canPublish, w.event_date, demo]);
  function go(page: PlannerPage) {
    setTab(page);
  }
  const nav = { tab, go, due: dueSoon.length, offers: canPublish ? offers : 0 };
  const datePrompt = (
    <div className="panel space-y-3">
      <h2 className="text-2xl">Når skal dere gifte dere?</h2>
      <p>
        Velg en dato før dere deler invitasjoner eller ber om tilbud. Dere kan
        fortsatt planlegge resten.
      </p>
      <button className="primary" onClick={() => go("settings")}>
        Velg dato →
      </button>
    </div>
  );
  const tasks = (
    <Timeline
      compact={tab === "overview"}
      entries={entries}
      w={w}
      save={save}
      busy={busy}
      go={go}
    />
  );
  return (
    <div className="grid min-w-0 items-start gap-5 pb-24 lg:grid-cols-[215px_minmax(0,1fr)] lg:pb-0">
      <Navigation {...nav} />
      <div
        className="min-w-0 space-y-5"
        ref={panel}
        data-room-dirty={dirty}
        onChangeCapture={(e) => {
          const form = (e.target as HTMLElement).closest("form");
          if (form)
            form.dataset.draft = String(Number(form.dataset.draft || 0) + 1);
        }}
        onResetCapture={(e) => {
          delete (e.target as HTMLFormElement).dataset.draft;
        }}
      >
        {tab === "overview" ? (
          <Dashboard
            {...{ w, guests, offers, canPublish, summaryData }}
            go={(page, follow) => setTab(page, undefined, follow)}
            resetGuests={filters.resetGuests}
          />
        ) : (
          <Subnav {...nav} />
        )}
        {tab === "guests" && (
          <GuestList
            {...{ w, guests, change, importGuests, demo, busy, filters }}
            invite={() => go("invitations")}
          />
        )}
        {tab === "catering" && (
          <Kitchen w={w} guests={guests} demo={demo} save={save} busy={busy} />
        )}
        {tab === "program" && <Day w={w} save={save} busy={busy} />}
        {tab === "settings" && team}
        {tab === "seating" && (
          <FloorPlanner
            wedding={w}
            guests={guests}
            save={save}
            busy={busy}
            onDirty={markDirty}
          />
        )}
        {tab === "album" && <Album w={w} demo={demo} save={save} busy={busy} />}
        {tab === "runSheet" && <RunSheet w={w} save={save} busy={busy} />}
        {(tab === "design" || tab === "invitations") && (
          <Batch
            designFirst={tab === "design"}
            save={save}
            datePrompt={datePrompt}
            follow={remind}
            actor={actor}
            w={w}
            guests={guests}
            demo={demo}
            add={importGuests}
            busy={busy}
          />
        )}
        {tab === "offers" &&
          (!w.event_date ? (
            datePrompt
          ) : canPublish ? (
            <Couple
              key={w.owner_id || "demo"}
              initial={service}
              report={countOffers}
              w={w}
              demo={demo}
              busy={busy}
              save={save}
              forecast={forecast}
              budget={() => setTab("budget")}
            />
          ) : (
            <p className="panel">
              Bare eieren av bryllupet kan publisere og administrere
              forespørsler. Tilbud som er lagt til i budsjettet, er synlige for
              begge.
            </p>
          ))}
        {["budget", "suppliers", "findSupplier"].includes(tab) && (
          <Budget
            key={tab}
            w={w}
            demo={demo}
            busy={busy}
            yes={yes}
            pending={pending}
            save={save}
            market={canPublish ? (kind) => setTab("offers", kind) : undefined}
            suppliers={tab !== "budget"}
            finding={tab === "findSupplier"}
            findPage={() => go("findSupplier")}
            go={() => setTab(tab === "budget" ? "suppliers" : "budget")}
          />
        )}
        {tab === "checklist" && tasks}
        {tab === "settings" && (
          <Settings
            busy={busy}
            wedding={w}
            save={async (wedding) => {
              const ok = await save(wedding);
              if (ok) {
                showTab("overview");
                history.replaceState(null, "", pageHash("overview"));
                window.scrollTo(0, 0);
              }
              return ok;
            }}
          />
        )}
      </div>
    </div>
  );
}
