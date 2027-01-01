import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { canRetry, mailStates, type MailRow } from "@/lib/mail/review";
import { active, checkDelivery, dispatch, ledger } from "./notify";
import type { Listing } from "./model";

async function manage(form: FormData) {
  "use server";
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  if (!user?.email_confirmed_at || process.env.VERCEL_ENV !== "production")
    redirect("/admin");
  const db = createAdminClient();
  const { data: admin } = await db
    .from("no_supplier_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!admin) redirect("/admin");
  const action = form.get("action"),
    id = String(form.get("id") ?? "");
  let result = "mail-failed";
  try {
    if (action === "check")
      result = (await checkDelivery(id)) ? "checked" : "unavailable";
    if (action === "retry") result = await dispatch(id, true);
    if (action === "test" && active("test")) {
      const { data } = await db
        .from(ledger)
        .insert({ event: "test" })
        .select("id")
        .single();
      if (data) result = await dispatch(data.id, false);
    }
  } catch {
    result = "mail-failed";
  }
  redirect("/admin?result=history-" + result + "#epost");
}

const outcomes: Record<string, string> = {
  "history-mail-failed":
    "Kunne ikke bekrefte sending. Sjekk status før du prøver igjen.",
  "history-mail-accepted": "Resend har mottatt e-posten for sending.",
  "history-mail-off": "E-postvarsling er slått av.",
  "history-checked": "Status hentet fra Resend.",
  "history-unavailable":
    "Kunne ikke hente leveringsstatus. Sjekk e-posten i Resend.",
};
const labels = {
  review: "Til admin",
  approval: "Godkjenning",
  test: "Test til admin",
};
export default async function MailHistory({
  rows,
  result,
}: {
  rows: Listing[];
  result?: string;
}) {
  const db = createAdminClient();
  const { data, error } = await db
    .from(ledger)
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return <p role="alert">Kunne ikke hente e-posthistorikken.</p>;
  const items = data as MailRow[];
  const now = Date.now();
  const issues = items.filter((item) => canRetry(item, now));
  const ready = !!process.env.SUPPLIER_RESEND_API_KEY;
  return (
    <details id="epost" className="panel" open={result?.startsWith("history-")}>
      <summary className="cursor-pointer font-semibold">
        E-postvarsler{" "}
        {issues.length > 0 && (
          <span className="text-amber-900">
            {" "}
            · {issues.length} til oppfølging
          </span>
        )}
      </summary>
      <div className="mt-4 space-y-4 text-sm">
        {result?.startsWith("history-") && (
          <p role="status">{outcomes[result]}</p>
        )}
        <p>
          Ved innsending · {active("review") ? "Til admin" : "Av"}
          <br />
          Ved godkjenning ·{" "}
          {active("approval") ? "Til leverandørens bekreftede e-post" : "Av"}
        </p>
        {!ready && <p role="alert">Mangler tilkobling til Resend.</p>}
        <p>
          De siste 100 varslene. «Mottatt av Resend» betyr at e-posten venter på
          leveringsbekreftelse.
        </p>
        {!items.length && <p>Ingen varsler ennå.</p>}
        <ul className="divide-y divide-stone-200">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div>
                <strong>
                  {labels[item.event]}
                  {item.listing_id &&
                    " · " +
                      (rows.find((row) => row.id === item.listing_id)?.name ??
                        "Tidligere søknad")}
                </strong>
                <p>
                  {new Date(item.created_at).toLocaleString("nb-NO", {
                    timeZone: "Europe/Oslo",
                    dateStyle: "short",
                    timeStyle: "short",
                  })}{" "}
                  · {mailStates[item.state]} · {item.attempts} forsøk
                </p>
                {!item.current_event && !item.provider_id && (
                  <p>Profilstatus er endret. Varselet sendes ikke på nytt.</p>
                )}
              </div>
              <form action={manage}>
                <input type="hidden" name="id" value={item.id} />
                {canRetry(item, now) && active(item.event) && ready && (
                  <button name="action" value="retry" className="secondary">
                    {item.attempts ? "Prøv igjen" : "Send varsel"}
                  </button>
                )}
                {item.provider_id &&
                  ["accepted", "sent", "delayed"].includes(item.state) && (
                    <button name="action" value="check" className="minor">
                      Sjekk levering
                    </button>
                  )}
              </form>
            </li>
          ))}
        </ul>
        {ready && active("test") && !items.some((i) => i.event === "test") && (
          <form action={manage}>
            <button className="minor" name="action" value="test">
              Send én test av godkjenning til admin@mail.nordicoccasions.no
            </button>
          </form>
        )}
      </div>
    </details>
  );
}
