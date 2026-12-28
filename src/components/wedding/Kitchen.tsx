/** Combine consented dietary information with the latest seats for the private and shared catering views. */
"use client";
import { useState } from "react";
import { seats, kinds } from "@/lib/floor";
import {
  allergyLabels,
  allergySummary,
  serviceMap,
  meals,
  type Guest,
  type Wedding,
} from "@/lib/wedding";
import { formatDate } from "@/lib/format";
export type Menu = {
  date: string;
  total: number;
  until: string;
  map: ReturnType<typeof serviceMap>;
  food: ReturnType<typeof meals>;
};
export function Report({ menu }: { menu: Menu }) {
  const [query, search] = useState("");
  const { food, total, date } = menu;
  const [spot, highlight] = useState("");
  const [selected, select] = useState("");
  const summary = allergySummary(food);
  const filter = summary.some(([label]) => label === selected) ? selected : "";
  const visible = food.filter(
    (m) =>
      (!filter || allergyLabels(m.allergy).includes(filter)) &&
      [m.name, m.place, m.diet, m.allergy]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const active = visible.find((m) => m.spot === spot && spot);
  const allergies = food.filter((m) => allergyLabels(m.allergy).length);
  const missing = food.filter((m) => m.place === "Mangler plass");
  return (
    <div className="panel space-y-4">
      <p className="eyebrow">Servering · {formatDate(date)}</p>
      <h2 className="text-3xl">{total} middagsgjester</h2>
      <div className="grid grid-cols-3 gap-2 text-sm">
        {[
          [food.length, "Med matbehov"],
          [allergies.length, "Allergi eller intoleranse"],
          [food.filter((m) => m.diet).length, "Matønsker"],
        ].map(([n, title]) => (
          <div key={title} className="rounded-xl bg-stone-50 p-3">
            <b className="block font-serif text-2xl">{n}</b>
            <span className="wrap-anywhere">{title}</span>
          </div>
        ))}
      </div>
      <section aria-label="Allergioversikt" className="space-y-2">
        <h3 className="font-serif text-xl">Allergier og intoleranser</h3>
        {summary.length ? (
          <>
            <p className="text-sm">
              Antall personer per oppføring. Én person kan ha flere behov. Velg
              en oppføring for å se gjestene.
            </p>
            <div className="flex flex-wrap gap-2">
              {summary.map(([label, n]) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={label === filter}
                  onClick={() => {
                    select(label === filter ? "" : label);
                    search("");
                    highlight("");
                  }}
                  className="inline-flex max-w-full items-center gap-2 rounded-xl border border-stone-200 px-3 py-2 text-sm hover:border-gold-500 aria-pressed:bg-navy-900 aria-pressed:text-white"
                >
                  <span className="min-w-0 text-left wrap-anywhere">
                    {label}
                  </span>
                  <b className="rounded-full bg-gold-100 px-2 text-navy-900">
                    {n}
                  </b>
                </button>
              ))}
            </div>
          </>
        ) : (
          <p className="text-sm">
            Ingen registrerte allergier eller intoleranser.
          </p>
        )}
      </section>
      {missing.length > 0 && (
        <p className="rounded-xl bg-amber-50 p-3 text-amber-900">
          {missing.length} med matbehov mangler plass. Avklar plasseringen før
          servering.
        </p>
      )}
      <p className="text-sm">
        Kun delte behov vises. Manglende opplysninger betyr ikke at en gjest er
        allergifri. Bekreft allergier og plassering med brudeparet.
      </p>
      <label>
        Søk i serveringslisten
        <input
          placeholder="Navn, bord eller matbehov"
          type="search"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      {(filter || query) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span role="status">
            {visible.length} av {food.length} med matbehov
          </span>
          <button
            className="minor"
            onClick={() => {
              select("");
              search("");
              highlight("");
            }}
          >
            Vis alle
          </button>
        </div>
      )}
      {menu.map && visible.some((m) => m.spot) && (
        <div className="rounded-xl bg-stone-50 p-3">
          <p className="mb-2 text-sm">
            {active
              ? active.name + " · " + active.place
              : "Velg «Vis plass» for å finne en stol. Rødt viser allergi, blått viser matønske."}
          </p>
          <div className="overflow-auto">
            <svg
              aria-label="Bordkart"
              className="w-full min-w-[450px]"
              viewBox={"0 0 " + menu.map.width + " " + menu.map.height}
            >
              {menu.map.items.map((t, n) => {
                const people = seats({
                  ...t,
                  id: "",
                  label: "",
                  places: Array(t.count).fill(""),
                });
                return (
                  <g
                    key={n}
                    transform={
                      "translate(" +
                      t.x +
                      " " +
                      t.y +
                      ") rotate(" +
                      t.angle +
                      ")"
                    }
                  >
                    <rect
                      x={-t.width / 2}
                      y={-t.height / 2}
                      rx={t.kind === "round" ? t.width / 2 : 0.12}
                      width={t.width}
                      height={t.height}
                      fill={t.count ? "#eadbbd" : "#263850"}
                    />
                    {t.width >= 1.5 && t.height >= 0.5 && (
                      <text
                        textAnchor="middle"
                        y=".07"
                        fontSize=".2"
                        fill={t.count ? "#17283c" : "white"}
                      >
                        {t.count
                          ? food
                              .find((m) => m.spot.startsWith(n + "-"))
                              ?.place.split(" · plass ")[0]
                              .slice(0, 13) || ""
                          : kinds[t.kind]}
                      </text>
                    )}
                    {people.map((s, i) => {
                      const id = n + "-" + i,
                        m = visible.find((v) => v.spot === id);
                      return (
                        <g
                          key={i}
                          transform={
                            "translate(" +
                            s.x +
                            " " +
                            s.y +
                            ") rotate(" +
                            -t.angle +
                            ")"
                          }
                        >
                          {m && active === m && (
                            <circle
                              r=".38"
                              stroke="#111827"
                              strokeWidth=".075"
                              fill="none"
                            />
                          )}
                          <circle
                            r=".21"
                            fill={
                              m
                                ? m.allergy
                                  ? "#a52a25"
                                  : "#185c83"
                                : "#d5d6d4"
                            }
                          />
                          <text
                            fontSize=".21"
                            y=".07"
                            textAnchor="middle"
                            fill={m ? "white" : "#343a40"}
                          >
                            {i + 1}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      )}
      {visible.map((m, i) => (
        <article
          key={i}
          className="space-y-1 border-t border-stone-200 py-3 wrap-anywhere"
        >
          <p className="flex flex-wrap justify-between gap-2">
            <b>{m.name}</b>
            <span>{m.spot ? m.place : "Bordplassering ikke gitt"}</span>
            {m.spot && (
              <button
                className="minor"
                aria-pressed={spot === m.spot}
                onClick={(e) => {
                  highlight(m.spot);
                  e.currentTarget
                    .closest(".panel")
                    ?.querySelector("svg")
                    ?.scrollIntoView({ block: "center", inline: "nearest" });
                }}
              >
                Vis plass
              </button>
            )}
          </p>
          {m.allergy && (
            <p className="font-semibold text-red-800">
              Allergier og intoleranser · {m.allergy}
            </p>
          )}
          {m.diet && <p>Matønske · {m.diet}</p>}
        </article>
      ))}
      {!!food.length && !visible.length && (
        <p>Ingen treff i serveringslisten.</p>
      )}
      {!food.length && <p>Ingen delte matbehov ennå.</p>}
    </div>
  );
}
export default function Kitchen({
  w,
  guests,
  save,
  busy,
  demo,
}: {
  w: Wedding;
  guests: Guest[];
  save: (v: Wedding) => Promise<boolean>;
  busy: boolean;
  demo: boolean;
}) {
  const [notice, tell] = useState("");
  const active =
    w.kitchen_token &&
    w.kitchen_until &&
    Date.parse(w.kitchen_until) > Date.now();
  const url =
    location.origin + "/catering#" + (demo ? "demo-" : "") + w.kitchen_token;
  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <Report
        menu={{
          total: guests.reduce((n, g) => n + (g.attending || 0), 0),
          date: w.event_date,
          map: serviceMap(w.seating),
          food: meals(guests, w.seating),
          until: "",
        }}
      />
      <div className="panel space-y-4">
        <h2 className="text-2xl">Del med cateringfirmaet</h2>
        <p>
          Alle med lenken kan se oversikten til venstre i 48 timer. Den følger
          lagrede endringer. Del kun med ansvarlig person. Ingen kontaktinfo
          eller interne notater deles.
        </p>
        {demo && <p>Demolenken virker bare i denne nettleseren.</p>}
        {active ? (
          <>
            <p>
              Gyldig til {new Date(w.kitchen_until!).toLocaleString("nb-NO")}
            </p>
            <div className="flex flex-wrap gap-3">
              <a
                href={url}
                className="secondary"
                target="_blank"
                rel="noreferrer"
              >
                Åpne serveringslisten
              </a>
              {!demo && (
                <button
                  className="primary"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(url);
                      tell("Lenken er kopiert");
                    } catch {
                      tell("Åpne serveringslisten og kopier adressen.");
                    }
                  }}
                >
                  Kopier lenke
                </button>
              )}
              <button
                className="minor"
                disabled={busy}
                onClick={() => {
                  tell("");
                  void save({ ...w, kitchen_token: null, kitchen_until: null });
                }}
              >
                Steng tilgang
              </button>
            </div>
            <p role="status">{notice}</p>
          </>
        ) : (
          <button
            className="primary"
            disabled={busy}
            onClick={() =>
              void save({
                ...w,
                kitchen_token: crypto.randomUUID(),
                kitchen_until: new Date(
                  Date.now() + 48 * 3600000,
                ).toISOString(),
              })
            }
          >
            Opprett lenke for 48 timer
          </button>
        )}
        <p className="text-sm">
          Nettstedets passord kreves fortsatt i testperioden. Åpne lister
          sjekker tilgangen hvert 30. sekund.
        </p>
      </div>
    </div>
  );
}
