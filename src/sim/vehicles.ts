import type { OrderReply, Vec2, WeaponDef } from '../shared/index.ts';
import { clamp, dist, headingTo } from '../shared/index.ts';
import { sparks } from './burning.ts';
import { deed, whereabouts } from './deeds.ts';
import { kits } from './data/kit.ts';
import { weapons } from './data/weapons.ts';
import { bullet, burst, friendOnLine, frighten, gauss, openWall, wound } from './fire.ts';
import { homeOf, nearestSafe } from './men.ts';
import { shake } from './nerve.ts';
import { hearShot, likelySpot, turnBetween, visibleNow } from './see.ts';
import type { ActiveOrder, Known, Man, Shell, State, Team, Vehicle } from './state.ts';
import { enemyOf, fit, manned, topOf } from './state.ts';
import { lower } from './words.ts';
import { segDistance } from './world.ts';

/**
 * Vehicles. They follow ways that were measured for their real width, wait for each other, turn their front to the danger and back away
 * from what can kill them. Armour counts by angle. Inside sit men who can be hurt, frightened and forced to bail out.
 */

const RAD = Math.PI / 180;
const alive = (v: Vehicle): boolean => v.state === 'ok' || v.state === 'immobilised' || v.state === 'gunDisabled';
const crew = (v: Vehicle): Man[] => v.team.men.filter((m) => m.inside && fit(m));
const mainGun = (v: Vehicle): WeaponDef | null => {
  const w = weapons[v.def.guns[0]!]!;
  return w.kind === 'tankGun' ? w : null;
};
const muzzle = (v: Vehicle): number => v.z + v.def.size.height * (v.def.turret ? 0.74 : 0.62);

// ---------------------------------------------------------------- orders

const no = (reason: string): OrderReply => ({ ok: false, reason });

export function vehicleOrder(b: State, t: Team, o: ActiveOrder, queue: boolean): OrderReply {
  const v = t.vehicle!;
  const warnings: string[] = [];
  const goes = o.path.length > 0 && o.kind !== 'fire' && o.kind !== 'smoke';
  if (o.kind === 'fallBack' && !o.path.length) o.path = [homeOf(b, t.side)];
  if (goes || o.kind === 'fallBack') {
    if (v.state === 'immobilised') return no('The track is broken. It cannot move');
    if (o.kind === 'assault' && o.target) o.path = [closeTo(b, v, o.target, 28)];
    const way = plan(b, v, o.path);
    if (!way) return no(`There is no way through for ${v.def.name}. It needs a wider gap`);
    const end = way[way.length - 1]!;
    if (dist(end, o.path[o.path.length - 1]!) > 9 && o.kind !== 'assault') warnings.push('It cannot get all the way there. It stops as close as it can');
    let length = 0;
    for (let i = 0; i + 1 < way.length; i++) length += dist(way[i]!, way[i + 1]!);
    if (o.kind !== 'fallBack' && length > dist(v, end) * 2.5 + 60) warnings.push(`It has to go a long way round, about ${Math.round(length / 50) * 50} metres. Engineers or a dozer could open a shorter one`);
    const danger = inSights(b, t, way);
    if (danger) warnings.push(danger);
    if (o.kind !== 'fallBack' && t.vehicle!.def.kind !== 'halftrack' && !b.teams.some((x) => x.side === t.side && !x.vehicle && !x.gone && dist(x.centre, end) < 70)) warnings.push('No infantry near there to protect it');
  }
  if (o.kind === 'fire' && !mainGun(v) && v.def.guns.length === 0) return no('It has no gun');
  if (o.kind === 'fire' && v.state === 'gunDisabled') return no('The gun is out of action');
  if (o.kind === 'smoke') return no('It carries no smoke');
  if (o.kind === 'fire' && o.target) {
    const g = b.world.ground(o.target.x, o.target.y) + 0.8;
    if (friendOnLine(b, t.side, v.x, v.y, muzzle(v), o.target.x, o.target.y, g, 0.02, null, v, 5)) warnings.push('Our own men are in front of its guns. It fires past them, or waits until they are out of the way');
    const at = { x: o.target.x, y: o.target.y, z: g + 0.3 };
    if (!hasShot(b, v, v, at)) warnings.push(v.state !== 'immobilised' && firingSpot(b, v, at) ? 'It has no clear shot from here. It drives to a better spot close by' : 'It has no clear shot from here, nor from anywhere close by');
  }
  if (queue && (t.order || t.queue.length)) {
    t.queue.push(o);
    return { ok: true, warnings };
  }
  t.queue = [];
  if (o.signal) {
    t.queue = [o];
    return { ok: true, warnings };
  }
  startOrder(b, t, o);
  return { ok: true, warnings };
}

/** Would a shell get there from this place, or close enough to it? */
function hasShot(b: State, v: Vehicle, from: Vec2, at: { x: number; y: number; z: number }): boolean {
  const d = Math.max(1, dist(from, at));
  const z = b.world.ground(from.x, from.y) + v.def.size.height * (v.def.turret ? 0.74 : 0.62);
  return b.world.fly(from.x, from.y, z, (at.x - from.x) / d, (at.y - from.y) / d, (at.z - z) / d, d, -1, 1) > d - 7;
}

/** The nearest place from which it can shoot at that, out of the sight of tanks and guns we know of if there is a choice. */
function firingSpot(b: State, v: Vehicle, at: { x: number; y: number; z: number }): Vec2[] | null {
  const spots: { p: Vec2; s: number }[] = [];
  const foes = b.known[v.team.side].filter((k) => (k.guess === 'tank' || k.guess === 'gun') && k.lastSign >= 0 && k.unc < 35 && dist(k, at) > 12);
  for (const r of [6, 11, 17, 24, 32]) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + r;
      const p = { x: v.x + Math.sin(a) * r, y: v.y + Math.cos(a) * r };
      if (dist(p, at) < Math.min(45, dist(v, at)) || !b.world.inside(p.x, p.y) || !b.roads.fits(v.def, p.x, p.y) || !hasShot(b, v, p, at)) continue;
      const eyes = foes.filter((k) => b.world.clear(k.x, k.y, b.world.ground(k.x, k.y) + 2, p.x, p.y, b.world.ground(p.x, p.y) + 1.6, b.world.houseAt(k.x, k.y), -1) > 0.1).length;
      spots.push({ p, s: r + eyes * 25 });
    }
  }
  spots.sort((p, q) => p.s - q.s);
  for (const { p } of spots.slice(0, 4)) {
    const way = b.roads.find(v.def, v, p, others(b, v, true), undefined, 160);
    if (!way || way.length < 2 || dist(way[way.length - 1]!, p) > 3) continue;
    let length = 0;
    for (let i = 0; i + 1 < way.length; i++) length += dist(way[i]!, way[i + 1]!);
    if (length < 60) return way.slice(1);
  }
  return null;
}

/** A gun or a tank they know of, and a piece of the way it looks at. Nobody drives past that without having been told. */
function inSights(b: State, t: Team, way: Vec2[]): string | null {
  let worst = 0;
  let what = '';
  for (const k of b.known[t.side]) {
    if ((k.guess !== 'gun' && k.guess !== 'tank') || k.lastSign < 0 || k.unc > 35) continue;
    const eye = b.world.ground(k.x, k.y) + (k.guess === 'tank' ? 2.1 : 1);
    const house = b.world.houseAt(k.x, k.y);
    let seen = 0;
    for (let i = 0; i + 1 < way.length; i++) {
      const p = way[i]!;
      const q = way[i + 1]!;
      const n = Math.max(1, Math.round(dist(p, q) / 8));
      for (let j = 1; j <= n; j++) {
        const x = p.x + ((q.x - p.x) * j) / n;
        const y = p.y + ((q.y - p.y) * j) / n;
        if (Math.hypot(x - k.x, y - k.y) < b.sightRange && b.world.clear(k.x, k.y, eye, x, y, b.world.ground(x, y) + 1.6, house, -1) > 0.1) seen += dist(p, q) / n;
      }
    }
    if (seen > worst) {
      worst = seen;
      what = k.guess;
    }
  }
  return worst > 12 ? `About ${Math.round(worst / 10) * 10} metres of that way lie in the sights of a ${what} we know of` : null;
}

export function vehicleWay(b: State, t: Team, kind: string, path: Vec2[]): { points: Vec2[]; seconds: number } | null {
  const v = t.vehicle!;
  if (v.state === 'immobilised') return null;
  const points = plan(b, v, path);
  if (!points) return null;
  let length = 0;
  for (let i = 0; i + 1 < points.length; i++) length += dist(points[i]!, points[i + 1]!);
  return { points, seconds: length / (kind === 'fast' ? v.def.speed.field / 3.6 : kind === 'sneak' ? 1.2 : kind === 'advance' ? 1.2 : 2.6) + points.length * 2 };
}

function startOrder(b: State, t: Team, o: ActiveOrder): void {
  const v = t.vehicle!;
  t.order = o;
  t.phaseSince = b.tick;
  t.fireAt = null;
  t.holdFire = o.kind === 'ambush';
  t.openFireAt = o.openFireAt ?? (o.kind === 'ambush' ? 120 : 400);
  v.halt = b.tick + (b.tick === 0 ? 0 : b.rngMen.int(8, t.inCommand ? 22 : 45));
  v.face = o.facing ?? null;
  v.retreat = 0;
  v.yields = null;
  v.blocked = 0;
  if (o.target && (o.kind === 'fire' || o.kind === 'assault')) {
    const k = o.contact ? b.known[t.side].find((x) => x.id === o.contact) : undefined;
    const s = k ? likelySpot(b, k, v) : { x: o.target.x, y: o.target.y, z: b.world.ground(o.target.x, o.target.y) + 1.1 };
    t.fireAt = { x: s.x, y: s.y, z: s.z, spread: 4, until: b.tick + 1200, ...(o.contact ? { contact: o.contact } : {}) };
  }
  if (o.path.length && o.kind !== 'fire') {
    const way = plan(b, v, o.path);
    if (way) {
      v.way = way.slice(1);
      const first = v.way[0];
      // Backing out with the front towards the enemy, if it is not far.
      v.back = o.kind === 'fallBack' && !!first && Math.abs(turnBetween(v.heading, headingTo(v, first))) > 1.6 && wayLength(v) < 90;
    }
  } else if (o.kind !== 'fire') v.way = [];
}

export function stopVehicle(b: State, t: Team): void {
  t.order = null;
  t.fireAt = null;
  t.holdFire = false;
  t.phaseSince = b.tick;
  if (t.vehicle) {
    t.vehicle.way = [];
    t.vehicle.back = false;
  }
}

const wayLength = (v: Vehicle): number => {
  let sum = 0;
  let at: Vec2 = v;
  for (const p of v.way) {
    sum += dist(at, p);
    at = p;
  }
  return sum;
};

const others = (b: State, v: Vehicle, all = false) => b.vehicles.filter((o) => o !== v && !o.team.men.every((m) => m.gone && o.state === 'ok') && (all || !o.way.length))
  .map((o) => ({ x: o.x, y: o.y, r: o.def.size.length * 0.42 + v.def.size.width * 0.5 + 0.5 }));

const movable = (b: State, v: Vehicle, at: Vec2): boolean => b.vehicles.some((o) => o.x === at.x && o.y === at.y && o.team.side === v.team.side && (o.state === 'ok' || o.state === 'gunDisabled') && manned(o.team));

function plan(b: State, v: Vehicle, path: Vec2[], all = false): Vec2[] | null {
  const out: Vec2[] = [];
  let at: Vec2 = { x: v.x, y: v.y };
  for (const p of path) {
    const fear = { grid: b.danger[v.team.side], cols: b.dangerCols, weight: 0.5 };
    // A friend who stands in the only lane can be asked to make room. A wreck cannot.
    const w = b.roads.find(v.def, at, p, others(b, v, all), fear) ?? b.roads.find(v.def, at, p, others(b, v, all).filter((x) => !movable(b, v, x)), fear);
    if (!w) return null;
    out.push(...(out.length ? w.slice(1) : w));
    at = w[w.length - 1]!;
  }
  return out;
}

/** A place this far from the target, with a view of it. */
function closeTo(b: State, v: Vehicle, target: Vec2, d: number): Vec2 {
  let best: Vec2 = target;
  let top = -Infinity;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    const p = { x: target.x + Math.sin(a) * d, y: target.y + Math.cos(a) * d };
    if (!b.roads.fits(v.def, p.x, p.y)) continue;
    const see = b.world.clear(p.x, p.y, b.world.ground(p.x, p.y) + 2.2, target.x, target.y, b.world.ground(target.x, target.y) + 1.5, -1, b.world.houseAt(target.x, target.y));
    const s = (see > 0.1 ? 2 : 0) - dist(p, v) / 60;
    if (s > top) {
      top = s;
      best = p;
    }
  }
  return best;
}

// ---------------------------------------------------------------- every tick

export function runVehicles(b: State): void {
  for (const v of b.vehicles) {
    if (v.team.gone || !alive(v) || !manned(v.team)) continue;
    drive(b, v);
    turn(b, v);
    if ((b.tick + v.team.men[0]!.id) % 5 === 0) shootAll(b, v);
    if ((b.tick + v.team.men[0]!.id) % 10 === 0) command(b, v);
  }
}

function topSpeed(b: State, v: Vehicle): number {
  const o = v.team.order?.kind;
  const m = b.roads.measure(v.def);
  const cost = m.cost[b.world.index(v.x, v.y)]! || 3;
  const s = b.world.surfaceAt(v.x, v.y);
  const road = s === 'dirtRoad' || s === 'pavedRoad' || s === 'track' || s === 'courtyard';
  const book = (road ? v.def.speed.road : v.def.speed.field) / 3.6;
  let want = v.back ? v.def.speed.reverse / 3.6 : o === 'fast' ? book : o === 'sneak' ? 1.2 : o === 'advance' || o === 'assault' ? 1.7 : o === 'fallBack' ? book * 0.8 : Math.min(book * 0.6, road ? 5 : 2.6);
  const shot = b.tick - v.team.lastFire < 100;
  if (shot && o === 'move') want *= 1.2;
  if (cost > 1.6) want = Math.min(want, (book * 0.8) / cost);
  return Math.max(0.12, want);
}

function drive(b: State, v: Vehicle): void {
  const p = v.way[0];
  const dt = 0.1;
  const driver = v.team.men.find((m) => m.inside && fit(m) && m.rec.role === 'driver');
  if (!driver && v.driverGone === 0) v.driverGone = b.tick;
  const canDrive = v.state !== 'immobilised' && (driver !== undefined || (b.tick - v.driverGone > 80 && crew(v).length >= 2));
  if (!p || !canDrive || b.tick < v.halt) {
    v.speed = Math.max(0, Math.abs(v.speed) - 2.2 * dt) * (v.back ? -1 : 1);
    if (Math.abs(v.speed) < 0.05) v.speed = 0;
    if (!p && canDrive && v.face !== null && !hullFollows(v)) spin(v, v.face, dt);
    return;
  }
  const d = dist(v, p);
  const want = headingTo(v, p) + (v.back ? Math.PI : 0);
  const err = turnBetween(v.heading, want);
  if (d > 0.4 && Math.abs(err) > 0.28) {
    // Stops, turns on the spot or jockeys around, and only then goes on. So it always stays on ground where it fits.
    v.speed *= 0.7;
    spin(v, want, dt);
    return;
  }
  v.heading += clamp(err, -0.5 * dt, 0.5 * dt);
  const other = somebodyAhead(b, v, want + (v.back ? Math.PI : 0));
  if (other) {
    v.speed *= 0.6;
    v.blocked++;
    settleRight(b, v, other);
    return;
  }
  v.blocked = Math.max(0, v.blocked - 1);
  const rest = v.way.length === 1 ? d : 99;
  const limit = Math.min(topSpeed(b, v), 0.5 + rest * 0.5);
  const now = Math.abs(v.speed);
  const speed = now < limit ? Math.min(limit, now + 0.9 * dt) : Math.max(limit, now - 2.5 * dt);
  v.speed = v.back ? -speed : speed;
  const step = speed * dt;
  if (step >= d) {
    v.x = p.x;
    v.y = p.y;
    v.way.shift();
    if (!v.way.length) {
      v.back = false;
      v.speed = 0;
    }
  } else {
    v.x += ((p.x - v.x) / d) * step;
    v.y += ((p.y - v.y) / d) * step;
  }
  v.z = b.world.ground(v.x, v.y);
  v.team.centre = { x: v.x, y: v.y };
  for (const m of v.team.men) if (m.inside) {
    m.x = v.x;
    m.y = v.y;
    m.z = v.z;
    m.heading = v.heading;
  }
  if (b.tick % 4 === 0) crush(b, v);
  leaveTrack(b, v);
  makeRoom(b, v);
}

function spin(v: Vehicle, to: number, dt: number): void {
  const rate = (v.def.canPivot ? 13 : v.def.kind === 'halftrack' ? 7 : 9) * RAD;
  const by = clamp(turnBetween(v.heading, to), -rate * dt, rate * dt);
  v.heading += by;
  if (v.def.turret) v.turret += by;
}

/** Another vehicle on the next few metres of the way? */
function somebodyAhead(b: State, v: Vehicle, dir: number): Vehicle | null {
  const ux = Math.sin(dir);
  const uy = Math.cos(dir);
  for (const o of b.vehicles) {
    if (o === v || (o.team.gone && o.state === 'ok')) continue;
    const px = o.x - v.x;
    const py = o.y - v.y;
    const along = px * ux + py * uy;
    const side = Math.abs(px * uy - py * ux);
    const gap = (v.def.size.length + o.def.size.length) / 2 + 2 + Math.abs(v.speed) * 1.2;
    if (along > 0.5 && along < gap && side < (v.def.size.width + o.def.size.width) / 2 + 0.7) return o;
  }
  return null;
}

/** The one that was there first in the list has right of way, always, so that two drivers never both give way or both insist. */
const goesFirst = (v: Vehicle, o: Vehicle): boolean => v.team.men[0]!.id < o.team.men[0]!.id;

/** Somebody is in the way. Who waits, who pulls aside, who drives around? */
function settleRight(b: State, v: Vehicle, o: Vehicle): void {
  const t = v.team;
  const friend = o.team.side === t.side && alive(o) && manned(o.team);
  if (friend && o.way.length) {
    const facing = Math.abs(turnBetween(v.heading + (v.back ? Math.PI : 0), o.heading + (o.back ? Math.PI : 0))) > 1.2;
    // Behind each other: simply keep the distance.
    if (!facing && v.blocked < 250) return;
    if (goesFirst(v, o)) {
      if (v.blocked === 15 && !o.yields) pullAside(b, o, v);
      if (v.blocked === 260) replan(b, v);
    } else if (v.blocked === 25 && !v.yields) pullAside(b, v, o);
    return;
  }
  if (v.blocked === 12) {
    // It stands there. Drive around, or ask a friend to make room.
    if (!replan(b, v) && friend && o.state !== 'immobilised' && !o.yields) pullAside(b, o, v);
  } else if (v.blocked === 160 && !replan(b, v)) {
    b.shout(t, `${v.def.name}: the way is blocked`, 2, 20);
    v.way = [];
    v.blocked = 0;
  }
}

function replan(b: State, v: Vehicle): boolean {
  const goal = v.way[v.way.length - 1];
  if (!goal) return false;
  const way = b.roads.find(v.def, v, goal, others(b, v, true));
  if (!way) return false;
  v.way = way.slice(1);
  v.back = false;
  return true;
}

/** Off the way of the other one, into the nearest gate, field or verge that is wide enough. */
function pullAside(b: State, v: Vehicle, first: Vehicle): void {
  const goal = v.way[v.way.length - 1] ?? { x: v.x, y: v.y };
  const need = (v.def.size.width + first.def.size.width) / 2 + 0.8;
  const course = [{ x: first.x, y: first.y }, ...first.way];
  const clear = (p: Vec2): boolean => {
    let left = 90;
    for (let i = 0; i + 1 < course.length && left > 0; i++) {
      if (segDistance(p.x, p.y, course[i]!.x, course[i]!.y, course[i + 1]!.x, course[i + 1]!.y) < need) return false;
      left -= dist(course[i]!, course[i + 1]!);
    }
    return true;
  };
  const block = [{ x: first.x, y: first.y, r: need + 1 }];
  const spots: { p: Vec2; d: number }[] = [];
  for (let r = 5; r <= 75; r += 5) {
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2 + r;
      const p = { x: v.x + Math.sin(a) * r, y: v.y + Math.cos(a) * r };
      if (b.roads.fits(v.def, p.x, p.y) && clear(p) && !b.vehicles.some((o) => o !== v && o !== first && dist(o, p) < 7)) spots.push({ p, d: r });
    }
  }
  let best: Vec2[] | null = null;
  let top = Infinity;
  for (const { p, d } of spots.slice(0, 14)) {
    if (d > top) break;
    const way = b.roads.find(v.def, v, p, block, undefined, 30 + d * 4);
    if (!way || way.length < 2 || dist(way[way.length - 1]!, p) > 3) continue;
    let length = 0;
    for (let i = 0; i + 1 < way.length; i++) length += dist(way[i]!, way[i + 1]!);
    if (length < top) {
      top = length;
      best = way.slice(1);
    }
  }
  if (!best) return;
  v.yields = { to: first, goal, since: b.tick };
  v.back = Math.abs(turnBetween(v.heading, headingTo(v, best[0]!))) > 1.8;
  v.way = best;
  v.blocked = 0;
}

/** The other one is through: go on. */
function goOn(b: State, v: Vehicle): void {
  const y = v.yields!;
  const o = y.to;
  if (b.tick - y.since > 900) {
    v.yields = null;
  } else {
    if (v.way.length) return;
    const near = o.way.length > 0 && alive(o) && dist(o, v) < 45 && [{ x: o.x, y: o.y }, ...o.way.slice(0, 6)].some((p) => dist(p, v) < 16);
    if (near) return;
    v.yields = null;
  }
  if (dist(y.goal, v) < 3) return;
  const way = b.roads.find(v.def, v, y.goal, others(b, v));
  if (way) v.way = way.slice(1);
}

/** Fences, hedges and walls give way to a tank. The dozer opens the bank. */
function crush(b: State, v: Vehicle): void {
  // Fences and hedges are marked as slow ground. Everywhere else there is nothing to look for.
  if (b.roads.measure(v.def).cost[b.world.index(v.x, v.y)]! < 2) return;
  const line = b.world.lineNear(v, 1.1);
  if (!line) return;
  const gap = b.world.breach(v, 1.1, v.def.size.width + 1.2);
  if (!gap) return;
  b.tell({ type: 'lineBroken', at: { x: v.x, y: v.y }, line: gap.line.id, from: gap.from, to: gap.to });
  b.groundChanged();
}

function leaveTrack(b: State, v: Vehicle): void {
  const last = v.trail[v.trail.length - 1];
  if (last && dist(last, v) < 5) return;
  if (!last || v.trail.length > 60) {
    v.trail = last ? [last] : [];
    b.scars.tracks.push(v.trail);
  }
  v.trail.push({ x: v.x, y: v.y });
}

/** Men step out of the way. */
function makeRoom(b: State, v: Vehicle): void {
  const ux = Math.sin(v.heading);
  const uy = Math.cos(v.heading);
  const half = v.def.size.width / 2 + 0.7;
  const long = v.def.size.length / 2 + 1.2;
  for (const m of b.men) {
    if (m.inside || m.gone || m.rides || Math.abs(m.x - v.x) > 6 || Math.abs(m.y - v.y) > 6) continue;
    const px = m.x - v.x;
    const py = m.y - v.y;
    const along = px * ux + py * uy;
    const side = px * uy - py * ux;
    if (Math.abs(along) > long || Math.abs(side) > half) continue;
    const push = (side >= 0 ? 1 : -1) * 0.25;
    const x = m.x + uy * push;
    const y = m.y - ux * push;
    if (m.house >= 0 || b.nav.straight(m.x, m.y, x, y) === Infinity) continue;
    m.x = x;
    m.y = y;
    m.z = b.world.ground(x, y);
    if (m.inSlot && m.slot) {
      if (m.slot.owner === m.rec.id) m.slot.owner = '';
      m.slot = null;
      m.inSlot = false;
    }
  }
}

/** An assault gun turns to what it shoots at, and back again afterwards. A tank shows its front to another tank, and the driver helps when the turret is turned by hand. */
const hullFollows = (v: Vehicle): boolean => v.aim !== null && (!v.def.turret || v.aim.vehicle !== null || v.def.turret.degreesPerSecond < 8);

/** The turret follows the target, or the hull does when there is no turret. */
function turn(b: State, v: Vehicle): void {
  const a = v.aim;
  const want = a ? headingTo(v, a) : v.heading;
  if (a && hullFollows(v) && Math.abs(turnBetween(v.heading, want)) > (v.def.turret ? 0.5 : 0.15) && v.state !== 'immobilised' && (!v.way.length || (b.tick < v.halt && !v.def.turret))) spin(v, want, 0.1);
  if (v.def.turret) {
    const rate = v.def.turret.degreesPerSecond * RAD * 0.1;
    if (a || b.tick - v.team.lastFired > 80) v.turret += clamp(turnBetween(v.turret, want), -rate, rate);
    return;
  }
  v.turret = v.heading + (a ? clamp(turnBetween(v.heading, want), -0.17, 0.17) : 0);
}

// ---------------------------------------------------------------- once a second: what the commander decides

function command(b: State, v: Vehicle): void {
  const t = v.team;
  const o = t.order;
  t.centre = { x: v.x, y: v.y };
  const men = crew(v);
  const nerve = men.reduce((a, m) => a + m.nerve, 0) / Math.max(1, men.length);
  if (b.tick - t.lastFire < 40) t.inFight = true;
  for (const m of men) if (b.tick - v.lastHit > 300 && m.nerve < m.base) m.nerve += 0.003;
  if (v.state === 'immobilised' && b.tick - v.lastHit < 100 && nerve < 0.35) {
    bail(b, v, 'abandoned');
    return;
  }
  // Something out there can kill us and has found the range: back into cover, front towards it.
  if (v.yields) goOn(b, v);
  const threat = worstThreat(b, v);
  if (b.tick - v.lastHit < 25 && v.hitFrom && v.state !== 'immobilised' && !v.retreat && o?.kind !== 'assault') {
    v.retreat = b.tick;
    const p = hideFrom(b, v, v.hitFrom);
    if (p) {
      v.way = p;
      v.back = true;
      t.order = { kind: 'fallBack', path: [p[p.length - 1]!], own: true };
      v.face = headingTo(v, v.hitFrom);
      b.shout(t, `${v.def.name} is hit and backs away`, 3, 20);
    }
  }
  if (!v.way.length && !v.yields) {
    if (threat && v.face === null) {
      const dir = headingTo(v, threat);
      if (Math.abs(turnBetween(v.heading, dir)) > 0.35) v.face = dir;
    }
    if (o && o.kind !== 'hold' && o.kind !== 'ambush' && o.kind !== 'fire' && b.tick > v.halt + 5 && !(o.kind === 'assault' && t.fireAt && b.tick - t.phaseSince < 600)) {
      if (o.facing === undefined && threat) v.face = headingTo(v, threat);
      t.order = null;
    }
    if (!t.order && t.queue[0] && !t.queue[0].signal) startOrder(b, t, t.queue.shift()!);
  } else if (o?.kind === 'advance' || o?.kind === 'move') {
    // Stay with the infantry. Stop, two or three shells, and on again: a tank that stands shooting until nothing moves any more never gets anywhere.
    if (v.aim && !v.back && (o.kind === 'advance' || v.aim.vehicle)) {
      if (b.tick >= v.roll) {
        if (v.stood < 0) v.stood = b.tick;
        const deadly = v.aim.man && (v.aim.man.weapon.kind === 'atGun' || v.aim.man.weapon.kind === 'rocket');
        // It aims at a tank, and no shell leaves the barrel: a bank or the corner of a house is in the way. Waiting does not help, driving on does.
        if (v.aim.vehicle ? b.tick - Math.max(v.stood, v.loaded) < 120 : b.tick - v.stood < (deadly ? 600 : 160)) v.halt = Math.max(v.halt, b.tick + 15);
        else {
          v.stood = -1;
          v.roll = b.tick + 140;
        }
      }
    } else v.stood = -1;
    // It may just have pulled aside for another one and stand there without a way.
    const next = v.way[0];
    if (o.kind === 'advance' && next) {
      const ux = Math.sin(headingTo(v, next));
      const uy = Math.cos(headingTo(v, next));
      let behind = 0;
      let near = 0;
      for (const x of b.teams) {
        if (x.side !== t.side || x.vehicle || x.gone || x.tpl.kind === 'mortar' || !x.order || dist(x.centre, v) > 65) continue;
        near++;
        if ((x.centre.x - v.x) * ux + (x.centre.y - v.y) * uy < -16) behind++;
      }
      if (near && behind === near) v.halt = Math.max(v.halt, b.tick + 12);
    }
  }
  if (o?.kind === 'fire' && t.fireAt && t.fireAt.until < b.tick) stopVehicle(b, t);
  if (o?.contact && t.fireAt) {
    const k = b.known[t.side].find((x) => x.id === o.contact);
    if (k) Object.assign(t.fireAt, likelySpot(b, k, v));
  }
  // Told to fire, and something stands in between: it drives a few metres until it can.
  if (o?.kind === 'fire' && t.fireAt && !v.way.length && !v.yields && !v.retreat && v.state !== 'immobilised' && b.tick - v.sought > 150 && !hasShot(b, v, v, t.fireAt)) {
    v.sought = b.tick;
    const way = firingSpot(b, v, t.fireAt);
    if (way) {
      v.way = way;
      v.back = Math.abs(turnBetween(v.heading, headingTo(v, way[0]!))) > 1.6;
      if (t.fireAt.until !== null) t.fireAt.until += 200;
    }
  }
  chooseAim(b, v);
  const left = share(v);
  const text = v.state === 'immobilised' ? 'Track broken. Cannot move, still fighting' : v.state === 'gunDisabled' ? 'Main gun out of action' : left < 0.05 ? 'No shells left for the main gun' : v.yields || v.blocked > 20 ? 'Letting another vehicle pass' : v.back ? 'Backing away' : v.way.length ? (b.tick < v.halt ? 'Stopping to look and shoot' : 'Driving') :
    v.aim ? (b.tick - t.shifted < 60 ? 'Firing past our own men' : b.tick - v.masked < 20 && b.tick - t.lastFired > 40 ? 'Our own men are in the line of fire' : o?.kind === 'fire' && v.aim.spot && b.tick - Math.max(t.lastFired, t.phaseSince) > 100 ? 'No clear shot from here' : 'In a firefight') : o?.kind === 'ambush' && t.holdFire ? 'In ambush' : 'Watching';
  t.status = { text, tone: v.state !== 'ok' || v.back || left < 0.05 ? 'trouble' : v.aim ? 'busy' : 'calm' };
}

/** Shells left for the main gun, 0 to 1. */
const share = (v: Vehicle): number => {
  const id = v.def.guns[0]!;
  return (v.team.ammo[id] ?? 0) / Math.max(1, v.team.start[id] ?? 1);
};

function worstThreat(b: State, v: Vehicle): Known | null {
  let best: Known | null = null;
  let top = 0;
  for (const k of b.known[v.team.side]) {
    const d = dist(k, v);
    if (d > 500 || k.lastSign < 0) continue;
    const s = (k.guess === 'tank' ? 3 : k.guess === 'gun' ? 3 : k.guess === 'vehicle' ? 1.5 : 0.4) / (1 + d / 200);
    if (s > top) {
      top = s;
      best = k;
    }
  }
  return best;
}

/** The nearest place behind us where the enemy cannot see us. */
function hideFrom(b: State, v: Vehicle, from: Vec2): Vec2[] | null {
  const away = headingTo(from, v);
  const z = b.world.ground(from.x, from.y) + 2;
  let fallback: Vec2[] | null = null;
  for (const d of [15, 25, 38, 55]) {
    for (const turn of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) {
      const p = { x: v.x + Math.sin(away + turn) * d, y: v.y + Math.cos(away + turn) * d };
      if (!b.roads.fits(v.def, p.x, p.y)) continue;
      const hidden = b.world.clear(from.x, from.y, z, p.x, p.y, b.world.ground(p.x, p.y) + 2) < 0.05;
      if (!hidden && fallback) continue;
      const way = b.roads.find(v.def, v, p, others(b, v, true), undefined, 30 + d * 4);
      if (!way || way.length < 2 || way.length > 9) continue;
      if (hidden) return way.slice(1);
      if (d >= 25) fallback = way.slice(1);
    }
  }
  return fallback;
}

// ---------------------------------------------------------------- shooting

function sees(b: State, v: Vehicle, x: number, y: number, z: number, house: number): number {
  return b.world.clear(v.x, v.y, v.z + v.def.size.height, x, y, z, -1, house);
}

function chooseAim(b: State, v: Vehicle): void {
  const t = v.team;
  const gun = mainGun(v);
  const other = enemyOf(t.side);
  let best: Vehicle['aim'] = null;
  let top = 0;
  const range = Math.min(b.sightRange, 700);
  for (const e of b.vehicles) {
    if (e.team.side !== other || !alive(e) || e.known < 1 || b.tick - e.knownAt > 60) continue;
    const d = dist(e, v);
    if (d > range || sees(b, v, e.x, e.y, e.z + e.def.size.height * 0.7, -1) < 0.05) continue;
    const s = 10 / (1 + d / 300);
    if (gun && s > top) {
      top = s;
      best = { vehicle: e, man: null, x: e.x, y: e.y, z: e.z + e.def.size.height * 0.55, spot: false };
    }
  }
  if (t.fireAt) {
    const f = v.shift && v.shift.until > b.tick && dist(v.shift, t.fireAt) < 40 ? { ...v.shift, z: t.fireAt.z } : t.fireAt;
    const d = dist(f, v);
    if (d < range && 6 > top) {
      top = 6;
      best = { vehicle: null, man: null, x: f.x, y: f.y, z: f.z, spot: true };
    }
  }
  if (top < 5) {
    for (const e of b.men) {
      if (e.side !== other || !fit(e) || e.inside || !visibleNow(b, e)) continue;
      const d = Math.hypot(e.x - v.x, e.y - v.y);
      if (d > range) continue;
      let s = 3 / (1 + d / 150);
      if (e.weapon.kind === 'rocket' || e.weapon.kind === 'atGun') s *= 2.6;
      if (e.weapon.kind === 'lmg' || e.weapon.kind === 'mmg') s *= 1.6;
      if (e.mood === 'fleeing') s *= 0.2;
      if (v.aim?.man === e) s *= 1.5;
      if (s <= top || sees(b, v, e.x, e.y, e.z + topOf(b, e) - 0.1, e.house) < 0.05) continue;
      top = s;
      best = { vehicle: null, man: e, x: e.x, y: e.y, z: e.z + topOf(b, e) * 0.7, spot: false };
    }
  }
  if (!best) {
    for (const k of b.known[t.side]) {
      if (k.unc > 14 || k.lastSign < 0 || k.team.vehicle || b.tick - Math.max(k.lastFire, k.lastSeen) > 200) continue;
      const d = dist(k, v);
      if (d > range) continue;
      const s = (k.guess === 'gun' ? 3 : k.guess === 'machineGun' ? 2 : 1) / (1 + d / 200);
      if (s <= top) continue;
      const p = likelySpot(b, k, v);
      if (sees(b, v, p.x, p.y, p.z + 0.3, p.house) < 0.04) continue;
      top = s;
      best = { vehicle: null, man: null, x: p.x, y: p.y, z: p.z, spot: true };
    }
  }
  const same = best && v.aim && best.vehicle === v.aim.vehicle && best.man === v.aim.man && Math.hypot(best.x - v.aim.x, best.y - v.aim.y) < 6;
  if (!same) {
    v.aimed = 0;
    v.bracket = 0;
  }
  if (t.holdFire && best) {
    if (dist(v, best) > t.openFireAt && b.tick - v.lastHit > 50) best = null;
    else t.holdFire = false;
  }
  v.aim = best;
}

function shootAll(b: State, v: Vehicle): void {
  const a = v.aim;
  if (!a) return;
  const t = v.team;
  if (a.vehicle) Object.assign(a, { x: a.vehicle.x, y: a.vehicle.y });
  if (a.man) Object.assign(a, { x: a.man.x, y: a.man.y });
  const d = Math.max(4, dist(v, a));
  // Nobody fires his guns between the legs of the men on his back, unless he has to.
  if (d > 130 && !a.vehicle && v.def.kind !== 'halftrack' && b.tick - t.lastFire > 50 && t.order?.kind !== 'fire' && b.men.some((m) => m.rides === v)) return;
  const dir = headingTo(v, a);
  const off = Math.abs(turnBetween(v.turret, dir));
  const gunner = t.men.find((m) => m.inside && fit(m) && m.rec.role === 'gunner') ?? crew(v).find((m) => m.rec.role === 'vehicleCommander');
  const gun = mainGun(v);
  const count = crew(v).length;
  if (gun && gunner && v.state !== 'gunDisabled' && off < 0.03 && (t.ammo[gun.id] ?? 0) > 0) {
    v.aimed += 5;
    const moving = Math.abs(v.speed) > 0.4;
    const worth = a.vehicle || (sparing(b, v, a) && (a.spot || (d > 25 && d < 600)));
    const from = { x: v.x, y: v.y, z: muzzle(v), house: -1 };
    const ap = !!a.vehicle;
    // The place is chosen first and looked at afterwards: two steps to the side there may be a tree on the way.
    const ready = !moving && worth && b.tick >= v.loaded && v.aimed > (v.bracket ? 10 : 28 - gunner.level * 3);
    const wide = ready && a.spot ? 1.6 : 0;
    const p = !ready || ap ? a : layShell(b, t.side, from, { x: a.x + b.rngFire.range(-wide, wide), y: a.y + b.rngFire.range(-wide, wide), z: a.z });
    if (ready && clearOfMuzzle(b, from, p) && mayShell(b, v, { ...a, x: p.x, y: p.y, z: p.z }, gun)) {
      const mils = 1.5 * (1.35 - 0.6 * gunner.rec.traits.aim) + (v.bracket ? 0.9 : 3.2) * (d / 500);
      t.ammo[gun.id]!--;
      v.bracket++;
      v.loaded = b.tick + Math.round((600 / gun.practicalRate) * (count >= 4 ? 1 : 1.7) * b.rngFire.range(0.85, 1.25));
      fireShell(b, gunner, from, p, gun, mils, ap ? 'ap' : 'he', v);
      return;
    }
  }
  // Machine guns: one beside the main gun, one in the bow with a narrow field of fire, one on the roof when nobody shoots at us.
  v.def.guns.forEach((id, i) => {
    if (i === 0 && gun) return;
    const w = weapons[id]!;
    const slot = Math.max(0, i - 1);
    if (b.tick < (v.mgNext[slot] ?? 0) || (t.ammo[w.id] ?? 0) <= 0 || d > w.range.effective || a.vehicle) return;
    const bow = i === 2;
    if (bow ? Math.abs(turnBetween(v.heading, dir)) > 0.45 : off > 0.12) return;
    const by = crew(v).find((m) => (bow ? m.rec.role === 'hullGunner' : m.rec.role !== 'driver' && m.rec.role !== 'hullGunner'));
    if (!by) return;
    const z = v.z + v.def.size.height * (bow ? 0.55 : 0.78);
    // Not at a place that lies behind the next house.
    if (a.spot && b.world.fly(v.x, v.y, z, (a.x - v.x) / d, (a.y - v.y) / d, (a.z - z) / d, d, -1, 1) < d * 0.8 - 5) return;
    // Not through our own men, and not where they already are.
    // Fire at a mere place is spread over some metres, and just as wide on the way there.
    if (friendOnLine(b, t.side, v.x, v.y, z, a.x, a.y, a.z, a.spot ? 0.02 + 4.5 / d : 0.02, null, v, 120) || menAt(b, t.side, a, a.spot ? 8 : d > 40 ? 4 : 2)) {
      if (a.spot) stepAside(b, v, a, weapons[id]!, 8);
      v.mgNext[slot] = b.tick + 8;
      v.masked = b.tick;
      return;
    }
    const n = Math.min(w.roundsPerBurst, t.ammo[w.id]!);
    t.ammo[w.id]! -= n;
    v.mgNext[slot] = b.tick + Math.round((600 / w.practicalRate) * b.rngFire.range(0.7, 1.4) * (a.spot ? 1.3 : 1));
    const spread = (Math.abs(v.speed) > 0.4 ? 18 : 9) / 1000;
    const g = () => gauss(b.rngFire.next(), b.rngFire.next());
    const wide = a.spot ? 3 : 0.7;
    const base = Math.atan2(a.x + g() * wide - v.x, a.y + g() * wide - v.y);
    let last = { x: a.x, y: a.y, z: a.z, hit: false };
    let hit = false;
    for (let k = 0; k < n; k++) {
      const h = base + g() * spread;
      last = bullet(b, by, v.x, v.y, z, Math.sin(h), Math.cos(h), (a.z - z) / d + g() * spread * 0.7, Math.min(w.range.max, d + 200), -1, w.suppression, w);
      hit ||= last.hit;
    }
    t.lastFired = b.tick;
    b.lastShotTick = b.tick;
    hearShot(b, by, t, v.x, v.y, z, w.kind, -1);
    b.tell({ type: 'shot', at: { x: v.x, y: v.y }, weapon: w.id, from: { x: v.x, y: v.y }, to: { x: last.x, y: last.y }, fromLift: z - v.z, toLift: Math.max(0, last.z - b.world.ground(last.x, last.y)), hit, shooter: by.rec.id }, undefined, by);
  });
}

/** Eighty shells are gone in a quarter of an hour. Without an order nobody shoots the last ones into a hedge where somebody may be. */
function sparing(b: State, v: Vehicle, a: NonNullable<Vehicle['aim']>): boolean {
  const t = v.team;
  if (t.order?.kind === 'fire' || t.order?.kind === 'assault') return true;
  const left = share(v);
  const gun = a.man?.weapon.kind === 'atGun' || a.man?.weapon.kind === 'rocket';
  // The first shells at a place come fast. After that one now and then keeps them down.
  if (a.spot && v.bracket >= 4 && b.tick < v.loaded + 100 + v.bracket * 10) return false;
  if (left > 0.45 || gun) return true;
  if (!t.told['shells']) {
    t.told['shells'] = b.tick;
    b.shout(t, 'Less than half our shells left. We save them for what we can see', 2);
  }
  return left > 0.2 ? !a.spot : false;
}

const menAt = (b: State, side: Team['side'], p: Vec2, room: number, wounded = false): boolean => b.men.some((f) => {
  if (f.side !== side || f.gone || f.inside || f.health === 'dead') return false;
  // Nobody shells a yard where his own wounded lie, unless he is told to.
  const far = f.health !== 'down' ? room : wounded ? room * 0.6 : 0;
  return Math.abs(f.x - p.x) < far && Math.abs(f.y - p.y) < far;
});

/** How far our own men must be from where a shell goes off. */
const roomFor = (w: WeaponDef): number => (w.blast ? clamp(w.blast.radius, 6, 20) : 0);

/** Would this shell hit our own vehicle or men on its way, or go off among them? Counts where it will really burst, for instance in the hedge in front of the target. */
export function ownInDanger(b: State, side: Team['side'], from: { x: number; y: number; z: number; house: number }, at: { x: number; y: number; z: number }, room: number, own: Vehicle | null, target: Vehicle | null = null, by: Man | null = null): boolean {
  const d = Math.max(1, Math.hypot(at.x - from.x, at.y - from.y));
  const slope = (at.z - from.z) / d;
  const h = Math.atan2(at.x - from.x, at.y - from.y);
  const stop = b.world.fly(from.x, from.y, from.z, Math.sin(h), Math.cos(h), slope, d, from.house, 1);
  for (const off of [0, -0.012, 0.012]) {
    const hit = vehicleNearLine(b, from.x, from.y, from.z, Math.sin(h + off), Math.cos(h + off), slope, stop, own);
    if (hit && hit.v !== target && (hit.v.team.side === side || !alive(hit.v))) return true;
  }
  if (friendOnLine(b, side, from.x, from.y, from.z, at.x, at.y, at.z, 0.008, by, own)) return true;
  if (!room) return false;
  // Where nothing stops it, it flies on until something does.
  const far = stop < d - 1 ? stop : b.world.fly(from.x, from.y, from.z, Math.sin(h), Math.cos(h), slope, d + 250, from.house, 1);
  const wounded = (by?.team ?? own?.team)?.order?.kind !== 'fire';
  // No gun shoots twice through the same hole. What flies a little low or to the side strikes the bank or the tree it should have passed, and own men lie below: at Hill 192 a Sherman hit seven of its own like this.
  const ux = Math.sin(h);
  const uy = Math.cos(h);
  const below = b.men.some((f) => {
    if (f.side !== side || f.gone || f.inside || f.health === 'dead') return false;
    const s = (f.x - from.x) * ux + (f.y - from.y) * uy;
    return s > 4 && s < d && Math.abs((f.x - from.x) * uy - (f.y - from.y) * ux) < room;
  });
  if (below) {
    for (const aside of [0, 0.004, -0.004, 0.008, -0.008, 0.012, -0.012]) {
      for (const low of [0.005, 0, -0.004]) {
        const sx = Math.sin(h + aside);
        const sy = Math.cos(h + aside);
        const short = b.world.fly(from.x, from.y, from.z, sx, sy, slope - low, d, from.house, 1);
        if (short < d - 1 && menAt(b, side, { x: from.x + sx * short, y: from.y + sy * short }, room, wounded)) return true;
      }
    }
  }
  // Over a crest it passes a hand above the grass. The next one may strike there, among whoever lies on it.
  for (let q = 15; q < stop - 6; q += 5) {
    const x = from.x + Math.sin(h) * q;
    const y = from.y + Math.cos(h) * q;
    if (from.z + slope * q - b.world.ground(x, y) < 0.5 + q * 0.006 && menAt(b, side, { x, y }, room * 0.7, wounded)) return true;
  }
  if (far > d + 2 && menAt(b, side, { x: from.x + Math.sin(h) * far, y: from.y + Math.cos(h) * far }, room, wounded)) return true;
  return menAt(b, side, at, room, wounded) || (stop < d - 1 && menAt(b, side, { x: from.x + Math.sin(h) * stop, y: from.y + Math.cos(h) * stop }, room, wounded));
}

function mayShell(b: State, v: Vehicle, a: NonNullable<Vehicle['aim']>, gun: WeaponDef): boolean {
  const from = { x: v.x, y: v.y, z: muzzle(v), house: -1 };
  const room = a.vehicle ? 0 : roomFor(gun);
  // The corner of a house or a bank in between takes the shell. A machine gun may still find a way past it.
  if (!a.vehicle) {
    const d = Math.max(1, dist(v, a));
    const told = v.team.order?.kind === 'fire';
    if (d > 20 && b.world.fly(v.x, v.y, from.z, (a.x - v.x) / d, (a.y - v.y) / d, (a.z - from.z) / d, d, -1, 1) < d - (told ? 25 : 9)) {
      v.aimed -= 10;
      if (told) b.shout(v.team, `${inTheWay(b)} is in the way. From here no shell gets there`, 1, 900, 'in the way');
      return false;
    }
  }
  if (!ownInDanger(b, v.team.side, from, a, room, v, a.vehicle)) return true;
  v.aimed -= 10;
  v.masked = b.tick;
  if (a.spot) stepAside(b, v, a, gun, room);
  return false;
}

/** Our own men or another tank are in the way. The fire moves along the hedge beside them. */
function stepAside(b: State, v: Vehicle, a: NonNullable<Vehicle['aim']>, gun: WeaponDef, room: number): void {
  const f = v.team.fireAt;
  if (!f || (v.shift && v.shift.until > b.tick + 60)) return;
  const d = Math.max(1, dist(v, f));
  const nx = (f.y - v.y) / d;
  const ny = -(f.x - v.x) / d;
  const first = b.rngFire.next() < 0.5 ? 1 : -1;
  const above = f.z - b.world.ground(f.x, f.y);
  for (const off of [9, 16, 24, 32, 42]) {
    for (const side of [first, -first]) {
      const x = f.x + nx * off * side;
      const y = f.y + ny * off * side;
      if (!b.world.inside(x, y)) continue;
      const z = b.world.ground(x, y) + above;
      if (sees(b, v, x, y, z, -1) < 0.04 || ownInDanger(b, v.team.side, { x: v.x, y: v.y, z: muzzle(v), house: -1 }, { x, y, z }, room, v)) continue;
      v.shift = { x, y, until: b.tick + 100 };
      v.team.shifted = b.tick;
      return;
    }
  }
}

/** What stopped the last line of fire that was tried. */
export const inTheWay = (b: State): string => ({ house: 'A house', bank: 'A hedge', wall: 'A wall', tree: 'A tree', ground: 'The rise', thing: 'Something', nothing: 'Something' })[b.world.hitKind];

/**
 * Where the gunner lays his gun. A shell that is aimed at the helmet over a bank passes a hand above it and goes off a hundred metres further on, among whoever is there. So in the open he aims at the feet, and at a hedge
 * now into the branches, now at the top of the bank.
 */
export function layShell(b: State, side: Team['side'], from: { x: number; y: number; z: number; house: number }, at: { x: number; y: number; z: number }): { x: number; y: number; z: number } {
  const d = Math.max(1, Math.hypot(at.x - from.x, at.y - from.y));
  const ux = (at.x - from.x) / d;
  const uy = (at.y - from.y) / d;
  const end = (z: number): number => b.world.fly(from.x, from.y, from.z, ux, uy, (z - from.z) / d, d + 250, from.house, 1);
  const over = { x: at.x, y: at.y, z: at.z + 0.35 };
  const stop = end(over.z);
  if (stop <= d + 6) return over;
  const feet = b.world.ground(at.x, at.y) + 0.15;
  if (end(feet) >= d - 1.5) return { x: at.x, y: at.y, z: feet };
  if (b.rngFire.chance(0.5) && !menAt(b, side, { x: from.x + ux * stop, y: from.y + uy * stop }, 22)) return over;
  return { x: at.x, y: at.y, z: at.z - 0.3 };
}

/** Will a shell leave the own position? Nobody fires into the bank in front of his own gun. */
export function clearOfMuzzle(b: State, from: { x: number; y: number; z: number; house: number }, at: { x: number; y: number; z: number }): boolean {
  const d = Math.max(1, Math.hypot(at.x - from.x, at.y - from.y));
  const free = b.world.fly(from.x, from.y, from.z, (at.x - from.x) / d, (at.y - from.y) / d, (at.z - from.z) / d, d, from.house, 1);
  return free > Math.min(d - 5, 28);
}

/** One shell or rocket on a flat path: against armour, or against men and walls. */
export function fireShell(b: State, by: Man, from: { x: number; y: number; z: number; house: number }, at: { x: number; y: number; z: number }, w: WeaponDef, mils: number, mode: 'ap' | 'he', own: Vehicle | null): void {
  const g = () => gauss(b.rngFire.next(), b.rngFire.next());
  const d = Math.max(1, Math.hypot(at.x - from.x, at.y - from.y));
  const h = Math.atan2(at.x - from.x, at.y - from.y) + (g() * mils) / 1000;
  const slope = (at.z - from.z) / d + (g() * mils * 0.8) / 1000;
  const ux = Math.sin(h);
  const uy = Math.cos(h);
  const world = b.world;
  let stop = world.fly(from.x, from.y, from.z, ux, uy, slope, Math.min(w.range.max, d + 250), from.house, 1);
  const kind = world.hitKind;
  const v = vehicleNearLine(b, from.x, from.y, from.z, ux, uy, slope, stop, own);
  const hollow = w.kind === 'rocket' || w.kind === 'rifleGrenade';
  by.shots++;
  by.lastShot = b.tick;
  by.team.lastFired = b.tick;
  b.lastShotTick = b.tick;
  if (v) stop = v.s;
  let z = from.z + slope * stop;
  // A shell that passes through the top of a hedge goes off in the branches, and the splinters come down behind it.
  const goesOff = mode === 'he' || hollow;
  const leaf = goesOff && !v ? leavesOnTheWay(b, from.x, from.y, from.z, ux, uy, slope, Math.max(12, d - 6), Math.min(stop, d + 9)) : 0;
  if (leaf > 0 && b.rngFire.chance(0.4)) {
    stop = leaf;
    z = from.z + slope * stop;
  }
  // Against a bank it goes off in front, and the earth keeps the splinters from the men behind.
  else if (goesOff && !v && (kind === 'bank' || kind === 'wall')) stop = Math.max(1, stop - 0.8);
  const x = from.x + ux * stop;
  const y = from.y + uy * stop;
  hearShot(b, by, by.team, from.x, from.y, from.z, w.kind, from.house);
  by.known = Math.min(3, by.known + (own ? 0 : 0.8));
  b.tell({ type: 'shot', at: { x: from.x, y: from.y }, weapon: w.id, from: { x: from.x, y: from.y }, to: { x, y }, fromLift: from.z - world.ground(from.x, from.y), toLift: Math.max(0, z - world.ground(x, y)), hit: !!v, shooter: by.rec.id }, undefined, by);
  if (v) strikeVehicle(b, v.v, by, w, h, stop, v.high);
  const blast = w.blast;
  if (goesOff && blast) {
    const into = kind === 'house' && !v ? 0.5 : 0;
    burst(b, { tick: b.tick, x: x + ux * into, y: y + uy * into, up: Math.max(0.3, z - world.ground(x, y)), radius: blast.radius, fragments: blast.fragments, size: w.kind === 'tankGun' || w.kind === 'atGun' ? 'shell' : 'grenade', smoke: 0,
      by, side: by.side, weapon: w.id, pen: 0 });
    if (kind === 'house' && !v) {
      const i = world.houseAt(x + ux * 0.8, y + uy * 0.8);
      // A shell of 75 mm goes through a farmhouse wall now and then, and leaves a hole a man can use.
      if (i >= 0 && (w.kind === 'tankGun' || w.kind === 'atGun') && blast.radius > 15 && b.rngFire.chance(0.4)) openWall(b, i, x, y, world.storeyOf(i, z), 1.3);
      if (i >= 0 && w.kind === 'rocket') for (const m of b.men) if (fit(m) && m.house === i && Math.hypot(m.x - x, m.y - y) < 4 && b.rngFire.chance(0.4)) wound(b, m, by, from.x, from.y, false);
    }
  } else if (!v) {
    for (const m of b.men) if (fit(m) && Math.hypot(m.x - x, m.y - y) < 6) frighten(b, m, 0.25, from.x, from.y);
  }
}

function leavesOnTheWay(b: State, ax: number, ay: number, az: number, ux: number, uy: number, slope: number, lo: number, hi: number): number {
  for (const s of b.world.segs) {
    if (s.leaf <= 0 || s.kind === 'fence') continue;
    const wx = s.bx - s.ax;
    const wy = s.by - s.ay;
    const den = ux * wy - uy * wx;
    if (den === 0) continue;
    const t = ((s.ax - ax) * wy - (s.ay - ay) * wx) / den;
    if (t < lo || t > hi) continue;
    const u = ((s.ax - ax) * uy - (s.ay - ay) * ux) / den;
    if (u < 0 || u > 1) continue;
    const z = az + slope * t - b.world.ground(s.ax + wx * u, s.ay + wy * u);
    if (z > s.solid && z < s.leaf) return t;
  }
  return -1;
}

// ---------------------------------------------------------------- being shot at

/** The first vehicle on a flight path: distance and height of the hit as a share of its height. */
export function vehicleNearLine(b: State, ax: number, ay: number, az: number, ux: number, uy: number, slope: number, stop: number, own: Vehicle | null): { v: Vehicle; s: number; high: number } | null {
  let best: { v: Vehicle; s: number; high: number } | null = null;
  for (const v of b.vehicles) {
    if (v === own || (v.x === 0 && v.y === 0)) continue;
    const px = v.x - ax;
    const py = v.y - ay;
    const mid = px * ux + py * uy;
    if (mid < 0 || mid > stop + 5 || Math.abs(px * uy - py * ux) > 5) continue;
    // Into the frame of the vehicle: l along the hull, q across.
    const sh = Math.sin(v.heading);
    const ch = Math.cos(v.heading);
    const ol = -(px * sh + py * ch);
    const oq = -(px * ch - py * sh);
    const dl = ux * sh + uy * ch;
    const dq = ux * ch - uy * sh;
    let t0 = 0;
    let t1 = best ? best.s : stop;
    const slab = (o: number, dd: number, half: number): void => {
      if (Math.abs(dd) < 1e-6) {
        if (Math.abs(o) > half) t1 = -1;
        return;
      }
      const a = (-half - o) / dd;
      const c = (half - o) / dd;
      t0 = Math.max(t0, Math.min(a, c));
      t1 = Math.min(t1, Math.max(a, c));
    };
    slab(ol, dl, v.def.size.length / 2);
    slab(oq, dq, v.def.size.width / 2);
    if (t0 >= t1) continue;
    const z = az + slope * t0 - v.z;
    if (z < 0.1 || z > v.def.size.height) continue;
    best = { v, s: t0, high: z / v.def.size.height };
  }
  return best;
}

export const penetration = (w: WeaponDef, d: number): number => {
  const p = w.penetration;
  if (!p.length) return 0;
  if (d <= p[0]!.at) return p[0]!.mm;
  for (let i = 0; i + 1 < p.length; i++) {
    const a = p[i]!;
    const c = p[i + 1]!;
    if (d <= c.at) return a.mm + ((c.mm - a.mm) * (d - a.at)) / (c.at - a.at);
  }
  return p[p.length - 1]!.mm;
};

/** heading: direction of flight. high: 0 at the ground, 1 at the roof. shell: a burst close by or on top instead of a direct hit. */
/** The one who looks out over the edge of his hatch. He sees far better so, and he can be hit. When bullets strike he shuts it for a quarter of a minute. */
export function headOut(b: State, v: Vehicle): Man | null {
  if (!alive(v) || b.tick - v.team.lastFire <= 150) return null;
  const all = crew(v);
  // When he falls, somebody else puts his head out as long as there are enough of them.
  return all.find((m) => m.rec.role === 'vehicleCommander') ?? (all.length >= 4 ? all.find((m) => m.rec.role === 'loader' || m.rec.role === 'assistant') ?? null : null);
}

const armoured = (v: Vehicle): boolean => v.def.kind === 'tank' || v.def.kind === 'tankDestroyer' || v.def.kind === 'assaultGun';

/** Bullets on the steel. They do nothing to it, but nobody keeps his head up in that. */
export function shutHatch(b: State, v: Vehicle, by: Man | null, out: Man, chance: number): void {
  const roof = v.def.armour.top.mm > 0;
  if (by && b.rngFire.chance(chance)) {
    wound(b, out, by, by.x, by.y, true, by.weapon.id);
    b.shout(v.team, `${out.rec.name} is hit${roof ? ' in the hatch' : ''}!`, 3, 5);
    for (const m of crew(v)) m.pinned = Math.min(1, m.pinned + 0.3);
  } else b.shout(v.team, roof ? 'Bullets on the armour. Hatches shut! We hardly see anything' : 'Bullets on the armour. Heads down!', 1, 90, 'shut');
  if (by && by.side === v.team.side) b.shout(by.team, 'Careful! That one is ours', 2, 60, 'shut');
  else if (by) b.shout(by.team, fit(out) ? (roof ? 'They have shut the hatches. Now they hardly see anything' : 'They have their heads down in there. Now they hardly see anything') : 'We have hit the one who looked out!', 2, 60, 'shut');
}

export function strikeVehicle(b: State, v: Vehicle, by: Man | null, w: WeaponDef | null, heading: number, d: number, high: number, shell?: Shell): void {
  const t = v.team;
  if (!alive(v)) return;
  const out = w && ['rifle', 'semiRifle', 'autoRifle', 'smg', 'lmg', 'mmg', 'sniper'].includes(w.kind) ? headOut(b, v) : null;
  t.lastFire = b.tick;
  if (out && armoured(v)) shutHatch(b, v, by, out, 0.03);
  if (shell) {
    const near = 1 - d / 6;
    const big = shell.size === 'heavy' ? 1 : shell.size === 'charge' ? 1.1 : shell.size === 'shell' ? 0.35 : 0.3;
    const chance = near * near * big;
    for (const m of crew(v)) shake(b, m, 0.05 * near * big, 'shelled');
    if (d < 2.2 && b.rngFire.chance(chance * 0.6) && v.def.armour.top.mm < 25) breakIn(b, v, by, 60, 0.35);
    else if (b.rngFire.chance(chance * 0.5)) stopTrack(b, v);
    return;
  }
  if (!w) return;
  const pen = penetration(w, d) * b.rngFire.range(0.88, 1.12);
  if (pen <= 0) return;
  const turret = v.def.turret !== null && high > 0.62;
  const facing = turret ? v.turret : v.heading;
  // Angle between the front and the direction the shot comes from.
  const from = Math.abs(turnBetween(facing, heading + Math.PI));
  const L = turret ? v.def.size.length * 0.42 : v.def.size.length;
  const W = v.def.size.width;
  const seenEnd = W * Math.abs(Math.cos(from));
  const seenSide = L * Math.abs(Math.sin(from));
  const end = b.rngFire.next() * (seenEnd + seenSide) < seenEnd;
  const face = end ? (from < Math.PI / 2 ? 'Front' : 'Rear') : 'Side';
  const plate = v.def.armour[`${turret ? 'turret' : 'hull'}${face}` as keyof Vehicle['def']['armour']];
  const across = end ? (from < Math.PI / 2 ? from : Math.PI - from) : Math.abs(Math.PI / 2 - from);
  const angle = Math.acos(clamp(Math.cos(plate.slope * RAD) * Math.cos(across), 0.05, 1));
  const hollow = w.kind === 'rocket' || w.kind === 'rifleGrenade';
  const need = plate.mm / Math.pow(Math.cos(angle), hollow ? 1.05 : 1.45);
  v.lastHit = w.kind === 'tankGun' || w.kind === 'atGun' || hollow ? b.tick : v.lastHit;
  if (by) v.hitFrom = { x: by.x, y: by.y };
  const low = high < 0.34 && face !== 'Rear';
  if (pen > need && !(angle > 1.25 && b.rngFire.chance(0.6))) {
    breakIn(b, v, by, pen - need, w.kind === 'mmg' || w.kind === 'lmg' ? 0.12 : hollow ? 0.8 : 1);
    return;
  }
  b.tell({ type: 'vehicleHit', at: { x: v.x, y: v.y }, vehicle: t.id, result: 'bounce' }, undefined, v.team.men[0]!);
  const heavy = w.kind === 'tankGun' || w.kind === 'atGun' || hollow;
  if (!heavy) return;
  if (low && b.rngFire.chance(0.3)) stopTrack(b, v);
  for (const m of crew(v)) shake(b, m, 0.07, 'hit');
}

export function stopTrack(b: State, v: Vehicle): void {
  if (v.state === 'immobilised') return;
  v.state = 'immobilised';
  v.way = [];
  v.speed = 0;
  b.tell({ type: 'vehicleHit', at: { x: v.x, y: v.y }, vehicle: v.team.id, result: 'track' }, undefined, v.team.men[0]!);
  b.shout(v.team, `${v.def.name}: track broken`, 3, 5);
}

/** The shot came through. */
function breakIn(b: State, v: Vehicle, by: Man | null, over: number, force: number): void {
  const t = v.team;
  const rng = b.rngFire;
  v.lastHit = b.tick;
  const hurt = clamp(0.3 + over / 250, 0.2, 0.6) * force;
  for (const m of crew(v)) if (rng.chance(hurt)) wound(b, m, by, by?.x ?? v.x, by?.y ?? v.y, false);
  const roll = rng.next();
  const fire = (v.def.id.startsWith('sherman') ? 0.42 : v.def.id === 'panther' ? 0.36 : 0.3) * force;
  if (roll < fire) {
    b.tell({ type: 'vehicleHit', at: { x: v.x, y: v.y }, vehicle: t.id, result: 'burn' }, undefined, v.team.men[0]!);
    lose(b, v, 'burning', by);
  } else if (roll < fire + 0.42 * force) {
    b.tell({ type: 'vehicleHit', at: { x: v.x, y: v.y }, vehicle: t.id, result: 'penetrate' }, undefined, v.team.men[0]!);
    lose(b, v, 'knockedOut', by);
  } else {
    b.tell({ type: 'vehicleHit', at: { x: v.x, y: v.y }, vehicle: t.id, result: 'penetrate' }, undefined, v.team.men[0]!);
    for (const m of crew(v)) shake(b, m, 0.2 * force, 'penetrated');
    if (rng.chance(0.35 * force)) v.state = 'gunDisabled';
    else if (rng.chance(0.4 * force)) stopTrack(b, v);
    const left = crew(v);
    if (left.length < 2 || left.reduce((a, m) => a + m.nerve, 0) / left.length < 0.3) bail(b, v, 'abandoned');
  }
}

function lose(b: State, v: Vehicle, state: 'burning' | 'knockedOut', by: Man | null): void {
  if (by) {
    by.kills += 1;
    by.notes.push(`knocked out a ${v.def.name}`);
    const d = dist(by, v);
    if (!by.inside && !by.solo && by.weapon.kind !== 'atGun' && v.def.guns.length > 0 && d < 90) {
      deed(b, by, 'tank', d < 40 ? 2 : 1, `knocked out a ${v.def.name} on foot from ${Math.max(5, Math.round(d / 5) * 5)} m, ${whereabouts(b, v)}`);
    }
  }
  if (state === 'burning') for (const m of crew(v)) if (b.rngFire.chance(0.3)) wound(b, m, by, v.x, v.y, false);
  bail(b, v, state);
  b.scars.wrecks.push({ vehicle: v.def.id, at: { x: v.x, y: v.y }, heading: v.heading, burnt: state === 'burning' });
  if (state === 'burning') b.fires.push({ x: v.x, y: v.y, until: b.tick + 6000 });
  // Steel that nobody shoots at any more. A burning one keeps everybody away.
  else b.slots.addThing(v, v.heading, v.def.size.length, v.def.size.width, Math.min(1.45, v.def.size.height * 0.75));
  b.highlight(4, v, `${v.def.name} ${state === 'burning' ? 'burns' : 'knocked out'}`, by ? `${by.rec.name} of the ${lower(by.team.tpl.name)} hit it` : 'Hit by a shell');
  // Everybody who sees it feels it.
  for (const m of b.men) {
    if (!fit(m) || m.inside || Math.hypot(m.x - v.x, m.y - v.y) > 150) continue;
    if (m.side === v.team.side) shake(b, m, 0.05, 'tank lost');
    else m.nerve = Math.min(1, m.nerve + 0.05);
  }
}

/** Out through the hatches. */
export function bail(b: State, v: Vehicle, state: Vehicle['state']): void {
  const t = v.team;
  v.state = state;
  v.speed = 0;
  v.way = [];
  v.aim = null;
  t.order = null;
  t.queue = [];
  t.fireAt = null;
  const kit = kits[t.tpl.nation];
  let k = 0;
  for (const m of t.men) {
    if (!m.inside) continue;
    m.inside = false;
    const a = v.heading + Math.PI + (k - 2) * 0.5;
    const r = v.def.size.length / 2 + 1;
    const p = b.nav.free({ x: v.x + Math.sin(a) * r, y: v.y + Math.cos(a) * r }, 6) ?? { x: v.x, y: v.y };
    Object.assign(m, { x: p.x, y: p.y, z: b.world.ground(p.x, p.y), house: -1, floor: 0, pose: 'prone', up: false, pinned: Math.max(m.pinned, 0.4) });
    const id = k === 0 ? kit.crewLeader : kit.crew;
    m.weapon = weapons[id]!;
    m.mag = m.weapon.magazine;
    m.ready = true;
    t.ammo[id] = Math.max(t.ammo[id] ?? 0, 30);
    k++;
  }
  if (!t.men.some((m) => fit(m))) return;
  b.shout(t, `${v.def.name}: crew bails out`, 3, 5);
  const back = nearestSafe(b, t);
  t.order = { kind: 'fallBack', path: [back], own: true };
  t.delay = 10;
}

/** Smoke pours from burning wrecks. */
export function burnOn(b: State): void {
  if (b.tick % 20 !== 0) return;
  for (let i = b.fires.length - 1; i >= 0; i--) {
    const f = b.fires[i]!;
    if (f.until < b.tick) {
      b.fires.splice(i, 1);
      continue;
    }
    const w = b.world;
    const c = Math.floor(f.y / 4) * w.sw + Math.floor(f.x / 4);
    if (b.tick % 100 === 0) sparks(b, f.x, f.y, 0.1);
    if (c >= 0 && c < w.smoke.length) w.puff(c, 0.16);
  }
}
