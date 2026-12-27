import type { Vec2 } from '../shared/index.ts';
import { clamp, dist } from '../shared/index.ts';
import type { Known, Man, State, Team } from './state.ts';
import { able, fit, leaderOf } from './state.ts';
import { kits } from './data/kit.ts';
import { throwGrenade } from './fire.ts';
import { note } from './see.ts';
import { compass } from './words.ts';

const TONGUE = { us: 'English', su: 'Russian', de: 'German' };

/**
 * In this country two squads can lie on both sides of the same bank for a quarter of an hour and not know it. Then one of them whispers, coughs or drops a spoon.
 * Whoever hears it first has the choice: grenades, creep away, or wait. The others do not know that they were heard.
 */
export function hearWhispers(b: State): void {
  if (b.setup.weather === 'rain') return;
  const reach = b.light < 0.35 ? 24 : 16;
  for (let i = 0; i < b.teams.length; i++) {
    const t = b.teams[i]!;
    if ((b.tick + i * 23) % 100 !== 0 || !still(b, t)) continue;
    for (const o of b.teams) {
      if (o.side === t.side || !still(b, o) || o.dozes || dist(o.centre, t.centre) > reach + 45) continue;
      const known = b.known[o.side].find((k) => k.team === t && k.lastSign >= 0);
      if (known && known.unc < 9 && b.tick - known.lastSign < 3000) continue;
      let near = reach;
      let who: Man | null = null;
      let ear: Man | null = null;
      for (const m of t.men) {
        if (!fit(m) || m.inside || m.mood === 'surrendered') continue;
        for (const l of o.men) {
          if (!able(l) || l.inside || l.rests || l.pinned > 0.2) continue;
          const d = dist(m, l) * (m.house >= 0 || l.house >= 0 ? 1.4 : 1);
          if (d >= near) continue;
          near = d;
          who = m;
          ear = l;
        }
      }
      if (!who || !ear) continue;
      // Few men are quieter than many, and those who lie in wait hold their tongues, if their leader is any good.
      const talk = Math.min(1.4, t.men.filter(fit).length / 6) * (t.holdFire ? 0.75 - 0.4 * (leaderOf(t)?.rec.traits.leadership ?? 0) : 1);
      if (!b.rngSee.chance(0.16 * talk * (1.25 - near / reach))) continue;
      const k = note(b, o.side, t, who.x, who.y, Math.max(3, near * 0.4), 'sound', false);
      if (!k) continue;
      if (k.guess === 'unknown') k.guess = 'infantry';
      if (ear.pose === 'stand') ear.pose = 'crouch';
      b.shout(o, `${ear.rec.name} raises his hand. Somebody is whispering in ${TONGUE[t.tpl.nation]} ${behind(b, ear, who)}, to the ${compass(Math.atan2(who.x - ear.x, who.y - ear.y))}. ${near < 11 ? 'Ten' : near < 17 ? 'Fifteen' : 'Twenty'} metres. Grenades?`, 3, 600, 'whisper', { type: 'team', teams: [o.id], order: 'fire', path: [{ x: k.x, y: k.y }], targetTeam: k.id });
    }
  }
}

/** They have not moved, and nobody shoots close by. */
const still = (b: State, t: Team): boolean => !t.gone && !t.vehicle && !t.riding && !t.broken && (t.phase === 'rest' || t.phase === 'stopped') && b.tick - Math.max(t.lastFired, t.lastFire) > 150 && !t.men.some((m) => able(m) && b.tick - m.lastMoved < 20);

function behind(b: State, a: Man, c: Man): string {
  if (c.house >= 0) return a.house === c.house ? 'in this house' : 'in the house over there';
  const w = b.world;
  if (w.clear(a.x, a.y, a.z + 1.5, c.x, c.y, c.z + 0.8, a.house, c.house) > 0.3) return 'close by';
  return w.blockedBy === 'bank' || w.blockedBy === 'leaves' ? 'on the other side of the hedge' : w.blockedBy === 'wall' ? 'on the other side of the wall' : 'close by';
}


/**
 * Fire at men who lie a few steps away behind a bank or a wall. Rifles are no use, so three or four of them pull the pins and throw at the same moment, as they have learned it. Two more volleys follow
 * if nothing else is decided by then.
 */
export function volley(b: State, t: Team, k: Known, since = t.phaseSince): void {
  const last = t.told['volley'] ?? -9999;
  const first = last < since;
  if (first) t.told['volleys'] = 0;
  const id = kits[t.tpl.nation].grenade;
  if ((!first && b.tick - last < 70) || t.told['volleys']! >= 3 || (t.ammo[id] ?? 0) <= 0 || k.unc > 12 || (k.guess !== 'infantry' && k.guess !== 'machineGun' && k.guess !== 'unknown')) return;
  if (t.men.some((m) => m.target)) return;
  const men = t.men.filter((m) => able(m) && m.busy === 0 && !m.way.length && m.pinned < 0.55 && (m.house < 0 || m.inSlot) && dist(m, k) < 26).sort((p, q) => dist(p, k) - dist(q, k)).slice(0, first ? 4 : 2);
  if (!men.length) return;
  const ours = b.men.filter((m) => m.side === t.side && fit(m) && dist(m, k) < 16);
  const far = Math.max(1, dist(k, t.centre));
  let n = 0;
  for (const m of men) {
    if ((t.ammo[id] ?? 0) <= 0) break;
    // Nobody pulls the pin when it would come down beside one of his own, unless there is something solid between them.
    let at: Vec2 | null = null;
    for (let i = 0; i < 8 && !at; i++) {
      const a = b.rngFire.range(0, Math.PI * 2);
      const r = Math.sqrt(b.rngFire.next()) * Math.max(2.5, k.unc * 0.7);
      // Rather too far than too short.
      const p = { x: k.x + Math.sin(a) * r + ((k.x - t.centre.x) / far) * 2.5, y: k.y + Math.cos(a) * r + ((k.y - t.centre.y) / far) * 2.5 };
      if (!ours.some((o) => dist(o, p) < 8 && (dist(o, p) < 4.5 || b.world.clear(p.x, p.y, b.world.ground(p.x, p.y) + 0.4, o.x, o.y, o.z + 0.5, -1, o.house) > 0.1))) at = p;
    }
    if (!at) continue;
    const to = at;
    n++;
    t.ammo[id]!--;
    m.act = 'throw';
    m.busy = 14 + Math.floor(b.rngMen.range(0, 5));
    m.then = () => throwGrenade(b, m, id, to.x, to.y);
  }
  if (!n) return;
  t.told['volley'] = b.tick;
  t.told['volleys']!++;
  if (first) b.shout(t, n > 1 ? `${since === t.phaseSince ? '' : 'Back to them! '}Pins out. One, two, over with them!` : `${since === t.phaseSince ? '' : 'Back to them! '}Pin out. One, two, over with it!`, 2, 30);
}

/** A hand grenade has come over. Nobody throws one further than thirty metres, so everybody knows now where they are. */
export function cameFrom(b: State, by: Man, x: number, y: number): void {
  for (const t of b.teams) {
    if (t.side === by.side || t.gone || t.vehicle || t.riding) continue;
    let ear: Man | null = null;
    for (const m of t.men) if (able(m) && !m.inside && Math.hypot(m.x - x, m.y - y) < 14 && (!ear || dist(m, by) < dist(ear, by))) ear = m;
    if (!ear) continue;
    const old = b.known[t.side].find((k) => k.team === by.team && k.lastSign >= 0);
    const k = old && old.unc < 8 && b.tick - old.lastSign < 100 ? old : note(b, t.side, by.team, by.x, by.y, clamp(dist(ear, by) * 0.35, 4, 9), 'suspected', false);
    if (!k) continue;
    if (k.guess === 'unknown') k.guess = 'infantry';
    if (b.tick - (t.told['answer'] ?? -9999) > 600) t.told['answer'] = b.tick;
    t.told['answer to'] = k.team.men[0]!.id;
    b.shout(t, `Grenades! They are ${behind(b, ear, by)}, to the ${compass(Math.atan2(by.x - ear.x, by.y - ear.y))}!`, 3, 60, 'grenades');
  }
}

/** Nobody needs an order for this. */
export function throwBack(b: State, t: Team): void {
  const since = t.told['answer'] ?? -9999;
  if (b.tick - since > 250 || b.tick - since < 15 || (t.order && t.order.kind !== 'hold' && t.order.kind !== 'ambush')) return;
  const k = b.known[t.side].find((q) => q.lastSign >= 0 && q.team.men[0]!.id === t.told['answer to']);
  if (k) volley(b, t, k, since);
}
