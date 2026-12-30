/** Edit a local draft and project only the selected wedding requirements into the shared brief. */
import { useState } from "react";
import { today, type Wedding } from "@/lib/wedding";
import {
  duration,
  requestBudget,
  equipment,
  levels,
  options,
  project,
  schedule,
  type Details,
  type Draft,
} from "@/lib/market";
import { Summary, services, type Service } from "./shared";

const steps = ["Tid og sted", "Ønsker og pris", "Bekreft"];
const unknown = "Ikke bestemt";
const neutral = "Åpen for forslag";
type Props = {
  w: Wedding;
  demo: boolean;
  forecast: number;
  initial: Service;

  locked: boolean;
  active: Service[];
  publish: (
    fields: Record<string, string>,
    details: Details,
  ) => Promise<boolean>;
};
export default function RequestWizard({
  w,
  demo,
  forecast,
  initial,

  locked,
  active,
  publish,
}: Props) {
  const [kind, choose] = useState(initial);
  const [step, move] = useState(0);
  const [warning, warn] = useState("");
  const prefix =
    "no-request-v2-" + (demo ? "demo" : w.owner_id) + "-" + w.event_date + "-";
  const key = prefix + kind;
  function restore(k: string) {
    const defaults: Draft = {
      area: w.region || "",
      guests: forecast ? String(forecast) : "",
      mode: "Fast tidspunkt",
      priority: "Mest for pengene",
      media: "Kun foto",
      place: unknown,
      environment: unknown,
    };
    try {
      return {
        ...defaults,
        ...JSON.parse(localStorage.getItem(k) || "{}"),
      } as Draft;
    } catch {
      return defaults;
    }
  }
  const [d, set] = useState(() => restore(key));
  const [saved, mark] = useState("");
  function change(keyName: string, value: string) {
    const next = { ...d, [keyName]: value };
    set(next);
    warn("");
    try {
      localStorage.setItem(key, JSON.stringify(next));
      mark("Utkast lagret på denne enheten");
    } catch {
      mark("Lagring er ikke tilgjengelig i denne nettleseren");
    }
  }
  const timing = schedule(d);
  const details = project(kind, d);
  const fixed = d.mode === "Fast tidspunkt",
    undecided = d.mode === unknown;
  const blocked = active.includes(kind);
  function select(label: string, name: string, choices: string[]) {
    return (
      <label>
        {label}
        <select
          value={d[name] || choices[0]}
          onChange={(e) => change(name, e.target.value)}
        >
          {choices.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
    );
  }
  function field(
    label: string,
    name: string,
    type = "text",
    required = false,
    attributes: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) {
    return (
      <label>
        {label}
        <input
          type={type}
          required={required}
          maxLength={90}
          {...attributes}
          value={d[name] || ""}
          onChange={(e) => change(name, e.target.value)}
        />
      </label>
    );
  }
  const budget = requestBudget(d.low, d.high);
  const values = {
    kind,
    day: w.event_date,
    area: d.area.trim(),
    guests: d.guests,
    hours: String(Math.ceil(timing.work / 60)),
    low: budget?.low ?? "",
    high: budget?.high ?? "",
    priority: d.priority,
    needs: d.needs?.trim() || "Se spesifikasjonene over.",
    expires: d.expires,
  };
  function go(i: number) {
    move(i);
    warn("");
    document
      .getElementById("request-steps")
      ?.scrollIntoView({ block: "start" });
  }
  return (
    <form
      id="request-steps"
      className="panel space-y-5 scroll-mt-24"
      onChange={(e) => {
        if (saved !== "Lagring er ikke tilgjengelig i denne nettleseren")
          delete e.currentTarget.dataset.draft;
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (locked || blocked) return;
        if (step === 0) {
          if (d.area.trim().length < 2)
            return warn("Skriv inn by eller region.");
          if (timing.error) return warn(timing.error);
        }
        if (step === 1) {
          if (kind === "rental" && !d.items?.trim())
            return warn("Skriv hva dere vil leie og antall.");
          if (kind === "dj" && Number(d.play) * 60 > timing.work)
            return warn("Spilletiden må være innenfor arbeidstiden.");
          if (
            /(@|https?:\/\/|www\.|\d{8})/i.test(
              [
                values.needs,
                ...details.facts,
                ...details.requirements.map((r) => r.name),
              ].join(" "),
            )
          )
            return warn("Fjern kontaktopplysninger, lange tall og lenker.");
          if (values.needs.length < 3)
            return warn("Skriv minst tre tegn eller tøm tilleggsfeltet.");
        }
        if (step === 1 && !budget)
          return warn(
            "Maksprisen må være høyere enn minsteprisen. Du kan også fjerne minsteprisen.",
          );
        if (step < 2) return go(step + 1);
        if (
          e.currentTarget.querySelector<HTMLInputElement>(
            'input[name="consent"]',
          )?.checked &&
          (await publish({ ...values, consent: "yes" }, details))
        ) {
          try {
            localStorage.removeItem(key);
          } catch {}
          set(restore(key));
          mark("");
          go(0);
        }
      }}
    >
      <div className="flex flex-wrap justify-between gap-2">
        <span className="eyebrow text-gold-700">
          Steg {step + 1} av 3 · {services[kind]}
        </span>
        <span className="text-xs text-stone-500">{saved}</span>
      </div>
      <ol className="grid grid-cols-3 gap-2">
        {steps.map((s, i) => (
          <li
            key={s}
            aria-current={i === step ? "step" : undefined}
            className={
              "border-t-4 pt-2 text-xs " +
              (i <= step
                ? "border-gold-500 font-semibold"
                : "border-stone-200 text-stone-500")
            }
          >
            <span className="hidden sm:inline">{s}</span>
          </li>
        ))}
      </ol>
      <fieldset disabled={locked} key={step} className="space-y-4 min-w-0">
        <h3 className="text-2xl">
          {
            [
              "Når og hvor?",
              "Hva skal tilbudet dekke?",
              "Dette ser leverandørene",
            ][step]
          }
        </h3>
        {step === 0 && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(Object.keys(services) as Service[]).map((k) => (
                <button
                  type="button"
                  key={k}
                  aria-pressed={kind === k}
                  className="rounded-xl border border-stone-200 p-4 text-left aria-pressed:bg-navy-900 aria-pressed:text-white"
                  onClick={() => {
                    choose(k);
                    set(restore(prefix + k));
                    warn("");
                    mark("");
                  }}
                >
                  {services[k]}
                  <small className="block mt-1">
                    {active.includes(k)
                      ? "Allerede åpen"
                      : k === "dj"
                        ? "Spilletid og utstyr"
                        : k === "rental"
                          ? "Utstyr og levering"
                          : k === "venue"
                            ? "Kapasitet og fasiliteter"
                            : "Foto, video og levering"}
                  </small>
                </button>
              ))}
            </div>
            {blocked && (
              <p>
                Dere har allerede en forespørsel her. Velg «Tilbake til tilbud»
                for å se den.
              </p>
            )}
          </>
        )}
        {step === 0 && !blocked && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                Bryllupsdato
                <input value={w.event_date} type="date" readOnly />
              </label>
              {field("By eller region", "area", "text", true, {
                pattern: "[^0-9@]+",
                maxLength: 70,
                placeholder: "Stavanger",
              })}
              {field("Antall gjester", "guests", "number", true, {
                min: 1,
                max: 5000,
              })}
              {select("Type lokale", "place", [
                unknown,
                "Hotell",
                "Selskapslokale",
                "Privat eiendom",
                "Telt",
                "Annet",
              ])}
              {select("Miljø", "environment", [
                unknown,
                "Inne",
                "Ute",
                "Inne og ute",
              ])}
              {select("Tidspunkt", "mode", [
                "Fast tidspunkt",
                "Fleksibelt",
                unknown,
              ])}
              {!undecided && (
                <>
                  {field(
                    fixed ? "Fra" : "Tidligste start (valgfritt)",
                    "start",
                    "time",
                    fixed,
                  )}
                  {field(
                    fixed ? "Til" : "Seneste slutt (valgfritt)",
                    "end",
                    "time",
                    fixed,
                  )}
                </>
              )}
              {!fixed &&
                field(
                  kind === "rental"
                    ? "Leietid (timer)"
                    : "Ønsket arbeidstid (timer)",
                  "hours",
                  "number",
                  true,
                  {
                    min: 0.25,
                    max: 24,
                    step: 0.25,
                  },
                )}
            </div>
            <div className="rounded-xl bg-gold-50 p-4 text-sm">
              {timing.time} · Slutt før start betyr neste dag. Ved fleksitid kan
              dere la begge klokkeslett stå åpne.
            </div>
          </>
        )}
        {step === 1 && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {kind === "rental" && (
                <>
                  {field(
                    "Hva vil dere leie og hvor mange?",
                    "items",
                    "text",
                    true,
                    { placeholder: "F.eks. 1 fotoboks og 2 mikrofoner" },
                  )}
                  {select("Levering", "transport", [
                    neutral,
                    "Vi henter selv",
                    "Leveres til lokalet",
                  ])}
                </>
              )}
              {kind === "photographer" &&
                select("Tjeneste", "media", [
                  "Kun foto",
                  "Kun video",
                  "Foto og video",
                ])}
              {kind === "dj" &&
                field("Musikk, sjangre og tradisjoner", "genres")}
              {field("Makspris i kr (valgfritt)", "high", "number", false, {
                min: 1,
                max: 100000000,
              })}
              {field("Tilbudsfrist", "expires", "date", true, {
                min: today(),
                max: w.event_date,
              })}
            </div>
            <details
              open={!!d.low || undefined}
              className="space-y-4 rounded-xl bg-stone-50 p-4"
            >
              <summary className="cursor-pointer font-medium">
                Flere ønsker, utstyr og krav
              </summary>
              <div className="grid gap-3 sm:grid-cols-2">
                {kind === "dj" ? (
                  <>
                    {field("Aktiv spilletid (timer)", "play", "number", false, {
                      step: 0.25,
                      min: 0.25,
                      max: 24,
                      placeholder: "På stedet i " + duration(timing.work),
                    })}
                    {field("Tilgang for rigging fra", "setup", "time")}
                    {select("Spilleøkter", "sets", [
                      unknown,
                      "Sammenhengende",
                      "Flere økter",
                    ])}

                    {field("Språk", "language")}
                  </>
                ) : kind === "rental" ? (
                  <>
                    {field("Adkomst til lokalet", "access")}
                    {field("Ønsket retur", "returns")}
                  </>
                ) : kind === "photographer" ? (
                  <>
                    {select("Antall fotografer", "staff", [
                      neutral,
                      "1",
                      "2",
                      "3 eller flere",
                    ])}
                    {field("Antall lokasjoner", "places", "number", false, {
                      min: 1,
                      max: 30,
                    })}
                    {select("Stil", "style", [
                      neutral,
                      "Klassisk",
                      "Dokumentarisk",
                      "Naturlig",
                      "Editorial",
                      "Filmaktig",
                      "Lyst og romantisk",
                      "Mørkt og dramatisk",
                    ])}
                    {d.media !== "Kun video" && (
                      <>
                        {select("Bildelevering", "prints", [
                          unknown,
                          "Digitalt",
                          "Papirbilder",
                          "Digitalt og papirbilder",
                        ])}
                        {select("Redigerte bilder", "images", [
                          neutral,
                          "100+",
                          "300+",
                          "500+",
                          "800+",
                        ])}
                      </>
                    )}
                    {d.media !== "Kun foto" &&
                      select("Videolevering", "video", [
                        unknown,
                        "Digitalt",
                        "USB",
                        "Digitalt og USB",
                      ])}
                    {select("Leveringsfrist", "delivery", [
                      neutral,
                      "2 uker",
                      "4 uker",
                      "6 uker",
                      "8 uker",
                    ])}
                  </>
                ) : (
                  <>
                    {field("Sitteplasser", "seats", "number", false, {
                      min: 1,
                      max: 5000,
                    })}
                    {field("Ståplasser", "standing", "number", false, {
                      min: 0,
                      max: 5000,
                    })}
                    {field("Antall rom", "rooms", "number", false, {
                      min: 0,
                      max: 5000,
                    })}
                    {field(
                      "Antall parkeringsplasser",
                      "parking",
                      "number",
                      false,
                      { min: 0, max: 5000 },
                    )}
                    {field("Størrelse på scene og dansegulv", "size")}
                    {field("Ønsker for dekorasjoner", "decor")}
                    {field("Åpent til", "closing", "time")}
                  </>
                )}
              </div>
              <p className="text-sm text-stone-600">
                Velg det som er relevant. Tid, valgt leveranse og konkrete
                minstekrav regnes som «Må ha». Tomme valg tas ikke med.
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {options(kind, d.media).map((name) => (
                  <label key={name} className="rounded-xl bg-stone-50 p-3">
                    {name}
                    <select
                      value={d[name] || ""}
                      onChange={(e) => change(name, e.target.value)}
                    >
                      <option value="">Ikke valgt</option>
                      {Object.entries(levels)
                        .filter(
                          ([id]) => id !== "venue" || equipment.includes(name),
                        )
                        .map(([id, label]) => (
                          <option key={id} value={id}>
                            {label}
                          </option>
                        ))}
                    </select>
                  </label>
                ))}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {" "}
                {select("Hva betyr mest?", "priority", [
                  "Mest for pengene",
                  "Kvalitet",
                  "Pris",
                  "Åpen for forslag",
                ])}
                {field("Minstepris i kr (valgfritt)", "low", "number", false, {
                  min: 0,
                  max: 99999999,
                })}
              </div>
            </details>
            <label>
              Andre ønsker (valgfritt)
              <textarea
                maxLength={600}
                value={d.needs || ""}
                onChange={(e) => change("needs", e.target.value)}
                placeholder="Unngå navn, kontaktinfo og nøyaktig adresse."
              />
            </label>
          </>
        )}
        {step === 2 && (
          <>
            <Summary
              r={{
                ...values,
                id: "forhåndsvisning",
                guests: +d.guests,
                hours: +values.hours,
                low: d.low ? +d.low : null,
                high: d.high ? +d.high : null,
                details,
              }}
            />
            <p className="text-sm">
              Gjesteliste, navn og andre tilbud deles ikke automatisk. Sjekk at
              friteksten ikke identifiserer dere. Tilbydere beholder dato,
              område og antall i tilbudshistorikken frem til dere sletter
              forespørselen.
            </p>
            <label className="choice">
              <input name="consent" required type="checkbox" />
              {demo
                ? "Vis fiktive tilbud i demoen."
                : "Jeg godkjenner at opplysningene over vises til godkjente leverandører frem til fristen eller til vi lukker forespørselen."}
            </label>
          </>
        )}
        {warning && <p role="alert">{warning}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {step > 0 ? (
            <button
              type="button"
              className="minor"
              onClick={() => go(step - 1)}
            >
              ← Tilbake
            </button>
          ) : (
            <button
              type="button"
              className="minor"
              onClick={() => {
                if (confirm("Fjerne lokalt utkast?")) {
                  try {
                    localStorage.removeItem(key);
                  } catch {}
                  set(restore(key));
                  mark("");
                }
              }}
            >
              Tøm utkast
            </button>
          )}
          <button className="primary" disabled={blocked}>
            {step === 2
              ? demo
                ? "Prøv med eksempeltilbud"
                : "Publiser forespørsel"
              : "Neste →"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
