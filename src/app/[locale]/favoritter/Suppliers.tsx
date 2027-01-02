"use client";
import { useState, useEffect } from "react";
import { useSaved, supplierKey } from "@/components/venues/Saved";
import { savedSuppliers } from "@/components/hub/savedSuppliers";
import { supplierNames, type Comparison } from "@/components/hub/discovery";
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
  const fields: [string, (row: Comparison) => string][] = [
    ["Pris", (r) => r.price],
    ["Tjeneste", (r) => r.service],
    ["Region", (r) => r.region],
    ["Leveringstid", (r) => r.delivery],
    ["Reiseområde", (r) => r.travel],
    [
      kind === "dj" ? "Musikk" : kind === "rental" ? "Utstyr" : "Stil",
      (r) => r.focus,
    ],
    ["Inkludert", (r) => r.includes],
    ["Pakker", (r) => r.packages.join("\n")],
  ];
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl">{supplierNames[kind]}</h2>
        <a className="underline" href={supplierTypes[kind].path}>
          Finn flere →
        </a>
      </div>
      <div className="overflow-x-auto rounded-2xl bg-white p-4 shadow-sm">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Sammenlign {supplierNames[kind]}
          </caption>
          <thead>
            <tr>
              <th scope="col">Leverandør</th>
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
                      {value(r) || "Ikke oppgitt"}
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
                    aria-label={"Fjern " + r.name + " fra lagrede"}
                    onClick={() => remove(r.id)}
                  >
                    Fjern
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
        const items = await savedSuppliers(ids.slice(i, i + 50));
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
  }, [ids, revision]);
  if (error) return <p role="alert">Nettleseren blokkerer lagring.</p>;
  if (!ids?.length)
    return ids && !hasVenues ? (
      <p className="rounded-2xl bg-white p-6">
        Du har ikke lagret noe ennå. Velg en kategori for å komme i gang.
      </p>
    ) : null;
  if (rows === undefined)
    return <p role="status">Henter lagrede leverandører …</p>;
  if (!rows)
    return (
      <p role="alert">
        Kunne ikke hente leverandørene.{" "}
        <button className="underline" onClick={() => retry((n) => n + 1)}>
          Prøv igjen
        </button>
      </p>
    );
  return (
    <>
      {(Object.keys(supplierNames) as Kind[]).map((kind) => {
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
            En lagret profil er ikke lenger tilgjengelig.{" "}
            <button className="underline" onClick={() => toggle(id)}>
              Fjern
            </button>
          </p>
        ))}
    </>
  );
}
