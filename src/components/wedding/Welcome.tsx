/** Collect initial wedding details and create tasks and starter costs, including plans without a date. */
import { useState, useEffect, useRef } from "react";
import { regions } from "@/data/regions";
import { categories } from "@/lib/budget";
import { coreSuppliers, starterCosts } from "@/lib/planning";
import { scheduleTasks, today, type Wedding } from "@/lib/wedding";

const steps = ["Om dere", "Tid og sted", "Rammer"];
export default function Welcome({
  busy,
  save,
}: {
  busy: boolean;
  save: (w: Wedding) => Promise<boolean>;
}) {
  const [step, move] = useState(0),
    [later, unknown] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (form.current?.dataset.draft) {
        e.preventDefault();
        e.returnValue = "";
      }
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  function go(n: number) {
    move(n);
    requestAnimationFrame(() => heading.current?.focus());
  }
  function finish(skip: boolean) {
    const data = new FormData(form.current!);
    const value = (k: string) => String(data.get(k) || "").trim();
    const date = later ? "" : value("date"),
      venue = value("venue");
    void save({
      couple: value("one") + " & " + value("two"),
      event_date: date,
      venue,
      region: value("region"),
      estimate: skip ? null : Number(value("estimate")) || null,
      budget: skip ? 0 : Number(value("budget")),
      deadline: null,
      greeting: "Vi håper du vil feire sammen med oss!",
      costs: starterCosts(skip ? [] : data.getAll("booked").map(String), venue),
      tasks: scheduleTasks(date, null),
    });
  }
  return (
    <form
      noValidate
      ref={form}
      onInput={(e) => (e.currentTarget.dataset.draft = "1")}
      className="mx-auto max-w-2xl overflow-hidden rounded-3xl bg-white shadow-sm"
      onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        for (const field of e.currentTarget.querySelectorAll<HTMLInputElement>(
          "fieldset:not([hidden]) > label > input",
        ))
          if (!field.reportValidity()) return;
        if (step < 2) go(step + 1);
        else finish(false);
      }}
    >
      <div className="wedding-photo p-7 text-white sm:p-10">
        <p className="eyebrow text-gold-200">
          Mitt bryllup · Steg {step + 1} av 3
        </p>
        <h1 tabIndex={-1} ref={heading} className="my-4 text-4xl outline-none">
          {
            ["Hvem skal gifte seg?", "Når og hvor?", "Hva ser dere for dere?"][
              step
            ]
          }
        </h1>
        <div className="grid grid-cols-3 gap-3">
          {steps.map((s, i) => (
            <div
              key={s}
              aria-current={i === step ? "step" : undefined}
              className={
                "border-t-2 pt-2 text-sm " +
                (i <= step
                  ? "border-gold-200"
                  : "border-white/30 text-stone-300")
              }
            >
              {s}
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-6 p-6 sm:p-9">
        <fieldset
          hidden={step !== 0}
          className={step === 0 ? "grid gap-5 sm:grid-cols-2" : "hidden"}
        >
          <p className="sm:col-span-2">
            Gratulerer! Vi lager en personlig sjekkliste for dere. Alt kan
            endres senere.
          </p>
          {["one", "two"].map((name, i) => (
            <label key={name}>
              {i ? "Partnerens fornavn" : "Ditt fornavn"}
              <input
                required
                pattern={".*\\S.*"}
                name={name}
                maxLength={48}
                placeholder={i ? "Alexander" : "Emilie"}
              />
            </label>
          ))}
        </fieldset>
        <fieldset
          hidden={step !== 1}
          className={step === 1 ? "grid gap-5" : "hidden"}
        >
          <label>
            Bryllupsdato (valgfritt)
            <input type="date" name="date" min={today()} disabled={later} />
          </label>
          <label className="choice">
            <input
              type="checkbox"
              checked={later}
              onChange={(e) => unknown(e.target.checked)}
            />
            Vi har ikke bestemt dato ennå
          </label>
          <p className="text-sm text-stone-600">
            Dere kan planlegge nå. Vi beregner frister når dere velger dato.
          </p>
          <label>
            Region
            <select name="region">
              <option value="">Velg senere</option>
              {regions.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <label>
            Sted eller lokale (valgfritt)
            <input name="venue" maxLength={180} />
          </label>
        </fieldset>
        <fieldset
          hidden={step !== 2}
          className={step === 2 ? "grid gap-5 sm:grid-cols-2" : "hidden"}
        >
          <label>
            Omtrent hvor mange gjester?
            <input
              name="estimate"
              type="number"
              min={1}
              max={5000}
              placeholder="Valgfritt"
            />
          </label>
          <label>
            Omtrentlig budsjett i kr
            <input
              name="budget"
              type="number"
              min={1}
              max={100000000}
              placeholder="Valgfritt"
            />
          </label>
          <fieldset className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
            <legend className="mb-3 font-medium">
              Hva har dere allerede bestilt?
            </legend>
            {coreSuppliers.map((k) => (
              <label
                className="choice rounded-xl border border-stone-200 p-3"
                key={k}
              >
                <input name="booked" type="checkbox" value={k} />
                {categories[k]}
              </label>
            ))}
          </fieldset>
          <p className="text-sm text-stone-600 sm:col-span-2">
            Vi legger bestillingene i Leverandører. Navn og pris kan fylles inn
            senere. Ingen blir kontaktet.
          </p>
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-4">
          {step > 0 && (
            <button
              disabled={busy}
              type="button"
              className="minor"
              onClick={() => go(step - 1)}
            >
              ← Tilbake
            </button>
          )}
          {step === 2 && (
            <button
              disabled={busy}
              type="button"
              className="minor"
              onClick={() => finish(true)}
            >
              Hopp over og opprett
            </button>
          )}
          <button className="primary ml-auto" disabled={busy}>
            {step === 2 ? "Opprett bryllup" : "Fortsett →"}
          </button>
        </div>
        <p className="text-xs text-stone-500">
          Planen lagres på kontoen din når du oppretter bryllupet i steg 3.
        </p>
      </div>
    </form>
  );
}
