import SupplierList from "./SupplierList";
import { services, type Service } from "@/components/market/shared";
import Offers, { CostCategory, PackageFields, readPackage } from "./Offers";
import { useState } from "react";
import { type Wedding, type Cost } from "@/lib/wedding";
import {
  expired,
  amount,
  category,
  categories,
  quotes,
  effective,
  totalsFor,
  price,
  savings,
  stages,
  priced,
  updateQuote,
  type Quote,
} from "@/lib/budget";
import { formatNok as nok, formatDate } from "@/lib/format";
import Savings from "./Savings";
import { useSaved } from "@/components/venues/Saved";
import { getAllVenues } from "@/lib/venues";
import { getAllDjs } from "@/lib/djs";
import { getAllPhotographers } from "@/lib/photographers";
import { createClient } from "@/lib/supabase/client";

type Props = {
  w: Wedding;
  yes: number;
  pending: number;
  demo: boolean;
  busy: boolean;
  save: (w: Wedding) => Promise<boolean>;
  suppliers: boolean;
  market?: (kind: Service) => void;
  finding: boolean;
  findPage: () => void;
  go: () => void;
};
type Entry = {
  name: string;
  kind: string;
  email?: string;
  source?: string;
  notes?: string;
};
const blank: Cost = { name: "", fixed: 0, per: 0, kind: "other" };
function money(label: string, name: string, value?: number) {
  return (
    <label>
      {label}
      <input
        type="number"
        name={name}
        min={0}
        max={100000000}
        defaultValue={value}
        required={name !== "target"}
        placeholder={name === "target" ? "Valgfritt" : "0"}
      />
    </label>
  );
}
function kinds(value: string) {
  return (
    <label>
      Kategori
      <select name="kind" defaultValue={value}>
        {Object.entries(categories).map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
async function download(w: Wedding, n: number) {
  const { Workbook } = await import("exceljs");
  const file = new Workbook();
  const sheet = file.addWorksheet("Budsjett"),
    vendors = file.addWorksheet("Leverandører");
  sheet.addRow([
    "Post",
    "Kategori",
    "Ramme",
    "Fast inkl. tillegg",
    "Per gjest",
    "Gjester",
    "Sum",
    "Status",
    "Leverandør",
  ]);
  vendors.addRow([
    "Post",
    "Leverandør",
    "Status",
    "E-post",
    "Telefon",
    "Fast",
    "Per gjest",
    "Tillegg",
    "Sum ved " + n + " gjester",
    "Inkludert",
    "Ikke inkludert",
    "Medbrakt",
    "Kapasitet",
    "Eksterne tillegg",
  ]);
  for (const c of w.costs) {
    const v = effective(c);
    sheet.addRow([
      c.name,
      [categories[category(c)], c.subcategory].filter(Boolean).join(" · "),
      c.target ?? null,
      v.fixed,
      v.per,
      n,
      amount(c, n),
      v.booked ? "Bestilt" : "Anslag",
      v.supplier || "",
    ]);
    for (const q of quotes(c))
      vendors.addRow([
        c.name,
        q.name,
        stages[q.status],
        q.email,
        q.phone,
        q.fixed,
        q.per,
        q.extra,
        price(q, n),
        q.notes,
        q.excluded,
        q.outside,
        q.capacity,
        q.supplements
          ?.map((s) => s.name + " " + s.fixed + " + " + s.per + " per gjest")
          .join(", "),
      ]);
  }
  const { total, possible } = totalsFor(w.costs, n);
  for (const [title, sum] of [
    ["Totalramme", w.budget],
    ["Beregnet", total],
    ["Gjenstår", w.budget - total],
    ["Mulig besparelse", possible],
  ])
    sheet.addRow([title, sum]);
  for (const s of [sheet, vendors]) {
    s.views = [{ state: "frozen", ySplit: 1 }];
    s.columns.forEach((col) => (col.width = 24));
    s.getRow(1).eachCell((c) => {
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF13213A" },
      };
    });
  }
  const url = URL.createObjectURL(new Blob([await file.xlsx.writeBuffer()]));
  const a = document.createElement("a");
  a.href = url;
  a.download = "Bryllupsbudsjett.xlsx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export default function Budget({
  w,
  yes,
  pending,
  demo,
  busy,
  save,
  suppliers,
  finding,
  findPage,
  market,
  go,
}: Props) {
  const forecast = Math.max(yes, w.estimate || yes + pending);
  const [count, change] = useState<number | null>(null);
  const n = count ?? forecast;
  const costs = w.costs;
  const { total, booked, possible } = totalsFor(costs, n);
  const [edit, open] = useState<{
    mode: "cost" | "quote";
    index: number;
    q?: Quote;
    seed?: Entry;
  } | null>(null);
  const [notice, tell] = useState("");
  const [matches, list] = useState<Entry[]>([]);

  const { ids } = useSaved();
  const current = costs[edit?.index ?? -1] || blank;
  const incomplete = costs.filter((c) =>
    quotes(c).some((q) => q.status === "booked" && !priced(q)),
  );
  const groups = Object.entries(categories)
    .map(([id, title]) => {
      const rows = costs.filter((c) => category(c) === id);
      return {
        id,
        title,
        rows,
        sum: totalsFor(rows, n).total,
        target: rows.reduce((s, c) => s + (c.target ?? 0), 0),
        complete: rows.every((c) => c.target !== undefined),
      };
    })
    .filter((g) => g.rows.length);
  const allocated = groups.reduce((s, g) => s + g.target, 0);
  function start(next: typeof edit) {
    if (
      edit &&
      next &&
      document.querySelector("#budget-editor[data-draft]") &&
      !confirm("Forkaste endringene i skjemaet?")
    )
      return;
    open(next);
    tell("");
    requestAnimationFrame(() =>
      document
        .getElementById("budget-editor")
        ?.scrollIntoView({ block: "center" }),
    );
  }
  function add(seed: Entry) {
    start({
      mode: "quote",
      seed,
      index: costs.findIndex((c) => category(c) === seed.kind),
    });
  }
  async function store(next: Cost[]) {
    if (
      await save({
        ...w,
        costs: next,
        skipped_suppliers: w.skipped_suppliers?.filter(
          (k) => !next.some((c) => category(c) === k && quotes(c).length),
        ),
      })
    ) {
      open(null);
      tell(
        suppliers
          ? "Endringen er lagret. Avtalte priser oppdateres i budsjettet."
          : "Lagret i bryllupsplanen.",
      );
    } else tell("Endringen ble ikke lagret. Kontroller planen.");
  }
  async function find(kind: string) {
    list([]);
    tell("Henter leverandører …");
    if (demo) {
      const items =
        kind === "venue"
          ? getAllVenues()
          : kind === "dj"
            ? getAllDjs()
            : getAllPhotographers();
      list(
        items
          .filter((x) => !x.bookedDates.includes(w.event_date))
          .slice(0, 12)
          .map((x) => ({
            name: x.name,
            source: "Eksempelprofil",
            kind,
            notes: "Eksempelpris " + nok(x.priceMin) + " – " + nok(x.priceMax),
          })),
      );
      tell("Demo · fiktive profiler og priser");
      return;
    }
    try {
      const { data, error } = await createClient().rpc("search_listings", {
        p_kind: kind,
        p_region: w.region || null,
        p_date: w.event_date || null,
        p_guests: kind === "venue" ? n || null : null,
      });
      if (error) throw error;
      const found: Entry[] = data
        .filter((x: { owner_user_id?: string }) => x.owner_user_id)
        .map((x: { name: string; contact_email?: string }) => ({
          kind,
          name: x.name,
          email: x.contact_email || "",
          source: "NordicOccasions",
        }));
      list(found);
      tell(
        found.length
          ? "Bekreft pris og ledighet med leverandøren."
          : "Ingen registrerte treff. Legg til en leverandør selv.",
      );
    } catch {
      tell("Kunne ikke hente leverandører. Prøv igjen senere.");
    }
  }
  return (
    <>
      {!suppliers && (
        <>
          <section className="rounded-3xl bg-navy-900 p-6 text-white sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-2xl">
                {count === null ? "Budsjett" : "Simulering"} · {n} gjester
              </h2>
              {count !== null && (
                <button className="underline" onClick={() => change(null)}>
                  Tilbake til {forecast} gjester
                </button>
              )}
              <button
                className="rounded-full bg-gold-200 px-5 py-3 font-medium text-navy-950"
                onClick={() => start({ mode: "cost", index: -1 })}
              >
                + Ny kostnad
              </button>
            </div>
            {incomplete.length > 0 && (
              <p className="mt-4 rounded-xl bg-gold-100 p-3 text-sm text-navy-900">
                Pris mangler for {incomplete.map((c) => c.name).join(", ")}.
                Summen bruker eventuelle anslag.{" "}
                <button className="underline" onClick={go}>
                  Fyll inn avtalepris
                </button>
              </p>
            )}
            <div
              hidden={!w.budget}
              className="my-5 h-2 overflow-hidden rounded-full bg-white/20"
            >
              <div
                className={
                  "h-full " +
                  (total > w.budget ? "bg-orange-300" : "bg-gold-300")
                }
                style={{
                  width: Math.min(100, (total * 100) / (w.budget || 1)) + "%",
                }}
              />
            </div>
            <div className="grid gap-4 text-sm grid-cols-2 xl:grid-cols-4 mt-4">
              {[
                ["Totalbudsjett", w.budget ? nok(w.budget) : "Ikke satt"],
                ["Beregnet kostnad", nok(total)],
                [
                  w.budget && total > w.budget
                    ? "Over budsjett"
                    : "Disponibelt",
                  w.budget ? nok(Math.abs(w.budget - total)) : "—",
                ],
                ["Per gjest", n ? nok(Math.round(total / n)) : "—"],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-stone-300">{label}</p>
                  <strong className="text-lg wrap-anywhere">{value}</strong>
                </div>
              ))}
            </div>
          </section>
          <details className="panel space-y-3">
            <summary className="cursor-pointer font-medium">
              Endre totalbudsjett og forventet gjesteantall
            </summary>{" "}
            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const version = form.dataset.draft;
                const f = new FormData(form);
                if (
                  await save({
                    ...w,
                    budget: Number(f.get("budget")),
                    estimate: Number(f.get("estimate")) || null,
                  })
                ) {
                  if (form.dataset.draft === version) delete form.dataset.draft;
                  change(null);
                  tell("Budsjettet er oppdatert.");
                }
              }}
            >
              <label className="min-w-28 flex-1">
                Totalramme (kr)
                <input
                  name="budget"
                  type="number"
                  required
                  min={0}
                  max={2147483647}
                  defaultValue={w.budget}
                />
              </label>
              <label className="min-w-28 flex-1">
                Forventet antall
                <input
                  name="estimate"
                  type="number"
                  min={1}
                  max={5000}
                  placeholder={String(yes + pending)}
                  defaultValue={w.estimate ?? ""}
                />
              </label>
              <button className="secondary" disabled={busy}>
                Oppdater
              </button>
            </form>
            <p className="text-xs text-stone-600">
              Uten eget anslag bruker vi bekreftede og ubesvarte plasser.
              Prognosen inkluderer alltid alle bekreftede.
            </p>
          </details>
        </>
      )}
      {notice && (
        <p role="status" className="rounded-xl bg-gold-100 p-4">
          {notice}
        </p>
      )}
      {edit && (
        <form
          id="budget-editor"
          key={JSON.stringify(
            edit.mode === "quote" ? [edit.seed, edit.q] : edit,
          )}
          className="panel grid gap-4 sm:grid-cols-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              val = (k: string) => String(f.get(k) || "").trim();
            const name = val("name");
            if (!name) return tell("Fyll inn navn.");
            const i = edit.mode === "cost" ? edit.index : Number(val("post"));
            let c = costs[i] || blank;
            if (edit.mode === "cost") {
              c = {
                ...c,
                name,
                kind: val("kind"),
                subcategory: val("subcategory"),
                fixed: Number(val("fixed")),
                per: Number(val("per")),
                target: val("target") ? Number(val("target")) : undefined,
              };
            } else {
              const q: Quote = {
                id: edit.q?.id || crypto.randomUUID(),
                arrival: val("arrival"),
                departure: val("departure"),
                name,
                status: val("status") as Quote["status"],
                email: val("email"),
                phone: val("phone"),
                notes: val("notes"),
                ...readPackage(f),
                fixed: Number(val("fixed")),
                per: Number(val("per")),
                extra: Number(val("extra")),
                validUntil: edit.q?.validUntil,
                source: edit.q?.source || edit.seed?.source,
              };
              if (q.status === "booked" && !priced(q)) {
                q.confirmedFree = f.has("confirmedFree");
              }
              if (i < 0)
                c = {
                  ...blank,
                  name: val("postName") || categories[val("kind")],
                  kind: val("kind"),
                };
              if (
                quotes(c).some(
                  (x) =>
                    x.id !== q.id &&
                    x.name.toLowerCase() === name.toLowerCase(),
                )
              )
                return tell("Leverandøren finnes allerede på posten.");
              if (
                q.status === "booked" &&
                quotes(c).some((x) => x.status === "booked" && x.id !== q.id) &&
                !confirm(
                  "Erstatte bestilt leverandør i budsjettet? Forrige avtale beholdes som tilbud. Ingen avtale avbestilles.",
                )
              )
                return;
              c = updateQuote(c, q);
            }
            await store(
              i < 0
                ? [...costs, c]
                : costs.map((old, j) => (j === i ? c : old)),
            );
          }}
        >
          <h2 className="text-2xl sm:col-span-2">
            {edit.mode === "cost" ? "Budsjettpost" : "Leverandør og tilbud"}
          </h2>
          <label>
            {edit.mode === "cost" ? "Navn på post" : "Leverandørnavn"}
            <input
              name="name"
              required
              maxLength={100}
              defaultValue={
                edit.mode === "cost"
                  ? current.name
                  : edit.q?.name || edit.seed?.name
              }
            />
          </label>
          {edit.mode === "cost" ? (
            <>
              <CostCategory
                kind={category(current)}
                sub={current.subcategory}
              />
              {money("Ramme for posten (kr)", "target", current.target)}
              <p className="self-end text-sm">
                Anslaget brukes frem til en leverandør er registrert som
                bestilt.
              </p>
              {money("Fast anslag (kr)", "fixed", current.fixed)}
              {money("Anslag per gjest (kr)", "per", current.per)}
            </>
          ) : (
            <>
              <label>
                Status
                <select name="status" defaultValue={edit.q?.status || "saved"}>
                  {Object.entries(stages).map(([id, title]) => (
                    <option key={id} value={id}>
                      {title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="sm:col-span-2">
                Knytt til budsjettpost
                <select
                  name="post"
                  value={edit.index}
                  onChange={(e) =>
                    open({ ...edit, index: Number(e.target.value) })
                  }
                >
                  {!edit.q && <option value="-1">Opprett ny post</option>}
                  {costs.map(
                    (c, i) =>
                      (!edit.q || i === edit.index) && (
                        <option key={i} value={i}>
                          {c.name}
                        </option>
                      ),
                  )}
                </select>
              </label>
              {edit.index < 0 && (
                <>
                  {kinds(edit.seed?.kind || "other")}
                  <label>
                    Navn på ny post
                    <input
                      name="postName"
                      maxLength={100}
                      placeholder="Bruk kategorinavnet"
                    />
                  </label>
                </>
              )}
              <label>
                E-post
                <input
                  type="email"
                  name="email"
                  maxLength={254}
                  defaultValue={edit.q?.email || edit.seed?.email}
                />
              </label>
              <label>
                Telefon
                <input
                  name="phone"
                  type="tel"
                  maxLength={30}
                  defaultValue={edit.q?.phone}
                />
              </label>
              <label>
                Oppmøte (valgfritt)
                <input
                  type="time"
                  name="arrival"
                  defaultValue={edit.q?.arrival}
                />
              </label>
              <label>
                Slutt (valgfritt)
                <input
                  type="time"
                  name="departure"
                  defaultValue={edit.q?.departure}
                />
              </label>
              {money("Fast pris (kr)", "fixed", edit.q?.fixed || 0)}
              {money("Pris per gjest (kr)", "per", edit.q?.per || 0)}
              {money(
                "Reise, tillegg og byttegebyr (kr)",
                "extra",
                edit.q?.extra || 0,
              )}
              <label>
                Hva inngår?
                <textarea
                  name="notes"
                  maxLength={800}
                  defaultValue={edit.q?.notes || edit.seed?.notes}
                  placeholder="Timer, utstyr og vilkår"
                />
              </label>
              <label className="choice sm:col-span-2">
                <input
                  name="confirmedFree"
                  type="checkbox"
                  defaultChecked={edit.q?.confirmedFree}
                />
                Avtalen er gratis. Ellers betyr 0 kr at pris mangler og anslaget
                beholdes.
              </label>
              <PackageFields q={edit.q} />
              <p className="text-sm sm:col-span-2">
                Kun «Bestilt» erstatter anslaget. Dette registrerer avtalen hos
                dere. Ingen melding sendes.
              </p>
            </>
          )}
          <div className="flex flex-wrap gap-4 sm:col-span-2">
            <button className="primary" disabled={busy}>
              Lagre {edit.mode === "cost" ? "post" : "leverandør"}
            </button>
            <button className="minor" type="button" onClick={() => start(null)}>
              Avbryt
            </button>
            {(edit.q || (edit.mode === "cost" && edit.index >= 0)) && (
              <button
                className="minor"
                disabled={busy}
                type="button"
                onClick={() => {
                  if (
                    confirm(
                      edit.q
                        ? "Fjerne leverandøren fra planen? Eventuell avtale påvirkes ikke."
                        : "Slette posten og alle tilknyttede tilbud?",
                    )
                  )
                    void store(
                      edit.q
                        ? costs.map((c, i) =>
                            i === edit.index
                              ? {
                                  ...c,
                                  booked: false,
                                  supplier: "",
                                  quotes: quotes(c).filter(
                                    (q) => q.id !== edit.q!.id,
                                  ),
                                }
                              : c,
                          )
                        : costs.filter((_, i) => i !== edit.index),
                    );
                }}
              >
                Fjern
              </button>
            )}
          </div>
        </form>
      )}
      {!suppliers ? (
        <button className="minor" onClick={go}>
          Mine leverandører →
        </button>
      ) : !finding ? (
        <SupplierList
          {...{ w, n, busy, save, market, findPage, go }}
          edit={(index, q) => start({ mode: "quote", index, q })}
          add={(kind) => add({ name: "", kind })}
        />
      ) : (
        <section className="panel space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl">Finn leverandør</h2>
            <button
              className="secondary"
              onClick={() => start({ mode: "quote", index: -1 })}
            >
              + Legg til egen leverandør
            </button>
          </div>
          <p className="text-sm">
            {w.region || "Alle regioner"} · {formatDate(w.event_date)} ·{" "}
            {forecast} gjester
          </p>
          <div className="grid gap-4 md:grid-cols-3">
            {(Object.keys(services) as Service[]).map((k) => (
              <section
                key={k}
                className="space-y-3 rounded-2xl bg-stone-50 p-4"
              >
                <h3 className="text-2xl">{services[k]}</h3>
                <button className="minor block" onClick={() => find(k)}>
                  Se treff i planen
                </button>
                <a
                  className="minor block"
                  target="_blank"
                  rel="noreferrer"
                  href={
                    {
                      dj: "/dj",
                      photographer: "/fotograf",
                      venue: "/selskapslokaler",
                    }[k] +
                    "?" +
                    new URLSearchParams({
                      region: w.region || "",
                      date: w.event_date,
                    })
                  }
                >
                  Utforsk profiler ↗
                </a>
                {market && (
                  <button className="minor block" onClick={() => market(k)}>
                    Be om tilbud →
                  </button>
                )}
                <button
                  className="minor block"
                  onClick={() => add({ name: "", kind: k })}
                >
                  Legg til selv
                </button>
              </section>
            ))}
          </div>
          {getAllVenues()
            .filter((v) => ids?.includes(v.slug))
            .map((v) => (
              <button
                key={v.slug}
                className="minor block"
                onClick={() =>
                  add({
                    name: v.name,
                    kind: "venue",
                    source: "Lagret eksempelprofil",
                  })
                }
              >
                + {v.name} · lagret eksempelprofil
              </button>
            ))}
          {matches.map((m, i) => (
            <button className="minor block" key={i} onClick={() => add(m)}>
              + {m.name} · {m.notes || m.source}
            </button>
          ))}
        </section>
      )}
      {!suppliers && (
        <>
          <div className="rounded-2xl bg-white p-3 sm:p-5 space-y-2">
            <p className="text-sm text-stone-600">
              Åpne en kategori for å endre poster og tilbud. Avvik viser
              beregnet kostnad minus budsjett. En strek betyr at en ramme
              mangler.
            </p>
            <div className="grid grid-cols-[1.3fr_1fr_1fr_1fr] gap-1 py-2 text-xs sm:text-sm text-right font-semibold">
              <span className="text-left">Kategori</span>
              <span>Budsjett</span>
              <span>Beregnet</span>
              <span>Avvik</span>
            </div>
            {!costs.length && <p>Begynn med en kostnad eller leverandør.</p>}
            {groups.map((g) => (
              <details className="border-t border-stone-200" key={g.id}>
                <summary className="cursor-pointer grid grid-cols-[1.3fr_1fr_1fr_1fr] gap-1 py-4 text-xs sm:text-base text-right wrap-anywhere hover:bg-gold-50">
                  <strong className="text-left">
                    ▸ {g.title} ({g.rows.length})
                  </strong>
                  <span>{g.complete ? nok(g.target) : "—"}</span>
                  <strong>{nok(g.sum)}</strong>
                  <span
                    className={
                      g.complete && g.sum > g.target ? "text-red-800" : ""
                    }
                  >
                    {g.complete
                      ? (g.sum > g.target ? "+" : "") + nok(g.sum - g.target)
                      : "—"}
                  </span>
                </summary>
                {costs.map((c, i) => {
                  if (category(c) !== g.id) return null;
                  const active = effective(c),
                    base = amount(c, n);
                  return (
                    <section className="panel space-y-4" key={i + ":" + c.name}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="eyebrow text-gold-700">
                            {categories[category(c)]}{" "}
                            {c.subcategory && "· " + c.subcategory} ·{" "}
                            {active.booked
                              ? "Bestilt"
                              : quotes(c).some((q) => q.status === "quoted")
                                ? "Anslag · tilbud mottatt"
                                : "Anslag"}
                          </p>
                          <h3 className="mt-1 text-2xl">{c.name}</h3>
                          <p className="text-sm text-stone-600">
                            {nok(active.fixed)} fast + {nok(active.per)} per
                            gjest
                          </p>
                        </div>
                        <div>
                          <b className="text-xl">{nok(base)}</b>
                          {c.target !== undefined && (
                            <p className="text-sm">Ramme · {nok(c.target)}</p>
                          )}
                        </div>
                      </div>
                      {savings(c, n) > 0 && (
                        <p className="text-sm font-medium text-emerald-800">
                          Mulig å spare {nok(savings(c, n))} på denne posten
                        </p>
                      )}
                      <div className="flex flex-wrap gap-4">
                        <button
                          className="minor"
                          onClick={() => start({ mode: "cost", index: i })}
                        >
                          Rediger post
                        </button>
                        {market && Object.hasOwn(services, category(c)) && (
                          <button
                            className="minor"
                            onClick={() => market(category(c) as Service)}
                          >
                            Be om alternative tilbud →
                          </button>
                        )}
                        <button
                          className="minor"
                          onClick={() => start({ mode: "quote", index: i })}
                        >
                          + Legg til tilbud
                        </button>
                      </div>
                      {!!quotes(c).length && (
                        <details>
                          <summary className="cursor-pointer font-medium">
                            Avtaler og tilbud ({quotes(c).length}) ·{" "}
                            {active.supplier || "Se detaljer"}
                          </summary>
                          {quotes(c)
                            .slice()
                            .sort((a, b) => price(a, n) - price(b, n))
                            .map((q) => (
                              <div
                                key={q.id}
                                className="grid gap-3 border-t border-stone-200 pt-4 sm:grid-cols-[1fr_auto]"
                              >
                                <div>
                                  <span className="rounded-full bg-gold-100 px-3 py-1 text-xs">
                                    {q.status === "booked" && !priced(q)
                                      ? "Pris mangler · bruker anslag"
                                      : stages[q.status]}
                                  </span>
                                  <h4 className="mt-2 font-semibold">
                                    {q.name}
                                  </h4>
                                  <p className="text-sm">
                                    {q.email} {q.phone}
                                  </p>
                                  <p className="text-sm text-stone-600">
                                    {q.notes}
                                  </p>
                                  {q.validUntil &&
                                    !q.verified &&
                                    !expired(q) &&
                                    q.status === "quoted" && (
                                      <p className="text-sm text-gold-700">
                                        Velg «Rediger leverandør» og bekreft
                                        vilkår og tillegg under «Sammenlign
                                        tilbud» før dere vurderer besparelsen.
                                      </p>
                                    )}
                                  <div className="mt-2 flex flex-wrap gap-4">
                                    <button
                                      className="minor"
                                      onClick={() =>
                                        start({ mode: "quote", index: i, q })
                                      }
                                    >
                                      Rediger leverandør
                                    </button>
                                    {!demo &&
                                      w.event_date &&
                                      q.email &&
                                      /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(
                                        q.email,
                                      ) && (
                                        <a
                                          className="minor"
                                          href={
                                            "mailto:" +
                                            encodeURIComponent(q.email) +
                                            "?subject=" +
                                            encodeURIComponent(
                                              "Tilbud til bryllup " +
                                                w.event_date,
                                            ) +
                                            "&body=" +
                                            encodeURIComponent(
                                              "Hei! Kan dere sende oss et spesifisert tilbud på " +
                                                c.name +
                                                " for " +
                                                forecast +
                                                " gjester den " +
                                                formatDate(w.event_date) +
                                                "? Ta gjerne med reise, tillegg og avbestillingsvilkår.",
                                            )
                                          }
                                        >
                                          Be om tilbud i e-postappen →
                                        </a>
                                      )}
                                  </div>
                                </div>
                                <div className="text-sm sm:text-right">
                                  <b>
                                    {priced(q)
                                      ? nok(price(q, n))
                                      : "Pris mangler"}
                                  </b>
                                  <p>Inkl. {nok(q.extra)} i tillegg</p>
                                  {expired(q) && q.status === "quoted" && (
                                    <p>Tilbudet er utløpt</p>
                                  )}
                                  {q.status === "quoted" &&
                                    !expired(q) &&
                                    (!q.validUntil || q.verified) &&
                                    (![
                                      "food",
                                      "venue",
                                      "drinks",
                                      "catering",
                                    ].includes(category(c)) ||
                                      q.verified) &&
                                    (!q.capacity || n <= q.capacity) &&
                                    price(q, n) > 0 && (
                                      <>
                                        <p>
                                          {nok(Math.abs(base - price(q, n)))}{" "}
                                          {price(q, n) > base
                                            ? "dyrere"
                                            : "lavere"}{" "}
                                          enn{" "}
                                          {active.booked
                                            ? "avtalen"
                                            : "anslaget"}
                                        </p>
                                        <button
                                          className="minor mt-2"
                                          disabled={busy}
                                          onClick={() => {
                                            if (
                                              confirm(
                                                "Registrere " +
                                                  q.name +
                                                  " som bestilt og bruke prisen i budsjettet? Dette erstatter eventuelt tidligere valg. Ingen leverandør kontaktes.",
                                              )
                                            )
                                              void store(
                                                costs.map((v, j) =>
                                                  j === i
                                                    ? updateQuote(v, {
                                                        ...q,
                                                        status: "booked",
                                                      })
                                                    : v,
                                                ),
                                              );
                                          }}
                                        >
                                          Marker som bestilt
                                        </button>
                                      </>
                                    )}
                                </div>
                              </div>
                            ))}
                        </details>
                      )}
                      {w.event_date &&
                        ["venue", "dj", "photographer"].includes(category(c)) &&
                        base > 0 && (
                          <details>
                            <summary className="cursor-pointer font-medium text-gold-800">
                              Sammenlign markedspriser og forhandle
                            </summary>
                            <Savings
                              key={active.supplier + ":" + base}
                              cost={{ ...active, kind: category(c) }}
                              w={w}
                              guests={n}
                              demo={demo}
                            />
                          </details>
                        )}
                    </section>
                  );
                })}
              </details>
            ))}
            <div className="grid grid-cols-[1.3fr_1fr_1fr_1fr] gap-1 text-xs sm:text-base text-right wrap-anywhere border-t pt-3 font-semibold">
              <span className="text-left">Totalt</span>
              <span>{w.budget ? nok(w.budget) : "—"}</span>
              <span>{nok(total)}</span>
              <span>
                {w.budget
                  ? (total > w.budget ? "+" : "") + nok(total - w.budget)
                  : "—"}
              </span>
            </div>
            <p className="text-xs">
              Totalt sammenlignes med totalbudsjettet. Fordelt på poster ·{" "}
              {nok(allocated)}.
            </p>
            {w.budget > 0 && allocated > w.budget && (
              <p role="alert">Summen av rammene overstiger totalbudsjettet.</p>
            )}
          </div>
          <details className="panel space-y-4">
            <summary className="cursor-pointer font-medium">
              Slik kan dere spare {possible > 0 && "· " + nok(possible)}
            </summary>
            {possible > 0 && (
              <section className="rounded-2xl bg-gold-100 p-6">
                <h2 className="text-2xl">Mulig besparelse · {nok(possible)}</h2>
                <p className="mt-2 text-sm">
                  Vi sammenligner med det rimeligste mottatte tilbudet over 0 kr
                  per post, inkludert registrerte tillegg ved {n} gjester. Sjekk
                  at pakkene er sammenlignbare. Besparelsen trekkes ikke fra
                  budsjettet.
                </p>
              </section>
            )}

            {!possible && (
              <p>
                Ingen rimeligere, sammenlignbare tilbud registrert. Åpne en
                kategori for å legge til tilbud.
              </p>
            )}
            {costs.map(
              (c, i) =>
                savings(c, n) > 0 && (
                  <p key={i}>
                    {categories[category(c)]} · {c.name} · {nok(savings(c, n))}{" "}
                    mulig besparelse
                  </p>
                ),
            )}
          </details>
          <details
            className="panel space-y-4"
            onToggle={(e) => {
              if (!e.currentTarget.open) change(null);
            }}
          >
            <summary className="cursor-pointer font-medium">
              Hva hvis? · Prøv et annet gjesteantall
            </summary>
            <p>
              Ved {n} gjester blir det {nok(total)} totalt{" "}
              {n > 0 && "· " + nok(Math.round(total / n)) + " per gjest"}. Lukk
              for å nullstille.
            </p>
            <label>
              Prøv med {n} gjester
              <input
                type="range"
                className="accent-navy-900"
                min={0}
                max={Math.max(300, forecast + 50, yes + pending, n)}
                value={n}
                onChange={(e) => change(Number(e.target.value))}
              />
            </label>
            <label>
              Antall i sammenligning
              <input
                type="number"
                min={0}
                max={5000}
                value={n}
                onChange={(e) =>
                  change(
                    Math.max(
                      0,
                      Math.min(5000, Math.floor(Number(e.target.value))),
                    ),
                  )
                }
              />
            </label>
            <div className="flex flex-wrap gap-3">
              {[
                [yes, "Bekreftet"],
                [forecast, "Forventet"],
                [yes + pending, "Alle som kan komme"],
              ].map(([v, t]) => (
                <button
                  key={t}
                  className="minor"
                  onClick={() => change(v === forecast ? null : Number(v))}
                >
                  {t} · {v}
                </button>
              ))}
            </div>
            <p className="rounded-xl bg-gold-50 p-4 text-sm">
              {n === forecast
                ? "Endre antallet for å se hva som skjer med kostnadene."
                : nok(Math.abs(total - totalsFor(costs, forecast).total)) +
                  (total < totalsFor(costs, forecast).total
                    ? " mindre"
                    : " mer") +
                  " enn ved " +
                  forecast +
                  " gjester."}{" "}
              Simuleringen endrer ikke gjestelisten eller avtaler.
            </p>

            <button className="secondary" onClick={() => change(null)}>
              Nullstill
            </button>
          </details>
          <details className="panel space-y-4">
            <summary className="cursor-pointer font-medium">
              Detaljert analyse · tilbud og Excel
            </summary>
            <p>
              Bestilt · {nok(booked)}. Anslag · {nok(total - booked)}. {n}{" "}
              gjester.
            </p>
            <h2 className="text-2xl">Fordeling</h2>
            {groups.map((g) => (
              <div key={g.id} className="space-y-1">
                <div className="flex flex-wrap justify-between gap-2 text-sm">
                  <span>
                    {g.title}{" "}
                    {n > 0 && "· " + nok(Math.round(g.sum / n)) + " per gjest"}
                  </span>
                  <b>{nok(g.sum)}</b>
                </div>
                <div className="h-2 rounded-full bg-stone-100">
                  <div
                    className="h-full rounded-full bg-navy-700"
                    style={{ width: (total ? (100 * g.sum) / total : 0) + "%" }}
                  />
                </div>
                {g.complete && (
                  <p
                    className={
                      "text-xs " +
                      (g.sum > g.target ? "text-red-800" : "text-stone-600")
                    }
                  >
                    Ramme {nok(g.target)} · {nok(Math.abs(g.sum - g.target))}{" "}
                    {g.sum > g.target ? "over" : "igjen"}
                  </p>
                )}
              </div>
            ))}
            <p className="text-sm">
              Fordelt på poster · {nok(allocated)} av {nok(w.budget)}
            </p>
            {w.budget > 0 && allocated > w.budget && (
              <p role="alert">Summen av rammene overstiger totalbudsjettet.</p>
            )}
            {costs.some((c) => quotes(c).length > 1) && (
              <details>
                <summary className="cursor-pointer font-medium">
                  Sammenlign tilbud
                </summary>
                <Offers costs={costs} n={n} />
              </details>
            )}
            <button
              className="minor"
              onClick={() =>
                download(w, n).catch(() => tell("Kunne ikke eksportere filen."))
              }
            >
              Eksporter til Excel
            </button>
          </details>
        </>
      )}
    </>
  );
}
