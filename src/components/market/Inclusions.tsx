import { useState } from "react";

const defaults: Record<string, string[]> = {
  dj: [
    "DJ-spilling",
    "Lydanlegg",
    "Lys",
    "Mikrofon",
    "Rigging",
    "Reise",
    "Planleggingsmøte",
  ],
  photographer: [
    "Fotografering",
    "Redigering",
    "Digitalt galleri",
    "Video",
    "Drone",
    "Album",
    "Reise",
  ],
  rental: [
    "Utstyrsleie",
    "Levering",
    "Montering",
    "Demontering",
    "Henting",
    "Veiledning",
  ],
  venue: ["Bord og stoler", "Dekketøy", "Servering", "Vask", "Lydanlegg"],
};
export default function Inclusions({
  kind,
  name = "included",
  initial = "",
  max,
}: {
  kind: string;
  name?: string;
  initial?: string;
  max?: number;
}) {
  const options = defaults[kind] || ["Utstyr", "Transport", "Rigging", "Reise"];
  const parts = initial.split(", ");
  const rest = parts.filter((part) => !options.includes(part)).join(", ");
  const [checked, choose] = useState<string[]>(() =>
    parts.filter((part) => options.includes(part)),
  );
  const [other, toggle] = useState(!!rest);
  const [text, edit] = useState(rest);
  const value = [
    ...checked,
    ...(other && text.trim() ? [text.trim()] : []),
  ].join(", ");
  const required = name === "included";
  const limit = max ?? (required ? 600 : 800);
  return (
    <fieldset className="min-w-0 space-y-2 sm:col-span-2">
      <legend className="font-medium">Hva er inkludert?</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((label) => (
          <label
            key={label}
            className="choice rounded-lg border border-stone-200 px-3 py-2 text-sm has-checked:bg-gold-50"
          >
            <input
              type="checkbox"
              checked={checked.includes(label)}
              onChange={(e) =>
                choose(
                  e.target.checked
                    ? [...checked, label]
                    : checked.filter((item) => item !== label),
                )
              }
            />
            {label}
          </label>
        ))}
        <label className="choice rounded-lg border border-stone-200 px-3 py-2 text-sm">
          <input
            type="checkbox"
            checked={other}
            required={required && !checked.length}
            onChange={(e) => toggle(e.target.checked)}
          />
          Annet
        </label>
      </div>
      {other && (
        <label>
          Beskriv det som er inkludert
          <textarea
            required={required}
            maxLength={limit}
            value={text}
            onChange={(e) => edit(e.target.value)}
          />
        </label>
      )}
      {value.length > limit && (
        <p role="alert">Forkort teksten med {value.length - limit} tegn.</p>
      )}
      <input type="hidden" name={name} value={value} />
    </fieldset>
  );
}
