import { useState } from "react";
import { category } from "@/lib/budget";
import type { Cost } from "@/lib/wedding";
import { formatNok } from "@/lib/format";
import { CostCategory } from "../Offers";

export default function ExpenseFields({
  cost,
  guests,
}: {
  cost: Cost;
  guests: number;
}) {
  const [mode, setMode] = useState(
    cost.per ? (cost.fixed ? "both" : "per") : "fixed",
  );
  const [fixed, setFixed] = useState(String(cost.fixed || ""));
  const [per, setPer] = useState(String(cost.per || ""));
  const [details, show] = useState(false);
  const total =
    (mode === "per" ? 0 : Number(fixed)) +
    (mode === "fixed" ? 0 : Number(per) * guests);
  return (
    <>
      <label>
        Pris
        <select
          value={mode}
          onChange={(e) => {
            const next = e.target.value;
            if (next === "per" && mode === "fixed" && !per) {
              setPer(fixed);
              setFixed("");
            }
            if (next === "fixed" && mode === "per" && !fixed) {
              setFixed(per);
              setPer("");
            }
            setMode(next);
          }}
        >
          <option value="fixed">Fast pris</option>
          <option value="per">Per gjest</option>
          <option value="both">Fast pris + per gjest</option>
        </select>
      </label>
      {mode !== "per" && (
        <label>
          Fast pris (kr)
          <input
            type="number"
            inputMode="numeric"
            name="fixed"
            min={0}
            max={100000000}
            required
            placeholder="0"
            value={fixed}
            onChange={(e) => setFixed(e.target.value)}
          />
        </label>
      )}
      {mode !== "fixed" && (
        <>
          <label>
            Pris per gjest (kr)
            <input
              type="number"
              inputMode="numeric"
              name="per"
              min={0}
              max={100000000}
              required
              placeholder="0"
              value={per}
              onChange={(e) => setPer(e.target.value)}
            />
          </label>
          <p className="self-end pb-3" role="status">
            {guests
              ? formatNok(total) + " for " + guests + " gjester"
              : "Velg antall gjester for å beregne totalen."}
          </p>
        </>
      )}
      <details
        className="sm:col-span-2"
        onToggle={(e) => {
          if (e.currentTarget.open) show(true);
        }}
      >
        <summary className="cursor-pointer text-sm">
          Kategori og utgiftsgrense (valgfritt)
        </summary>
        {details && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <CostCategory kind={category(cost)} sub={cost.subcategory} />
            <label>
              Grense for utgiften (kr)
              <input
                type="number"
                name="target"
                min={0}
                max={100000000}
                defaultValue={cost.target}
              />
            </label>
          </div>
        )}
      </details>
    </>
  );
}
