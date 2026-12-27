import * as THREE from 'three';
import { noise01 } from '../core/noise.ts';

/** What something is made of. The shader in material.ts draws the surface. */
export const STUFF = {
  stone: 0, brick: 1, timber: 2, concrete: 3, clay: 4, slate: 5, tile: 6, thatch: 7, tin: 8, wood: 9, plaster: 10, planks: 11, flags: 12, dark: 13,
  rubble: 14, chimney: 15, trim: 16, bank: 17, rail: 18, wire: 19, paint: 20, hay: 21, cloth: 22, iron: 23, boat: 24, block: 25, fallen: 26, core: 27, rug: 28, wattle: 29, hide: 30, dung: 31, water: 32, bark: 33, earth: 34, tomb: 35, linen: 36,
} as const;
export type Stuff = (typeof STUFF)[keyof typeof STUFF];
type P = [number, number, number];

/** Collects flat pieces into one geometry. Positions are Three.js axes. */
export class Shape {
  private pos: number[] = [];
  private nor: number[] = [];
  private info: number[] = [];
  private spot: number[] = [];
  private index: number[] = [];
  /** Building number (0 = none), ground height below it, and its own random number. */
  owner = 0;
  base = 0;
  /** 0 to 0.45: which of its colours a painted or woven thing has. Travels in the fraction of the material number. */
  hue = 0;
  /** 1 = seen only from inside. -1 = stands in water. */
  inside = 0;

  point(p: P, n: P, stuff: number, u: number, v: number): number {
    this.pos.push(...p);
    this.nor.push(...n);
    this.info.push(stuff + this.hue, this.owner, this.inside, p[1] - this.base);
    this.spot.push(u, v);
    return this.pos.length / 3 - 1;
  }
  /** Four corners, counter-clockwise seen from outside. uv: metres on the surface for each corner. */
  quad(a: P, b: P, c: P, d: P, stuff: number, uv?: [number, number][]): void {
    // From the diagonals, because two corners may be the same point (the end of a hipped roof).
    const n = scale(cross([c[0] - a[0], c[1] - a[1], c[2] - a[2]], [d[0] - b[0], d[1] - b[1], d[2] - b[2]]), 1);
    const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const t = uv ?? [[0, 0], [w, 0], [w, h], [0, h]];
    const i = [a, b, c, d].map((p, k) => this.point(p, n, stuff, t[k]![0], t[k]![1])) as [number, number, number, number];
    this.index.push(i[0], i[1], i[2], i[0], i[2], i[3]);
  }
  tri(a: P, b: P, c: P, stuff: number, uv: [number, number][]): void {
    const n = normal(a, b, c);
    const i = [a, b, c].map((p, k) => this.point(p, n, stuff, uv[k]![0], uv[k]![1]));
    this.index.push(i[0]!, i[1]!, i[2]!);
  }
  /** Upright box: middle of its foot, half sizes, turned around the vertical axis (radians, from east, counter-clockwise). */
  box(x: number, y0: number, z: number, hw: number, h: number, hd: number, turn: number, stuff: number, lean = 0): void {
    const c = Math.cos(turn);
    const s = -Math.sin(turn);
    const at = (u: number, v: number, w: number): P => [x + u * c - w * s + v * lean * c, y0 + v, z + u * s + w * c + v * lean * s];
    const [a, b, d, e] = [at(-hw, 0, hd), at(hw, 0, hd), at(hw, 0, -hd), at(-hw, 0, -hd)];
    const [f, g, i, j] = [at(-hw, h, hd), at(hw, h, hd), at(hw, h, -hd), at(-hw, h, -hd)];
    this.quad(a, b, g, f, stuff);
    this.quad(b, d, i, g, stuff);
    this.quad(d, e, j, i, stuff);
    this.quad(e, a, f, j, stuff);
    this.quad(f, g, i, j, stuff);
  }
  /** Bar between two points. */
  bar(a: P, b: P, r: number, stuff: number, flat = 1): void {
    const d: P = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = Math.hypot(...d) || 1;
    const up: P = Math.abs(d[1] / l) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const s = scale(cross(d, up), r);
    const t = scale(cross(s, d), r * flat);
    const c = (p: P, i: number, j: number): P => [p[0] + s[0] * i + t[0] * j, p[1] + s[1] * i + t[1] * j, p[2] + s[2] * i + t[2] * j];
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
    for (let k = 0; k < 4; k++) {
      const [i0, j0] = ring[k]!;
      const [i1, j1] = ring[(k + 1) % 4]!;
      this.quad(c(a, i0, j0), c(b, i0, j0), c(b, i1, j1), c(a, i1, j1), stuff);
    }
    this.quad(c(b, -1, -1), c(b, 1, -1), c(b, 1, 1), c(b, -1, 1), stuff);
    this.quad(c(a, 1, -1), c(a, -1, -1), c(a, -1, 1), c(a, 1, 1), stuff);
  }
  /** A bar without the ends and the underside, which nobody sees from above. */
  beam(a: P, b: P, r: number, stuff: number, flat = 1): void {
    const d: P = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const up: P = Math.abs(d[1] / (Math.hypot(...d) || 1)) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const s = scale(cross(d, up), r);
    const t = scale(cross(s, d), r * flat);
    const c = (p: P, i: number, j: number): P => [p[0] + s[0] * i + t[0] * j, p[1] + s[1] * i + t[1] * j, p[2] + s[2] * i + t[2] * j];
    for (const [i0, j0, i1, j1] of [[1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]] as const) this.quad(c(a, i0, j0), c(b, i0, j0), c(b, i1, j1), c(a, i1, j1), stuff);
  }
  /** A grid of points that share their normals, for soft shapes such as banks and heaps. */
  sheet(rows: P[][], stuff: number, uv: (r: number, c: number) => [number, number], skip?: (r: number, c: number) => boolean): void {
    const cols = rows[0]!.length;
    const first = this.pos.length / 3;
    let under = 0;
    rows.forEach((row, r) => {
      row.forEach((p, c) => {
        const l = row[Math.max(0, c - 1)]!;
        const q = row[Math.min(cols - 1, c + 1)]!;
        const u = rows[Math.max(0, r - 1)]![c]!;
        const d = rows[Math.min(rows.length - 1, r + 1)]![c]!;
        let n = cross([q[0] - l[0], q[1] - l[1], q[2] - l[2]], [d[0] - u[0], d[1] - u[1], d[2] - u[2]]);
        const k = Math.hypot(...n) || 1;
        n = [n[0] / k, n[1] / k, n[2] / k];
        if (n[1] < 0) { n = [-n[0], -n[1], -n[2]]; under++; } else under--;
        this.point(p, n, stuff, ...uv(r, c));
      });
    });
    for (let r = 0; r + 1 < rows.length; r++) {
      for (let c = 0; c + 1 < cols; c++) {
        if (skip?.(r, c)) continue;
        const a = first + r * cols + c;
        // The faces must look the same way as their normals, or the light falls on them from below.
        if (under > 0) this.index.push(a, a + cols + 1, a + 1, a, a + cols, a + cols + 1);
        else this.index.push(a, a + 1, a + cols + 1, a, a + cols + 1, a + cols);
      }
    }
  }
  /** A heap thrown up with forks and shovels: ragged at the foot, lumpy on top. square: 0 = oval, 1 = fills a corner. */
  mound(at: (x: number, y: number, z: number) => P, w: number, d: number, h: number, stuff: number, rough: number, seed: number, square = 0): void {
    const [rings, sides] = Math.max(w, d) < 3 ? [5, 16] : [9, 34];
    const rows = Array.from({ length: rings + 1 }, (_, r) => Array.from({ length: sides + 1 }, (_, k): P => {
      const a = ((k % sides) / sides) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const q = 1 - r / rings;
      const edge = (1 + (noise01(c * 1.6 + seed, s * 1.6, 31) - 0.5) * rough * 0.7 + (noise01(c * 4.6 + seed, s * 4.6, 32) - 0.5) * rough * 0.4) * (1 + square * (1 / Math.max(Math.abs(c), Math.abs(s)) - 1) * 0.8);
      const [x, z] = [c * q * edge, s * q * edge];
      const lump = (noise01(x * 2.3 + seed, z * 2.3, 33) - 0.5) * 1.1 + (noise01(x * 6.1 + seed, z * 6.1, 34) - 0.5) * 0.6;
      const high = r === 0 ? -0.06 : h * (1 - q ** 1.9) ** 1.05 * (1 + lump * rough);
      return at((x * w) / 2, high, (z * d) / 2);
    }));
    this.sheet(rows, stuff, (r, k) => [(k / sides) * (w + d) * 1.4, (1 - r / rings) * Math.max(w, d) * 0.5]);
  }
  /** Skin over rings of points (last point = first), for bodies and other closed soft shapes. Normals look away from the middle of each ring. */
  skin(rings: P[][], stuff: number, uv: (r: number, c: number) => [number, number]): void {
    const n = rings[0]!.length - 1;
    const first = this.pos.length / 3;
    rings.forEach((ring, r) => {
      const mid = [0, 1, 2].map((k) => ring.slice(0, n).reduce((a, p) => a + p[k]!, 0) / n) as P;
      const [before, after] = [rings[Math.max(0, r - 1)]!, rings[Math.min(rings.length - 1, r + 1)]!];
      ring.forEach((p, c) => {
        const [l, q, u, d] = [ring[(c + n - 1) % n]!, ring[(c + 1) % n]!, before[c]!, after[c]!];
        let w = scale(cross([q[0] - l[0], q[1] - l[1], q[2] - l[2]], [d[0] - u[0], d[1] - u[1], d[2] - u[2]]), 1);
        if (w[0] * (p[0] - mid[0]) + w[1] * (p[1] - mid[1]) + w[2] * (p[2] - mid[2]) < 0) w = [-w[0], -w[1], -w[2]];
        this.point(p, w, stuff, ...uv(r, c));
      });
    });
    // Which way round the faces run, judged by the whole skin: a single ring may be almost flat.
    let sum = 0;
    for (let r = 0; r + 1 < rings.length; r++) for (let c = 0; c < n; c++) {
      const [o, a, b] = [rings[r]![c]!, rings[r]![c + 1]!, rings[r + 1]![c]!];
      const face = cross([a[0] - o[0], a[1] - o[1], a[2] - o[2]], [b[0] - o[0], b[1] - o[1], b[2] - o[2]]);
      const i = (first + r * (n + 1) + c) * 3;
      sum += face[0] * this.nor[i]! + face[1] * this.nor[i + 1]! + face[2] * this.nor[i + 2]!;
    }
    const out = sum > 0;
    for (let r = 0; r + 1 < rings.length; r++) for (let c = 0; c < n; c++) {
      const i = first + r * (n + 1) + c;
      if (out) this.index.push(i, i + 1, i + n + 2, i, i + n + 2, i + n + 1);
      else this.index.push(i, i + n + 2, i + 1, i, i + n + 1, i + n + 2);
    }
  }
  /** The whole, for shadows, and the same points again with only the faces that a group of materials draws. */
  geometry(groupOf: (stuff: number) => number, groups: number): { whole: THREE.BufferGeometry; parts: (THREE.BufferGeometry | null)[] } {
    this.highestFirst();
    const whole = this.build();
    const lists: number[][] = Array.from({ length: groups }, () => []);
    for (let i = 0; i < this.index.length; i += 3) lists[groupOf(Math.floor(this.info[this.index[i]! * 4]! + 0.5))]!.push(this.index[i]!, this.index[i + 1]!, this.index[i + 2]!);
    return { whole, parts: lists.map((list) => {
      if (!list.length) return null;
      const g = new THREE.BufferGeometry();
      for (const [k, a] of Object.entries(whole.attributes)) g.setAttribute(k, a);
      g.setIndex(list);
      g.boundingSphere = whole.boundingSphere;
      return g;
    }) };
  }
  /** We look from above, so roofs drawn first hide floors and furniture before the card has worked on them. */
  private highestFirst(): void {
    const n = this.index.length / 3;
    const top = new Float32Array(n);
    for (let t = 0; t < n; t++) top[t] = Math.max(this.pos[this.index[t * 3]! * 3 + 1]!, this.pos[this.index[t * 3 + 1]! * 3 + 1]!, this.pos[this.index[t * 3 + 2]! * 3 + 1]!);
    const order = Array.from({ length: n }, (_, t) => t).sort((a, b) => top[b]! - top[a]!);
    this.index = order.flatMap((t) => [this.index[t * 3]!, this.index[t * 3 + 1]!, this.index[t * 3 + 2]!]);
  }
  private build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aInfo', new THREE.Float32BufferAttribute(this.info, 4));
    g.setAttribute('aSpot', new THREE.Float32BufferAttribute(this.spot, 2));
    g.setIndex(this.index);
    g.computeBoundingSphere();
    return g;
  }
  get empty(): boolean {
    return this.index.length === 0;
  }
}
const cross = (a: P, b: P): P => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scale = (a: P, k: number): P => {
  const l = Math.hypot(...a) || 1;
  return [(a[0] / l) * k, (a[1] / l) * k, (a[2] / l) * k];
};
function normal(a: P, b: P, c: P): P {
  return scale(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]), 1);
}
export type { P };
