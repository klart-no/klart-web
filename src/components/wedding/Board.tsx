import { Sharing } from "./Privacy";
/** Mount one workspace at a time. Save operations stay in the account session above this component. */
import dynamic from "next/dynamic";
import { issue } from "@/lib/diagnostics";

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

import Dashboard from "./Dashboard";

import GuestList, { useGuestFilters } from "./GuestList";
import { Navigation, Subnav } from "./Navigation";

import { useWeddingNavigation } from "./useWeddingNavigation";
import { weddingProgress } from "./weddingProgress";

// Load the selected workspace only when it is opened.
function Loading() {
  return (
    <p role="status" className="py-4">
      Laster inn …
    </p>
  );
}
const CoupleInbox = dynamic(
  () => import("../bookings/Inbox").then((m) => m.CoupleInbox),
  { ssr: false },
);
const Couple = dynamic(() => import("@/components/market/Couple"), {
  loading: Loading,
});
const Budget = dynamic(() => import("./Budget"), { loading: Loading });
const Batch = dynamic(() => import("./Batch"), { loading: Loading });
const Album = dynamic(() => import("./Album"), { loading: Loading });
const FloorPlanner = dynamic(() => import("./floor/FloorPlanner"), {
  loading: Loading,
});
const Kitchen = dynamic(() => import("./Kitchen"), { loading: Loading });
const RunSheet = dynamic(() => import("./RunSheet"), { loading: Loading });
const Day = dynamic(() => import("./Day"), { loading: Loading });
const Settings = dynamic(() => import("./Settings"), { loading: Loading });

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
  const [recipientId, targetGuest] = useState<string>();
  useEffect(() => {
    if (tab !== "invitations") targetGuest(undefined);
  }, [tab]);
  const filters = useGuestFilters();
  const summaryData = weddingProgress(w, guests);
  const { forecast, yes, pending, entries, dueSoon } = summaryData;
  const [requests, setRequests] = useState<Record<string, number>>({});
  const [offers, countOffers] = useState(0);
  const [offerError, setOfferError] = useState("");
  const [retryOffers, retry] = useState(0);
  const canPublish = demo || w.owner_id === actor;
  useEffect(() => {
    if (
      !canPublish ||
      !w.event_date ||
      !["overview", "suppliers", "findSupplier"].includes(tab)
    )
      return;
    let active = true;
    setRequests({});
    async function load() {
      try {
        const result = demo
          ? {
              data: JSON.parse(localStorage.getItem("no-market-demo") || "[]"),
              error: null,
            }
          : await createClient().rpc("no_market_manage", {
              action: "list",
              payload: {},
            });
        if (!active) return;
        const rows = result.data;
        if (result.error || !Array.isArray(rows)) throw Error();
        setOfferError("");
        setRequests(
          Object.fromEntries(
            rows
              .filter((r) => r.active && r.day === w.event_date)
              .map((r) => [r.kind, r.bids.length]),
          ),
        );
        countOffers(
          rows.reduce((n, r) => n + (r.active ? r.bids.length : 0), 0),
        );
      } catch {
        if (active) {
          countOffers(0);
          setOfferError(issue("OFFER-001", demo ? "storage" : "unavailable"));
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [tab, canPublish, w.event_date, demo, retryOffers]);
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
    <Timeline entries={entries} w={w} save={save} busy={busy} go={go} />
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
        {offerError &&
          canPublish &&
          w.event_date &&
          ["overview", "suppliers", "findSupplier"].includes(tab) && (
            <p role="alert" className="rounded-xl bg-gold-50 p-3">
              {offerError}{" "}
              <button className="minor" onClick={() => retry((i) => i + 1)}>
                Hent tilbud på nytt
              </button>
            </p>
          )}
        {!demo && canPublish && (tab === "overview" || tab === "offers") && (
          <CoupleInbox compact={tab === "overview"} />
        )}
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
            invite={(id) => {
              targetGuest(id);
              go("invitations");
            }}
          />
        )}
        {tab === "catering" && (
          <Kitchen w={w} guests={guests} demo={demo} save={save} busy={busy} />
        )}
        {tab === "program" && <Day w={w} save={save} busy={busy} />}
        {tab === "settings" && (
          <>
            {team}
            {!demo && <Sharing plan={{ wedding: w, guests }} go={go} />}
          </>
        )}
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
            initialGuest={recipientId}
            designFirst={tab === "design"}
            openGuests={() => {
              filters.resetGuests();
              go("guests");
            }}
            markSent={(guest, reminder) =>
              change(
                {
                  ...guest,
                  [reminder ? "reminded_at" : "sent_at"]:
                    new Date().toISOString(),
                },
                "delivery",
              )
            }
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
            offers={canPublish ? () => setTab("offers") : undefined}
            market={canPublish ? (kind) => setTab("offers", kind) : undefined}
            requests={canPublish ? requests : {}}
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
