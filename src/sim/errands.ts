import type { Vec2 } from '../shared/index.ts';
import { dist } from '../shared/index.ts';
import { burnsNear } from './burning.ts';
import { carryShells } from './carriers.ts';
import { count, deed, foesOf, underWhat, whereabouts } from './deeds.ts';
import { dangerAt, leaveSlot } from './men.ts';
import type { Man, State, Team } from './state.ts';
import { able, fit } from './state.ts';
import { inText, lower } from './words.ts';

/**
 * Two things men did for each other that no order covers: one crawls out to a friend who lies hit in the open and drags him in, and one stays behind at the gun so that the others get away.
 * While he is at it he belongs to nobody but himself.
 */
export interface Errand {
  kind: 'rescue' | 'cover' | 'shells';
  /** out to him, over him, back with him; at the gun, after the others */
  phase: 'out' | 'tie' | 'back' | 'stay' | 'after';
  since: number;
  /** Where he came from, where the others go, or where the shells lie. */
  home: Vec2;
  who: Man | null;
  /** The others see what he does and do not shoot at him. */
  spared: boolean;
  /** Times it was close. */
  near: number;
  lastNear: number;
  /** The rest of his way while he lies still. */
  kept: Man['way'];
  /** Who depends on him. */
  others: Man[];
  /** For the story. */
  where: string;
  under: string;
}

const free = (m: Man): boolean => able(m) && !m.rides && m.busy === 0 && !m.carries && !m.helps && !m.guards && !m.fetch && !m.hurt && m.floor === 0;

// ---------------------------------------------------------------- somebody lies out there

/** Once a second. The usual help goes only where it is safe (care.ts). This is for the man nobody can get to, and somebody goes all the same. */
export function goOut(b: State): void {
  for (const w of b.men) {
    if (w.health !== 'down' || w.gone || w.carriedBy || w.house >= 0 || w.inside || w.bleedOut === 0 || b.tick - w.lastHitTick < 80 || b.tick - w.lastHitTick > 6000 || (w.id + b.tick / 10) % 2 >= 1) continue;
    if (b.withdrawing[w.side] || b.men.some((h) => h.helps === w || h.errand?.who === w)) continue;
    const danger = dangerAt(b, w.side, w.x, w.y);
    if (danger < 0.12 || burnsNear(b, w.x, w.y) || b.rescues[w.side] >= 4 || b.men.some((h) => h.side === w.side && h.errand?.kind === 'rescue')) continue;
    const best = whoGoes(b, w, danger);
    if (!best) continue;
    const found = b.nav.find(best, w, { limit: 6000, haste: 1, danger: { grid: b.danger[w.side], cols: b.dangerCols, weight: 1.5 } });
    if (!found) continue;
    let length = 0;
    for (let i = 1; i < found.points.length; i++) length += dist(found.points[i - 1]!, found.points[i]!);
    if (length > 60) continue;
    b.rescues[w.side]++;
    const home = { x: best.x, y: best.y };
    leaveSlot(best);
    best.track = -1;
    best.target = null;
    best.way = found.points.slice(1).map((q) => ({ x: q.x, y: q.y, floor: 0 }));
    // In the west both sides often held their fire when a man was plainly fetching a wounded one. In the east hardly ever.
    const east = b.teams.some((o) => o.tpl.nation === 'su');
    best.errand = {
      kind: 'rescue', phase: 'out', since: b.tick, home, who: w, spared: b.rngMen.chance((east ? 0.1 : 0.4) + (best.rec.role === 'medic' ? 0.25 : 0)), near: 0, lastNear: best.lastNearMiss, kept: [], others: [],
      where: whereabouts(b, w), under: underWhat(b, best.team),
    };
    b.shout(best.team, `${best.rec.name} is going out to get ${w.rec.name}!`, 3, 5);
    return;
  }
}

function whoGoes(b: State, w: Man, danger: number): Man | null {
  let best: Man | null = null;
  let top = 0;
  for (const m of b.men) {
    if (m.side !== w.side || !free(m) || m.way.length || m.house >= 0) continue;
    const medic = m.rec.role === 'medic';
    const d = dist(m, w);
    if (d < 6 || d > (medic ? 55 : 38)) continue;
    if (!medic && (m.team !== w.team || m.leads || m.weapon.kind === 'lmg' || m.weapon.kind === 'mmg' || m.rec.traits.nerve < 0.55)) continue;
    const p = m.team;
    if (p.vehicle || p.broken || p.holdFire || p.phase === 'moving' || p.phase === 'rush' || p.phase === 'assault' || (p.order && p.order.kind !== 'hold' && p.order.kind !== 'fire')) continue;
    if (m.pinned > 0.35 || m.nerve < 0.48 || m.tired > 0.75 || p.men.filter(able).length < 3) continue;
    // Not into a storm. He waits until it lets up a little.
    if (danger > 0.8 || b.tick - w.lastNearMiss < 50) continue;
    const v = m.rec.traits.nerve * 0.6 + m.nerve * 0.4 + (medic ? 0.4 : 0) - d / 120 - danger * 0.3;
    if (v > top) {
      top = v;
      best = m;
    }
  }
  return best && b.rngMen.chance(best.rec.role === 'medic' ? 0.06 : 0.018 + 0.05 * Math.max(0, best.rec.traits.nerve - 0.55)) ? best : null;
}

// ---------------------------------------------------------------- somebody stays at the gun

/** The team falls back with the enemy at its throat. The man at the light machine gun may stay for another half minute. */
export function stayBehind(b: State, t: Team, goal: Vec2): void {
  if (t.vehicle || b.tick - t.lastFire > 400) return;
  const others = t.men.filter(able);
  if (others.length < 3) return;
  const foe = b.known[t.side].filter((k) => k.lastSign >= 0 && k.unc < 12 && b.tick - Math.max(k.lastFire, k.lastSeen) < 250 && !k.team.vehicle).sort((p, q) => dist(p, t.centre) - dist(q, t.centre))[0];
  if (!foe || dist(foe, t.centre) > 170 || dist(foe, t.centre) < 18) return;
  const m = others.find((x) => (x.weapon.kind === 'lmg' || x.weapon.kind === 'autoRifle') && free(x) && x.inSlot && x.pinned < 0.5 && x.nerve > 0.48 && x.rec.traits.nerve > 0.5 && !x.leads);
  if (!m || (t.ammo[m.weapon.id] ?? 0) + m.mag < m.weapon.magazine) return;
  if (!b.rngMen.chance(0.35 + 0.8 * (m.rec.traits.nerve - 0.5))) return;
  m.errand = {
    kind: 'cover', phase: 'stay', since: b.tick, home: { ...goal }, who: null, spared: false, near: 0, lastNear: m.lastNearMiss, kept: [],
    others: others.filter((o) => o !== m), where: whereabouts(b, m), under: underWhat(b, t),
  };
  t.fireAt = { x: foe.x, y: foe.y, z: b.world.ground(foe.x, foe.y) + 0.8, spread: 3, until: b.tick + 520, contact: foe.id };
  b.shout(t, `${m.rec.name} stays at the gun until the others are away!`, 3, 5);
}

/** The others are far enough, or it cannot be done any longer. */
function enough(b: State, m: Man, e: Errand): boolean {
  // Nobody gets up in the middle of it.
  if (m.pinned > 0.55 && b.tick - e.since < 900) return false;
  if (b.tick - e.since > 520 || m.nerve < 0.25) return true;
  if (m.mag <= 0 && (m.team.ammo[m.weapon.id] ?? 0) <= 0) return true;
  if (b.men.some((f) => f.side !== m.side && fit(f) && dist(f, m) < 14)) return true;
  return b.tick - e.since > 120 && e.others.every((o) => !fit(o) || o.gone || o.team !== m.team || dist(o, m) > 45 || (!o.way.length && dist(o, m) > 25));
}

// ---------------------------------------------------------------- while he is at it

/** Two or three times a second, in place of what the others do. True when he now fights from where he is, like everybody else. */
export function errand(b: State, m: Man): boolean {
  const e = m.errand!;
  const t = m.team;
  if (e.kind === 'shells') return carryShells(b, m, e);
  if (m.lastNearMiss !== e.lastNear) {
    e.near++;
    e.lastNear = m.lastNearMiss;
  }
  if (e.kind === 'cover') {
    if (e.phase === 'stay') {
      if (!enough(b, m, e)) return true;
      const away = e.others.filter((o) => fit(o) && (dist(o, m) > 30 || o.gone)).length;
      if (away >= 2 && away >= e.others.length * 0.6 && e.near >= 3) {
        deed(b, m, 'stayed', e.near >= 12 ? 3 : 2, `stayed at the gun ${e.where} and held the ${foesOf(b, t)} off until ${count(away)} men of the ${lower(t.tpl.name)} had got away`);
        b.highlight(5, m, m.rec.name, `${m.rec.name} stays at the gun until the others of the ${lower(t.tpl.name)} are away`);
      }
      e.phase = 'after';
      leaveSlot(m);
      goTo(b, m, t.order || dist(t.centre, m) < 200 ? t.centre : e.home);
      b.shout(t, `${m.rec.name} is coming after them now`, 1, 5);
    }
    if (dist(m, t.centre) < 14 || !m.way.length) m.errand = null;
    else m.gait = 'run';
    return false;
  }
  const w = e.who!;
  // Too much of it: flat on the ground, the wounded man beside him.
  if (m.pinned > 0.68) {
    if (m.way.length) e.kept = m.way;
    m.way = [];
    m.up = false;
    m.pose = 'prone';
    m.act = 'hide';
    return false;
  }
  if (e.kept.length && m.pinned < 0.42) {
    m.way = e.kept;
    e.kept = [];
  }
  if (e.kept.length) {
    m.up = false;
    m.act = 'hide';
    return false;
  }
  if (e.phase === 'after') {
    m.gait = m.pinned > 0.3 ? 'crawl' : 'run';
    if (!m.way.length || dist(m, t.centre) < 10) m.errand = null;
    return false;
  }
  if (w.health !== 'down' || w.gone || (w.carriedBy && w.carriedBy !== m) || b.tick - e.since > 3000 || (e.phase === 'out' && b.withdrawing[m.side])) {
    if (w.carriedBy === m) letGo(m);
    if (w.health === 'dead') b.shout(t, `${w.rec.name} is dead. ${m.rec.name} is coming back`, 2, 5);
    e.phase = 'after';
    goTo(b, m, dist(t.centre, m) < 80 ? t.centre : e.home);
    return false;
  }
  if (e.phase === 'out') {
    if (dist(m, w) > 1.6) {
      if (!m.way.length && !goTo(b, m, w)) m.errand = null;
      // A dash where it is short, otherwise on his belly.
      m.gait = dist(m, w) < 14 ? 'run' : dangerAt(b, m.side, m.x, m.y) > 0.25 ? 'crawl' : 'sneak';
      return false;
    }
    m.way = [];
    m.heading = Math.atan2(w.x - m.x, w.y - m.y);
    m.pose = 'prone';
    m.act = 'help';
    m.busy = m.rec.role === 'medic' ? 50 : 35;
    m.then = () => {
      if (w.bleedOut > 0) w.bleedOut += 2400;
      e.phase = 'tie';
    };
    return false;
  }
  if (e.phase === 'tie') {
    e.phase = 'back';
    m.carries = w;
    w.carriedBy = m;
    m.x = w.x;
    m.y = w.y;
    m.busy = 8;
    const place = b.slots.near(e.home, 16).filter((s) => !s.owner && s.h > 0.5 && dangerAt(b, m.side, s.x, s.y) < 0.5).sort((p, q) => dist(p, e.home) - dist(q, e.home))[0];
    if (!goTo(b, m, place ?? e.home)) {
      letGo(m);
      m.errand = null;
    }
    return false;
  }
  m.gait = 'sneak';
  if (m.way.length) return false;
  // Safe.
  letGo(m);
  m.errand = null;
  m.helped++;
  w.bleedOut = 0;
  for (const f of w.team.men) if (fit(f) && dist(f, w) < 40) f.nerve = Math.min(1, f.nerve + 0.06);
  b.shout(t, `${m.rec.name} has brought ${w.rec.name} in`, 2, 5);
  if (e.near >= 1) {
    deed(b, m, 'rescue', e.near >= 6 ? 3 : 2, `went out to ${w.rec.name}, who lay wounded in the open ${e.where}, and dragged him in ${e.under}`);
    b.highlight(5, m, m.rec.name, `${m.rec.name} drags ${w.rec.name} in ${e.under}`);
  } else deed(b, m, 'rescue', 1, `brought in ${w.rec.name}, who lay wounded in the open ${e.where}`);
  return false;
}

function goTo(b: State, m: Man, p: Vec2): boolean {
  const found = b.nav.find(m, p, { limit: 6000, haste: 1.2, open: 1, danger: { grid: b.danger[m.side], cols: b.dangerCols, weight: 3 } });
  m.way = found ? found.points.slice(1).map((q) => ({ x: q.x, y: q.y, floor: 0 })) : [];
  return found !== null;
}

function letGo(m: Man): void {
  if (m.carries) m.carries.carriedBy = null;
  m.carries = null;
}

/** He is hit out there, or his nerves gave way. */
export function cutShort(b: State, m: Man): void {
  const e = m.errand!;
  letGo(m);
  m.errand = null;
  if (fit(m) || e.phase === 'after') return;
  if (e.kind === 'shells') {
    b.shout(m.team, e.phase === 'back' ? `${m.rec.name} is hit. He was nearly back with the shells` : `${m.rec.name} is hit on his way for the shells`, 2, 5);
    return;
  }
  if (e.kind === 'cover') {
    const away = e.others.filter((o) => fit(o) && (dist(o, m) > 12 || o.gone)).length;
    if (away < 2) return;
    deed(b, m, 'stayed', 3, `stayed at the gun ${e.where} so that ${count(away)} men of the ${lower(m.team.tpl.name)} could get away, and fell there`, true);
    b.highlight(6, m, m.rec.name, `${m.rec.name} stays at the gun so that the others of the ${lower(m.team.tpl.name)} get away, and falls there`);
    return;
  }
  const w = e.who!;
  deed(b, m, 'rescue', 2, `went out to ${w.rec.name}, who lay wounded in the open ${e.where}, and was hit beside him`, true);
  b.shout(m.team, `${m.rec.name} is hit. They are both lying out there now`, 3, 5);
  b.highlight(5.5, m, m.rec.name, `${m.rec.name} goes out to ${w.rec.name}, who lies wounded in the open ${inText(e.where)}, and is hit as well`);
}
