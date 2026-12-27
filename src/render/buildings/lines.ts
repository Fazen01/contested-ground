import type { BattleMap, LineFeature } from '../../shared/index.ts';
import { createRng } from '../../shared/index.ts';
import { groundHeight, walk } from '../core/height.ts';
import { noise01 } from '../core/noise.ts';
import { slice, solidParts } from '../ground/bake.ts';
import type { P } from './shape.ts';
import { STUFF, Shape } from './shape.ts';

/** Earth banks below hedges, stone walls, fences, wire, gates: everything long and thin that stands on the ground. */
export function buildLines(map: BattleMap, gaps: { lineId: string; from: number; to: number }[]): Shape {
  const shape = new Shape();
  for (const line of map.lines) {
    const broken = gaps.filter((g) => g.lineId === line.id).map((g) => ({ from: g.from, to: g.to, kind: 'hole' as const }));
    const whole: LineFeature = broken.length ? { ...line, gaps: [...line.gaps, ...broken] } : line;
    const rng = createRng(map.seed).fork(line.id);
    if (line.kind === 'bocage') for (const p of solidParts(whole)) bank(shape, map, p.points, p.from, line, rng.next());
    else if (line.kind === 'stoneWall') for (const p of solidParts(whole)) wall(shape, map, p.points, line, rng.fork(`coping ${Math.round(p.from)}`));
    // Around the gardens of Ukraine stand woven fences.
    else if (line.kind === 'fence' && (map.season === 'winter' || map.season === 'thaw')) for (const p of solidParts(whole)) wattle(shape, map, p.points, line, rng.fork(`${p.from}`));
    else if (line.kind === 'fence') for (const p of solidParts(whole)) fence(shape, map, p.points, line, rng.fork(`${p.from}`));
    else if (line.kind === 'railway') for (const g of line.gaps) crossing(shape, map, line, g.from, g.to);
    else if (line.kind === 'wire') for (const p of solidParts(whole)) wire(shape, map, p.points, line);
    if (line.kind === 'bocage' || line.kind === 'stoneWall' || line.kind === 'hedge' || line.kind === 'fence') {
      for (const g of line.gaps) if (g.kind === 'gate' && g.to - g.from > 2.2 && g.to - g.from < 6.5 && rng.chance(0.62)) gate(shape, map, line, g.from, g.to, rng.chance(0.5) ? 1 : -1, rng.range(0.9, 1.6));
    }
  }
  return shape;
}

/** Where a road goes over the railway: boards between and beside the rails, so that carts and tanks can cross. */
function crossing(shape: Shape, map: BattleMap, line: LineFeature, from: number, to: number): void {
  const steps = walk(slice(line.points, from - 0.6, to + 0.6), 1.2);
  steps.forEach((p, i) => {
    const q = steps[i + 1];
    if (!q) return;
    const at = (o: { x: number; y: number; dx: number; dy: number }, d: number, h: number): P => {
      const x = o.x - o.dy * d;
      const y = o.y + o.dx * d;
      return [x, groundHeight(map, x, y) + h, -y];
    };
    for (const d of [-0.74, 0.74]) shape.bar(at(p, d, 0.13), at(q, d, 0.13), 0.034, STUFF.rail);
    for (const d of [-1.55, -1.32, -1.09, -0.5, -0.25, 0, 0.25, 0.5, 1.09, 1.32, 1.55]) shape.bar(at(p, d, 0.05), at(q, d, 0.05), 0.11, STUFF.planks, 0.6);
  });
}

function bank(shape: Shape, map: BattleMap, points: { x: number; y: number }[], from: number, line: LineFeature, luck: number): void {
  const steps = walk(points, 1.1);
  const end = points[points.length - 1]!;
  const last = steps[steps.length - 1];
  if (last) steps.push({ ...last, x: end.x, y: end.y, along: last.along + 1 });
  const high = Math.min(1.5, line.height * 0.4);
  const rows: P[][] = [];
  const side = [-1, -0.78, -0.42, 0, 0.42, 0.78, 1];
  const lift = [-0.35, 0.42, 0.9, 1, 0.9, 0.42, -0.35];
  steps.forEach((p, i) => {
    const edge = Math.min(1, Math.min(i, steps.length - 1 - i) * 0.75 + 0.02);
    const along = from + p.along;
    rows.push(side.map((s, k) => {
      const n = noise01(along * 0.55 + k * 7 + luck * 50, k * 3 + luck * 9, 2) - 0.5;
      const w = (line.width / 2) * 0.96 * (1 + n * 0.22) * (0.55 + 0.45 * edge);
      const x = p.x - p.dy * s * w;
      const y = p.y + p.dx * s * w;
      return [x, groundHeight(map, x, y) + high * lift[k]! * edge * (1 + n * 0.5) - (1 - edge) * 0.1, -y] as P;
    }));
  });
  if (rows.length > 1) shape.sheet(rows, STUFF.bank, (r, c) => [r, c]);
}

/** Field stones, and on top of them slabs, each split and laid by hand: none as long, as wide or as level as the next. Here and there one is gone. */
function wall(shape: Shape, map: BattleMap, points: { x: number; y: number }[], line: LineFeature, rng: { range(a: number, b: number): number; chance(p: number): boolean }): void {
  const steps = walk(points, 0.75);
  const end = points[points.length - 1]!;
  const last = steps[steps.length - 1];
  if (!last) return;
  steps.push({ ...last, x: end.x, y: end.y, along: last.along + 0.5 });
  const half = Math.max(0.22, Math.min(line.width / 2, 0.35));
  let before: { l: P; r: P; lt: P; rt: P; u: number } | null = null;
  const tops: { u: number; l: P; r: P }[] = [];
  for (const p of steps) {
    const h = line.height * (0.93 + (noise01(p.x * 0.7, p.y * 0.7, 4) - 0.5) * 0.24);
    const g = groundHeight(map, p.x, p.y);
    const at = (s: number, y: number): P => [p.x - p.dy * s, g + y, -(p.y + p.dx * s)];
    const w = half * (0.92 + noise01(p.x * 1.3, p.y * 1.3, 8) * 0.16);
    const now = { l: at(w, -0.3), r: at(-w, -0.3), lt: at(w * 0.86, h - 0.1), rt: at(-w * 0.86, h - 0.1), u: p.along };
    tops.push({ u: p.along, l: now.lt, r: now.rt });
    if (before) {
      const uv = (a: number, b: number): [number, number][] => [[before!.u, a], [now.u, a], [now.u, b], [before!.u, b]];
      const rv = (a: number, b: number): [number, number][] => [[now.u, a], [before!.u, a], [before!.u, b], [now.u, b]];
      shape.quad(before.r, now.r, now.rt, before.rt, STUFF.stone, uv(0, h));
      shape.quad(now.l, before.l, before.lt, now.lt, STUFF.stone, rv(0, h));
      shape.quad(before.rt, now.rt, now.lt, before.lt, STUFF.stone, uv(h, h + half * 1.7));
    }
    if (!before || p === steps[steps.length - 1]) {
      const f = !before;
      if (f) shape.quad(now.l, now.r, now.rt, now.lt, STUFF.stone);
      else shape.quad(now.r, now.l, now.lt, now.rt, STUFF.stone);
    }
    before = now;
  }
  const total = tops[tops.length - 1]!.u;
  let k = 0;
  const cut = (u: number): { l: P; r: P } => {
    while (k > 0 && tops[k]!.u > u) k--;
    while (k < tops.length - 2 && tops[k + 1]!.u < u) k++;
    const [a, b] = [tops[k]!, tops[k + 1] ?? tops[k]!];
    const t = b.u > a.u ? (u - a.u) / (b.u - a.u) : 0;
    const mix = (p: P, q: P): P => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
    return { l: mix(a.l, b.l), r: mix(a.r, b.r) };
  };
  for (let u = 0; u < total - 0.12;) {
    const long = Math.min(rng.range(0.34, 0.86), total - u);
    const ends = [cut(u + rng.range(0, 0.03)), cut(u + long - rng.range(0, 0.03))];
    u += long;
    const thick = rng.range(0.08, 0.15);
    const lean = rng.range(-0.025, 0.025);
    shape.hue = rng.range(0, 0.43);
    if (rng.chance(0.045)) continue;
    // Each corner stands out over the wall as far as the stone happened to be.
    const corner = (e: { l: P; r: P }, s: number, up: number): P => {
      const out = 0.5 + (rng.range(0.52, 0.64)) * s;
      return [e.r[0] + (e.l[0] - e.r[0]) * out, e.l[1] + up + lean * s, e.r[2] + (e.l[2] - e.r[2]) * out];
    };
    const [ar, br, bl, al] = [corner(ends[0]!, -1, thick), corner(ends[1]!, -1, thick), corner(ends[1]!, 1, thick), corner(ends[0]!, 1, thick)] as [P, P, P, P];
    const low = (p: P): P => [p[0], p[1] - thick - 0.03, p[2]];
    shape.quad(ar, br, bl, al, STUFF.coping, [[-1, -1], [1, -1], [1, 1], [-1, 1]]);
    shape.quad(low(ar), low(br), br, ar, STUFF.coping, [[-1, 0.4], [1, 0.4], [1, 0.8], [-1, 0.8]]);
    shape.quad(low(bl), low(al), al, bl, STUFF.coping, [[1, 0.4], [-1, 0.4], [-1, 0.8], [1, 0.8]]);
    if (u >= total - 0.12 || u === long) for (const [p, q] of u === long ? [[al, ar]] : [[br, bl]]) shape.quad(low(p!), low(q!), q!, p!, STUFF.coping, [[-1, 0.4], [1, 0.4], [1, 0.8], [-1, 0.8]]);
  }
  shape.hue = 0;
}

function fence(shape: Shape, map: BattleMap, points: { x: number; y: number }[], line: LineFeature, rng: { range(a: number, b: number): number; chance(p: number): boolean }): void {
  const posts = walk(points, 2.4);
  const tops = posts.map((p) => {
    const g = groundHeight(map, p.x, p.y);
    const lean = rng.range(-0.08, 0.08);
    const h = line.height * rng.range(0.92, 1.06);
    const top: P = [p.x + lean, g + h, -p.y + rng.range(-0.05, 0.05)];
    shape.bar([p.x, g - 0.2, -p.y], top, 0.055, STUFF.rail);
    return { top, g, p };
  });
  for (let i = 0; i + 1 < tops.length; i++) {
    const a = tops[i]!;
    const b = tops[i + 1]!;
    for (const k of [0.88, 0.5]) {
      if (rng.chance(0.06)) continue;
      const q = (t: typeof a, d: number): P => [t.p.x + (t.top[0] - t.p.x) * k - t.p.dy * 0.06, t.g + line.height * k + d, t.top[2]];
      shape.bar(q(a, rng.range(-0.05, 0.05)), q(b, rng.chance(0.05) ? -line.height * k : rng.range(-0.05, 0.05)), 0.04, STUFF.rail, 0.6);
    }
  }
}

function wattle(shape: Shape, map: BattleMap, points: { x: number; y: number }[], line: LineFeature, rng: { range(a: number, b: number): number; chance(p: number): boolean }): void {
  const steps = walk(points, 0.9).map((p) => {
    // Panels lean, sag and here and there have gone into the stove.
    const lean = (noise01(p.along / 6, line.points[0]!.x, 3) - 0.5) * 0.5;
    return { p, g: groundHeight(map, p.x, p.y), h: line.height * (0.78 + 0.3 * noise01(p.along / 2.6, line.points[0]!.y, 5)), lean, gone: noise01(p.along / 4.2, line.points[0]!.x, 8) > 0.86 };
  });
  steps.forEach((a, i) => {
    const at = (s: typeof a, up: number, d: number): P => [s.p.x - s.p.dy * (d + s.lean * up), s.g + s.h * up, -(s.p.y + s.p.dx * (d + s.lean * up))];
    if (!a.gone || i % 2 === 0) shape.bar(at(a, -0.12, 0), at(a, 1.1 + rng.range(0, 0.16), 0), 0.026, STUFF.rail);
    const b = steps[i + 1];
    if (!b || a.gone) return;
    const [u0, u1] = [a.p.along, b.p.along];
    for (const d of [0.035, -0.035]) {
      const q: [P, P, P, P] = [at(a, 0, d), at(b, 0, d), at(b, 1, d), at(a, 1, d)];
      if (d > 0) shape.quad(q[1], q[0], q[3], q[2], STUFF.wattle, [[u1, 0], [u0, 0], [u0, a.h], [u1, b.h]]);
      else shape.quad(...q, STUFF.wattle, [[u0, 0], [u1, 0], [u1, b.h], [u0, a.h]]);
    }
    shape.quad(at(a, 1, -0.035), at(b, 1, -0.035), at(b, 1, 0.035), at(a, 1, 0.035), STUFF.wattle, [[u0, 0], [u1, 0], [u1, 0.07], [u0, 0.07]]);
  });
}

function wire(shape: Shape, map: BattleMap, points: { x: number; y: number }[], line: LineFeature): void {
  const r = Math.min(line.height, 0.95) / 2;
  let before: P | null = null;
  for (const p of walk(points, 0.075)) {
    const a = (p.along / 0.42) * Math.PI * 2;
    const g = groundHeight(map, p.x, p.y);
    const s = Math.cos(a) * r * (0.92 + 0.16 * noise01(p.along, 3, 1));
    const now: P = [p.x - p.dy * s, g + r + Math.sin(a) * r, -(p.y + p.dx * s)];
    if (before) shape.bar(before, now, 0.0085, STUFF.wire);
    before = now;
  }
  for (const p of walk(points, 3.2)) {
    const g = groundHeight(map, p.x, p.y);
    shape.bar([p.x, g - 0.1, -p.y], [p.x, g + line.height * 1.1, -p.y], 0.035, STUFF.rail);
  }
}

/** Five-barred field gate, standing open. */
function gate(shape: Shape, map: BattleMap, line: LineFeature, from: number, to: number, way: number, swing: number): void {
  const spots = walk(line.points, 0.5);
  const near = spots.reduce((a, b) => (Math.abs(b.along - from) < Math.abs(a.along - from) ? b : a), spots[0]!);
  if (!near) return;
  const wide = to - from - 0.5;
  const a = Math.atan2(near.dy, near.dx) + swing * way;
  const x0 = near.x + near.dx * 0.25;
  const y0 = near.y + near.dy * 0.25;
  const at = (l: number, h: number): P => {
    const x = x0 + Math.cos(a) * l;
    const y = y0 + Math.sin(a) * l;
    return [x, groundHeight(map, x0, y0) + h, -y];
  };
  shape.bar([x0, groundHeight(map, x0, y0) - 0.2, -y0], at(0, 1.45), 0.09, STUFF.wood);
  const far = to + 0.05;
  const other = spots.reduce((p, q) => (Math.abs(q.along - far) < Math.abs(p.along - far) ? q : p), spots[0]!);
  shape.bar([other.x, groundHeight(map, other.x, other.y) - 0.2, -other.y], [other.x, groundHeight(map, other.x, other.y) + 1.4, -other.y], 0.09, STUFF.wood);
  for (const h of [0.25, 0.48, 0.72, 0.97, 1.2]) shape.bar(at(0.08, h), at(wide, h), 0.032, STUFF.rail, 0.6);
  shape.bar(at(0.1, 0.2), at(wide - 0.05, 1.2), 0.03, STUFF.rail, 0.6);
  shape.bar(at(wide, 0.15), at(wide, 1.3), 0.045, STUFF.rail);
}
