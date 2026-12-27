import type { BattleMap, Building, Rng, Vec2 } from '../../shared/index.ts';
import { clamp } from '../../shared/index.ts';
import { floorHeight, groundHeight } from '../core/height.ts';
import { noise01 } from '../core/noise.ts';
import type { P } from './shape.ts';
import { STUFF, Shape } from './shape.ts';
import { furnish } from './rooms.ts';

export interface Rect { x0: number; y0: number; x1: number; y1: number }
const WALL = { stone: STUFF.stone, brick: STUFF.brick, timber: STUFF.timber, concrete: STUFF.concrete, clay: STUFF.clay } as const;
const ROOF = { slate: STUFF.slate, tile: STUFF.tile, thatch: STUFF.thatch, tin: STUFF.tin, none: STUFF.slate } as const;
const PITCH = { slate: 0.95, tile: 0.85, thatch: 1.05, tin: 0.35, none: 0 } as const;

/** Turns a house plan with right angles into overlapping rectangles, each with its own gable roof. */
function wings(outline: Vec2[]): { rects: Rect[]; angle: number } {
  let best = 0;
  let angle = 0;
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length]!;
    const l = Math.hypot(q.x - p.x, q.y - p.y);
    if (l > best) [best, angle] = [l, Math.atan2(q.y - p.y, q.x - p.x)];
  });
  const c = Math.cos(-angle);
  const s = Math.sin(-angle);
  const local = outline.map((p) => ({ x: p.x * c - p.y * s, y: p.x * s + p.y * c }));
  const lines = (v: number[]) => [...v].sort((a, b) => a - b).filter((x, i, a) => i === 0 || x - a[i - 1]! > 0.7);
  const xs = lines(local.map((p) => p.x));
  const ys = lines(local.map((p) => p.y));
  const inside = (x: number, y: number) => {
    let odd = false;
    for (let i = 0, j = local.length - 1; i < local.length; j = i++) {
      const a = local[i]!;
      const b = local[j]!;
      if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) odd = !odd;
    }
    return odd;
  };
  const nx = xs.length - 1;
  const ny = ys.length - 1;
  const full = (i: number, j: number) => inside((xs[i]! + xs[i + 1]!) / 2, (ys[j]! + ys[j + 1]!) / 2);
  const covered = new Set<number>();
  const rects: Rect[] = [];
  const all: { r: Rect; cells: number[]; area: number }[] = [];
  for (let i0 = 0; i0 < nx; i0++) for (let i1 = i0; i1 < nx; i1++) for (let j0 = 0; j0 < ny; j0++) for (let j1 = j0; j1 < ny; j1++) {
    const cells: number[] = [];
    let ok = true;
    for (let i = i0; i <= i1 && ok; i++) for (let j = j0; j <= j1 && ok; j++) if (full(i, j)) cells.push(j * nx + i); else ok = false;
    if (ok) all.push({ r: { x0: xs[i0]!, x1: xs[i1 + 1]!, y0: ys[j0]!, y1: ys[j1 + 1]! }, cells, area: (xs[i1 + 1]! - xs[i0]!) * (ys[j1 + 1]! - ys[j0]!) });
  }
  all.sort((a, b) => b.area - a.area);
  for (const a of all) {
    if (a.cells.every((k) => covered.has(k))) continue;
    a.cells.forEach((k) => covered.add(k));
    rects.push(a.r);
    if (rects.length >= 5) break;
  }
  if (!rects.length) rects.push({ x0: xs[0]!, x1: xs[nx]!, y0: ys[0]!, y1: ys[ny]! });
  return { rects, angle };
}

/** How far above a floor the house is cut open, so that one sees the men on it. */
export const cutAbove = (storeyHeight: number): number => Math.min(1.75, storeyHeight - 0.4);

/** Builds one house into the shape. Returns the height of its highest point above its floor.
 * bits: a second shape for small things that nobody sees from far away. */
export function buildHouse(shape: Shape, map: BattleMap, b: Building, rng: Rng, bits: Shape): number {
  const ground = Math.min(...b.outline.map((p) => groundHeight(map, p.x, p.y)));
  const floor = floorHeight(map, b.outline);
  shape.base = bits.base = floor;
  const H = b.storeyHeight;
  const eaves = b.storeys * H + 0.15;
  const thick = b.walls === 'stone' ? 0.5 : b.walls === 'timber' ? 0.2 : 0.35;
  const wall = WALL[b.walls];
  const n = b.outline.length;
  const at = (x: number, h: number, y: number): P => [x, floor + h, -y];
  const { rects, angle } = wings(b.outline);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const world = (x: number, h: number, y: number): P => at(x * c - y * s, h, x * s + y * c);
  const foot = ground - floor - 0.5;

  // ---- walls with their openings
  b.outline.forEach((p, e) => {
    const q = b.outline[(e + 1) % n]!;
    const length = Math.hypot(q.x - p.x, q.y - p.y);
    if (length < 0.05) return;
    const dx = (q.x - p.x) / length;
    const dy = (q.y - p.y) / length;
    // Outline runs counter-clockwise, so outside is on the right.
    const ox = dy;
    const oy = -dx;
    const spot = (u: number, h: number, d: number): P => at(p.x + dx * u + ox * d, h, p.y + dy * u + oy * d);
    const face = (u0: number, u1: number, h0: number, h1: number, out: boolean, stuff: number) => {
      if (u1 - u0 < 0.01 || h1 - h0 < 0.01) return;
      const uv: [number, number][] = [[u0, h0], [u1, h0], [u1, h1], [u0, h1]];
      if (out) shape.quad(spot(u0, h0, 0), spot(u1, h0, 0), spot(u1, h1, 0), spot(u0, h1, 0), stuff, uv);
      else {
        shape.inside = 1;
        shape.quad(spot(u1, h0, -thick), spot(u0, h0, -thick), spot(u0, h1, -thick), spot(u1, h1, -thick), stuff, [uv[1]!, uv[0]!, uv[3]!, uv[2]!]);
        shape.inside = 0;
      }
    };
    for (let k = 0; k < b.storeys; k++) {
      const h0 = k === 0 ? foot : k * H;
      const h1 = k === b.storeys - 1 ? eaves : (k + 1) * H;
      const holes = b.openings.filter((o) => o.edge === e && o.storey === k).sort((a, z) => a.at - z.at);
      // What one sees where the house is cut open above own men: the core of the wall. Hidden inside it at all other times.
      const level = k * H + cutAbove(H) - 0.004;
      const core = (u0: number, u1: number) => {
        if (u1 - u0 > 0.02 && level < h1) shape.quad(spot(u0, level, 0), spot(u1, level, 0), spot(u1, level, -thick), spot(u0, level, -thick), STUFF.core, [[u0, 0], [u1, 0], [u1, thick], [u0, thick]]);
      };
      let u = 0;
      for (const o of holes) {
        const a = Math.max(u, o.at - o.width / 2);
        const z = Math.min(length, o.at + o.width / 2);
        if (z <= a) continue;
        core(u, a);
        const lo = k * H + (o.kind === 'window' ? 0.9 : 0);
        const hi = Math.min(k * H + (o.kind === 'breach' ? 2.4 : 2.1), h1 - 0.1);
        for (const out of [true, false]) {
          const stuff = out ? wall : STUFF.plaster;
          face(u, a, h0, h1, out, stuff);
          face(a, z, h0, lo, out, stuff);
          face(a, z, hi, h1, out, stuff);
        }
        // The thickness of the wall shows in the opening.
        const trim = b.walls === 'stone' ? STUFF.trim : wall;
        shape.quad(spot(a, lo, 0), spot(a, lo, -thick), spot(a, hi, -thick), spot(a, hi, 0), trim);
        shape.quad(spot(z, lo, -thick), spot(z, lo, 0), spot(z, hi, 0), spot(z, hi, -thick), trim);
        shape.quad(spot(a, lo, 0), spot(z, lo, 0), spot(z, lo, -thick), spot(a, lo, -thick), trim);
        if (o.kind !== 'breach') {
          // Sill and lintel stand out a little.
          if (b.walls === 'stone' || b.walls === 'brick') {
            shape.quad(spot(a - 0.12, hi, 0.03), spot(z + 0.12, hi, 0.03), spot(z + 0.12, hi + 0.2, 0.03), spot(a - 0.12, hi + 0.2, 0.03), STUFF.trim);
            if (o.kind === 'window') shape.box(...mid(spot((a + z) / 2, lo - 0.08, 0.03)), (z - a) / 2 + 0.1, 0.09, 0.08, Math.atan2(dy, dx), STUFF.trim);
          }
          if (o.kind === 'window') {
            const g = -thick * 0.55;
            shape.quad(spot(a, lo, g), spot(z, lo, g), spot(z, hi, g), spot(a, hi, g), STUFF.dark);
            for (const [u0, u1, v0, v1] of [[a, z, lo, lo + 0.06], [a, z, hi - 0.06, hi], [a, a + 0.06, lo, hi], [z - 0.06, z, lo, hi], [(a + z) / 2 - 0.03, (a + z) / 2 + 0.03, lo, hi], [a, z, (lo + hi) / 2 - 0.02, (lo + hi) / 2 + 0.02]] as const) {
              shape.quad(spot(u0, v0, g + 0.03), spot(u1, v0, g + 0.03), spot(u1, v1, g + 0.03), spot(u0, v1, g + 0.03), STUFF.paint);
            }
            if (b.kind !== 'barn' && b.kind !== 'church' && b.kind !== 'shed' && b.kind !== 'factory' && b.kind !== 'bunker') {
              const w = (z - a) / 2;
              for (const [from, to] of [[a - w - 0.02, a - 0.02], [z + 0.02, z + w + 0.02]] as const) {
                if (rng.chance(0.12) || from < 0.05 || to > length - 0.05) continue;
                shape.quad(spot(from, lo, 0.07), spot(to, lo, 0.07), spot(to, hi, 0.07), spot(from, hi, 0.07), STUFF.paint);
                shape.quad(spot(from, hi, 0.0), spot(from, hi, 0.07), spot(to, hi, 0.07), spot(to, hi, 0.0), STUFF.paint);
              }
            }
          } else {
            const g = -thick * 0.45;
            if (rng.chance(0.55)) shape.quad(spot(a, lo, g), spot(z, lo, g), spot(z, hi, g), spot(a, hi, g), b.kind === 'barn' || b.kind === 'shed' ? STUFF.wood : STUFF.paint);
            else {
              // Door left open, inwards.
              shape.quad(spot(a, lo, -thick), spot(a + 0.12, lo, -thick - (z - a)), spot(a + 0.12, hi, -thick - (z - a)), spot(a, hi, -thick), STUFF.wood);
            }
            shape.box(...mid(spot((a + z) / 2, -0.14, 0.25)), (z - a) / 2 + 0.15, 0.17, 0.28, Math.atan2(dy, dx), STUFF.trim);
          }
        }
        u = z;
      }
      core(u, length);
      for (const out of [true, false]) face(u, length, h0, h1, out, out ? wall : STUFF.plaster);
    }
    // Dressed corner stones.
    if (b.walls === 'stone' && b.kind !== 'shed') {
      for (let h = 0; h < eaves - 0.3; h += 0.34) {
        const w = Math.round(h / 0.34) % 2 ? 0.44 : 0.28;
        shape.quad(spot(0, h, 0.015), spot(w, h, 0.015), spot(w, h + 0.32, 0.015), spot(0, h + 0.32, 0.015), STUFF.trim);
        shape.quad(spot(length - (0.72 - w), h, 0.015), spot(length, h, 0.015), spot(length, h + 0.32, 0.015), spot(length - (0.72 - w), h + 0.32, 0.015), STUFF.trim);
      }
    }
  });

  // ---- floors and inner walls
  shape.inside = 1;
  const plate = (h: number, stuff: number) => {
    for (const r of rects) {
      const inset = thick * 0.5;
      shape.quad(world(r.x0 + inset, h, r.y0 + inset), world(r.x1 - inset, h, r.y0 + inset), world(r.x1 - inset, h, r.y1 - inset), world(r.x0 + inset, h, r.y1 - inset), stuff,
        [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]]);
    }
  };
  plate(0.03, b.kind === 'barn' || b.kind === 'shed' ? STUFF.flags : b.kind === 'church' ? STUFF.flags : STUFF.planks);
  for (let k = 1; k < b.storeys; k++) plate(k * H, STUFF.planks);
  for (const w of b.innerWalls) {
    const l = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y);
    if (l < 0.2) continue;
    const turn = Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x);
    const parts = w.doorAt === undefined ? [[0, l]] : [[0, w.doorAt - 0.5], [w.doorAt + 0.5, l]];
    for (let k = 0; k < b.storeys; k++) {
      for (const [f, t] of parts as [number, number][]) {
        if (t - f < 0.1) continue;
        const m = (f + t) / 2;
        const o = at(w.a.x + Math.cos(turn) * m, k * H + 0.03, w.a.y + Math.sin(turn) * m);
        shape.box(o[0], o[1], o[2], (t - f) / 2, H - 0.06, 0.09, turn, STUFF.plaster);
        const cut = floor + k * H + cutAbove(H) - 0.004;
        const q = (l: number, d: number): P => { const v = at(w.a.x + Math.cos(turn) * l - Math.sin(turn) * d, 0, w.a.y + Math.sin(turn) * l + Math.cos(turn) * d); return [v[0], cut, v[2]]; };
        shape.quad(q(f, -0.09), q(t, -0.09), q(t, 0.09), q(f, 0.09), STUFF.core, [[f, 0], [t, 0], [t, 0.18], [f, 0.18]]);
      }
    }
  }
  shape.inside = 0;
  if (b.damage < 0.75) furnish(bits, b, rects, angle, world, thick, rng.fork('rooms'));

  // ---- roofs
  let top = eaves;
  if (b.roof !== 'none') {
    const stuff = ROOF[b.roof];
    const over = b.roof === 'thatch' ? 0.5 : 0.32;
    const skin = b.roof === 'thatch' ? 0.34 : 0.1;
    rects.forEach((r, i) => {
      const alongX = r.x1 - r.x0 >= r.y1 - r.y0;
      let [l0, l1] = alongX ? [r.x0, r.x1] : [r.y0, r.y1];
      const [w0, w1] = alongX ? [r.y0, r.y1] : [r.x0, r.x1];
      // A wing ends below the ridge of the main house, not at its far wall.
      const joined = [false, false];
      for (const m of rects.slice(0, i)) {
        const mainX = m.x1 - m.x0 >= m.y1 - m.y0;
        if (mainX === alongX) continue;
        const [m0, m1] = mainX ? [m.y0, m.y1] : [m.x0, m.x1];
        const [n0, n1] = mainX ? [m.x0, m.x1] : [m.y0, m.y1];
        if (w0 < n0 - 0.5 || w1 > n1 + 0.5) continue;
        if (Math.abs(l0 - m0) < 0.8) { l0 = (m0 + m1) / 2; joined[0] = true; }
        else if (Math.abs(l1 - m1) < 0.8) { l1 = (m0 + m1) / 2; joined[1] = true; }
      }
      const half = (w1 - w0) / 2;
      const rise = half * PITCH[b.roof];
      const mid1 = (w0 + w1) / 2;
      const hips = b.roof === 'thatch' ? Math.min(half * 0.55, (l1 - l0) * 0.25) : b.kind === 'manor' ? half * 0.8 : 0;
      const h0 = joined[0] ? 0 : hips;
      const h1 = joined[1] ? 0 : hips;
      const pt = (l: number, w: number, h: number): P => (alongX ? world(l, h, w) : world(w, h, l));
      const flip = !alongX;
      const steps = Math.max(2, Math.round((l1 - l0) / 1.6));
      const sag = Math.min(0.16, (l1 - l0) * 0.008) * (b.roof === 'thatch' ? 1.5 : 1);
      const e0 = joined[0] ? l0 : l0 - (h0 ? over : b.walls === 'stone' && b.roof !== 'thatch' ? 0.06 : over * 0.7);
      const e1 = joined[1] ? l1 : l1 + (h1 ? over : b.walls === 'stone' && b.roof !== 'thatch' ? 0.06 : over * 0.7);
      const drop = over * PITCH[b.roof];
      const ridge = (l: number) => eaves + rise + skin - sag * Math.sin(((l - l0) / (l1 - l0)) * Math.PI) + (noise01(l * 0.7 + i * 9, b.outline[0]!.x, 3) - 0.5) * 0.07;
      const slope = Math.hypot(half + over, rise + drop);
      const put = (a: P, d: P, e: P, f: P, st: number, uv: [number, number][]) => (flip ? shape.quad(f, e, d, a, st, [uv[3]!, uv[2]!, uv[1]!, uv[0]!]) : shape.quad(a, d, e, f, st, uv));
      for (let k = 0; k < steps; k++) {
        const a = e0 + ((e1 - e0) * k) / steps;
        const z = e0 + ((e1 - e0) * (k + 1)) / steps;
        const ra = Math.min(Math.max(a, l0 + h0), l1 - h1);
        const rz = Math.min(Math.max(z, l0 + h0), l1 - h1);
        const low = eaves - drop + skin;
        for (const side of [-1, 1]) {
          const w = mid1 + side * (half + over);
          const A = pt(a, w, low);
          const B = pt(z, w, low);
          const C = pt(rz, mid1, ridge(rz));
          const E = pt(ra, mid1, ridge(ra));
          const uv: [number, number][] = [[a, 0], [z, 0], [rz, slope], [ra, slope]];
          if (side < 0) put(A, B, C, E, stuff, uv);
          else put(B, A, E, C, stuff, [uv[1]!, uv[0]!, uv[3]!, uv[2]!]);
          // Edge and underside.
          const A2 = pt(a, w, low - skin);
          const B2 = pt(z, w, low - skin);
          if (side < 0) put(A2, B2, B, A, stuff, [[a, 0], [z, 0], [z, 0.1], [a, 0.1]]);
          else put(B2, A2, A, B, stuff, [[z, 0], [a, 0], [a, 0.1], [z, 0.1]]);
        }
        // Rafters, seen when the roof has holes.
        const mids = (a + z) / 2;
        if (mids > l0 + h0 && mids < l1 - h1) {
          shape.inside = 2;
          for (const side of [-1, 1]) shape.bar(pt(mids, mid1 + side * half, eaves - 0.05), pt(mids, mid1, ridge(mids) - skin - 0.12), 0.07, STUFF.wood);
          shape.inside = 0;
        }
      }
      for (const [end, back] of [[0, false], [1, true]] as const) {
        if (joined[end]) continue;
        const h = end ? h1 : h0;
        const e = end ? (h ? e1 : l1) : h ? e0 : l0;
        const low = h ? eaves - drop + skin : eaves - 0.02;
        const wide = h ? half + over : half;
        const A = pt(e, mid1 + wide, low);
        const B = pt(e, mid1 - wide, low);
        const C = h ? pt(end ? l1 - h : l0 + h, mid1, ridge(end ? l1 - h : l0 + h)) : pt(e, mid1, eaves + rise);
        const st = h ? stuff : wall;
        const uv: [number, number][] = h ? [[0, 0], [w1 - w0, 0], [half, slope]] : [[w1, eaves], [w0, eaves], [mid1, eaves + rise]];
        if (back !== flip) shape.tri(B, A, C, st, [uv[1]!, uv[0]!, uv[2]!]);
        else shape.tri(A, B, C, st, uv);
      }
      // Ridge.
      if (b.roof !== 'tin') {
        for (let k = 0; k < steps; k++) {
          const r0 = Math.max(e0, l0 + h0);
          const r1 = Math.min(e1, l1 - h1);
          const a = r0 + ((r1 - r0) * k) / steps;
          const z = r0 + ((r1 - r0) * (k + 1)) / steps;
          const w = b.roof === 'thatch' ? 0.34 : 0.14;
          const d = b.roof === 'thatch' ? 0.17 : 0.05;
          for (const side of [-1, 1]) {
            const A = pt(a, mid1 + side * w, ridge(a) - w * PITCH[b.roof] + d * 0.6);
            const B = pt(z, mid1 + side * w, ridge(z) - w * PITCH[b.roof] + d * 0.6);
            const C = pt(z, mid1, ridge(z) + d);
            const E = pt(a, mid1, ridge(a) + d);
            const uv: [number, number][] = [[a, 0], [z, 0], [z, w], [a, w]];
            const st = b.roof === 'thatch' ? STUFF.thatch : STUFF.tile;
            if (side < 0) put(A, B, C, E, st, uv);
            else put(B, A, E, C, st, uv);
          }
        }
      }
      top = Math.max(top, eaves + rise + skin + 0.1);
      // Chimneys sit on the gables.
      const lived = b.kind === 'farmhouse' || b.kind === 'house' || b.kind === 'manor' || b.kind === 'shop';
      if (lived && i < 2) {
        for (const e of (rng.chance(0.55) && i === 0 ? [l0 + h0 + 0.45, l1 - h1 - 0.45] : [joined[1] ? l0 + h0 + 0.45 : l1 - h1 - 0.45])) {
          const o = pt(e, mid1, 0);
          const from = eaves + rise - 0.8;
          const h = 1.75 + rng.range(0, 0.4);
          const turn = angle + (alongX ? 0 : Math.PI / 2);
          shape.box(o[0], floor + from, o[2], 0.3, h, 0.48, turn, b.walls === 'stone' ? STUFF.stone : STUFF.chimney);
          shape.box(o[0], floor + from + h, o[2], 0.36, 0.1, 0.54, turn, STUFF.trim);
          for (const q of [-0.2, 0.2]) shape.box(o[0] - Math.sin(turn) * q, floor + from + h + 0.1, o[2] - Math.cos(turn) * q, 0.1, 0.28, 0.1, turn, STUFF.tile);
          top = Math.max(top, from + h + 0.5);
        }
      }
      if (b.kind === 'manor' && i === 0) {
        for (let l = l0 + h0 + 1.6; l < l1 - h1 - 1; l += 3.1) dormer(shape, pt, l, mid1, half, eaves, rise, stuff, flip);
      }
    });
    if (b.kind === 'church') top = Math.max(top, tower(shape, world, rects[0]!, floor, angle, eaves, ROOF[b.roof]));
  }

  // ---- what lies around when it has fallen
  const far = 3.4;
  const xs = b.outline.map((p) => p.x);
  const ys = b.outline.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs) - far, Math.max(...xs) + far, Math.min(...ys) - far, Math.max(...ys) + far];
  const cols = Math.min(32, Math.ceil((x1 - x0) / 0.8));
  const rows = Math.min(32, Math.ceil((y1 - y0) / 0.8));
  const tall = b.storeys > 1 ? 1.2 : 0.85;
  const luck = rng.next() * 40;
  /** Height of the heap: walls fall along their own line and outwards, the middle stays lower, and the edge runs out unevenly. */
  const pile = (x: number, y: number): number => {
    const d = rects.reduce((m, r) => {
      const lx = x * c + y * s;
      const ly = -x * s + y * c;
      const out = Math.hypot(Math.max(r.x0 - lx, 0, lx - r.x1), Math.max(r.y0 - ly, 0, ly - r.y1));
      const deep = Math.min(lx - r.x0, r.x1 - lx, ly - r.y0, r.y1 - ly);
      return Math.min(m, out > 0 ? out : -deep);
    }, 99);
    const broad = noise01(x * 0.27 + luck, y * 0.27, 7);
    const edge = d + (broad - 0.5) * 4.2 + (noise01(x * 0.9, y * 0.9, 8) - 0.5) * 1.4;
    const k = clamp(1 - edge / (far * 0.72), 0, 1);
    const line = Math.exp(-(((d - 0.2) / 1.1) ** 2));
    const h = 0.1 + (noise01(x * 0.42 + luck, y * 0.42, 5) ** 1.6 * 1.25 + noise01(x * 1.6, y * 1.6, 6) * 0.35 + line * (0.25 + broad * 0.75)) * tall;
    return h * Math.sqrt(k) - (1 - Math.min(1, k * 5)) * 0.35;
  };
  const heap: P[][] = [];
  const bare: boolean[][] = [];
  for (let j = 0; j <= rows; j++) {
    bare.push([]);
    const row: P[] = [];
    for (let i = 0; i <= cols; i++) {
      const x = x0 + ((x1 - x0) * i) / cols;
      const y = y0 + ((y1 - y0) * j) / rows;
      const h = pile(x, y);
      bare[j]!.push(h < -0.02);
      row.push([x, groundHeight(map, x, y) + h, -y]);
    }
    heap.push(row);
  }
  // Without the parts that lie below the ground all around: nobody sees them, but the card would work on them.
  shape.sheet(heap, STUFF.rubble, (r, q) => [q, r], (r, q) => bare[r]![q]! && bare[r]![q + 1]! && bare[r + 1]![q]! && bare[r + 1]![q + 1]!);
  // Fallen beams, and pieces of wall that came down whole. They rise and sink with the heap.
  const area = rects.reduce((n, r) => n + (r.x1 - r.x0) * (r.y1 - r.y0), 0);
  const drop = (reach: number): { x: number; y: number; h: number } | null => {
    const r = rects[Math.floor(rng.next() * rects.length)]!;
    const p = world(rng.range(r.x0 - reach, r.x1 + reach), 0, rng.range(r.y0 - reach, r.y1 + reach));
    const h = pile(p[0], -p[2]);
    return h > 0.12 ? { x: p[0], y: -p[2], h: groundHeight(map, p[0], -p[2]) + h } : null;
  };
  for (let i = 0; i < Math.min(16, 4 + area / 11); i++) {
    const o = drop(0.6);
    if (!o) continue;
    const a = rng.range(0, Math.PI * 2);
    const l = rng.range(1, 2.6);
    const e = { x: o.x + Math.cos(a) * l, y: o.y + Math.sin(a) * l };
    const end = groundHeight(map, e.x, e.y) + Math.max(0, pile(e.x, e.y));
    bits.bar([o.x, o.h + rng.range(0.1, 0.55), -o.y], [e.x, end + 0.02, -e.y], rng.range(0.07, 0.11), STUFF.fallen);
  }
  for (let i = 0; i < Math.min(34, 6 + area / 5); i++) {
    const o = drop(2.2);
    if (!o) continue;
    const big = rng.next() ** 2;
    bits.box(o.x, o.h - 0.12, -o.y, 0.18 + big * 0.62, 0.22 + big * 0.24, 0.14 + big * 0.3, rng.range(0, Math.PI), STUFF.block, rng.range(-0.5, 0.5));
  }
  return top + 0.5;
}
const mid = (p: P): [number, number, number] => p;

function dormer(shape: Shape, pt: (l: number, w: number, h: number) => P, l: number, m: number, half: number, eaves: number, rise: number, roof: number, flip: boolean): void {
  for (const side of [-1, 1]) {
    const w0 = m + side * half * 0.86;
    const w1 = m + side * half * 0.34;
    const h0 = eaves + rise * 0.14;
    const h1 = h0 + 1.0;
    const top = h1 + 0.5;
    const q = (a: P, b: P, c: P, d: P, s: number) => (side > 0 !== flip ? shape.quad(b, a, d, c, s) : shape.quad(a, b, c, d, s));
    q(pt(l - 0.5, w0, h0), pt(l + 0.5, w0, h0), pt(l + 0.5, w0, h1), pt(l - 0.5, w0, h1), STUFF.trim);
    q(pt(l - 0.3, w0 + side * 0.01, h0 + 0.15), pt(l + 0.3, w0 + side * 0.01, h0 + 0.15), pt(l + 0.3, w0 + side * 0.01, h1 - 0.08), pt(l - 0.3, w0 + side * 0.01, h1 - 0.08), STUFF.dark);
    q(pt(l - 0.62, w0 + side * 0.12, h1 - 0.08), pt(l, w0 + side * 0.12, top), pt(l, w1, top), pt(l - 0.62, w1, h1 - 0.08), roof);
    q(pt(l, w0 + side * 0.12, top), pt(l + 0.62, w0 + side * 0.12, h1 - 0.08), pt(l + 0.62, w1, h1 - 0.08), pt(l, w1, top), roof);
  }
}

/** Square tower with the steep saddle roof that is common in the Manche. */
function tower(shape: Shape, world: (x: number, h: number, y: number) => P, r: Rect, floor: number, angle: number, eaves: number, roof: number): number {
  const alongX = r.x1 - r.x0 >= r.y1 - r.y0;
  const wide = Math.min(r.x1 - r.x0, r.y1 - r.y0) * 0.62;
  const cx = alongX ? r.x0 + (r.x1 - r.x0) * 0.62 : (r.x0 + r.x1) / 2;
  const cy = alongX ? (r.y0 + r.y1) / 2 : r.y0 + (r.y1 - r.y0) * 0.62;
  const h = eaves + 9;
  const o = world(cx, 0, cy);
  shape.box(o[0], floor, o[2], wide / 2, h, wide / 2, angle, STUFF.stone);
  const a = wide / 2;
  const rise = wide * 1.05;
  const e = a + 0.25;
  const p = (x: number, y: number, hh: number) => world(cx + x, hh, cy + y);
  shape.quad(p(-a - 0.05, -e, h - 0.2), p(a + 0.05, -e, h - 0.2), p(a + 0.05, 0, h + rise), p(-a - 0.05, 0, h + rise), roof);
  shape.quad(p(a + 0.05, e, h - 0.2), p(-a - 0.05, e, h - 0.2), p(-a - 0.05, 0, h + rise), p(a + 0.05, 0, h + rise), roof);
  for (const s of [-1, 1]) {
    const t: [P, P, P] = [p(s * a, -a, h), p(s * a, a, h), p(s * a, 0, h + rise - 0.1)];
    const uv: [number, number][] = [[0, h], [wide, h], [wide / 2, h + rise]];
    if (s > 0) shape.tri(t[0], t[1], t[2], STUFF.stone, uv);
    else shape.tri(t[1], t[0], t[2], STUFF.stone, uv);
    for (const q of [-0.22, 0.22]) {
      const w = 0.32;
      const y = q * wide;
      if (s > 0) shape.quad(p(s * (a + 0.02), y - w, h - 2.6), p(s * (a + 0.02), y + w, h - 2.6), p(s * (a + 0.02), y + w, h - 0.7), p(s * (a + 0.02), y - w, h - 0.7), STUFF.dark);
      else shape.quad(p(s * (a + 0.02), y + w, h - 2.6), p(s * (a + 0.02), y - w, h - 2.6), p(s * (a + 0.02), y - w, h - 0.7), p(s * (a + 0.02), y + w, h - 0.7), STUFF.dark);
    }
  }
  return h + rise + 0.3;
}
