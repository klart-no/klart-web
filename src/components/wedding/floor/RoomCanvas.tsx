import { useRef } from "react";
import type { Piece, Room } from "@/lib/floor";
import PieceShape from "./PieceShape";

const toTenths = (n: number) => Math.round(n * 10) / 10;

type Props = {
  room: Room;
  zoom: number;
  selectedId: string;
  names: Map<string, string>;
  waiting: Set<string>;
  chosenPerson: string;
  onSelect: (id: string) => void;
  onMove: (t: Piece, x: number, y: number, record: boolean) => void;
  /** Called after a drag, with the room as it was before, so it can be undone. */
  onDragDone: (before: Room) => void;
  onSeat: (t: Piece, index: number, personId: string) => void;
  onRemove: (t: Piece) => void;
};

// The drawing of the room. 1 unit in the SVG is 1 metre.
export default function RoomCanvas(props: Props) {
  const { room, zoom, onSelect, onMove } = props;
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number; before: Room }>(
    null,
  );
  function toMetres(e: React.PointerEvent) {
    const m = svg.current!.getScreenCTM()!;
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  }
  function startDrag(t: Piece, e: React.PointerEvent) {
    const p = toMetres(e);
    onSelect(t.id);
    drag.current = { id: t.id, dx: p.x - t.x, dy: p.y - t.y, before: room };
    svg.current!.setPointerCapture(e.pointerId);
  }
  return (
    <div className="map-window max-h-[75vh] overflow-auto rounded-xl border-2 border-navy-700 bg-white">
      <svg
        ref={svg}
        style={{ width: zoom * 100 + "%", minWidth: 520 }}
        viewBox={"0 0 " + room.width + " " + room.height}
        aria-label="Plantegning"
        className="room-map select-none"
        onPointerMove={(e) => {
          const d = drag.current;
          const t = d && room.items.find((x) => x.id === d.id);
          if (!d || !t) return;
          const p = toMetres(e);
          onMove(t, toTenths(p.x - d.dx), toTenths(p.y - d.dy), false);
        }}
        onLostPointerCapture={() => {
          const d = drag.current;
          drag.current = null;
          if (d && room !== d.before) props.onDragDone(d.before);
        }}
      >
        <defs>
          <pattern id="grid" width="1" height="1" patternUnits="userSpaceOnUse">
            <path
              d="M0 1V0H1"
              stroke="#dbd8ce"
              strokeWidth=".025"
              fill="none"
            />
          </pattern>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="url(#grid)"
          onClick={() => onSelect("")}
        />
        {!room.items.length && (
          <text
            x="50%"
            y="50%"
            textAnchor="middle"
            fontSize={0.33 * (room.width / 16)}
            fill="#75602f"
          >
            Velg et bord eller et romelement ovenfor
          </text>
        )}
        {room.items.map((t) => (
          <PieceShape
            key={t.id}
            piece={t}
            selected={props.selectedId === t.id}
            names={props.names}
            waiting={props.waiting}
            chosenPerson={props.chosenPerson}
            onPointerDown={(e) => startDrag(t, e)}
            onSelect={() => onSelect(t.id)}
            onNudge={(dx, dy) =>
              onMove(t, toTenths(t.x + dx), toTenths(t.y + dy), true)
            }
            onRemove={() => props.onRemove(t)}
            onDeselect={() => onSelect("")}
            onSeat={(i, who) => props.onSeat(t, i, who)}
          />
        ))}
      </svg>
    </div>
  );
}
