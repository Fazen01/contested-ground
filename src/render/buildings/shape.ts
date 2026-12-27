import * as THREE from 'three';
import { noise01 } from '../core/noise.ts';

/** What something is made of. The shader in material.ts draws the surface. */
export const STUFF = {
  stone: 0, brick: 1, timber: 2, concrete: 3, clay: 4, slate: 5, tile: 6, thatch: 7, tin: 8, wood: 9, plaster: 10, planks: 11, flags: 12, dark: 13,
  rubble: 14, chimney: 15, trim: 16, bank: 17, rail: 18, wire: 19, paint: 20, hay: 21, cloth: 22, iron: 23, boat: 24, block: 25, fallen: 26, core: 27, rug: 28, wattle: 29, hide: 30, dung: 31, water: 32, bark: 33, earth: 34, tomb: 35, linen: 36, sack: 37, coping: 38, skin: 39,
} as const;
export type Stuff = (typeof STUFF)[keyof typeof STUFF];
type P = [number, number, number];

/** A list of numbers that grows without being copied for every point: a town has a million of them. */
class Row<T extends Float32Array | Uint32Array | Int8Array> {
  data: T;
  n = 0;
  constructor(data: T) { this.data = data; }
  room(more: number): void {
    if (this.n + more <= this.data.length) return;
    const next = new (this.data.constructor as new (n: number) => T)(Math.max(this.data.length * 2, this.n + more));
    next.set(this.data);
    this.data = next;
  }
  get used(): T { return this.data.slice(0, this.n) as T; }
}
/** A ball around the points that this list uses. */
function around(pos: Float32Array, list: Uint32Array): THREE.Sphere {
  const box = new THREE.Box3();
  const p = new THREE.Vector3();
  for (const i of list) box.expandByPoint(p.fromArray(pos, i * 3));
  return box.getBoundingSphere(new THREE.Sphere());
}
/** Collects flat pieces into one geometry. Positions are Three.js axes. */
export class Shape {
  private pos = new Row(new Float32Array(1536));
  /** Four small numbers for each point, the last one unused. */
  private nor = new Row(new Int8Array(2048));
  private info = new Row(new Float32Array(2048));
  private spot = new Row(new Float32Array(1024));
  private index = new Row(new Uint32Array(2048));
  /** Building number (0 = none), ground height below it, and its own random number. */
  owner = 0;
  base = 0;
  /** 0 to 0.45: which of its colours a painted or woven thing has. Travels in the fraction of the material number. */
  hue = 0;
  /** 1 = seen only from inside. -1 = stands in water. */
  inside = 0;

  point(p: P, n: P, stuff: number, u: number, v: number): number {
    const { pos, nor, info, spot } = this;
    pos.room(3);
    nor.room(4);
    info.room(4);
    spot.room(2);
    pos.data[pos.n++] = p[0];
    pos.data[pos.n++] = p[1];
    pos.data[pos.n++] = p[2];
    nor.data[nor.n++] = Math.round(n[0] * 127);
    nor.data[nor.n++] = Math.round(n[1] * 127);
    nor.data[nor.n++] = Math.round(n[2] * 127);
    nor.n++;
    info.data[info.n++] = stuff + this.hue;
    info.data[info.n++] = this.owner;
    info.data[info.n++] = this.inside;
    info.data[info.n++] = p[1] - this.base;
    spot.data[spot.n++] = u;
    spot.data[spot.n++] = v;
    return pos.n / 3 - 1;
  }
  face(a: number, b: number, c: number): void {
    const { index } = this;
    index.room(3);
    index.data[index.n++] = a;
    index.data[index.n++] = b;
    index.data[index.n++] = c;
  }
  /** Four corners, counter-clockwise seen from outside. uv: metres on the surface for each corner. */
  quad(a: P, b: P, c: P, d: P, stuff: number, uv?: [number, number][]): void {
    // From the diagonals, because two corners may be the same point (the end of a hipped roof).
    const n = scale(cross([c[0] - a[0], c[1] - a[1], c[2] - a[2]], [d[0] - b[0], d[1] - b[1], d[2] - b[2]]), 1);
    const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const t = uv ?? [[0, 0], [w, 0], [w, h], [0, h]];
    const i = [a, b, c, d].map((p, k) => this.point(p, n, stuff, t[k]![0], t[k]![1])) as [number, number, number, number];
    this.face(i[0], i[1], i[2]);
    this.face(i[0], i[2], i[3]);
  }
  tri(a: P, b: P, c: P, stuff: number, uv: [number, number][]): void {
    const n = normal(a, b, c);
    const i = [a, b, c].map((p, k) => this.point(p, n, stuff, uv[k]![0], uv[k]![1]));
    this.face(i[0]!, i[1]!, i[2]!);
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
  /** A flat piece cut into squares, with its own hue at each corner: for marks that fade. grid: rows of points, all facing the same way as n. */
  weave(grid: P[][], n: P, stuff: number, uv: (r: number, c: number) => [number, number], hue: (r: number, c: number) => number): void {
    const cols = grid[0]!.length;
    const first = this.pos.n / 3;
    grid.forEach((row, r) => row.forEach((p, c) => { this.hue = hue(r, c); this.point(p, n, stuff, ...uv(r, c)); }));
    this.hue = 0;
    for (let r = 0; r + 1 < grid.length; r++) for (let c = 0; c + 1 < cols; c++) {
      const a = first + r * cols + c;
      this.face(a, a + 1, a + cols + 1);
      this.face(a, a + cols + 1, a + cols);
    }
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
    const first = this.pos.n / 3;
    // Which way is out is decided once for the whole sheet: the belly of a haystack looks down a little and still belongs to its outside.
    let under = 0;
    const normals: P[] = [];
    // A sheet that closes into a ring has no seam: the last column lies on the first.
    const ring = cols > 3 && rows.every((row) => Math.hypot(row[0]![0] - row[cols - 1]![0], row[0]![1] - row[cols - 1]![1], row[0]![2] - row[cols - 1]![2]) < 1e-4);
    rows.forEach((row, r) => {
      row.forEach((p, c) => {
        const l = row[c > 0 ? c - 1 : ring ? cols - 2 : 0]!;
        const q = row[c < cols - 1 ? c + 1 : ring ? 1 : cols - 1]!;
        const u = rows[Math.max(0, r - 1)]![c]!;
        const d = rows[Math.min(rows.length - 1, r + 1)]![c]!;
        let n = cross([q[0] - l[0], q[1] - l[1], q[2] - l[2]], [d[0] - u[0], d[1] - u[1], d[2] - u[2]]);
        const k = Math.hypot(...n) || 1;
        n = [n[0] / k, n[1] / k, n[2] / k];
        under -= n[1];
        normals.push(n);
      });
    });
    // Where a whole row runs together in one point, it looks the way the row beside it does on average.
    if (ring) for (const r of [0, rows.length - 1]) {
      if (normals.slice(r * cols, (r + 1) * cols).some((n) => Math.hypot(...n) > 0.5)) continue;
      const beside = normals.slice((r ? r - 1 : 1) * cols, (r ? r : 2) * cols - 1);
      const sum = [0, 1, 2].map((k) => beside.reduce((a, n) => a + n[k]!, 0)) as P;
      const k = Math.hypot(...sum) || 1;
      for (let c = 0; c < cols; c++) normals[r * cols + c] = [sum[0] / k, sum[1] / k, sum[2] / k];
    }
    const out = under > 0 ? -1 : 1;
    rows.forEach((row, r) => row.forEach((p, c) => { const n = normals[r * cols + c]!; this.point(p, [n[0] * out, n[1] * out, n[2] * out], stuff, ...uv(r, c)); }));
    for (let r = 0; r + 1 < rows.length; r++) {
      for (let c = 0; c + 1 < cols; c++) {
        if (skip?.(r, c)) continue;
        const a = first + r * cols + c;
        // The faces must look the same way as their normals, or the light falls on them from below.
        if (under > 0) { this.face(a, a + cols + 1, a + 1); this.face(a, a + cols, a + cols + 1); }
        else { this.face(a, a + 1, a + cols + 1); this.face(a, a + cols + 1, a + cols); }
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
    const first = this.pos.n / 3;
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
      const i = (first + r * (n + 1) + c) * 4;
      sum += face[0] * this.nor.data[i]! + face[1] * this.nor.data[i + 1]! + face[2] * this.nor.data[i + 2]!;
    }
    const out = sum > 0;
    for (let r = 0; r + 1 < rings.length; r++) for (let c = 0; c < n; c++) {
      const i = first + r * (n + 1) + c;
      if (out) { this.face(i, i + 1, i + n + 2); this.face(i, i + n + 2, i + n + 1); }
      else { this.face(i, i + n + 2, i + 1); this.face(i, i + n + 1, i + n + 2); }
    }
  }
  /** The whole, for shadows, and the same points again with only the faces that a group of materials draws. */
  /**
   * whole: everything, for the shadow. parts: one list for each group of stuffs. cell: things that lie all over the map are cut into squares of so many
   * metres, so that what is off the screen can be skipped. All of them share the same points.
   */
  geometry(groupOf: (stuff: number) => number, groups: number, cell = Infinity): { whole: THREE.BufferGeometry[]; parts: THREE.BufferGeometry[][] } {
    const n0 = this.index.n / 3, tail = Math.min(this.tail, n0);
    this.highestFirst(0, tail);
    if (tail < n0) this.highestFirst(tail, n0);
    const all = this.build();
    all.userData['main'] = tail * 3;
    const { data, n } = this.index;
    const pos = this.pos.data;
    const square = (t: number): number => (cell === Infinity ? 0 : Math.floor(pos[data[t * 3]! * 3]! / cell) * 4096 + Math.floor(-pos[data[t * 3]! * 3 + 2]! / cell));
    const cut = (keyOf: (t: number) => number): Map<number, THREE.BufferGeometry> => {
      const many = new Map<number, number>();
      const keys = new Float64Array(n / 3);
      for (let t = 0; t < keys.length; t++) many.set((keys[t] = keyOf(t)), (many.get(keys[t]!) ?? 0) + 3);
      const lists = new Map([...many].map(([k, m]) => [k, { list: new Uint32Array(m), at: 0, main: 0 }]));
      for (let t = 0; t < keys.length; t++) {
        const l = lists.get(keys[t]!)!;
        for (let k = 0; k < 3; k++) l.list[l.at++] = data[t * 3 + k]!;
        if (t < tail) l.main = l.at;
      }
      return new Map([...lists].map(([key, { list, main }]) => {
        const g = new THREE.BufferGeometry();
        for (const [k, a] of Object.entries(all.attributes)) g.setAttribute(k, a);
        g.setIndex(new THREE.BufferAttribute(list, 1));
        g.userData['main'] = main;
        g.boundingSphere = cell === Infinity ? all.boundingSphere : around(pos, list);
        return [key, g];
      }));
    };
    const parts: THREE.BufferGeometry[][] = Array.from({ length: groups }, () => []);
    for (const [key, g] of cut((t) => square(t) * 64 + groupOf(Math.floor(this.info.data[data[t * 3]! * 4]! + 0.5)))) parts[((key % 64) + 64) % 64]!.push(g);
    return { whole: cell === Infinity ? [all] : [...cut(square).values()], parts };
  }
  /** We look from above, so roofs drawn first hide floors and furniture before the card has worked on them. */
  private highestFirst(from: number, to: number): void {
    const n = to - from;
    const [old, pos] = [this.index.data.slice(from * 3, to * 3), this.pos.data];
    const top = new Float32Array(n);
    let [low, high] = [Infinity, -Infinity];
    for (let t = 0; t < n; t++) {
      const h = Math.max(pos[old[t * 3]! * 3 + 1]!, pos[old[t * 3 + 1]! * 3 + 1]!, pos[old[t * 3 + 2]! * 3 + 1]!);
      top[t] = h;
      low = Math.min(low, h);
      high = Math.max(high, h);
    }
    // Sorted into a thousand steps of height: exact enough, and much faster than comparing them all.
    const steps = 1024;
    const step = (t: number) => Math.min(steps - 1, Math.floor(((high - top[t]!) / Math.max(high - low, 1e-6)) * steps));
    const start = new Uint32Array(steps + 1);
    for (let t = 0; t < n; t++) start[step(t) + 1]!++;
    for (let i = 0; i < steps; i++) start[i + 1]! += start[i]!;
    const next = new Uint32Array(n * 3);
    for (let t = 0; t < n; t++) {
      const i = start[step(t)]!++ * 3;
      next[i] = old[t * 3]!;
      next[i + 1] = old[t * 3 + 1]!;
      next[i + 2] = old[t * 3 + 2]!;
    }
    this.index.data.set(next, from * 3);
  }
  private build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.used, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.used, 4, true));
    g.setAttribute('aInfo', new THREE.BufferAttribute(this.info.used, 4));
    g.setAttribute('aSpot', new THREE.BufferAttribute(this.spot.used, 2));
    g.setIndex(new THREE.BufferAttribute(this.index.used, 1));
    g.computeBoundingSphere();
    return g;
  }
  /** From this triangle on: details that are left out from far away. */
  private tail = Infinity;
  /** Adds the details behind everything else, so that both are one piece for the graphics card. In each geometry `userData.main` says how many points of the index come before them. */
  details(d: Shape): void {
    this.tail = this.index.n / 3;
    const first = this.pos.n / 3;
    for (const [to, from] of [[this.pos, d.pos], [this.nor, d.nor], [this.info, d.info], [this.spot, d.spot]] as const) {
      to.room(from.n);
      to.data.set(from.data.subarray(0, from.n), to.n);
      to.n += from.n;
    }
    this.index.room(d.index.n);
    for (let i = 0; i < d.index.n; i++) this.index.data[this.index.n++] = d.index.data[i]! + first;
  }
  /** How many points it has so far. */
  get points(): number { return this.pos.n / 3; }
  get empty(): boolean {
    return this.index.n === 0;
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
