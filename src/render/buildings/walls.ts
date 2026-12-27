import type { Vec2 } from '../../shared/index.ts';
import { clamp } from '../../shared/index.ts';
import { hash01, noise01 } from '../core/noise.ts';
import type { P, Shape } from './shape.ts';
import { STUFF } from './shape.ts';
import type { RoofPlan, Site } from './plan.ts';
import { gableAt } from './plan.ts';

/** How far above a floor the house is cut open, so that one sees the men on it. */
export const cutAbove = (storeyHeight: number): number => Math.min(1.75, storeyHeight - 0.4);
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** A flat piece that looks towards `way`, whichever order its corners come in. */
export function facing(shape: Shape, a: P, b: P, c: P, d: P, way: P, stuff: number, uv?: [number, number][]): void {
  const [u, v] = [[c[0] - a[0], c[1] - a[1], c[2] - a[2]], [d[0] - b[0], d[1] - b[1], d[2] - b[2]]] as [P, P];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  if (n[0]! * way[0] + n[1]! * way[1] + n[2]! * way[2] >= 0) shape.quad(a, b, c, d, stuff, uv);
  else shape.quad(d, c, b, a, stuff, uv && [uv[3]!, uv[2]!, uv[1]!, uv[0]!]);
}

interface Hole { a: number; z: number; lo: number; hi: number }
interface Column { u0: number; u1: number; out: [number, number]; in: [number, number]; whole: boolean; holes: Hole[] }
interface WallSpec {
  p: Vec2; q: Vec2;
  /** Metres from the line p-q to the outer face, and to the inner one (negative = inwards). */
  from: number; to: number;
  outside: number; inside: number;
  holes: Hole[];
  /** Height that it was built to, and what is left of it. */
  full: (u: number) => number; left: ((u: number) => number) | null;
  /** Places where the top has a corner. */
  corners: number[];
  foot: number; cap: boolean; seed: number;
  /** The wall is seen only from inside the house. */
  indoor: boolean;
  /** Black tongues that flames have left on the outer face, 0 to 1 at a place. */
  soot?: (u: number, h: number) => number;
}

/**
 * A wall of real thickness. Where it is broken it ends in steps, stone by stone, and one looks into its core. A window whose lintel has fallen is a gap
 * down to the sill. Returns how high it stands at each spot.
 */
export function buildWall(site: Site, w: WallSpec): (u: number) => number {
  const { shape, H, b } = site;
  const length = Math.hypot(w.q.x - w.p.x, w.q.y - w.p.y);
  if (length < 0.05) return () => 0;
  const [dx, dy] = [(w.q.x - w.p.x) / length, (w.q.y - w.p.y) / length];
  // The outline runs counter-clockwise, so outside is on the right.
  const spot = (u: number, h: number, d: number): P => site.at(w.p.x + dx * u + dy * d, h, w.p.y + dy * u - dx * d);
  const hard = [0, length, ...w.corners, ...w.holes.flatMap((o) => [o.a, o.z])].filter((u) => u >= 0 && u <= length);
  const cuts = [...hard];
  if (w.left) for (let u = 0.3, k = 0; u < length - 0.2; k++) {
    if (hard.every((v) => Math.abs(v - u) > 0.14)) cuts.push(u);
    u += 0.26 + 0.24 * hash01(k, w.seed, 11);
  }
  cuts.sort((x, y) => x - y);
  const columns: Column[] = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [u0, u1] = [cuts[i]!, cuts[i + 1]!];
    if (u1 - u0 < 0.005) continue;
    const m = (u0 + u1) / 2;
    const full = w.full(m);
    let t = w.left ? Math.min(full, w.left(m)) : full;
    const over = w.holes.filter((o) => o.a < m && o.z > m).sort((x, y) => x.lo - y.lo);
    const whole = t > full - 0.15;
    if (!whole) for (const o of over) if (t > o.lo && t < o.hi + 0.24) { t = o.lo; break; }
    const col: Column = whole
      ? { u0, u1, whole, holes: over, out: [w.full(u0 + 0.002), w.full(u1 - 0.002)], in: [w.full(u0 + 0.002), w.full(u1 - 0.002)] }
      : { u0, u1, whole, holes: over.filter((o) => o.hi < t), out: [0, 0], in: [0, 0] };
    if (!whole) {
      // Stones come out in courses, and never the same on both faces.
      const course = b.walls === 'brick' ? 0.15 : 0.27;
      const step = Math.round(t / course) * course + (hash01(i, w.seed, 12) - 0.5) * course * 0.7;
      const [o, n] = [Math.max(w.foot + 0.05, step + (hash01(i, w.seed, 13) - 0.5) * 0.3), Math.max(w.foot + 0.05, step + (hash01(i, w.seed, 14) - 0.5) * 0.3)];
      const tilt = (hash01(i, w.seed, 15) - 0.5) * 0.12;
      col.out = [Math.min(o + tilt, full), Math.min(o - tilt, full)];
      col.in = [Math.min(n + tilt, full), Math.min(n - tilt, full)];
    }
    const last = columns[columns.length - 1];
    if (last?.whole && whole && Math.abs(last.u1 - u0) < 1e-6 && !hard.some((v) => Math.abs(v - u0) < 1e-6)) { last.u1 = u1; last.out[1] = col.out[1]; last.in[1] = col.in[1]; }
    else columns.push(col);
  }
  const face = (c: Column, h0: number, h1: [number, number], d: number, stuff: number, out: boolean) => {
    if (Math.max(h1[0], h1[1]) - h0 < 0.01) return;
    const uv: [number, number][] = [[c.u0, h0], [c.u1, h0], [c.u1, h1[1]], [c.u0, h1[0]]];
    if (out && w.soot) {
      // In pieces of about two feet, so that soot can fade towards its edges.
      const [nu, nh] = [Math.max(1, Math.round((c.u1 - c.u0) / 0.6)), Math.max(1, Math.round((Math.max(h1[0], h1[1]) - Math.max(h0, 0)) / 0.7))];
      const at = (r: number, k: number): [number, number] => { const t = k / nu; const top = h1[0] + (h1[1] - h1[0]) * t; return [c.u0 + (c.u1 - c.u0) * t, h0 + (Math.max(top, h0) - h0) * (r / nh)]; };
      shape.weave(Array.from({ length: nh + 1 }, (_, r) => Array.from({ length: nu + 1 }, (_, k) => spot(...at(r, k), d))), [dy, 0, dx], stuff, at, (r, k) => 0.44 * w.soot!(...at(r, k)));
      return;
    }
    const q: [P, P, P, P] = [spot(c.u0, h0, d), spot(c.u1, h0, d), spot(c.u1, Math.max(h1[1], h0), d), spot(c.u0, Math.max(h1[0], h0), d)];
    if (out) shape.quad(...q, stuff, uv);
    else shape.quad(q[1], q[0], q[3], q[2], stuff, [uv[1]!, uv[0]!, uv[3]!, uv[2]!]);
  };
  const lay = (level: number, a: number, z: number, stuff: number) => shape.quad(spot(a, level, w.from), spot(z, level, w.from), spot(z, level, w.to), spot(a, level, w.to), stuff, [[a, 0], [z, 0], [z, w.from - w.to], [a, w.from - w.to]]);
  for (const c of columns) {
    for (const out of [true, false]) {
      const top = out ? c.out : c.in;
      const d = out ? w.from : w.to;
      const stuff = out ? w.outside : w.inside;
      shape.inside = w.indoor || !out ? 1 : 0;
      // Storey heights travel along, so that the plaster knows where floors, paper and beam holes belong.
      shape.hue = stuff === STUFF.plaster ? clamp((H - 2) * 0.2, 0, 0.44) : 0;
      let h = w.foot;
      for (const o of c.holes) { face(c, h, [o.lo, o.lo], d, stuff, out); h = o.hi; }
      face(c, h, top, d, stuff, out);
    }
    shape.hue = 0;
    // What one sees where the house is cut open above own men. Hidden inside the wall at all other times.
    shape.inside = 1;
    for (let k = 0; k < b.storeys; k++) {
      const level = k * H + cutAbove(H) - 0.004;
      if (level < Math.min(...c.out, ...c.in) && c.holes.every((o) => level <= o.lo || level >= o.hi)) lay(level, c.u0, c.u1, STUFF.core);
    }
    shape.inside = 0;
    if (!c.whole || w.cap) shape.quad(spot(c.u0, c.out[0], w.from), spot(c.u1, c.out[1], w.from), spot(c.u1, c.in[1], w.to), spot(c.u0, c.in[0], w.to), STUFF.core, [[c.u0, 0], [c.u1, 0], [c.u1, w.from - w.to], [c.u0, w.from - w.to]]);
  }
  // Broken sides, where one column stands higher than the next.
  for (let i = 0; i + 1 < columns.length; i++) {
    const [l, r] = [columns[i]!, columns[i + 1]!];
    const [a, z] = [[l.out[1], l.in[1]], [r.out[0], r.in[0]]] as [[number, number], [number, number]];
    if (l.whole && r.whole || Math.abs(a[0] - z[0]) + Math.abs(a[1] - z[1]) < 0.04) continue;
    const left = a[0] + a[1] > z[0] + z[1];
    const [up, low] = left ? [a, z] : [z, a];
    const u = l.u1;
    const way: P = left ? [dx, 0, -dy] : [-dx, 0, dy];
    facing(shape, spot(u, Math.min(low[0], up[0]), w.from), spot(u, Math.min(low[1], up[1]), w.to), spot(u, up[1], w.to), spot(u, up[0], w.from), way, STUFF.core,
      [[0, low[0]], [w.from - w.to, low[1]], [w.from - w.to, up[1]], [0, up[0]]]);
  }
  return (u) => { const c = columns.find((v) => u >= v.u0 && u <= v.u1); return c ? Math.min(...c.out, ...c.in) : 0; };
}

/** What is left of an outer wall after bombs and fire. Ends with a chimney and corners stand longest, and walls break first above their windows. */
function remains(site: Site, e: number, length: number, full: (u: number) => number, stacks: number[]): ((u: number) => number) | null {
  const { d, luck, eaves, b } = site;
  if (d < 0.2) return null;
  const q = smooth(0.2, 1, d);
  const s = luck * 90 + e * 13.7;
  const windows = b.openings.filter((o) => o.edge === e && o.kind !== 'breach');
  return (u) => {
    const high = full(u);
    const broad = noise01(u * 0.21 + s, 3.3, 21) * 0.72 + noise01(u * 0.62 + s, 7.1, 22) * 0.28;
    const fine = noise01(u * 1.7 + s, 1.9, 23);
    if (d > 0.93) {
      const corner = Math.exp(-Math.min(u, length - u) / 0.9) * (hash01(e, Math.round(luck * 999), 24) > 0.62 ? 3.4 : 0.6);
      return 0.12 + 1.7 * broad ** 2.2 + 0.5 * fine + corner * (0.6 + 0.6 * fine);
    }
    // How much of the wall is bitten away here: nothing in most places when the house was hit once, everything but the stump at the end.
    const bite = smooth(1.02 - q * 1.22, 1.24 - q * 1.22, broad + (fine - 0.5) * 0.24 + (windows.some((o) => Math.abs(o.at - u) < o.width * 0.6) ? 0.07 : 0));
    const stump = eaves * (0.62 - 0.5 * q) * (0.35 + 1.2 * noise01(u * 0.45 + s, 9.3, 25)) + 0.35 * fine;
    let left = high - bite * (high - Math.min(high, stump));
    left = Math.max(left, high * Math.exp(-Math.min(u, length - u) / 1.3) * (0.5 + 0.6 * hash01(e + (u > length / 2 ? 1 : 0), Math.round(luck * 999), 26)) * (1 - q * 0.35));
    for (const c of stacks) if (Math.abs(c - u) < 1.1 + fine * 0.5) left = Math.max(left, high * (1 - Math.max(0, Math.abs(c - u) - 0.7) * 0.25));
    return left;
  };
}

/** A chimney falls when its house has lost too much. Where it stands, the wall below it stands too. */
export const stands = (site: Site, r: RoofPlan, k: number): boolean => hash01(k + (r.alongX ? 3 : 0), Math.round(site.luck * 9999), 27) > smooth(0.35, 1.15, site.d) * 0.9;

const LIVED = new Set(['farmhouse', 'house', 'shop', 'manor']);

export function buildWalls(site: Site): void {
  const { shape, b, rng, H, eaves, thick, wall, d } = site;
  const n = b.outline.length;
  const own = rng.fork('walls');
  const hinge = own.next();
  b.outline.forEach((p, e) => {
    const q = b.outline[(e + 1) % n]!;
    const length = Math.hypot(q.x - p.x, q.y - p.y);
    if (length < 0.05) return;
    const [dx, dy] = [(q.x - p.x) / length, (q.y - p.y) / length];
    const spot = (u: number, h: number, o: number): P => site.at(p.x + dx * u + dy * o, h, p.y + dy * u - dx * o);
    const full = (u: number) => eaves + (b.roof === 'none' && d < 0.2 ? 0 : gableAt(site, p.x + dx * u, p.y + dy * u)) - 0.02;
    // Where gables have their tips, and which chimneys stand on this wall.
    const corners: number[] = [];
    const stacks: number[] = [];
    for (const r of site.roofs) for (const end of [0, 1] as const) {
      if (r.joined[end] || r.hips[end]) continue;
      const tip = r.pt(end ? r.l1 : r.l0, r.mid, 0);
      const [u, off] = [(tip[0] - p.x) * dx + (-tip[2] - p.y) * dy, (tip[0] - p.x) * dy - (-tip[2] - p.y) * dx];
      if (Math.abs(off) > 0.4 || u < 0 || u > length) continue;
      corners.push(u);
      r.chimneys.forEach((c, k) => { if (c.end === end && stands(site, r, k)) stacks.push(u); });
    }
    const holes = b.openings.filter((o) => o.edge === e).map((o) => {
      const lo = o.storey * H + (o.kind === 'window' ? 0.9 : 0);
      return { a: Math.max(0.02, o.at - o.width / 2), z: Math.min(length - 0.02, o.at + o.width / 2), lo, hi: Math.min(o.storey * H + (o.kind === 'breach' ? 2.4 : 2.1), eaves - 0.1), o };
    }).filter((h) => h.z > h.a + 0.1);
    const top = buildWall(site, {
      p, q, from: 0, to: -thick, outside: wall, inside: b.kind === 'barn' || b.kind === 'shed' || b.kind === 'factory' ? wall : STUFF.plaster, holes, full, left: remains(site, e, length, full, stacks), corners,
      foot: site.foot, cap: d > 0.04 || b.roof === 'none', seed: Math.round(site.luck * 9999) + e * 31, indoor: false,
      ...(site.burnt && { soot: (u: number, h: number) => holes.reduce((m, v) => {
        // Widest just above the opening, gone after two metres, and never the same twice.
        const up = h - v.hi + 0.25;
        if (up < 0 || up > 2.6) return m;
        const own = 0.45 + 0.9 * hash01(Math.round(v.a * 10), Math.round(v.lo * 10) + e, 48);
        const side = Math.max(0, v.a - u, u - v.z) / (0.25 + up * 0.22);
        return Math.max(m, own * Math.max(0, 1 - up / 2.4) * Math.max(0, 1 - side));
      }, 0) }),
    });
    const box = (u: number, h: number, o: number, hw: number, high: number, hd: number, stuff: number, turn = 0) => { const m = spot(u, h, o); shape.box(m[0], m[1], m[2], hw, high, hd, Math.atan2(dy, dx) + turn, stuff); };
    const upright = (u0: number, u1: number, h0: number, h1: number, o: number, stuff: number) => shape.quad(spot(u0, h0, o), spot(u1, h0, o), spot(u1, h1, o), spot(u0, h1, o), stuff, [[u0, h0], [u1, h0], [u1, h1], [u0, h1]]);
    const trim = b.walls === 'stone' ? STUFF.trim : wall;
    for (const { a, z, lo, hi, o } of holes) {
      const m = (a + z) / 2;
      const high = Math.min(top(a + 0.05), top(m), top(z - 0.05));
      // The thickness of the wall shows in the opening.
      const jamb = (u: number, side: number, h1: number) => { if (h1 > lo + 0.05) facing(shape, spot(u, lo, 0), spot(u, lo, -thick), spot(u, h1, -thick), spot(u, h1, 0), [dx * side, 0, -dy * side], trim, [[0, lo], [thick, lo], [thick, h1], [0, h1]]); };
      jamb(a, 1, Math.min(hi, top(a - 0.03)));
      jamb(z, -1, Math.min(hi, top(z + 0.03)));
      if (high >= lo - 0.3) shape.quad(spot(a, lo, 0), spot(z, lo, 0), spot(z, lo, -thick), spot(a, lo, -thick), trim);
      if (high < hi + 0.2 || o.kind === 'breach') continue;
      const masonry = b.walls === 'stone' || b.walls === 'brick' || b.walls === 'clay';
      const frame = b.walls === 'timber' || b.walls === 'clay' ? STUFF.wood : STUFF.trim;
      if (masonry) {
        // Dressed stones around the opening stand out a little, as every Norman mason made them.
        box(m, hi, 0.0, (z - a) / 2 + 0.2, 0.24, 0.05, frame);
        if (b.walls !== 'clay' && d < 0.8) for (let h = lo, k = 0; h < hi - 0.05; h += 0.4, k++) for (const s of [-1, 1]) {
          const wide = k % 2 ? 0.26 : 0.15;
          upright(s < 0 ? a - wide : z, s < 0 ? a : z + wide, h, Math.min(h + 0.38, hi), 0.03, STUFF.trim);
        }
      }
      // Fire leaves no wood.
      if (site.burnt) { if (o.kind === 'window') box(m, lo - 0.09, 0.05, (z - a) / 2 + 0.12, 0.1, 0.13, frame === STUFF.wood ? wall : frame); continue; }
      const broken = d > 0.05 && own.next() < d * 1.7;
      if (o.kind === 'window') {
        box(m, lo - 0.09, 0.05, (z - a) / 2 + 0.12, 0.1, 0.13, frame);
        const g = -Math.min(0.2, thick * 0.55);
        if (!broken) upright(a, z, lo, hi, g, STUFF.dark);
        const bar = (u0: number, u1: number, v0: number, v1: number) => box((u0 + u1) / 2, v0, g + 0.03, (u1 - u0) / 2, v1 - v0, 0.028, STUFF.paint);
        shape.hue = 0.36;
        for (const [u0, u1, v0, v1] of [[a, z, lo, lo + 0.07], [a, z, hi - 0.07, hi], [a, a + 0.07, lo, hi], [z - 0.07, z, lo, hi]] as const) bar(u0, u1, v0, v1);
        if (!broken || own.chance(0.4)) { bar(m - 0.035, m + 0.035, lo, hi); bar(a, z, lo + (hi - lo) * 0.62, lo + (hi - lo) * 0.62 + 0.035); }
        shape.hue = 0;
        if (LIVED.has(b.kind) && z - a < 1.7) {
          // Shutters, some closed against splinters, most open, a few half off their hinges.
          const half = (z - a) / 2;
          const closed = own.chance(0.12);
          for (const s of [-1, 1]) {
            if (own.chance(broken ? 0.5 : 0.07) || (s < 0 ? a - half < 0.1 : z + half > length - 0.1)) continue;
            const ajar = closed ? Math.PI : own.chance(0.72) ? own.range(0.02, 0.09) : own.range(0.3, 1.5);
            const turn = s < 0 ? ajar : -ajar;
            const at = s < 0 ? a : z;
            const mid = spot(at + s * Math.cos(ajar) * half * 0.5, lo + (broken && own.chance(0.3) ? -0.12 : 0), 0.055 + Math.sin(ajar) * half * 0.5);
            shape.hue = hinge * 0.33;
            shape.box(mid[0], mid[1], mid[2], half * 0.5 - 0.01, hi - lo, 0.022, Math.atan2(dy, dx) - turn, STUFF.paint);
            shape.hue = 0;
          }
        }
      } else {
        const g = -thick * 0.45;
        const plain = b.kind === 'barn' || b.kind === 'shed' || b.kind === 'factory' ? STUFF.wood : STUFF.paint;
        shape.hue = hinge * 0.33;
        if (own.chance(broken ? 0.2 : 0.55)) upright(a, z, lo, hi, g, plain);
        else if (!broken || own.chance(0.5)) {
          // Left open, inwards.
          const ajar = own.range(1.1, 1.75);
          const [c, s] = [Math.cos(ajar), Math.sin(ajar)];
          facing(shape, spot(a, lo, -thick), spot(a + c * (z - a), lo, -thick - s * (z - a)), spot(a + c * (z - a), hi, -thick - s * (z - a)), spot(a, hi, -thick), [-dy, 0, -dx], plain, [[0, lo], [z - a, lo], [z - a, hi], [0, hi]]);
        }
        shape.hue = 0;
        if (o.storey === 0) box(m, -0.16, 0.24, (z - a) / 2 + 0.18, 0.17, 0.27, STUFF.flags);
      }
    }
    // Dressed corner stones.
    if (b.walls === 'stone' && b.kind !== 'shed') for (const s of [0, 1]) {
      const stop = Math.min(eaves - 0.3, top(s ? length - 0.2 : 0.2) - 0.32);
      for (let h = 0, k = s; h < stop; h += 0.42, k++) {
        const wide = k % 2 ? 0.46 : 0.28;
        upright(s ? length - wide : 0, s ? length : wide, h, h + 0.40, 0.02, STUFF.trim);
      }
    }
    if (b.kind === 'church' && b.storeys === 1 && length > 9) nave(site, length, top, spot, box);
  });
}

/** Buttresses and tall pointed windows of a village church. */
function nave(site: Site, length: number, top: (u: number) => number, spot: (u: number, h: number, o: number) => P, box: (u: number, h: number, o: number, hw: number, high: number, hd: number, stuff: number) => void): void {
  const { shape, eaves } = site;
  const bays = Math.max(2, Math.round(length / 4.3));
  const step = length / bays;
  for (let k = 0; k <= bays; k++) {
    const u = Math.min(length - 0.35, Math.max(0.35, k * step));
    const h = Math.min(eaves * 0.82, top(u) - 0.2);
    if (h < 0.4) continue;
    box(u, site.foot, 0.32, 0.32, h * 0.55 - site.foot, 0.42, STUFF.stone);
    box(u, h * 0.55, 0.2, 0.3, h * 0.45, 0.26, STUFF.stone);
    for (const [y, o, w] of [[h * 0.55, 0.76, 0.34], [h, 0.48, 0.32]] as const) shape.quad(spot(u - w, y, o), spot(u + w, y, o), spot(u + w, y + 0.3, 0.02), spot(u - w, y + 0.3, 0.02), STUFF.flags);
  }
  for (let k = 0; k < bays; k++) {
    const u = (k + 0.5) * step;
    const [lo, w] = [Math.min(2.5, eaves * 0.42), 0.46];
    const hi = Math.min(eaves - 0.95, lo + 2.9);
    if (hi < lo + 0.8 || top(u) < hi + 0.75) continue;
    for (const [grow, o, stuff] of [[0.17, 0.012, STUFF.trim], [0, 0.026, STUFF.dark]] as const) {
      const [a, z, l] = [u - w - grow, u + w + grow, lo - grow];
      shape.quad(spot(a, l, o), spot(z, l, o), spot(z, hi, o), spot(a, hi, o), stuff, [[a, l], [z, l], [z, hi], [a, hi]]);
      shape.quad(spot(a, hi, o), spot(z, hi, o), spot(u + w * 0.45, hi + 0.42 + grow, o), spot(u - w * 0.45, hi + 0.42 + grow, o), stuff);
      shape.tri(spot(u - w * 0.45, hi + 0.42 + grow, o), spot(u + w * 0.45, hi + 0.42 + grow, o), spot(u, hi + 0.62 + grow * 1.4, o), stuff, [[0, 0], [w, 0], [w / 2, 0.3]]);
    }
    for (const x of [-0.16, 0.16]) shape.quad(spot(u + x - 0.022, lo, 0.034), spot(u + x + 0.022, lo, 0.034), spot(u + x + 0.022, hi + 0.35, 0.034), spot(u + x - 0.022, hi + 0.35, 0.034), STUFF.trim);
  }
}

/** Walls between rooms: thin, plastered on both sides, and the first to go. */
export function buildPartitions(site: Site): void {
  const { b, d, luck, H, eaves } = site;
  b.innerWalls.forEach((w, i) => {
    const l = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y);
    // Walls of laths and plaster have burnt with the floors.
    if (l < 0.2 || (d > 0.93 || site.burnt) && hash01(i, Math.round(luck * 999), 28) > 0.3) return;
    const s = luck * 70 + i * 17.3;
    const holes = w.doorAt === undefined ? [] : Array.from({ length: b.storeys }, (_, k) => ({ a: w.doorAt! - 0.5, z: w.doorAt! + 0.5, lo: k * H + 0.02, hi: k * H + 2.05 }));
    const q = smooth(0.15, 0.85, d);
    buildWall(site, {
      p: w.a, q: w.b, from: 0.08, to: -0.08, outside: STUFF.plaster, inside: STUFF.plaster, holes, full: () => eaves - 0.1, corners: [], foot: 0, cap: true, seed: 500 + i * 37 + Math.round(luck * 9999), indoor: true,
      left: d < 0.2 ? null : (u) => eaves * (1.1 - q * 1.25) * (0.5 + 1.1 * noise01(u * 0.4 + s, 2.2, 29)) + 0.6 * noise01(u * 1.9 + s, 4.4, 30),
    });
  });
}
