import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { deliver, enabled } from "@/lib/mail/deliver";
import type { labels } from "./model";

const titles: Record<keyof typeof labels, string> = {
  inquiry: "Du har fått en ny forespørsel",
  quote: "Du har fått et tilbud",
  request: "Brudeparet ønsker å booke deg",
  ready: "Leverandøren har bekreftet tilgjengeligheten",
  confirm: "Testbookingen er bekreftet",
  revise: "Du har fått et endringsforslag",
  decline_change: "Endringsforslaget er avslått",
  message: "Du har fått en ny melding",
  cancel: "Du har fått et forslag om avbestilling",
  keep: "Testbookingen beholdes",
  release: "Testbookingen er avbestilt",
  decline: "Forespørselen er avsluttet",
  review: "Du har fått en ny vurdering",
};

export async function alertParticipant(
  thread: string,
  sender: string,
  revision: number,
) {
  if (!enabled("booking")) return;
  try {
    const { data, error } = await createAdminClient()
      .rpc("no_booking_alert", {
        thread_id: thread,
        sender_id: sender,
        expected_revision: revision,
      })
      .maybeSingle<{
        event_key: string;
        recipient_id: string;
        event_type: keyof typeof titles;
        to_supplier: boolean;
      }>();
    if (error) throw error;
    if (!data || !Object.hasOwn(titles, data.event_type)) return;
    const seller = data.to_supplier;
    const result = await deliver("booking", data.recipient_id, data.event_key, {
      subject: titles[data.event_type],
      body: "Åpne samtalen for å se detaljene. Dette er en test. Ingen bindende avtale er inngått, og ingen betaling er gjennomført.",
      label: seller ? "Åpne Min bedrift" : "Åpne Mitt bryllup",
      path: seller
        ? "/leverandor/min-bedrift"
        : "/mitt-bryllup?vis=booking#plan-13",
      footer: seller
        ? "Du kan slå av e-postvarsler under Innstillinger i Min bedrift."
        : "Du kan slå av e-post under Varsler i Forespørsler og bookinger.",
    });
    if (result === "mail-failed") throw Error();
  } catch {
    console.error("NordicOccasions: booking email failed");
  }
}
