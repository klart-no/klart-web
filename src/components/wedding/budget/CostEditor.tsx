/** Edit a cost and its linked offers. Preserve existing quotes when the base estimate changes. */
import Inclusions from "../../market/Inclusions";
import {
  categories,
  category,
  priced,
  quotes,
  stages,
  updateQuote,
  type Quote,
} from "@/lib/budget";
import { type Cost } from "@/lib/wedding";
import { CostCategory, PackageFields, readPackage } from "../Offers";

import type { BudgetModel, BudgetProps } from "./useBudget";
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
type Props = Pick<BudgetProps, "busy"> &
  Pick<
    BudgetModel,
    "costs" | "setNotice" | "saveCosts" | "setEditor" | "openEditor"
  > & {
    edit: NonNullable<BudgetModel["edit"]>;
  };
export default function CostEditor({
  busy,
  costs,
  setNotice,
  saveCosts,
  setEditor,
  openEditor,
  edit,
}: Props) {
  const current = costs[edit.index] || blank;
  return (
    <>
      <form
        id="budget-editor"
        key={JSON.stringify(edit.mode === "quote" ? [edit.seed, edit.q] : edit)}
        className="panel grid gap-4 sm:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            val = (k: string) => String(f.get(k) || "").trim();
          const name = val("name");
          if (!name) return setNotice("Fyll inn navn.");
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
            if (val("notes").length > 800)
              return setNotice("Forkort det som er inkludert til 800 tegn.");
            if (
              quotes(c).some(
                (q) =>
                  q.source === "NordicOccasions · test" &&
                  q.status === "booked",
              ) &&
              val("status") === "booked"
            )
              return setNotice("Administrer bookingen under Mine tilbud.");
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
                  x.id !== q.id && x.name.toLowerCase() === name.toLowerCase(),
              )
            )
              return setNotice("Leverandøren finnes allerede på posten.");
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
          await saveCosts(
            i < 0 ? [...costs, c] : costs.map((old, j) => (j === i ? c : old)),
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
            <CostCategory kind={category(current)} sub={current.subcategory} />
            {money("Ramme for posten (kr)", "target", current.target)}
            <p className="self-end text-sm">
              Anslaget brukes frem til en leverandør er registrert som bestilt.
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
                  setEditor({ ...edit, index: Number(e.target.value) })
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
            <Inclusions
              kind={
                edit.index < 0 ? edit.seed?.kind || "other" : category(current)
              }
              name="notes"
              initial={edit.q?.notes || edit.seed?.notes}
            />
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
          <button
            className="minor"
            type="button"
            onClick={() => openEditor(null)}
          >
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
                  void saveCosts(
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
    </>
  );
}
