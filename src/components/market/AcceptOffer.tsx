import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatDate, formatNok } from "@/lib/format";
import { evaluateOffer } from "@/lib/market";
import { today } from "@/lib/wedding";
import type { Bid, Brief } from "./shared";

type Props = {
  bid: Bid;
  request: Brief;
  selected: string[];
  disabled: boolean;
  revision?: number;
  wait: (busy: boolean) => void;
};
export default function AcceptOffer({
  bid,
  request,
  selected,
  disabled,
  revision,
  wait,
}: Props) {
  const [error, show] = useState("");
  const terms = bid.booking_terms;
  if (!terms) return null;
  const result = evaluateOffer(
    request.details?.requirements || [],
    bid.lines || [],
    selected,
  );
  const total = bid.fixed + request.guests * bid.per + result.additional;
  const extras = result.extras.map((line) => line.name);
  const hours =
    terms.start +
    "–" +
    terms.finish +
    (terms.finish < terms.start ? " (+1 dag)" : "");
  async function accept() {
    if (
      !confirm(
        [
          "Bekreft testbooking med " + bid.name,
          formatDate(request.day) + " · " + hours,
          extras.length
            ? "Tillegg: " + extras.join(", ")
            : "Ingen valgte tillegg",
          "Totalt " + formatNok(total),
          "Datoen reserveres og budsjettet oppdateres. De andre tilbudene på forespørselen avslås. Leverandørene varsles i Min bedrift. Ingen betaling eller bindende avtale.",
        ].join("\n\n"),
      )
    )
      return;
    wait(true);
    show("");
    try {
      const { error, data } = await createClient().rpc("no_market_accept", {
        offer_id: bid.id,
        extras,
        expected_total: total,
        wedding_revision: revision,
      });
      if (error || !data) throw Error();
      // Reload the server revision, budget and conversation together.
      window.location.reload();
    } catch {
      show(
        "Kunne ikke bekrefte bookingen. Last inn siden på nytt og sjekk dato, budsjett og eksisterende bookinger før du prøver igjen.",
      );
      wait(false);
    }
  }
  return (
    <div className="space-y-2 border-t border-stone-200 pt-3 text-sm">
      <p>
        {formatDate(request.day)} · {hours}
      </p>
      <p>Vilkår · {terms.terms}</p>
      {!!extras.length && <p>Valgte tillegg · {extras.join(", ")}</p>}
      <strong className="block text-lg">Totalt {formatNok(total)}</strong>
      {bid.valid_until < today() ? (
        <p>Tilbudet er utløpt.</p>
      ) : !result.complete ? (
        <p>
          Tilbudet dekker ikke alle krav. Se om du kan velge tillegg i
          sammenligningen.
        </p>
      ) : (
        <button
          className="primary"
          disabled={disabled || revision === undefined}
          onClick={accept}
        >
          Aksepter tilbud
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
