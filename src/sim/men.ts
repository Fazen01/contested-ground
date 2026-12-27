import type { Vec2 } from '../shared/index.ts';
import { clamp } from '../shared/index.ts';
import { kits } from './data/kit.ts';
import { weapons } from './data/weapons.ts';
import { alone, failed } from './daring.ts';
import { cutShort, errand } from './errands.ts';
import { friendInWay, gauss, hitChance, launchGrenade, shoot, throwGrenade } from './fire.ts';
import { clearOfMuzzle, fireShell, headOut, inTheWay, layShell, ownInDanger, shutHatch } from './vehicles.ts';
import { BARREL } from './lull.ts';
import { unseen } from './watch.ts';
import { DANGER_CELL } from './nav.ts';
import { deadly, lineTo, turnBetween, visibleNow } from './see.ts';
import type { Slot } from './slots.ts';
import { gunName } from './words.ts';
import type { Gait, Man, State, Team } from './state.ts';
import { able, enemyOf, eyeOf, fit, topOf } from './state.ts';

/** What one man does with his body, his eyes and his weapon. The team decides where to go, he decides how to survive it. */

/** Metres a second for a crew that pushes its gun over firm ground: a German gun of a ton and a half a third of a metre, the light Soviet one almost at a walk. */
export const gunPace = (weightKg: number): number => clamp(520 / weightKg, 0.3, 0.85);
/** Further than this many seconds nobody pushes a gun. */
export const GUN_PUSH = 330;
const SPEED: Record<Gait, number> = { walk: 1.25, run: 3.5, sneak: 0.8, crawl: 0.38 };

// ---------------------------------------------------------------- going somewhere

export function leaveSlot(m: Man): void {
  if (m.slot && m.slot.owner === m.rec.id) m.slot.owner = '';
  m.slot = null;
  m.inSlot = false;
}

/** Sends one man somewhere on his own. False if there is no way. */
export function send(b: State, m: Man, toX: number, toY: number, floor: number, gait: Gait, limit = 30000): boolean {
  const x = clamp(toX, 0.5, b.world.W - 0.5);
  const y = clamp(toY, 0.5, b.world.H - 0.5);
  m.gait = gait;
  m.inSlot = false;
  const near = Math.hypot(x - m.x, y - m.y);
  if (floor === m.floor && near < 0.3) {
    m.way = [];
    return true;
  }
  const way: { x: number; y: number; floor: number }[] = [];
  let from: Vec2 = m;
  let level = m.floor;
  const goesTo = b.world.houseAt(x, y);
  if (level > 0 && (goesTo !== m.house || floor !== level)) {
    const stairs = b.world.houses[m.house]?.stairs ?? m;
    way.push({ x: stairs.x, y: stairs.y, floor: level }, { x: stairs.x, y: stairs.y, floor: 0 });
    from = stairs;
    level = 0;
  }
  let to: Vec2 = { x, y };
  if (floor > 0 && goesTo >= 0 && level !== floor) to = b.world.houses[goesTo]!.stairs;
  // Only over free ground. A long slanting line through a hedge would have him wade in it for half a minute.
  if (b.nav.straight(from.x, from.y, to.x, to.y) < Math.hypot(to.x - from.x, to.y - from.y) * 1.3 + 2) way.push({ x: to.x, y: to.y, floor: level });
  else {
    const found = b.nav.find(from, to, { limit, haste: 1.3, danger: { grid: b.danger[m.side], cols: b.dangerCols, weight: 2 } });
    if (!found) return false;
    for (const p of found.points.slice(1)) way.push({ x: p.x, y: p.y, floor: level });
  }
  if (to.x !== x || to.y !== y || level !== floor) way.push({ x: to.x, y: to.y, floor }, { x, y, floor });
  else if (b.world.walk[b.world.index(x, y)]! > 0) way[way.length - 1] = { x, y, floor };
  m.way = way;
  return true;
}

export function claim(b: State, m: Man, s: Slot, gait: Gait): boolean {
  if (m.slot !== s) leaveSlot(m);
  if (s.owner && s.owner !== m.rec.id) {
    // Somebody of the team had it. He gets another one.
    const o = m.team.men.find((x) => x.rec.id === s.owner);
    if (o) {
      o.slot = null;
      o.inSlot = false;
    }
  }
  m.slot = s;
  s.owner = m.rec.id;
  if (Math.hypot(s.x - m.x, s.y - m.y) < 0.4 && s.floor === m.floor) {
    settleIn(b, m);
    return true;
  }
  if (send(b, m, s.x, s.y, s.floor, gait)) return true;
  leaveSlot(m);
  return false;
}

function settleIn(b: State, m: Man): void {
  const s = m.slot!;
  m.x = s.x;
  m.y = s.y;
  m.way = [];
  m.inSlot = true;
  m.dash = false;
  m.house = s.house >= 0 ? s.house : b.world.houseAt(s.x, s.y);
  m.floor = s.floor;
  m.z = b.slots.floorHeight(s);
  if (s.nx || s.ny) m.heading = Math.atan2(s.nx, s.ny);
}

/** One tick of walking, running, crawling, climbing. */
export function moveMan(b: State, m: Man): void {
  // A prisoner walks where he is told to.
  const captive = m.mood === 'surrendered' && (m.sent || m.guard !== null) && (m.health === 'fit' || m.health === 'wounded');
  if (m.gone || m.inside || (!fit(m) && !captive)) return;
  if (m.busy > 0) {
    m.busy--;
    if (m.busy === 0) {
      const then = m.then;
      m.then = null;
      then?.();
    }
    return;
  }
  if (m.rides) return;
  const step = m.way[0];
  if (!step) return;
  if (step.floor !== m.floor && Math.hypot(step.x - m.x, step.y - m.y) < 0.6) {
    // Stairs.
    m.act = 'walk';
    m.busy = 35 * Math.abs(step.floor - m.floor);
    m.then = () => {
      m.floor = step.floor;
      m.z = m.house >= 0 ? b.world.houses[m.house]!.base + m.floor * b.world.houses[m.house]!.src.storeyHeight : b.world.ground(m.x, m.y);
    };
    m.way.shift();
    return;
  }
  const w = b.world;
  let gait = m.gait;
  if (gait === 'run' && m.tired > 0.88) gait = 'walk';
  // Nobody crawls on his last breath when it has been quiet for a while. He gets up and goes on bent double.
  if (gait === 'crawl' && m.tired > 0.8 && m.pinned < 0.1 && b.tick - m.lastNearMiss > 200 && b.tick - m.team.lastFire > 100) gait = 'sneak';
  let speedDown = 1;
  const cost = Math.max(0.8, w.walk[w.index(m.x, m.y)]! || 1.5);
  const load = 1 - Math.min(0.35, m.weapon.weightKg / 110);
  // Pushing through a hedge takes the same time whether he came running or crawling.
  // A gun is pushed by the whole crew. Two men hardly move it at all.
  const gun = m.weapon.weightKg > 300;
  const hands = gun ? m.team.men.filter((o) => o !== m && able(o) && Math.hypot(o.x - m.x, o.y - m.y) < 15).length : 0;
  const pace = gun ? (gunPace(m.weapon.weightKg) / 0.65) * (hands >= 3 ? 1 : hands ? 0.4 : 0.13) : cost > 3 ? SPEED.walk : SPEED[gait];
  const speed = (pace * (0.82 + 0.36 * m.rec.traits.fitness) * (1 - 0.35 * m.tired) * (m.hurt ? 0.75 : 1) * (m.carries ? (m.gait === 'sneak' ? 0.9 : 0.5) : 1) * load) / cost / 10;
  const dx = step.x - m.x;
  const dy = step.y - m.y;
  const d = Math.hypot(dx, dy);
  // Not on the heels of the man in front: at a gate they go through one after the other.
  // He waits two seconds at most, so that two men can never wait for each other.
  if (m.waited > 20) m.waited = m.waited > 35 ? 0 : m.waited + 1;
  else if (d > 0.5 && !m.dash) {
    for (const f of m.team.men) {
      if (f === m || !fit(f) || f.floor !== m.floor || (!f.way.length && f.busy === 0 && (f.track < 0 || f.halted))) continue;
      const fx = f.x - m.x;
      const fy = f.y - m.y;
      const gap = Math.hypot(fx, fy);
      if (gap > 2.4 || (fx * dx + fy * dy) / (gap * d + 0.001) < 0.4 || (gap < 0.4 && f.id > m.id)) continue;
      if (gap < 1.7) {
        m.act = 'idle';
        m.waited++;
        return;
      }
      speedDown = 0.6;
    }
  }
  if (d > 0.01) m.heading += clamp(turnBetween(m.heading, Math.atan2(dx, dy)), -0.45, 0.45);
  // Uphill it goes slowly, and it costs breath. Over a bank or a wall the way itself is already slow.
  const rise = d > 1.5 && cost < 3 && m.house < 0 ? clamp((w.ground(m.x + (dx / d) * 3, m.y + (dy / d) * 3) - w.ground(m.x, m.y)) / 3, 0, 0.5) : 0;
  speedDown *= 1 - 1.1 * rise;
  if (d <= speed * speedDown) {
    m.x = step.x;
    m.y = step.y;
    m.way.shift();
    if (!m.way.length) {
      if (m.slot && !m.inSlot && Math.hypot(m.slot.x - m.x, m.slot.y - m.y) < 0.5 && m.slot.floor === m.floor) settleIn(b, m);
      m.dash = false;
      m.aimed = 0;
    }
  } else {
    m.x += (dx / d) * speed * speedDown;
    m.y += (dy / d) * speed * speedDown;
  }
  // Nobody walks off the map beside somebody else.
  m.x = clamp(m.x, 0.1, w.W - 0.1);
  m.y = clamp(m.y, 0.1, w.H - 0.1);
  if (!m.inSlot) {
    m.house = w.houseAt(m.x, m.y);
    if (m.house < 0) m.floor = 0;
    m.z = m.house >= 0 ? w.houses[m.house]!.base + m.floor * w.houses[m.house]!.src.storeyHeight : w.ground(m.x, m.y);
  }
  if (m.carries) Object.assign(m.carries, { x: m.x, y: m.y, z: m.z, house: m.house, floor: m.floor });
  m.hole = 0;
  m.ready = m.weapon.setupSeconds === 0;
  m.lastMoved = b.tick;
  m.up = true;
  // Who carries a friend is shown so (src/render/men looks for it).
  m.act = m.carries ? 'help' : gait === 'run' ? 'run' : gait === 'crawl' ? 'crawl' : 'walk';
  m.pose = gait === 'crawl' ? 'prone' : gait === 'sneak' ? 'crouch' : 'stand';
  // Climbing a bank is hard work, but nobody sprints through a hedge.
  const effort = cost > 3 ? 0.0002 : gait === 'run' ? 0.0011 * (1 + Math.min(m.weapon.weightKg, 60) / 30) : gait === 'crawl' ? 0.0004 : gait === 'sneak' ? 0.00012 : 0.00006;
  m.tired = Math.min(1, m.tired + (effort * (1 + 5 * rise) * Math.min(cost, 3)) / (0.55 + m.rec.traits.fitness));
}

// ---------------------------------------------------------------- cover

export const dangerAt = (b: State, side: Man['side'], x: number, y: number): number => {
  const c = clamp((x / DANGER_CELL) | 0, 0, b.dangerCols - 1);
  const r = clamp((y / DANGER_CELL) | 0, 0, b.dangerRows - 1);
  return b.danger[side][r * b.dangerCols + c]!;
};

/** Direction the danger comes from, as a unit vector. */
export function threatFrom(b: State, m: Man): Vec2 {
  const at = (b.tick - m.lastNearMiss < 150 ? m.fireFrom : null) ?? (b.tick - m.team.lastFire < 150 ? m.team.fireFrom : null);
  if (at) {
    const d = Math.hypot(at.x - m.x, at.y - m.y) || 1;
    return { x: (at.x - m.x) / d, y: (at.y - m.y) / d };
  }
  return { x: Math.sin(m.team.facing), y: Math.cos(m.team.facing) };
}

/** Looks for a better place close by and runs there. ahead: direction he wants to go anyway. */
export function takeCover(b: State, m: Man, reach: number, ahead: Vec2 | null, least = 0.8): boolean {
  const f = threatFrom(b, m);
  let best: Slot | null = null;
  let top = least;
  for (const s of b.slots.near(m, reach)) {
    if (s.owner && s.owner !== m.rec.id) continue;
    const facing = s.nx === 0 && s.ny === 0 ? 0.8 : s.nx * f.x + s.ny * f.y;
    if (facing < 0.25 || s.h < 0.3) continue;
    const d = Math.hypot(s.x - m.x, s.y - m.y);
    let v = facing + Math.min(1.2, s.h) - d / 5 + (s.house >= 0 ? 0.3 : 0);
    if (ahead && d > 1) v += ((s.x - m.x) * ahead.x + (s.y - m.y) * ahead.y) / 9;
    if (s.floor !== m.floor) v -= 1;
    if (b.fallen.length > 1) v -= 0.8 * Math.max(0, deadly(b, m.side, s.x, s.y, 2.5) - 1);
    // Not right beside the next one: what hits him would hit both.
    for (const o of m.team.men) if (o !== m && o.slot) v -= Math.max(0, 4.6 - Math.hypot(o.slot.x - s.x, o.slot.y - s.y)) * 0.24;
    if (v <= top) continue;
    if (b.nav.straight(m.x, m.y, s.x, s.y) > d * 2.6 + 2) continue;
    top = v;
    best = s;
  }
  if (!best) return false;
  m.lastCover = b.tick;
  if (best === m.slot && m.inSlot) return true;
  if (!claim(b, m, best, m.pinned > 0.75 ? 'crawl' : 'run')) return false;
  m.dash = m.way.length > 0;
  return true;
}

/** Caught on top of a bank or in the middle of a hedge: nobody stays there, he rolls down on the side away from the fire. */
function rollOff(b: State, m: Man): boolean {
  const w = b.world;
  if (m.floor !== 0 || m.house >= 0 || w.walk[w.index(m.x, m.y)]! < 4) return false;
  const f = m.fireFrom;
  let best: Vec2 | null = null;
  let top = 9;
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const x = Math.floor(m.x + dx) + 0.5;
      const y = Math.floor(m.y + dy) + 0.5;
      if (!w.inside(x, y)) continue;
      const c = w.walk[w.index(x, y)]!;
      if (c <= 0 || c > 2.5 || w.houseAt(x, y) >= 0) continue;
      const v = Math.hypot(x - m.x, y - m.y) - (f ? 1.2 * Math.sign(Math.hypot(x - f.x, y - f.y) - Math.hypot(m.x - f.x, m.y - f.y)) : 0);
      if (v < top) {
        top = v;
        best = { x, y };
      }
    }
  }
  if (!best) return false;
  leaveSlot(m);
  m.way = [{ ...best, floor: 0 }];
  m.gait = 'run';
  m.dash = true;
  return true;
}

/** Down on the ground where he is. */
export function drop(b: State, m: Man): void {
  m.way = [];
  m.dash = false;
  if (rollOff(b, m)) return;
  if (!m.inSlot) {
    leaveSlot(m);
    m.pose = 'prone';
  }
  m.up = m.pinned < 0.6;
  m.duckUntil = b.tick + 10;
}

// ---------------------------------------------------------------- thinking

/** Two or three times a second. */
export function think(b: State, m: Man): void {
  if (m.solo && (!fit(m) || m.mood === 'frozen' || m.mood === 'fleeing')) failed(b, m);
  if (m.errand && (!fit(m) || m.mood === 'frozen' || m.mood === 'fleeing' || m.mood === 'surrendered')) cutShort(b, m);
  if (m.mood === 'surrendered' && !m.gone && m.health !== 'dead' && m.health !== 'down') {
    m.act = m.way.length ? m.gait === 'run' ? 'run' : 'walk' : 'idle';
    m.pose = m.sent || (m.guard && (m.way.length > 0 || b.tick - m.guard.team.lastFire > 150)) ? 'stand' : 'crouch';
    return;
  }
  if (!fit(m) || m.inside || m.rides) return;
  if (m.mood === 'fleeing') {
    run(b, m);
    return;
  }
  if (m.mood === 'frozen') {
    m.up = false;
    m.act = 'hide';
    if (!m.inSlot || raked(b, m)) m.pose = 'prone';
    along(b, m);
    return;
  }
  if (m.busy > 0) return;
  if (m.solo) {
    alone(b, m);
    return;
  }
  if (m.errand && !errand(b, m)) return;
  // Watching a prisoner takes a man out of the fight.
  if (m.guards && !m.way.length) {
    m.act = 'aim';
    m.pose = b.tick - m.team.lastFire > 150 ? 'stand' : 'crouch';
    m.heading = Math.atan2(m.guards.x - m.x, m.guards.y - m.y);
    return;
  }
  if (m.way.length) {
    walkOn(b, m);
    return;
  }
  if (m.rests) {
    m.up = false;
    m.act = 'idle';
    m.pose = 'prone';
    return;
  }
  stand(b, m);
  if (tendWeapon(b, m)) return;
  // Head down: he sees nothing now, but he remembers where he was aiming and is quick when he comes up again.
  if (!m.up) {
    m.aimed = Math.min(m.aimed, 8);
    return;
  }
  fight(b, m);
}

/** On the last metres of an assault they shoot as they run. It hits nobody, but it keeps heads down. */
function fromTheHip(b: State, m: Man): void {
  const t = m.team;
  if (t.phase !== 'assault' || t.tries < 2 || b.tick < m.nextShot || m.mag <= 0 || m.house >= 0 || !INFANTRY.has(m.weapon.kind) || m.weapon.kind === 'mmg' || m.weapon.kind === 'sniper') return;
  const goal = t.order?.target;
  if (!goal || unseen(b, t)) return;
  const e = closest(b, m, 45);
  const at = e ?? goal;
  const d = Math.hypot(at.x - m.x, at.y - m.y);
  if (d < 6 || d > 45 || (e?.rests && b.tick - b.lastShotTick > 50)) return;
  const quick = m.weapon.kind === 'rifle' ? 45 : 16;
  m.nextShot = b.tick + quick + b.rngFire.int(0, quick);
  const wide = 0.6 + d * 0.07;
  const x = at.x + gauss(b.rngFire.next(), b.rngFire.next()) * wide;
  const y = at.y + gauss(b.rngFire.next(), b.rngFire.next()) * wide;
  const z = b.world.ground(x, y) + b.rngFire.range(0.5, 1.8);
  if (friendInWay(b, m, x, y, z) || (d > 12 && friendThere(b, m, x, y, 4))) return;
  shoot(b, m, x, y, z, Math.min(m.mag, burstOf(m, d)));
}

/** Fire along the hedge, or from behind. The bank in front of him is no use against that, and he lies as flat as he can. */
function raked(b: State, m: Man): boolean {
  const s = m.slot;
  const f = m.fireFrom;
  if (!s || !f || s.house >= 0 || (s.nx === 0 && s.ny === 0) || b.tick - m.lastNearMiss > 300) return false;
  return ((f.x - m.x) * s.nx + (f.y - m.y) * s.ny) / (Math.hypot(f.x - m.x, f.y - m.y) || 1) < 0.35;
}

/** Then he lies along the foot of the bank and not with his head in the roots. */
function along(b: State, m: Man): void {
  if (m.up || m.pose !== 'prone' || !m.inSlot || !m.slot || m.slot.h < 0.55 || !raked(b, m)) return;
  const way = Math.atan2(m.slot.ny, -m.slot.nx);
  m.heading = Math.cos(way - Math.atan2(m.fireFrom!.x - m.x, m.fireFrom!.y - m.y)) > 0 ? way : way + Math.PI;
}

/** Flat on the ground here, can those who shoot at him hit him? Behind a bank they cannot, however loud it is. */
export function sheltered(b: State, m: Man): boolean {
  const from = m.fireFrom ?? m.team.fireFrom;
  if (!from) return true;
  return b.world.clear(from.x, from.y, b.world.ground(from.x, from.y) + 1.4, m.x, m.y, m.z + 0.35, b.world.houseAt(from.x, from.y), m.house) < 0.08;
}

/** On the way. Most near misses are ignored, serious fire is not. */
function walkOn(b: State, m: Man): void {
  if (m.dash) {
    fromTheHip(b, m);
    return;
  }
  const o = m.team.order?.kind;
  const nerveOfSteel = 0.02 * m.level + 0.1 * m.nerve;
  const escape = m.team.order?.escape;
  const limit = escape ? 0.9 : (o === 'fast' || o === 'assault' ? 0.45 : o === 'sneak' || o === 'fallBack' ? 0.35 : 0.06) + nerveOfSteel;
  // A friend goes down beside him: nobody walks on as if nothing had happened.
  if (o === 'fallBack' && m.pinned > limit && sheltered(b, m)) {
    // On elbows and knees along the foot of the bank, away from here. When it is too much he presses himself flat for a second, but he does not go back to where he was.
    m.gait = 'crawl';
    if (m.pinned > 0.95) {
      m.pose = 'prone';
      m.up = false;
      m.busy = 8;
    }
    return;
  }
  const alarm = o !== 'fast' && o !== 'assault' && b.tick - m.team.lastHit < 12 && b.rngMen.chance(0.45);
  if (m.pinned > limit || alarm) {
    const next = m.way[0]!;
    const d = Math.hypot(next.x - m.x, next.y - m.y) || 1;
    m.halted = true;
    m.track = m.track >= 0 ? m.track : -1;
    if (!takeCover(b, m, 16, { x: (next.x - m.x) / d, y: (next.y - m.y) / d }, 0.2)) drop(b, m);
    return;
  }
  // Suddenly face to face: shoot first, walk later.
  if (m.gait !== 'run' && m.weapon.kind !== 'mortar' && !escape) {
    const e = closest(b, m, 45);
    if (e && b.rngMen.chance(0.35)) {
      m.halted = true;
      if (!takeCover(b, m, 6, null, 0.6)) drop(b, m);
    }
  }
}

function closest(b: State, m: Man, reach: number): Man | null {
  let best: Man | null = null;
  let bestD = reach;
  for (const e of b.men) {
    if (e.side === m.side || !fit(e) || e.inside || !visibleNow(b, e)) continue;
    const d = Math.hypot(e.x - m.x, e.y - m.y);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

/** Posture of a man who is not walking. */
function stand(b: State, m: Man): void {
  const t = m.team;
  const fighting = b.tick - t.lastFire < 300 || b.tick - t.lastFired < 200 || t.inFight;
  if (m.inSlot && m.slot) {
    const h = m.slot.h;
    m.pose = h > 1.02 && m.up ? 'stand' : (h > 0.55 && (m.up || !raked(b, m))) || m.slot.house >= 0 ? 'crouch' : 'prone';
  } else if (m.hole > 0.5) m.pose = 'crouch';
  else m.pose = fighting || t.order?.kind === 'ambush' || t.order?.kind === 'sneak' ? 'prone' : 'crouch';
  along(b, m);
  if (b.tick < m.duckUntil) {
    m.up = false;
    m.act = 'hide';
    return;
  }
  // Held down: up only for a moment, more often for brave men.
  if (m.pinned > 0.35) {
    const dare = (1 - m.pinned) * (0.35 + 0.5 * m.nerve);
    if (!m.up && !b.rngMen.chance(dare * 0.28)) {
      m.act = 'hide';
      return;
    }
    if (m.pinned > 0.8) {
      m.up = false;
      m.act = 'hide';
      return;
    }
    if (!m.up && m.pinned > 0.5) m.brave += 0.2;
  }
  if (liesLow(m) && b.rngMen.chance(0.9)) {
    m.up = false;
    m.act = 'hide';
    return;
  }
  // In an ambush only the leader and one more look out.
  if (t.holdFire && t.order?.kind === 'ambush') m.up = m.leads || m.id % 3 === 0;
  else m.up = true;
  m.act = 'idle';
  if (m.inSlot && !fighting && !m.rests) watchSector(b, m);
}

/** When nothing happens nobody stares at the same bush as his neighbour. The man on the left looks to the left, the one on the right to the right, and now and then the head turns. */
function watchSector(b: State, m: Man): void {
  const t = m.team;
  const s = m.slot!;
  const front = s.nx || s.ny ? Math.atan2(s.nx, s.ny) : t.facing;
  const right = clamp(((m.x - t.centre.x) * Math.cos(front) - (m.y - t.centre.y) * Math.sin(front)) / 9, -1, 1);
  const glance = (((Math.imul(m.id * 31 + ((b.tick + m.id * 17) / 90 | 0), 0x9e3779b1) >>> 8) & 0xff) / 255 - 0.5) * 0.55;
  // At a window he sees no further to the side than the wall lets him.
  const room = s.house >= 0 ? 0.5 : 1;
  m.heading += clamp(turnBetween(m.heading, front + (0.32 * right + glance) * room), -0.09, 0.09);
}

/** Setting up, reloading, changing weapon. True while his hands are full. */
function tendWeapon(b: State, m: Man): boolean {
  const w = m.weapon;
  if (!m.ready) {
    if (m.pinned > 0.7) return true;
    m.act = 'setup';
    m.busy = Math.max(1, Math.round(w.setupSeconds * 10 * (mate(m) ? 0.8 : 1.4)));
    m.then = () => {
      m.ready = true;
    };
    return true;
  }
  if (m.mag <= 0 || (m.mag < w.magazine * 0.4 && w.magazine > 5 && b.tick - m.team.lastFired > 150 && b.tick - m.lastNearMiss > 100)) {
    const have = m.team.ammo[w.id] ?? 0;
    if (have <= 0) {
      // Nobody throws a mortar or a gun away. More shells may come.
      if (m.mag > 0 || w.kind === 'mortar' || w.kind === 'atGun') return false;
      return changeWeapon(b, m);
    }
    m.act = 'reload';
    m.up = false;
    m.busy = Math.max(2, Math.round(w.reloadSeconds * 10 * (1 + 0.6 * m.pinned) * (w.magazine > 30 && mate(m) ? 0.65 : 1) * (1.15 - 0.06 * m.level)));
    const barrel = BARREL[w.id];
    if (barrel && m.hot >= barrel.rounds) {
      m.hot = 0;
      m.busy += Math.round(barrel.ticks * (1 + 0.6 * m.pinned) * (mate(m) ? 1 : 1.6));
      b.shout(m.team, m.id % 2 ? 'New barrel! Keep their heads down!' : 'The barrel glows. Ten seconds, and cover us!', 1, 400, 'barrel');
    }
    m.then = () => {
      const take = Math.min(w.magazine - m.mag, m.team.ammo[w.id] ?? 0);
      m.team.ammo[w.id] = (m.team.ammo[w.id] ?? 0) - take;
      m.mag += take;
      m.up = true;
    };
    return true;
  }
  return false;
}

/** Somebody who feeds the gun. */
const mate = (m: Man): boolean => m.team.men.some((o) => o !== m && able(o) && !o.way.length && (o.rec.role === 'loader' || o.rec.role === 'ammoBearer') && Math.hypot(o.x - m.x, o.y - m.y) < 5);

function changeWeapon(b: State, m: Man): boolean {
  const t = m.team;
  const usable = (id: string | undefined): boolean => !!id && !!weapons[id] && (t.ammo[id] ?? 0) > 0 && weapons[id]!.magazine > 1;
  let next = usable(m.rec.sidearm) && m.rec.sidearm !== m.weapon.id ? m.rec.sidearm! : '';
  // Or the rifle of a man who does not need it any more.
  if (!next) next = t.men.find((o) => !fit(o) && !o.taken && o.weapon !== m.weapon && usable(o.weapon.id) && Math.hypot(o.x - m.x, o.y - m.y) < 20)?.weapon.id ?? '';
  if (!next) {
    // One empty weapon is no news for the commander. A team that cannot shoot any more is.
    const empty = t.men.every((o) => !able(o) || (o.mag <= 0 && (t.ammo[o.weapon.id] ?? 0) <= 0));
    if (empty) b.shout(t, 'Out of ammunition! We cannot shoot any more', 3, 240, 'empty');
    else if (['lmg', 'mmg', 'autoRifle', 'sniper', 'rocket'].includes(m.weapon.kind)) b.shout(t, `No more ammunition for the ${gunName(m.weapon.name)}`, 2, 6000);
    m.up = b.tick % 100 < 30;
    m.act = m.up ? 'idle' : 'hide';
    return true;
  }
  m.busy = 25;
  m.act = 'reload';
  m.then = () => {
    m.weapon = weapons[next]!;
    m.mag = 0;
    m.ready = m.weapon.setupSeconds === 0;
  };
  return true;
}

// ---------------------------------------------------------------- shooting

const INFANTRY = new Set(['rifle', 'semiRifle', 'smg', 'autoRifle', 'lmg', 'mmg', 'pistol', 'sniper']);

/** The last man of a team does not draw the fire of a whole company on himself. Only the bravest fight on. */
const liesLow = (m: Man): boolean => m.team.lone && m.nerve < 0.5 && m.team.order?.kind !== 'fire';

function fight(b: State, m: Man): void {
  const t = m.team;
  if (rifleGrenade(b, m)) return;
  if (b.vehicles.length && (antiTank(b, m) || (m.weapon.kind === 'sniper' && atTheHatch(b, m)))) return;
  if (m.weapon.kind === 'rocket' || m.weapon.kind === 'atGun') {
    heavyFire(b, m);
    return;
  }
  if (!INFANTRY.has(m.weapon.kind)) return;
  const e = chooseTarget(b, m);
  const marksman = m.weapon.kind === 'sniper';
  // The second man of a sniper team watches. One burst of his would give them both away.
  const watcher = t.tpl.kind === 'sniper' && !marksman;
  if (watcher && (!e || Math.hypot(e.x - m.x, e.y - m.y) > 45)) {
    m.target = null;
    m.act = 'aim';
    return;
  }
  if (e) {
    const d = Math.hypot(e.x - m.x, e.y - m.y);
    // Nobody wakes a village with a shot at a sleeping man.
    if ((e.rests && b.tick - b.lastShotTick > 50 && t.order && t.order.kind !== 'fire') || (t.holdFire && !mayOpenFire(b, t, d)) || (d > 40 && liesLow(m))) {
      m.target = null;
      return;
    }
    if (tryGrenade(b, m, e.x, e.y, d, e.house)) return;
    if (m.target !== e) {
      m.target = e;
      m.aimed = 0;
      m.nextShot = Math.max(m.nextShot, b.tick + b.rngMen.int(3, 9 + Math.round(m.pinned * 20)));
    }
    m.heading += clamp(turnBetween(m.heading, Math.atan2(e.x - m.x, e.y - m.y)), -0.8, 0.8);
    m.act = b.tick - m.lastShot < 4 ? 'fire' : 'aim';
    m.aimed += 4;
    const steady = marksman ? 30 : d < 40 ? 4 : d < 120 ? 9 : 14;
    if (!m.up || b.tick < m.nextShot || m.aimed < steady) return;
    const top = topOf(b, e);
    const z = e.z + (e.inSlot && e.up ? top - 0.14 : e.pose === 'prone' ? 0.17 : top * 0.62);
    if (friendInWay(b, m, e.x, e.y, z) || (d > 35 && friendThere(b, m, e.x, e.y, m.weapon.roundsPerBurst > 2 ? 4 : 1.5))) {
      m.nextShot = b.tick + 5;
      return;
    }
    // Moving men are led badly, and a shape behind leaves is only a guess.
    const lead = b.tick - e.lastMoved < 5 ? (e.gait === 'run' ? 0.22 + 0.005 * d : 0.0018 * d) : 0;
    const vague = (1 - Math.min(1, m.sees * 1.25)) * Math.min(1.6, 0.35 + d / 110);
    const off = Math.hypot(lead, vague) * (b.tick - t.sprung < 40 ? 0.5 : 1);
    shoot(b, m, e.x + gauss(b.rngFire.next(), b.rngFire.next()) * off, e.y + gauss(b.rngFire.next(), b.rngFire.next()) * off, z + gauss(b.rngFire.next(), b.rngFire.next()) * vague * 0.3,
      Math.min(m.mag, burstOf(m, d)));
    // One shot, and then quite still until they have stopped looking.
    m.nextShot = b.tick + pause(b, m, marksman && d > 60 ? 1.7 : 1);
    duckBetween(b, m, d);
    return;
  }
  m.target = null;
  const f = t.fireAt;
  if (!f || t.holdFire || liesLow(m)) return;
  const d = Math.hypot(f.x - m.x, f.y - m.y);
  if (d > m.weapon.range.effective * 1.6 || (m.weapon.kind === 'smg' && d > 90) || m.weapon.kind === 'pistol') return;
  if (tryGrenade(b, m, f.x, f.y, d, b.world.houseAt(f.x, f.y))) return;
  m.heading += clamp(turnBetween(m.heading, Math.atan2(f.x - m.x, f.y - m.y)), -0.8, 0.8);
  m.act = b.tick - m.lastShot < 4 ? 'fire' : 'aim';
  m.aimed += 4;
  if (!m.up || b.tick < m.nextShot) return;
  const a = b.rngFire.range(0, Math.PI * 2);
  const r = Math.sqrt(b.rngFire.next()) * f.spread;
  const side = f.wide ? pieceOf(b, m, f.wide) : 0;
  let x = clamp(f.x + Math.sin(a) * r + side * (f.ax ?? 0), 0.5, b.world.W - 0.5);
  let y = clamp(f.y + Math.cos(a) * r + side * (f.ay ?? 0), 0.5, b.world.H - 0.5);
  let z = f.z + b.world.ground(x, y) - b.world.ground(f.x, f.y) + b.rngFire.range(-0.45, 0.15);
  if (!reaches(b, m, f.x, f.y, f.z)) {
    m.nextShot = b.tick + 12;
    return;
  }
  if (friendInWay(b, m, x, y, z) || friendThere(b, m, x, y, 9)) {
    const p = shiftFire(b, m, f, d);
    if (!p) {
      m.nextShot = b.tick + 12;
      return;
    }
    t.shifted = b.tick;
    ({ x, y, z } = p);
  }
  shoot(b, m, x, y, z, Math.min(m.mag, burstOf(m, d)));
  const gun = m.weapon.kind === 'lmg' || m.weapon.kind === 'mmg' || m.weapon.kind === 'autoRifle';
  m.nextShot = b.tick + pause(b, m, t.rapid ? (gun ? 0.62 : 0.75) : t.order?.kind === 'fire' ? (gun ? 0.9 : 1.2) : gun ? 1.25 : 2.2);
  duckBetween(b, m, d);
}

/** Each man has his own piece of the hedge, from left to right as they lie. The machine gun walks along all of it. */
function pieceOf(b: State, m: Man, wide: number): number {
  if (m.weapon.kind === 'lmg' || m.weapon.kind === 'mmg') {
    const u = b.rngFire.range(-1, 1);
    return Math.sign(u) * Math.abs(u) ** 1.5 * wide * 1.1;
  }
  const f = m.team.fireAt!;
  const along = (o: Man): number => o.x * (f.ax ?? 0) + o.y * (f.ay ?? 0);
  let n = 0;
  let before = 0;
  for (const o of m.team.men) {
    if (!able(o)) continue;
    n++;
    if (o !== m && (along(o) < along(m) || (along(o) === along(m) && o.id < m.id))) before++;
  }
  // Closer together in the middle, where the enemy is most likely and where friends go in.
  const u = clamp((2 * (before + 0.5 + b.rngFire.range(-0.75, 0.75))) / Math.max(1, n) - 1, -1.1, 1.1);
  return Math.sign(u) * Math.abs(u) ** 1.5 * wide * 1.1;
}

/** Up, shoot, down. While bullets come in, nobody keeps his head over the bank longer than the shot takes. A machine gunner stays at his gun longer. */
function duckBetween(b: State, m: Man, d: number): void {
  if (!m.inSlot || m.slot!.h < 0.5 || b.tick - m.team.lastFire > 80 || d < 25) return;
  const gun = m.weapon.kind === 'lmg' || m.weapon.kind === 'mmg' || m.weapon.kind === 'autoRifle';
  if (gun && b.rngMen.chance(0.85)) return;
  m.duckUntil = Math.max(m.duckUntil, Math.max(b.tick + 6, m.nextShot - 5));
}

/** Our own men are already where the bullets would go. */
function friendThere(b: State, m: Man, x: number, y: number, room: number): boolean {
  for (const f of b.men) if (f.side === m.side && f !== m && Math.abs(f.x - x) < room && Math.abs(f.y - y) < room && fit(f) && !f.inside && f.mood !== 'surrendered') return true;
  return false;
}

/** Friends have run into the line of fire. The fire moves on along the hedge beside them, so that nobody there lifts his head either. */
function shiftFire(b: State, m: Man, f: { x: number; y: number; z: number }, d: number): { x: number; y: number; z: number } | null {
  const w = b.world;
  const nx = (f.y - m.y) / d;
  const ny = -(f.x - m.x) / d;
  const above = f.z - w.ground(f.x, f.y);
  const first = b.rngFire.next() < 0.5 ? 1 : -1;
  for (const off of [6, 12, 19, 27]) {
    for (const side of [first, -first]) {
      const x = f.x + nx * off * side + b.rngFire.range(-2, 2);
      const y = f.y + ny * off * side + b.rngFire.range(-2, 2);
      if (x < 1 || y < 1 || x > w.W - 1 || y > w.H - 1) continue;
      const z = w.ground(x, y) + above;
      if (!friendInWay(b, m, x, y, z) && !friendThere(b, m, x, y, 9) && reaches(b, m, x, y, z)) return { x, y, z };
    }
  }
  return null;
}

/** A sniper waits for the head in the hatch. After that shot it is shut, whether he hits or not. */
function atTheHatch(b: State, m: Man): boolean {
  const t = m.team;
  if (t.holdFire || m.mag <= 0) return false;
  for (const v of b.vehicles) {
    if (v.team.side === m.side || v.known < 1 || b.tick - v.knownAt > 40 || v.def.kind === 'halftrack') continue;
    const d = Math.hypot(v.x - m.x, v.y - m.y);
    const out = d > 40 && d < 350 ? headOut(b, v) : null;
    if (!out || b.world.clear(m.x, m.y, m.z + eyeOf(b, m), v.x, v.y, v.z + v.def.size.height + 0.2, m.house, -1) < 0.3) continue;
    m.heading += clamp(turnBetween(m.heading, Math.atan2(v.x - m.x, v.y - m.y)), -0.8, 0.8);
    m.act = 'aim';
    m.aimed += 4;
    if (!m.up || b.tick < m.nextShot || m.aimed < 34) return true;
    shoot(b, m, v.x, v.y, v.z + v.def.size.height + 0.25, 1);
    m.nextShot = b.tick + pause(b, m, 1.4);
    m.aimed = 0;
    v.team.lastFire = b.tick;
    shutHatch(b, v, m, out, clamp(0.62 - d / 650, 0.12, 0.6) * (0.55 + 0.6 * m.rec.traits.aim) * (Math.abs(v.speed) > 0.5 ? 0.5 : 1));
    return true;
  }
  return false;
}

const hitsTanks = (m: Man): boolean => m.weapon.kind === 'rocket' || m.weapon.kind === 'atGun' || (m.weapon.kind === 'rifle' && m.weapon.penetration.length > 0);

/** A tank in reach: the bazooka, the gun, or any brave man with a Panzerfaust. */
export function antiTank(b: State, m: Man): boolean {
  const own = hitsTanks(m);
  const t = m.team;
  const close = kits[t.tpl.nation].closeTank;
  const faust = !own && close !== null && (t.ammo[close] ?? 0) > 0 && m.pinned < 0.4 && (m.rec.traits.initiative > 0.45 || m.level > 1);
  if (!own && !faust) return false;
  const w = own ? m.weapon : weapons[close!]!;
  const reach = w.kind === 'atGun' ? Math.min(b.sightRange, w.range.max) : w.range.effective * 1.25;
  let best = null;
  let top = Infinity;
  for (const v of b.vehicles) {
    if (v.team.side === m.side || (v.state !== 'ok' && v.state !== 'immobilised' && v.state !== 'gunDisabled') || v.known < 1 || b.tick - v.knownAt > 40) continue;
    const d = Math.hypot(v.x - m.x, v.y - m.y);
    if (d > reach || d < w.range.min || d > top) continue;
    if (b.world.clear(m.x, m.y, m.z + eyeOf(b, m), v.x, v.y, v.z + v.def.size.height * 0.7, m.house, -1) < 0.06) continue;
    top = d;
    best = v;
  }
  if (!best) return false;
  if (t.holdFire && top > Math.min(t.openFireAt, reach)) return true;
  m.heading += clamp(turnBetween(m.heading, Math.atan2(best.x - m.x, best.y - m.y)), -0.8, 0.8);
  m.act = b.tick - m.lastShot < 4 ? 'fire' : 'aim';
  m.aimed += 4;
  if (!m.up || b.tick < m.nextShot || m.aimed < (w.kind === 'atGun' ? 36 : 26) - m.level * 3 || (own && m.mag <= 0)) return true;
  const mils = (w.kind === 'atGun' ? 1.6 : 15) * (1.4 - 0.6 * m.rec.traits.aim) * (1 + 2 * m.pinned) * (Math.abs(best.speed) > 0.5 ? 1.5 : 1);
  const from = { x: m.x, y: m.y, z: m.z + eyeOf(b, m), house: m.house };
  const to = { x: best.x, y: best.y, z: best.z + best.def.size.height * 0.5 };
  if (!clearOfMuzzle(b, from, to) || ownInDanger(b, m.side, from, to, 0, null, best, m)) return true;
  if (own) m.mag--;
  else t.ammo[close!]!--;
  t.holdFire = false;
  m.nextShot = b.tick + pause(b, m, 1);
  m.aimed = 0;
  fireShell(b, m, from, to, w, mils, 'ap', null);
  if (w.kind === 'rocket') b.shout(t, `${w.name} fired at a ${best.def.name}`, 1, 5);
  return true;
}

/** Guns and rockets against men and walls. Rockets only on order, because there are so few. */
function heavyFire(b: State, m: Man): void {
  const t = m.team;
  const w = m.weapon;
  const e = w.kind === 'atGun' && !t.holdFire ? chooseTarget(b, m) : null;
  const f = e ? { x: e.x, y: e.y, z: e.z + 0.7 } : t.fireAt && (w.kind === 'atGun' || t.order?.kind === 'fire' || t.order?.kind === 'assault') ? t.fireAt : null;
  if (!f || t.holdFire) return;
  const d = Math.hypot(f.x - m.x, f.y - m.y);
  if (d < w.range.min + 8 || d > (w.kind === 'atGun' ? 700 : w.range.effective * 1.8)) return;
  m.heading += clamp(turnBetween(m.heading, Math.atan2(f.x - m.x, f.y - m.y)), -0.8, 0.8);
  m.act = 'aim';
  m.aimed += 4;
  if (!m.up || b.tick < m.nextShot || m.aimed < 26 || m.mag <= 0) return;
  const from = { x: m.x, y: m.y, z: m.z + eyeOf(b, m), house: m.house };
  const at = layShell(b, m.side, from, f);
  if (!clearOfMuzzle(b, from, at) || ownInDanger(b, m.side, from, at, w.kind === 'atGun' ? 13 : 8, null, null, m)) {
    m.nextShot = b.tick + 20;
    return;
  }
  if (d > 40 && b.world.fly(from.x, from.y, from.z, (at.x - m.x) / d, (at.y - m.y) / d, (at.z - from.z) / d, d, m.house, 1) < d - 25) {
    m.nextShot = b.tick + 60;
    if (t.order?.kind === 'fire') b.shout(t, `${inTheWay(b)} is in the way. From here no shell gets there`, 1, 900, 'in the way');
    return;
  }
  m.mag--;
  m.nextShot = b.tick + pause(b, m, 1.2);
  m.aimed = 8;
  fireShell(b, m, from, at, w, (w.kind === 'atGun' ? 2.2 : 16) * (1.4 - 0.6 * m.rec.traits.aim) * (1 + 2 * m.pinned), 'he', null);
}

function burstOf(m: Man, d: number): number {
  const w = m.weapon;
  return w.roundsPerBurst === 1 ? 1 : d < 60 ? Math.ceil(w.roundsPerBurst * 1.3) : w.roundsPerBurst;
}

/** Ticks until the next shot. Fear, tiredness and an empty pouch slow a man down. */
function pause(b: State, m: Man, calm: number): number {
  const left = (m.team.ammo[m.weapon.id] ?? 0) / Math.max(1, m.team.start[m.weapon.id] ?? 1);
  const save = left < 0.12 ? 2.2 : left < 0.3 ? 1.5 : 1;
  return Math.round((600 / m.weapon.practicalRate) * b.rngFire.range(0.6, 1.4) * calm * save * (1 + 2.4 * m.pinned) * (1 + 0.4 * m.tired) * (1.18 - 0.07 * m.level));
}

function mayOpenFire(b: State, t: Team, d: number): boolean {
  if (d <= t.openFireAt) {
    t.holdFire = false;
    // Everybody has had his man in the sights for a while. They come up together.
    t.sprung = b.tick;
    for (const m of t.men) {
      if (!able(m) || m.way.length || m.rests) continue;
      m.up = true;
      m.duckUntil = 0;
      m.aimed = Math.max(m.aimed, 18);
      m.nextShot = Math.min(m.nextShot, b.tick + (m.id % 5));
    }
    b.shout(t, t.order?.kind === 'sneak' ? 'They are right in front of us! Fire' : 'Ambush! Open fire', 2, 60);
    return true;
  }
  return false;
}

/** Can his bullets get there at all? */
export function reaches(b: State, m: Man, x: number, y: number, z: number): boolean {
  const d = Math.hypot(x - m.x, y - m.y) || 1;
  const eye = m.z + eyeOf(b, m) - 0.04;
  return b.world.fly(m.x, m.y, eye, (x - m.x) / d, (y - m.y) / d, (z - eye) / d, d, m.house, 1) > d - 3.2;
}

export const canSee = lineTo;

/** Guns, mortars, tank hunters and the command have better things to do than to shoot at riflemen far away and be found for it. */
export function staysHidden(b: State, t: Team): boolean {
  const k = t.tpl.kind;
  return (k === 'gun' || k === 'antiTank' || k === 'mortar' || k === 'companyHq' || k === 'scout') && t.order?.kind !== 'fire' && b.tick - t.lastFire > 300;
}

/**
 * A squad that nobody has found yet does not give itself away with a burst across half a kilometre. It lets them come. At Khilki one did, on a whole company with tanks, and two minutes later the mortars had it.
 * The heavy machine guns are there for such distances, and whoever is told to fire does.
 */
export function letsThemCome(b: State, t: Team): boolean {
  const k = t.tpl.kind;
  return (k === 'rifle' || k === 'engineer' || k === 'platoonHq') && t.phase === 'rest' && t.order?.kind !== 'fire' && b.tick - t.lastFire > 900 && b.tick - t.lastHit > 900;
}
/** Metres. From here on a light machine gun and ten rifles really hold somebody up. */
const COME = 280;

function chooseTarget(b: State, m: Man): Man | null {
  const other = enemyOf(m.side);
  const t = m.team;
  const w = m.weapon;
  const far = Math.min(b.sightRange, w.kind === 'smg' ? 105 : w.kind === 'pistol' ? 40 : w.range.effective * 1.5);
  const limit = Math.min(t.order?.kind === 'hold' && t.order.openFireAt ? Math.min(far, t.order.openFireAt) : far, staysHidden(b, t) ? 120 : Infinity);
  const waits = letsThemCome(b, t);
  let farOff = false;
  const found: { e: Man; v: number }[] = [];
  const ammoLow = (t.ammo[w.id] ?? 0) < (t.start[w.id] ?? 0) * 0.25;
  for (const e of b.men) {
    if (e.side !== other || !fit(e) || e.inside || !visibleNow(b, e)) continue;
    const d = Math.hypot(e.x - m.x, e.y - m.y);
    // He is fetching a wounded man. They let him.
    if (d > limit || (e.errand?.spared && m.target !== e)) continue;
    const p = hitChance(b, m, e, Math.max(3, d));
    if (p * w.roundsPerBurst < (ammoLow ? 0.05 : 0.012) && b.tick - t.lastFire > 100 && t.order?.kind !== 'fire') continue;
    // A marksman waits for a shot that is worth being found for.
    if (w.kind === 'sniper' && p < 0.14 && d > 60 && t.order?.kind !== 'fire') continue;
    if (waits && d > COME) {
      farOff ||= !e.rests;
      continue;
    }
    let v = p * (1 + 40 / (d + 20));
    if (b.tick - e.lastShot < 80) v *= 1.5;
    if (e.weapon.kind === 'lmg' || e.weapon.kind === 'mmg') v *= 1.5;
    if (w.kind === 'sniper' && (e.leads || e.weapon.kind === 'mmg' || e.weapon.kind === 'lmg')) v *= e.leads && d < 400 ? 3 : 2;
    if (e.mood === 'fleeing') v *= 0.4;
    if (e.pinned > 0.7 && !e.up) v *= 0.5;
    if (m.target === e) v *= 1.6;
    if (t.fireAt && Math.hypot(e.x - t.fireAt.x, e.y - t.fireAt.y) < 15) v *= 2;
    if (m.inSlot && m.slot && (m.slot.nx || m.slot.ny) && (m.slot.nx * (e.x - m.x) + m.slot.ny * (e.y - m.y)) / d < -0.1) v *= 0.4;
    found.push({ e, v });
  }
  // Once is enough. The others see that nobody shoots.
  if (farOff && !found.length && !t.holdFire && b.tick > 100 && b.tick - b.lastShotTick > 300 && !b.teams.some((o) => o.side === t.side && b.tick - (o.told['farOff'] ?? -9999) < 6000)) b.shout(t, b.setup.attacker === t.side ? 'Somebody over there, a long way off. We keep quiet, or they know where we are' : 'There they are, a long way off yet. We let them come', 1, 600, 'farOff');
  found.sort((p, q) => q.v - p.v);
  for (let i = 0; i < Math.min(3, found.length); i++) {
    const e = found[i]!.e;
    m.sees = canSee(b, m, e);
    if (m.sees > 0.05 && !(i + 1 < found.length && friendInWay(b, m, e.x, e.y, e.z + topOf(b, e) * 0.62))) return e;
  }
  return null;
}

function tryGrenade(b: State, m: Man, x: number, y: number, d: number, house: number): boolean {
  if (d < 6 || d > 30 || m.pinned > 0.55 || !m.up) return false;
  const id = kits[m.team.tpl.nation].grenade;
  if ((m.team.ammo[id] ?? 0) <= 0) return false;
  if (!b.rngMen.chance(m.team.order?.kind === 'assault' ? 0.12 : 0.05)) return false;
  if (house >= 0 && d > 13) return false;
  for (const f of b.men) if (f.side === m.side && fit(f) && Math.hypot(f.x - x, f.y - y) < 9) return false;
  // Into a window: not every throw goes in.
  let tx = x;
  let ty = y;
  if (house >= 0 && b.rngFire.chance(0.4)) {
    tx = m.x + (x - m.x) * 0.8;
    ty = m.y + (y - m.y) * 0.8;
  }
  m.team.ammo[id]!--;
  m.act = 'throw';
  m.busy = 14;
  m.then = () => throwGrenade(b, m, id, tx, ty);
  return true;
}

/** One rifleman of the team has the launcher. Lobbed over a hedge it reaches where bullets do not. */
function rifleGrenade(b: State, m: Man): boolean {
  const t = m.team;
  const id = (t.ammo['m9a1'] ?? 0) > 0 ? 'm9a1' : (t.ammo['gewehrgranate'] ?? 0) > 0 ? 'gewehrgranate' : '';
  if (!id || t.holdFire || m.leads || m.house >= 0 || !m.up || m.pinned > 0.4 || m.mag <= 0 || (m.weapon.kind !== 'semiRifle' && m.weapon.kind !== 'rifle')) return false;
  if (b.tick - (t.told['launcher'] ?? -9999) < 130) return false;
  // Always the same man, as long as he can.
  if (t.men.find((x) => able(x) && !x.leads && (x.weapon.kind === 'semiRifle' || x.weapon.kind === 'rifle') && x.rec.role === 'rifleman') !== m) return false;
  const w = weapons[id]!;
  // A place we shoot at anyway, or somebody behind cover.
  const at = t.fireAt ?? (m.target?.inSlot ? m.target : null);
  if (!at) return false;
  const d = Math.hypot(at.x - m.x, at.y - m.y);
  if (d < 35 || d > w.range.max * 0.75 || b.world.houseAt(at.x, at.y) >= 0) return false;
  if (b.men.some((f) => f.side === m.side && fit(f) && Math.hypot(f.x - at.x, f.y - at.y) < 14)) return false;
  t.told['launcher'] = b.tick;
  t.ammo[id]!--;
  m.act = 'aim';
  m.busy = 22;
  const goal = { x: at.x, y: at.y };
  m.then = () => launchGrenade(b, m, id, goal.x, goal.y);
  return true;
}

// ---------------------------------------------------------------- running away

function run(b: State, m: Man): void {
  if (m.way.length) {
    m.gait = m.tired > 0.85 ? 'walk' : 'run';
    return;
  }
  const w = b.world;
  if (b.tick - m.moodSince > 20 && (m.x < 3 || m.y < 3 || m.x > w.W - 3 || m.y > w.H - 3)) {
    leaveSlot(m);
    m.gone = true;
    return;
  }
  const home = homeOf(b, m.side);
  const f = threatFrom(b, m);
  let best: Vec2 | null = null;
  let top = -Infinity;
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + b.rngMen.range(-0.2, 0.2);
    const d = b.rngMen.range(35, 75);
    const x = clamp(m.x + Math.sin(a) * d, 1, w.W - 1);
    const y = clamp(m.y + Math.cos(a) * d, 1, w.H - 1);
    const v = -(Math.sin(a) * f.x + Math.cos(a) * f.y) * 1.2 - dangerAt(b, m.side, x, y) * 2 -
      (Math.hypot(home.x - x, home.y - y) - Math.hypot(home.x - m.x, home.y - m.y)) / 60 + (w.lee[w.index(x, y)] ? 0.8 : 0);
    if (v > top) {
      top = v;
      best = { x, y };
    }
  }
  if (b.tick - m.lastNearMiss > 200 && dangerAt(b, m.side, m.x, m.y) < 0.1 && b.tick - m.moodSince > 250) {
    // Far enough. He crawls behind something, and perhaps comes back to his senses there.
    if (m.inSlot || (w.lee[w.index(m.x, m.y)] && b.tick - m.lastCover < 300)) {
      m.pose = 'crouch';
      m.act = 'hide';
      return;
    }
    m.lastCover = b.tick;
    if (takeCover(b, m, 45, null, -9)) return;
  }
  leaveSlot(m);
  m.track = -1;
  if (best) send(b, m, best.x, best.y, 0, 'run', 15000);
}

/** Where this side came from, at the edge of the map. */
export function homeOf(b: State, side: Man['side']): Vec2 {
  return b.home[side] ?? (b.home[side] = findHome(b, side));
}

function findHome(b: State, side: Man['side']): Vec2 {
  const given = b.map.zones.find((z) => z.home && z.role === (b.setup.attacker === side ? 'attacker' : 'defender'))?.home;
  if (given) return { ...given };
  const W = b.world.W;
  const H = b.world.H;
  const mid = { x: W / 2, y: H / 2 };
  const middleOf = (s: Man['side']): Vec2 | null => {
    const role = b.setup.attacker === s ? 'attacker' : 'defender';
    const p = b.map.zones.find((z) => z.role === role)?.outline ?? [];
    return p.length ? { x: p.reduce((a, q) => a + q.x, 0) / p.length, y: p.reduce((a, q) => a + q.y, 0) / p.length } : null;
  };
  const own = middleOf(side) ?? mid;
  const foe = middleOf(enemyOf(side)) ?? mid;
  let dx = own.x - foe.x;
  let dy = own.y - foe.y;
  if (Math.hypot(dx, dy) < Math.min(W, H) * 0.08) {
    // The start areas say nothing, so look at where the men stand.
    for (const t of b.teams) {
      if (!t.men.length || (t.centre.x === 0 && t.centre.y === 0)) continue;
      const sign = t.side === side ? 1 : -1;
      const n = b.teams.filter((o) => o.side === t.side).length;
      dx += (sign * t.centre.x) / n;
      dy += (sign * t.centre.y) / n;
    }
  }
  const d = Math.hypot(dx, dy);
  if (d < 1) return { x: mid.x, y: side === 'allied' ? 0 : H };
  return { x: clamp(own.x + (dx / d) * (W + H), 0, W), y: clamp(own.y + (dy / d) * (W + H), 0, H) };
}

/** Where a crew without its tank, or a team that has had enough, goes: home, by the least dangerous way. */
export function nearestSafe(b: State, t: Team): Vec2 {
  const home = homeOf(b, t.side);
  const d = Math.hypot(home.x - t.centre.x, home.y - t.centre.y) || 1;
  const far = Math.min(d, 140);
  return b.nav.free({ x: t.centre.x + ((home.x - t.centre.x) / d) * far, y: t.centre.y + ((home.y - t.centre.y) / d) * far }) ?? home;
}
