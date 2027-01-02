// Filter for leverandørlister: sted, estimert pris og ledig dato.
// Vanlig skjema – filteret havner i nettadressen, så et søk kan deles som lenke.
import { regions } from "@/data/regions";
import { todayIso } from "@/lib/dates";
import { PRICE_OPTIONS } from "@/lib/vendors";
import type { VendorSearch } from "@/types/vendor";
import { getTranslations } from "next-intl/server";

const field =
  "w-full rounded-lg border border-stone-300 bg-white px-3 py-3 focus:border-gold-500 focus:outline-none";
const label = "text-sm font-medium text-stone-600";

export default async function VendorFilterForm({
  action,
  demoKind,
  search,
  term,
  sort,
  hint,
  priceOptions = PRICE_OPTIONS,
  children,
}: {
  demoKind?: string;
  action: string; // f.eks. "/dj"
  search: VendorSearch;
  term: string;
  sort: string;
  hint: string;
  priceOptions?: { value: string; label: string }[];
  children?: React.ReactNode; // ekstra filtre, f.eks. stil for fotografer
}) {
  const t = await getTranslations("Suppliers");
  return (
    <form
      action={action}
      className="grid gap-3 rounded-2xl bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto]"
    >
      {demoKind && <input type="hidden" name="kind" value={demoKind} />}
      <input type="hidden" name="sort" value={sort} />
      <label className={label}>
        {t("search")}
        <input
          className={field}
          name="q"
          maxLength={100}
          placeholder={hint}
          defaultValue={term}
        />
      </label>
      <label className={label}>
        {t("region")}
        <select
          name="region"
          defaultValue={search.region ?? ""}
          className={field}
        >
          <option value="">{t("allNorway")}</option>
          {regions.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>

      <label className={label}>
        {t("maxPrice")}
        <select
          name="maxPrice"
          defaultValue={search.maxPrice ? String(search.maxPrice) : ""}
          className={field}
        >
          {priceOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>

      <label className={label}>
        {t("date")}
        <input
          type="date"
          name="date"
          min={todayIso()}
          defaultValue={search.date ?? ""}
          className={field}
        />
      </label>

      <button className="self-end rounded-lg bg-navy-900 px-8 py-3 font-semibold text-white hover:bg-navy-700">
        {t("submit")}
      </button>
      {children && (
        <div className="grid gap-3 sm:grid-cols-2 col-span-full lg:col-span-2">
          {children}
        </div>
      )}
    </form>
  );
}
