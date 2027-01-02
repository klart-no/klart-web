// Ekstra filtre for fotografer: tjeneste (foto/video) og stil.
// Legges inn i det felles VendorFilterForm.
import { STYLES } from "@/lib/photographers";
import { getTranslations } from "next-intl/server";
import type { PhotographerSearch } from "@/types/photographer";

const field =
  "w-full rounded-lg border border-stone-300 bg-white px-3 py-3 focus:border-gold-500 focus:outline-none";
const label = "text-sm font-medium text-stone-600";

export default async function PhotographerFilters({
  search,
}: {
  search: PhotographerSearch;
}) {
  const t = await getTranslations("Suppliers");
  return (
    <>
      <label className={label}>
        {t("service")}
        <select
          name="service"
          defaultValue={search.service ?? ""}
          className={field}
        >
          <option value="">{t("photoOrVideo")}</option>
          <option value="foto">{t("label.photo")}</option>
          <option value="video">{t("label.video")}</option>
        </select>
      </label>
      <label className={label}>
        {t("style")}
        <select
          name="style"
          defaultValue={search.style ?? ""}
          className={field}
        >
          <option value="">{t("allStyles")}</option>
          {STYLES.map((s) => (
            <option key={s} value={s}>
              {t(`styles.${s}`)}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
