import type { BattleMap, Place, Vec2 } from '../shared/index.ts';
import { clamp, dist, headingTo, startZones } from '../shared/index.ts';
import type { Field } from './paths.ts';
import { spread, trace } from './paths.ts';
import { CELL, bounds, inside } from './terrain.ts';
import type { Terrain } from './terrain.ts';

/** A place where men can defend: what they see from there, how they are protected, and what sees them. */
export interface Site {
  cell: number;
  at: Vec2;
  /** Where the attackers are expected. */
  facing: number;
  /** How much of the likely ways in it can shoot at, within useful range. */
  kill: number;
  /**
   * Cover from which attackers can shoot at it without coming close. Low is good: behind a crest or a hedge, whoever
   * wants to fight this post must first step into the open.
   */
  answer: number;
  cover: number;
  /** Seconds of walking from here to the main objective. Negative numbers do not occur. */
  depth: number;
  /** Fires along the attackers' line instead of straight at it. 0 to 1. */
  flank: number;
  score: number;
  /** Ways in that it covers, for choosing sites that complete each other. */
  covers: { cell: number; w: number }[];
}

/** What the ground says before the first shot: likely ways in, and good places to defend. Same for both sides. */
export interface Appraisal {
  places: Place[];
  /** 0 to 1 per cell: how likely the attackers come this way. */
  traffic: Float32Array;
  /** Seconds of walking to the most important place. */
  toGoal: Field;
  /** Seconds of walking from the attackers' start. */
  fromStart: Field;
  sites: Site[];
  /** 0 to 1 per cell: how well the defenders' likely observers see it. Whoever waits there gets shelled. */
  watched: Float32Array;
  /** Direction from the attackers' start to the main objective. */
  axis: number;
}

export function mainPlaces(map: BattleMap): Place[] {
  return [...map.places].sort((a, b) => b.value - a.value || a.id.localeCompare(b.id));
}

/** The cells of each start area of a side: usually one, sometimes several that lie far apart. */
export function startAreas(t: Terrain, role: 'attacker' | 'defender'): number[][] {
  const areas = startZones(t.map, role).map((z) => {
    const cells: number[] = [];
    const b = bounds(z.outline);
    for (let y = b.y0 + CELL / 2; y < b.y1; y += CELL) {
      for (let x = b.x0 + CELL / 2; x < b.x1; x += CELL) {
        if (!inside({ x, y }, z.outline)) continue;
        const i = t.index({ x, y });
        if (Number.isFinite(t.walk[i]!)) cells.push(i);
      }
    }
    return [...new Set(cells)];
  }).filter((c) => c.length > 0);
  return areas.length > 0 ? areas : [[t.index({ x: t.map.width / 2, y: role === 'attacker' ? 4 : t.map.height - 4 })]];
}
export const zoneCells = (t: Terrain, role: 'attacker' | 'defender'): number[] => startAreas(t, role).flat();

const memory = new WeakMap<BattleMap, Map<number, Appraisal>>();

export function appraise(t: Terrain): Appraisal {
  // The same ground is another place at night.
  let all = memory.get(t.map);
  if (!all) memory.set(t.map, (all = new Map()));
  const key = Math.min(12, Math.round(t.sight / 40));
  const known = all.get(key);
  if (known) return known;
  const places = mainPlaces(t.map);
  const goals = places.filter((p) => p.value === places[0]!.value).slice(0, 3);
  const start = zoneCells(t, 'attacker');
  const middle = centre(start.map((c) => t.centre(c)));
  const walk = (i: number) => t.walk[i]!;
  const toGoal = spread(t, goals.map((p) => open(t, p.at)), walk);
  const fromStart = spread(t, start, walk);
  const traffic = likelyWays(t, start, places);
  const axis = headingTo(middle, goals[0]!.at);
  const a: Appraisal = { places, traffic, toGoal, fromStart, axis, sites: [], watched: new Float32Array(t.size) };
  a.sites = findSites(t, a, middle);
  watch(t, a);
  all.set(key, a);
  return a;
}

/** Lofts, crests and wood edges: the few places from which the defenders see furthest towards the attackers. */
function watch(t: Terrain, a: Appraisal): void {
  const own = new Set(zoneCells(t, 'defender'));
  const start = a.fromStart.cost;
  const seen: { cell: number; n: number }[] = [];
  const consider = (cell: number): void => {
    if (!own.has(cell)) return;
    const v = t.viewFrom(cell);
    let n = 0;
    for (let i = 0; i < t.size; i += 7) if (v[i]! > 80 && start[i]! < a.toGoal.cost[i]! + 60) n++;
    seen.push({ cell, n });
  };
  t.map.buildings.forEach((b) => consider(t.index(centre(b.outline))));
  for (const s of a.sites) consider(s.cell);
  seen.sort((x, y) => y.n - x.n || x.cell - y.cell);
  const eyes: number[] = [];
  for (const s of seen) {
    if (eyes.length >= 7) break;
    if (eyes.every((e) => t.gap(e, s.cell) > 50)) eyes.push(s.cell);
  }
  eyes.forEach((e, k) => {
    const v = t.viewFrom(e);
    const w = 1 - k * 0.07;
    for (let i = 0; i < t.size; i++) a.watched[i] = Math.max(a.watched[i]!, (w * v[i]!) / 255);
  });
}

/** The nearest cell that a man can stand in. */
export function open(t: Terrain, p: Vec2, radius = 20): number {
  const i = t.index(p);
  if (Number.isFinite(t.walk[i]!)) return i;
  let best = i;
  let near = Infinity;
  t.around(p, radius, (j, d) => {
    if (d < near && Number.isFinite(t.walk[j]!)) {
      near = d;
      best = j;
    }
  });
  return best;
}

export function centre(points: Vec2[]): Vec2 {
  const n = Math.max(1, points.length);
  return { x: points.reduce((a, p) => a + p.x, 0) / n, y: points.reduce((a, p) => a + p.y, 0) / n };
}

/** Several different good ways to each place, smeared out to corridors. */
function likelyWays(t: Terrain, start: number[], places: Place[]): Float32Array {
  const out = new Float32Array(t.size);
  const used = new Float32Array(t.size);
  for (const p of places.slice(0, 4)) {
    const goal = open(t, p.at);
    for (let n = 0; n < 4; n++) {
      // Attackers like covered ways, so hidden ground is cheaper.
      const f = spread(t, start, (i) => t.walk[i]! * t.rim[i]! * (1.5 - t.hide[i]!) * (1 + used[i]!));
      const way = trace(f, goal);
      if (!way) break;
      const w = (p.value / 3) * (1 - n * 0.18);
      way.forEach((c, k) => {
        if (k % 3 !== 0) return;
        t.around(t.centre(c), 36, (i, d) => {
          const fall = 1 - d / 45;
          out[i] = Math.max(out[i]!, w * fall);
          if (k > 8 && k < way.length - 8) used[i] = Math.max(used[i]!, 1.4 * fall);
        });
      });
    }
  }
  return out;
}

function findSites(t: Terrain, a: Appraisal, start: Vec2): Site[] {
  // The best covered cell in every 16 x 16 metres.
  const picks: number[] = [];
  const step = 4;
  for (let r = 0; r < t.rows; r += step) {
    for (let c = 0; c < t.cols; c += step) {
      let best = -1;
      let top = 0.5;
      for (let y = r; y < Math.min(t.rows, r + step); y++) {
        for (let x = c; x < Math.min(t.cols, c + step); x++) {
          const i = y * t.cols + x;
          const s = t.cover[i]! + t.hide[i]! * 0.4 + t.h[i]! * 0.004 + t.dug[i]! * 0.15;
          if (s > top && Number.isFinite(t.walk[i]!) && a.toGoal.cost[i]! < 600) {
            top = s;
            best = i;
          }
        }
      }
      if (best >= 0) picks.push(best);
    }
  }
  const goal = a.places[0]!.at;
  const reach = dist(start, goal);
  const shelter: { i: number; w: number }[] = [];
  for (let i = 0; i < t.size; i++) {
    const w = t.cover[i]! + t.hide[i]! * 0.3 - 0.25;
    if (w > 0 && Number.isFinite(t.walk[i]!)) shelter.push({ i, w });
  }
  // The attackers begin with every gun they have. A post they can see from their start line is found in the first minute.
  const line = zoneCells(t, 'attacker').map((c) => ({ c, v: t.cover[c]! + t.h[c]! * 0.01 })).sort((x, y) => y.v - x.v || x.c - y.c).slice(0, 400);
  const guns: number[] = [];
  for (const x of line) if (guns.length < 16 && guns.every((g) => t.gap(g, x.c) > 45)) guns.push(x.c);
  const early = (cell: number): number => {
    let n = 0;
    for (const g of guns) {
      const d = t.gap(g, cell);
      if (d < 520) n += (t.viewFrom(g)[cell]! / 255) * (d < 350 ? 1 : 0.5);
    }
    return Math.min(1, n / 3);
  };
  const sites: Site[] = [];
  const near = picks
    .filter((i) => dist(t.centre(i), goal) < Math.max(140, reach * 0.85) && dist(t.centre(i), start) > 60)
    .sort((x, y) => a.toGoal.cost[x]! - a.toGoal.cost[y]!)
    .slice(0, 420);
  for (const cell of near) {
    const at = t.centre(cell);
    const view = t.viewFrom(cell);
    let kill = 0;
    let answer = 0;
    let sx = 0;
    let sy = 0;
    let along = 0;
    const covers: Site['covers'] = [];
    for (let r = 0; r < t.rows; r += 2) {
      for (let c = 0; c < t.cols; c += 2) {
        const i = r * t.cols + c;
        const v = view[i]!;
        if (v < 40) continue;
        const p = t.centre(i);
        const d = dist(at, p);
        if (d < 12) continue;
        // Only what lies towards the attackers counts.
        const ahead = a.fromStart.cost[i]! < a.fromStart.cost[cell]! + 25;
        if (!ahead) continue;
        if (d > 230) continue;
        const w = (a.traffic[i]! + 0.04) * (v / 255) * (d < 130 ? 1 : 1 - (d - 130) / 160);
        kill += w;
        sx += ((p.x - at.x) / d) * w;
        sy += ((p.y - at.y) / d) * w;
        if (a.traffic[i]! > 0.3) covers.push({ cell: i, w });
        const cross = Math.abs(Math.sin(headingTo(p, at) - a.axis));
        along += w * cross;
      }
    }
    if (kill < 1) continue;
    for (const x of shelter) {
      const v = view[x.i]!;
      if (v < 40 || a.fromStart.cost[x.i]! > a.fromStart.cost[cell]! + 25) continue;
      const d = t.gap(cell, x.i);
      if (d > 60 && d < 420) answer += (v / 255) * x.w * (d < 300 ? 1 : 0.5);
    }
    const facing = Math.atan2(sx, sy);
    const depth = a.toGoal.cost[cell]!;
    const flank = along / kill;
    const cover = t.cover[cell]!;
    const depthFit = Math.exp(-(((depth - 60) / 130) ** 2));
    const score = Math.sqrt(kill) * (0.4 + cover) * (0.55 + 0.45 * depthFit) * (0.8 + 0.5 * flank) / (1 + answer / 40) / (1 + 1.6 * early(cell)) * (t.dug[cell] ? 1.4 : 1);
    sites.push({ cell, at, facing, kill, answer, cover, depth, flank, score, covers });
  }
  const top = Math.max(0.001, ...sites.map((s) => s.score));
  for (const s of sites) s.score = clamp(s.score / top, 0, 1);
  return sites.sort((x, y) => y.score - x.score);
}
