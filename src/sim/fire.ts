import type { LineKind, WeaponDef } from '../shared/index.ts';
import { clamp } from '../shared/index.ts';
import { sparks } from './burning.ts';
import { spreadMils, weapons } from './data/weapons.ts';
import { hearCry, hearShot } from './see.ts';
import { cameFrom } from './whisper.ts';
import type { Man, Shell, State, Team } from './state.ts';
import { able, bodyArea, drives, eyeOf, fit, topOf } from './state.ts';
import { shockFriends, shake } from './nerve.ts';
import { strikeVehicle, vehicleNearLine } from './vehicles.ts';
import { drowsy, noise } from './watch.ts';

/** Everything that flies: bullets, grenades, shells and fragments, and what they do to men. */

/** A calm man on the range is not a frightened man in a hedge. [play] Tuned so that long-range fire mostly pins. */
const COMBAT = 2.2;

/** Spread of this man's fire in thousandths of the distance, right now. */
export function spreadOf(b: State, m: Man, w: WeaponDef): number {
  const skill = 1.45 - 0.7 * m.rec.traits.aim - 0.08 * m.level;
  const rest = (m.inSlot && m.slot && m.slot.h > 0.5) || m.hole > 0 || m.pose === 'prone' ? 1 : m.pose === 'crouch' ? 1.2 : 1.5;
  const mood = m.mood === 'shaken' ? 1.35 : 1;
  const hurry = m.aimed < 8 ? 1.5 : m.aimed < 18 ? 1.15 : 1;
  const mounted = !m.ready && w.setupSeconds > 3 ? 2 : 1;
  return spreadMils[w.kind] * COMBAT * Math.max(0.6, skill) * rest * mood * hurry * mounted * (1 + 2.8 * m.pinned) * (1 + 0.6 * m.tired) * (m.hurt ? 1.35 : 1) *
    (b.lightAt(m.x, m.y) < 0.4 ? 1.5 : 1) * (b.tick - m.team.sprung < 40 ? 0.6 : 1) * drowsy(b, m.team);
}

/** Rough chance that one aimed bullet hits this man. Used to choose targets and to decide if firing is worth it. */
export function hitChance(b: State, m: Man, e: Man, d: number): number {
  const s = (spreadOf(b, m, m.weapon) * d) / 1000 + (b.tick - e.lastMoved < 5 ? (e.gait === 'run' ? 0.5 : 0.2) * (d / 150) : 0);
  const wide = Math.min(1, 0.4 / Math.max(0.05, s));
  const tall = Math.min(1, (0.8 * Math.sqrt(bodyArea(e))) / Math.max(0.05, s));
  return wide * tall * (e.pose === 'prone' && !e.inSlot ? 1 - b.world.fold(e.x, e.y) : 1);
}

/** Is a friend in the way of a shot at this point? */
export function friendInWay(b: State, m: Man, x: number, y: number, z: number): boolean {
  // A burst scatters more, and what misses flies on behind the target.
  // In the dark, frightened or in a hurry he scatters more than he believes, and those who lie behind a gun have learned to leave room.
  const usual = m.weapon.kind === 'smg' ? 0.05 : m.weapon.roundsPerBurst > 2 ? 0.026 : 0.012;
  return friendOnLine(b, m.side, m.x, m.y, m.z + eyeOf(b, m), x, y, z, Math.max(usual, Math.min(0.06, 0.0016 * spreadOf(b, m, m.weapon))), m, null, 120);
}

/** Does a flat shot from one point to another go through one of our own men, or a prisoner? grow: how fast the shots of this weapon scatter. */
export function friendOnLine(b: State, side: Man['side'], ax: number, ay: number, az: number, x: number, y: number, z: number, grow: number, by: Man | null, from: Man['rides'] = null, beyond = -1): boolean {
  const dx = x - ax;
  const dy = y - ay;
  const d = Math.hypot(dx, dy);
  if (d < 1) return false;
  for (const f of b.men) {
    // Nor through a man with his hands up.
    // Not even through one of his own who has given himself up.
    const spared = !f.gone && (f.health === 'fit' || f.health === 'wounded') && (f.side === side || f.mood === 'surrendered');
    if (!spared || f === by || f.inside || (from && f.rides === from)) continue;
    const s = ((f.x - ax) * dx + (f.y - ay) * dy) / d;
    if (s < 1 || s > d + beyond) continue;
    const off = Math.abs((f.x - ax) * dy - (f.y - ay) * dx) / d;
    // Somebody who runs is not where he was when the shot breaks. Give him another step.
    // And nobody shoots close past the ear of the man a few steps ahead.
    if (off > 0.5 + Math.max(s * grow, Math.min(s, 12) * 0.14) + (f.way.length ? 0.6 : 0)) continue;
    const at = az + ((z - az) * s) / d;
    // Over their heads only with room to spare: what scatters to the sides falls short as well.
    if (at > f.z + topOf(b, f) + 0.35 + s * grow * 0.8 || at < f.z - 0.3) continue;
    // What misses flies on, a hundred metres and more, unless something stops it.
    if (s < d + 15 || b.world.clear(ax, ay, az, f.x, f.y, f.z + topOf(b, f) * 0.7, by?.house ?? -1, f.house) > 0.05) return true;
  }
  // Nor against the steel of one of our own. It does not hurt him, but he shuts his hatches and sees nothing.
  for (const v of b.vehicles) {
    if (v.team.side !== side || v === from || !drives(v.team)) continue;
    const s = ((v.x - ax) * dx + (v.y - ay) * dy) / d;
    if (s < 2 || s > d + Math.min(beyond, 20)) continue;
    // From the side it is longer than from behind.
    const turn = v.heading - Math.atan2(dx, dy);
    const half = (v.def.size.width * Math.abs(Math.cos(turn)) + v.def.size.length * Math.abs(Math.sin(turn))) / 2;
    if (Math.abs((v.x - ax) * dy - (v.y - ay) * dx) / d > half + 0.3 + s * grow + Math.min(2, Math.abs(v.speed) * 0.8) || az + ((z - az) * s) / d > v.z + v.def.size.height + 0.3 + s * grow * 0.8) continue;
    return true;
  }
  return false;
}

/** One pull of the trigger: a single round or a burst. */
export function shoot(b: State, m: Man, x: number, y: number, z: number, rounds: number): void {
  const w = m.weapon;
  const spread = spreadOf(b, m, w) / 1000;
  const eye = m.z + eyeOf(b, m) - 0.04;
  const d0 = Math.max(1, Math.hypot(x - m.x, y - m.y));
  const rng = b.rngFire;
  // The whole burst starts a little off, the single rounds scatter around that.
  const gunTurn = gauss(rng.next(), rng.next()) * spread * 0.75;
  const gunRise = gauss(rng.next(), rng.next()) * spread * 0.75;
  const heading = Math.atan2(x - m.x, y - m.y) + gunTurn;
  const slope = (z - eye) / d0 + gunRise;
  let anyHit = false;
  let last = { x, y, z };
  for (let i = 0; i < rounds; i++) {
    const a = heading + gauss(rng.next(), rng.next()) * spread * 0.7;
    const s = slope + gauss(rng.next(), rng.next()) * spread * 0.7;
    const end = bullet(b, m, m.x, m.y, eye, Math.sin(a), Math.cos(a), s, Math.min(w.range.max, d0 + 220), m.house, w.suppression, w);
    if (end.hit) anyHit = true;
    last = end;
  }
  m.mag -= rounds;
  m.shots += rounds;
  m.lastShot = b.tick;
  m.aimX = x;
  m.aimY = y;
  m.hot += rounds;
  m.team.lastFired = b.tick;
  b.lastShotTick = b.tick;
  hearShot(b, m, m.team, m.x, m.y, eye, w.kind, m.house);
  b.tell({
    type: 'shot', at: { x: m.x, y: m.y }, weapon: w.id, from: { x: m.x, y: m.y }, to: { x: last.x, y: last.y }, fromLift: eye - b.world.ground(m.x, m.y),
    toLift: Math.max(0, last.z - b.world.ground(last.x, last.y)), hit: anyHit, shooter: m.rec.id,
  }, undefined, m);
}

interface End { x: number; y: number; z: number; hit: boolean }

/** One bullet through the world. Everybody close to its path notices. */
export function bullet(b: State, by: Man | null, ax: number, ay: number, az: number, ux: number, uy: number, slope: number, max: number, house: number,
  fright: number, w: WeaponDef | null): End {
  let stop = b.world.fly(ax, ay, az, ux, uy, slope, max, house, b.rngFire.next());
  let struck: Man | null = null;
  const near: { m: Man; s: number; miss: number }[] = [];
  for (const e of b.men) {
    if (e === by || e.gone || e.inside || e.health === 'dead') continue;
    const px = e.x - ax;
    const py = e.y - ay;
    const s = px * ux + py * uy;
    if (s < 0.3 || s > stop + 2.5) continue;
    const off = Math.abs(px * uy - py * ux);
    if (off > 8) continue;
    const z = az + slope * Math.min(s, stop) - e.z;
    // From the edge of his hole they look down on him. Nothing covers him any more.
    const upon = s < 4 && by !== null;
    const top = upon ? Math.max(0.9, topOf(b, e)) : topOf(b, e);
    if (off < 0.25 && s < stop && z < top && z > (upon ? -0.6 : 0) && (!struck || s < stop) && (upon || (overTheRim(b, e, ux, uy, slope, z) && !luckyFold(b, e))) && !((e.side === by?.side || e.mood === 'surrendered') && s < 4)) {
      struck = e;
      stop = s;
    }
    const high = z > top ? z - top : 0;
    const miss = Math.hypot(off, high);
    if (miss < 8) near.push({ m: e, s, miss });
  }
  if (b.vehicles.length) {
    const v = vehicleNearLine(b, ax, ay, az, ux, uy, slope, stop, by?.team.vehicle ?? null);
    if (v) {
      stop = v.s;
      struck = null;
      if (w) strikeVehicle(b, v.v, by, w, Math.atan2(ux, uy), v.s, v.high);
    }
  }
  for (const n of near) {
    if (n.s > stop + 2.5 || n.m === struck) continue;
    // They know the sound of their own rifles. Heads go down when it is very close, but nobody shoots back or runs for cover.
    if (by && n.m.side === by.side) {
      if (n.miss < 2.5 && fit(n.m)) {
        n.m.pinned = Math.min(1, n.m.pinned + 0.07 * fright * (1 - n.miss / 2.5));
        if (n.miss < 0.6 && n.s > 15 && !n.m.inside) b.shout(n.m.team, 'That is our own fire! It goes right past our ears', 1, 600, 'own fire');
      }
      continue;
    }
    // It strikes the wall outside: loud, but a wall is a wall.
    const wall = n.m.house >= 0 && n.m.house !== house && stop < n.s - 0.15 ? 0.45 : 1;
    frighten(b, n.m, 0.24 * fright * wall * (1 - n.miss / 8) ** 2.6, ax, ay);
  }
  if (struck) wound(b, struck, by, ax, ay, bodyArea(struck) < 0.2, w?.id);
  return { x: ax + ux * stop, y: ay + uy * stop, z: az + slope * stop, hit: struck !== null };
}

/** Into a hole in the ground a bullet only comes over its edge. What flies lower strikes the earth in front of him. */
function overTheRim(b: State, e: Man, ux: number, uy: number, slope: number, z: number): boolean {
  if (e.hole <= 0.1) return true;
  const w = b.world;
  const x = clamp(e.x - ux * 0.8, 0, w.W - 0.01);
  const y = clamp(e.y - uy * 0.8, 0, w.H - 0.01);
  return z - slope * 0.8 > Math.max(w.ground(x, y) - e.z, e.hole - 0.1);
}

/** Lying flat, a dip in the ground sometimes saves a man. */
function luckyFold(b: State, e: Man): boolean {
  // Behind cover only the helmet and the shoulders show, and much of that is earth thrown up in front.
  // At a window he stands to one side, back in the dark of the room: an eye and a rifle.
  if (e.house >= 0 && e.up) return b.rngFire.chance(/timber|clay/.test(b.world.houses[e.house]!.src.walls) ? 0.58 : 0.7);
  if (e.inSlot || e.house >= 0) return b.rngFire.chance(e.up ? 0.42 + 0.25 * e.team.dig : 0.25 + 0.7 * e.team.dig);
  if (e.pose !== 'prone') return false;
  return b.rngFire.chance(b.world.fold(e.x, e.y) * (e.up ? 0.7 : 1) + (e.hole > 0 && !e.up ? 0.4 : 0));
}

/** A near miss. from = where it came from. `blast` = that is only where it went off, and nobody can say who sent it. */
export function frighten(b: State, m: Man, amount: number, fx: number, fy: number, blast = false): void {
  if (!fit(m) || m.inside) return;
  const safe = m.inSlot || m.hole > 0 ? (m.up ? 0.8 : 0.55) : 1.35;
  const steel = 1.35 - 0.13 * m.level - 0.4 * m.rec.traits.nerve;
  const add = amount * safe * steel;
  m.pinned = Math.min(1, m.pinned + add * (1 - m.pinned * 0.7));
  m.lastNearMiss = b.tick;
  m.fireFrom = { x: fx, y: fy };
  m.team.lastFire = b.tick;
  if (!blast) m.team.fireFrom = m.fireFrom;
  if (m.up && !m.dash && m.pinned > 0.25 && b.rngFire.chance(clamp(m.pinned * 0.8 + add * 2, 0, 0.9))) {
    m.up = false;
    m.duckUntil = b.tick + 8 + Math.floor(m.pinned * b.rngFire.range(15, 45));
  }
}

/** Hit by one of our own: nobody looks for an enemy where it came from, and whoever fired stops for a moment, appalled. */
function ownHit(b: State, m: Man, by: Man, cause: string): void {
  const kind = weapons[cause]?.kind;
  if (kind === 'mortar') return;
  if (kind === 'grenade') return b.shout(m.team, 'That was our own grenade!', 2, 100, 'hit by own');
  b.shout(m.team, 'Stop firing! That was one of our own who hit us!', 2, 100, 'hit by own');
  for (const f of by.team.men) f.nextShot = Math.max(f.nextShot, b.tick + b.rngFire.int(30, 70));
}

export function wound(b: State, m: Man, by: Man | null, fx: number, fy: number, head: boolean, cause = by?.weapon.id ?? 'shell', blast = false): void {
  if (m.health === 'dead' || m.gone) return;
  if (m.health !== 'down') {
    const key = `${m.side} by ${cause}`;
    b.causes[key] = (b.causes[key] ?? 0) + 1;
    (b.ranges[cause] ??= []).push(Math.hypot(m.x - fx, m.y - fy));
  }
  if (m.health === 'down') {
    if (b.rngFire.chance(0.3)) m.health = 'dead';
    return;
  }
  const roll = b.rngFire.next();
  // About one in four or five of those hit died, most of them at once.
  const dead = head ? 0.22 : 0.11;
  const down = head ? 0.5 : 0.53;
  m.health = roll < dead ? 'dead' : roll < dead + down || m.hurt ? 'down' : 'wounded';
  m.hurt = true;
  m.pinned = Math.min(1, m.pinned + 0.6);
  if (by && by.side === m.side) ownHit(b, m, by, cause);
  else {
    m.fireFrom = { x: fx, y: fy };
    if (!blast) m.team.fireFrom = m.fireFrom;
  }
  m.lastNearMiss = b.tick;
  m.team.lastFire = b.tick;
  m.team.lastHit = b.tick;
  m.lastCause = cause;
  if (by && by.side !== m.side) {
    // Shells from a tank or a gun only mean that somebody suspects this hedge.
    if (m.team.holdFire && !/^(mortar|tankGun|atGun)$/.test(weapons[cause]?.kind ?? '')) m.team.hitBy++;
    by.kills++;
    by.lastHitTick = b.tick;
  }
  if (m.health === 'wounded') {
    m.book.hit = { tick: b.tick, shots: m.shots, under: 0 };
    shake(b, m, 0.14, 'wounded');
    m.up = false;
    m.duckUntil = b.tick + 60;
  } else {
    fall(b, m);
    b.fallen.push({ tick: b.tick, x: m.x, y: m.y, side: m.side, cause, name: m.rec.name, team: m.team.tpl.name });
  }
  b.tell({ type: 'casualty', at: { x: m.x, y: m.y }, soldier: m.rec.id, team: m.team.id, side: m.side, health: m.health }, undefined, m);
  shockFriends(b, m);
  if (m.health === 'down') hearCry(b, m, by !== null && by.side !== m.side);
}

/** Back from the bank or the window, half a step, and not onto the man who fell there before him. */
function sink(b: State, m: Man): void {
  const w = b.world;
  const s = m.inSlot ? m.slot : null;
  const back = s && (s.nx || s.ny) ? Math.atan2(-s.nx, -s.ny) : m.heading + Math.PI;
  const lying = b.men.filter((o) => o !== m && !o.gone && !o.inside && (o.health === 'dead' || o.health === 'down') && o.floor === m.floor && Math.abs(o.x - m.x) < 2.5 && Math.abs(o.y - m.y) < 2.5);
  const side = m.id % 2 ? 1 : -1;
  for (const [turn, far] of [[0.3, 0.55], [-0.7, 0.8], [1.1, 0.8], [-1.4, 1], [0, 1.3], [0.8, 1.6], [-0.8, 1.6]] as const) {
    const x = m.x + Math.sin(back + turn * side) * far;
    const y = m.y + Math.cos(back + turn * side) * far;
    if (!w.inside(x, y) || w.houseAt(x, y) !== w.houseAt(m.x, m.y) || w.walk[w.index(x, y)]! <= 0 || w.wallBetween(m.x, m.y, x, y)) continue;
    if (lying.some((o) => Math.hypot(o.x - x, o.y - y) < 0.75)) continue;
    m.x = x;
    m.y = y;
    if (m.floor === 0 && m.house < 0) m.z = w.ground(x, y);
    return;
  }
}

/** He is out of the fight. */
export function fall(b: State, m: Man): void {
  m.up = false;
  m.pose = 'prone';
  m.way = [];
  m.dash = false;
  m.busy = 0;
  m.then = null;
  m.target = null;
  m.spot = null;
  m.act = 'fall';
  sink(b, m);
  if (m.slot) {
    if (m.slot.owner === m.rec.id) m.slot.owner = '';
    m.slot = null;
    m.inSlot = false;
  }
  // One in four dies within the battle if nobody helps him. The others hold on.
  if (m.health === 'down') m.bleedOut = b.rngFire.chance(0.25) ? b.tick + b.rngFire.int(1800, 9000) : -1;
}

// ---------------------------------------------------------------- grenades and shells

export function throwGrenade(b: State, m: Man, id: string, x: number, y: number): void {
  const w = weapons[id]!;
  const d = Math.hypot(x - m.x, y - m.y);
  const rng = b.rngFire;
  const error = 0.8 + d * 0.07 * (1 + m.pinned) * (1.3 - 0.5 * m.rec.traits.aim) * (m.solo ? 0.6 : 1);
  const smoke = w.kind === 'smokeGrenade' ? 1 : 0;
  b.shells.push({
    tick: b.tick + 25 + Math.floor(rng.range(0, 18)), x: x + gauss(rng.next(), rng.next()) * error, y: y + gauss(rng.next(), rng.next()) * error, up: 0.2,
    radius: w.blast?.radius ?? 0, fragments: w.blast?.fragments ?? 0, size: 'grenade', smoke, by: m, side: m.side, weapon: id, pen: 0,
  });
  m.shots++;
}

/** From the muzzle of a rifle, in a high arc. */
export function launchGrenade(b: State, m: Man, id: string, x: number, y: number): void {
  const w = weapons[id]!;
  const d = Math.max(1, Math.hypot(x - m.x, y - m.y));
  const rng = b.rngFire;
  const error = 1.5 + d * 0.055 * (1 + m.pinned) * (1.35 - 0.6 * m.rec.traits.aim);
  const eye = m.z + eyeOf(b, m);
  b.shells.push({
    tick: b.tick + 18 + Math.floor(d / 5), x: x + gauss(rng.next(), rng.next()) * error, y: y + gauss(rng.next(), rng.next()) * error, up: 0.2,
    radius: w.blast!.radius, fragments: w.blast!.fragments, size: 'grenade', smoke: 0, by: m, side: m.side, weapon: id, pen: 0,
  });
  m.shots++;
  m.lastShot = b.tick;
  m.team.lastFired = b.tick;
  hearShot(b, m, m.team, m.x, m.y, eye, 'rifleGrenade', m.house);
  b.tell({
    type: 'shot', at: { x: m.x, y: m.y }, weapon: id, from: { x: m.x, y: m.y }, to: { x: m.x + ((x - m.x) / d) * 12, y: m.y + ((y - m.y) / d) * 12 }, fromLift: eye - b.world.ground(m.x, m.y),
    toLift: 9, hit: false, shooter: m.rec.id,
  }, undefined, m);
}

/** Shells and grenades that arrive this tick. */
export function land(b: State): void {
  if (!b.shells.length) return;
  for (const s of b.shells) {
    const ahead = s.size === 'heavy' ? 10 : s.size === 'mortar' ? 5 : 0;
    if (!ahead || s.tick - b.tick !== ahead) continue;
    b.tell({ type: 'incoming', at: { x: s.x, y: s.y }, size: s.size as 'heavy' | 'mortar', ticks: ahead });
    if (s.size === 'heavy') duckAll(b, s);
  }
  const due = b.shells.filter((s) => s.tick <= b.tick);
  if (!due.length) return;
  b.shells = b.shells.filter((s) => s.tick > b.tick);
  for (const s of due) burst(b, s);
}

/** A heavy shell gives a second of warning. An old hand is on the ground before he has thought about it, a new man looks up. A mortar shell gives none. */
function duckAll(b: State, s: Shell): void {
  for (const m of b.men) {
    if (!able(m) || m.inside || m.rides || m.inSlot || m.house >= 0 || m.pose === 'prone' || Math.hypot(m.x - s.x, m.y - s.y) > 45 || !b.rngFire.chance(0.3 + 0.17 * m.level)) continue;
    m.pose = 'prone';
    m.up = false;
    m.duckUntil = b.tick + 25;
    if (m.busy === 0) {
      m.busy = 16;
      m.then = null;
    }
  }
}

/** What a fence, a wall or a bank takes in one place before it is open. The shell of a field howitzer counts 1. */
const TAKES: Partial<Record<LineKind, number>> = { fence: 0.4, wire: 0.4, hedge: 1, stoneWall: 1, bocage: 2 };

/** No line stands over a hole that is torn into the ground below it. A fence goes with the first shell, a hedge or a field stone wall with one heavy one, and the bank of a bocage only when a second one strikes the same spot, or a bomb. */
function tearLine(b: State, x: number, y: number, radius: number, size: Shell['size']): void {
  const w = b.world;
  const found = w.lineNear({ x, y }, radius * 0.8 + 0.7);
  if (!found) return;
  const { kind } = b.map.lines[found.line]!;
  const bank = kind === 'bocage';
  // Mortar shells burst on the surface. They tear the leaves off a bank and no more.
  const force = radius > 2.2 ? 4 : size === 'heavy' ? 1 : size === 'mortar' ? (bank ? 0 : 0.2) : bank ? 0.2 : 0.5;
  const old = b.wear.find((q) => q.line === found.line && Math.abs(q.along - found.along) < 2.4);
  const sum = (old?.sum ?? 0) + force;
  if (sum < (TAKES[kind] ?? 3) - 1e-6) {
    if (old) old.sum = sum;
    else if (force) b.wear.push({ line: found.line, along: found.along, sum });
    return;
  }
  if (old) b.wear.splice(b.wear.indexOf(old), 1);
  const gap = w.breach(found, 0.5, clamp(radius * 1.9, 2, 6.5));
  if (!gap) return;
  b.tell({ type: 'lineBroken', at: { x: found.x, y: found.y }, line: gap.line.id, from: gap.from, to: gap.to });
  b.groundChanged();
}

export function burst(b: State, s: Shell): void {
  const w = b.world;
  const x = clamp(s.x, 0.5, w.W - 0.5);
  const y = clamp(s.y, 0.5, w.H - 0.5);
  if (s.smoke > 0) {
    // A smoke grenade burns for about two minutes. A mortar shell makes a big cloud at once that lasts a minute.
    addSmoke(b, x, y, s.size === 'grenade' ? 0.55 : s.size === 'mortar' ? 0.9 : 1.5, s.size === 'grenade' ? 1100 : 550);
    b.tell({ type: 'smoke', at: { x, y }, radius: s.size === 'grenade' ? 8 : 14 });
    if (s.fragments <= 0) return;
  }
  noise(b, x, y, s.size === 'grenade' ? 350 : 600);
  if (s.size !== 'grenade') {
    b.bursts.push({ x, y, tick: b.tick });
    if (b.bursts.length > 60) b.bursts.splice(0, 20);
  }
  const house = w.houseAt(x, y);
  if (s.opens) {
    const gap = w.breach({ x, y }, 3, s.opens);
    if (gap) {
      b.tell({ type: 'lineBroken', at: { x, y }, line: gap.line.id, from: gap.from, to: gap.to });
      b.groundChanged();
    } else for (let i = 0; i < w.houses.length; i++) if (Math.hypot(w.houses[i]!.cx - x, w.houses[i]!.cy - y) < w.houses[i]!.radius + 2) openWall(b, i, x, y, 0, 1.8);
  }
  // A shell on a roof goes off up there. Men on the ground floor are fairly safe from it.
  const roof = house >= 0 && s.size !== 'grenade' && s.size !== 'charge';
  const h = house >= 0 ? w.houses[house]! : null;
  const z = roof ? h!.base + h!.src.storeys * h!.src.storeyHeight - 0.5 : w.ground(x, y) + Math.max(0.25, s.up);
  b.tell({ type: 'explosion', at: { x, y }, size: s.size });
  if (weapons[s.weapon]?.kind === 'grenade' && s.by) cameFrom(b, s.by, x, y);
  sparks(b, x, y, s.weapon === 'm15wp' ? 1 : s.size === 'grenade' ? 0.06 : s.size === 'mortar' ? 0.12 : 0.22);
  const reach = s.radius * 1.7;
  for (const m of b.men) {
    if (m.gone || m.inside || m.health === 'dead') continue;
    const d = Math.hypot(m.x - x, m.y - y);
    if (d > reach) continue;
    const middle = m.z + topOf(b, m) * 0.6;
    const real = Math.max(0.8, Math.hypot(d, (middle - z) * 0.6));
    let open = 1;
    if (house !== m.house) open = house >= 0 || m.house >= 0 ? 0.12 : 1;
    else if (house >= 0 && w.storeyOf(house, z) !== m.floor) open = 0.08;
    if (d > 1.2 && open === 1) {
      const ux = (m.x - x) / d;
      const uy = (m.y - y) / d;
      if (w.fly(x, y, z, ux, uy, (middle - z) / d, d - 0.4, house, 1) < d - 0.6) open = 0.05;
    }
    // Whoever looks out of his hole offers his head and shoulders. Whoever sits at the bottom of it is only hit by what comes from straight above, or goes off in it.
    const deep = Math.max(m.team.dig, m.hole > 0 ? 0.6 : 0);
    const low = m.up ? 1 - 0.53 * deep : d < 1.2 ? 1 - 0.88 * deep : 1 - 1.4 * deep;
    // A tank shell has a direction, that of the tank, and so has a grenade. A mortar shell comes from the sky.
    const gun = s.by && (s.size === 'shell' || s.size === 'grenade') && s.by.side !== m.side ? s.by : null;
    const flat = m.pose === 'prone' && !m.inSlot ? 1 - 0.5 * w.fold(m.x, m.y) : 1;
    // Curled up at the foot of a bank he offers little, unless it goes off right beside him.
    const body = m.inSlot && m.up ? 0.28 : m.inSlot ? (d < 1.5 ? 0.17 : 0.09) : m.pose === 'stand' ? 0.7 : m.pose === 'crouch' ? 0.45 : 0.24;
    if (d < s.radius && s.fragments > 0) {
      // A fast shell throws most of its splinters forward and to the sides, past whoever lies below it.
      const expected = ((s.fragments * (s.size === 'shell' ? 2 : 3.3) * body * open * low * flat) / (4 * Math.PI * real * real)) * (1 - d / s.radius);
      if (b.rngFire.chance(1 - Math.exp(-expected))) {
        wound(b, m, s.by, gun?.x ?? x, gun?.y ?? y, real < 2.5, s.weapon || s.size, !gun);
        continue;
      }
    }
    const bang = s.size === 'grenade' ? 0.75 : s.size === 'mortar' ? 0.9 : 1.1;
    const near = 1 - d / reach;
    // Our own shells: the ears ring all the same, but nobody runs from them unless they really fall among the men.
    const ours = s.side === m.side && s.size !== 'grenade';
    frighten(b, m, bang * near * (open < 0.2 ? 0.6 : 1) * (ours && d > s.radius * 0.7 ? 0.35 : 1), gun?.x ?? x, gun?.y ?? y, !gun);
    if (s.size === 'mortar' || s.size === 'heavy' || ours) m.team.lastBurst = b.tick;
    if (ours && !s.smoke && d < Math.min(17, s.radius * 0.7) && open > 0.2) b.shout(m.team, 'Those are our own shells! Much too close', 2, 120, 'own shells');
    if (s.size !== 'grenade' && d < 30) m.team.shelled.push(b.tick);
    if (gun && s.size === 'shell' && d < 14) {
      const g = m.team.gunned;
      if (g && g.by.team === gun.team && b.tick - g.tick < 300) {
        if (g.tick !== b.tick) g.n++;
        g.tick = b.tick;
        g.inside ||= m.house >= 0 && (house === m.house || d < 5);
      } else m.team.gunned = { by: gun, tick: b.tick, n: 1, inside: m.house >= 0 && (house === m.house || d < 5) };
    }
    if (near > 0.3) shake(b, m, 0.035 * near * (s.size === 'heavy' ? 2 : 1), 'shelled');
  }
  for (const v of b.vehicles) {
    const d = Math.hypot(v.x - x, v.y - y);
    if (d < 6 && s.size !== 'grenade') strikeVehicle(b, v, s.by, null, 0, d, 0, s);
  }
  if (s.size !== 'grenade') {
    const radius = s.dig ?? (s.size === 'mortar' ? 0.7 : s.size === 'shell' ? 1 : s.size === 'heavy' ? 1.7 : 1.4);
    if (house < 0) {
      if (!s.opens) tearLine(b, x, y, radius, s.size);
      b.scars.craters.push({ at: { x, y }, radius });
      // A new hole in the open is the best thing there is for whoever lies beside it.
      const deep = radius * 0.45;
      if (deep >= 0.45 && w.walk[w.index(x, y)]! > 0 && w.walk[w.index(x, y)]! < 2.2 && !/Water|ice/.test(w.surfaceAt(x, y)) && !b.slots.near({ x, y }, 2.2).some((o) => o.h >= deep - 0.1)) b.slots.addHole(x, y, Math.min(1, deep));
    }
    const power = s.size === 'mortar' ? 0.035 : s.size === 'shell' ? 0.07 : s.size === 'heavy' ? 0.16 : 0.22;
    for (let i = 0; i < w.houses.length; i++) {
      const o = w.houses[i]!;
      if (i !== house && Math.hypot(o.cx - x, o.cy - y) > o.radius + 1.5) continue;
      const share = i === house ? 1 : 0.4;
      hurtHouse(b, i, (power * share * 9) / Math.max(5, o.radius));
    }
  }
}

/** A hole in the wall that men can use. */
export function openWall(b: State, index: number, x: number, y: number, storey: number, width: number): boolean {
  const hole = b.world.breachHouse(index, { x, y }, storey, width);
  if (!hole) return false;
  const h = b.world.houses[index]!;
  let mark = b.scars.buildings.find((s) => s.id === h.src.id);
  if (!mark) b.scars.buildings.push((mark = { id: h.src.id, damage: h.damage }));
  (mark.breaches ??= []).push(hole);
  b.tell({ type: 'buildingDamaged', at: { x, y }, building: h.src.id, damage: h.damage, breach: hole });
  b.groundChanged();
  return true;
}

export function hurtHouse(b: State, index: number, amount: number): void {
  const h = b.world.houses[index]!;
  const before = h.damage;
  const after = b.world.damageHouse(index, amount * (h.src.walls === 'timber' || h.src.walls === 'clay' ? 1.6 : 1));
  if (after === before) return;
  const mark = b.scars.buildings.find((x) => x.id === h.src.id);
  if (mark) mark.damage = after;
  else b.scars.buildings.push({ id: h.src.id, damage: after });
  // A fire eats slowly. Only steps that can be seen are worth a message.
  if (Math.floor(after * 14) !== Math.floor(before * 14)) b.tell({ type: 'buildingDamaged', at: { x: h.cx, y: h.cy }, building: h.src.id, damage: after });
  if (before < 0.75 && after >= 0.75) {
    for (const m of b.men) {
      if (m.house !== index || !fit(m) || m.inside) continue;
      if (b.rngFire.chance(0.45)) wound(b, m, null, h.cx, h.cy, false);
      m.floor = 0;
      m.z = h.base;
    }
  }
}

// ---------------------------------------------------------------- smoke

const SMOKE = 4;

export interface SmokeSource { x: number; y: number; strength: number; until: number }
const sources = new WeakMap<State, SmokeSource[]>();
export const smokeSources = (b: State): SmokeSource[] => {
  let s = sources.get(b);
  if (!s) sources.set(b, (s = []));
  return s;
};

export function addSmoke(b: State, x: number, y: number, strength: number, ticks: number): void {
  smokeSources(b).push({ x, y, strength, until: b.tick + ticks });
}

/** Twice a second: smoke pours out, drifts with the wind, spreads and thins. */
export function drift(b: State): void {
  const w = b.world;
  const list = smokeSources(b);
  if (!w.smokeAny && !list.length) return;
  const { smoke, sw, sh } = w;
  let { c0, r0, c1, r1 } = w.smokeCells();
  if (c1 < c0) [c0, r0, c1, r1] = [sw, sh, -1, -1];
  for (let i = list.length - 1; i >= 0; i--) {
    const s = list[i]!;
    if (s.until < b.tick) {
      list.splice(i, 1);
      continue;
    }
    const c = clamp(Math.floor(s.x / SMOKE), 1, sw - 2);
    const r = clamp(Math.floor(s.y / SMOKE), 1, sh - 2);
    c0 = Math.min(c0, c - 1);
    r0 = Math.min(r0, r - 1);
    c1 = Math.max(c1, c + 1);
    r1 = Math.max(r1, r + 1);
    smoke[r * sw + c]! += 0.17 * s.strength;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) smoke[(r + dy) * sw + c + dx]! += 0.07 * s.strength;
  }
  const dt = 0.5;
  const mx = (b.wind.x * dt) / SMOKE;
  const my = (b.wind.y * dt) / SMOKE;
  const spread = 0.035;
  const next = new Float32Array(smoke.length);
  let any = false;
  Object.assign(w.smokeBox, { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const v = smoke[r * sw + c]!;
      if (v < 0.004) continue;
      any = true;
      w.smokeReaches(c, r);
      const keep = v * 0.988;
      const give = (cc: number, rr: number, q: number) => {
        if (cc >= 0 && rr >= 0 && cc < sw && rr < sh) next[rr * sw + cc]! += q;
      };
      give(c, r, keep * (1 - Math.abs(mx) - Math.abs(my) - spread * 4));
      give(c + (mx > 0 ? 1 : -1), r, keep * (Math.abs(mx) + spread));
      give(c - (mx > 0 ? 1 : -1), r, keep * spread);
      give(c, r + (my > 0 ? 1 : -1), keep * (Math.abs(my) + spread));
      give(c, r - (my > 0 ? 1 : -1), keep * spread);
    }
  }
  smoke.set(next);
  w.smokeStamp++;
  w.smokeAny = any || list.length > 0;
}

/** Two evenly spread numbers in, one normally spread number out. */
export function gauss(a: number, c: number): number {
  return Math.sqrt(-2 * Math.log(1 - a)) * Math.cos(2 * Math.PI * c);
}

export function nearestEnemy(b: State, t: Team): number {
  let best = Infinity;
  for (const m of b.men) if (m.side !== t.side && fit(m)) best = Math.min(best, Math.hypot(m.x - t.centre.x, m.y - t.centre.y));
  return best;
}
