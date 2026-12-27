import type { BattleEvent, Contact, Side, Vec2 } from '../shared/index.ts';
import { clamp } from '../shared/index.ts';
import { loudness, weapons } from './data/weapons.ts';
import { DANGER_CELL } from './nav.ts';
import type { Known, Man, State, Team } from './state.ts';
import { SIDES, able, bodyArea, drives, enemyOf, eyeOf, fit, teamCentre, topOf } from './state.ts';
import { headOut } from './vehicles.ts';
import { noise, stir } from './watch.ts';
import { compass } from './words.ts';

/**
 * Finding the enemy. Every man looks around once a second. What he notices adds up slowly for a man lying still behind a hedge
 * and at once for a man running over a field. Sound gives a direction and a rough distance long before anybody is seen.
 */
const SEEN = 1;
const RECOGNISED = 2;
const RANK: Record<Contact['level'], number> = { sound: 0, suspected: 1, seen: 2, identified: 3 };

/** Can this enemy be aimed at right now, as far as the whole side knows? */
export const visibleNow = (b: State, m: Man): boolean => m.known >= SEEN && b.tick - m.knownAt < 25;

interface Lines {
  men: number;
  /** For every pair: where both were, how well one sees the other, and the state of the ground then. */
  where: Float64Array;
  value: Float32Array;
  version: Int32Array;
}
const lines = new WeakMap<State, Lines>();

/** How clearly m sees e, 0 to 1. Most men lie still most of the time, so the answer is kept until one of them or the ground changes. */
export function lineTo(b: State, m: Man, e: Man): number {
  const w = b.world;
  const top = topOf(b, e);
  const az = m.z + eyeOf(b, m);
  const bz = e.z + top - Math.min(0.12, top * 0.3);
  const o = w.smokeBox;
  if (w.smokeAny && Math.max(m.x, e.x) > o.x0 && Math.min(m.x, e.x) < o.x1 && Math.max(m.y, e.y) > o.y0 && Math.min(m.y, e.y) < o.y1) return w.clear(m.x, m.y, az, e.x, e.y, bz, m.house, e.house);
  let l = lines.get(b);
  if (!l || l.men !== b.men.length) {
    const men = b.men.length;
    lines.set(b, (l = { men, where: new Float64Array(men * men * 6), value: new Float32Array(men * men), version: new Int32Array(men * men).fill(-1) }));
  }
  const i = m.id * l.men + e.id;
  const at = l.where;
  const k = i * 6;
  if (l.version[i] === w.version && at[k] === m.x && at[k + 1] === m.y && at[k + 2] === az && at[k + 3] === e.x && at[k + 4] === e.y && at[k + 5] === bz) return l.value[i]!;
  const v = w.clear(m.x, m.y, az, e.x, e.y, bz, m.house, e.house);
  l.version[i] = w.version;
  at[k] = m.x;
  at[k + 1] = m.y;
  at[k + 2] = az;
  at[k + 3] = e.x;
  at[k + 4] = e.y;
  at[k + 5] = bz;
  l.value[i] = v;
  return l.value[i]!;
}

export function lookAround(b: State): void {
  for (const m of b.men) {
    if ((m.id + b.tick) % 10 !== 0 || !fit(m) || m.inside || m.mood === 'fleeing') continue;
    scan(b, m);
  }
  for (const v of b.vehicles) if ((v.team.men[0]!.id + b.tick) % 10 === 0) scanFromVehicle(b, v);
}

function scan(b: State, m: Man): void {
  if (m.rests) return;
  // A man who hugs the ground sees nothing. A telescope on a rifle that lies still finds what nobody else does. A man who shoots sees little beside his target.
  const attention = (m.up ? 1 : 0.08) * (1 - 0.85 * m.pinned) * (m.busy > 0 ? 0.4 : 1) * (0.7 + 0.15 * m.level + 0.3 * m.rec.traits.initiative) *
    (m.trade === 'scout' || m.trade === 'sniper' ? 1.5 : 1) * (m.weapon.kind === 'sniper' && m.inSlot ? 2.4 : 1) * (b.tick - m.lastMoved < 5 ? (m.gait === 'run' ? 0.25 : 0.65) : 1);
  if (attention < 0.05) return;
  look(b, m.side, m.x, m.y, m.z + eyeOf(b, m), m.house, m.heading, attention, m.inSlot ? 1 : 0, m);
}

/** In winter both sides wear white over their coats. On snow it hides them, on mud and in front of a dark wall it does the opposite. */
function smock(b: State, e: Man): number {
  if (b.map.season !== 'winter' || e.house >= 0) return 1;
  const ground = b.world.surfaceAt(e.x, e.y);
  return ground === 'snow' || ground === 'deepSnow' || ground === 'ice' ? 0.55 : 1.25;
}

function scanFromVehicle(b: State, v: State['vehicles'][number]): void {
  if (v.state === 'knockedOut' || v.state === 'burning' || v.state === 'abandoned') return;
  // Through slits. The commander with his head out sees far better, but only when nobody shoots at him.
  const open = headOut(b, v) !== null;
  // Where the commander is the gunner as well, he sees through his gun sight while he shoots, and nothing else.
  const busy = b.tick - v.team.lastFired < 80 && !v.team.men.some((m) => m.rec.role === 'gunner') ? 0.5 : 1;
  // Shut, only the gun sight and the driver look ahead. To the sides there are slits, better ones in a German cupola, and behind them hardly anything.
  const slits = open ? 1 : v.def.armour.top.mm === 0 ? 0.6 : v.def.nation === 'de' ? 0.3 : v.def.nation === 'us' ? 0.2 : 0.14;
  look(b, v.team.side, v.x, v.y, v.z + v.def.size.height + (open ? 0.3 : 0), -1, v.turret, (open ? 0.65 : 0.18) * busy, 0, null, slits);
}

/** How fast shapes are lost in fog, as a part of the distance at which nothing is left of them. */
const HAZE = 0.29;

function look(b: State, side: Side, x: number, y: number, eye: number, house: number, heading: number, alert: number, steady: number, who: Man | null, slits = 1): void {
  // Before the first shot both sides lie quietly in cover, sometimes only a street apart. Nobody is found in the first seconds.
  const attention = alert * Math.min(1, 0.08 + (b.tick / 450) ** 2);
  const w = b.world;
  const other = enemyOf(side);
  const far = b.flares.length ? Math.max(b.sightRange, 450) : b.sightRange;
  // Fog is no curtain: at its edge there are only shadows, and a man who creeps is one of them until he is quite close.
  const haze = b.mist > 0 ? b.sightRange * HAZE : Infinity;
  for (const t of b.teams) {
    if (t.side !== other || t.gone) continue;
    const d = Math.hypot(t.centre.x - x, t.centre.y - y);
    if (d > far + 40) continue;
    if (drives(t)) {
      lookAtVehicle(b, side, t, x, y, eye, house, attention);
      if (t.men.every((m) => m.inside)) continue;
    }
    const alive = t.men.filter((m) => fit(m) && !m.inside);
    if (!alive.length) continue;
    const e = alive[b.rngSee.int(0, alive.length - 1)]!;
    const dx = e.x - x;
    const dy = e.y - y;
    const dist = Math.max(3, Math.hypot(dx, dy));
    if (dist > far || (dist > b.sightRange && b.lightAt(e.x, e.y) < 0.3)) continue;
    const off = Math.abs(turnBetween(heading, Math.atan2(dx, dy)));
    const looking = slits < 1 ? (off < 0.5 ? 1 : off < 1.6 ? 0.45 * slits : 0.05 * slits) : off < 0.9 ? 1 : off < 1.7 ? 0.45 : 0.12;
    const quiet = b.tick - e.lastMoved > 8;
    // In an ambush nobody even scratches his nose.
    const move = b.tick - e.lastShot < 12 ? (e.weapon.kind === 'sniper' ? 1.4 : 5) : quiet ? (t.holdFire ? 0.17 : 0.3) : e.gait === 'run' ? 2.6 : e.gait === 'walk' ? 1.5 : 0.6;
    // Dark corners: inside a room, under a hedge, flat in the grass.
    const shade = (e.house >= 0 ? 0.35 : e.inSlot && e.slot!.kind === 'bank' ? 0.5 : quiet && (e.hole > 0 || e.pose === 'prone') ? 0.55 : 1) * smock(b, e);
    const known = e.known >= SEEN ? 4 : 1;
    // A muzzle flash needs no daylight. Without light a man who creeps is lost in the dark after thirty or forty metres, one who walks upright after fifty.
    const day = b.tick - e.lastShot < 12 ? 1 : b.lightAt(e.x, e.y);
    const light = day > 0.6 ? 0.25 + 0.75 * day : (0.04 + 1.1 * day) * Math.exp(-((dist / (20 + 900 * day * day)) ** 2));
    const best = 2.4 * bodyArea(e) * (100 / dist) ** 2 * looking * move * shade * attention * light * Math.exp(-((dist / (haze * (b.tick - e.lastShot < 12 ? 1.8 : 1))) ** 2)) * known * alive.length * (1 + 0.3 * steady);
    // A hint this small is lost among a hundred other shadows. Men who lie still in a hedge are not found from far away, however long one looks.
    const least = known === 1 ? Math.max(0.004, 0.0095 * alive.length) : 0.004;
    if (best < least) continue;
    const top = topOf(b, e);
    const free = who ? lineTo(b, who, e) : w.clear(x, y, eye, e.x, e.y, e.z + top - Math.min(0.12, top * 0.3), house, e.house);
    if (free < 0.02) continue;
    // Through a few leaves one sees less than half as much as through half of them.
    let gain = best * free * Math.min(1, 0.2 + 3 * free);
    if (gain < least) continue;
    // Behind a wall or a hedge only his helmet goes past.
    if (top > 1 && !e.inSlot && e.hole <= 0) gain *= 0.25 + 0.75 * Math.min(1, w.clear(x, y, eye, e.x, e.y, e.z + top * 0.45, house, e.house) / free);
    if (gain < least) continue;
    const before = e.known;
    e.known = Math.min(3, e.known + Math.min(1.2, gain) * b.rngSee.range(0.5, 1.5));
    if (e.known >= SEEN) {
      e.knownAt = b.tick;
      if (before < SEEN) spread(b, side, e);
      if (who?.team.dozes) sentry(b, who.team);
    }
    note(b, side, t, e.x, e.y, e.known >= SEEN ? 3 : clamp(dist * 0.06, 4, 18), e.known >= RECOGNISED ? 'identified' : e.known >= SEEN ? 'seen' : e.known > 0.35 ? 'suspected' : null, true);
  }
}

/** The sentry has seen somebody. He shakes the others awake. */
function sentry(b: State, t: Team): void {
  if (!t.wakeAt) {
    b.shout(t, 'Halt! Who goes there?', 3, 60);
    // He calls first. It may be one of ours.
    for (const m of t.men) if (!m.rests) m.nextShot = Math.max(m.nextShot, b.tick + 15 + (m.id % 15));
  }
  stir(b, t, 25);
}

/** When one man is found, his neighbours are soon found too. */
function spread(b: State, _side: Side, e: Man): void {
  for (const n of e.team.men) if (n !== e && fit(n) && Math.hypot(n.x - e.x, n.y - e.y) < 8) n.known = Math.max(n.known, Math.min(0.6, n.known + 0.3));
}

function lookAtVehicle(b: State, side: Side, t: Team, x: number, y: number, eye: number, house: number, attention: number): void {
  const v = t.vehicle!;
  const dist = Math.max(5, Math.hypot(v.x - x, v.y - y));
  if (dist > b.sightRange) return;
  const clear = b.world.clear(x, y, eye, v.x, v.y, v.z + v.def.size.height * 0.8, house, -1);
  if (clear < 0.03) return;
  const gain = 9 * (100 / dist) ** 2 * clear * attention * (Math.abs(v.speed) > 0.3 ? 2.5 : 0.7) * (0.25 + 0.75 * b.lightAt(v.x, v.y)) * (b.tick - t.lastFired < 15 ? 4 : 1);
  if (gain < 0.01) return;
  v.known = Math.min(3, v.known + Math.min(1.5, gain));
  if (v.known >= SEEN) v.knownAt = b.tick;
  note(b, side, t, v.x, v.y, v.known >= SEEN ? 2 : 12, v.known >= RECOGNISED ? 'identified' : v.known >= SEEN ? 'seen' : 'suspected', true);
}

/** A new sign of the enemy: where, how exact, and how sure. */
export function note(b: State, side: Side, t: Team, x: number, y: number, unc: number, level: Contact['level'] | null, seen: boolean): Known | null {
  if (!level) return null;
  const list = b.known[side];
  let k = list.find((c) => c.team === t && c.lastSign >= 0);
  if (k) {
    // Far from where they were last known to be: nobody can tell that it is the same team.
    const jump = Math.hypot(k.x - x, k.y - y);
    if (jump > k.unc + unc + 18 && b.tick - k.lastSign > 150) {
      k.lastSign = -Math.max(1, b.tick);
      k = undefined;
    }
  }
  if (!k) {
    const angle = b.rngSee.range(0, Math.PI * 2);
    const r = Math.sqrt(b.rngSee.next()) * 0.9;
    k = {
      id: `${side === 'allied' ? 'a' : 'x'}${b.nextContact[side]++}`, side, team: t, x, y, unc: 999, ex: Math.sin(angle) * r, ey: Math.cos(angle) * r, level: 'sound',
      guess: 'unknown', lastSeen: -9999, lastSign: b.tick, lastFire: -9999, bursts: 0, field: null, fieldAt: { x: -999, y: -999, tick: -9999 }, announced: null, empty: null,
    };
    list.push(k);
  }
  k.lastSign = b.tick;
  if (seen) k.lastSeen = b.tick;
  // While they see some of them, a shadow a few steps further on belongs to the same men.
  const shadow = RANK[level] < RANK.seen && RANK[k.level] >= RANK.seen && Math.hypot(k.x - x, k.y - y) < 25;
  if (!shadow && (unc <= k.unc || Math.hypot(k.x - x, k.y - y) > k.unc)) {
    k.unc = Math.min(unc, 80);
    // Seen teams are shown at their middle, not at the one man who happened to be spotted.
    const c = level === 'identified' || level === 'seen' ? seenMiddle(b, t) : null;
    if (c) follow(k, c, 0.25);
    else {
      k.x = clamp(x + k.ex * k.unc, 0, b.world.W);
      k.y = clamp(y + k.ey * k.unc, 0, b.world.H);
    }
  }
  if (RANK[level] > RANK[k.level]) k.level = level;
  if (level === 'identified' || (level === 'seen' && k.guess === 'unknown')) k.guess = nature(t, level === 'identified');
  if (!k.announced || RANK[k.level] > RANK[k.announced]) {
    k.announced = k.level;
    b.tell({ type: 'contact', at: { x: k.x, y: k.y }, side, contact: k.id, level: k.level }, side);
  }
  return k;
}

/** The mark glides after the men. It does not jump from one to the other as they show themselves in turn. */
function follow(k: Known, c: Vec2, share: number): void {
  const f = (k.level === 'seen' || k.level === 'identified') && Math.hypot(c.x - k.x, c.y - k.y) < 25 ? share : 1;
  k.x += (c.x - k.x) * f;
  k.y += (c.y - k.y) * f;
}

/** The middle of the men who were seen in the last seconds. */
function seenMiddle(b: State, t: Team): Vec2 | null {
  const v = drives(t);
  if (v) return { x: v.x, y: v.y };
  let x = 0;
  let y = 0;
  let n = 0;
  for (const m of t.men) {
    const share = fit(m) && m.known >= 0.6 ? 1 - (b.tick - m.knownAt) / 120 : 0;
    if (share <= 0) continue;
    x += m.x * share;
    y += m.y * share;
    n += share;
  }
  return n ? { x: x / n, y: y / n } : null;
}

export function nature(t: Team, sure: boolean): Contact['guess'] {
  const v = drives(t);
  if (v) return !sure || v.def.kind === 'halftrack' || v.def.kind === 'truck' || v.def.kind === 'armouredCar' ? 'vehicle' : 'tank';
  if (!sure) return 'infantry';
  if (t.tpl.kind === 'gun') return 'gun';
  if (t.tpl.kind === 'mortar') return 'mortar';
  if (t.men.some((m) => fit(m) && (m.weapon.kind === 'lmg' || m.weapon.kind === 'mmg') && hasFired(m))) return 'machineGun';
  return 'infantry';
}
const hasFired = (m: Man): boolean => m.shots > 0 || m.weapon.kind === 'mmg';

/** Somebody fired. The other side hears it, and may see the flash. */
export function hearShot(b: State, m: Man | null, t: Team, x: number, y: number, z: number, kind: keyof typeof loudness, house: number): void {
  const side = enemyOf(t.side);
  const reach = loudness[kind];
  noise(b, x, y, reach);
  let best = Infinity;
  let flash = false;
  for (const o of b.teams) {
    if (o.side !== side || o.gone) continue;
    const d = Math.hypot(o.centre.x - x, o.centre.y - y);
    if (d > reach || d > best + 60) continue;
    if (d < best) best = d;
    // By day the flash is lost in the light, at night it is seen across the whole valley. Fog swallows it.
    if (!flash && d < (b.mist > 0 ? b.sightRange : Math.max(b.sightRange, 650))) {
      const eye = o.men.find((q) => fit(q) && q.up && !q.inside && q.pinned < 0.7 && (q.id + b.tick) % 3 === 0);
      if (eye && b.world.clear(eye.x, eye.y, eye.z + eyeOf(b, eye), x, y, z, eye.house, house) > 0.06) flash = true;
    }
  }
  if (best === Infinity) return;
  const old = b.known[side].find((k) => k.team === t && k.lastSign >= 0);
  const bursts = (old?.bursts ?? 0) + 1;
  // The more often it fires, the better they know. A flash or smoke says much more than the noise.
  const learn = Math.pow(0.9, Math.min(bursts, 14));
  // One shot from deep inside a hedge. The crack comes from everywhere, and before anybody looks it is quiet again.
  if (kind === 'sniper' && best > 70 && (bursts % 4 !== 0 || !flash)) {
    flash = false;
    best *= 1.5;
  }
  const unc = flash ? clamp(best * 0.07 * learn, 3, 16) : clamp(best * 0.2 * learn, 9, 70);
  const k = note(b, side, t, x, y, unc, flash && unc < 14 ? 'suspected' : 'sound', false);
  if (!k) return;
  k.bursts = bursts;
  k.lastFire = b.tick;
  if (RANK[k.level] < 3) {
    // What was a tank a minute ago is still one when only its machine gun fires.
    if (k.guess === 'tank' || k.guess === 'vehicle' || k.guess === 'gun') { if (kind === 'tankGun') k.guess = 'tank'; }
    else if (kind === 'lmg' || kind === 'mmg') k.guess = 'machineGun';
    else if (kind === 'atGun' || kind === 'infantryGun') k.guess = 'gun';
    else if (kind === 'tankGun') k.guess = 'tank';
    else if (kind === 'mortar') k.guess = 'mortar';
    else if (k.guess === 'unknown') k.guess = 'infantry';
  }
  if (m && flash) m.known = Math.min(3, m.known + 0.12);
}

const fromTheSky = (cause: string): boolean => cause === 'mortar' || cause === 'heavy' || weapons[cause]?.kind === 'mortar';

/** How many of their own men this side has lost right there in the last two minutes, to somebody who aimed. */
export function deadly(b: State, side: Side, x: number, y: number, reach: number): number {
  let n = 0;
  for (let i = b.fallen.length - 1; i >= 0; i--) {
    const f = b.fallen[i]!;
    if (b.tick - f.tick > 1200) break;
    if (f.side === side && Math.hypot(f.x - x, f.y - y) < reach && !fromTheSky(f.cause)) n++;
  }
  return n;
}

/** Corners and doors where two or more of this side were shot within the last minute, one behind the other, and where that gun still looks. Smoke closes its eye. */
export function traps(b: State, side: Side): { x: number; y: number; n: number }[] {
  const late: { x: number; y: number }[] = [];
  for (let i = b.fallen.length - 1; i >= 0; i--) {
    const f = b.fallen[i]!;
    if (b.tick - f.tick > 700) break;
    if (f.side === side && !fromTheSky(f.cause)) late.push(f);
  }
  if (late.length < 2 || !b.known[side].some((k) => b.tick - k.lastFire < 500)) return [];
  const out: { x: number; y: number; n: number }[] = [];
  for (const f of late) {
    if (out.some((o) => Math.hypot(o.x - f.x, o.y - f.y) < 5)) continue;
    const n = late.filter((g) => Math.hypot(g.x - f.x, g.y - f.y) < 5).length;
    if (n >= 2 && b.world.smokeAt(f.x, f.y) < 0.04) out.push({ x: f.x, y: f.y, n });
  }
  return out;
}

const MEDIC = { us: 'Medic!', de: 'Sanitäter!', su: 'Sanitar!' };

/** Somebody is hit behind a hedge where nobody can see him. Men lying close by hear it, and that is often the only way to know what one's own fire has done. */
export function hearCry(b: State, hit: Man, byEnemy: boolean): void {
  if (hit.inside || (hit.known >= SEEN && b.tick - hit.knownAt < 60) || !b.rngSee.chance(0.55)) return;
  const side = enemyOf(hit.side);
  let reach = b.setup.weather === 'rain' || b.vehicles.some((v) => v.state === 'ok' && Math.abs(v.speed) > 0.3 && Math.hypot(v.x - hit.x, v.y - hit.y) < 80) ? 45 : b.light < 0.3 ? 100 : 75;
  let ear: Man | null = null;
  for (const o of b.men) {
    if (o.side !== side || o.inside || !fit(o) || o.rests || o.pinned > 0.7) continue;
    const d = Math.hypot(o.x - hit.x, o.y - hit.y);
    if (d < reach) {
      reach = d;
      ear = o;
    }
  }
  if (!ear) return;
  const k = note(b, side, hit.team, hit.x, hit.y, clamp(reach * 0.2, 6, 16), 'sound', false);
  if (k && k.guess === 'unknown') k.guess = 'infantry';
  const way = compass(Math.atan2(hit.x - ear.x, hit.y - ear.y));
  b.shout(ear.team, `"${MEDIC[hit.team.tpl.nation]}" Somebody to the ${way} calls for help${byEnemy ? '. We have hit one' : ''}`, 1, 60, 'cry');
}

/** What the enemy of this man notices of an event: nothing, a noise from somewhere, or all of it. */
export function noticed(b: State, e: BattleEvent, side: Side, who: Man): BattleEvent | null {
  const t = who.team;
  const k = b.known[side].find((c) => c.team === t && c.lastSign >= 0);
  const v = who.inside ? t.vehicle : null;
  const seen = v ? v.known >= SEEN && b.tick - v.knownAt < 60 : who.known >= SEEN && b.tick - who.knownAt < 60;
  const name = k ? `${k.id}-${t.men.indexOf(who)}` : '';
  switch (e.type) {
    case 'shot':
      if (!k) return null;
      if (seen) return { ...e, shooter: name };
      // Heard, not seen: it seems to come from where they believe somebody is.
      return { ...e, at: { x: k.x, y: k.y }, from: { x: k.x, y: k.y }, fromLift: 1, shooter: '' };
    case 'casualty': return seen && k ? { ...e, soldier: name, team: k.id } : null;
    case 'nerve': return seen && k ? { ...e, team: k.id } : null;
    case 'vehicleHit': return seen && k ? { ...e, vehicle: k.id } : null;
    default: return e;
  }
}

/** Engines are heard long before they are seen. */
export function hearEngines(b: State): void {
  for (const v of b.vehicles) {
    if (v.state !== 'ok' && v.state !== 'gunDisabled') continue;
    if (Math.abs(v.speed) < 0.3 || (b.tick + v.team.men[0]!.id * 7) % 40 !== 0) continue;
    const side = enemyOf(v.team.side);
    let best = Infinity;
    for (const o of b.teams) if (o.side === side && !o.gone) best = Math.min(best, Math.hypot(o.centre.x - v.x, o.centre.y - v.y));
    const reach = v.def.kind === 'tank' || v.def.kind === 'assaultGun' || v.def.kind === 'tankDestroyer' ? 450 : 300;
    if (best > reach) continue;
    noise(b, v.x, v.y, 160);
    const k = note(b, side, v.team, v.x, v.y, clamp(best * 0.25, 15, 80), 'sound', false);
    if (k && k.guess === 'unknown') k.guess = 'vehicle';
  }
}

/** How far off men are heard on a quiet night, in metres. By day there is half of it, in rain or beside an engine nothing. */
const STEPS = { crawl: 5, sneak: 8, walk: 25, run: 45 };

/** Twigs, mess tins, water: whoever lies still and listens hears men who move, long before he sees them in the dark. */
export function hearMen(b: State): void {
  if (b.setup.weather === 'rain') return;
  const quiet = b.light < 0.35 ? 1 : 0.5;
  for (let i = 0; i < b.teams.length; i++) {
    const t = b.teams[i]!;
    if ((b.tick + i * 13) % 30 !== 0 || t.gone || drives(t)) continue;
    let loud = 0;
    let steps = 0;
    let who: Man | null = null;
    for (const m of t.men) {
      if (!fit(m) || m.inside || m.rides || b.tick - m.lastMoved > 5) continue;
      steps++;
      const wet = /Water|marsh|reeds|snow|Snow|ice/.test(b.world.surfaceAt(m.x, m.y));
      const r = STEPS[m.gait] * quiet * (wet ? 1.5 : 1);
      if (r > loud) {
        loud = r;
        who = m;
      }
    }
    if (!who || b.vehicles.some((v) => v.state === 'ok' && Math.abs(v.speed) > 0.3 && Math.hypot(v.x - who.x, v.y - who.y) < 100)) continue;
    loud *= 0.9 + 0.04 * Math.min(6, steps);
    let ear: Man | null = null;
    let near = loud;
    for (const o of b.men) {
      if (o.side === t.side || !able(o) || o.inside || o.rests || o.pinned > 0.2 || b.tick - o.lastMoved < 20 || b.tick - o.team.lastFired < 100 || b.tick - o.team.lastFire < 100) continue;
      const d = Math.hypot(o.x - who.x, o.y - who.y) * (o.house >= 0 ? 1.5 : 1);
      if (d < near) {
        near = d;
        ear = o;
      }
    }
    if (!ear || !b.rngSee.chance(0.85 - 0.5 * (near / loud))) continue;
    const side = enemyOf(t.side);
    const k = note(b, side, t, who.x, who.y, clamp(near * 0.35, 5, 16), 'sound', false);
    if (!k) continue;
    if (k.guess === 'unknown') k.guess = 'infantry';
    if (ear.team.dozes && near < loud * 0.7) sentry(b, ear.team);
    else if (k.level === 'sound') b.shout(ear.team, `Listen. Somebody moves out there, to the ${compass(Math.atan2(who.x - ear.x, who.y - ear.y))}`, 2, 60, 'steps');
  }
}

/** Once a second: knowledge gets old. */
export function forget(b: State): void {
  for (const m of b.men) {
    if (b.tick - m.knownAt > 30 && m.known > 0) m.known = Math.max(0, m.known * (m.known > 1 ? 0.8 : 0.965) - 0.004);
  }
  for (const v of b.vehicles) if (b.tick - v.knownAt > 40 && v.known > 0) v.known = Math.max(0, v.known * 0.9 - 0.01);
  for (const side of SIDES) {
    b.known[side] = b.known[side].filter((k) => {
      const old = b.tick - Math.abs(k.lastSign);
      const v = drives(k.team);
      // That tank is no enemy any more. If its crew is seen running, they are men like others.
      if (k.team.vehicle && !v && (k.guess === 'tank' || k.guess === 'vehicle')) {
        k.lastSign = -Math.max(1, Math.abs(k.lastSign));
        return old < 50;
      }
      if (k.lastSign < 0) return old < 200;
      // All of them out of the fight. Whoever saw that knows it. The others only notice that it is quiet there.
      if ((k.team.gone || !k.team.men.some((m) => fit(m))) && k.lastSeen > k.lastSign - 60) return old < 200;
      const inSight = v ? v.known >= SEEN && b.tick - v.knownAt < 30 : k.team.men.some((m) => fit(m) && visibleNow(b, m));
      if (inSight) {
        k.empty = null;
        const c = seenMiddle(b, k.team);
        if (c) {
          k.unc = Math.min(k.unc, 3);
          follow(k, c, 0.5);
        }
        const sure = v ? v.known >= RECOGNISED : k.team.men.some((m) => fit(m) && m.known >= RECOGNISED);
        k.level = sure ? 'identified' : 'seen';
        return true;
      }
      // Out of sight: they may have moved, and nobody is sure any more.
      if (k.level === 'identified' || k.level === 'seen') {
        if (b.tick - k.lastSeen > 40) k.level = 'suspected';
      }
      // Heads come up and go down all the time. Only somebody who was gone for a while is news again.
      if (k.announced === 'identified' && b.tick - k.lastSeen > 900) k.announced = 'seen';
      if (old > 100 && k.unc < 30 && foundEmpty(b, side, k)) return false;
      // A machine gun or a gun stays on the map for ten minutes after its last shot, and nobody expects it to wander about.
      const heavy = k.level !== 'sound' && (k.guess === 'machineGun' || k.guess === 'gun' || k.guess === 'tank');
      if (old > 80) k.unc = Math.min(70, k.unc + (heavy ? 0.06 : 0.12));
      return old < (k.level === 'sound' ? 900 : heavy ? 6000 : 4000);
    });
  }
}

/** Men of this side stand where the enemy was, or look right into the place from close by, and for some seconds there is nobody. One glance over the bank is not enough: he may lie flat behind it. */
function foundEmpty(b: State, side: Side, k: Known): boolean {
  const reach = b.lightAt(k.x, k.y) > 0.4 ? 24 : 11;
  const house = b.world.houseAt(k.x, k.y);
  const z = b.world.ground(k.x, k.y) + 0.8;
  for (const m of b.men) {
    if (m.side !== side || !fit(m) || m.inside || m.rests || m.pinned > 0.5) continue;
    const d = Math.hypot(m.x - k.x, m.y - k.y);
    if (d > reach || (house >= 0 && m.house !== house) || (d > 4 && b.world.clear(m.x, m.y, m.z + 1.5, k.x, k.y, z, m.house, house) < 0.25)) continue;
    // Somebody is still there, a few steps from where they think. They do not see him, but they feel that something is not right, and nobody says that the place is empty.
    if (k.team.men.some((e) => fit(e) && !e.inside && e.mood !== 'surrendered' && Math.hypot(e.x - k.x, e.y - k.y) < 18)) break;
    k.empty ??= b.tick;
    if (b.tick - k.empty < 80 || (m.team.phase === 'assault' && m.team.tries >= 2)) return false;
    if (k.level !== 'sound') {
      const left = b.men.filter((e) => e.side !== side && !e.gone && (e.health === 'dead' || e.health === 'down') && Math.hypot(e.x - k.x, e.y - k.y) < 15).length;
      b.shout(m.team, left ? 'They have left. Only those who fell are still here' : 'They have gone from here. The place is empty', 1, 60, 'found empty');
    }
    return true;
  }
  k.empty = null;
  return false;
}

/** What the enemy could hit from where we believe he is. One contact is worked out per call, the rest is added up. */
export function updateDanger(b: State, side: Side): void {
  let work: Known | null = null;
  let changed = false;
  // New contacts at once, moving ones at most once a second: a whole field of view is a lot of work.
  const calm = (b.tick >> 1) % 5 !== 0;
  for (const k of b.known[side]) {
    if (k.level === 'sound' && k.unc > 35) continue;
    const moved = Math.hypot(k.fieldAt.x - k.x, k.fieldAt.y - k.y);
    if (!k.field || (!calm && b.tick - k.fieldAt.tick > 30 && moved > Math.max(9, k.unc * 0.6)) || b.tick - k.fieldAt.tick > 1200) {
      if (!work || !k.field) work = k;
    }
  }
  if (work) {
    work.field = fieldOf(b, work);
    work.fieldAt = { x: work.x, y: work.y, tick: b.tick };
    changed = true;
  }
  if (!changed && b.tick % 50 !== 0) return;
  const grid = b.danger[side];
  grid.fill(0);
  for (const k of b.known[side]) {
    if (!k.field) continue;
    const age = b.tick - Math.abs(k.lastSign);
    const fresh = clamp(1.2 - age / 1800, 0.2, 1);
    const w = fresh * (k.guess === 'machineGun' || k.guess === 'tank' ? 1 : k.guess === 'gun' || k.guess === 'vehicle' ? 0.7 : k.guess === 'mortar' ? 0.15 : 0.5);
    const field = k.field;
    // In the dark or in fog he sees no further than anybody else. Beyond that there is only stray fire, unless a flare hangs over the field.
    const far = b.sightRange * (1.1 - 0.35 * b.mist);
    if (far > 420) {
      for (let i = 0; i < grid.length; i++) if (field[i]! > 0) grid[i] = 1 - (1 - grid[i]!) * (1 - w * field[i]!);
      continue;
    }
    for (let i = 0; i < grid.length; i++) {
      if (!(field[i]! > 0)) continue;
      const x = ((i % b.dangerCols) + 0.5) * DANGER_CELL;
      const y = (Math.floor(i / b.dangerCols) + 0.5) * DANGER_CELL;
      const over = Math.hypot(x - k.x, y - k.y) - far;
      const lit = over <= 0 || (b.mist < 0.5 && b.flares.some((f) => Math.hypot(f.x - x, f.y - y) < f.radius * 0.8));
      grid[i] = 1 - (1 - grid[i]!) * (1 - w * field[i]! * (lit ? 1 : 0.08 + 0.92 * Math.exp(-over / (far * 0.35))));
    }
  }
  // Where a friend has just been shot, everybody knows that somebody watches that place, whoever he is.
  for (let i = b.fallen.length - 1; i >= 0; i--) {
    const f = b.fallen[i]!;
    const age = b.tick - f.tick;
    if (age > 1800) break;
    if (f.side !== side) continue;
    const w = (fromTheSky(f.cause) ? 0.2 : 0.5) * (1 - age / 1800);
    const c = clamp((f.x / DANGER_CELL) | 0, 0, b.dangerCols - 1);
    const r = clamp((f.y / DANGER_CELL) | 0, 0, b.dangerRows - 1);
    const at = r * b.dangerCols + c;
    grid[at] = 1 - (1 - grid[at]!) * (1 - w);
  }
  if (!b.world.smokeAny) return;
  const { x0, y0, x1, y1 } = b.world.smokeBox;
  for (let r = Math.max(0, Math.floor(y0 / DANGER_CELL)); r < Math.min(b.dangerRows, y1 / DANGER_CELL); r++) {
    for (let c = Math.max(0, Math.floor(x0 / DANGER_CELL)); c < Math.min(b.dangerCols, x1 / DANGER_CELL); c++) {
      const x = c * DANGER_CELL;
      const y = r * DANGER_CELL;
      const m = (b.world.smokeAt(x + 2, y + 2) + b.world.smokeAt(x + 6, y + 2) + b.world.smokeAt(x + 2, y + 6) + b.world.smokeAt(x + 6, y + 6)) / 4;
      if (m > 0.02) grid[r * b.dangerCols + c]! *= Math.exp(-m * 6);
    }
  }
}

/** The likeliest spot of a contact: men hide at hedges, windows and walls. */
export function likelySpot(b: State, k: Known, towards: Vec2): { x: number; y: number; z: number; house: number } {
  const d = Math.hypot(towards.x - k.x, towards.y - k.y) || 1;
  const fx = (towards.x - k.x) / d;
  const fy = (towards.y - k.y) / d;
  let best: { x: number; y: number; z: number; house: number } | null = null;
  let score = -Infinity;
  if (k.guess !== 'tank' && k.guess !== 'vehicle') {
    for (const s of b.slots.near(k, Math.max(4, Math.min(k.unc + 2, 22)))) {
      const v = b.slots.score(s, k, fx, fy, 0);
      if (v > score) {
        score = v;
        best = { x: s.x, y: s.y, z: b.slots.floorHeight(s) + b.slots.eye(s), house: s.house };
      }
    }
  }
  return best ?? { x: k.x, y: k.y, z: b.world.ground(k.x, k.y) + 1.2, house: b.world.houseAt(k.x, k.y) };
}

/** Fields of fire from the same window or bank are the same for everybody, until the ground close to it changes. */
const fields = new WeakMap<State, { version: number; from: Map<string, { x: number; y: number; field: Float32Array }> }>();
const BLOCK = 6;

function fieldOf(b: State, k: Known): Float32Array {
  const { dangerCols: cols, dangerRows: rows, world: w } = b;
  const own = nearestTeam(b, k);
  const from = likelySpot(b, k, own ?? { x: w.W / 2, y: w.H / 2 });
  const reach = k.guess === 'machineGun' || k.guess === 'tank' || k.guess === 'gun' ? 420 : 260;
  let kept = fields.get(b);
  if (!kept) fields.set(b, (kept = { version: w.version, from: new Map() }));
  if (kept.version !== w.version) {
    const since = w.changes.filter((c) => c.version > kept!.version);
    for (const [id, f] of kept.from) if (since.some(({ area: a }) => f.x > a.x0 - 50 && f.x < a.x1 + 50 && f.y > a.y0 - 50 && f.y < a.y1 + 50)) kept.from.delete(id);
    kept.version = w.version;
  }
  const key = `${from.x.toFixed(1)} ${from.y.toFixed(1)} ${from.z.toFixed(1)} ${reach}`;
  const old = kept.from.get(key);
  if (old) return old.field;
  const out = new Float32Array(cols * rows);
  // Smoke comes and goes. It is counted where the danger of the moment is added up.
  const smoky = w.smokeAny;
  w.smokeAny = false;
  for (let r0 = 0; r0 < rows; r0 += BLOCK) {
    for (let c0 = 0; c0 < cols; c0 += BLOCK) {
      const far = Math.hypot((c0 + BLOCK / 2) * DANGER_CELL - from.x, (r0 + BLOCK / 2) * DANGER_CELL - from.y);
      if (far > reach + 40) continue;
      // Far away one in four is enough.
      const step = far < 230 ? 1 : 2;
      for (let r = r0; r < Math.min(rows, r0 + BLOCK); r += step) {
        for (let c = c0; c < Math.min(cols, c0 + BLOCK); c += step) {
          const x = Math.min(w.W - 0.5, (c + step / 2) * DANGER_CELL);
          const y = Math.min(w.H - 0.5, (r + step / 2) * DANGER_CELL);
          const d = Math.hypot(x - from.x, y - from.y);
          if (d > reach) continue;
          const seen = d < 6 ? 1 : w.clear(from.x, from.y, from.z, x, y, w.ground(x, y) + 1.1, from.house, w.houseAt(x, y));
          if (seen <= 0.12) continue;
          const v = Math.min(1, seen * 1.3) * (1 - 0.6 * (d / reach));
          for (let i = r; i < Math.min(rows, r + step); i++) for (let j = c; j < Math.min(cols, c + step); j++) out[i * cols + j] = v;
        }
      }
    }
  }
  w.smokeAny = smoky;
  kept.from.set(key, { x: from.x, y: from.y, field: out });
  return out;
}

function nearestTeam(b: State, k: Known): Vec2 | null {
  let best: Vec2 | null = null;
  let bestD = Infinity;
  for (const t of b.teams) {
    if (t.side !== k.side || t.gone) continue;
    const d = Math.hypot(t.centre.x - k.x, t.centre.y - k.y);
    if (d < bestD) {
      bestD = d;
      best = t.centre;
    }
  }
  return best;
}

export const turnBetween = (a: number, to: number): number => {
  let d = (to - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

export function refreshCentres(b: State): void {
  for (const t of b.teams) t.centre = teamCentre(t);
}
