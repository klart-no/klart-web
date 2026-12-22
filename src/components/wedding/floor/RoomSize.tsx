import type { Room } from "@/lib/floor";
import MetreInput from "./MetreInput";

// Room size in metres, and a list to pick a table or element without clicking the drawing.
export default function RoomSize({
  room,
  selectedId,
  onResize,
  onSelect,
}: {
  room: Room;
  selectedId: string;
  onResize: (field: Partial<Room>) => void;
  onSelect: (id: string) => void;
}) {
  return (
    <>
      <h3 className="font-semibold">Lokalet</h3>
      <div className="grid grid-cols-2 gap-3">
        <MetreInput
          label="Bredde (m)"
          min={4}
          max={60}
          value={room.width}
          onChange={(width) => onResize({ width })}
        />
        <MetreInput
          label="Dybde (m)"
          min={4}
          max={60}
          value={room.height}
          onChange={(height) => onResize({ height })}
        />
      </div>
      <label>
        Velg element
        <select value={selectedId} onChange={(e) => onSelect(e.target.value)}>
          <option value="">Velg på tegningen</option>
          {room.items.map((t) => (
            <option value={t.id} key={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
