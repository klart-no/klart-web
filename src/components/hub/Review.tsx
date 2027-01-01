import { notifyTransition } from "./notify";
import { recordFailure } from "@/lib/diagnostics";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Listing } from "./model";
import DecisionForm from "./DecisionForm";
import { choices, reviewNote, type Decision } from "./moderation";

const home = "/leverandor/min-bedrift";
export function Review({
  row,
  admin,
  own = false,
}: {
  row: Listing;
  admin: boolean;
  own?: boolean;
}) {
  if (row.status !== "pending" && row.status !== "published") return null;
  const { id, updated_at: version } = row;
  async function decide(_state: string, form: FormData): Promise<string> {
    "use server";
    const decision = String(form.get("decision")) as Decision;
    if (
      !Object.hasOwn(choices, decision) ||
      (admin && !own ? decision === "edit" : decision !== "edit")
    )
      return "Ugyldig valg. Last siden på nytt.";
    const note = reviewNote(decision, String(form.get("note") ?? ""));
    if (note === null) return "Skriv en begrunnelse på opptil 1 000 tegn.";
    const {
      data: { user },
    } = await (await createClient()).auth.getUser();
    if (!user?.email_confirmed_at) return "Logg inn på nytt for å lagre.";
    // The database checks the current user, ownership, version and status under a row lock.
    const { error } = await createAdminClient().rpc("no_supplier_decide", {
      subject: id,
      actor_id: user.id,
      version_at: version,
      decision,
      note,
    });
    if (error) {
      const ref = recordFailure("SUP-005", "database").reference;
      return (
        "Kunne ikke bekrefte endringen. Last siden på nytt og sjekk profilstatusen. (SUP-005" +
        (ref ? " · " + ref : "") +
        ")"
      );
    }
    const result =
      decision === "approve"
        ? await notifyTransition(id, version, "approval")
        : decision;
    revalidatePath("/admin");
    revalidatePath(home);
    redirect((admin ? "/admin" : home) + "?result=" + result);
  }
  if (admin)
    return (
      <DecisionForm
        pending={row.status === "pending"}
        own={own}
        submit={decide}
      />
    );

  async function edit(form: FormData) {
    "use server";
    await decide("", form);
    redirect(home + "?result=error");
  }
  return (
    <form action={edit} className="space-y-3 rounded-xl bg-stone-50 p-4">
      <details>
        <summary className="cursor-pointer">Rediger profil</summary>
        <p className="my-3">
          Profilen trekkes tilbake. Profilen, oppdrag og tilbud knyttet til den
          blir utilgjengelige frem til ny godkjenning.
        </p>
        <button className="secondary" name="decision" value="edit">
          Trekk tilbake og rediger
        </button>
      </details>
    </form>
  );
}
