import type { BattleMap, Vec2 } from '../../shared/index.ts';
import { SURFACES } from '../../shared/index.ts';
import { walk } from '../core/height.ts';

/**
 * Footpaths come from the map as rows of single squares, and a slanting row of squares shows its steps however softly it is painted.
 * So they are taken out of the grid here and given back as smooth lines. Wide worn places (gates, yards) stay as they are.
 */
export function liftPaths(map: BattleMap): { surface: BattleMap['surface']; paths: Vec2[][] } {
  const { width: w, height: h } = map;
  const track = SURFACES.indexOf('track');
  const surface = map.surface.slice();
  const road = new Uint8Array(w * h);
  for (const r of map.roads ?? []) {
    const reach = r.width / 2 + 1.2;
    for (const p of walk(r.points, 0.7)) {
      for (let y = Math.max(0, Math.floor(p.y - reach)); y <= Math.min(h - 1, p.y + reach); y++) for (let x = Math.max(0, Math.floor(p.x - reach)); x <= Math.min(w - 1, p.x + reach); x++) road[y * w + x] = 1;
    }
  }
  const worn = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && surface[y * w + x] === track && !road[y * w + x];
  // A square belongs to a wide place if it is part of any 3 x 3 m that are all worn.
  const wide = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    let all = true;
    for (let j = -1; j <= 1 && all; j++) for (let i = -1; i <= 1 && all; i++) all = worn(x + i, y + j);
    if (all) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) wide[(y + j) * w + x + i] = 1;
  }
  const thin = new Set<number>();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (worn(x, y) && !wide[y * w + x]) thin.add(y * w + x);
  const gone = [...thin];

  const around = (i: number): number[] => {
    const x = i % w;
    const out: number[] = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const) if (x + dx >= 0 && x + dx < w) out.push(i + dx + dy * w);
    return out;
  };
  /** Every square that can be reached from here, in the order of its distance, and where one came from. */
  const reach = (from: number): { order: number[]; back: Map<number, number> } => {
    const back = new Map([[from, -1]]);
    const order = [from];
    for (let k = 0; k < order.length; k++) for (const j of around(order[k]!)) if (thin.has(j) && !back.has(j)) {
      back.set(j, order[k]!);
      order.push(j);
    }
    return { order, back };
  };
  const paths: Vec2[][] = [];
  while (thin.size) {
    const start = reach(thin.values().next().value!).order;
    if (start.length < 4) {
      for (const i of start) thin.delete(i);
      continue;
    }
    // The longest way through this piece. Side ways are left over and get their turn later.
    const { order, back } = reach(start[start.length - 1]!);
    const cells: number[] = [];
    for (let i = order[order.length - 1]!; i >= 0; i = back.get(i)!) cells.push(i);
    // On to the wide place or the road where it ends.
    for (const end of [0, 1]) {
      const last = end ? cells[cells.length - 1]! : cells[0]!;
      const on = around(last).find((j) => (wide[j] || road[j]) && !cells.includes(j));
      if (on !== undefined) {
        if (end) cells.push(on);
        else cells.unshift(on);
      }
    }
    const raw = cells.map((i) => ({ x: (i % w) + 0.5, y: Math.floor(i / w) + 0.5 }));
    if (raw.length > 5) paths.push(raw.map((_, i) => {
      const r = Math.min(5, i, raw.length - 1 - i);
      let [x, y, n] = [0, 0, 0];
      for (let k = -r; k <= r; k++) {
        const g = r + 1 - Math.abs(k);
        x += raw[i + k]!.x * g;
        y += raw[i + k]!.y * g;
        n += g;
      }
      return { x: x / n, y: y / n };
    }).filter((_, i, all) => i % 2 === 0 || i === all.length - 1));
    for (const i of cells) for (const j of [i, ...around(i)]) thin.delete(j);
  }
  // What grows beside the path grows below it.
  let open = gone;
  for (const i of gone) surface[i] = 255;
  for (let round = 0; open.length && round < 40; round++) {
    const next: number[] = [];
    const found: [number, number][] = [];
    for (const i of open) {
      const count = new Map<number, number>();
      for (const j of around(i)) if (j >= 0 && j < w * h && surface[j] !== 255 && surface[j] !== track) count.set(surface[j]!, (count.get(surface[j]!) ?? 0) + 1);
      const best = [...count].sort((a, b) => b[1] - a[1])[0];
      if (best) found.push([i, best[0]]);
      else next.push(i);
    }
    for (const [i, s] of found) surface[i] = s;
    if (!found.length) break;
    open = next;
  }
  for (const i of gone) if (surface[i] === 255) surface[i] = SURFACES.indexOf('grass');
  return { surface, paths };
}
