import { Directory } from "@/components/hub/Directory";
import { getTranslations } from "next-intl/server";
import { isLocale } from "@/i18n/languages";
export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getTranslations({ locale, namespace: "Suppliers" });
  return { title: t("metaPhotographer") };
}
export default function Page(
  props: Omit<Parameters<typeof Directory>[0], "kind">,
) {
  return <Directory {...props} kind="photographer" />;
}
