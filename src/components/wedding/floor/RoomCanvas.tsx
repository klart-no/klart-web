import { useRef, useState } from "react";
import type { Piece, Room } from "@/lib/floor";
import PieceShape from "./PieceShape";

const toTenths = (n: number) => Math.round(n * 10) / 10;

type Props = {
  room: Room;
  zoom: number;
  selectedId: string;
  onTranslate: (
    room: Room,
    ids: string[],
    dx: number,
    dy: number,
    record: boolean,
  ) => void;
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
  const [multi, toggle] = useState(false);
  const [marked, mark] = useState<string[]>([]);
  const selection = marked.filter((id) => room.items.some((t) => t.id === id));
  function select(id: string) {
    mark([]);
    onSelect(id);
  }
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{
    ids: string[];
    id: string;
    dx: number;
    dy: number;
    before: Room;
  }>(null);
  function toMetres(e: React.PointerEvent) {
    const m = svg.current!.getScreenCTM()!;
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  }
  function startDrag(t: Piece, e: React.PointerEvent) {
    const p = toMetres(e);
    if (e.shiftKey || (multi && !selection.includes(t.id))) {
      mark(
        selection.includes(t.id)
          ? selection.filter((id) => id !== t.id)
          : [...selection, t.id],
      );
      onSelect("");
      return;
    }
    const ids = selection.includes(t.id) ? selection : [t.id];
    if (!selection.includes(t.id)) select(t.id);
    drag.current = {
      ids,
      id: t.id,
      dx: p.x - t.x,
      dy: p.y - t.y,
      before: room,
    };
    svg.current!.setPointerCapture(e.pointerId);
  }
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm print:hidden">
        <button
          className="secondary"
          onClick={() => {
            toggle(!multi);
            select("");
          }}
          aria-pressed={multi}
        >
          {multi ? "Avslutt markering" : "Marker flere"}
        </button>
        <button
          className="minor"
          onClick={() => {
            mark(room.items.map((t) => t.id));
            onSelect("");
          }}
        >
          Marker alle
        </button>
        {!!selection.length && (
          <button className="minor" onClick={() => select("")}>
            Fjern markering ({selection.length})
          </button>
        )}
        <p>
          {multi
            ? "Trykk på flere elementer og dra i et markert element. Shift + klikk veksler markering."
            : "Velg et element for å endre mål eller rotasjon. Hold Shift for å merke flere."}
        </p>
      </div>
      <div className="map-window max-h-[75vh] overflow-auto rounded-xl border-2 border-navy-700 bg-white">
        <svg
          ref={svg}
          style={{ width: zoom * 100 + "%" }}
          viewBox={"0 0 " + room.width + " " + room.height}
          aria-label="Plantegning"
          className="room-map select-none"
          onPointerMove={(e) => {
            const d = drag.current;
            const t = d && room.items.find((x) => x.id === d.id);
            if (!d || !t) return;
            const p = toMetres(e);
            if (d.ids.length > 1) {
              const origin = d.before.items.find((x) => x.id === d.id)!;
              props.onTranslate(
                d.before,
                d.ids,
                toTenths(p.x - d.dx - origin.x),
                toTenths(p.y - d.dy - origin.y),
                false,
              );
              return;
            }
            const x = toTenths(p.x - d.dx),
              y = toTenths(p.y - d.dy);
            if (x !== t.x || y !== t.y) onMove(t, x, y, false);
          }}
          onLostPointerCapture={() => {
            const d = drag.current;
            drag.current = null;
            if (d && room !== d.before) props.onDragDone(d.before);
          }}
        >
          <defs>
            <pattern
              id="stripe"
              width=".25"
              height=".25"
              patternUnits="userSpaceOnUse"
            >
              <rect width=".25" height=".25" fill="#efdbcf" />
              <path d="M0 0H.25" stroke="#b97968" strokeWidth=".08" />
            </pattern>
            <pattern
              id="diamond"
              width=".5"
              height=".5"
              patternUnits="userSpaceOnUse"
            >
              <rect width=".5" height=".5" fill="#e8d3c6" />
              <path
                d="M.25 0L.5 .25 .25 .5 0 .25Z"
                stroke="#bc8472"
                fill="none"
                strokeWidth=".03"
              />
            </pattern>
            <pattern
              id="grid"
              width="1"
              height="1"
              patternUnits="userSpaceOnUse"
            >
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
            onClick={() => select("")}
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
          {[...room.items]
            .sort((a, b) => Number(b.kind === "rug") - Number(a.kind === "rug"))
            .map((t) => (
              <PieceShape
                key={t.id}
                piece={t}
                selected={selection.includes(t.id) || props.selectedId === t.id}
                names={props.names}
                waiting={props.waiting}
                chosenPerson={props.chosenPerson}
                onPointerDown={(e) => startDrag(t, e)}
                onSelect={() => {
                  if (!selection.includes(t.id)) select(t.id);
                }}
                onNudge={(dx, dy) =>
                  selection.includes(t.id)
                    ? props.onTranslate(room, selection, dx, dy, true)
                    : onMove(t, toTenths(t.x + dx), toTenths(t.y + dy), true)
                }
                onRemove={() => props.onRemove(t)}
                onDeselect={() => select("")}
                onSeat={(i, who) => props.onSeat(t, i, who)}
              />
            ))}
        </svg>
      </div>
    </>
  );
}
