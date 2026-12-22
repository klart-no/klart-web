import { useRef, useState, useEffect } from "react";
import {
  type Room,
  type Piece,
  type Kind,
  people,
  seats,
  kinds,
  sizes,
  inside,
  bounds,
} from "@/lib/floor";
import type { Wedding, Guest } from "@/lib/wedding";
const initial: Room = { width: 16, height: 12, items: [] };
const snap = (n: number) => Math.round(n * 10) / 10;
function Dimension({
  label,
  value,
  max,
  onChange,
  min = 0.2,
}: {
  label: string;
  value: number;
  max: number;
  min?: number;
  onChange: (n: number) => void;
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step=".1"
        key={value}
        defaultValue={snap(value)}
        onBlur={(e) => {
          const n = e.target.valueAsNumber;
          if (n >= min && n <= max) onChange(snap(n));
          else e.target.value = String(snap(value));
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
    </label>
  );
}
export default function Floor({
  w,
  guests,
  save,
  busy,
  dirty,
}: {
  w: Wedding;
  guests: Guest[];
  save: (w: Wedding) => Promise<boolean>;
  busy: boolean;
  dirty: (v: boolean) => void;
}) {
  const [room, setRoom] = useState<Room>(w.seating || initial);
  const [id, pick] = useState(""),
    [pending, assign] = useState(""),
    [zoom, setZoom] = useState(1);
  const [message, tell] = useState("");
  const [undo, remember] = useState<Room[]>([]);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{
    id: string;
    dx: number;
    dy: number;
    before: Room;
  } | null>(null);
  const current = room.items.find((t) => t.id === id);
  const roster = people(guests);
  const names = new Map(roster.map((p) => [p.id, p.name]));
  const placed = new Set(room.items.flatMap((t) => t.places));
  const free = roster.filter((p) => !placed.has(p.id));
  const changed =
    room !== w.seating && room !== initial && message !== "Lagret";
  useEffect(() => {
    dirty(changed);
    if (!changed) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, changed]);
  function apply(next: Room, record = true) {
    if (record) remember((old) => [...old.slice(-29), room]);
    setRoom(next);
    tell("");
  }
  function edit(t: Piece, field: Partial<Piece>, record = true) {
    const next = inside({ ...t, ...field }, room);
    apply(
      { ...room, items: room.items.map((x) => (x.id === t.id ? next : x)) },
      record,
    );
  }
  function resize(field: Partial<Room>) {
    const r = { ...room, ...field };
    apply({ ...r, items: r.items.map((t) => inside(t, r)) });
  }
  function add(kind: Kind, copy?: Piece) {
    const [width, height, count] = sizes[kind];
    const label =
      kinds[kind] +
      " " +
      (room.items.filter((t) => t.kind === kind).length + 1);
    const piece: Piece = {
      width,
      height,
      kind,
      angle: 0,
      ...copy,
      label,
      places: Array(copy?.places.length ?? count).fill(""),
      id: crypto.randomUUID(),
      x: room.width / 2,
      y: kind === "stage" ? height / 2 : room.height / 2,
    };
    let next = inside(piece, room);
    const collides = (a: Piece, b: Piece) =>
      Math.abs(a.x - b.x) < bounds(a).x + bounds(b).x &&
      Math.abs(a.y - b.y) < bounds(a).y + bounds(b).y;
    if (room.items.some((t) => collides(t, next))) {
      outer: for (let y = 1; y < room.height; y += 1)
        for (let x = 1; x < room.width; x += 1) {
          const test = inside({ ...piece, x, y }, room);
          if (!room.items.some((t) => collides(t, test))) {
            next = test;
            break outer;
          }
        }
    }
    apply({ ...room, items: [...room.items, next] });
    pick(piece.id);
  }
  function seat(t: Piece, i: number, who: string) {
    if (who && !names.has(who)) return;
    apply({
      ...room,
      items: room.items.map((x) => ({
        ...x,
        places: x.places.map((old, j) =>
          x.id === t.id && i === j ? who : old === who ? "" : old,
        ),
      })),
    });
    assign("");
    pick(t.id);
  }
  function point(e: React.PointerEvent) {
    const m = svg.current!.getScreenCTM()!;
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  }
  const out = room.items.some(
    (t) => bounds(t).x * 2 > room.width || bounds(t).y * 2 > room.height,
  );
  const overlap = room.items.some((t, i) =>
    room.items
      .slice(i + 1)
      .some(
        (x) =>
          Math.abs(x.x - t.x) < bounds(x).x + bounds(t).x - 0.03 &&
          Math.abs(x.y - t.y) < bounds(x).y + bounds(t).y - 0.03,
      ),
  );
  const tables = room.items.filter((t) => t.places.length);
  const units = room.width / 16;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <h2 className="mr-auto text-3xl">Bordplan</h2>
        <span role="status">
          {message || (changed ? "Ulagrede endringer" : "")}
        </span>
        <button
          className="minor"
          disabled={!undo.length || busy}
          onClick={() => {
            apply(undo[undo.length - 1], false);
            remember(undo.slice(0, -1));
            pick("");
          }}
        >
          Angre
        </button>
        <button className="minor" onClick={() => window.print()}>
          Skriv ut
        </button>
        <button
          className="primary"
          disabled={busy || out}
          onClick={async () => {
            const cleaned = {
              ...room,
              items: room.items.map((t) => ({
                ...t,
                places: t.places.map((s) => (names.has(s) ? s : "")),
              })),
            };
            if (await save({ ...w, seating: cleaned })) {
              setRoom(cleaned);
              tell("Lagret");
            }
          }}
        >
          Lagre bordplan
        </button>
      </div>
      <fieldset
        disabled={busy}
        className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_330px]"
      >
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(kinds) as Kind[]).map((k) => (
              <button
                key={k}
                className="secondary hover:bg-gold-100"
                onClick={() => add(k)}
              >
                + {kinds[k]}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              {room.width} × {room.height} m · Ett felt er 1 m² · Piler viser
              blikkretning
            </span>
            <div className="flex items-center gap-3">
              <button
                className="secondary"
                onClick={() => setZoom(Math.max(1, zoom - 0.5))}
              >
                −
              </button>
              {zoom * 100}%
              <button
                className="secondary"
                onClick={() => setZoom(Math.min(4, zoom + 0.5))}
              >
                +
              </button>
            </div>
          </div>
          <div className="print-sheet">
            <div className="map-window max-h-[75vh] overflow-auto rounded-xl border-2 border-navy-700 bg-white">
              <svg
                ref={svg}
                style={{ width: zoom * 100 + "%", minWidth: 520 }}
                viewBox={"0 0 " + room.width + " " + room.height}
                aria-label="Plantegning"
                className="room-map select-none"
                onPointerMove={(e) => {
                  const d = drag.current;
                  if (!d) return;
                  const t = room.items.find((x) => x.id === d.id);
                  if (!t) return;
                  const p = point(e);
                  edit(t, { x: snap(p.x - d.dx), y: snap(p.y - d.dy) }, false);
                }}
                onLostPointerCapture={() => {
                  const d = drag.current;
                  drag.current = null;
                  if (d && room !== d.before)
                    remember((old) => [...old.slice(-29), d.before]);
                }}
              >
                <defs>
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
                  onClick={() => pick("")}
                />
                {!room.items.length && (
                  <text
                    x="50%"
                    y="50%"
                    textAnchor="middle"
                    fontSize={0.33 * units}
                    fill="#75602f"
                  >
                    Velg et bord eller et romelement ovenfor
                  </text>
                )}
                {room.items.map((t) => {
                  const table = t.places.length > 0;
                  const dark =
                    t.kind === "stage" || t.kind === "dj" || t.kind === "bar";
                  return (
                    <g
                      key={t.id}
                      transform={`translate(${t.x} ${t.y}) rotate(${t.angle})`}
                    >
                      <g
                        role="button"
                        aria-label={t.label}
                        tabIndex={0}
                        style={{ touchAction: "none", cursor: "move" }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          const p = point(e);
                          pick(t.id);
                          drag.current = {
                            id: t.id,
                            dx: p.x - t.x,
                            dy: p.y - t.y,
                            before: room,
                          };
                          svg.current!.setPointerCapture(e.pointerId);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            pick(t.id);
                            return;
                          }
                          const deltas: Record<string, number[]> = {
                            ArrowUp: [0, -0.1],
                            ArrowDown: [0, 0.1],
                            ArrowLeft: [-0.1, 0],
                            ArrowRight: [0.1, 0],
                          };
                          const delta = deltas[e.key];
                          if (delta) {
                            e.preventDefault();
                            pick(t.id);
                            edit(t, {
                              x: snap(t.x + delta[0]),
                              y: snap(t.y + delta[1]),
                            });
                          }
                        }}
                      >
                        <rect
                          x={-t.width / 2}
                          y={-t.height / 2}
                          width={t.width}
                          height={t.height}
                          rx={t.kind === "round" ? t.width / 2 : 0.09}
                          fill={
                            dark ? "#13213a" : table ? "#f5e9cf" : "#dce7df"
                          }
                          stroke={id === t.id ? "#b28230" : "#697482"}
                          strokeWidth={id === t.id ? 0.07 : 0.025}
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fill={dark ? "white" : "#122137"}
                          fontSize={Math.min(
                            0.28,
                            (t.width * 1.57) / Math.max(5, t.label.length),
                            t.height * 0.57,
                          )}
                          pointerEvents="none"
                          transform={
                            t.angle > 90 && t.angle < 270
                              ? "rotate(180)"
                              : undefined
                          }
                        >
                          {t.label}
                        </text>
                        {t.kind === "stage" && (
                          <text
                            y={t.height / 2 - 0.12}
                            fill="#e8d8b0"
                            textAnchor="middle"
                            fontSize=".25"
                            pointerEvents="none"
                          >
                            ▼
                          </text>
                        )}
                      </g>
                      {seats(t).map((s, i) => (
                        <g
                          key={i}
                          transform={`translate(${s.x} ${s.y})`}
                          role="button"
                          aria-label={t.label + " plass " + (i + 1)}
                          tabIndex={0}
                          style={{ cursor: "pointer" }}
                          onClick={() =>
                            pending ? seat(t, i, pending) : pick(t.id)
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              if (pending) seat(t, i, pending);
                              else pick(t.id);
                            }
                          }}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault();
                            const who = e.dataTransfer.getData("text/plain");
                            if (who) seat(t, i, who);
                          }}
                        >
                          <title>{names.get(s.id) || "Ledig plass"}</title>
                          <circle
                            r=".228"
                            fill={names.has(s.id) ? "#204f4b" : "#fff"}
                            stroke="#294556"
                            strokeWidth=".025"
                          />
                          <path
                            d="M-.09 .16 L.09 .16 L0 .30Z"
                            fill="#bd882d"
                            transform={`rotate(${s.angle})`}
                            pointerEvents="none"
                          />
                          <text
                            fontSize=".21"
                            fill={names.has(s.id) ? "white" : "#13213a"}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            transform={`rotate(${-t.angle})`}
                            pointerEvents="none"
                          >
                            {i + 1}
                          </text>
                        </g>
                      ))}
                    </g>
                  );
                })}
              </svg>
            </div>
            <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {tables.map((t) => (
                <div
                  className="rounded-xl bg-white p-4 break-inside-avoid"
                  key={t.id}
                >
                  <strong>{t.label}</strong>
                  {t.places.map((p, i) => (
                    <p key={i}>
                      {i + 1}. {names.get(p) || "Ledig"}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </div>
          {(out || overlap) && (
            <p role="status" className="rounded-lg bg-gold-100 p-3">
              {out
                ? "Et element er større enn rommet. Endre mål før lagring."
                : "Sjekk avstanden mellom elementene. Noen kan overlappe."}
            </p>
          )}
        </div>
        <aside className="panel min-w-0 space-y-4">
          <h3 className="font-semibold">Lokalet</h3>
          <div className="grid grid-cols-2 gap-3">
            <Dimension
              label="Bredde (m)"
              min={4}
              max={60}
              value={room.width}
              onChange={(width) => resize({ width })}
            />
            <Dimension
              label="Dybde (m)"
              min={4}
              max={60}
              value={room.height}
              onChange={(height) => resize({ height })}
            />
          </div>
          <label>
            Velg element
            <select value={id} onChange={(e) => pick(e.target.value)}>
              <option value="">Velg på tegningen</option>
              {room.items.map((t) => (
                <option value={t.id} key={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          {current && (
            <div key={id} className="space-y-3 rounded-xl bg-ivory p-3">
              <label>
                Navn
                <input
                  maxLength={36}
                  value={current.label}
                  onChange={(e) => edit(current, { label: e.target.value })}
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <Dimension
                  label={
                    current.kind === "round" ? "Diameter (m)" : "Bredde (m)"
                  }
                  value={current.width}
                  max={room.width}
                  onChange={(width) =>
                    edit(
                      current,
                      current.kind === "round"
                        ? { width, height: width }
                        : { width },
                    )
                  }
                />
                {current.kind !== "round" && (
                  <Dimension
                    label="Dybde (m)"
                    value={current.height}
                    max={room.height}
                    onChange={(height) => edit(current, { height })}
                  />
                )}
              </div>
              <label>
                Drei · {current.angle}°
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={5}
                  value={current.angle}
                  onChange={(e) =>
                    edit(current, { angle: Number(e.target.value) })
                  }
                />
              </label>
              <div className="flex flex-wrap gap-3">
                <button
                  className="minor"
                  onClick={() =>
                    edit(current, { angle: (current.angle + 90) % 360 })
                  }
                >
                  Drei 90°
                </button>
                <button
                  className="minor"
                  onClick={() => add(current.kind, current)}
                >
                  Kopier
                </button>
                <button
                  className="minor"
                  onClick={() => {
                    apply({
                      ...room,
                      items: room.items.filter((t) => t.id !== id),
                    });
                    pick("");
                  }}
                >
                  Fjern
                </button>
              </div>
              {!!current.places.length && (
                <>
                  <label>
                    Antall stoler
                    <select
                      value={current.places.length}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        if (
                          current.places.slice(n).some(Boolean) &&
                          !confirm("Frigjøre gjestene på plassene som fjernes?")
                        )
                          return;
                        edit(current, {
                          places: Array.from(
                            { length: n },
                            (_, i) => current.places[i] || "",
                          ),
                        });
                      }}
                    >
                      {Array.from({ length: 20 }, (_, i) => (
                        <option key={i}>{i + 1}</option>
                      ))}
                    </select>
                  </label>
                  <details>
                    <summary>Tildel plasser</summary>
                    {current.places.map((s, i) => (
                      <label key={i}>
                        Plass {i + 1}
                        <select
                          value={names.has(s) ? s : ""}
                          onChange={(e) => seat(current, i, e.target.value)}
                        >
                          <option value="">Ledig</option>
                          {roster.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                              {placed.has(p.id) && s !== p.id ? " (flytt)" : ""}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </details>
                </>
              )}
            </div>
          )}
          <h3 className="font-semibold">
            {free.length} av {roster.length} uten plass
          </h3>
          <p className="text-sm">
            Dra en bekreftet gjest til en stol, eller velg gjesten og trykk på
            stolen. Flytt bord direkte på tegningen. Hovedbord har stoler på én
            side.
          </p>
          <div className="flex max-h-72 flex-wrap gap-2 overflow-auto">
            {free.map((p) => (
              <button
                key={p.id}
                className="rounded-full bg-gold-100 px-3 py-2 text-sm aria-pressed:bg-navy-900 aria-pressed:text-white"
                draggable
                onDragStart={(e) => e.dataTransfer.setData("text/plain", p.id)}
                aria-pressed={pending === p.id}
                onClick={() => assign(pending === p.id ? "" : p.id)}
              >
                {p.name}
              </button>
            ))}
          </div>
        </aside>
      </fieldset>
    </div>
  );
}
