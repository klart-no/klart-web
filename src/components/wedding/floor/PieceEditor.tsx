import { useState } from "react";
import { maxChairs, type Piece, type Person, type Room } from "@/lib/floor";
import MetreInput from "./MetreInput";

// Sidebar settings for the selected table or room element.
export default function PieceEditor({
  piece,
  room,
  roster,
  names,
  seated,
  onEdit,
  onCopy,
  onRemove,
  onSeat,
}: {
  piece: Piece;
  room: Room;
  roster: Person[];
  names: Map<string, string>;
  seated: Set<string>;
  onEdit: (field: Partial<Piece>) => void;
  onCopy: () => void;
  onRemove: () => void;
  onSeat: (index: number, personId: string) => void;
}) {
  const [assigning, setAssigning] = useState(false);
  const round = piece.kind === "round";
  function changeChairs(n: number) {
    const losing = piece.places.slice(n).filter((s) => names.has(s)).length;
    if (losing && !confirm(`${losing} gjester mister plassen. Fortsette?`))
      return;
    onEdit({
      places: Array.from({ length: n }, (_, i) => piece.places[i] || ""),
    });
  }
  return (
    <div className="space-y-3 rounded-xl bg-ivory p-3">
      {piece.kind === "rug" && (
        <label>
          Teppemønster
          <select
            value={piece.pattern || "plain"}
            onChange={(e) =>
              onEdit({ pattern: e.target.value as Piece["pattern"] })
            }
          >
            <option value="plain">Ensfarget</option>
            <option value="stripe">Striper</option>
            <option value="diamond">Ruter</option>
          </select>
        </label>
      )}
      <label>
        Navn
        <input
          maxLength={36}
          value={piece.label}
          onChange={(e) => onEdit({ label: e.target.value })}
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <MetreInput
          label={round ? "Diameter (m)" : "Bredde (m)"}
          value={piece.width}
          max={room.width}
          onChange={(width) =>
            onEdit(round ? { width, height: width } : { width })
          }
        />
        {!round && (
          <MetreInput
            label="Dybde (m)"
            value={piece.height}
            max={room.height}
            onChange={(height) => onEdit({ height })}
          />
        )}
      </div>
      <label>
        Drei · {piece.angle}°
        <input
          type="range"
          min={0}
          max={360}
          step={5}
          value={piece.angle}
          onChange={(e) => onEdit({ angle: Number(e.target.value) })}
        />
      </label>
      <div className="flex flex-wrap gap-3">
        <button
          className="minor"
          onClick={() => onEdit({ angle: (piece.angle + 90) % 360 })}
        >
          Drei 90°
        </button>
        <button className="minor" onClick={onCopy}>
          Kopier
        </button>
        <button className="minor" onClick={onRemove}>
          Fjern
        </button>
      </div>
      {piece.places.length > 0 && (
        <>
          <label>
            Antall stoler
            <select
              value={piece.places.length}
              onChange={(e) => changeChairs(Number(e.target.value))}
            >
              {Array.from({ length: maxChairs }, (_, i) => (
                <option key={i}>{i + 1}</option>
              ))}
            </select>
          </label>
          <details onToggle={(e) => setAssigning(e.currentTarget.open)}>
            <summary>Tildel plasser</summary>
            {assigning &&
              piece.places.map((s, i) => (
                <label key={i}>
                  Plass {i + 1}
                  <select
                    value={names.has(s) ? s : ""}
                    onChange={(e) => onSeat(i, e.target.value)}
                  >
                    <option value="">Ledig</option>
                    {roster.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                        {p.pending ? " (venter)" : ""}
                        {seated.has(p.id) && s !== p.id ? " (flytt)" : ""}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
          </details>
        </>
      )}
    </div>
  );
}
