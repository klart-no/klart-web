import { Link } from "@/i18n/navigation";
import CategoryGrid from "@/components/home/CategoryGrid";
import { supplierTypes } from "@/lib/supplier";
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
  return { title: t("metaTitle") };
}
export default async function Supplier() {
  const t = await getTranslations("Signup");
  const tab = await getTranslations("Suppliers");
  return (
    <section className="mx-auto max-w-6xl py-3 text-center">
      <p className="text-xs font-semibold uppercase tracking-[.18em] text-gold-700">
        {t("forSuppliers")}
      </p>
      <h1 className="mt-4 text-4xl leading-tight sm:text-6xl">
        {t("heroA")} <em className="text-gold-700">{t("heroB")}</em>
      </h1>
      <p className="mx-auto mt-4 max-w-2xl text-lg text-stone-700">
        {t("heroText")}
      </p>
      <ul className="my-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-medium">
        {[t("perk1"), t("perk2"), t("perk3")].map((perk) => (
          <li key={perk}>
            <span className="text-gold-700" aria-hidden="true">
              ✓{" "}
            </span>
            {perk}
          </li>
        ))}
      </ul>
      <div className="mt-9 text-left">
        <h2 className="mb-4 text-3xl">{t("whatOffer")}</h2>
        <CategoryGrid
          cards={(
            Object.entries(supplierTypes) as [
              keyof typeof supplierTypes,
              (typeof supplierTypes)[keyof typeof supplierTypes],
            ][]
          ).map(([key, { path, slug }]) => ({
            label: tab(`tab.${key}`),
            href: path + "/registrer",
            image: slug,
            hint: t("registerHint"),
          }))}
        />
      </div>
      <p className="mt-5 text-stone-700">
        {t("afterText")}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-5">
        <Link
          href="/leverandor/min-bedrift"
          className="font-semibold underline underline-offset-4"
        >
          {t("loginLink")}
        </Link>
        <Link
          href="/leverandor/oppdrag"
          className="underline underline-offset-4"
        >
          {t("openJobs")}
        </Link>
      </div>
    </section>
  );
}
