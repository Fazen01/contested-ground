import type { BattleResult, Side, SoldierRecord } from '../shared/index.ts';
import { dist } from '../shared/index.ts';
import { weapons } from './data/weapons.ts';
import { experienceLevel } from './raise.ts';
import type { Man, State } from './state.ts';
import { inText, lower, nationOf } from './words.ts';

/** What is worth remembering afterwards: the turning points of the battle, and a line in the book of every man who did something. */

const word = (cause: string): string => {
  const w = weapons[cause];
  if (!w) return cause === 'heavy' ? 'artillery' : cause === 'charge' ? 'an explosion' : cause === 'fire' ? 'the fire' : cause === 'mine' ? 'a mine' : 'shell fire';
  if (w.kind === 'mortar') return 'mortar fire';
  if (w.kind === 'lmg' || w.kind === 'mmg') return 'machine-gun fire';
  if (w.kind === 'grenade') return 'a hand grenade';
  if (w.kind === 'rifleGrenade') return 'a rifle grenade';
  if (w.kind === 'rocket') return 'a rocket';
  if (w.kind === 'demolition') return 'a demolition charge';
  if (w.kind === 'tankGun' || w.kind === 'atGun') return 'a shell';
  return `a bullet from ${/^([aeiou]|M\d|MP|MG|FG)/i.test(w.name) ? 'an' : 'a'} ${w.name}`;
};

export const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

export function moments(b: State): BattleResult['highlights'] {
  const falls = b.fallen;
  // The worst half minutes: many men hit close together.
  const used = new Set<number>();
  const groups: { n: number; from: number; at: { x: number; y: number }; side: Side; cause: string; team: string; alone: boolean }[] = [];
  falls.forEach((f, i) => {
    if (used.has(i)) return;
    const near = falls.map((g, k) => ({ g, k })).filter(({ g, k }) => !used.has(k) && g.side === f.side && g.tick >= f.tick && g.tick - f.tick < 300 && Math.hypot(g.x - f.x, g.y - f.y) < 35);
    if (near.length < 3) return;
    for (const { k } of near) used.add(k);
    const count: Record<string, number> = {};
    for (const { g } of near) count[word(g.cause)] = (count[word(g.cause)] ?? 0) + 1;
    groups.push({
      n: near.length, from: f.tick, side: f.side, team: f.team, alone: near.every(({ g }) => g.team === f.team), cause: Object.entries(count).sort((p, q) => q[1] - p[1])[0]![0],
      at: { x: near.reduce((s, { g }) => s + g.x, 0) / near.length, y: near.reduce((s, { g }) => s + g.y, 0) / near.length },
    });
  });
  for (const g of groups) {
    // A crew that is hit in its tank is told with the tank.
    if (b.moments.some((m) => /knocked out|burns/.test(m.title) && Math.abs(m.tick - g.from) < 60 && dist(m.at, g.at) < 20)) continue;
    const n = COUNT[g.n] ?? String(g.n);
    b.moments.push({
      weight: 2 + g.n, tick: g.from, at: g.at, title: `${nationOf(b, g.side)} losses`,
      text: `${n[0]!.toUpperCase()}${n.slice(1)} men of the ${lower(g.team)}${g.alone ? '' : ' and the teams beside it'} are hit within half a minute, most of them by ${g.cause}`,
    });
  }
  const first = falls[0];
  if (first) b.moments.push({ weight: 3.5, tick: first.tick, at: { x: first.x, y: first.y }, title: 'First blood', text: `${first.tick < 700 ? 'In the first minute' : `After ${COUNT[Math.round(first.tick / 600)] ?? Math.round(first.tick / 600)} minutes`} ${first.name} is hit by ${word(first.cause)}` });
  const last: Record<string, Side> = {};
  for (const { e } of b.log) {
    if (e.type === 'placeTaken' && e.tick > 100) {
      // Each side heard of it in its own time.
      if (last[e.place] === e.by) continue;
      last[e.place] = e.by;
      const p = b.map.places.find((x) => x.id === e.place);
      if (p) b.moments.push({ weight: 2 + p.value, tick: e.tick, at: { ...p.at }, title: p.name, text: `${e.by === 'allied' && nationOf(b, 'allied') === 'Soviet' ? 'The Soviets' : `The ${nationOf(b, e.by)}s`} have ${inText(p.name)}` });
    } else if (e.type === 'withdrawal') {
      const own = b.men.filter((m) => m.side === e.side);
      const c = { x: own.reduce((s, m) => s + m.x, 0) / Math.max(1, own.length), y: own.reduce((s, m) => s + m.y, 0) / Math.max(1, own.length) };
      b.moments.push({ weight: 6, tick: e.tick, at: c, title: 'It is enough', text: `The ${nationOf(b, e.side)} side begins to pull out` });
    }
  }
  const best = [...b.men].sort((p, q) => q.kills - p.kills)[0];
  if (best && best.kills >= 4) b.moments.push({ weight: 3, tick: best.lastHitTick, at: { x: best.x, y: best.y }, title: best.rec.name, text: `${best.rec.name}, ${lower(best.team.tpl.name)}, hit ${best.kills} men with ${best.weapon.name}` });
  // The best ones, never two of the same place and time, in the order they happened.
  const out: typeof b.moments = [];
  for (const m of [...b.moments].sort((p, q) => q.weight - p.weight || p.tick - q.tick)) {
    if (out.length >= 8) break;
    if (out.some((o) => o.title === m.title && Math.abs(o.tick - m.tick) < 900)) continue;
    out.push(m);
  }
  return out.sort((p, q) => p.tick - q.tick).map(({ tick, at, title, text }) => ({ tick: Math.max(0, tick - 40), at, title, text }));
}

/** "brought in 3 prisoners", not the same words three times. */
function often(note: string, n: number): string {
  if (n === 1) return note;
  if (note === 'brought in a prisoner') return `brought in ${n} prisoners`;
  if (note === 'led an assault') return `led ${n} assaults`;
  return `${note} ${n === 2 ? 'twice' : `${n} times`}`;
}

/** One line for the book of this man, or nothing if it was a day like others. */
export function remember(b: State, m: Man, s: SoldierRecord): void {
  const parts: string[] = [];
  if (m.kills >= 2) parts.push(`hit ${m.kills} men`);
  for (const note of new Set(m.notes)) parts.push(often(note, m.notes.filter((x) => x === note).length));
  if (m.team.men.length >= 5 && s.health === 'fit' && m.team.men.every((o) => o === m || o.health === 'dead' || o.health === 'down' || o.captured || o.mood === 'surrendered')) parts.push('the only one of his team still on his feet');
  if (m.helped) parts.push(m.helped === 1 ? 'looked after a wounded friend' : `looked after ${m.helped} wounded men`);
  if (m.mood === 'fleeing' || (m.gone && !m.captured && !m.safe)) parts.push('ran from the field');
  if (s.health === 'dead') parts.push(`killed by ${word(m.lastCause)}`);
  else if (s.health === 'captured') parts.push('taken prisoner');
  else if (s.health === 'evacuated') parts.push(`badly wounded by ${word(m.lastCause)}`);
  else if (s.health === 'lightWound') parts.push(`slightly wounded by ${word(m.lastCause)}`);
  if (!parts.length) return;
  const text = parts.join(', ');
  s.history.push({ day: '', place: b.map.name, text: text[0]!.toUpperCase() + text.slice(1) });
}

/** Men who live through a battle learn from it. New men learn fastest. */
export function learn(b: State, m: Man, s: SoldierRecord): void {
  if (s.health === 'dead' || s.health === 'captured') return;
  const seen = (m.shots > 0 ? 0.25 : 0) + Math.min(0.35, m.kills * 0.08) + Math.min(0.2, m.brave * 0.05) + (m.helped ? 0.1 : 0);
  const level = experienceLevel(s.experience);
  if (b.rng.chance(seen * (level === 0 ? 1 : level === 1 ? 0.45 : level === 2 ? 0.2 : 0.07))) s.experience = (['green', 'trained', 'experienced', 'veteran', 'elite'] as const)[Math.min(4, level + 1)]!;
  // Some come out harder, some have less left.
  const strain = m.base - m.nerve;
  s.traits.nerve = Math.max(0.05, Math.min(1, s.traits.nerve + (strain > 0.35 ? -0.04 : m.brave > 2 ? 0.03 : 0)));
}
