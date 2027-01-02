import { redirect } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { type Kind } from "@/lib/supplier";
import { editorPath } from "@/lib/supplierStart";
import { createClient } from "@/lib/supabase/server";
import StepAccount from "./StepAccount";
import { getTranslations } from "next-intl/server";
export default async function SupplierStart({ kind }: { kind: Kind }) {
  const t = await getTranslations("Signup");
  const tab = await getTranslations("Suppliers");
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
    return <p>{t("unavailable")}</p>;
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (user?.email_confirmed_at) redirect(editorPath(kind));
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Link className="text-sm underline underline-offset-4" href="/leverandor">
        {t("otherService")}
      </Link>
      <h1 className="text-3xl">{t("startTitle", { kind: tab(`tab.${kind}`) })}</h1>
      <StepAccount kind={kind} />
    </div>
  );
}
