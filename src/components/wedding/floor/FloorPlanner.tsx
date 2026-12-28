import { useEffect, useState, useMemo, useRef } from "react";
import * as plan from "@/lib/floor";
import type { Room, Piece } from "@/lib/floor";
import type { Wedding, Guest } from "@/lib/wedding";
import FloorToolbar from "./FloorToolbar";
import CanvasControls from "./CanvasControls";
import RoomCanvas from "./RoomCanvas";
import TableList from "./TableList";
import PlanWarnings from "./PlanWarnings";
import RoomSize from "./RoomSize";
import PieceEditor from "./PieceEditor";
import GuestChips from "./GuestChips";

const emptyRoom: Room = { width: 16, height: 12, items: [] };
const undoLimit = 30;

type Props = {
  wedding: Wedding;
  guests: Guest[];
  save: (w: Wedding) => Promise<boolean>;
  busy: boolean;
  /** Tells the page whether there are unsaved changes. */
  onDirty: (dirty: boolean) => void;
};

// The seating plan ("Bordplan"). Holds the room and ties the parts together.
// The rules for changing a room live in src/lib/floor.ts.
export default function FloorPlanner(props: Props) {
  const { wedding, guests, busy, onDirty } = props;
  const [room, setRoom] = useState<Room>(wedding.seating || emptyRoom);
  const [selectedId, setSelectedId] = useState("");
  const [chosenPerson, setChosenPerson] = useState("");
  const [zoom, setZoom] = useState(1);
  const [status, setStatus] = useState("");
  const [history, setHistory] = useState<Room[]>([]);

  const drawing = useRef<HTMLDivElement>(null);
  const { roster, names, waiting } = useMemo(() => {
    const roster = plan.people(guests, room.includePending);
    const names = new Map(roster.map((p) => [p.id, p.name]));
    const waiting = new Set(roster.filter((p) => p.pending).map((p) => p.id));
    return { roster, names, waiting };
  }, [guests, room.includePending]);
  const seated = new Set(room.items.flatMap((t) => t.places));
  const unseated = roster.filter((p) => !seated.has(p.id));
  const selected = room.items.find((t) => t.id === selectedId);
  const tooBig = room.items.some((t) => !plan.fitsInRoom(t, room));
  const overlap = room.items.some((t, i) =>
    room.items.slice(i + 1).some((x) => plan.collides(x, t, 0.03)),
  );
  const changed =
    room !== wedding.seating && room !== emptyRoom && status !== "Lagret";

  useEffect(() => {
    onDirty(changed);
    if (!changed) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [onDirty, changed]);

  function remember(before: Room) {
    setHistory((old) => [...old.slice(1 - undoLimit), before]);
  }
  function apply(next: Room, record = true) {
    if (record) remember(room);
    setRoom(next);
    setStatus("");
  }
  function undo() {
    apply(history[history.length - 1], false);
    setHistory(history.slice(0, -1));
    setSelectedId("");
  }
  function edit(t: Piece, field: Partial<Piece>, record = true) {
    apply(plan.editPiece(room, t.id, field), record);
  }
  function add(kind: Piece["kind"], copy?: Piece) {
    const result = plan.addPiece(room, kind, copy);
    apply(result.room);
    setSelectedId(result.id);
  }
  function remove(t: Piece) {
    const lose = t.places.filter((s) => names.has(s)).length;
    if (lose && !confirm(`Fjerne ${t.label}? ${lose} gjester mister plassen.`))
      return;
    apply({ ...room, items: room.items.filter((x) => x.id !== t.id) });
    setSelectedId("");
  }
  function seat(t: Piece, index: number, personId: string) {
    if (personId && !names.has(personId)) return;
    apply(plan.seatPerson(room, t.id, index, personId));
    setChosenPerson("");
    setSelectedId(t.id);
  }
  function seatEveryone() {
    const next = plan.autoSeat(room, roster);
    apply(next);
    const nowSeated = new Set(next.items.flatMap((t) => t.places));
    const left = roster.filter((p) => !nowSeated.has(p.id)).length;
    setStatus(
      left
        ? `${left} gjester fikk ikke plass. Legg til flere bord eller stoler.`
        : "Alle har fått plass",
    );
  }
  async function savePlan() {
    const cleaned = plan.clearStale(room, roster);
    if (await props.save({ ...wedding, seating: cleaned })) {
      setRoom(cleaned);
      setStatus("Lagret");
    }
  }

  return (
    <div className="space-y-4">
      <FloorToolbar
        status={status || (changed ? "Ulagrede endringer" : "")}
        busy={busy}
        canUndo={history.length > 0}
        canSave={!tooBig}
        onUndo={undo}
        onSave={savePlan}
      />
      <fieldset
        disabled={busy}
        className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_330px]"
      >
        <div className="min-w-0 space-y-3">
          <CanvasControls
            room={room}
            zoom={zoom}
            onAdd={add}
            onZoom={setZoom}
          />
          <div className="print-sheet scroll-mt-4" ref={drawing}>
            {chosenPerson && names.has(chosenPerson) && (
              <p
                className="mb-2 rounded-lg bg-gold-100 p-3 text-sm print:hidden"
                role="status"
              >
                Velg stol til {names.get(chosenPerson)}.{" "}
                <button
                  className="underline"
                  onClick={() => setChosenPerson("")}
                >
                  Avbryt
                </button>
              </p>
            )}
            <RoomCanvas
              room={room}
              zoom={zoom}
              selectedId={selectedId}
              names={names}
              waiting={waiting}
              chosenPerson={chosenPerson}
              onSelect={setSelectedId}
              onMove={(t, x, y, record) => edit(t, { x, y }, record)}
              onTranslate={(before, ids, dx, dy, record) =>
                apply(plan.translateGroup(before, ids, dx, dy), record)
              }
              onDragDone={remember}
              onSeat={seat}
              onRemove={remove}
            />
            <TableList room={room} names={names} waiting={waiting} />
          </div>
          <PlanWarnings
            tooBig={tooBig}
            overlap={overlap}
            stale={plan.staleSeats(room, roster)}
          />
        </div>
        <aside className="panel min-w-0 space-y-4">
          <RoomSize
            room={room}
            selectedId={selectedId}
            onResize={(field) => apply(plan.resizeRoom(room, field))}
            onSelect={setSelectedId}
          />
          {selected && (
            <PieceEditor
              key={selected.id}
              piece={selected}
              room={room}
              roster={roster}
              names={names}
              seated={seated}
              onEdit={(field) => edit(selected, field)}
              onCopy={() => add(selected.kind, selected)}
              onRemove={() => remove(selected)}
              onSeat={(i, who) => seat(selected, i, who)}
            />
          )}
          <GuestChips
            unseated={unseated}
            total={roster.length}
            chosen={chosenPerson}
            includePending={!!room.includePending}
            onChoose={(id) => {
              setChosenPerson(id);
              if (id && window.innerWidth < 1280)
                drawing.current?.scrollIntoView({ block: "start" });
            }}
            onTogglePending={(on) => apply({ ...room, includePending: on })}
            onSeatEveryone={seatEveryone}
          />
        </aside>
      </fieldset>
    </div>
  );
}
