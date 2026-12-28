import type { Guest } from "./wedding";

// Everything the seating plan knows about rooms, tables and seats.
// Pure functions only: no React, so they are easy to test.

export const kinds = {
  round: "Rundbord",
  long: "Langbord",
  top: "Hovedbord",
  stage: "Scene",
  floor: "Dansegulv",
  door: "Inngang",
  bar: "Bar",
  wall: "Vegg",
  rug: "Teppe",
  dj: "DJ",
};
export type Kind = keyof typeof kinds;
export type Piece = {
  id: string;
  kind: Kind;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  pattern?: "plain" | "stripe" | "diamond";
  places: string[];
};
export type Room = {
  width: number;
  height: number;
  items: Piece[];
  /** Also seat guests who have not replied yet. Saved with the plan. */
  includePending?: boolean;
};
/** One chair-sized person. Households with several seats become several people. */
export type Person = {
  id: string;
  house: string;
  name: string;
  pending: boolean;
  circle?: string;
};

export const maxChairs = 30;

// [width, depth, chairs] in metres for a new piece.
export const sizes: Record<Kind, [number, number, number]> = {
  round: [1.8, 1.8, 8],
  long: [3, 1, 8],
  top: [4, 1, 6],
  stage: [5, 2, 0],
  floor: [4, 4, 0],
  door: [1.5, 0.4, 0],
  bar: [3, 0.9, 0],
  wall: [3, 0.2, 0],
  rug: [4, 2, 0],
  dj: [2, 1, 0],
};

/**
 * Guests who need a chair. Confirmed guests get one chair per person coming.
 * With includePending, guests who have not replied get one per invited seat.
 * Guests who declined never get a chair.
 */
export function people(guests: Guest[], includePending = false): Person[] {
  return guests.flatMap((g) => {
    const pending = g.attending === null;
    const count = pending ? (includePending ? g.seats : 0) : g.attending!;
    return Array.from({ length: count }, (_, i) => ({
      id: g.id + "-" + (g.members?.[i]?.slot ?? i),
      house: g.id,
      circle: g.circle?.trim().toLowerCase(),
      name:
        g.members?.[i]?.name ||
        g.guest_name + (count > 1 ? " · " + (i + 1) : ""),
      pending,
    }));
  });
}

/** Seats that point to someone who no longer needs a chair (reply changed or guest deleted). */
export function staleSeats(room: Room, roster: Person[]) {
  const known = new Set(roster.map((p) => p.id));
  return room.items.reduce(
    (n, t) => n + t.places.filter((s) => s && !known.has(s)).length,
    0,
  );
}

/** Empties seats that point to people who no longer need a chair. */
export function clearStale(room: Room, roster: Person[]): Room {
  const known = new Set(roster.map((p) => p.id));
  return {
    ...room,
    items: room.items.map((t) => ({
      ...t,
      places: t.places.map((s) => (known.has(s) ? s : "")),
    })),
  };
}

/**
 * Seats everyone without a chair, keeping each household at one table when
 * it fits. The head table is left alone, since couples plan that by hand.
 */
export function autoSeat(room: Room, roster: Person[]): Room {
  const clean = clearStale(room, roster);
  const items = clean.items.map((t) => ({ ...t, places: [...t.places] }));
  const tables = items.filter((t) => t.places.length && t.kind !== "top");
  const seated = new Set(items.flatMap((t) => t.places));
  const households = new Map<string, Person[]>();
  for (const p of roster)
    if (!seated.has(p.id))
      households.set(p.house, [...(households.get(p.house) ?? []), p]);
  // Keep vacancy and group counts up to date instead of scanning every chair
  // during every sort comparison. Equal scores retain the room's table order.
  const circles = new Map(roster.map((p) => [p.id, p.circle]));
  const options = tables.map((table) => {
    const counts = new Map<string, number>();
    for (const id of table.places) {
      const circle = circles.get(id);
      if (circle) counts.set(circle, (counts.get(circle) ?? 0) + 1);
    }
    return { table, counts, free: table.places.filter((id) => !id).length };
  });
  const groups = [...households.values()].sort((a, b) => b.length - a.length);
  for (const group of groups) {
    const circle = group[0].circle;
    let best: (typeof options)[number] | undefined;
    let highest = -1;
    for (const option of options) {
      if (option.free < group.length) continue;
      const near = circle ? (option.counts.get(circle) ?? 0) : 0;
      if (
        !best ||
        near > highest ||
        (near === highest && option.free < best.free)
      ) {
        best = option;
        highest = near;
      }
    }
    const order = best ? [best] : [...options].sort((a, b) => b.free - a.free);
    let next = 0;
    for (const option of order) {
      const seats = option.table.places;
      for (let i = 0; i < seats.length && next < group.length; i++) {
        if (seats[i]) continue;
        const person = group[next++];
        seats[i] = person.id;
        option.free--;
        if (person.circle)
          option.counts.set(
            person.circle,
            (option.counts.get(person.circle) ?? 0) + 1,
          );
      }
      if (next === group.length) break;
    }
  }
  return { ...clean, items };
}

/** Where each chair sits relative to the centre of its table. */
export function seats(t: Piece) {
  return t.places.map((id, i) => {
    if (t.kind === "round") {
      const angle = (i * 360) / t.places.length;
      const rad = (angle * Math.PI) / 180;
      return {
        x: (t.width / 2 + 0.35) * Math.sin(rad),
        y: -(t.height / 2 + 0.35) * Math.cos(rad),
        angle,
        id,
      };
    }
    const first =
      t.kind === "top" ? t.places.length : Math.ceil(t.places.length / 2);
    const above = i < first;
    const count = above ? first : t.places.length - first;
    return {
      x: (((above ? i : i - first) + 0.5) / count - 0.5) * t.width,
      y: (above ? -1 : 1) * (t.height / 2 + 0.36),
      angle: above ? 0 : 180,
      id,
    };
  });
}

/** Half the width and depth a piece takes up once rotated, chairs included. */
export function bounds(t: Piece) {
  const a = (t.angle * Math.PI) / 180;
  const c = Math.abs(Math.cos(a)),
    s = Math.abs(Math.sin(a));
  const pad = t.places.length ? 0.66 : 0;
  return {
    x: (t.width * c + t.height * s) / 2 + pad,
    y: (t.width * s + t.height * c) / 2 + pad,
  };
}

/** Moves a piece back inside the room walls if it is outside. */
export function inside(t: Piece, r: Room) {
  const b = bounds(t);
  return {
    ...t,
    x: Math.max(b.x, Math.min(r.width - b.x, t.x)),
    y: Math.max(b.y, Math.min(r.height - b.y, t.y)),
  };
}

/** False when a piece (with chairs) is bigger than the room itself. */
export function fitsInRoom(t: Piece, r: Room) {
  const b = bounds(t);
  return b.x * 2 <= r.width && b.y * 2 <= r.height;
}

/** Puts a new piece in the middle, or in the first free spot if the middle is taken. */
export function findSpace(piece: Piece, room: Room) {
  const start = inside(piece, room);
  if (!room.items.some((t) => collides(t, start))) return start;
  for (let y = 1; y < room.height; y += 1)
    for (let x = 1; x < room.width; x += 1) {
      const test = inside({ ...piece, x, y }, room);
      if (!room.items.some((t) => collides(t, test))) return test;
    }
  return start;
}

export function collides(a: Piece, b: Piece, margin = 0) {
  if (a.kind === "rug" || b.kind === "rug") return false;
  return (
    Math.abs(a.x - b.x) < bounds(a).x + bounds(b).x - margin &&
    Math.abs(a.y - b.y) < bounds(a).y + bounds(b).y - margin
  );
}

// ---- Room edits. Each returns a new room and never changes the old one. ----

export function editPiece(room: Room, id: string, field: Partial<Piece>) {
  return {
    ...room,
    items: room.items.map((x) =>
      x.id === id ? inside({ ...x, ...field }, room) : x,
    ),
  };
}

export function resizeRoom(room: Room, field: Partial<Room>): Room {
  const r = { ...room, ...field };
  return { ...r, items: r.items.map((t) => inside(t, r)) };
}

/** Adds a new table or element (or a copy of one) in a free spot. */
export function addPiece(room: Room, kind: Kind, copy?: Piece) {
  const [width, height, chairs] = sizes[kind];
  const number = room.items.filter((t) => t.kind === kind).length + 1;
  const piece = findSpace(
    {
      width,
      height,
      kind,
      angle: 0,
      ...copy,
      label: kinds[kind] + " " + number,
      places: Array(copy?.places.length ?? chairs).fill(""),
      id: crypto.randomUUID(),
      x: room.width / 2,
      y: kind === "stage" ? height / 2 : room.height / 2,
    },
    room,
  );
  return { room: { ...room, items: [...room.items, piece] }, id: piece.id };
}

/** Puts a person on a chair, and takes them off any chair they had before. */
export function seatPerson(
  room: Room,
  tableId: string,
  index: number,
  personId: string,
): Room {
  return {
    ...room,
    items: room.items.map((x) => ({
      ...x,
      places: x.places.map((old, j) =>
        x.id === tableId && index === j
          ? personId
          : old === personId
            ? ""
            : old,
      ),
    })),
  };
}

// Clamp a shared displacement once so a wall never squeezes the selection together.
export function translateGroup(
  room: Room,
  ids: string[],
  dx: number,
  dy: number,
): Room {
  const selected = new Set(ids);
  for (const t of room.items) {
    if (!selected.has(t.id)) continue;
    if (!fitsInRoom(t, room)) return room;
    const b = bounds(t);
    dx = Math.max(b.x - t.x, Math.min(dx, room.width - t.x - b.x));
    dy = Math.max(b.y - t.y, Math.min(dy, room.height - t.y - b.y));
  }
  return {
    ...room,
    items: room.items.map((t) =>
      selected.has(t.id) ? { ...t, x: t.x + dx, y: t.y + dy } : t,
    ),
  };
}
