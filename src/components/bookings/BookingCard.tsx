import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/format";
import { today } from "@/lib/wedding";
import {
  changed,
  stages,
  unread,
  problem,
  type Thread,
  type Act,
} from "./model";
import { Conversation, Note } from "./Conversation";
import { Quote, Summary } from "./Quote";

export default function BookingCard({
  row: r,
  seller,
  refresh,
}: {
  row: Thread;
  seller: boolean;
  refresh: () => Promise<void>;
}) {
  const [busy, set] = useState(false),
    [error, report] = useState("");
  const act: Act = async (action, payload = {}) => {
    if (busy) return false;
    if (
      ["confirm", "decline", "release", "cancel", "ready"].includes(action) &&
      !confirm(
        "Vil du fortsette med denne testhandlingen? Ingen bindende avtale eller betaling.",
      )
    )
      return false;
    set(true);
    report("");
    try {
      const { error } = await createClient().rpc("no_booking_act", {
        thread: r.id,
        version: r.revision,
        action,
        payload,
      });
      if (error) {
        report(problem(error));
        return false;
      }
      if (!seller && ["confirm", "release"].includes(action)) {
        location.reload();
        return true;
      }
      await refresh();
      return true;
    } catch {
      report("Oppdater siden og kontroller status.");
      return false;
    } finally {
      set(false);
    }
  };
  const expired = !!r.proposal && r.proposal.expires < today();
  const negotiating = ["inquiry", "quoted", "requested", "ready"].includes(
    r.stage,
  );
  const active = r.stage === "confirmed",
    amendment = changed(r) && active;
  return (
    <details className="min-w-0 rounded-2xl border border-stone-200 bg-white p-4 [overflow-wrap:anywhere]">
      <summary className="cursor-pointer">
        <strong>
          {unread(r) && "● "}
          {r.name} · {formatDate(r.day)}
        </strong>
        <span className="mt-1 block text-sm text-stone-600">
          {amendment ? "Endring foreslått" : stages[r.stage]} · #
          {r.id.slice(0, 6)}
        </span>
      </summary>
      <fieldset disabled={busy} className="mt-4 min-w-0 space-y-4">
        <p className="whitespace-pre-wrap">{r.brief}</p>
        {unread(r) && (
          <button className="minor" onClick={() => act("read")}>
            Merk som lest
          </button>
        )}
        {r.agreement && (
          <>
            <b>
              {r.stage === "cancelled"
                ? "Tidligere avtale"
                : "Bekreftet testavtale"}
            </b>
            <Summary terms={r.agreement} />
          </>
        )}
        {r.proposal && (!r.agreement || amendment) && (
          <>
            <b>{amendment ? "Ny versjon" : "Tilbud"}</b>
            <Summary terms={r.proposal} />
            {expired && <p>Utløpt · Be om et oppdatert tilbud.</p>}
          </>
        )}
        {seller && (negotiating || active) && r.day >= today() && (
          <Quote
            key={JSON.stringify(r.proposal)}
            previous={r.proposal}
            day={r.day}
            act={act}
            revision={active}
          />
        )}
        <div className="flex flex-wrap gap-2">
          {!expired && !seller && r.stage === "quoted" && (
            <button className="primary" onClick={() => act("request")}>
              Be om booking
            </button>
          )}
          {!expired && seller && r.stage === "requested" && (
            <button className="primary" onClick={() => act("ready")}>
              Bekreft tilgjengelighet og vilkår
            </button>
          )}
          {!expired && !seller && (r.stage === "ready" || amendment) && (
            <button className="primary" onClick={() => act("confirm")}>
              {amendment
                ? "Godta endring"
                : "Bekreft testbooking og oppdater planen"}
            </button>
          )}
          {negotiating && (
            <button className="secondary" onClick={() => act("decline")}>
              Avslutt forespørsel
            </button>
          )}
          {amendment && (
            <button className="secondary" onClick={() => act("decline_change")}>
              Behold opprinnelig avtale
            </button>
          )}
          {r.stage === "cancel_pending" && !r.myCancellation && (
            <>
              <button className="primary" onClick={() => act("release")}>
                Godta avbestilling
              </button>
              <button className="secondary" onClick={() => act("keep")}>
                Behold booking
              </button>
            </>
          )}
        </div>
        {active && r.day >= today() && (
          <details>
            <summary className="cursor-pointer">Avbestilling</summary>
            <p>Datoen holdes av til den andre parten godtar.</p>
            <Note action="cancel" act={act} />
          </details>
        )}
        {active &&
          !seller &&
          r.day < today() &&
          !r.events.some((e) => e.action === "review") && (
            <Note act={act} action="review" />
          )}
        <Conversation row={r} act={act} />
        {error && <p role="alert">{error}</p>}
      </fieldset>
    </details>
  );
}
