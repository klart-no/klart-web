import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { testing, testRecipients, sendSamples } from "@/lib/mail/deliver";

async function run() {
  "use server";
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  if (
    !testing() ||
    !user?.email_confirmed_at ||
    !user.email ||
    !testRecipients().includes(user.email.toLowerCase())
  )
    redirect("/admin");
  const { data } = await createAdminClient()
    .from("no_supplier_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!data) redirect("/admin");
  const accepted = await sendSamples();
  redirect("/admin?result=" + (accepted ? "samples-ok" : "samples-error"));
}

export function TestMail({ result }: { result?: string }) {
  if (!testing()) return null;
  return (
    <form action={run} className="panel space-y-3">
      <h2 className="text-xl">Test e-postvarsler</h2>
      <p>
        Sender én prøve til hver av de to forhåndsvalgte testadressene. Ingen
        profiler eller bookinger endres. Maks én test per adresse per UTC-døgn.
      </p>
      <button className="secondary">Send to testmeldinger</button>
      {result === "samples-ok" && (
        <p role="status">
          Resend har mottatt begge testmeldingene. Sjekk innboksene.
        </p>
      )}
      {result === "samples-error" && (
        <p role="alert">Kunne ikke bekrefte begge sendingene. Sjekk Resend.</p>
      )}
    </form>
  );
}
