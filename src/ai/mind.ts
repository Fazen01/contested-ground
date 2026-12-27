import type { BattleSetup, Rng, SideView, Vec2 } from '../shared/index.ts';
import { dist } from '../shared/index.ts';
import type { Beliefs, Track } from './beliefs.ts';
import type { Desk } from './desk.ts';
import type { Unit } from './forces.ts';
import { firepower } from './forces.ts';
import { route } from './paths.ts';
import type { Appraisal } from './sites.ts';
import type { Style } from './styles.ts';
import { BESIDE, CELL, PLANK, TALL } from './terrain.ts';
import type { Terrain } from './terrain.ts';
import type { Reach } from './wheels.ts';

/** What all parts of the commander share. */
export interface Mind {
  t: Terrain;
  ground: Appraisal;
  beliefs: Beliefs;
  desk: Desk;
  style: Style;
  rng: Rng;
  setup: Omit<BattleSetup, 'forces'>;
  view: SideView;
  units: Map<string, Unit>;
  /** Words for explain(). */
  notes: string[];
  /** 0 = plenty of time, 1 = the day ends before we get there. Makes a commander accept more danger. */
  hurry: number;
  /** At night, before the first shot: they sleep, and nobody of ours makes a sound. */
  silent?: boolean;
  /** There is no way over the water but a tree trunk. */
  trunk?: boolean;
}

/** Seconds at the start in which nobody opens fire unless somebody shoots at him. The player must be able to look around first. */
export const CALM = 40;
export const seconds = (m: Mind): number => m.view.tick / 10;
export const minutes = (m: Mind): number => m.view.tick / 600;

/** Price per metre for infantry that wants to arrive unseen and unhurt. */
export function carefully(m: Mind, fear = 1): (i: number) => number {
  const { t, beliefs: b } = m;
  const bad = b.killing;
  const watched = m.view?.side === m.setup.attacker || !m.view ? m.ground.watched : null;
  return (i) => {
    const w = t.walk[i]!;
    if (!Number.isFinite(w) || (w === PLANK && !m.trunk)) return Infinity;
    let p = w * t.rim[i]! * (1.25 - 0.25 * t.hide[i]! + 6 * fear * b.walking(i) + (watched ? 0.5 * watched[i]! * (1 - 0.7 * t.hide[i]!) : 0));
    if (bad.length > 0) p *= 1 + 5 * b.killingAt(i);
    if (b.mined) p *= b.mined[i]!;
    // Around the ground where the shells come down, not through it.
    if (b.beaten) p *= 1 + 4 * b.beaten[i]!;
    return p;
  };
}
/**
 * May this team change its place, for no better reason than that another one would be nicer? Not through fire that is known or likely.
 * An attack is another matter, and so is a place without any cover.
 */
export function dares(m: Mind, u: Unit, cell: number, most = 1.6): boolean {
  const here = m.t.index(u.at);
  if (m.t.gap(here, cell) < 12 || (m.t.cover[here]! < 0.4 && m.beliefs.danger(here) > 0.25) || m.beliefs.shelling(u.at, 20) > 0.25) return true;
  const way = route(m.t, here, cell, carefully(m));
  return !!way && legRisk(m, way, 1.6) <= most * m.style.risk;
}

/** What a driver can reach within so many seconds, going round what he knows of. safe: ground that the infantry has searched. */
export function drivable(m: Mind, u: Driver, limit = Infinity, safe: (i: number) => boolean = () => true): Reach {
  const { t, beliefs: b } = m;
  return t.wheels(u.view?.vehicle?.type).reach([t.index(u.at)], (i) => (safe(i) ? 1 : 6) * (1 + 2 * b.known[i]!) * (1 + 3 * b.killingAt(i)) * (b.mined ? b.mined[i]! : 1), limit);
}
interface Driver { at: Vec2; view?: { vehicle?: { type: string } } }

/** A driver takes the shortest way. Where that is not the one the commander has in mind, he gets some points on the way. */
export function byWay(m: Mind, u: Driver, reach: Reach, cell: number): Vec2[] {
  const mine = reach.way(cell);
  const short = m.t.wheels(u.view?.vehicle?.type).reach([m.t.index(u.at)]).way(cell);
  if (short.every((c) => mine.some((q) => m.t.gap(c, q) < 25))) return [];
  return mine.filter((_, k) => k > 0 && k % 12 === 0 && k < mine.length - 6).map((c) => m.t.centre(c));
}

/**
 * The best cells around a point, at least `spacing` apart. value() returns -Infinity for cells that will not do.
 * Used for firing positions, for spreading a platoon along a hedge, for everything where men stay a while.
 */
export function pickSpots(t: Terrain, at: Vec2, radius: number, n: number, value: (i: number, d: number) => number, spacing = 14,
  taken: Vec2[] = []): number[] {
  const all: { i: number; v: number; p: Vec2 }[] = [];
  t.around(at, radius, (i, d) => {
    if (!Number.isFinite(t.walk[i]!)) return;
    const v = value(i, d);
    if (v > -1e6) all.push({ i, v, p: t.centre(i) });
  });
  all.sort((a, b) => b.v - a.v || a.i - b.i);
  const out: { i: number; p: Vec2 }[] = [];
  for (const c of all) {
    if (out.length >= n) break;
    if (out.some((o) => dist(o.p, c.p) < spacing) || taken.some((o) => dist(o, c.p) < spacing)) continue;
    out.push(c);
  }
  return out.map((o) => o.i);
}

/** Someone who could shoot at our men, known or suspected. */
export interface Threat { at: Vec2; cell: number; weight: number; track?: Track; kind: Track['guess'] }

/** Who could fire at these cells, worst first. Weight 1 = a machine gun that sees all of it from close by. */
export function threatsTo(m: Mind, cells: number[]): Threat[] {
  const { t, beliefs: b } = m;
  const out: Threat[] = [];
  if (cells.length === 0) return out;
  const step = Math.max(1, Math.floor(cells.length / 10));
  const sample = cells.filter((_, k) => k % step === 0);
  const look = (at: Vec2, kind: Track['guess'], p: number, track?: Track): void => {
    const cell = t.index(at);
    const v = track && kind !== 'tank' && kind !== 'gun' ? t.viewOf(at, TALL) : track && track.loose < 4 ? t.viewAt(at, undefined, TALL) : t.viewFrom(cell, undefined, TALL);
    let sum = 0;
    for (const c of sample) sum += (v[c]! / 255) * firepower(kind, dist(at, t.centre(c))) * (v[c]! > BESIDE && t.hedge[c] ? 1 : 1 - 0.7 * t.cover[c]!);
    const weight = (p * sum) / sample.length;
    if (weight > 0.02) out.push({ at, cell, weight, kind, ...(track ? { track } : {}) });
  };
  for (const tr of b.tracks) if (!tr.beaten && tr.sure > 0.15) look(tr.at, tr.guess, tr.sure * (0.3 + 0.7 * tr.strength) * (1 - 0.7 * tr.pinned), tr);
  for (const s of b.suspects(14)) look(s.at, 'machineGun', Math.min(1, s.p) * 0.6);
  return out.sort((x, y) => y.weight - x.weight);
}

/**
 * Expected trouble on a stretch: seconds in front of a machine gun. The first moments in view count little,
 * because the gunner must notice, turn and aim. A dash past a gate is not the same as a walk over a field.
 */
export function legRisk(m: Mind, cells: number[], haste = 1): number {
  const { t, beliefs: b } = m;
  let sum = 0;
  let shown = 0;
  for (const c of cells) {
    const time = (CELL * Math.min(t.walk[c]!, 6)) / haste;
    const d = b.walking(c);
    shown = d > 0.07 ? shown + time : Math.max(0, shown - time * 2);
    sum += d * time * Math.min(1, shown / 7) + b.killingAt(c);
  }
  return sum;
}

/** Where smoke hides a stretch best from the threats. Within reach of the thrower if one is given. */
export function smokePoints(m: Mind, leg: number[], threats: Threat[], count: number, thrower?: { at: Vec2; reach: number }): Vec2[] {
  const { t } = m;
  const step = Math.max(1, Math.floor(leg.length / 8));
  const goals = leg.filter((_, k) => k % step === 0).map((c) => t.centre(c));
  const pairs: { a: Vec2; b: Vec2; w: number }[] = [];
  for (const th of threats.slice(0, 5)) {
    const v = t.viewFrom(th.cell);
    for (const g of goals) if (v[t.index(g)]! > 30) pairs.push({ a: th.at, b: g, w: th.weight });
  }
  const out: Vec2[] = [];
  for (let n = 0; n < count && pairs.length > 0; n++) {
    let best: Vec2 | null = null;
    let top = 0;
    for (const p of pairs) {
      for (const f of thrower ? [0.12, 0.25, 0.4, 0.55, 0.7, 0.85] : [0.04, 0.12, 0.2]) {
        const at = { x: p.a.x + (p.b.x - p.a.x) * f, y: p.a.y + (p.b.y - p.a.y) * f };
        if (thrower && dist(at, thrower.at) > thrower.reach) continue;
        let s = 0;
        for (const q of pairs) if (offLine(at, q.a, q.b) < 10) s += q.w;
        if (s > top) {
          top = s;
          best = at;
        }
      }
    }
    if (!best) break;
    out.push(best);
    const at = best;
    for (let k = pairs.length - 1; k >= 0; k--) if (offLine(at, pairs[k]!.a, pairs[k]!.b) < 10) pairs.splice(k, 1);
  }
  return out;
}

/** Distance from a point to a stretch between two points. */
export function offLine(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  const f = len === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len));
  return Math.hypot(p.x - a.x - dx * f, p.y - a.y - dy * f);
}
