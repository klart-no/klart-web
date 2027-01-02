"use client";
import { Link } from "@/i18n/navigation";
import { useState } from "react";
import { regions } from "@/data/regions";
import { todayIso } from "@/lib/dates";
import { supplierTypes } from "@/lib/supplier";
import CategoryGrid from "./CategoryGrid";
import { useTranslations } from "next-intl";

const venuesPath = "/selskapslokaler";
const field =
  "mt-1 block h-12 w-full min-w-0 rounded-lg border border-stone-300 bg-white px-3 text-base font-normal text-navy-950";
export default function SupplierSearch() {
  const t = useTranslations("HomeSearch");
  const categories = [
    {
      label: t("venues"),
      image: "lokaler",
      href: venuesPath,
      hint: t("seeVenues"),
    },
    {
      label: t("dj"),
      image: "dj",
      href: supplierTypes.dj.path,
      hint: t("findDj"),
    },
    {
      label: t("photographer"),
      image: "fotograf",
      href: supplierTypes.photographer.path,
      hint: t("findPhotographer"),
    },
    {
      label: t("rental"),
      image: "utleie",
      href: supplierTypes.rental.path,
      hint: t("findRental"),
    },
  ];
  const [action, setAction] = useState(venuesPath);
  const venue = action === venuesPath;
  return (
    <section id="leverandorer" className="scroll-mt-8">
      <h2 className="text-3xl sm:text-4xl">{t("title")}</h2>
      <form
        method="get"
        action={action}
        className={
          "my-6 grid items-end gap-3 rounded-2xl bg-white p-5 text-sm font-medium text-stone-700 shadow-sm sm:grid-cols-2 " +
          (venue
            ? "lg:grid-cols-[1fr_1fr_1fr_1fr_auto]"
            : "lg:grid-cols-[1fr_1fr_1fr_auto]")
        }
      >
        <label>
          {t("service")}
          <select
            className={field}
            value={action}
            onChange={(e) => setAction(e.target.value)}
          >
            {categories.map((c) => (
              <option key={c.href} value={c.href}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("region")}
          <select name="region" className={field}>
            <option value="">{t("allNorway")}</option>
            {regions.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label className="min-w-0">
          {t("date")}
          <input className={field} name="date" type="date" min={todayIso()} />
        </label>
        <label hidden={!venue}>
          {t("guests")}
          <input
            disabled={!venue}
            className={field}
            type="number"
            name="guests"
            min={1}
            placeholder={t("guestsExample")}
          />
        </label>
        <button className="h-12 rounded-xl bg-navy-900 px-8 text-base font-semibold text-white hover:bg-navy-700">
          {t("search")}
        </button>
      </form>
      <CategoryGrid cards={categories} />
      <Link
        href="/utstyr"
        className="mt-4 inline-block text-sm underline underline-offset-4"
      >
        {t("equipmentExamples")}
      </Link>
    </section>
  );
}
