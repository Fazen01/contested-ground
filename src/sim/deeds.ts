import type { BattleResult, Deed, SoldierRecord, Vec2 } from '../shared/index.ts';
import { dist, headingTo } from '../shared/index.ts';
import type { Man, State, Team } from './state.ts';
import { able, fit } from './state.ts';
import { compass, inText, lower, nationOf } from './words.ts';

/**
 * What a man did that people still talk about a week later. Hitting many enemies is not among it: that is what the gun is for. What counts is what he did for the others, or alone, when it could
 * have cost him his life. Most men in most battles do nothing of the kind, and that is no shame.
 */

/** What is noted about a man during the battle, so that it can be judged at the end. */
export interface Book {
  deeds: { tick: number; kind: Deed['kind']; weight: number; text: string; fell: boolean }[];
  /** He had to take the team over. `under` counts the seconds it was fired at since then. */
  led: { tick: number; from: string; where: string; under: number; took: boolean } | null;
  /** The platoon had nobody left who gave orders, and he did. */
  platoon: { tick: number; where: string } | null;
  /** He and at most one other are left and still fight. */
  stood: { tick: number; where: string; seconds: number; others: number } | null;
  /** He took up the gun of a fallen man. */
  gun: { tick: number; from: string; name: string; where: string; shots: number; close: number } | null;
  /** He was hit and could have gone to the rear. */
  hit: { tick: number; shots: number; under: number } | null;
  /** Men or teams he got going again. */
  roused: { tick: number; n: number; where: string; text: string } | null;
}

export const emptyBook = (): Book => ({ deeds: [], led: null, platoon: null, stood: null, gun: null, hit: null, roused: null });

/** "at the church", "150 m north of the crossroads". */
export function whereabouts(b: State, p: Vec2): string {
  let best: { name: string; at: Vec2 } | null = null;
  let near = 420;
  for (const q of b.map.places) {
    const d = dist(q.at, p);
    if (d < near) {
      near = d;
      best = q;
    }
  }
  if (!best) return `outside ${b.map.name}`;
  return near < 40 ? `at ${inText(best.name)}` : `${Math.max(50, Math.round(near / 50) * 50)} m ${compass(headingTo(best.at, p))} of ${inText(best.name)}`;
}

/** "under machine-gun fire" */
export function underWhat(b: State, t: Team): string {
  if (b.tick - t.lastBurst < 150) return 'under shell fire';
  return b.known[t.side].some((k) => k.guess === 'machineGun' && b.tick - k.lastFire < 200 && dist(k, t.centre) < 450) ? 'under machine-gun fire' : 'under fire';
}

const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const count = (n: number): string => COUNT[n] ?? String(n);
const minutes = (ticks: number): string => {
  const n = Math.max(1, Math.round(ticks / 600));
  return n === 1 ? 'a minute' : `${count(n)} minutes`;
};

/** The same in a few words, for the line about this day. What is missing here has its line already. */
const LINE: Partial<Record<Deed['kind'], string>> = {
  rescue: 'went out for a wounded man', stayed: 'stayed at the gun until the others were away', held: 'fought on when the others were gone', tookOver: 'took over when the leader was hit', wounded: 'fought on although he was hit',
};

/** One of each kind for a man and a battle, the weightiest. */
export function deed(b: State, m: Man, kind: Deed['kind'], weight: number, text: string, fell = false, tick = b.tick): void {
  const old = m.book.deeds.findIndex((d) => d.kind === kind);
  if (old >= 0 && m.book.deeds[old]!.weight >= weight) return;
  if (old >= 0) m.book.deeds.splice(old, 1);
  m.book.deeds.push({ tick, kind, weight, text, fell });
  const line = LINE[kind];
  if (line && !m.notes.includes(line)) m.notes.push(line);
  m.brave += weight;
}

/** He got somebody going again who was stuck, or ran. Once is his duty. */
export function roused(b: State, m: Man, text: string): void {
  const r = m.book.roused;
  if (r) r.n++;
  else m.book.roused = { tick: b.tick, n: 1, where: whereabouts(b, m), text };
}

/** Once a second for every team on foot: who goes on when it gets hard. */
export function watchThem(b: State, t: Team): void {
  if (t.vehicle) return;
  const shot = b.tick - t.lastFire < 60;
  if (!shot) return;
  let left = 0;
  let lost = 0;
  for (const m of t.men) {
    if (able(m)) left++;
    else if (!m.solo && !m.errand) lost++;
  }
  for (const m of t.men) {
    if (!able(m)) continue;
    const k = m.book;
    if (k.led && m.leads) k.led.under++;
    if (k.gun && b.tick - m.lastNearMiss < 40) k.gun.close++;
    if (k.hit) k.hit.under++;
    // The others are dead, hurt or gone, and he still fires.
    if (left <= 2 && lost >= 3 && !t.broken && !b.withdrawing[t.side] && t.order?.kind !== 'fallBack' && b.tick - m.lastShot < 120 && b.tick - m.lastNearMiss < 300) {
      if (!k.stood) k.stood = { tick: b.tick, where: whereabouts(b, m), seconds: 0, others: left - 1 };
      k.stood.seconds++;
      k.stood.others = left - 1;
      if (k.stood.seconds === 60) b.shout(t, `${m.rec.name} ${left > 1 ? 'and one more are the only ones left who fire, and they' : 'is the only one left who fires, and he'} will not give way`, 2, 600);
    }
  }
}

/** The leader took his men into a place where somebody still fought. */
export function tookIt(b: State, t: Team, goal: Vec2, foes: number, fallen: number, left: number): void {
  const l = t.men.find((m) => m.leads && able(m));
  if (!l) return;
  if (l.book.led) l.book.led.took = true;
  if (foes < 3 || (fallen < 1 && foes < 5)) return;
  const men = left <= 1 ? 'alone' : `with ${count(left - 1)} men`;
  deed(b, l, 'assault', foes >= 4 && fallen >= 2 ? 2 : 1, `led the ${lower(t.tpl.name)} in ${whereabouts(b, goal)} and took the place ${men} from ${count(foes)} ${foesOf(b, t)}`);
}

export const foesOf = (b: State, t: Team): string => `${nationOf(b, t.side === 'allied' ? 'axis' : 'allied')}s`.replace('Soviets', 'Soviet soldiers');

/** At the end: what became of it. */
function judge(b: State, m: Man, result: { winner: BattleResult['winner'] }): void {
  const t = m.team;
  const k = m.book;
  const team = `the ${lower(t.tpl.name)}`;
  const whole = fit(m) && m.mood !== 'fleeing' && m.mood !== 'surrendered' && !m.captured;
  if (k.stood && k.stood.seconds >= 90 && (whole || m.health === 'dead' || m.health === 'down')) {
    const s = k.stood;
    deed(b, m, 'held', s.seconds >= 240 ? 3 : 2, `fought on ${s.where} ${s.others > 0 ? 'with one other man' : 'alone'} for ${minutes(s.seconds * 10)} when the rest of ${team} was dead, wounded or gone`, !fit(m), s.tick);
    if (s.others === 0 || m.leads) b.moments.push({ weight: 4.5, tick: s.tick, at: { x: m.x, y: m.y }, title: m.rec.name, text: `${m.rec.name} of the ${lower(t.tpl.name)} fights on ${s.where} when the others are gone` });
  }
  if (k.led && m.leads && whole && t.men.filter(able).length >= 2 && (k.led.under >= 180 || (k.led.took && k.led.under >= 40))) {
    const lost = t.men.filter((o) => o.health === 'dead' || o.health === 'down').length;
    const end = k.led.took ? 'led it on into the enemy position' : result.winner === (t.side === 'allied' ? 'axis' : 'allied') ? 'kept it together until the end' : 'led it until the end';
    deed(b, m, 'tookOver', k.led.took || lost >= 3 ? 2 : 1, `took over ${team} ${k.led.where} when ${k.led.from} was hit, and ${end}`, false, k.led.tick);
  }
  if (k.platoon && (whole || m.health === 'dead' || m.health === 'down') && b.tick - k.platoon.tick > 1200) {
    deed(b, m, 'tookOver', 2, `took over the platoon ${k.platoon.where} when nobody was left of its command, and led it for ${minutes(b.tick - k.platoon.tick)}`, !fit(m), k.platoon.tick);
  }
  if (k.gun && k.gun.close >= 30 && m.shots - k.gun.shots >= 40) {
    deed(b, m, 'gun', 1, `took up the ${k.gun.name} of ${k.gun.from}, who had fallen ${k.gun.where}, and kept it firing`, !fit(m), k.gun.tick);
  }
  if (k.hit && whole && k.hit.under >= 240 && m.shots - k.hit.shots >= 30) {
    deed(b, m, 'wounded', 1, `was hit ${minutes(b.tick - k.hit.tick)} before the end and stayed in the fight with ${team}`, false, k.hit.tick);
  }
  if (k.roused && k.roused.n >= 3) deed(b, m, 'rallied', k.roused.n >= 6 ? 2 : 1, `${k.roused.text} ${k.roused.where}, and went from one to the next like that ${fit(m) ? 'all through the fight' : 'until he was hit himself'}`, !fit(m), k.roused.tick);
}

/** Two at most go into his record, the weightiest, in the order they happened. */
export function writeDeeds(b: State, m: Man, s: SoldierRecord, result: { winner: BattleResult['winner'] }): void {
  judge(b, m, result);
  if (!m.book.deeds.length) return;
  const best = [...m.book.deeds].sort((p, q) => q.weight - p.weight || p.tick - q.tick).slice(0, 2).sort((p, q) => p.tick - q.tick);
  s.deeds = [...(s.deeds ?? []), ...best.map((d) => ({ day: '', place: b.map.name, tick: d.tick, kind: d.kind, weight: d.weight, text: d.text, ...(d.fell ? { fell: true } : {}) }))];
}
