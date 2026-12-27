import type { BattleResult, Side, TeamRecord } from '../shared/index.ts';
import { TICKS_PER_SECOND } from '../shared/index.ts';
import { weapons } from './data/weapons.ts';
import { writeDeeds } from './deeds.ts';
import { visibleNow } from './see.ts';
import type { State } from './state.ts';
import { SIDES, able, commands, enemyOf, fit, manned } from './state.ts';
import { partAgain } from './join.ts';
import { learn, moments, remember } from './story.ts';
import { stopHere } from './teams.ts';
import { stopVehicle } from './vehicles.ts';
import { inText, nationOf } from './words.ts';

/** When it is enough, and what is left afterwards. */

/** How much fight each side still has, 0 to 1. */
export function tally(b: State): void {
  for (const side of SIDES) {
    let now = 0;
    let all = 0;
    for (const t of b.teams) {
      if (t.side !== side) continue;
      const worth = t.vehicle ? 2.2 : t.tpl.kind === 'companyHq' ? 1.6 : t.tpl.kind === 'platoonHq' ? 1.4 : 1;
      for (const m of t.men) {
        all += worth;
        if ((!fit(m) && !m.safe) || m.mood === 'fleeing' || m.health === 'down') continue;
        now += worth * (m.mood === 'frozen' ? 0.35 : m.mood === 'shaken' ? 0.75 : 1) * (t.vehicle && !m.inside ? 0.4 : 1);
      }
    }
    b.strength[side] = all ? now / all : 0;
  }
  for (const side of SIDES) {
    // Losses hurt, and hurt more when the other side has lost less.
    const own = b.strength[side];
    const foe = b.strength[enemyOf(side)];
    b.morale[side] = Math.max(0, Math.min(1, 1 - (1 - own) * 1.65 - Math.max(0, foe - own) * 0.25));
  }
}

/** Somebody of this side is close enough to see what happens there, or they know of an enemy right in it. */
function notices(b: State, side: Side, p: State['map']['places'][number]): boolean {
  const eyes = b.light > 0.4 ? Math.min(220, b.sightRange) : 80;
  if (b.men.some((m) => m.side === side && fit(m) && !m.rests && m.up && Math.hypot(m.x - p.at.x, m.y - p.at.y) < eyes)) return true;
  return knownThere(b, side, p);
}

const knownThere = (b: State, side: Side, p: State['map']['places'][number]): boolean =>
  b.known[side].some((k) => k.lastSign >= 0 && b.tick - k.lastSign < 600 && k.unc < 25 && Math.hypot(k.x - p.at.x, k.y - p.at.y) < p.radius + 15);

/** Before the first shot. Everything belongs to the defender, except a place where the attacker already stands. He knows that, the others hear of it when they notice. */
export function firstHolders(b: State): void {
  const att = b.setup.attacker;
  const def = enemyOf(att);
  for (const p of b.map.places) {
    const there = (s: Side): number => b.men.filter((m) => m.side === s && fit(m) && Math.hypot(m.x - p.at.x, m.y - p.at.y) < p.radius).length;
    const his = there(att) >= 2;
    b.holders[p.id] = !his ? def : there(def) ? 'disputed' : att;
    b.believed[att][p.id] = his ? att : def;
    b.believed[def][p.id] = def;
    b.lastOwner[att][p.id] = his ? att : def;
    b.lastOwner[def][p.id] = def;
  }
}

function holdPlaces(b: State): void {
  for (const p of b.map.places) {
    const near: Record<Side, number> = { allied: 0, axis: 0 };
    for (const m of b.men) {
      if (!fit(m) || m.mood === 'fleeing' || m.mood === 'frozen') continue;
      if (Math.hypot(m.x - p.at.x, m.y - p.at.y) < p.radius) near[m.side] += m.inside ? 1.5 : 1;
    }
    const was = b.holders[p.id]!;
    let now = was;
    for (const s of SIDES) {
      const o = enemyOf(s);
      if (near[s] >= 2 && near[o] === 0) now = s;
      else if (near[s] > 0 && near[o] > 0) now = 'disputed';
    }
    b.holders[p.id] = now;
    for (const s of SIDES) {
      // Standing in a place where somebody hides from them, they think it is theirs.
      const it = now === 'disputed' && near[s] >= 2 && !knownThere(b, s, p) ? s : now;
      if (b.believed[s][p.id] === it || !(it === s || near[s] > 0 || notices(b, s, p))) continue;
      b.believed[s][p.id] = it;
      if (it !== 'allied' && it !== 'axis') continue;
      // What is so from the beginning is no news, and neither is a place that somebody has kept.
      const news = b.tick > 100 && b.lastOwner[s][p.id] !== it;
      b.lastOwner[s][p.id] = it;
      if (news) b.tell({ type: 'placeTaken', at: { ...p.at }, place: p.id, by: it }, s);
    }
  }
}

const limitOf = (b: State, side: Side): number => {
  // Every commander has his own idea of when it is enough. It is fixed for the battle, not rolled again and again.
  const own = b.setup.forces[side].morale;
  const roll = ((b.setup.seed * 2654435761 + (side === 'axis' ? 97 : 0)) >>> 8) % 1000 / 1000;
  // Who sees the others go hangs on a little longer, and so does who has turned around once.
  return 0.3 - own * 0.1 + roll * 0.1 + (b.setup.attacker === side ? 0.06 : -0.03) - (b.withdrawing[enemyOf(side)] ? 0.06 : 0) - (b.turned[side] ? 0.1 : 0);
};

/** Both had enough in the same minute. Those who left first see the backs of the others, and somebody shouts. It happens once in a battle, and never when their commander has called them back. */
function turnAround(b: State, side: Side): boolean {
  const foe = enemyOf(side);
  const since = b.tick - b.withdrawing[foe];
  if (!b.withdrawing[side] || !b.withdrawing[foe] || b.withdrawing[foe] <= b.withdrawing[side] || b.recalled[side] || b.turned[side] || since < 80 || since > 1200) return false;
  if (!b.men.some((e) => e.side === foe && fit(e) && !e.inside && visibleNow(b, e))) return false;
  const here = b.teams.filter((t) => t.side === side && !t.gone && !t.broken && t.men.some(able));
  if (here.length < 3) return false;
  b.withdrawing[side] = 0;
  b.turned[side] = true;
  for (const t of here) {
    if (t.order?.kind !== 'fallBack') continue;
    if (t.vehicle) {
      if (manned(t)) stopVehicle(b, t);
    } else stopHere(b, t);
    for (const m of t.men) if (fit(m)) m.nerve = Math.min(1, m.nerve + 0.15);
  }
  const voice = here.find((t) => commands(b, t)) ?? here[0]!;
  b.shout(voice, 'They are running too! Stop! Everybody stays!', 3, 600);
  b.moments.push({ weight: 8, tick: b.tick, at: { ...voice.centre }, title: 'Both had enough', text: `The ${nationOf(b, side)} side is already on its way out when the others run as well. It turns around and has won` });
  return true;
}

export function checkEnd(b: State, force?: 'truce'): void {
  tally(b);
  holdPlaces(b);
  if (force === 'truce') {
    finish(b, 'none', 'truce', 'Both sides agreed to stop. The wounded are being carried away.');
    return;
  }
  const minutes = b.tick / TICKS_PER_SECOND / 60;
  const att = b.setup.attacker;
  const def = enemyOf(att);
  for (const side of SIDES) {
    const foe = enemyOf(side);
    const left = b.men.filter((m) => m.side === side && fit(m));
    if (!left.length && b.withdrawing[side] && b.men.some((m) => m.side === side && m.safe)) {
      finish(b, foe, 'withdrawal', `The ${nationOf(b, side)} side pulled out in good order.`);
      return;
    }
    if (!left.length) {
      const taken = b.men.filter((m) => m.side === side && m.mood === 'surrendered').length;
      const how = taken > b.men.filter((m) => m.side === side).length * 0.3 ? 'surrender' : 'destroyed';
      finish(b, foe, how, how === 'surrender' ? `The last ${nationOf(b, side)} soldiers gave up.` : `Nobody was left to fight on the ${nationOf(b, side)} side.`);
      return;
    }
    if (!b.withdrawing[side] && b.morale[side] < limitOf(b, side)) {
      b.withdrawing[side] = b.tick;
      b.tell({ type: 'withdrawal', at: { x: b.world.W / 2, y: b.world.H / 2 }, side });
    }
    if (b.withdrawing[side] && !turnAround(b, side)) {
      const since = (b.tick - b.withdrawing[side]) / 10;
      const close = left.some((m) => b.men.some((e) => e.side === foe && fit(e) && Math.hypot(e.x - m.x, e.y - m.y) < 60));
      const quiet = b.tick - b.lastShotTick > 300;
      if (since > 240 || (since > 60 && quiet && !close)) {
        // Broken, or called back by somebody who wants to have his men tomorrow. That is not the same.
        const broken = b.morale[side] < limitOf(b, side) + 0.08;
        finish(b, foe, 'withdrawal', `The ${nationOf(b, side)} side ${broken ? 'had lost too much and pulled out' : side === att ? 'broke off the attack' : 'gave up its ground and withdrew'}.`);
        return;
      }
    }
  }
  const key = b.map.places.filter((p) => p.value === Math.max(...b.map.places.map((q) => q.value)));
  const held = key.length > 0 && !b.withdrawing[att] && key.every((p) => b.holders[p.id] === att);
  b.heldSince = held ? b.heldSince || b.tick : 0;
  if (held && b.tick - b.heldSince > 1800 && b.morale[def] < 0.75) {
    finish(b, att, 'groundTaken', `The ${nationOf(b, att)} side took ${key.map((p) => inText(p.name)).join(' and ')} and held it.`);
    return;
  }
  if (minutes >= b.setup.minutes) {
    // Nobody looks at the clock while they are still at it, or when three teams are on their way in.
    const going = b.teams.filter((t) => t.side === att && !t.gone && t.order && t.phase !== 'rest' && ['assault', 'advance', 'sneak', 'fast', 'move'].includes(t.order.kind) && key.some((p) => Math.hypot(p.at.x - t.centre.x, p.at.y - t.centre.y) < 160)).length;
    if ((b.tick - b.lastShotTick < 900 || going >= 3) && minutes < b.setup.minutes + Math.min(10, b.setup.minutes * 0.35)) return;
    if (held) finish(b, att, 'groundTaken', `The ${nationOf(b, att)} side holds ${key.map((p) => inText(p.name)).join(' and ')} as the day ends.`);
    else finish(b, def, 'exhausted', `${b.morale[att] > 0.75 ? 'Time ran out before the attack reached' : 'The attack ran out of strength before it reached'} ${key.map((p) => inText(p.name)).join(' and ') || 'its goal'}.`);
  }
}


function finish(b: State, winner: Side | 'none', how: BattleResult['how'], summary: string): void {
  const teams: Record<Side, TeamRecord[]> = { allied: [], axis: [] };
  const losses: BattleResult['losses'] = { allied: zero(), axis: zero() };
  partAgain(b);
  for (const t of b.teams) {
    const rec = structuredClone(t.rec);
    rec.ammo = Object.fromEntries(Object.entries(t.ammo).map(([id, n]) => [id, n + t.men.reduce((a, m) => a + (m.weapon.id === id && fit(m) ? m.mag : 0), 0)]));
    let hurt = 0;
    for (const s of rec.soldiers) {
      // A man may have joined another team on the way.
      const m = b.men.find((x) => x.rec.id === s.id);
      if (!m) continue;
      s.battles++;
      const l = losses[t.side];
      // The side that keeps the field picks up its wounded. The others are captured.
      if (m.health === 'dead') {
        s.health = 'dead';
        l.dead++;
      } else if (m.safe) {
        s.health = m.health === 'down' ? 'evacuated' : m.health === 'wounded' ? 'lightWound' : 'fit';
        if (m.health !== 'fit') l.wounded++;
      } else if (m.captured || m.mood === 'surrendered' || (m.health === 'down' && enemyKeeps(b, m, winner))) {
        s.health = 'captured';
        l.captured++;
      } else if (m.health === 'down') {
        s.health = 'evacuated';
        l.wounded++;
      } else if (m.health === 'wounded') {
        s.health = 'lightWound';
        l.wounded++;
      }
      if (s.health !== 'fit') hurt++;
      writeDeeds(b, m, s, { winner });
      remember(b, m, s);
      learn(b, m, s);
    }
    rec.fatigue = Math.min(1, rec.fatigue * 0.5 + 0.3 + 0.4 * (t.men.reduce((a, m) => a + m.tired, 0) / Math.max(1, t.men.length)));
    rec.cohesion = Math.max(0.2, Math.min(1, rec.cohesion + 0.05 - (hurt / Math.max(1, rec.soldiers.length)) * 0.3));
    if (t.vehicle && ['knockedOut', 'burning'].includes(t.vehicle.state)) losses[t.side].vehicles++;
    // A gun is lost when nobody of the side that keeps the field can go back for it.
    const gun = t.tpl.crew.some((c) => weapons[c.weapon]?.kind === 'atGun');
    const beaten = winner === enemyOf(t.side);
    if (t.vehicle ? ['knockedOut', 'burning', 'abandoned'].includes(t.vehicle.state) && !(t.vehicle.state === 'abandoned' && !beaten) : gun && beaten && (t.gunLeft !== null || !t.men.some((m) => fit(m) && m.weapon.kind === 'atGun'))) rec.vehicleLost = true;
    teams[t.side].push(rec);
  }
  b.scars.gaps = b.world.newGaps.map((g) => ({ lineId: b.map.lines[g.line]!.id, from: g.from, to: g.to }));
  b.result = {
    winner, how, summary, durationTicks: b.tick, teams, losses,
    places: b.map.places.map((p) => {
      const h = b.holders[p.id];
      return { id: p.id, holder: h === 'allied' || h === 'axis' ? h : 'none' };
    }),
    scars: b.scars, highlights: moments(b),
  };
}

/** Whoever has men around a wounded man at the end picks him up. */
function enemyKeeps(b: State, m: State['men'][number], winner: Side | 'none'): boolean {
  let own = Infinity;
  let foe = Infinity;
  for (const o of b.men) {
    if (!fit(o) || o.mood === 'fleeing') continue;
    const d = Math.hypot(o.x - m.x, o.y - m.y);
    if (o.side === m.side) own = Math.min(own, d);
    else foe = Math.min(foe, d);
  }
  return winner === enemyOf(m.side) ? foe < 150 && foe < own * 1.5 : foe < own * 0.5 && foe < 60;
}

const zero = () => ({ dead: 0, wounded: 0, captured: 0, vehicles: 0 });
