import { issue } from "@/lib/diagnostics";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
export type TeamRow = { owner_id: string; partner_id: string; email: string };
export function Team({
  disabled,
  leaving = false,
  member,
  refresh,
}: {
  disabled: boolean;
  leaving?: boolean;
  member?: TeamRow;
  refresh: () => void;
}) {
  const [notice, tell] = useState(""),
    [busy, wait] = useState(false);
  if (leaving && !member) return null;
  return (
    <details className="panel mx-auto max-w-3xl">
      <summary className="cursor-pointer font-medium">
        {leaving ? "Din tilgang til bryllupet" : "Planlegg sammen med partner"}
      </summary>
      {leaving ? (
        <p>
          Du kan forlate dette bryllupet uten å slette planen eller din egen
          konto.
        </p>
      ) : (
        <p className="my-3">
          Partneren må først opprette og bekrefte en konto. Ved deling får
          partneren tilgang til hele planen, inkludert gjesteliste, matbehov,
          notater, album og budsjett.
        </p>
      )}
      <form
        className="grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const email = String(
            new FormData(e.currentTarget).get("email"),
          ).trim();
          if (
            !confirm(
              leaving
                ? "Fjerne din tilgang til denne planen?"
                : member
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
                  .eq("partner_id", member.partner_id)
                  .select("owner_id")
                  .single()
              : await db.rpc("no_add_partner", { address: email });
            if (error) throw Error();
            tell(
              leaving
                ? "Fjerne din tilgang til denne planen?"
                : member
                  ? "Tilgang fjernet."
                  : "Delt. Partneren kan nå åpne Mitt bryllup fra sin konto.",
            );
            refresh();
          } catch {
            tell(issue("PLAN-004"));
          } finally {
            wait(false);
          }
        }}
      >
        {leaving ? null : member ? (
          <p>Delt med {member.email}</p>
        ) : (
          <label>
            Partnerens e-post
            <input name="email" type="email" required />
          </label>
        )}
        <button className="minor" disabled={busy || disabled}>
          {leaving
            ? "Forlat delt bryllup"
            : member
              ? "Fjern partner"
              : "Del med partner"}
        </button>
        <p role="status">{notice}</p>
      </form>
    </details>
  );
}
