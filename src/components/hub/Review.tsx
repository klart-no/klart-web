import { notifyDecision } from "./notify";
/** Supplier moderation goes through the existing server-only decision RPC. */
import { recordFailure } from "@/lib/diagnostics";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Listing } from "./model";
const home = "/leverandor/min-bedrift";
async function decide(form: FormData) {
  "use server";
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  if (!user?.email_confirmed_at) redirect(home);
  const decision = String(form.get("decision"));
  const { error } = await createAdminClient().rpc("no_supplier_decide", {
    subject: form.get("id"),
    actor_id: user.id,
    version_at: form.get("version"),
    decision,
    note: decision === "edit" ? "" : String(form.get("note") || ""),
  });
  const ref = error
    ? recordFailure("SUP-005", "database").reference
    : undefined;
  const result = error
    ? "error" + (ref ? "-" + ref : "")
    : await notifyDecision(
        String(form.get("id")),
        decision,
        String(form.get("version")),
      );
  redirect((decision === "edit" ? home : "/admin") + "?result=" + result);
}
export function Review({ row: r, admin }: { row: Listing; admin: boolean }) {
  if (r.status === "draft" || (!admin && r.status === "rejected")) return null;
  return (
    <form action={decide} className="space-y-3 rounded-xl bg-stone-50 p-4">
      <input type="hidden" name="id" value={r.id} />
      <input type="hidden" name="version" value={r.updated_at} />
      {admin ? (
        <>
          <label>
            Tilbakemelding til leverandøren (påkrevd unntatt ved godkjenning)
            <textarea name="note" maxLength={1000} required />
          </label>
          <div className="flex flex-wrap gap-3">
            {r.status === "pending" && (
              <button
                className="rounded-xl bg-navy-900 px-4 py-2 text-white"
                name="decision"
                value="approve"
                formNoValidate
              >
                Godkjenn og publiser
              </button>
            )}
            <button className="secondary" name="decision" value="changes">
              Be om endringer
            </button>
            {r.status !== "rejected" && (
              <button
                className="secondary"
                name="decision"
                value={r.status === "pending" ? "reject" : "suspend"}
              >
                {r.status === "pending" ? "Avslå" : "Stans publisering"}
              </button>
            )}
          </div>
        </>
      ) : (
        <details>
          <summary className="cursor-pointer">Rediger profil</summary>
          <p className="my-3">
            Profilen trekkes tilbake. Profilen, oppdrag og tilbud knyttet til
            den blir utilgjengelige frem til ny godkjenning.
          </p>
          <button className="secondary" name="decision" value="edit">
            Trekk tilbake og rediger
          </button>
        </details>
      )}
    </form>
  );
}
