import * as THREE from 'three';
import type { BattleMap } from '../../shared/index.ts';
import { groundHeight } from '../core/height.ts';

/** How far the net may lie beside the true ground, in metres. */
const SLACK = 0.03;
/** Largest triangle and size of one piece, in cells. */
const LARGEST = 16;
const PIECE = 64;

/**
 * The ground as a net of right-angled triangles: large where the land is even, small at banks, ditches and sunken lanes. Pixels on the edge between
 * two triangles are worked out twice, so many small triangles cost time without anybody seeing them.
 * Each triangle is halved from the middle of its longest side. The error of a middle point is at least that of all points that depend on it,
 * therefore neighbours always share their corners and no cracks open between them.
 */
export function groundNet(map: BattleMap): THREE.BufferGeometry[] {
  const cell = map.ground.cell;
  const cols = Math.ceil(map.width / cell);
  const rows = Math.ceil(map.height / cell);
  let n = 1;
  while (n < Math.max(cols, rows)) n *= 2;
  const row = n + 1;
  const h = new Float32Array(row * row);
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) h[r * row + c] = groundHeight(map, Math.min(c * cell, map.width), Math.min(r * cell, map.height));
  const off = new Float32Array(row * row);
  const at = (c: number, r: number): number => (c < 0 || r < 0 || c > n || r > n ? 0 : off[r * row + c]!);
  // Along the edge of the map every corner counts, so that no triangle reaches beyond it.
  const own = (c: number, r: number, dc: number, dr: number): number => {
    if (c > cols || r > rows) return 0;
    if (c === cols || r === rows) return 1e9;
    const [a, b, d, e] = [c - dc, r - dr, c + dc, r + dr];
    if (a > cols || d > cols || b > rows || e > rows || b < 0 || e < 0) return 1e9;
    return Math.abs(h[r * row + c]! - (h[b * row + a]! + h[e * row + d]!) / 2);
  };
  for (let s = 1; s < n; s *= 2) {
    const q = s / 2;
    for (let r = 0; r <= n; r += s) for (let c = 0; c <= n; c += s) {
      const [x, y] = [(c / s) % 2 === 1, (r / s) % 2 === 1];
      if (x === y) continue;
      const least = s > 1 ? Math.max(at(c - q, r - q), at(c + q, r - q), at(c - q, r + q), at(c + q, r + q)) : 0;
      off[r * row + c] = Math.max(least, x ? own(c, r, s, 0) : own(c, r, 0, s), s * 2 > LARGEST ? 1e9 : 0);
    }
    for (let r = s; r <= n; r += s * 2) for (let c = s; c <= n; c += s * 2) {
      off[r * row + c] = Math.max(own(c, r, s, s), own(c, r, s, -s), at(c - s, r), at(c + s, r), at(c, r - s), at(c, r + s));
    }
  }
  const across = Math.ceil(cols / PIECE);
  const pieces = Array.from({ length: across * Math.ceil(rows / PIECE) }, () => ({ pos: [] as number[], index: [] as number[], known: new Map<number, number>() }));
  const corner = (p: (typeof pieces)[number], c: number, r: number): number => {
    const key = r * row + c;
    let i = p.known.get(key);
    if (i === undefined) {
      i = p.pos.length / 3;
      p.known.set(key, i);
      p.pos.push(Math.min(c * cell, map.width), h[key]!, -Math.min(r * cell, map.height));
    }
    return i;
  };
  /** a and b are the ends of the longest side, c is the right angle. */
  const cut = (ac: number, ar: number, bc: number, br: number, cc: number, cr: number): void => {
    const [mc, mr] = [(ac + bc) / 2, (ar + br) / 2];
    if (Math.abs(ac - cc) + Math.abs(ar - cr) > 1 && off[mr * row + mc]! > SLACK) {
      cut(cc, cr, ac, ar, mc, mr);
      cut(bc, br, cc, cr, mc, mr);
      return;
    }
    const [x, y] = [(ac + bc + cc) / 3, (ar + br + cr) / 3];
    if (x > cols || y > rows) return;
    const p = pieces[Math.floor(y / PIECE) * across + Math.floor(x / PIECE)]!;
    // Seen from above the corners must run the same way round everywhere.
    const left = (bc - ac) * (cr - ar) - (br - ar) * (cc - ac) > 0;
    p.index.push(corner(p, ac, ar), ...(left ? [corner(p, bc, br), corner(p, cc, cr)] : [corner(p, cc, cr), corner(p, bc, br)]));
  };
  cut(0, 0, n, n, n, 0);
  cut(n, n, 0, 0, 0, n);
  return pieces.filter((p) => p.index.length).map((p) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
    g.setIndex(p.index);
    return g;
  });
}
