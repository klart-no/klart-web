import type { Guest } from "./wedding";
export const kinds = {
  round: "Rundbord",
  long: "Langbord",
  top: "Hovedbord",
  stage: "Scene",
  floor: "Dansegulv",
  door: "Inngang",
  bar: "Bar",
  wall: "Vegg",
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
  places: string[];
};
export type Room = { width: number; height: number; items: Piece[] };
export const sizes: Record<Kind, [number, number, number]> = {
  round: [1.8, 1.8, 8],
  long: [3, 1, 8],
  top: [4, 1, 6],
  stage: [5, 2, 0],
  floor: [4, 4, 0],
  door: [1.5, 0.4, 0],
  bar: [3, 0.9, 0],
  wall: [3, 0.2, 0],
  dj: [2, 1, 0],
};
export function people(guests: Guest[]) {
  return guests.flatMap((g) =>
    Array.from({ length: g.attending || 0 }, (_, i) => ({
      id: g.id + "-" + i,
      house: g.id,
      name: g.guest_name + (g.attending! > 1 ? " · " + (i + 1) : ""),
    })),
  );
}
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
export function inside(t: Piece, r: Room) {
  const b = bounds(t);
  return {
    ...t,
    x: Math.max(b.x, Math.min(r.width - b.x, t.x)),
    y: Math.max(b.y, Math.min(r.height - b.y, t.y)),
  };
}
