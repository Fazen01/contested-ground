import type { BattleMap, Prop } from '../../shared/index.ts';
import { SURFACES, createRng } from '../../shared/index.ts';
import { fallenTrunk, groundHeight } from '../core/height.ts';
import { noise01 } from '../core/noise.ts';
import { buildJunkers } from './planes.ts';
import { rock } from './ruins.ts';
import type { P } from './shape.ts';
import { STUFF, Shape } from './shape.ts';

type Maker = (t: Tool, r: (a: number, b: number) => number) => void;
/** Builds in the prop's own space: x = right, y = up, z = forward, in metres. */
class Tool {
  private shape: Shape;
  private at: (x: number, y: number, z: number) => P;
  readonly turn: number;
  readonly prop: Prop;
  readonly map: BattleMap;
  /** Where things go that are seen only from close by, and how many of them each prop may have (1 = all). */
  private fine: Shape;
  readonly share: number;
  constructor(shape: Shape, p: Prop, map: BattleMap, fine: Shape, share: number) {
    this.fine = fine;
    fine.base = groundHeight(map, p.at.x, p.at.y);
    fine.inside = shape.inside;
    this.share = share;
    this.prop = p;
    this.map = map;
    this.shape = shape;
    const g = groundHeight(map, p.at.x, p.at.y);
    shape.base = g;
    const s = Math.sin(p.heading);
    const c = Math.cos(p.heading);
    // Heading: 0 = north, clockwise. Shape boxes turn from east, counter-clockwise.
    this.turn = -p.heading;
    this.at = (x, y, z) => [p.at.x + x * c + z * s, g + y, -(p.at.y - x * s + z * c)];
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, stuff: number, turn = 0): void {
    const [a, b, c] = this.at(x, y, z);
    this.shape.box(a, b, c, w / 2, h, d / 2, this.turn + turn, stuff);
  }
  bar(a: P, b: P, r: number, stuff: number, flat = 1): void {
    this.shape.bar(this.at(...a), this.at(...b), r, stuff, flat);
  }
  /** Round thing around an upright middle line: list of (radius, height). */
  lathe(x: number, z: number, profile: [number, number][], stuff: number, sides = 12, wob = 0): void {
    for (let l = 0; l + 1 < profile.length; l++) {
      for (let k = 0; k < sides; k++) {
        const p = (i: number, [r, y]: [number, number]): P => {
          const a = ((i % sides) / sides) * Math.PI * 2;
          const q = r * (1 + (noise01(i % sides, l + x, 11) - 0.5) * wob);
          return this.at(x + Math.cos(a) * q, y, z + Math.sin(a) * q);
        };
        this.shape.quad(p(k, profile[l]!), p(k + 1, profile[l]!), p(k + 1, profile[l + 1]!), p(k, profile[l + 1]!), stuff);
      }
    }
  }
  /** Standing wheel with its axle along x. */
  wheel(x: number, y: number, z: number, r: number, wide: number, stuff: number): void {
    const n = 14;
    const p = (k: number, q: number): P => [x, y + Math.sin((k / n) * Math.PI * 2) * q, z + Math.cos((k / n) * Math.PI * 2) * q];
    for (let k = 0; k < n; k++) this.bar(p(k, r), p(k + 1, r), wide, stuff);
    for (let k = 0; k < 8; k++) this.bar([x, y, z], p((k * n) / 8, r), 0.022, stuff);
    this.bar([x - 0.12, y, z], [x + 0.12, y, z], 0.09, stuff);
  }
  heap(w: number, d: number, h: number, stuff: number, rough = 0.5, seed = 0, square = 0): void {
    this.shape.mound(this.at, w, d, h, stuff, rough, seed, square);
  }
  /** Rubble shovelled aside: runs out into single stones, with larger ones and a beam or two on top. */
  pile(w: number, d: number, h: number, r: (a: number, b: number) => number): void {
    const seed = r(0, 50);
    const n = 9;
    const high = (u: number, v: number) => {
      const q = Math.hypot(u, v) * (1 + (noise01(u * 1.3 + seed, v * 1.3, 61) - 0.5) * 0.9);
      return h * Math.max(0, 1 - q * q) * (0.55 + 0.9 * noise01(u * 2.2 + seed, v * 2.2, 62)) - (q > 0.95 ? 0.3 : 0);
    };
    const rows = Array.from({ length: n + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i): [number, number] => [(i / n) * 2.2 - 1.1, (j / n) * 2.2 - 1.1]));
    this.shape.sheet(rows.map((l) => l.map(([u, v]) => this.at((u * w) / 2, high(u, v), (v * d) / 2))), STUFF.rubble, (j, i) => [high(...rows[j]![i]!), 0]);
    const rng = { range: r, next: () => r(0, 1) };
    for (let k = 0; k < 16; k++) {
      const [u, v] = [r(-0.95, 0.95), r(-0.95, 0.95)];
      const up = high(u, v);
      if (up < -0.05) continue;
      const size = 0.10 + 0.32 * r(0, 1) ** 2.4;
      const [x, y, z] = this.at((u * w) / 2, Math.max(0, up) + size * 0.15, (v * d) / 2);
      this.shape.hue = r(0, 0.44);
      rock(this.shape, x, y, z, [size * r(0.8, 1.3), size * r(0.5, 0.8), size], rng, STUFF.block);
    }
    this.shape.hue = 0;
    for (let k = 0; k < 2; k++) {
      const [u, v, a, l] = [r(-0.5, 0.5), r(-0.5, 0.5), r(0, 6.3), r(0.4, 0.9)];
      const [u1, v1] = [u + Math.cos(a) * l, v + Math.sin(a) * l];
      this.bar([(u * w) / 2, Math.max(0, high(u, v)) + 0.12, (v * d) / 2], [(u1 * w) / 2, Math.max(0, high(u1, v1)) + 0.05, (v1 * d) / 2], r(0.035, 0.08), STUFF.fallen);
    }
  }
  /** Soft round thing like a haystack: (radius, height) from the ground to the top, lumpy and a little crooked. */
  stack(profile: [number, number][], stuff: number, rough: number, seed: number, sides = 44): P[][] {
    const rows = profile.map(([r, y], l) => Array.from({ length: sides + 1 }, (_, i): P => {
      const a = ((i % sides) / sides) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const lump = (noise01(c * 1.3 + seed, s * 1.3 + y * 0.6, 21) - 0.5) * 1.1 + (noise01(c * 4.2 + seed, s * 4.2 + y * 1.7, 22) - 0.5) * 0.7;
      const q = r * (1 + lump * rough) + (noise01((i % sides) * 0.9, l * 0.8 + seed, 23) - 0.5) * rough * 0.9 * Math.min(1, r);
      return [c * q + y * 0.03, y + (noise01(c * 2.1 + 9, s * 2.1 + seed, 24) - 0.5) * rough * 0.9 * Math.min(1, y), s * q];
    }));
    let up = 0;
    const along = profile.map(([r, y], l) => (up += l ? Math.hypot(r - profile[l - 1]![0], y - profile[l - 1]![1]) : 0));
    this.shape.sheet(rows.map((l) => l.map((p) => this.at(...p))), stuff, (r, c) => [(c / sides) * 12, along[r]!]);
    return rows;
  }
  /** Locks of hay that hang out of a stack or a load, combed downwards by the rain: they make its outline and its shadow rough. */
  shag(rows: P[][], count: number, long: [number, number], wide: [number, number], stuff: number, r: (a: number, b: number) => number): void {
    const less = (p: P, q: P): P => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
    const plus = (p: P, q: P, k: number): P => [p[0] + q[0] * k, p[1] + q[1] * k, p[2] + q[2] * k];
    const cross = (p: P, q: P): P => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const unit = (p: P): P => { const l = Math.hypot(...p) || 1; return [p[0] / l, p[1] / l, p[2] / l]; };
    const all = rows.flat();
    const mid = [0, 1, 2].map((k) => all.reduce((s, p) => s + p[k]!, 0) / all.length) as P;
    const cells: { j: number; i: number; sum: number }[] = [];
    let sum = 0;
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < rows[j]!.length; i++) {
      const o = rows[j]![i]!;
      sum += Math.hypot(...cross(less(rows[j]![i + 1]!, o), less(rows[j + 1]![i]!, o)));
      cells.push({ j, i, sum });
    }
    for (let k = 0; k < count; k++) {
      const pick = r(0, sum);
      const { j, i } = cells.find((c) => c.sum >= pick)!;
      const o = rows[j]![i]!;
      const [e, f] = [less(rows[j]![i + 1]!, o), less(rows[j + 1]![i]!, o)];
      let n = unit(cross(e, f));
      const at = plus(plus(o, e, r(0, 1)), f, r(0, 1));
      const out = less(at, mid);
      if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = [-n[0], -n[1], -n[2]];
      const down: P = [n[0] * n[1] + r(-0.55, 0.55), n[1] * n[1] - 1 + r(-0.4, 0.3), n[2] * n[1] + r(-0.55, 0.55)];
      this.lock(at, unit(plus(unit(down), n, r(0.03, 0.26))), n, r(...long), r(...wide), stuff, r);
    }
  }
  /** One lock: stalks that hang together at one end and spread at the other. */
  lock(at: P, way: P, n: P, long: number, wide: number, stuff: number, r: (a: number, b: number) => number): void {
    const side: P = [n[1] * way[2] - n[2] * way[1], n[2] * way[0] - n[0] * way[2], n[0] * way[1] - n[1] * way[0]];
    for (const k of [-1, 0, 1]) {
      const lean = (k * wide * r(0.5, 1.2)) / long;
      this.blade([at[0] + side[0] * k * wide * 0.2, at[1] + side[1] * k * wide * 0.2, at[2] + side[2] * k * wide * 0.2], [way[0] + side[0] * lean, way[1] + side[1] * lean, way[2] + side[2] * lean], n, long * r(0.6, 1), wide * r(0.22, 0.4), stuff, r);
    }
  }
  /** A few stalks: one thin three-cornered face, lit like what it lies on. */
  blade(at: P, way: P, n: P, long: number, wide: number, stuff: number, r: (a: number, b: number) => number): void {
    const side: P = [n[1] * way[2] - n[2] * way[1], n[2] * way[0] - n[0] * way[2], n[0] * way[1] - n[1] * way[0]];
    const put = (u: number, v: number): P => this.at(at[0] + way[0] * v + side[0] * u, at[1] + way[1] * v + side[1] * u - v * v * 0.12 * Math.abs(way[1]), at[2] + way[2] * v + side[2] * u);
    const [o, q] = [this.at(...at), this.at(at[0] + n[0] + r(-0.22, 0.22), at[1] + n[1] + 0.12, at[2] + n[2] + r(-0.22, 0.22))];
    const l = Math.hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]) || 1;
    const up: P = [(q[0] - o[0]) / l, (q[1] - o[1]) / l, (q[2] - o[2]) / l];
    this.fine.hue = r(0.02, 0.43);
    const [a, b, c] = ([[-wide / 2, 0], [wide / 2, 0], [0, long]] as const).map(([x, y]) => this.fine.point(put(x, y), up, stuff, x, 100 + y)) as [number, number, number];
    this.fine.face(a, b, c);
  }
  junkers(burnt: boolean, r: (a: number, b: number) => number): void {
    buildJunkers(this.shape, this.at, (x, z) => { const p = this.at(x, 0, z); return groundHeight(this.map, p[0], -p[2]) - p[1]; }, burnt, r);
  }
  /** The straw of a whole field in one long loaf: round at one end, cut off at the other, where it is fetched from and cattle have eaten into it. */
  rick(w: number, d: number, h: number, stuff: number, seed: number): P[][] {
    const half = [[0.84, -0.04], [0.93, 0.10], [0.99, 0.26], [1.0, 0.42], [0.95, 0.58], [0.82, 0.73], [0.62, 0.86], [0.36, 0.96], [0.12, 1.0]] as const;
    const section = [...half.map(([x, y]) => [-x, y] as const), ...[...half].reverse().map(([x, y]) => [x, y] as const)];
    const n = 26;
    const cut = d * 0.46;
    const lump = (a: number, b: number) => (noise01(a * 0.55 + seed, b * 0.7, 26) - 0.5) * 0.9 + (noise01(a * 1.9 + seed, b * 2.3, 27) - 0.5) * 0.5;
    const rows: P[][] = [];
    for (let j = 0; j <= n; j++) {
      const z = -d / 2 + ((cut + d / 2) * j) / n;
      // It has settled: lower here, wider there, and the back is never level.
      const round = Math.sqrt(Math.max(0, 1 - Math.max(0, (-z - d / 2 + 2.0) / 2.0) ** 2));
      const [wide, tall] = [(w / 2) * (0.92 + 0.16 * noise01(z * 0.35, seed, 28)) * Math.max(round, 0.03), h * (0.88 + 0.2 * noise01(z * 0.42, seed + 9, 29)) * (0.35 + 0.65 * round)];
      rows.push(section.map(([x, y], c) => {
        const out = lump(z, c * 0.8) * 0.26 * Math.min(1, round * 2);
        return [x * (wide + out) + 0.12 * Math.sin(z * 0.5 + seed), y * tall + (y > 0.6 ? out * 0.5 : 0), z + out * 0.3];
      }));
    }
    // The cut end: a steep wall that hangs over a hollow.
    const last = rows[rows.length - 1]!;
    for (const k of [0.86, 0.6, 0.3, 0.04]) rows.push(last.map(([x, y], c): P => {
      const low = 1 - Math.min(1, Math.max(0, y) / (h * 0.8));
      return [x * k, Math.max(-0.04, h * 0.42 + (y - h * 0.42) * k), cut - (1 - k) * (0.25 + 1.5 * low) + lump(c, k * 5) * 0.35];
    }));
    const across = section.map(([x, y], c) => (c ? Math.hypot((x - section[c - 1]![0]) * w * 0.5, (y - section[c - 1]![1]) * h) : 0)).map(((sum) => (v: number) => (sum += v))(0));
    this.shape.sheet(rows.map((l) => l.map((p) => this.at(...p))), stuff, (q, c) => [rows[q]![c]![2] + (q > n ? (q - n) * 0.6 : 0), across[c]!]);
    return rows;
  }
  /** A load with steep sides and a round top. */
  load(y: number, w: number, d: number, h: number, stuff: number): P[][] {
    const n = 12;
    const rows = Array.from({ length: n + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i): P => {
      const [u, v] = [(i / n) * 2 - 1, (j / n) * 2 - 1];
      const q = Math.min(1, (u ** 4 + v ** 4) ** 0.25);
      const lump = noise01(i * 0.7, j * 0.7, 25) - 0.5;
      const bulge = 1 + 0.12 * Math.sin(q * 3.1) + lump * 0.08;
      return [(u * w * bulge) / 2, y + h * (1 - q ** 5) ** 0.5 * (0.9 + lump * 0.35), (v * d * bulge) / 2];
    }));
    this.shape.sheet(rows.map((l) => l.map((p) => this.at(...p))), stuff, (r, c) => [(c / n) * w, (r / n) * d]);
    return rows;
  }
  heapAt(x: number, y: number, z: number, w: number, d: number, h: number, stuff: number): void {
    for (const [k, q] of [[1, 0], [0.92, 0.45], [0.62, 0.8]] as const) this.box(x, y + h * q, z, w * k, h * (q === 0 ? 0.5 : 0.28), d * k, stuff);
  }
  /** Branch that splits again and again. All in the prop's own space. */
  branch(from: P, way: P, long: number, r: number, forks: number, chance: (a: number, b: number) => number): void {
    const pts: P[] = [from];
    let d = way;
    for (let k = 0; k < 4; k++) {
      const last = pts[k]!;
      pts.push([last[0] + (d[0] * long) / 4, last[1] + (d[1] * long) / 4, last[2] + (d[2] * long) / 4]);
      d = [d[0] + chance(-0.22, 0.22), d[1] + chance(-0.16, 0.2), d[2] + chance(-0.22, 0.22)];
      const l = Math.hypot(...d) || 1;
      d = [d[0] / l, d[1] / l, d[2] / l];
    }
    for (let k = 0; k < 4; k++) this.bar(pts[k]!, pts[k + 1]!, r * (1 - k * 0.17), STUFF.bark);
    if (forks <= 0) return;
    for (let k = 0; k < (forks > 1 ? 5 : 4); k++) {
      const p = pts[k % 3 + (k > 2 ? 1 : 2)]!;
      const w: P = [d[0] + chance(-0.95, 0.95), d[1] + chance(-0.45, 0.6), d[2] + chance(-0.6, 0.7)];
      const l = Math.hypot(...w) || 1;
      this.branch(p, [w[0] / l, w[1] / l, w[2] / l], long * chance(0.5, 0.72), r * 0.5, forks - 1, chance);
    }
  }
  /** Round limb or body along a line: middle, half width across, half height, tilt of the ring. */
  limb(path: [x: number, y: number, z: number, across: number, high: number][], stuff: number, sides = 12): void {
    let far = 0;
    const along = path.map((p, i) => (far += i ? Math.hypot(p[0] - path[i - 1]![0], p[1] - path[i - 1]![1], p[2] - path[i - 1]![2]) : 0));
    const rings = path.map(([x, y, z, across, high], i) => {
      const [a, b] = [path[Math.max(0, i - 1)]!, path[Math.min(path.length - 1, i + 1)]!];
      const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      const [dx, dz] = [(b[0] - a[0]) / l, (b[2] - a[2]) / l];
      return Array.from({ length: sides + 1 }, (_, k): P => {
        const t = ((k % sides) / sides) * Math.PI * 2;
        return this.at(x - dz * Math.cos(t) * across, Math.max(0.015, y + Math.sin(t) * high), z + dx * Math.cos(t) * across);
      });
    });
    this.shape.skin(rings, stuff, (r, c) => [(c / sides) * 2, along[r]!]);
  }
  /** Cow or horse on its side, bloated, legs stiff. The fields of the bocage were full of them. x = where the legs point. */
  lying(kind: 'cow' | 'horse', luck: number, seed: number): void {
    const horse = kind === 'horse';
    const hide = STUFF.hide;
    this.shape.hue = horse ? 0.3 + (luck < 0.5 ? 0 : 0.1) : luck < 0.45 ? 0 : luck < 0.75 ? 0.1 : 0.2;
    const w = (k: number) => 1 + (noise01(k * 1.7, seed, 26) - 0.5) * 0.12;
    // Rump with the hip bone, sunken flank, blown-up belly, shoulder, neck.
    this.limb(([[-0.04, 0.33, -1.12, 0.05, 0.06], [-0.03, 0.34, -1.09, 0.17, 0.16], [0.0, 0.36, -0.98, 0.29, 0.26], [0.02, 0.37, -0.80, 0.34, 0.33], [0.02, 0.36, -0.58, 0.33, 0.31], [0.06, 0.40, -0.30, 0.41, 0.38], [0.09, 0.42, 0.0, 0.46, 0.41],
      [0.07, 0.40, 0.28, 0.43, 0.38], [0.02, 0.36, 0.52, 0.35, 0.33], [-0.02, 0.35, 0.72, 0.32, 0.31], [-0.06, 0.30, 0.90, 0.25, 0.24], [-0.11, 0.24, 1.08, 0.19, 0.17], [-0.13, 0.19, horse ? 1.36 : 1.26, 0.15, 0.13]] as const).map(([x, y, z, a, h], i) => [x, y, z, a * w(i) * (horse ? 0.92 : 1), h * w(i)]), hide, 18);
    const h = horse ? 1.36 : 1.22;
    // Head thrown back a little, one ear up.
    this.limb([[-0.13, 0.19, h, 0.15, 0.13], [-0.10, 0.17, h + 0.12, 0.15, 0.125], [-0.03, 0.155, h + 0.26, 0.128, 0.115], [0.05, 0.13, h + 0.42, 0.092, 0.085], [0.12, 0.115, h + 0.55, 0.085, 0.072], [0.155, 0.11, h + 0.61, 0.05, 0.05]], hide, 12);
    this.limb([[-0.14, 0.27, h + 0.10, 0.03, 0.02], [-0.21, 0.31, h + 0.06, 0.055, 0.018], [-0.28, 0.32, h + 0.03, 0.03, 0.012], [-0.31, 0.32, h + 0.02, 0.006, 0.006]], hide, 6);
    this.limb([[-0.14, 0.08, h + 0.10, 0.03, 0.02], [-0.22, 0.05, h + 0.05, 0.05, 0.018], [-0.30, 0.03, h + 0.02, 0.01, 0.008]], hide, 6);
    if (!horse) this.limb([[-0.16, 0.24, h + 0.18, 0.022, 0.022], [-0.23, 0.29, h + 0.23, 0.018, 0.018], [-0.25, 0.34, h + 0.30, 0.008, 0.008]], STUFF.trim, 6);
    // Legs: the upper pair sticks out into the air.
    const long = horse ? 1.16 : 1;
    for (const [z, y, up, k] of [[0.60, 0.50, 0.12, 1], [0.86, 0.15, 0, 2]] as const) {
      const s = (noise01(k, seed, 27) - 0.5) * 0.3;
      this.limb([[0.04, y, z, 0.19, 0.14], [0.34, y + up * 0.3, z + 0.02, 0.125, 0.11], [0.64 * long, y + up * 0.8, z + s * 0.4, 0.072, 0.066], [0.74 * long, y + up, z + s * 0.5, 0.078, 0.072], [1.00 * long, y + up * 1.2, z + s * 0.6 - 0.04, 0.05, 0.048], [1.10 * long, y + up * 1.2, z + s * 0.6 - 0.05, 0.06, 0.056]], hide, 8);
      this.limb([[1.09 * long, y + up * 1.2, z + s * 0.6 - 0.05, 0.05, 0.05], [1.20 * long, y + up * 1.25, z + s * 0.6 + 0.0, 0.058, 0.05], [1.205 * long, y + up * 1.25, z + s * 0.6, 0.01, 0.01]], STUFF.dark, 8);
    }
    for (const [z, y, up, k] of [[-0.86, 0.48, 0.16, 3], [-0.54, 0.15, 0, 4]] as const) {
      const s = (noise01(k, seed, 27) - 0.5) * 0.3;
      this.limb([[0.0, y, z, 0.25, 0.18], [0.32, y + up * 0.3, z + 0.05, 0.185, 0.14], [0.58, y + up * 0.7, z + 0.09 + s * 0.3, 0.10, 0.088], [0.78 * long, y + up * 0.95, z - 0.01 + s * 0.4, 0.074, 0.068], [1.06 * long, y + up * 1.1, z + 0.06 + s * 0.7, 0.054, 0.05], [1.16 * long, y + up * 1.1, z + 0.07 + s * 0.7, 0.062, 0.058]], hide, 8);
      this.limb([[1.15 * long, y + up * 1.1, z + 0.07 + s * 0.7, 0.05, 0.05], [1.26 * long, y + up * 1.15, z + 0.11 + s * 0.7, 0.058, 0.05], [1.265 * long, y + up * 1.15, z + 0.11 + s * 0.7, 0.01, 0.01]], STUFF.dark, 8);
    }
    const tail = (noise01(5, seed, 27) - 0.5) * 0.9;
    this.limb([[-0.06, 0.44, -1.06, 0.035, 0.035], [-0.10, 0.34, -1.20, 0.028, 0.028], [-0.12, 0.10, -1.32, 0.022, 0.022], [-0.12 + tail * 0.3, 0.035, -1.52, horse ? 0.05 : 0.018, 0.02], [-0.12 + tail * 0.6, 0.03, -1.74, 0.05, 0.022], [-0.12 + tail * 0.75, 0.02, -1.88, 0.01, 0.01]], hide, 6);
    if (horse) this.limb([[-0.27, 0.24, 0.92, 0.03, 0.05], [-0.31, 0.19, 1.14, 0.05, 0.06], [-0.28, 0.17, 1.36, 0.045, 0.05], [-0.2, 0.2, 1.5, 0.02, 0.03]], STUFF.dark, 6);
    this.shape.hue = 0;
  }
  skin(rows: P[][], stuff: number): void {
    this.shape.sheet(rows.map((row) => row.map((p) => this.at(...p))), stuff, (r, c) => [c, r]);
  }
  /** A sheet or shirt on the line. The wind moves it: aSpot.y is how far it hangs below the line. */
  linen(z: number, w: number, h: number, swing: number, hue: number): void {
    const rows = Array.from({ length: 5 }, (_, r) => Array.from({ length: 5 }, (_, c): P => this.at((swing * r) / 4, 1.92 - (h * r) / 4, z + (w * c) / 4)));
    this.shape.hue = hue;
    this.shape.sheet(rows, STUFF.linen, (r, c) => [z + (w * c) / 4, (h * r) / 4]);
    this.shape.hue = 0;
  }
  sheet(corners: [P, P, P, P], stuff: number): void {
    this.shape.quad(this.at(...corners[0]), this.at(...corners[1]), this.at(...corners[2]), this.at(...corners[3]), stuff);
  }
}

const cart: Maker = (t) => {
  t.box(0, 0.78, 0, 1.25, 0.07, 2.3, STUFF.planks);
  for (const s of [-1, 1]) {
    t.wheel(s * 0.78, 0.62, -0.1, 0.62, 0.035, STUFF.wood);
    t.bar([s * 0.6, 1.15, -1.1], [s * 0.6, 1.15, 1.1], 0.035, STUFF.wood);
    for (const z of [-1.05, -0.35, 0.35, 1.05]) t.bar([s * 0.6, 0.8, z], [s * 0.62, 1.2, z], 0.03, STUFF.wood);
    t.bar([s * 0.45, 0.76, 1.1], [s * 0.38, 0.32, 2.9], 0.042, STUFF.wood);
  }
  t.bar([-0.8, 0.62, -0.1], [0.8, 0.62, -0.1], 0.05, STUFF.wood);
};
const MAKERS: Record<string, Maker> = {
  cart,
  hayWagon: (t, r) => {
    t.box(0, 0.95, 0, 1.7, 0.08, 4, STUFF.planks);
    for (const s of [-1, 1]) for (const z of [-1.25, 1.25]) t.wheel(s * 0.98, 0.5, z, 0.5, 0.035, STUFF.wood);
    t.shag(t.load(0.95, 2.4, 4.1, 1.45, STUFF.hay), 420 * t.share, [0.2, 0.5], [0.06, 0.15], STUFF.hay, r);
    t.bar([0, 0.8, 2], [0, 0.45, 4.2], 0.05, STUFF.wood);
  },
  ju52: (t, r) => t.junkers(false, r),
  ju52Burnt: (t, r) => t.junkers(true, r),
  haystack: (t, r) => {
    // Stacked around a pole and combed downwards, so that the rain runs off. No two are alike, and all of them have settled a little.
    const [tall, broad] = [r(0.84, 1.08), r(0.92, 1.06)];
    const rows = t.stack(([[2.08, -0.08], [2.1, 0.35], [2.12, 0.85], [2.08, 1.35], [1.9, 1.85], [1.6, 2.32], [1.24, 2.72], [0.84, 3.06], [0.46, 3.3], [0.16, 3.44], [0.0, 3.47]] as [number, number][]).map(([w, h]) => [w * broad, h * tall]), STUFF.hay, 0.2, r(0, 60));
    t.shag(rows, 900 * t.share, [0.22, 0.62], [0.07, 0.17], STUFF.hay, r);
    // What fell beside it: single stalks and small bunches, all ways.
    if (t.map.season === 'summer') for (let k = 0; k < 420 * t.share; k++) {
      const [a, b] = [r(0, Math.PI * 2), r(0, Math.PI * 2)];
      const q = broad * (2.0 + 1.7 * r(0, 1) ** 2);
      t.blade([Math.cos(a) * q, 0.03 + r(0, 0.05), Math.sin(a) * q], [Math.cos(b), 0.03, Math.sin(b)], [0, 1, 0], r(0.15, 0.5), r(0.015, 0.05), STUFF.hay, r);
    }
    t.bar([0.1, 3.2 * tall, 0], [0.2, 3.95 * tall, 0.05], 0.045, STUFF.wood);
  },
  strawRick: (t, r) => {
    const [w, d, h] = [4.6, 13, 3.6];
    const rows = t.rick(w, d, h, STUFF.hay, r(0, 60));
    t.shag(rows, 1700 * t.share, [0.25, 0.7], [0.08, 0.2], STUFF.hay, r);
    // Sticks tied in pairs and hung over the back, so that the wind does not take it.
    for (let z = -4.6; z < 5; z += r(1.7, 2.6)) for (const s of [-1, 1]) {
      // They follow the back: up over it, then down the side.
      const [skew, x] = [r(-0.25, 0.25), r(1.75, 2.05)];
      const back = rows[Math.min(26, Math.max(0, Math.round(((z + d / 2) / (d * 0.96)) * 26)))]!;
      const over = (u: number) => back.reduce((m, p) => (Math.abs(p[0] - u) < 0.5 ? Math.max(m, p[1]) : m), 0) + 0.1;
      const [a, b]: [P, P] = [[s * 1.05, over(s * 0.95), z + skew * 0.5], [s * x, over(s * x) - 0.35, z + skew]];
      t.bar([s * -0.16, over(0) + 0.08, z], a, 0.03, STUFF.wood);
      t.bar(a, b, 0.03, STUFF.wood);
    }
    // Straw that has blown and been dragged about, most of it before the cut end.
    for (let k = 0; k < 900 * t.share; k++) {
      const [end, b] = [r(0, 1) < 0.55, r(0, Math.PI * 2)];
      const side = r(0, 1) < 0.5 ? -1 : 1;
      const at: P = end ? [r(-2.6, 2.6), 0.03 + r(0, 0.06), d * 0.44 + 4.2 * r(0, 1) ** 1.8] : [side * (w * 0.47 + 1.6 * r(0, 1) ** 2), 0.03 + r(0, 0.05), r(-d / 2 - 0.8, d / 2)];
      t.blade(at, [Math.cos(b), 0.03, Math.sin(b)], [0, 1, 0], r(0.18, 0.6), r(0.02, 0.07), STUFF.hay, r);
    }
  },
  well: (t) => {
    t.lathe(0, 0, [[0.78, 0], [0.76, 0.85], [0.8, 0.9], [0.8, 0.97], [0.5, 0.97], [0.48, 0.2], [0.02, 0.2]], STUFF.trim, 14, 0.04);
    for (const s of [-1, 1]) t.bar([s * 0.72, 0.9, 0], [s * 0.72, 2.1, 0], 0.06, STUFF.wood);
    t.bar([-0.8, 1.75, 0], [0.8, 1.75, 0], 0.09, STUFF.wood);
    t.sheet([[-1, 2.0, 0.65], [1, 2.0, 0.65], [1, 2.45, 0], [-1, 2.45, 0]], STUFF.slate);
    t.sheet([[1, 2.0, -0.65], [-1, 2.0, -0.65], [-1, 2.45, 0], [1, 2.45, 0]], STUFF.slate);
  },
  trough: (t) => {
    t.box(0, 0, 0, 0.75, 0.5, 2, STUFF.trim);
    t.box(0, 0.45, 0, 0.55, 0.06, 1.8, STUFF.water);
  },
  woodpile: (t, r) => {
    for (let j = 0; j < 4; j++) for (let i = 0; i < 11 - j; i++) t.bar([-1.15 + i * 0.22 + j * 0.11, 0.12 + j * 0.2, -0.45 + r(-0.05, 0.05)], [-1.15 + i * 0.22 + j * 0.11, 0.12 + j * 0.2, 0.45 + r(-0.05, 0.05)], 0.095, STUFF.wood);
  },
  ciderPress: (t) => {
    t.lathe(0, 0, [[1.5, 0], [1.5, 0.45], [1.32, 0.45], [1.28, 0.25], [1.0, 0.25], [0.96, 0.42], [0.02, 0.42]], STUFF.trim, 18);
    t.wheel(1.12, 0.78, 0, 0.55, 0.12, STUFF.trim);
    t.bar([0, 0.4, 0], [0, 1.4, 0], 0.09, STUFF.wood);
    t.bar([0, 0.8, 0], [2.4, 0.8, 0], 0.07, STUFF.wood);
  },
  dungHeap: (t) => t.heap(5.2, 3.8, 1.0, STUFF.dung, 0.7, 3),
  rubblePile: (t, r) => t.pile(r(3.2, 5), r(2.8, 4.2), r(0.55, 1.0), r),
  calvary: (t) => {
    t.box(0, 0, 0, 2.0, 0.28, 2.0, STUFF.trim);
    t.box(0, 0.28, 0, 1.3, 0.28, 1.3, STUFF.trim);
    t.box(0, 0.56, 0, 0.62, 0.8, 0.62, STUFF.trim);
    t.box(0, 1.36, 0, 0.24, 2.6, 0.2, STUFF.trim);
    t.box(0, 2.95, 0, 1.25, 0.24, 0.2, STUFF.trim);
  },
  deadCow: (t, r) => {
    t.lying('cow', r(0, 1), r(0, 60));
  },
  sandbags: (t, r) => {
    for (let k = 0; k < 3; k++) for (let i = 0; i < 9 - k; i++) {
      const a = -0.75 + ((i + k * 0.5) / 8) * 1.5;
      t.box(Math.sin(a) * 1.7, k * 0.19, Math.cos(a) * 1.7 - 0.9, 0.52, 0.2, 0.28, STUFF.sack, -a + r(-0.1, 0.1));
    }
  },
  roller: (t) => {
    t.wheel(0, 0.38, 0, 0.3, 0.09, STUFF.iron);
    t.bar([-0.85, 0.36, 0], [0.85, 0.36, 0], 0.33, STUFF.trim);
    for (const s of [-1, 1]) t.bar([s * 0.95, 0.4, 0], [s * 0.4, 0.55, 1.6], 0.045, STUFF.wood);
  },
  ladder: (t) => {
    for (const s of [-1, 1]) t.bar([s * 0.2, 0.06, -1.9], [s * 0.16, 0.06, 1.9], 0.03, STUFF.rail);
    for (let i = 0; i < 12; i++) t.bar([-0.2, 0.07, -1.75 + i * 0.32], [0.2, 0.07, -1.75 + i * 0.32], 0.018, STUFF.rail);
  },
  washingLine: (t, r) => {
    for (const s of [-1, 1]) t.bar([0, -0.1, s * 3], [0, 2.1, s * 3], 0.05, STUFF.rail);
    t.bar([0, 2, -3], [0, 1.88, 0], 0.012, STUFF.wire);
    t.bar([0, 1.88, 0], [0, 2, 3], 0.012, STUFF.wire);
    let z = -2.5;
    while (z < 2.2) {
      const w = r(0.45, 1.3);
      const h = r(0.6, 1.35);
      const swing = r(0.05, 0.28);
      t.linen(z, w, h, swing, r(0, 0.44));
      z += w + r(0.06, 0.3);
    }
  },
  crate: (t) => {
    t.box(0, 0, 0, 0.95, 0.55, 0.6, STUFF.planks);
    for (const x of [-0.42, 0.42]) t.box(x, -0.01, 0, 0.08, 0.58, 0.64, STUFF.rail);
  },
  /** A soldier buried where he fell: turned earth, two boards, his helmet. */
  grave: (t, r) => {
    t.heap(0.95, 2.15, 0.2, STUFF.earth, 0.35, r(0, 50), 0.85);
    const lean = r(-0.06, 0.06);
    t.bar([0, -0.1, 1.05], [lean, 0.85, 1.05], 0.035, STUFF.rail);
    t.bar([lean * 0.6 - 0.24, 0.58, 1.05], [lean * 0.6 + 0.24, 0.6, 1.05], 0.032, STUFF.rail);
    if (r(0, 1) < 0.6) t.lathe(lean, 1.05, [[0.14, 0.80], [0.125, 0.88], [0.08, 0.95], [0.01, 0.975]], STUFF.iron, 12);
  },
  signpost: (t) => {
    t.bar([0, -0.2, 0], [0, 2.4, 0], 0.05, STUFF.rail);
    t.box(0.42, 2.0, 0, 0.9, 0.2, 0.04, STUFF.cloth);
    t.box(-0.1, 1.74, 0.4, 0.04, 0.2, 0.85, STUFF.cloth);
  },
  barrel: (t, r) => {
    t.lathe(0, 0, [[0.27, 0], [0.33, 0.2], [0.35, 0.44], [0.33, 0.68], [0.27, 0.88], [0.25, 0.86], [0.02, 0.86]], STUFF.wood, 14);
    for (const h of [0.14, 0.32, 0.56, 0.74]) t.lathe(0, 0, [[0.345 - Math.abs(h - 0.44) * 0.13, h], [0.35 - Math.abs(h - 0.44) * 0.13, h + 0.04]], STUFF.iron, 14);
    if (r(0, 1) > 0.5) t.lathe(0.72, 0.1, [[0.27, 0], [0.33, 0.2], [0.35, 0.44], [0.33, 0.68], [0.27, 0.88], [0.02, 0.86]], STUFF.wood, 14);
  },
  logPile: (t, r) => {
    for (let j = 0; j < 3; j++) for (let i = 0; i < 5 - j; i++) t.bar([-0.95 + i * 0.46 + j * 0.23, 0.22 + j * 0.38, -1.7 + r(-0.2, 0.2)], [-0.95 + i * 0.46 + j * 0.23, 0.22 + j * 0.38, 1.7 + r(-0.2, 0.2)], r(0.18, 0.24), STUFF.wood);
  },
  planks: (t, r) => {
    for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) t.box(-0.48 + i * 0.32 + r(-0.03, 0.03), j * 0.07, r(-0.12, 0.12), 0.27, 0.05, 2.8, STUFF.planks, r(-0.03, 0.03));
  },
  pump: (t) => {
    t.box(0, 0, 0, 0.7, 0.12, 0.7, STUFF.trim);
    t.lathe(0, 0, [[0.09, 0.1], [0.08, 0.95], [0.11, 1.0], [0.06, 1.16], [0.01, 1.2]], STUFF.iron, 10);
    t.bar([0, 0.92, 0], [0.04, 0.62, -0.62], 0.022, STUFF.iron);
    t.bar([0, 0.78, 0], [0, 0.72, 0.3], 0.035, STUFF.iron);
    t.box(0, 0.12, 0.42, 0.42, 0.28, 0.34, STUFF.trim);
  },
  bench: (t) => {
    t.box(0, 0.42, 0, 1.7, 0.06, 0.34, STUFF.planks);
    for (const x of [-0.65, 0.65]) t.box(x, 0, 0, 0.1, 0.42, 0.3, STUFF.trim);
  },
  millstone: (t) => {
    t.lathe(0, 0, [[0.86, 0], [0.88, 0.05], [0.88, 0.3], [0.84, 0.34], [0.14, 0.34], [0.12, 0.1], [0.02, 0.1]], STUFF.trim, 22);
  },
  henhouse: (t) => {
    t.box(0, 0.35, 0, 1.6, 0.8, 1.3, STUFF.planks);
    for (const [x, z] of [[-0.7, -0.55], [0.7, -0.55], [-0.7, 0.55], [0.7, 0.55]] as const) t.bar([x, 0, z], [x, 0.4, z], 0.05, STUFF.wood);
    t.sheet([[-0.95, 1.1, 0.8], [0.95, 1.1, 0.8], [0.95, 1.62, 0], [-0.95, 1.62, 0]], STUFF.tin);
    t.sheet([[0.95, 1.1, -0.8], [-0.95, 1.1, -0.8], [-0.95, 1.62, 0], [0.95, 1.62, 0]], STUFF.tin);
    t.bar([0, 0.36, 0.65], [0, 0.02, 1.4], 0.12, STUFF.planks, 0.15);
  },
  /** A great willow that fell from bank to bank, roots and all. Men walk over it one by one. */
  fallenTree: (t, r) => {
    const g = groundHeight(t.map, t.prop.at.x, t.prop.at.y);
    const trunk = fallenTrunk(t.map, t.prop);
    const y = (z: number) => trunk.top(z) - g - trunk.thick(z);
    const bend = (z: number) => Math.sin(z * 0.31 + 1) * 0.10;
    const path = Array.from({ length: 24 }, (_, i) => { const z = -12.3 + i; const k = trunk.thick(z) * (z < -10.5 ? 1 + (-10.5 - z) * 0.22 : 1) * (1 + r(-0.04, 0.04)); return [bend(z), y(z), z, k, k] as [number, number, number, number, number]; });
    t.limb(path, STUFF.bark, 14);
    // The plate of roots, torn out with the earth in it.
    const h = y(-12.4);
    t.limb([[0, h, -13.05, 0.5, 0.45], [0, h, -12.95, 1.15, 1.0], [0.05, h, -12.7, 1.5, 1.35], [0, h, -12.45, 1.35, 1.2], [0, h, -12.2, 0.6, 0.55]], STUFF.dung, 18);
    for (let k = 0; k < 15; k++) {
      const a = (k / 15) * 6.283 + r(-0.2, 0.2);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      if (h + s * 1.3 > 0) t.branch([c * 0.8, h + s * 0.7, -12.8 + r(-0.1, 0.25)], [c * 0.85, s * 0.85, r(-0.5, 0.2)], r(0.9, 1.7), 0.075, 1, r);
    }
    // Broken and living limbs. Most of the crown lies on the far bank.
    for (const [z, side, long, thick] of [[2.5, 1, 2.2, 0.10], [5, -1, 3.4, 0.13], [7, 1, 4.2, 0.16], [8.2, -1, 4.6, 0.17], [9.4, 1, 4.4, 0.15], [10.2, -1, 4.0, 0.13], [10.9, 0.3, 4.2, 0.15]] as const) {
      const w: P = [side * r(0.6, 0.95), r(0.05, 0.42), r(0.35, 0.8)];
      const l = Math.hypot(...w);
      t.branch([bend(z), y(z) + 0.08, z], [w[0] / l, w[1] / l, w[2] / l], long, thick, 2, r);
    }
  },
  deadHorse: (t, r) => {
    t.lying('horse', r(0, 1), r(0, 60));
  },
  /** American assault boat: flat bottom, square stern, 4.9 m long. */
  boat: (t) => {
    const rows: P[][] = [];
    for (let i = 0; i <= 10; i++) {
      const z = -2.45 + (i / 10) * 4.9;
      const k = Math.sqrt(Math.max(0, 1 - Math.max(0, (i - 5) / 5.4) ** 2.6));
      const up = Math.max(0, (i - 7) / 3) ** 2 * 0.3;
      rows.push([[-0.84 * k, 0.62 + up, z], [-0.72 * k, 0.1 + up, z], [-0.66 * k, 0.1 + up, z], [0.66 * k, 0.1 + up, z], [0.72 * k, 0.1 + up, z], [0.84 * k, 0.62 + up, z]]);
    }
    t.skin(rows, STUFF.boat);
    for (const z of [-1.4, -0.2, 1.0]) t.box(0, 0.34, z, 1.4, 0.05, 0.24, STUFF.planks);
    for (const s of [-1, 1]) t.bar([s * 0.84, 0.62, -2.45], [s * 0.82, 0.62, 0.6], 0.035, STUFF.rail);
    t.sheet([[-0.8, 0.1, -2.45], [0.8, 0.1, -2.45], [0.84, 0.62, -2.45], [-0.84, 0.62, -2.45]], STUFF.boat);
    for (const [x, z, a] of [[-0.3, -0.7, 0.2], [0.25, 0.3, -0.1]] as const) t.bar([x, 0.2, z - 0.8], [x + a, 0.42, z + 0.8], 0.025, STUFF.rail);
  },
  /** Floating footbridge of duckboards on kapok floats. */
  footbridge: (t, r) => {
    for (let z = -17.5; z <= 17.5; z += 2.9) {
      t.box(r(-0.05, 0.05), -0.12, z, 2.5, 0.24, 0.78, STUFF.boat, r(-0.04, 0.04));
      t.box(0, -0.1, z, 2.2, 0.05, 1.0, STUFF.wire);
    }
    for (let z = -17.9; z < 17.9; z += 0.2) t.box(r(-0.015, 0.015), 0.14, z + 0.1, 0.86, 0.04, 0.15, STUFF.planks, r(-0.02, 0.02));
    for (const s of [-1, 1]) {
      t.bar([s * 0.34, 0.12, -18], [s * 0.34, 0.12, 18], 0.04, STUFF.wood);
      for (let z = -17.5; z < 17.6; z += 2.9) t.bar([s * 0.47, 0.12, z], [s * 0.5, 0.95, z], 0.022, STUFF.rail);
      for (let z = -17.5; z < 14.7; z += 2.9) t.bar([s * 0.5, 0.92, z], [s * 0.5, 0.92, z + 2.9], 0.011, STUFF.wire);
    }
  },
  /** River barge, sunk so that only deck and coamings show. */
  barge: (t, r) => {
    const out: [number, number][] = [[-2.3, -16], [2.3, -16], [2.5, -13], [2.5, 12.5], [1.6, 15.6], [0, 16.5], [-1.6, 15.6], [-2.5, 12.5], [-2.5, -13]];
    out.forEach(([x, z], i) => {
      const [u, v] = out[(i + 1) % out.length]!;
      t.sheet([[u, -1.2, v], [x, -1.2, z], [x, 0.42, z], [u, 0.42, v]], STUFF.iron);
      t.bar([x, 0.45, z], [u, 0.45, v], 0.07, STUFF.iron);
    });
    for (let z = -15.8; z < 15.4; z += 0.32) {
      const w = z > 12.4 ? 2.4 - (z - 12.4) * 0.62 : 2.42;
      if (z > -9 && z < 8.6) { for (const s of [-1, 1]) t.box(s * 2.1, 0.36, z, 0.7, 0.04, 0.29, STUFF.planks); } else if (r(0, 1) > 0.05) t.box(0, 0.36, z, w * 2, 0.04, 0.29, STUFF.planks);
    }
    for (const [x, z, w, d] of [[0, -9.1, 3.6, 0.12], [0, 8.7, 3.6, 0.12], [-1.75, -0.2, 0.12, 17.8], [1.75, -0.2, 0.12, 17.8]] as const) t.box(x, 0.3, z, w, 0.6, d, STUFF.iron);
    t.box(0, -0.1, -0.2, 3.4, 0.1, 17.6, STUFF.dark);
    for (const z of [-4.6, 0, 4.4]) t.box(0, 0.72, z, 3.5, 0.12, 0.2, STUFF.wood);
    t.box(0, 0.4, -12.6, 3, 1.7, 3.2, STUFF.paint);
    t.box(0, 2.1, -12.6, 3.3, 0.08, 3.5, STUFF.tin);
    t.lathe(0.8, -13.3, [[0.13, 2.1], [0.13, 3.0], [0.17, 3.05]], STUFF.iron, 10);
    t.lathe(0, 14.2, [[0.16, 0.4], [0.14, 0.85], [0.2, 0.9]], STUFF.iron, 8);
  },
};

/** Old tombs around a church: low slabs with a small cross, in rows along the nave, sunken and leaning. Too low to hide behind, so the rules need not know them. */
function churchyard(shape: Shape, map: BattleMap, church: BattleMap['buildings'][number], rng: { range(a: number, b: number): number; chance(p: number): boolean }): void {
  const green = new Set(['grass', 'tallGrass', 'orchardFloor'].map((n) => (SURFACES as readonly string[]).indexOf(n)));
  const o = church.outline;
  let long = { x: 1, y: 0, l: 0 };
  o.forEach((a, i) => { const b = o[(i + 1) % o.length]!; const l = Math.hypot(b.x - a.x, b.y - a.y); if (l > long.l) long = { x: (b.x - a.x) / l, y: (b.y - a.y) / l, l }; });
  const mid = { x: o.reduce((n, p) => n + p.x, 0) / o.length, y: o.reduce((n, p) => n + p.y, 0) / o.length };
  const toLine = (x: number, y: number, pts: { x: number; y: number }[], closed: boolean) => {
    let d = Infinity;
    for (let i = 0; i + (closed ? 0 : 1) < pts.length; i++) {
      const a = pts[i]!;
      const b = pts[(i + 1) % pts.length]!;
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      d = Math.min(d, Math.hypot(a.x + dx * t - x, a.y + dy * t - y));
    }
    return d;
  };
  for (let v = -24; v <= 24; v += 2.9) for (let u = -30; u <= 30; u += 1.75) {
    const x = mid.x + long.x * u - long.y * v + rng.range(-0.25, 0.25);
    const y = mid.y + long.y * u + long.x * v + rng.range(-0.3, 0.3);
    if (!rng.chance(0.7) || x < 3 || y < 3 || x > map.width - 3 || y > map.height - 3) continue;
    const near = toLine(x, y, o, true);
    if (near < 3 || near > 12) continue;
    if ([[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].some(([dx, dy]) => !green.has(map.surface[Math.floor(y + dy!) * map.width + Math.floor(x + dx!)]!))) continue;
    if (map.lines.some((l) => toLine(x, y, l.points, false) < 1.9 + l.width / 2) || (map.roads ?? []).some((l) => toLine(x, y, l.points, false) < 1.6 + l.width / 2)) continue;
    // Not on the other side of the churchyard wall.
    const cx = (x + mid.x) / 2;
    const cy = (y + mid.y) / 2;
    if (map.lines.some((l) => l.points.some((p, i) => { const q = l.points[i + 1]; if (!q) return false; const side = (ax: number, ay: number) => (q.x - p.x) * (ay - p.y) - (q.y - p.y) * (ax - p.x); const s1 = side(x, y) * side(cx, cy) < 0 || side(x, y) * side(mid.x, mid.y) < 0; const other = (ax: number, ay: number) => (mid.x - x) * (ay - y) - (mid.y - y) * (ax - x); return s1 && other(p.x, p.y) * other(q.x, q.y) < 0; }))) continue;
    if (map.props.some((p) => Math.hypot(p.at.x - x, p.at.y - y) < 1.9) || map.buildings.some((b) => b !== church && toLine(x, y, b.outline, true) < 1.6)) continue;
    const t = new Tool(shape, { kind: 'tomb', at: { x, y }, heading: Math.atan2(-long.y, long.x) + rng.range(-0.05, 0.05) } as Prop, map, shape, 1);
    shape.hue = rng.range(0, 0.44);
    const h = rng.range(0.04, 0.26);
    const kind = rng.range(0, 1);
    if (kind < 0.5) t.box(0, -0.1, 0, 0.74, 0.1 + h, 1.8, STUFF.tomb);
    else if (kind < 0.8) {
      // A frame of kerbs, with grass and gravel inside.
      for (const q of [-1, 1]) t.box(q * 0.38, -0.1, 0, 0.11, 0.1 + h * 0.7, 1.86, STUFF.tomb);
      for (const q of [-1, 1]) t.box(0, -0.1, q * 0.88, 0.66, 0.1 + h * 0.7, 0.11, STUFF.tomb);
    }
    if (kind >= 0.8 || rng.chance(0.7)) {
      const l = rng.range(-0.07, 0.07);
      const top = rng.range(0.5, 0.95);
      if (rng.chance(0.4)) t.box(l, -0.1, 0.97, 0.56, 0.1 + top * 0.8, 0.12, STUFF.tomb, rng.range(-0.08, 0.08));
      else {
        t.bar([0, -0.1, 0.98], [l, h + top, 0.98], 0.055, STUFF.tomb, 0.8);
        t.bar([l * 0.7 - 0.21, h + top * 0.68, 0.98], [l * 0.7 + 0.21, h + top * 0.68, 0.98], 0.05, STUFF.tomb, 0.8);
      }
    }
    shape.hue = 0;
  }
}

export function buildProps(shape: Shape, map: BattleMap, fine: (at: { x: number; y: number }) => Shape): void {
  const rng = createRng(map.seed).fork('props');
  // Some fields in Ukraine are full of haystacks.
  const share = Math.min(1, 36 / map.props.filter((p) => p.kind === 'haystack' || p.kind === 'hayWagon' || p.kind === 'strawRick').length);
  for (const p of map.props) {
    // What stands in a river is dark with water, and no snow stays on it.
    const under = SURFACES[map.surface[Math.floor(p.at.y) * map.width + Math.floor(p.at.x)]!] ?? '';
    shape.inside = /Water/.test(under) ? -1 : 0;
    MAKERS[p.kind]?.(new Tool(shape, p, map, fine(p.at), share), (a, b) => rng.range(a, b));
  }
  shape.inside = 0;
  for (const b of map.buildings) if (b.kind === 'church') churchyard(shape, map, b, rng.fork(`yard${b.id}`));
}
