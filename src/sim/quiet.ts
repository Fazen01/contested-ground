import type { Side } from '../shared/index.ts';
import { dist } from '../shared/index.ts';
import type { Man, State, Team } from './state.ts';
import { SIDES, able, fit } from './state.ts';

/**
 * Between two fights, when nobody shoots for a while, one of the men says or does something small. It decides nothing. It is there because these are people, and every line is about something that is
 * true: who fell, who is new, who comes from where, whose hands shake. Never more than one in a minute or two, never the same twice in a battle, and nobody is the hero of it twice.
 */

/** What it is about, and several ways to say it. */
type Line = [weight: number, about: string, texts: string[], who: Man];

const east = (t: Team): boolean => t.tpl.nation === 'su';
const roundsOf = (m: Man): boolean => m.weapon.kind === 'rifle' || m.weapon.kind === 'semiRifle';

/** Every ten seconds. */
export function quietWords(b: State): void {
  if (b.result) return;
  for (const side of SIDES) {
    if (b.tick < b.nextWords[side] || b.withdrawing[side]) continue;
    const found: { t: Team; line: Line }[] = [];
    for (const t of b.teams) {
      if (t.side !== side || !atRest(b, t)) continue;
      for (const line of [...before(b, t), ...after(b, t)]) if (!b.told.has(`${side} ${line[1]}`) && !b.told.has(line[3].rec.id)) found.push({ t, line });
    }
    if (!found.length) continue;
    let at = b.rngTalk.next() * found.reduce((a, f) => a + f.line[0], 0);
    const one = found.find((f) => (at -= f.line[0]) <= 0) ?? found[0]!;
    b.told.add(`${side} ${one.line[1]}`);
    b.told.add(one.line[3].rec.id);
    b.nextWords[side] = b.tick + b.rngTalk.int(700, 1600);
    b.tell({ type: 'shout', at: { x: one.line[3].x, y: one.line[3].y }, team: one.t.id, side, text: one.line[2][b.rngTalk.int(0, one.line[2].length - 1)]!, importance: 1, quiet: true }, side);
  }
}

function atRest(b: State, t: Team): boolean {
  if (t.gone || t.vehicle || t.riding || t.dozes || t.broken || t.holdFire || t.phase !== 'rest') return false;
  if (b.tick - t.lastFire < 400 || b.tick - t.lastFired < 400 || b.tick - t.phaseSince < 100) return false;
  return !b.known[t.side].some((k) => (k.level === 'seen' || k.level === 'identified') && dist(k, t.centre) < 120);
}

const calm = (t: Team): Man[] => t.men.filter((m) => able(m) && !m.way.length && !m.rests && !m.helps && !m.guards && m.pinned < 0.1);
const near = (a: Man, c: Man, d: number): boolean => Math.hypot(a.x - c.x, a.y - c.y) < d;

/** Nothing has happened to them yet. */
function before(b: State, t: Team): Line[] {
  if (t.lastFire > 0 || t.lastFired > 0 || b.tick < 150) return [];
  const out: Line[] = [];
  const men = calm(t);
  const lead = men.find((m) => m.leads);
  const oldest = [...men].sort((p, q) => q.rec.age - p.rec.age)[0];
  for (const m of men) {
    const n = m.rec.name;
    const say = (weight: number, about: string, ...texts: string[]): void => void out.push([weight, about, texts, m]);
    if (roundsOf(m) && m.level <= 1) say(0.5, 'checks', `${n} looks into the chamber of his rifle for the third time`, `${n} counts the clips on his belt, and starts again from the left`);
    if (m.rec.traits.nerve < 0.45) say(0.6, 'letter', `${n} writes two lines on a card and puts it back into his pocket`, `${n} has a photograph in his helmet. He looks at it and puts the helmet on again`);
    if (m.rec.battles === 0 && m.level === 0 && lead && lead !== m && lead.level >= 2) {
      say(1.6, 'new', `${n} is new. ${lead.rec.name} keeps him close`, `${n} asks how one knows where they shoot from. ${lead.rec.name} says that he will know`);
    }
    if (m.rec.traits.nerve > 0.75) say(0.4, 'sleeps', `${n} has pulled his helmet over his eyes, as if it were Sunday`, `${n} eats, and does not look up`);
    if (m.rec.age <= 18 && !m.leads) say(1.2, 'young', `${n} is ${m.rec.age}. He has tightened his chin strap as far as it goes`, `${n} is ${m.rec.age}. The others leave the lighter load to him, and he knows it`);
    if (m === oldest && m.rec.age >= 34) say(1.2, 'old', `${n} is ${m.rec.age}, the oldest of them. He sits with his back to the bank and saves his strength`, b.map.season === 'winter' ? `${n}, ${m.rec.age} years old, has wrapped newspaper around his feet and shows the others how it is done` : `${n}, ${m.rec.age} years old, takes his boots off, shakes them out and puts them on again`);
    if (m.weapon.kind === 'lmg' || m.weapon.kind === 'mmg') say(0.6, 'belt', `${n} wipes the first metre of the belt with his sleeve`, `${n} has laid a cloth over the breech of his gun`);
  }
  out.push(...together(b, men));
  return out;
}

/** Two who share something: a town, or a day. */
function together(b: State, men: Man[]): Line[] {
  const out: Line[] = [];
  men.forEach((m, i) => {
    for (const o of men.slice(i + 1)) {
      if (!near(m, o, 14)) continue;
      const day = m.rec.history.find((e) => e.place && e.place !== b.map.name && o.rec.history.some((x) => x.place === e.place && x.day === e.day));
      if (day) out.push([3, `day ${day.place}`, [`${m.rec.name} and ${o.rec.name} were both at ${day.place}. They do not talk about it`, `Since ${day.place}, ${m.rec.name} and ${o.rec.name} always lie side by side`], m]);
      if (m.rec.home === o.rec.home) out.push([2.5, 'home', [`${m.rec.name} and ${o.rec.name} are both from ${m.rec.home}. They have only just found out`, `${m.rec.name} and ${o.rec.name} talk about ${m.rec.home}, very quietly`], m]);
    }
  });
  return out;
}

/** They have been in it, and it is quiet now. */
function after(b: State, t: Team): Line[] {
  if (t.lastFire < 0 || b.tick - t.lastFire > 4000) return [];
  const out: Line[] = [];
  const men = calm(t);
  const fallen = t.men.filter((m) => m.health === 'dead');
  const smoke = east(t) ? 'roll his cigarette' : 'light his cigarette';
  for (const m of men) {
    const n = m.rec.name;
    const say = (weight: number, about: string, ...texts: string[]): void => void out.push([weight, about, texts, m]);
    if (m.nerve < 0.42) say(1.5, 'hands', `${n} tries to ${smoke}. His hands shake too much`, `${n} looks at the same blade of grass all the time`, `${n} tries to get a clip into his pouch. In the end somebody does it for him`);
    if (m.book.led && m.leads) say(2.2, 'counts', `${n} counts his men. Then he counts them again`, `${n} goes from one to the next and says each man's name`);
    const dead = fallen.find((f) => near(f, m, 9));
    if (dead) say(2, 'letters', `${n} takes the letters out of ${dead.rec.name}'s breast pocket. He will send them home`, `${n} has laid a coat over ${dead.rec.name}`, `${dead.rec.name}'s pack still lies open. ${n} closes it and turns it the right way up`);
    if (m.rec.battles === 0 && m.kills > 0 && m.level <= 1) say(1.8, 'first', `${n} has hit somebody, for the first time. He does not say a word`, `${n} has hit somebody, for the first time. He asks if one can be sure`);
    if (m.tired > 0.62) say(1, 'nods', `${n} nods off with his chin on his rifle`, `${n} lies on his back and breathes with his mouth open`);
    if (b.tick - t.lastBurst < 3000 && t.lastBurst > 0 && m.lastCause === '') say(0.7, 'ear', `${n} hears only a whistling in his left ear, and laughs about it`, `${n} picks the earth out of his collar`, `${n} digs without being told`);
    if (roundsOf(m) && (t.ammo[m.weapon.id] ?? 0) < (t.start[m.weapon.id] ?? 0) * 0.35) say(1.6, 'rounds', `${n} lays out his last cartridges in front of him and wipes each of them`);
    if (m.hurt && m.health === 'wounded') say(1.6, 'bandage', `${n} looks at his bandage and says that it does not hurt`, `${n} moves the fingers of his bandaged hand, one after the other`);
    const saved = m.book.deeds.find((d) => d.kind === 'rescue' && !d.fell);
    if (saved) say(4, 'thanks', `They clap ${n} on the shoulder. He looks the other way`, `Somebody asks ${n} why he went out there. He does not know`);
    const lies = b.men.find((w) => w.side === m.side && w.health === 'down' && !w.gone && near(w, m, 5));
    if (lies) say(2.6, 'awake', `${n} asks ${lies.rec.name} about ${lies.rec.home}, to keep him awake`, `${n} holds ${lies.rec.name}'s hand. Neither of them says anything`, `${lies.rec.name} wants to know if it is bad. ${n} says no`);
  }
  for (const m of t.men) {
    if (!m.guards || !able(m) || m.way.length || !fit(m.guards)) continue;
    const n = m.rec.name;
    out.push([3, 'prisoner', east(t) ? [`${n} breaks his bread and gives the prisoner half of it`, `The prisoner shows ${n} a photograph of two children`] : [`${n} gives the prisoner a cigarette. Both of them look at the ground`, `The prisoner shows ${n} a photograph of two children`], m]);
  }
  const who = men[0];
  if (who && b.setup.weather === 'rain') out.push([0.5, 'rain', [`The rain runs down ${who.rec.name}'s neck. He does not move`], who]);
  if (who && b.map.season === 'winter') out.push([0.7, 'frost', [`${who.rec.name} warms the bolt of his weapon under his coat`, `${who.rec.name} stamps his feet until somebody tells him to stop`], who]);
  return out;
}

export const firstWords = (): Record<Side, number> => ({ allied: 250, axis: 250 });
