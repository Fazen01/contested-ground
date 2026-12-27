import type { Vec2 } from '../shared/index.ts';
import { kits } from './data/kit.ts';
import { deed, whereabouts } from './deeds.ts';
import { throwGrenade } from './fire.ts';
import { antiTank, leaveSlot } from './men.ts';
import type { Slot } from './slots.ts';
import type { Known, Man, State, Team } from './state.ts';
import { able, fit } from './state.ts';
import { shake } from './nerve.ts';
import { likelySpot, visibleNow } from './see.ts';
import { begin } from './teams.ts';
import { lower } from './words.ts';

/**
 * Now and then, when a team lies stuck in front of a machine gun or a tank, one man with strong nerves goes at it alone: he leaves the others,
 * works his way close through dead ground and does it with grenades. Nobody orders it. It fails as often as it works, and it is what
 * people tell each other afterwards.
 */

/** Grenades reach this far with some hope of a hit, and a Panzerfaust hits a tank from here. */
const THROW = 16;
const dist = (a: Vec2, c: Vec2): number => Math.hypot(a.x - c.x, a.y - c.y);

export interface Solo {
  contact: string;
  tank: boolean;
  x: number;
  y: number;
  phase: 'out' | 'act' | 'back';
  since: number;
  /** Grenades he still wants to throw. */
  left: number;
  next: number;
  kills: number;
  /** Found them gone and tried once more. */
  again: boolean;
  /** The rest of his way while he lies still. */
  kept: Man['way'];
}

/** Once a second for every team. */
export function dare(b: State, t: Team): void {
  if (t.vehicle || t.riding || b.tick < 300 || b.withdrawing[t.side]) return;
  const o = t.order?.kind;
  if (o === 'fallBack' || o === 'sneak' || o === 'ambush' || o === 'assault' || o === 'fast') return;
  const went = b.solos.filter((s) => s.side === t.side);
  if (went.length >= 2 || went.some((s) => b.tick - s.tick < 3000 || s.team === t.id)) return;
  const kit = kits[t.tpl.nation];
  const grenades = (t.ammo[kit.grenade] ?? 0) >= 2;
  const faust = kit.closeTank !== null && (t.ammo[kit.closeTank] ?? 0) > 0;
  const shot = b.tick - t.lastFire < 200;
  if ((!(grenades && shot) && !faust) || t.men.filter(able).length < 3) return;
  for (const k of b.known[t.side]) {
    const tank = k.team.vehicle;
    if (k.unc > 7 || k.lastSign < 0 || b.tick - Math.max(k.lastFire, tank ? k.lastSeen : -9999) > (tank ? 600 : 250) || k.level === 'sound' || (k.level === 'suspected' && k.unc > 5)) continue;
    if (tank ? !faust || !manned(k) : !grenades || !shot) continue;
    const d = dist(k, t.centre);
    if (d < 20 || d > 65) continue;
    if (!b.rngMen.chance(tank ? 0.05 : k.guess === 'machineGun' ? 0.05 : 0.015)) continue;
    const m = volunteer(t, tank !== null);
    const way = m && approach(b, m, k);
    if (!m || !way) return;
    m.way = way;
    m.gait = 'sneak';
    m.track = -1;
    m.target = null;
    m.solo = { contact: k.id, tank: tank !== null, x: k.x, y: k.y, phase: 'out', since: b.tick, left: Math.min(4, t.ammo[kit.grenade] ?? 0), next: 0, kills: m.kills, kept: [], again: false };
    b.solos.push({ side: t.side, team: t.id, tick: b.tick });
    m.brave += 2;
    b.shout(t, tank ? `${m.rec.name} goes after the tank alone!` : `${m.rec.name} goes forward alone with his grenades!`, 3);
    // The others see what he is up to and keep their heads down over there.
    if (!tank && (!t.order || o === 'hold') && !t.queue.length) begin(b, t, { kind: 'fire', path: [], target: { x: k.x, y: k.y }, contact: k.id, own: true });
    return;
  }
}

const manned = (k: Known): boolean => k.team.vehicle !== null && (k.team.vehicle.state === 'ok' || k.team.vehicle.state === 'immobilised');

function volunteer(t: Team, tank: boolean): Man | null {
  let best: Man | null = null;
  for (const m of t.men) {
    if (!able(m) || m.leads || m.busy > 0 || m.helps || m.guards || m.fetch || m.carries || m.hurt || m.floor > 0 || m.pinned > 0.3 || m.nerve < 0.5 || m.tired > 0.7) continue;
    if (m.weapon.kind !== 'rifle' && m.weapon.kind !== 'semiRifle' && m.weapon.kind !== 'smg') continue;
    if (m.rec.traits.nerve < 0.62 || (tank && m.rec.traits.initiative <= 0.45 && m.level <= 1)) continue;
    if (!best || m.rec.traits.nerve > best.rec.traits.nerve) best = m;
  }
  return best;
}

/** What they can see of a man who crawls, for every square metre between him and them. */
function watched(b: State, m: Man, k: Known): Float32Array {
  const w = b.world;
  const seen = new Float32Array(w.W * w.H);
  const x0 = Math.max(0, Math.floor(Math.min(m.x, k.x) - 26));
  const y0 = Math.max(0, Math.floor(Math.min(m.y, k.y) - 26));
  const x1 = Math.min(w.W - 2, Math.ceil(Math.max(m.x, k.x) + 26));
  const y1 = Math.min(w.H - 2, Math.ceil(Math.max(m.y, k.y) + 26));
  // They lie spread out, so there are eyes to the left and right of the place he knows.
  const d = dist(k, m) || 1;
  const side = k.team.vehicle ? 0 : 12;
  const spread = [0, side, -side].slice(0, side ? 3 : 1).map((o) => ({ ...k, x: k.x + ((m.y - k.y) / d) * o, y: k.y - ((m.x - k.x) / d) * o }));
  const others = b.known[m.side].filter((o) => o !== k && o.lastSign >= 0 && b.tick - o.lastSign < 1500 && o.unc < 12 && dist(o, m) < 200).sort((p, q) => dist(p, m) - dist(q, m)).slice(0, 2);
  const eyes = [...spread, ...others].map((e) => ({ ...likelySpot(b, e, m), high: e.team.vehicle ? 1.2 : 0.3 }));
  for (let y = y0; y < y1; y += 2) {
    for (let x = x0; x < x1; x += 2) {
      if (w.walk[w.index(x + 1, y + 1)]! <= 0) continue;
      let f = 0;
      for (const e of eyes) f = Math.max(f, w.clear(e.x, e.y, e.z + e.high, x + 1, y + 1, w.ground(x + 1, y + 1) + 0.4));
      for (const i of [y * w.W + x, y * w.W + x + 1, (y + 1) * w.W + x, (y + 1) * w.W + x + 1]) seen[i] = f * 9;
    }
  }
  return seen;
}

/** A way to within a throw of them, mostly where they cannot see him. None if there is no such way: he is brave, not mad. */
function approach(b: State, m: Man, k: Known): Man['way'] | null {
  const w = b.world;
  const seen = watched(b, m, k);
  const view = (x: number, y: number): number => (w.inside(x, y) ? seen[w.index(x, y)]! / 9 : 1);
  const spots: { x: number; y: number; v: number; slot: Slot | null }[] = [];
  const others = (p: Vec2): number => b.known[m.side].filter((o) => o !== k && o.lastSign >= 0 && b.tick - o.lastSign < 1200 && dist(o, p) < 30).length * 40;
  const v = k.team.vehicle;
  if (v) {
    // A Panzerfaust needs to see the tank: from the edge of a bank or a ditch, best from the side or from behind.
    for (const c of b.slots.near(k, 30)) {
      const d = dist(c, v);
      if (c.owner || c.house >= 0 || d < 12 || d > 28 || dist(c, m) > 70) continue;
      if (w.clear(c.x, c.y, b.slots.floorHeight(c) + b.slots.eye(c), v.x, v.y, v.z + v.def.size.height * 0.7) < 0.3) continue;
      spots.push({ x: c.x, y: c.y, slot: c, v: dist(c, m) + others(c) + Math.cos(Math.atan2(c.x - v.x, c.y - v.y) - v.heading) * 14 });
    }
  } else {
    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI) / 7;
      const p = b.nav.free({ x: k.x + Math.sin(a) * THROW, y: k.y + Math.cos(a) * THROW }, 3);
      if (p && w.houseAt(p.x, p.y) < 0 && dist(p, m) < 65) spots.push({ ...p, slot: null, v: dist(p, m) + view(p.x, p.y) * 40 + others(p) });
    }
  }
  spots.sort((p, q) => p.v - q.v);
  for (const p of spots.slice(0, 3)) {
    const found = b.nav.find(m, p, { limit: 6000, haste: 1, seen });
    if (!found) continue;
    let length = 0;
    let open = 0;
    for (let i = 0; i + 1 < found.points.length; i++) {
      const q = found.points[i]!;
      const r = found.points[i + 1]!;
      const d = dist(q, r);
      const n = Math.max(1, Math.round(d / 2));
      length += d;
      for (let j = 0; j < n; j++) open += (view(q.x + ((r.x - q.x) * j) / n, q.y + ((r.y - q.y) * j) / n) * d) / n;
    }
    if (length > 90 || open > 7) continue;
    leaveSlot(m);
    if (p.slot) {
      m.slot = p.slot;
      p.slot.owner = m.rec.id;
    }
    return found.points.slice(1).map((q) => ({ x: q.x, y: q.y, floor: 0 }));
  }
  return null;
}

/** What he does out there, instead of everything the others do. */
export function alone(b: State, m: Man): void {
  const s = m.solo!;
  const t = m.team;
  m.up = true;
  if (s.phase === 'back') {
    if (!m.way.length || dist(m, t.centre) < 10) m.solo = null;
    else m.gait = m.pinned > 0.3 ? 'crawl' : 'sneak';
    return;
  }
  const k = b.known[m.side].find((x) => x.id === s.contact);
  if (!k || b.tick - s.since > 3000 || ((t.order?.kind === 'fallBack' || b.withdrawing[m.side]) && dist(m, k) > (s.tank ? 75 : 35)) || (k.team.vehicle && !manned(k) && s.left > 0) || dist(k, s) > 40) {
    turnBack(b, m);
    return;
  }
  // Too much of it: he presses himself into the ground and waits.
  if (m.pinned > (m.way.length || s.kept.length ? 0.6 : 0.7)) {
    if (m.way.length) s.kept = m.way;
    m.way = [];
    m.up = false;
    m.pose = 'prone';
    m.act = 'hide';
    return;
  }
  if (s.phase === 'out') {
    if (s.kept.length && m.pinned < 0.3) {
      m.way = s.kept;
      s.kept = [];
    }
    if (m.way.length) {
      // Bent low where nobody sees him, flat on his belly where they might.
      m.gait = b.world.clear(k.x, k.y, b.world.ground(k.x, k.y) + 1.1, m.x, m.y, m.z + 0.9) > 0.08 ? 'crawl' : 'sneak';
      if (s.tank || dist(m, k) > THROW - 1) return;
    } else if (s.kept.length) {
      m.up = false;
      m.act = 'hide';
      return;
    }
    m.way = [];
    // They have moved along the hedge since he started. Once more, from here.
    if (dist(m, k) > (s.tank ? 34 : 29)) {
      const again = s.again ? null : approach(b, m, k);
      if (!again) {
        turnBack(b, m);
        return;
      }
      s.again = true;
      Object.assign(s, { x: k.x, y: k.y });
      m.way = again;
      return;
    }
    s.phase = 'act';
    s.next = b.tick + 10;
  }
  if (s.tank) {
    m.pose = m.inSlot && m.slot!.h > 1.02 ? 'stand' : 'crouch';
    const had = m.lastShot;
    antiTank(b, m);
    if (m.lastShot !== had) {
      s.left = 0;
      s.next = b.tick + 15;
    }
    if (s.left === 0 && b.tick >= s.next + 15) verdict(b, m, k);
    else if (b.tick - s.next > 200) turnBack(b, m);
    return;
  }
  m.pose = 'prone';
  m.act = 'hide';
  if (b.tick < s.next) return;
  if (s.left <= 0) {
    verdict(b, m, k);
    return;
  }
  const id = kits[t.tpl.nation].grenade;
  let at: Vec2 = k;
  let near = 30;
  for (const e of b.men) {
    if (e.side === m.side || !fit(e) || !visibleNow(b, e) || dist(e, k) > 10) continue;
    const d = dist(e, m);
    if (d < near) {
      near = d;
      at = e;
    }
  }
  if ((t.ammo[id] ?? 0) <= 0 || b.men.some((f) => f !== m && f.side === m.side && fit(f) && dist(f, at) < 9)) {
    s.left = 0;
    return;
  }
  t.ammo[id]!--;
  s.left--;
  s.next = b.tick + 45 + b.rngMen.int(0, 15);
  m.pose = 'crouch';
  m.heading = Math.atan2(at.x - m.x, at.y - m.y);
  m.act = 'throw';
  m.busy = 14;
  const goal = { x: at.x, y: at.y };
  m.then = () => throwGrenade(b, m, id, goal.x, goal.y);
}

/** The smoke clears. Is it done? */
function verdict(b: State, m: Man, k: Known): void {
  const s = m.solo!;
  const t = m.team;
  const v = k.team.vehicle;
  // Grenades out of nowhere, from a few steps away: that breaks men who have stood hours of shelling.
  const there = k.team.men.filter((e) => fit(e) && dist(e, k) < 13);
  if (!v) for (const e of there) shake(b, e, m.kills > s.kills ? 0.35 : 0.15, 'grenades');
  const done = v ? !manned(k) : m.kills > s.kills && (m.kills - s.kills > 1 || !there.some((e) => e.pinned < 0.5 && e.mood === 'steady'));
  const what = v ? `the ${v.def.name}` : k.guess === 'machineGun' ? 'the machine gun' : k.guess === 'gun' || k.guess === 'mortar' ? `the ${k.guess}` : 'them';
  if (done) {
    m.brave += 3;
    const machineGun = k.guess === 'machineGun';
    deed(b, m, v ? 'tank' : 'alone', v || machineGun ? 3 : 2, `went at ${v ? `a ${v.def.name}` : machineGun ? 'a machine gun' : 'an enemy position'} ${whereabouts(b, k)} alone and put it out${v ? '' : ' with hand grenades'}`);
    m.notes.push(v ? `knocked out a ${v.def.name} alone, on foot` : 'put out an enemy position alone, with grenades');
    for (const f of b.men) if (f.side === m.side && fit(f) && dist(f, m) < 90) f.nerve = Math.min(1, f.nerve + 0.08);
    b.shout(t, `${m.rec.name} has got ${what}!`, 3);
    b.highlight(7.5, m, m.rec.name, `${m.rec.name} of the ${lower(t.tpl.name)} goes at ${what === 'them' ? 'the enemy in front of them' : what} alone and puts ${what === 'them' ? 'them' : 'it'} out${v ? '' : ' with grenades'}`);
  } else b.shout(t, m.kills > s.kills && !v ? `${m.rec.name} hit somebody over there. He is coming back` : `${m.rec.name} could not get ${what}. He is coming back`, 2);
  goBack(b, m);
}

function turnBack(b: State, m: Man): void {
  b.shout(m.team, `${m.rec.name} cannot get at them. He turns back`, 1);
  goBack(b, m);
}

function goBack(b: State, m: Man): void {
  const s = m.solo!;
  s.phase = 'back';
  s.kept = [];
  m.gait = 'sneak';
  const found = b.nav.find(m, m.team.centre, { limit: 6000, haste: 1.2, open: 1, danger: { grid: b.danger[m.side], cols: b.dangerCols, weight: 8 } });
  if (found) m.way = found.points.slice(1).map((q) => ({ x: q.x, y: q.y, floor: 0 }));
  else m.solo = null;
}

/** He did not come back, or his nerves gave way out there. */
export function failed(b: State, m: Man): void {
  const s = m.solo!;
  m.solo = null;
  if (fit(m) || s.phase === 'back') return;
  deed(b, m, s.tank ? 'tank' : 'alone', 2, `went at ${s.tank ? 'a tank' : 'an enemy position'} ${whereabouts(b, s)} alone when his team lay stuck, and was hit on the way`, true);
  b.highlight(5.5, m, m.rec.name, `${m.rec.name} of the ${lower(m.team.tpl.name)} goes at ${s.tank ? 'a tank' : 'an enemy position'} alone and does not get there`);
}
