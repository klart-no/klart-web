import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
export type TeamRow = { owner_id: string; partner_id: string; email: string };
export function Team({
  member,
  refresh,
}: {
  member?: TeamRow;
  refresh: () => void;
}) {
  const [notice, tell] = useState(""),
    [busy, wait] = useState(false);
  return (
    <details className="panel mx-auto max-w-3xl">
      <summary className="cursor-pointer font-medium">
        Planlegg sammen med partner
      </summary>
      <p className="my-3">
        Partneren må først opprette og bekrefte en konto. Ved deling får
        partneren tilgang til hele planen, inkludert gjesteliste, matbehov,
        notater, album og budsjett.
      </p>
      <form
        className="grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const email = String(
            new FormData(e.currentTarget).get("email"),
          ).trim();
          if (
            !confirm(
              member
                ? "Fjern tilgangen for " +
                    member.email +
                    "? Bytt også delte lenker ved behov."
                : "Gi " + email + " full tilgang til planen?",
            )
          )
            return;
          wait(true);
          try {
            const db = createClient();
            const { error } = member
              ? await db
                  .from("no_partners")
                  .delete()
                  .eq("owner_id", member.owner_id)
              : await db.rpc("no_add_partner", { address: email });
            if (error) throw Error();
            tell(
              member
                ? "Tilgang fjernet."
                : "Delt. Partneren kan nå åpne Mitt bryllup fra sin konto.",
            );
            refresh();
          } catch {
            tell(
              "Kunne ikke endre tilgang. Sjekk at partnerens konto er bekreftet.",
            );
          } finally {
            wait(false);
          }
        }}
      >
        {member ? (
          <p>Delt med {member.email}</p>
        ) : (
          <label>
            Partnerens e-post
            <input name="email" type="email" required />
          </label>
        )}
        <button className="minor" disabled={busy}>
          {member ? "Fjern partner" : "Del med partner"}
        </button>
        <p role="status">{notice}</p>
      </form>
    </details>
  );
}
