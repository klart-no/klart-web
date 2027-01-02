import SupplierStart from "@/components/signup/SupplierStart";
import { getTranslations } from "next-intl/server";
import { isLocale } from "@/i18n/languages";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getTranslations({ locale, namespace: "Signup" });
  return { title: t("metaPhotographer") };
}

export default function Page() {
  return <SupplierStart kind="photographer" />;
}
