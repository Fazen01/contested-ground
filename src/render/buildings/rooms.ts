import type { Building, Rng } from '../../shared/index.ts';
import type { Rect } from './houses.ts';
import type { P, Shape, Stuff } from './shape.ts';
import { STUFF } from './shape.ts';

type World = (x: number, h: number, y: number) => P;
/** One thing in a room. wide: along the wall, deep: away from it. draw: u = along, v = away from the wall, both from its middle. */
interface Piece { wide: number; deep: number; draw: (put: Put) => void }
type Put = (u: number, v: number, h: number, wide: number, high: number, deep: number, stuff: Stuff) => void;

const bed = (double: boolean): Piece => {
  const w = double ? 1.45 : 0.95;
  return { wide: w, deep: 2.0, draw: (put) => {
    put(0, 0, 0.1, w, 0.24, 1.96, STUFF.wood);
    put(0, 0.02, 0.34, w - 0.06, 0.16, 1.86, STUFF.cloth);
    put(0, 0.28, 0.42, w + 0.02, 0.11, 1.36, STUFF.rug);
    for (const u of double ? [-0.34, 0.34] : [0]) put(u, -0.72, 0.5, 0.56, 0.12, 0.36, STUFF.cloth);
    put(0, -0.97, 0, w, 1.0, 0.06, STUFF.wood);
    put(0, 0.97, 0, w, 0.62, 0.05, STUFF.wood);
  } };
};
/** Taller than the cut, so it has a shelf just below it. */
const wardrobe: Piece = { wide: 1.35, deep: 0.56, draw: (put) => { put(0, 0, 0, 1.35, 1.95, 0.56, STUFF.wood); put(0, 0, 1.68, 1.29, 0.03, 0.5, STUFF.planks); } };
const chest: Piece = { wide: 0.95, deep: 0.5, draw: (put) => { put(0, 0, 0, 0.95, 0.5, 0.5, STUFF.wood); put(0, 0, 0.5, 1.0, 0.04, 0.54, STUFF.planks); } };
const dresser: Piece = { wide: 1.3, deep: 0.5, draw: (put) => {
  put(0, 0, 0, 1.3, 0.9, 0.5, STUFF.wood);
  put(0, 0, 0.9, 1.36, 0.035, 0.54, STUFF.planks);
  for (const [u, s] of [[-0.4, 0.09], [-0.12, 0.06], [0.33, 0.1]] as const) put(u, 0.02, 0.935, s * 2, s * 1.4, s * 2, STUFF.cloth);
} };
const stove: Piece = { wide: 0.85, deep: 0.65, draw: (put) => { put(0, 0, 0.1, 0.8, 0.68, 0.6, STUFF.iron); put(0, 0, 0.78, 0.86, 0.03, 0.65, STUFF.iron); put(-0.2, 0.05, 0.81, 0.24, 0.16, 0.24, STUFF.tin); put(0.24, -0.2, 0.81, 0.13, 1.8, 0.13, STUFF.iron); } };
const hearth: Piece = { wide: 1.7, deep: 0.5, draw: (put) => {
  for (const u of [-0.68, 0.68]) put(u, 0, 0, 0.34, 1.15, 0.5, STUFF.trim);
  put(0, 0, 1.15, 1.7, 0.18, 0.56, STUFF.trim);
  put(0, -0.05, 0, 1.0, 0.05, 0.34, STUFF.dark);
  put(0, -0.05, 0.05, 0.6, 0.12, 0.14, STUFF.fallen);
  put(0, 0, 1.33, 1.1, 1.3, 0.42, STUFF.plaster);
} };
const table = (long: number): Piece => ({ wide: long, deep: 1.9, draw: (put) => {
  put(0, 0, 0.71, long, 0.05, 0.8, STUFF.planks);
  for (const u of [-1, 1]) for (const v of [-1, 1]) put(u * (long / 2 - 0.08), v * 0.32, 0, 0.07, 0.71, 0.07, STUFF.wood);
  for (const u of long > 1.4 ? [-0.38, 0.4] : [0]) for (const v of [-1, 1]) chair(put, u, v * 0.68, v);
  put(0.1, 0.05, 0.76, 0.13, 0.22, 0.13, STUFF.tile);
  put(-0.36, -0.12, 0.76, 0.24, 0.03, 0.24, STUFF.cloth);
} });
const chair = (put: Put, u: number, v: number, back: number) => {
  put(u, v, 0.43, 0.42, 0.04, 0.42, STUFF.hay);
  put(u, v + back * 0.2, 0.05, 0.42, 0.9, 0.04, STUFF.wood);
  for (const q of [-0.18, 0.18]) put(u + q, v - back * 0.18, 0, 0.04, 0.43, 0.04, STUFF.wood);
};
const barrel: Piece = { wide: 0.75, deep: 0.75, draw: (put) => { put(0, 0, 0, 0.5, 0.95, 0.68, STUFF.wood); put(0, 0, 0, 0.68, 0.95, 0.5, STUFF.wood); put(0, 0, 0.93, 0.5, 0.04, 0.5, STUFF.planks); } };
const straw: Piece = { wide: 2.4, deep: 1.7, draw: (put) => put(0, 0, 0, 2.5, 1.0, 1.75, STUFF.hay) };
const crates: Piece = { wide: 1.4, deep: 0.8, draw: (put) => { put(-0.3, 0, 0, 0.7, 0.5, 0.6, STUFF.planks); put(0.42, 0.05, 0, 0.55, 0.42, 0.5, STUFF.planks); put(-0.28, -0.04, 0.5, 0.55, 0.42, 0.5, STUFF.planks); } };
const bench: Piece = { wide: 2.2, deep: 0.65, draw: (put) => { put(0, 0, 0.82, 2.2, 0.07, 0.62, STUFF.planks); for (const u of [-0.95, 0.95]) put(u, 0, 0, 0.1, 0.82, 0.55, STUFF.wood); put(0.6, 0, 0.89, 0.35, 0.16, 0.2, STUFF.iron); } };

/** What stood in the rooms. Only for looks: it keeps to the walls, away from doors and windows, so that men rarely walk through it. */
export function furnish(shape: Shape, b: Building, rects: Rect[], angle: number, world: World, thick: number, rng: Rng, holds: (x: number, y: number, storey: number) => boolean): void {
  if (b.kind === 'bunker' || b.kind === 'ruin') return;
  const H = b.storeyHeight;
  const busy: { x: number; y: number; r: number }[] = [];
  const n = b.outline.length;
  const doors = b.openings.map((o) => {
    const p = b.outline[o.edge]!;
    const q = b.outline[(o.edge + 1) % n]!;
    const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    return { x: p.x + ((q.x - p.x) / l) * o.at, y: p.y + ((q.y - p.y) / l) * o.at, storey: o.storey, r: o.kind === 'window' ? 0.95 : 1.4 };
  });
  /** Is there room for a circle here? */
  const free = (x: number, y: number, r: number, storey: number, near: number): boolean => {
    if (doors.some((d) => d.storey === storey && Math.hypot(d.x - x, d.y - y) < d.r + near)) return false;
    if (busy.some((d) => Math.hypot(d.x - x, d.y - y) < d.r + r)) return false;
    return b.innerWalls.every((w) => {
      const dx = w.b.x - w.a.x;
      const dy = w.b.y - w.a.y;
      const l = Math.hypot(dx, dy) || 1;
      const t = ((x - w.a.x) * dx + (y - w.a.y) * dy) / l;
      if (w.doorAt !== undefined && Math.hypot(w.a.x + (dx / l) * w.doorAt - x, w.a.y + (dy / l) * w.doorAt - y) < 1.1 + near) return false;
      return t < -r || t > l + r || Math.abs(((x - w.a.x) * dy - (y - w.a.y) * dx) / l) > r * 0.75 + 0.1;
    });
  };
  shape.inside = 1.25;
  const place = (piece: Piece, x: number, y: number, face: number, floor: number) => {
    // face: which way the front looks, as an angle in the frame of the house.
    const [c, s] = [Math.cos(face), Math.sin(face)];
    shape.hue = rng.range(0, 0.44);
    piece.draw((u, v, h, wide, high, deep, stuff) => {
      if (stuff === STUFF.hay && wide > 1) {
        shape.mound((a, up, b) => world(x + (u + a) * -s + (v + b) * c, floor + h + up, y + (u + a) * c + (v + b) * s), wide, deep, high, stuff, 0.55, x * 7 + y, 0.7);
        return;
      }
      const o = world(x + u * -s + v * c, floor + h, y + u * c + v * s);
      shape.box(o[0], o[1], o[2], wide / 2, high, deep / 2, angle + face + Math.PI / 2, stuff);
    });
  };
  /** Tries a few spots along the walls. */
  const lean = (piece: Piece, k: number): boolean => {
    for (let i = 0; i < 9; i++) {
      const r = rects[Math.floor(rng.next() * rects.length)]!;
      const side = Math.floor(rng.next() * 4);
      const inset = thick + piece.deep / 2 + 0.05;
      const long = side % 2 ? r.x1 - r.x0 : r.y1 - r.y0;
      if (long < piece.wide + thick * 2 + 0.3 || (side % 2 ? r.y1 - r.y0 : r.x1 - r.x0) < piece.deep + thick * 2 + 0.9) continue;
      const t = rng.chance(0.55) ? (rng.chance(0.5) ? thick + piece.wide / 2 + 0.06 : long - thick - piece.wide / 2 - 0.06) : rng.range(thick + piece.wide / 2, long - thick - piece.wide / 2);
      const x = side === 0 ? r.x0 + inset : side === 2 ? r.x1 - inset : r.x0 + t;
      const y = side === 1 ? r.y0 + inset : side === 3 ? r.y1 - inset : r.y0 + t;
      const o = world(x, 0, y);
      const size = Math.min(piece.wide, piece.deep) / 2 + Math.abs(piece.wide - piece.deep) * 0.25;
      if (!free(o[0], -o[2], size, k, Math.max(0, Math.min(piece.wide, piece.deep) / 2 - 0.35))) continue;
      busy.push({ x: o[0], y: -o[2], r: size });
      if ([[0, 0], [-0.5, 0], [0.5, 0], [0, -0.5], [0, 0.5]].some(([u, v]) => !holds(x + u! * size * 2, y + v! * size * 2, k))) return true;
      place(piece, x, y, [0, Math.PI / 2, Math.PI, -Math.PI / 2][side]!, k * H + 0.035);
      return true;
    }
    return false;
  };
  const area = rects.reduce((m, r) => m + (r.x1 - r.x0) * (r.y1 - r.y0), 0);
  for (let k = 0; k < b.storeys; k++) {
    busy.length = 0;
    if (b.kind === 'church') {
      if (k > 0) break;
      const r = rects[0]!;
      const along = r.x1 - r.x0 >= r.y1 - r.y0;
      const [l0, l1, w0, w1] = along ? [r.x0, r.x1, r.y0, r.y1] : [r.y0, r.y1, r.x0, r.x1];
      const half = (w1 - w0) / 2 - thick - 1.1;
      for (let l = l0 + 4; l < l1 - 5; l += 1.05) for (const s of [-1, 1]) {
        if (rng.chance(0.18)) continue;
        const m = (w0 + w1) / 2 + s * (0.7 + half / 2);
        const turn = rng.chance(0.2) ? rng.range(-0.5, 0.5) : 0;
        const o = along ? world(l, 0.03, m) : world(m, 0.03, l);
        const a = angle + (along ? Math.PI / 2 : 0) + turn;
        shape.box(o[0], o[1] + 0.4, o[2], half / 2, 0.05, 0.19, a, STUFF.wood);
        shape.box(o[0], o[1], o[2], half / 2, 0.4, 0.03, a, STUFF.wood);
      }
      continue;
    }
    const farm = b.kind === 'barn' || b.kind === 'shed' || b.kind === 'factory';
    const list: Piece[] = farm ? (k === 0 ? [straw, barrel, barrel, crates, bench, straw, barrel, crates] : [straw, straw, crates])
      : k === 0 ? [hearth, table(1.7), dresser, stove, chest, table(1.2), dresser, barrel, crates] : [bed(true), wardrobe, bed(false), chest, bed(false), wardrobe, dresser, bed(true), chest];
    const many = Math.max(2, Math.round((area / (farm ? 17 : 12)) * rng.range(0.8, 1.2)));
    for (let i = 0; i < Math.min(many, 14); i++) lean(list[i % list.length]!, k);
    // A worn rug in the middle of a room.
    if (!farm) for (const r of rects) {
      if (rng.chance(0.4)) continue;
      const x = r.x0 + (r.x1 - r.x0) * rng.range(0.3, 0.7);
      const y = r.y0 + (r.y1 - r.y0) * rng.range(0.4, 0.6);
      const o = world(x, k * H + 0.036, y);
      shape.hue = rng.range(0, 0.44);
      if (free(o[0], -o[2], 0.9, k, 0) && [[-1, -0.7], [1, -0.7], [1, 0.7], [-1, 0.7], [0, 0]].every(([u, v]) => holds(x + u!, y + v!, k))) {
        // It has slipped, and lies in a fold or two.
        const [turn, fold, slant] = [angle + rng.range(-0.22, 0.22), rng.range(-0.7, 0.7), rng.range(-0.5, 0.5)];
        const [ct, st] = [Math.cos(turn), Math.sin(turn)];
        const spots = Array.from({ length: 6 }, (_, j) => Array.from({ length: 23 }, (_, i): [number, number] => [-1.1 + i * 0.1, -0.75 + j * 0.3]));
        shape.sheet(spots.map((l) => l.map(([u, v]): P => [o[0] + u * ct - v * st, o[1] + 0.012 + 0.045 * Math.exp(-(((u - fold - v * slant) / 0.075) ** 2)), o[2] - (u * st + v * ct)])), STUFF.rug, (j, i) => [50 + spots[j]![i]![0], 50 + spots[j]![i]![1]]);
      }
    }
  }
  shape.inside = 0;
  shape.hue = 0;
}
