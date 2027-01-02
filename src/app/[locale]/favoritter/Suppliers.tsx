"use client";
import { useState, useEffect } from "react";
import { useSaved, supplierKey } from "@/components/venues/Saved";
import { savedSuppliers } from "@/components/hub/savedSuppliers";
import { type Comparison } from "@/components/hub/discovery";
import { useLocale, useTranslations } from "next-intl";
import { supplierTypes, type Kind } from "@/lib/supplier";

function Group({
  kind,
  rows,
  remove,
}: {
  kind: Kind;
  rows: Comparison[];
  remove: (id: string) => void;
}) {
  const t = useTranslations("Suppliers");
  const fields: [string, (row: Comparison) => string][] = [
    [t("cmp.price"), (r) => r.price],
    [t("cmp.service"), (r) => r.service],
    [t("cmp.region"), (r) => r.region],
    [t("cmp.delivery"), (r) => r.delivery],
    [t("cmp.travel"), (r) => r.travel],
    [
      kind === "dj"
        ? t("cmp.music")
        : kind === "rental"
          ? t("cmp.equipment")
          : t("cmp.style"),
      (r) => r.focus,
    ],
    [t("cmp.included"), (r) => r.includes],
    [t("cmp.packages"), (r) => r.packages.join("\n")],
  ];
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl">{t(`kind.${kind}`)}</h2>
        <a className="underline" href={supplierTypes[kind].path}>
          {t("cmp.findMore")}
        </a>
      </div>
      <div className="overflow-x-auto rounded-2xl bg-white p-4 shadow-sm">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            {t("cmp.compare", { kind: t(`kind.${kind}`) })}
          </caption>
          <thead>
            <tr>
              <th scope="col">{t("cmp.supplier")}</th>
              {rows.map((r) => (
                <th
                  key={r.id}
                  scope="col"
                  className="min-w-56 max-w-sm break-words p-3 align-top"
                >
                  <a
                    className="font-serif text-xl hover:underline"
                    href={r.href + "?from=saved"}
                  >
                    {r.name} →
                  </a>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {fields
              .filter(([, value]) => rows.some(value))
              .map(([label, value]) => (
                <tr key={label} className="border-t border-stone-200">
                  <th scope="row" className="pr-3 align-top py-3">
                    {label}
                  </th>
                  {rows.map((r) => (
                    <td
                      key={r.id}
                      className="max-w-sm break-words p-3 align-top whitespace-pre-line"
                    >
                      {value(r) || t("cmp.notGiven")}
                    </td>
                  ))}
                </tr>
              ))}
            <tr className="border-t border-stone-200">
              <td />
              {rows.map((r) => (
                <td key={r.id} className="p-3">
                  <button
                    className="underline"
                    aria-label={t("cmp.removeAria", { name: r.name })}
                    onClick={() => remove(r.id)}
                  >
                    {t("cmp.remove")}
                  </button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
export default function Suppliers({ hasVenues }: { hasVenues: boolean }) {
  const t = useTranslations("Suppliers");
  const locale = useLocale();
  const { ids, toggle, error } = useSaved(supplierKey);
  const [rows, set] = useState<Comparison[] | null>();
  const [revision, retry] = useState(0);
  useEffect(() => {
    if (!ids?.length) return;
    let current = true;
    set(undefined);
    async function load(ids: string[]) {
      const result: Comparison[] = [];
      for (let i = 0; i < ids.length; i += 50) {
        const items = await savedSuppliers(ids.slice(i, i + 50), locale);
        if (!current) return;
        if (!items) throw Error();
        result.push(...items);
      }
      set(result);
    }
    void load(ids).catch(() => {
      if (current) set(null);
    });
    return () => {
      current = false;
    };
  }, [ids, revision, locale]);
  if (error) return <p role="alert">{t("cmp.blocked")}</p>;
  if (!ids?.length)
    return ids && !hasVenues ? (
      <p className="rounded-2xl bg-white p-6">
        {t("cmp.nothing")}
      </p>
    ) : null;
  if (rows === undefined)
    return <p role="status">{t("cmp.loading")}</p>;
  if (!rows)
    return (
      <p role="alert">
        {t("cmp.loadFailed")}{" "}
        <button className="underline" onClick={() => retry((n) => n + 1)}>
          {t("cmp.retry")}
        </button>
      </p>
    );
  return (
    <>
      {(["dj", "photographer", "rental"] as Kind[]).map((kind) => {
        const group = rows
          .filter((r) => r.kind === kind && ids.includes(r.id))
          .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
        return group.length ? (
          <Group key={kind} kind={kind} rows={group} remove={toggle} />
        ) : null;
      })}
      {ids
        .filter((id) => !rows.some((r) => r.id === id))
        .map((id) => (
          <p key={id}>
            {t("cmp.gone")}{" "}
            <button className="underline" onClick={() => toggle(id)}>
              {t("cmp.remove")}
            </button>
          </p>
        ))}
    </>
  );
}
