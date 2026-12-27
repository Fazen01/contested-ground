import type { BattleMap } from '../../shared/index.ts';
import { SURFACES } from '../../shared/index.ts';
import { hash01, noise01 } from '../core/noise.ts';
import { fallenTrunk, walk } from '../core/height.ts';

/** Painted as tufts in the meadow around them: small patches of long grass that cattle leave standing. Follows after the last of SURFACES. */
export const TUFTS = 28;
/** Turf that feet, carts and hens have worn away in patches, around yards. */
export const WORN = 26;
/** Ice that a river has pushed together, as opposed to a frozen pond. */
export const JAM = 24;
/** Grass that stones of a fallen house have rolled into. */
export const STREWN = 25;
/** Worn bare from side to side and much wider than a track: airstrips. */
export const STRIP = 27;
/** Mud between a meadow and open water: sedge and flag irises with dark silt between. */
export const SHORE = 29;
/** Open ground between the houses of a town, as opposed to the yard of a farm. */
export const TOWN = 30;
const BARRIERS = new Set(['bocage', 'hedge', 'stoneWall', 'fence', 'ditch', 'sunkenLane', 'stream', 'railway']);

export interface Field { id: number; code: number; area: number; angle: number; tone: number; extra: number; cx: number; cy: number; /** How much of its border is rubble. */ ruins: number; /** Metres from edge to edge, more or less. */ wide: number }

/** No yard ends in a line. The grass around it is worn, further here than there, and grass comes back in its quiet corners. Walls and hedges stop both. A heap of rubble ends in single stones in the same way. */
function wornEdges(map: BattleMap, cells: Uint8Array, wall: Uint8Array, yard: number, turns: number): void {
  const { width: w, height: h, surface } = map;
  const green = new Set(['grass', 'tallGrass', 'orchardFloor'].map((n) => (SURFACES as readonly string[]).indexOf(n)));
  const worn = new Set<number>();
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (surface[i] !== yard || ![i - 1, i + 1, i - w, i + w].some((j) => green.has(surface[j]!))) continue;
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
      const [u, v] = [x + dx, y + dy];
      if (u < 0 || v < 0 || u >= w || v >= h) continue;
      const j = v * w + u;
      const out = green.has(surface[j]!);
      if (!out && surface[j] !== yard || worn.has(j)) continue;
      // Metres it reaches here: up to five over the grass, up to four into the yard.
      const reach = out ? 6.4 * noise01(u / 4.3, v / 4.3, 61) - 1.1 : turns === STREWN ? 0 : 6 * noise01(u / 5.1, v / 5.1, 62) - 2.2;
      const far = Math.hypot(dx, dy);
      if (far > reach) continue;
      let shut = false;
      for (let k = 0; k <= far && !shut; k++) shut = wall[Math.round(y + (dy * k) / Math.max(1, far)) * w + Math.round(x + (dx * k) / Math.max(1, far))] === 1;
      if (!shut) worn.add(j);
    }
  }
  for (const j of worn) if (cells[j * 4] !== STREWN) cells[j * 4] = turns;
}

/**
 * Finds every field: connected ground of one surface, closed by hedges, walls, ditches or another surface. Each gets its own tone and
 * the direction its farmer worked it in (along its longest side). Result: per square metre code, direction, tone, second random.
 */
export function findFields(map: BattleMap): { cells: Uint8Array; fields: Field[]; label: Int32Array } {
  const { width: w, height: h, surface } = map;
  const wall = new Uint8Array(w * h);
  for (const line of map.lines) {
    if (!BARRIERS.has(line.kind)) continue;
    const r = Math.max(0.8, line.width * 0.4);
    for (const p of walk(line.points, 0.5)) {
      for (let y = Math.floor(p.y - r); y <= p.y + r; y++) {
        for (let x = Math.floor(p.x - r); x <= p.x + r; x++) if (x >= 0 && y >= 0 && x < w && y < h) wall[y * w + x] = 1;
      }
    }
  }
  const rubble = SURFACES.indexOf('rubble');
  const label = new Int32Array(w * h).fill(-1);
  const fields: Field[] = [];
  const queue = new Int32Array(w * h);
  for (let start = 0; start < w * h; start++) {
    if (label[start] !== -1 || wall[start]) continue;
    const code = surface[start]!;
    const id = fields.length;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    label[start] = id;
    const rim: number[] = [];
    let sx = 0;
    let sy = 0;
    let broken = 0;
    while (head < tail) {
      const i = queue[head++]!;
      const x = i % w;
      const y = (i - x) / w;
      sx += x;
      sy += y;
      let edge = false;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) { edge = true; continue; }
        const j = ny * w + nx;
        if (wall[j] || surface[j] !== code) { edge = true; if (surface[j] === rubble) broken++; continue; }
        if (label[j] === -1) {
          label[j] = id;
          queue[tail++] = j;
        }
      }
      if (edge) rim.push(x, y);
    }
    fields.push({
      id, code, area: tail, angle: tail > 40 ? longSide(rim) : 0, cx: sx / tail, cy: sy / tail, ruins: broken / Math.max(1, rim.length / 2), wide: (tail * 2) / Math.max(1, rim.length / 2),
      tone: hash01(Math.round(sx / tail), Math.round(sy / tail), map.seed), extra: hash01(Math.round(sx / tail), Math.round(sy / tail), map.seed + 9),
    });
  }
  // Ground under hedges belongs to the nearest field.
  let front: number[] = [];
  for (let i = 0; i < w * h; i++) if (label[i]! >= 0) front.push(i);
  while (front.length) {
    const next: number[] = [];
    for (const i of front) {
      const x = i % w;
      const y = (i - x) / w;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        if (label[j] !== -1) continue;
        label[j] = label[i]!;
        next.push(j);
      }
    }
    front = next;
  }
  // Small patches of long grass take the tone of the field they stand in. A last bit of ploughland in deep mud is mud: nobody can see furrows there any more.
  const around = new Map<number, number>();
  const long = SURFACES.indexOf('tallGrass');
  const [ploughed, mire] = [SURFACES.indexOf('ploughed'), SURFACES.indexOf('mud')];
  for (let i = 0; i < w * h; i++) {
    const f = fields[label[i]!];
    const lost = f?.code === ploughed && f.area < 1100;
    if (!f || !lost && (f.code !== long || f.area > 130 && f.wide > 5.5)) continue;
    for (const j of [i + 1, i - 1, i + w, i - w]) {
      const o = fields[label[j] ?? -1];
      if (o && o.id !== f.id && (!lost || o.code === mire) && (o.area > (fields[around.get(f.id) ?? -1]?.area ?? 0))) around.set(f.id, o.id);
    }
  }
  const sheet = sheets(map, long);
  // Which part of the ground within a dozen metres is rubble: sums over everything above and to the left.
  const sum = new Uint32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) for (let x = 0, run = 0; x < w; x++) {
    if (surface[y * w + x] === rubble) run++;
    sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1]! + run;
  }
  const fallen = (i: number) => {
    const [x, y] = [i % w, Math.floor(i / w)];
    const [x0, y0, x1, y1] = [Math.max(0, x - 12), Math.max(0, y - 12), Math.min(w, x + 13), Math.min(h, y + 13)];
    return (sum[y1 * (w + 1) + x1]! - sum[y0 * (w + 1) + x1]! - sum[y1 * (w + 1) + x0]! + sum[y0 * (w + 1) + x0]!) / ((x1 - x0) * (y1 - y0));
  };
  const cells = new Uint8Array(w * h * 4);
  const [mud, shallow, deep] = ['mud', 'shallowWater', 'deepWater'].map((n) => (SURFACES as readonly string[]).indexOf(n)) as [number, number, number];
  const yard = SURFACES.indexOf('courtyard');
  const shore = (i: number) => {
    const x = i % w;
    const y = (i - x) / w;
    // Round, further here than there, or a puddle would lie in a square.
    const far = 0.8 + 3.4 * noise01(x / 3.7, y / 3.7, 57);
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      if (x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h || dx * dx + dy * dy > far * far) continue;
      const s = surface[(y + dy) * w + x + dx]!;
      if (s === deep || s === shallow) return true;
    }
    return false;
  };
  // A bog has no border: sedge first, then tufts, further here than there.
  const bog = SURFACES.indexOf('marsh');
  const dry = new Set<number>([SURFACES.indexOf('grass'), long, SURFACES.indexOf('orchardFloor')]);
  const fringe = (i: number): number | null => {
    const wet = surface[i] === bog;
    if (!wet && !dry.has(surface[i]!)) return null;
    const x = i % w;
    const y = (i - x) / w;
    const r = Math.round(1 + 5 * noise01(x / 5.3, y / 5.3, 41));
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h || dx * dx + dy * dy > r * r) continue;
      const s = surface[(y + dy) * w + x + dx]!;
      if (wet ? dry.has(s) : s === bog) return wet ? SHORE : TUFTS;
    }
    return null;
  };
  const wetMap = surface.includes(bog);
  const ice = SURFACES.indexOf('ice');
  const pushed = new Set<number>();
  for (let i = w; i < w * h - w; i++) if (surface[i] === ice && [i - 1, i + 1, i - w, i + w].some((j) => surface[j] === deep)) pushed.add(label[i]!);
  const { strip, way } = wideWorn(map);
  for (let i = 0; i < w * h; i++) {
    const own = fields[label[i]!];
    const edge = wetMap ? fringe(i) : null;
    const host = own && surface[i] === long ? around.get(own.id) : undefined;
    const mired = own && surface[i] === ploughed ? around.get(own.id) : undefined;
    const f = host !== undefined ? fields[host] : mired !== undefined ? fields[mired] : own;
    cells[i * 4] = edge !== null ? edge : surface[i] === ice && pushed.has(label[i]!) ? JAM : host !== undefined || surface[i] === long && !sheet[i] ? TUFTS : (surface[i] === mud || mired !== undefined) && shore(i) ? SHORE : mired !== undefined ? mud : surface[i] === yard && f && (f.area > 2600 || f.ruins > 0.04) ? TOWN : strip[i] ? STRIP : Math.min(surface[i]!, STRIP - 1);
    cells[i * 4 + 1] = Math.round((((strip[i] ? way[strip[i]! - 1]! : f?.angle ?? 0) / Math.PI + 2) % 1) * 255);
    // In a town the tone says how much has fallen round about.
    cells[i * 4 + 2] = Math.round((cells[i * 4] === TOWN ? Math.min(1, fallen(i) * 4) : f?.tone ?? 0.5) * 255);
    cells[i * 4 + 3] = Math.round((f?.extra ?? 0.5) * 255);
  }
  if (map.season === 'summer' || map.season === 'autumn') {
    wornEdges(map, cells, wall, rubble, STREWN);
    wornEdges(map, cells, wall, yard, WORN);
  }
  // Below a tree that lies over the river there is water, whatever the rules call the way along its trunk.
  for (const p of map.props) {
    if ((p.kind as string) !== 'fallenTree') continue;
    const trunk = fallenTrunk(map, p);
    for (let z = -13; z <= 13; z += 0.5) for (let x = -2; x <= 2; x += 0.5) {
      const q = trunk.at(z, x);
      const i = Math.floor(q.y) * w + Math.floor(q.x);
      const side = [-1, 1].some((k) => { const o = trunk.at(z, k * 3.5); const c = surface[Math.floor(o.y) * w + Math.floor(o.x)]; return c === deep || c === shallow; });
      if (side && !/Water/.test(SURFACES[surface[i]!] ?? '')) cells[i * 4] = deep;
    }
  }
  return { cells, fields, label };
}

/** Where long grass stands as a meadow: every square of it lies in a piece of at least 5 x 5 m. The rest are strips along walls and houses. */
function sheets(map: BattleMap, long: number): Uint8Array {
  const { width: w, height: h, surface } = map;
  const tall = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) tall[i] = surface[i] === long ? 1 : 0;
  for (const b of map.buildings) {
    const [xs, ys] = [b.outline.map((p) => p.x), b.outline.map((p) => p.y)];
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(h - 1, Math.max(...ys)); y++) for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= Math.min(w - 1, Math.max(...xs)); x++) {
      let inside = false;
      b.outline.forEach((p, k) => {
        const q = b.outline[(k + 1) % b.outline.length]!;
        if (p.y > y + 0.5 !== q.y > y + 0.5 && x + 0.5 < ((q.x - p.x) * (y + 0.5 - p.y)) / (q.y - p.y) + p.x) inside = !inside;
      });
      if (inside) tall[y * w + x] = 0;
    }
  }
  // Shrink by two squares and grow again. Each way first along the rows, then along the columns.
  const pass = (from: Uint8Array, want: 0 | 1): Uint8Array => {
    const row = new Uint8Array(w * h);
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let v: number = 1 - want;
      for (let d = -2; d <= 2; d++) if (from[y * w + Math.min(w - 1, Math.max(0, x + d))] === want) v = want;
      row[y * w + x] = v;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let v: number = 1 - want;
      for (let d = -2; d <= 2; d++) if (row[Math.min(h - 1, Math.max(0, y + d)) * w + x] === want) v = want;
      out[y * w + x] = v;
    }
    return out;
  };
  return pass(pass(tall, 0), 1);
}

/** Angle (from east, counter-clockwise) of the longer side of the smallest box around the points. */
function longSide(rim: number[]): number {
  let best = Infinity;
  let angle = 0;
  const step = Math.max(2, Math.floor(rim.length / 800) * 2);
  for (let k = 0; k < 45; k++) {
    const a = (k / 45) * (Math.PI / 2);
    const c = Math.cos(a);
    const s = Math.sin(a);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (let i = 0; i < rim.length; i += step) {
      const u = rim[i]! * c + rim[i + 1]! * s;
      const v = -rim[i]! * s + rim[i + 1]! * c;
      if (u < u0) u0 = u;
      if (u > u1) u1 = u;
      if (v < v0) v0 = v;
      if (v > v1) v1 = v;
    }
    const area = (u1 - u0) * (v1 - v0);
    if (area < best) {
      best = area;
      angle = u1 - u0 >= v1 - v0 ? a : a + Math.PI / 2;
    }
  }
  return angle;
}

/** Squares of worn ground with worn ground almost everywhere within six metres. A road across it has no turf below and beside it. */
function wideWorn(map: BattleMap): { strip: Uint8Array; /** The direction in which each strip is longest. strip holds its number, from 1 on. */ way: number[] } {
  const { width: w, height: h, surface } = map;
  const track = SURFACES.indexOf('track');
  const sum = new Int32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sum[(y + 1) * (w + 1) + x + 1] = Number(surface[y * w + x] === track) + sum[y * (w + 1) + x + 1]! + sum[(y + 1) * (w + 1) + x]! - sum[y * (w + 1) + x]!;
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (surface[y * w + x] !== track) continue;
    const [x0, y0, x1, y1] = [Math.max(0, x - 6), Math.max(0, y - 6), Math.min(w, x + 7), Math.min(h, y + 7)];
    const n = sum[y1 * (w + 1) + x1]! - sum[y0 * (w + 1) + x1]! - sum[y1 * (w + 1) + x0]! + sum[y0 * (w + 1) + x0]!;
    if (n > (x1 - x0) * (y1 - y0) * 0.42) out[y * w + x] = 1;
  }
  // Only where there is much of it: at least one square with nothing else around it for six metres.
  const seen = new Uint8Array(w * h);
  const way: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (!out[i] || seen[i]) continue;
    const part = [i];
    seen[i] = 1;
    for (let k = 0; k < part.length; k++) {
      const j = part[k]!;
      const x = j % w;
      for (const q of [x + 1 < w ? j + 1 : -1, x > 0 ? j - 1 : -1, j + w, j - w]) if (q >= 0 && q < w * h && out[q] && !seen[q]) { seen[q] = 1; part.push(q); }
    }
    if (part.length < 1500 || way.length > 250) { for (const j of part) out[j] = 0; continue; }
    const mean = part.reduce((m, j) => [m[0]! + (j % w) / part.length, m[1]! + Math.floor(j / w) / part.length], [0, 0]);
    let [xx, xy, yy] = [0, 0, 0];
    for (const j of part) {
      const [dx, dy] = [(j % w) - mean[0]!, Math.floor(j / w) - mean[1]!];
      xx += dx * dx;
      xy += dx * dy;
      yy += dy * dy;
    }
    way.push(0.5 * Math.atan2(2 * xy, xx - yy));
    for (const j of part) out[j] = way.length;
  }
  return { strip: out, way };
}
