import { redirect } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { type Kind, supplierTypes } from "@/lib/supplier";
import { editorPath } from "@/lib/supplierStart";
import { createClient } from "@/lib/supabase/server";
import StepAccount from "./StepAccount";
export default async function SupplierStart({ kind }: { kind: Kind }) {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
    return <p>Registreringen er midlertidig utilgjengelig.</p>;
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (user?.email_confirmed_at) redirect(editorPath(kind));
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Link className="text-sm underline underline-offset-4" href="/leverandor">
        ← Velg en annen tjeneste
      </Link>
      <h1 className="text-3xl">{supplierTypes[kind].label} · Bli leverandør</h1>
      <StepAccount kind={kind} />
    </div>
  );
}
