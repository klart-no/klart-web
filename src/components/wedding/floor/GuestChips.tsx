import { useState } from "react";
import type { Person } from "@/lib/floor";

// Guests without a chair. Drag one to a chair, or tap it and then tap a chair.
export default function GuestChips({
  unseated,
  total,
  chosen,
  includePending,
  onChoose,
  onTogglePending,
  onSeatEveryone,
}: {
  unseated: Person[];
  total: number;
  chosen: string;
  includePending: boolean;
  onChoose: (id: string) => void;
  onTogglePending: (on: boolean) => void;
  onSeatEveryone: () => void;
}) {
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(30);
  const term = search.trim().toLocaleLowerCase("nb");
  const matches = unseated.filter((p) =>
    p.name.toLocaleLowerCase("nb").includes(term),
  );
  return (
    <div className="space-y-3">
      <h3 className="font-semibold">
        {unseated.length} av {total} uten plass
      </h3>
      <label className="choice text-sm">
        <input
          type="checkbox"
          className="mt-1 size-4 accent-navy-800"
          checked={includePending}
          onChange={(e) => onTogglePending(e.target.checked)}
        />
        <span>
          Ta med gjester som ikke har svart ennå
          <small className="block text-stone-500">
            Nyttig når dere vil planlegge før svarfristen. Vises i gult.
          </small>
        </span>
      </label>
      <button
        className="secondary w-full"
        disabled={!unseated.length}
        onClick={onSeatEveryone}
      >
        Plasser alle automatisk
      </button>
      <p className="text-sm">
        Automatisk plassering prioriterer husstander og bordgrupper. Hovedbordet
        fyller dere selv. Dra en gjest til en stol, eller trykk på gjesten og så
        på stolen.
      </p>
      {(total > 30 || search) && (
        <label>
          Søk blant gjester uten plass
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setLimit(30);
            }}
          />
          <span role="status" className="text-sm font-normal">
            {matches.length} treff
          </span>
        </label>
      )}
      <div className="flex max-h-72 flex-wrap gap-2 overflow-auto">
        {matches.slice(0, limit).map((p) => (
          <button
            key={p.id}
            className={
              "rounded-full px-3 py-2 text-sm aria-pressed:bg-navy-900 aria-pressed:text-white " +
              (p.pending ? "bg-amber-50 text-amber-900" : "bg-gold-100")
            }
            draggable
            onDragStart={(e) => e.dataTransfer.setData("text/plain", p.id)}
            aria-pressed={chosen === p.id}
            onClick={() => onChoose(chosen === p.id ? "" : p.id)}
          >
            {p.name}
          </button>
        ))}
      </div>
      {matches.length > limit && (
        <button className="minor" onClick={() => setLimit(limit + 30)}>
          Vis flere ({matches.length - limit} igjen)
        </button>
      )}
    </div>
  );
}
