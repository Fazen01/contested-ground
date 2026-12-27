import * as THREE from 'three';

/** What something is made of. The shader in material.ts draws the surface. */
export const STUFF = {
  stone: 0, brick: 1, timber: 2, concrete: 3, clay: 4, slate: 5, tile: 6, thatch: 7, tin: 8, wood: 9, plaster: 10, planks: 11, flags: 12, dark: 13,
  rubble: 14, chimney: 15, trim: 16, bank: 17, rail: 18, wire: 19, paint: 20, hay: 21, cloth: 22, iron: 23, boat: 24, block: 25, fallen: 26, core: 27, rug: 28, wattle: 29,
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
  /** 1 = seen only from inside. */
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
  /** A grid of points that share their normals, for soft shapes such as banks and heaps. */
  sheet(rows: P[][], stuff: number, uv: (r: number, c: number) => [number, number]): void {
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
        const a = first + r * cols + c;
        // The faces must look the same way as their normals, or the light falls on them from below.
        if (under > 0) this.index.push(a, a + cols + 1, a + 1, a, a + cols, a + cols + 1);
        else this.index.push(a, a + 1, a + cols + 1, a, a + cols + 1, a + cols);
      }
    }
  }
  geometry(): THREE.BufferGeometry {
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
