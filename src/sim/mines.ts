import type { Side, Vec2 } from '../shared/index.ts';
import { dist } from '../shared/index.ts';
import { burst, wound } from './fire.ts';
import { homeOf, send } from './men.ts';
import { insideZone } from './setup.ts';
import type { Man, State, Team } from './state.ts';
import { able, enemyOf, eyeOf, fit } from './state.ts';
import { begin } from './teams.ts';
import { stopTrack } from './vehicles.ts';

/**
 * Mines. Whoever had time to dig in has also mined the gates in front of his line: the easy ways are not free.
 * Engineers find most of them before anybody is hurt and take them out. Or one blows a new way through the hedge instead.
 */
export interface Minefield {
  side: Side;
  x: number;
  y: number;
  r: number;
  /** Mines that still lie there. */
  left: number;
  /** The other side knows about it. */
  found: boolean;
}

const SAFE = 0.5;

/** Where a defender with prepared positions has laid his mines: gates and lanes on the likely ways in, a little in front of his teams and in their view. */
export function layMines(b: State): void {
  const side = enemyOf(b.setup.attacker);
  const dug = b.setup.forces[side].digIn ?? 0;
  if (dug < SAFE) return;
  const count = Math.round(2 + (dug - SAFE) * 8);
  const foe = b.setup.attacker;
  const teams = b.teams.filter((t) => t.side === side && t.men.length);
  const attackers = b.teams.filter((t) => t.side === foe && t.men.length);
  if (!teams.length || !attackers.length) return;
  const places = [...b.map.places].sort((p, q) => q.value - p.value).slice(0, 2);
  const ways: Vec2[][] = [];
  for (let k = 0; k < 4; k++) {
    const from = attackers[Math.floor(((k + 0.5) / 4) * attackers.length)]!.centre;
    for (const p of places) {
      const way = b.nav.find(from, p.at, { haste: 2 });
      if (way) ways.push(way.points);
    }
  }
  const own = teams.flatMap((t) => t.men);
  type Spot = Vec2 & { v: number };
  const spots: Spot[] = [];
  const add = (p: Vec2, base: number): void => {
    if (insideZone(b, foe, p) || b.world.houseAt(p.x, p.y) >= 0 || b.world.walk[b.world.index(p.x, p.y)]! <= 0) return;
    const home = homeOf(b, foe);
    let v = 0;
    let near = Infinity;
    for (const t of teams) {
      const d = dist(t.centre, p);
      near = Math.min(near, d);
      // Not among their own men, and not behind the front.
      if (d < 90 && dist(t.centre, home) < dist(p, home) - 10) return;
      if (d < 25 || d > 140 || dist(p, home) > dist(t.centre, home) + 5) continue;
      const m = t.men[0]!;
      const seen = b.world.clear(m.x, m.y, m.z + eyeOf(b, m), p.x, p.y, b.world.ground(p.x, p.y) + 1, m.house, -1) > 0.15;
      v = Math.max(v, (seen ? 1.4 : 0.4) - Math.abs(d - 70) / 100);
    }
    if (near < 14 || v <= 0 || own.some((m) => dist(m, p) < 22)) return;
    // Not in the middle of the village they live in either.
    if (b.map.places.some((q) => dist(q.at, p) < q.radius && teams.some((t) => dist(t.centre, q.at) < q.radius + 15))) return;
    if (attackers.some((t) => dist(t.centre, p) < 45)) return;
    for (const w of ways) if (nearWay(w, p) < 4) v += 0.8;
    spots.push({ x: p.x, y: p.y, v: v + base + b.rngMen.range(0, 0.35) });
  };
  for (const l of b.map.lines) {
    if (l.kind !== 'bocage' && l.kind !== 'hedge') continue;
    for (const g of l.gaps) if (g.kind === 'gate') add(pointAt(l.points, (g.from + g.to) / 2), 0.4);
  }
  for (const w of ways) for (let s = 40; ; s += 24) {
    const p = pointAt(w, s);
    if (p === w[w.length - 1]) break;
    if (/Road|track/.test(b.world.surfaceAt(p.x, p.y))) add(p, 0);
  }
  spots.sort((p, q) => q.v - p.v);
  for (const s of spots) {
    if (b.mines.length >= count) break;
    if (b.mines.some((m) => dist(m, s) < 32)) continue;
    b.mines.push({ side, x: s.x, y: s.y, r: 2.7, left: 6, found: false });
  }
  if (!b.mines.length) return;
  // The night patrol crawled around out there.
  const scouted = b.setup.forces[foe].scouted ?? 0;
  for (const f of b.mines) if (b.rngMen.chance(scouted * 0.7)) reveal(b, f);
}

function pointAt(points: Vec2[], along: number): Vec2 {
  let left = along;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i]!;
    const c = points[i + 1]!;
    const len = dist(a, c);
    if (left <= len) return { x: a.x + ((c.x - a.x) * left) / (len || 1), y: a.y + ((c.y - a.y) * left) / (len || 1) };
    left -= len;
  }
  return points[points.length - 1]!;
}

function nearWay(points: Vec2[], p: Vec2): number {
  let best = Infinity;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i]!;
    const c = points[i + 1]!;
    const dx = c.x - a.x;
    const dy = c.y - a.y;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t));
  }
  return best;
}

/** Every tick, but only for men and tanks that move close to one. */
export function runMines(b: State): void {
  if (!b.mines.length) return;
  if (b.tick === 40) {
    const t = b.teams.find((x) => x.side === b.setup.attacker && !x.gone && x.tpl.kind === 'platoonHq') ?? b.teams.find((x) => x.side === b.setup.attacker);
    const hedges = b.map.lines.some((l) => l.kind === 'bocage');
    if (t) b.shout(t, `They have had time to dig in. ${hedges ? 'The gates' : 'The ways in'} may be mined. Send engineers first${hedges ? ', or make your own gap' : ''}`, 2, 60);
  }
  for (const f of [...b.mines]) {
    for (const m of b.men) {
      if (m.side === f.side || m.gone || m.inside || m.rides || m.floor > 0 || m.health === 'dead' || b.tick - m.lastMoved > 1) continue;
      if (Math.abs(m.x - f.x) > f.r || Math.abs(m.y - f.y) > f.r || Math.hypot(m.x - f.x, m.y - f.y) > f.r) continue;
      // Metres in this tick. Whoever knows where they lie puts his feet down with care.
      const step = m.gait === 'run' ? 0.33 : m.gait === 'walk' ? 0.12 : 0.06;
      if (b.rngFire.chance(step * (f.found ? 0.03 : m.gait === 'crawl' ? 0.08 : 0.17) * (f.left / 6))) {
        explode(b, f, m);
        break;
      }
    }
    for (const v of b.vehicles) {
      if (v.team.side === f.side || v.state !== 'ok' || Math.abs(v.speed) < 0.2 || Math.hypot(v.x - f.x, v.y - f.y) > f.r + v.def.size.width / 2) continue;
      if (!b.rngFire.chance(Math.abs(v.speed) * 0.1 * 0.3 * (f.left / 6))) continue;
      f.left--;
      b.tell({ type: 'explosion', at: { x: v.x, y: v.y }, size: 'mortar' });
      stopTrack(b, v);
      reveal(b, f, v.team);
      break;
    }
  }
  if (b.tick % 10 !== 3) return;
  for (const f of [...b.mines]) {
    if (!f.found) search(b, f);
    else clear(b, f);
    if (f.left <= 0) remove(b, f);
  }
}

function explode(b: State, f: Minefield, m: Man): void {
  f.left--;
  const { x, y } = m;
  burst(b, { tick: b.tick, x, y, up: 0.1, radius: 6, fragments: 45, size: 'grenade', smoke: 0, by: null, side: f.side, weapon: 'mine', pen: 0 });
  if (m.health !== 'down') wound(b, m, null, x + 0.1, y, false, 'mine');
  b.highlight(3, { x, y }, 'Mines', `${m.rec.name} stepped on a mine`);
  if (!f.found) reveal(b, f, m.team);
}

/** Now they know, and nobody walks there any more if there is another way. Without a finder nobody shouts. */
export function reveal(b: State, f: Minefield, finder?: Team): void {
  f.found = true;
  b.world.mined.push({ x: f.x, y: f.y, r: f.r });
  measureAgain(b, f);
  if (finder) b.shout(finder, finder.men.some((m) => able(m) && m.trade === 'engineer') ? 'Mines here! We can take them out when it is quiet' : 'Mines! Nobody moves. Engineers can clear them', 3, 10);
  // Everybody on his way through here looks for another one.
  for (const t of b.teams) {
    if (t.side === f.side || t.gone || t.vehicle || !t.order || (t.phase !== 'moving' && t.phase !== 'rush') || !t.track.some((p) => Math.hypot(p.x - f.x, p.y - f.y) < f.r + 3)) continue;
    const o = t.order;
    for (const m of t.men) if (!m.dash) m.way = [];
    delete o.way;
    delete o.wayAt;
    begin(b, t, o);
  }
}

function measureAgain(b: State, f: Minefield): void {
  b.world.rebuild({ x0: Math.floor(f.x - f.r - 3), y0: Math.floor(f.y - f.r - 3), x1: Math.ceil(f.x + f.r + 3), y1: Math.ceil(f.y + f.r + 3) });
  b.groundChanged();
}

function remove(b: State, f: Minefield): void {
  b.mines.splice(b.mines.indexOf(f), 1);
  if (!f.found) return;
  b.world.mined.splice(b.world.mined.findIndex((m) => m.x === f.x && m.y === f.y), 1);
  measureAgain(b, f);
}

/** Disturbed earth, a wire, a tin lid. Engineers know what to look for. */
function search(b: State, f: Minefield): void {
  for (const m of b.men) {
    if (m.side === f.side || !able(m) || m.inside || m.pinned > 0.4) continue;
    const d = Math.hypot(m.x - f.x, m.y - f.y);
    if (d > 11) continue;
    const eye = m.trade === 'engineer' ? 0.24 : m.trade === 'scout' ? 0.07 : d < 5 ? 0.015 : 0;
    if (!eye || !b.rngSee.chance(eye * (m.gait === 'run' && b.tick - m.lastMoved < 5 ? 0.25 : 1) * (b.lightAt(m.x, m.y) < 0.4 ? 0.5 : 1))) continue;
    reveal(b, f, m.team);
    return;
  }
}

/** Engineers who rest close by lift them, one after the other, as long as nobody shoots. */
function clear(b: State, f: Minefield): void {
  for (const t of b.teams) {
    if (t.side === f.side || t.gone || !t.men.some((m) => able(m) && m.trade === 'engineer') || t.phase !== 'rest' || (t.order && t.order.kind !== 'hold') || b.tick - t.lastFire < 150 || dist(t.centre, f) > 24) continue;
    t.told['mines'] = b.tick;
    for (const m of t.men) {
      if (!able(m) || m.trade !== 'engineer' || m.way.length || m.busy > 0 || m.helps || m.guards) continue;
      const d = Math.hypot(m.x - f.x, m.y - f.y);
      if (d > f.r + 1.2) {
        if (t.men.filter((x) => fit(x) && Math.hypot(x.x - f.x, x.y - f.y) < f.r + 1.3).length >= 2) return;
        send(b, m, f.x + ((m.x - f.x) / d) * (f.r + 0.6), f.y + ((m.y - f.y) / d) * (f.r + 0.6), 0, 'sneak', 8000);
        return;
      }
      m.pose = 'prone';
      m.act = 'help';
      m.busy = 90;
      m.heading = Math.atan2(f.x - m.x, f.y - m.y);
      m.then = () => {
        f.left--;
        if (f.left === 0) b.shout(t, 'The mines are out. The way is open', 2, 5);
      };
    }
    return;
  }
}

/** What a side knows: its own mines, and those of the enemy that were found. */
export function minesOf(b: State, side: Side): { at: Vec2; radius: number; own: boolean }[] {
  return b.mines.filter((f) => f.side === side || f.found).map((f) => ({ at: { x: f.x, y: f.y }, radius: f.r, own: f.side === side }));
}
