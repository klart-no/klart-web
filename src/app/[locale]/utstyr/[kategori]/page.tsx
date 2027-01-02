import { notFound } from "next/navigation";
import RentalBrowser from "@/components/rental/RentalBrowser";
import { Link } from "@/i18n/navigation";
import {
  getAllRentalItems,
  isRentalCategory,
  RENTAL_CATEGORIES,
} from "@/lib/rentals";
import { getTranslations } from "next-intl/server";
import { isLocale } from "@/i18n/languages";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getTranslations({ locale, namespace: "Rental" });
  return { title: t("metaTitle") };
}

export function generateStaticParams() {
  return RENTAL_CATEGORIES.map((c) => ({ kategori: c.id }));
}

// /utstyr/fotoboks, /utstyr/fotovegg, /utstyr/bryllupsbil og /utstyr/annet åpner samme side
// med riktig kategori valgt i nedtrekkslisten.
export default async function RentalPage({
  params,
}: {
  params: Promise<{ kategori: string }>;
}) {
  const { kategori } = await params;
  if (!isRentalCategory(kategori)) notFound();
  const t = await getTranslations("Rental");

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{t("title")}</h1>
          <p className="mt-1 text-stone-600">{t("intro")}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link className="primary" href="/utstyr/utleiere">
            {t("approved")}
          </Link>
          <Link className="secondary" href="/utstyr/utleiere/registrer">
            {t("offer")}
          </Link>
        </div>
      </div>
      <RentalBrowser items={getAllRentalItems()} initialCategory={kategori} />
      <p className="text-sm text-stone-500">
        {t("examplesNote")}
      </p>
    </div>
  );
}
