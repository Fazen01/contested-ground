import type { Nerve } from '../shared/index.ts';
import { clamp } from '../shared/index.ts';
import { kits } from './data/kit.ts';
import { weapons } from './data/weapons.ts';
import { whereabouts } from './deeds.ts';
import type { Man, State, Team } from './state.ts';
import { able, enemyOf, fit, leaderOf } from './state.ts';
import { lower } from './words.ts';

/**
 * Two different things. Pinned: bullets close by hold his head down for seconds. Nerve: how much more he can take today.
 * A man can be pinned and calm, or safe in a cellar and finished.
 */

/** Something bad happened to him. Good leaders and old hands soften it. */
export function shake(b: State, m: Man, amount: number, _why: string): void {
  if (!fit(m)) return;
  // A man with something in front of his eyes that he wants to do does not look left or right.
  const steel = (1.25 - 0.1 * m.level - 0.3 * m.rec.traits.nerve) * (m.solo || m.errand ? 0.35 : 1);
  const lead = leaderNear(b, m);
  m.nerve = Math.max(0, m.nerve - amount * steel * (1 - 0.35 * lead));
}

/** 0 to 1: how much a leader close by helps him. His own sergeant, and the officer who lies down beside them all the more. */
export function leaderNear(b: State, m: Man): number {
  let own = 0;
  let officer = 0;
  for (const t of b.teams) {
    if (t.side !== m.side || t.gone) continue;
    const command = t.tpl.kind === 'platoonHq' || t.tpl.kind === 'companyHq';
    if (t !== m.team && !command) continue;
    const l = t.men.find((x) => x.leads);
    if (!l || l === m || !able(l)) continue;
    const d = Math.hypot(l.x - m.x, l.y - m.y);
    const reach = command ? 45 : 22;
    if (d >= reach) continue;
    const v = (1 - d / reach) * (0.4 + 0.6 * l.rec.traits.leadership) + 0.15;
    if (command) officer = Math.max(officer, v);
    else own = Math.max(own, v);
  }
  return Math.min(1, Math.max(own, officer) + 0.5 * Math.min(own, officer));
}

/** A friend is hit. Those who see it lose heart, most of all when it is their leader. */
export function shockFriends(b: State, hit: Man): void {
  const leader = hit.leads;
  // One shot out of nowhere, and always the right man. Nobody wants to be the next.
  const sniper = weapons[hit.lastCause]?.kind === 'sniper';
  for (const m of b.men) {
    if (m === hit || m.side !== hit.side || !fit(m) || m.inside) continue;
    const d = Math.hypot(m.x - hit.x, m.y - hit.y);
    if (d > 40) continue;
    const same = m.team === hit.team;
    if (!same && d > 22) continue;
    const near = 1 - d / 50;
    shake(b, m, (same ? 0.125 : 0.045) * near * (leader && same ? 1.7 : 1) * (hit.health === 'wounded' ? 0.4 : 1) * (sniper ? 1.5 : 1), 'friend');
    if (sniper && same) m.pinned = Math.min(1, m.pinned + 0.3 * near);
  }
  if (leader && hit.health !== 'wounded') {
    const t = hit.team;
    if (t.tpl.kind === 'platoonHq' || t.tpl.kind === 'companyHq') {
      for (const m of b.men) if (m.side === hit.side && fit(m) && Math.hypot(m.x - hit.x, m.y - hit.y) < 120) shake(b, m, t.tpl.kind === 'companyHq' ? 0.06 : 0.045, 'officer');
    }
    const next = leaderOf(t);
    if (next && next !== hit) {
      hit.leads = false;
      next.leads = true;
      next.book.led = { tick: b.tick, from: hit.rec.name, where: whereabouts(b, hit), under: 0, took: false };
      b.shout(t, `${sniper ? 'Sniper! ' : ''}${hit.rec.name} is hit. ${next.rec.name} takes over`, 2, 5);
    }
  }
  if (sniper && !leader && hit.health !== 'wounded') b.shout(hit.team, `Sniper! ${hit.rec.name} is hit. ${b.known[hit.side].some((k) => k.team.tpl.kind === 'sniper' && (k.level === 'seen' || k.level === 'identified')) ? 'Stay down' : 'Nobody saw where it came from'}`, 3, 40, 'sniper');
  // Seeing the enemy fall gives a little courage back.
  for (const m of b.men) {
    if (m.side === hit.side || !fit(m) || m.inside) continue;
    if (Math.hypot(m.x - hit.x, m.y - hit.y) < 150 && hit.known >= 1) m.nerve = Math.min(1, m.nerve + 0.012);
  }
}

/** Ten times a second for the fast part: the head comes up again when the fire stops. */
export function calmDown(b: State): void {
  for (const m of b.men) {
    if (m.pinned <= 0) continue;
    // Half gone in about 4 seconds for an old hand and 8 for a new man. A leader beside him is worth two seconds: up, look, shoot!
    const half = 96 - 8 * m.level - 18 * m.rec.traits.nerve - 24 * m.led;
    m.pinned *= Math.pow(0.5, 1 / half);
    if (b.tick - m.lastNearMiss > 40) m.pinned -= 0.003;
    if (m.pinned < 0.01) m.pinned = 0;
  }
}

/** Once a second for one man. */
export function feel(b: State, m: Man): void {
  if (!fit(m) || m.inside) return;
  const t = m.team;
  const lead = leaderNear(b, m);
  m.led = lead;
  let friends = 0;
  for (const f of t.men) if (f !== m && fit(f) && Math.hypot(f.x - m.x, f.y - m.y) < 22) friends++;
  if (!friends) for (const f of b.men) if (f.side === m.side && f !== m && fit(f) && Math.abs(f.x - m.x) < 20 && Math.abs(f.y - m.y) < 20) friends++;
  const underFire = b.tick - m.lastNearMiss < 60;
  const covered = (m.inSlot && m.slot!.h > 0.5) || m.hole > 0;

  if (m.pinned > 0.65) m.nerve -= 0.006 * (1.2 - m.rec.traits.nerve);
  if (friends === 0 && underFire && !m.solo && !m.errand) m.nerve -= 0.004;
  // Fire from the side or from behind is the worst there is. A stray bullet through the back window is not that.
  if (underFire && m.fireFrom && m.inSlot && m.slot && (m.slot.nx || m.slot.ny)) {
    const d = Math.hypot(m.fireFrom.x - m.x, m.fireFrom.y - m.y) || 1;
    if ((m.slot.nx * (m.fireFrom.x - m.x) + m.slot.ny * (m.fireFrom.y - m.y)) / d < -0.1) m.nerve -= 0.008 * Math.min(1, 0.06 + m.pinned * 2.6);
  }
  // They are coming over the bank. Men with their heads down feel it first.
  let upon = 0;
  for (const e of b.men) if (e.side !== m.side && fit(e) && e.team.phase === 'assault' && e.team.tries >= 2 && Math.abs(e.x - m.x) < 22 && Math.abs(e.y - m.y) < 22 && e.pinned < 0.6) upon++;
  if (upon && t.phase !== 'assault') m.nerve -= 0.02 * Math.min(3, upon / (friends + 1)) * (0.5 + m.pinned) * (1.3 - m.rec.traits.nerve);
  // A tank close by: terror without something to stop it, comfort when it is ours.
  for (const v of b.vehicles) {
    if (v.state !== 'ok' && v.state !== 'immobilised' && v.state !== 'gunDisabled') continue;
    const d = Math.hypot(v.x - m.x, v.y - m.y);
    if (v.team.side === m.side) {
      if (d < 40 && m.nerve < m.base) m.nerve += 0.0012;
    } else if (d < 70 && v.known >= 1) {
      const armed = t.men.some((o) => fit(o) && (o.weapon.kind === 'rocket' || o.weapon.kind === 'atGun')) || (t.ammo[kits[t.tpl.nation].closeTank ?? ''] ?? 0) > 0;
      m.nerve -= (armed ? 0.001 : 0.005) * (1 - d / 80) * (covered ? 0.6 : 1);
    }
  }
  if (!underFire) {
    const rest = 0.0006 + 0.0026 * lead + (covered ? 0.0008 : 0) + (friends > 1 ? 0.0005 : 0);
    const ceiling = m.base * (m.hurt ? 0.8 : 1);
    if (m.nerve < ceiling) m.nerve = Math.min(ceiling, m.nerve + rest);
  } else if (lead > 0.4 && m.nerve < m.base * 0.7) m.nerve += 0.0015 * lead;
  m.nerve = clamp(m.nerve, 0, 1);

  if (faceToFace(b, m)) {
    if (m.rests) {
      m.notes.push('surprised in his sleep');
      if (t.men.filter((o) => o.notes.includes('surprised in his sleep')).length === 2) b.highlight(5, m, 'Without a shot', `The ${lower(t.tpl.name)} is taken in its sleep`);
    }
    become(b, m, 'surrendered', friends);
    return;
  }
  if (b.tick - m.lastMoved > 10) m.tired = Math.max(0, m.tired - 0.0045 * (0.6 + m.rec.traits.fitness));
  setMood(b, m, friends, covered);
}

function setMood(b: State, m: Man, friends: number, covered: boolean): void {
  const was = m.mood;
  const since = b.tick - m.moodSince;
  let to: Nerve = was;
  if (was === 'steady' || was === 'shaken') {
    if (m.nerve < 0.13 && (m.pinned > 0.15 || b.tick - m.lastNearMiss < 100)) to = breaking(b, m, friends, covered);
    else to = m.nerve < 0.3 ? 'shaken' : m.nerve > 0.36 ? 'steady' : was;
  } else if (was === 'frozen' && since > 200 && m.team.lone && friends === 0 && m.nerve < 0.12 && leftBehind(b, m) && b.rngMen.chance(0.04)) to = 'surrendered';
  else if (was === 'frozen' && since > 150 && m.nerve > 0.17 && m.pinned < 0.3) to = 'shaken';
  else if (was === 'fleeing' && since > 250 && b.tick - m.lastNearMiss > 150 && nearestFoe(b, m) > 90) {
    m.nerve = Math.max(m.nerve, 0.2);
    to = 'shaken';
  }
  if (to !== was) become(b, m, to, friends);
}

/** All his comrades are gone, the enemy is close and nobody of his own side is: he waves something white. */
function leftBehind(b: State, m: Man): boolean {
  let foes = 0;
  for (const o of b.men) {
    if (o === m || o.inside || !able(o)) continue;
    const d = Math.hypot(o.x - m.x, o.y - m.y);
    if (o.side === m.side ? d < 70 : false) return false;
    if (o.side !== m.side && d < 90) foes++;
  }
  return foes >= 3;
}

/** They stand over him, more of them than of us, and he has his head down or cannot think any more. */
function faceToFace(b: State, m: Man): boolean {
  if (m.mood === 'surrendered' || (!m.rests && m.up && m.mood !== 'frozen' && m.pinned < 0.4 && m.nerve > 0.3)) return false;
  let foes = 0;
  let friends = 0;
  let near = Infinity;
  for (const o of b.men) {
    if (o === m || o.inside || !able(o) || o.floor !== m.floor) continue;
    const d = Math.hypot(o.x - m.x, o.y - m.y);
    if (d > 10) continue;
    if (o.side === m.side) friends += o.rests ? 0 : 1;
    else if (o.pinned < 0.8 && b.world.clear(o.x, o.y, o.z + 1.2, m.x, m.y, m.z + 0.7, o.house, m.house) > 0.3) {
      foes++;
      near = Math.min(near, d);
    }
  }
  if (near > 6 || foes <= friends) return false;
  // A hand over the mouth and a bayonet in front of his eyes.
  if (m.rests) return b.rngMen.chance(0.5);
  return b.rngMen.chance(m.mood === 'frozen' ? 0.6 : 0.15 + 0.5 * (1 - m.nerve));
}

function become(b: State, m: Man, to: Nerve, friends: number): void {
  m.mood = to;
  m.moodSince = b.tick;
  if (to === 'surrendered') {
    m.way = [];
    m.busy = 0;
    m.then = null;
    m.up = false;
    b.shout(m.team, `${m.rec.name} gives up`, 2, 10);
    // It is easier not to be the last one.
    for (const f of m.team.men) if (f !== m && fit(f) && f.nerve < 0.3 && Math.hypot(f.x - m.x, f.y - m.y) < 12) f.nerve = Math.min(f.nerve, 0.1);
  }
  // Hands go up, backs are turned: whoever sees that knows that it is going his way.
  if (to === 'surrendered' || to === 'fleeing') for (const e of b.men) if (e.side !== m.side && fit(e) && Math.hypot(e.x - m.x, e.y - m.y) < 45) e.nerve = Math.min(1, e.nerve + (e.team.phase === 'assault' ? 0.06 : 0.03));
  if (to === 'surrendered' || to === 'fleeing' || to === 'frozen') {
    const last = m.team.told[`nerve ${to}`] ?? -9999;
    if (b.tick - last > 200) {
      m.team.told[`nerve ${to}`] = b.tick;
      const why = m.pinned > 0.6 ? 'heavy fire' : friends === 0 ? 'alone' : m.team.men.filter((x) => !fit(x)).length > m.team.men.length / 2 ? 'too many friends lost' : 'too much';
      b.tell({ type: 'nerve', at: { x: m.x, y: m.y }, team: m.team.id, side: m.side, to, because: why }, to === 'surrendered' ? undefined : m.side, m);
    }
  }
  if (to === 'fleeing' || to === 'frozen') {
    m.way = [];
    m.track = -1;
    m.dash = false;
    m.target = null;
    m.spot = null;
    if (to === 'frozen') {
      m.up = false;
      m.duckUntil = b.tick + 150;
    }
    for (const f of m.team.men) if (f !== m && fit(f) && Math.hypot(f.x - m.x, f.y - m.y) < 30) f.nerve = Math.max(0, f.nerve - (to === 'fleeing' ? 0.035 : 0.012));
    if (to === 'fleeing') b.shout(m.team, `${m.rec.name} runs`, 2, 20);
  }
}

/** What a man does when he cannot take any more depends on where he is. */
function breaking(b: State, m: Man, friends: number, covered: boolean): Nerve {
  // He gives up to men who stand there and could shoot him, not to somebody who lies in a hole himself and shakes.
  const foes = threats(b, m);
  if (foes > friends && (friends === 0 || m.pinned > 0.4)) return 'surrendered';
  // Running is only possible when his head is not held down.
  if (m.pinned > 0.7 || (covered && b.rngMen.chance(0.55)) || b.rngMen.chance(0.25)) return 'frozen';
  return 'fleeing';
}

/** Enemies close by who see him and are able to do something about it. */
function threats(b: State, m: Man): number {
  let n = 0;
  for (const e of b.men) {
    if (e.side === m.side || e.inside || e.rests || !able(e) || e.pinned > 0.7) continue;
    const d = Math.hypot(e.x - m.x, e.y - m.y);
    if (d < 28 && (d < 6 || b.world.clear(e.x, e.y, e.z + 1.3, m.x, m.y, m.z + 0.7, e.house, m.house) > 0.15)) n++;
  }
  return n;
}

export function nearestFoe(b: State, m: Man): number {
  let best = Infinity;
  const other = enemyOf(m.side);
  for (const e of b.men) {
    if (e.side !== other || !fit(e) || e.mood === 'fleeing') continue;
    const d = Math.hypot(e.x - m.x, e.y - m.y);
    if (d < best) best = d;
  }
  return best;
}

/** Share of the team that can still do its job, 0 to 1, and the average nerve of those. */
export function teamState(t: Team): { able: number; left: number; nerve: number; pinned: number } {
  let n = 0;
  let left = 0;
  let nerve = 0;
  let pinned = 0;
  for (const m of t.men) {
    if (!fit(m)) continue;
    left++;
    nerve += m.nerve;
    pinned += m.pinned;
    if ((m.mood === 'steady' || m.mood === 'shaken') && !m.solo && !m.errand) n++;
  }
  return { able: n, left, nerve: left ? nerve / left : 0, pinned: left ? pinned / left : 0 };
}
