import type { BattleMap, Vec2 } from '../../shared/index.ts';
import { SURFACES } from '../../shared/index.ts';
import { walk } from '../core/height.ts';

/** At a gate, a yard or a road; at another path; or in the open, where it is lost in the grass bit by bit. */
export type PathEnd = 'held' | 'met' | 'loose';

/**
 * Footpaths come from the map as rows of single squares, and a slanting row of squares shows its steps however softly it is painted.
 * So they are taken out of the grid here and given back as smooth lines. Wide worn places (gates, yards) stay as they are.
 */
export function liftPaths(map: BattleMap): { surface: BattleMap['surface']; paths: Vec2[][]; /** For each path: how it begins and how it ends. */ ends: PathEnd[][] } {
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
  // Where a path meets a gate, a yard or a road it is held there. The other ends are loose.
  const held = (p: Vec2): boolean => {
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const [x, y] = [Math.floor(p.x) + i, Math.floor(p.y) + j];
      if (x < 0 || y < 0 || x >= w || y >= h || wide[y * w + x] || road[y * w + x]) return true;
    }
    return false;
  };
  meet(paths, held);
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
  const how = (own: Vec2[], p: Vec2): PathEnd => (held(p) ? 'held' : met(paths, own, p) ? 'met' : 'loose');
  return { surface, paths, ends: paths.map((p) => [how(p, p[0]!), how(p, p[p.length - 1]!)]) };
}

const met = (paths: Vec2[][], own: Vec2[], p: Vec2): boolean => paths.some((o) => o !== own && o.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 1.8));

/** Feet do not stop in the middle of a meadow: a loose end that points at another path goes on to it in a bend. */
function meet(paths: Vec2[][], held: (p: Vec2) => boolean): void {
  for (const own of paths) for (const last of [false, true]) {
    const line = last ? own : [...own].reverse();
    const end = line[line.length - 1]!;
    const before = line[Math.max(0, line.length - 4)]!;
    const long = Math.hypot(end.x - before.x, end.y - before.y);
    if (long < 1 || held(end) || met(paths, own, end)) continue;
    const way = { x: (end.x - before.x) / long, y: (end.y - before.y) / long };
    let best: { p: Vec2; cost: number } | undefined;
    for (const o of paths) if (o !== own) for (const p of o) {
      const far = Math.hypot(p.x - end.x, p.y - end.y);
      const ahead = ((p.x - end.x) * way.x + (p.y - end.y) * way.y) / (far || 1);
      const cost = far * (1.6 - ahead);
      if (far < 18 && ahead > 0.45 && (!best || cost < best.cost)) best = { p, cost };
    }
    if (!best) continue;
    const { p } = best;
    const far = Math.hypot(p.x - end.x, p.y - end.y);
    const bend = { x: end.x + way.x * far * 0.55, y: end.y + way.y * far * 0.55 };
    const n = Math.max(2, Math.round(far / 2));
    const more = Array.from({ length: n }, (_, i) => {
      const t = (i + 1) / n;
      return { x: end.x * (1 - t) ** 2 + bend.x * 2 * t * (1 - t) + p.x * t * t, y: end.y * (1 - t) ** 2 + bend.y * 2 * t * (1 - t) + p.y * t * t };
    });
    if (last) own.push(...more);
    else own.unshift(...more.reverse());
  }
}
