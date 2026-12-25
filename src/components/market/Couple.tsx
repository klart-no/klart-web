import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { category, quotes, updateQuote, type Quote } from "@/lib/budget";
import { today, type Wedding } from "@/lib/wedding";
import {
  services,
  Summary,
  Terms,
  type Service,
  type Brief,
  type Bid,
} from "./shared";

type RequestRow = Brief & {
  active: boolean;
  bids: (Bid & { email: string })[];
};
type Props = {
  w: Wedding;
  demo: boolean;
  busy: boolean;
  save: (w: Wedding) => Promise<boolean>;
  forecast: number;
  initial: Service;
  budget: () => void;
};
const demoKey = "no-market-demo";
function examples(r: Brief): RequestRow {
  return {
    ...r,
    active: true,
    bids: ["Eksempel A", "Eksempel B"].map((name, i) => ({
      name,
      id: crypto.randomUUID(),
      fixed: i ? 24500 : 21000,
      per: 0,
      email: "",
      valid_until: r.expires,
      included: i
        ? "Utvidet pakke med to ekstra timer"
        : "Standardpakke med utstyr",
      excluded: "Reise",
    })),
  };
}
export default function Couple({
  w,
  busy,
  demo,
  forecast,
  initial,
  save,
  budget,
}: Props) {
  const [rows, set] = useState<RequestRow[]>([]),
    [working, wait] = useState(true),
    [notice, tell] = useState(""),
    [kind, choose] = useState(initial);
  const manage = useCallback(
    async (action: string, payload: Record<string, string> = {}) => {
      wait(true);
      tell("");
      try {
        if (demo) {
          let data: RequestRow[] = JSON.parse(
            localStorage.getItem(demoKey) || "[]",
          );
          if (action === "publish") {
            const r: Brief = {
              id: crypto.randomUUID(),
              area: payload.area,
              kind: payload.kind as Service,
              day: payload.day,
              expires: payload.expires,
              guests: +payload.guests,
              hours: +payload.hours,
              needs: payload.needs,
              priority: payload.priority,
              low: payload.low ? +payload.low : null,
              high: payload.high ? +payload.high : null,
            };
            data = [examples(r), ...data];
          }
          if (action === "close")
            data = data.map((r) =>
              r.id === payload.id ? { ...r, active: false } : r,
            );
          if (action === "delete")
            data = data.filter((r) => r.id !== payload.id);
          localStorage.setItem(demoKey, JSON.stringify(data));
          set(data);
        } else {
          const { data, error } = await createClient().rpc("no_market_manage", {
            action,
            payload,
          });
          if (error) {
            tell(
              error.code === "23505"
                ? "Dere har allerede en åpen forespørsel i denne kategorien."
                : "Kunne ikke oppdatere. Sjekk datoer og fjern kontaktinfo fra teksten.",
            );
            return false;
          }
          set(data);
        }
        if (action !== "list")
          tell(
            action === "publish"
              ? demo
                ? "To eksempeltilbud lagt til. Ingenting er delt."
                : "Forespørselen er publisert."
              : "Forespørselen er oppdatert.",
          );
        return true;
      } catch {
        tell("Kunne ikke koble til. Prøv igjen.");
        return false;
      } finally {
        wait(false);
      }
    },
    [demo],
  );
  useEffect(() => {
    void manage("list");
  }, [manage]);
  // Visiting a request for another service must not carry over consent.
  const locked = busy || working;
  const open = rows.some((r) => r.active && r.kind === kind);
  async function add(
    r: RequestRow,
    b: RequestRow["bids"][number],
    index: number,
  ) {
    const quote: Quote = {
      id: b.id,
      name: b.name,
      phone: "",
      email: b.email,
      status: "quoted",
      extra: 0,
      fixed: b.fixed,
      per: b.per,
      notes:
        b.included +
        " · Utenom: " +
        b.excluded +
        " · Gyldig til " +
        b.valid_until,
      excluded: b.excluded,
      source: "NordicOccasions",
      validUntil: b.valid_until,
    };
    const costs = [...w.costs];
    const post = costs[index] || {
      kind: r.kind,
      name: services[r.kind],
      fixed: 0,
      per: 0,
    };
    costs[index < 0 ? costs.length : index] = updateQuote(post, quote);
    if (await save({ ...w, costs }))
      tell(
        "Tilbud lagt til. Avtal direkte med leverandøren før dere markerer det som bestilt.",
      );
  }
  return (
    <div className="space-y-5">
      <div className="rounded-3xl bg-navy-900 p-6 text-white">
        <p className="eyebrow text-gold-200">Gratis i lanseringsperioden</p>
        <h2 className="my-3 text-3xl">Åpen for tilbud</h2>
        <p>
          Få opptil fem private tilbud per forespørsel. Bare godkjente
          leverandører i valgt kategori kan se det dere deler. Dere tar selv
          kontakt.
        </p>
      </div>
      <form
        className="panel space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget;
          const values = Object.fromEntries(new FormData(f)) as Record<
            string,
            string
          >;
          if (
            !!values.low !== !!values.high ||
            (values.high && +values.low >= +values.high)
          ) {
            tell(
              "Oppgi begge beløp med høyest pris sist, eller la begge stå tomme.",
            );
            return;
          }
          if (await manage("publish", { ...values, day: w.event_date })) {
            delete f.dataset.draft;
            f.reset();
          }
        }}
      >
        <div className="flex flex-wrap justify-between gap-3">
          <h3 className="text-2xl">Hva trenger dere?</h3>
          <button type="button" className="minor" onClick={budget}>
            Til budsjett →
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            Tjeneste
            <select
              name="kind"
              value={kind}
              onChange={(e) => {
                const f = e.target.form;
                if (
                  f?.querySelector("fieldset[data-edited]") &&
                  !confirm("Bytte tjeneste og tømme skjemaet?")
                )
                  return;
                choose(e.target.value as Service);
                if (f) delete f.dataset.draft;
              }}
            >
              {Object.entries(services).map(([key, title]) => (
                <option value={key} key={key}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Bryllupsdato
            <input type="date" readOnly value={w.event_date} />
          </label>
        </div>
        {open ? (
          <p>
            Dere har en forespørsel her allerede. Lukk den før dere legger ut en
            ny.
          </p>
        ) : (
          <fieldset
            onInput={(e) => (e.currentTarget.dataset.edited = "1")}
            key={kind}
            disabled={locked}
            className="space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                Område (by eller region)
                <input
                  required
                  name="area"
                  minLength={2}
                  maxLength={70}
                  pattern="[^0-9@]+"
                  placeholder="Stavanger"
                  defaultValue={w.region}
                />
              </label>
              <label>
                Omtrent hvor mange gjester?
                <input
                  name="guests"
                  type="number"
                  min={1}
                  max={5000}
                  defaultValue={forecast || ""}
                  required
                />
              </label>
              <label>
                Antall timer
                <input name="hours" type="number" min={1} max={24} required />
              </label>
              <label>
                Hva betyr mest?
                <select name="priority">
                  {[
                    "Mest for pengene",
                    "Kvalitet",
                    "Pris",
                    "Åpen for forslag",
                  ].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label>
                Fra kr (valgfritt)
                <input name="low" type="number" min={0} max={99999999} />
              </label>
              <label>
                Til kr (valgfritt)
                <input name="high" type="number" min={1} max={100000000} />
              </label>
              <label>
                Tilbudsfrist
                <input
                  type="date"
                  required
                  name="expires"
                  min={today()}
                  max={w.event_date}
                />
              </label>
            </div>
            <label>
              Behov og ønsker
              <textarea
                name="needs"
                required
                minLength={3}
                maxLength={600}
                placeholder="Tidspunkt, stil, utstyr og eventuelle tillegg"
              />
            </label>
            <p className="text-sm">
              Oppgi kun praktiske behov. Unngå navn, adresser, kontaktinfo og
              personlige opplysninger. Vi deler ikke gjestelisten,
              totalbudsjettet eller andre tilbud. Ved endringer i behov eller
              antall må dere lukke og legge ut på nytt. De som har sendt tilbud,
              beholder dato, område og antall i tilbudshistorikken frem til dere
              sletter forespørselen.
            </p>
            <label className="choice">
              <input type="checkbox" name="consent" required value="yes" />
              {demo
                ? "Vis fiktive tilbud i demoen."
                : "Jeg godkjenner at opplysningene i skjemaet vises til godkjente leverandører frem til fristen eller til vi lukker forespørselen."}
            </label>
            <button className="primary">
              {demo ? "Prøv med eksempeltilbud" : "Publiser forespørsel"}
            </button>
          </fieldset>
        )}
      </form>
      <div className="flex justify-between gap-2">
        <h3 className="text-2xl">Deres forespørsler</h3>
        <button
          className="minor"
          disabled={locked}
          onClick={() => manage("list")}
        >
          Oppdater tilbud
        </button>
      </div>
      <p role="status">
        {working
          ? "Henter …"
          : notice || (!rows.length ? "Ingen forespørsler ennå." : "")}
      </p>
      {rows.map((r) => (
        <article className="panel space-y-4" key={r.id}>
          <Summary r={r} />
          <div className="flex flex-wrap gap-4 text-sm">
            <b>
              {r.active ? (r.bids.length === 5 ? "Full" : "Åpen") : "Lukket"} ·{" "}
              {r.bids.length} av 5 tilbud
            </b>
            {r.active && (
              <button
                disabled={locked}
                className="minor"
                onClick={() => manage("close", { id: r.id })}
              >
                Lukk for nye tilbud
              </button>
            )}
            <button
              className="minor"
              disabled={locked}
              onClick={() => {
                if (
                  confirm(
                    "Slette forespørselen og tilhørende tilbud? Kopier i budsjettet beholdes.",
                  )
                )
                  void manage("delete", { id: r.id });
              }}
            >
              Slett
            </button>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {r.bids.map((b) => {
              const imported = w.costs.some((c) =>
                quotes(c).some((q) => q.id === b.id),
              );
              const posts = w.costs
                .map((c, i) => ({ c, i }))
                .filter(({ c }) => category(c) === r.kind);
              return (
                <div
                  key={b.id}
                  className="rounded-2xl bg-stone-50 p-4 space-y-3"
                >
                  <Terms bid={b} guests={r.guests} />
                  {b.email && (
                    <a
                      className="minor block"
                      href={
                        "mailto:" +
                        encodeURIComponent(b.email).replace("%40", "@")
                      }
                    >
                      Kontakt {b.name} via e-post →
                    </a>
                  )}
                  {imported ? (
                    <button className="minor" onClick={budget}>
                      Lagt til · Se i budsjett →
                    </button>
                  ) : b.valid_until < today() || r.day !== w.event_date ? (
                    <p>Utløpt eller endret dato</p>
                  ) : (
                    <form
                      className="space-y-2"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const f = e.currentTarget;
                        await add(r, b, Number(new FormData(f).get("post")));
                      }}
                    >
                      <label>
                        Budsjettpost
                        <select name="post">
                          {posts.map(({ c, i }) => (
                            <option key={i} value={i}>
                              {c.name}
                            </option>
                          ))}
                          <option value="-1">Ny post</option>
                        </select>
                      </label>
                      <button disabled={locked} className="secondary">
                        Legg til som tilbud
                      </button>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        </article>
      ))}
    </div>
  );
}
