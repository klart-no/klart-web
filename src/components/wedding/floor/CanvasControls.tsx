import { kinds, type Kind, type Room } from "@/lib/floor";

// Buttons above the drawing: add tables and room elements, and zoom.
export default function CanvasControls({
  room,
  zoom,
  onAdd,
  onZoom,
}: {
  room: Room;
  zoom: number;
  onAdd: (kind: Kind) => void;
  onZoom: (zoom: number) => void;
}) {
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(kinds) as Kind[]).map((k) => (
          <button
            key={k}
            className="secondary hover:bg-gold-100"
            onClick={() => onAdd(k)}
          >
            + {kinds[k]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>
          {room.width} × {room.height} m · Ett felt er 1 m² · Piler viser
          blikkretning · Delete fjerner valgt element
        </span>
        <div className="flex items-center gap-3">
          <button
            className="secondary"
            aria-label="Zoom ut"
            disabled={zoom === 1}
            onClick={() => onZoom(Math.max(1, zoom - 0.5))}
          >
            −
          </button>
          <button
            className="minor"
            aria-label="Tilpass kartet til skjermen"
            onClick={() => onZoom(1)}
          >
            {zoom === 1 ? "Hele kartet" : zoom * 100 + "% · Tilpass"}
          </button>
          <button
            className="secondary"
            aria-label="Zoom inn"
            disabled={zoom === 4}
            onClick={() => onZoom(Math.min(4, zoom + 0.5))}
          >
            +
          </button>
        </div>
      </div>
    </>
  );
}
