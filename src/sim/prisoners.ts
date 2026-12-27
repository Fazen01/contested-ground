import { weapons } from './data/weapons.ts';
import { free } from './care.ts';
import { dangerAt, homeOf, leaveSlot, send } from './men.ts';
import { reveal } from './mines.ts';
import type { Minefield } from './mines.ts';
import { note } from './see.ts';
import type { Known, Man, State, Team } from './state.ts';
import { able, enemyOf, fit } from './state.ts';
import type { Side } from '../shared/index.ts';
import { clamp } from '../shared/index.ts';
import { compass, inText } from './words.ts';

/** Men who gave up: who watches them, who leads them away, and what they tell. */

const near = (a: { x: number; y: number }, c: { x: number; y: number }): number => Math.hypot(a.x - c.x, a.y - c.y);

/** Every two seconds: who is waved over, who is sent to the rear, and who slips off because nobody watches him. */
export function prisoners(b: State): void {
  for (const p of b.men) {
    if (p.mood !== 'surrendered' || p.gone) continue;
    if (p.health === 'dead' || p.health === 'down') {
      // Hit on the way. His guard goes back to the others.
      leave(b, p);
      continue;
    }
    if (p.sent) {
      // His own people are back, and nobody of the others is left to stop him.
      const his = b.men.some((o) => o.side === p.side && able(o) && near(o, p) < 20);
      if (his && !b.men.some((o) => o.side !== p.side && able(o) && near(o, p) < 45)) {
        Object.assign(p, { sent: false, way: [], mood: 'shaken', nerve: 0.3, moodSince: b.tick });
        continue;
      }
      if (p.way.length && b.tick - p.moodSince < 900) continue;
      p.gone = true;
      p.captured = true;
      continue;
    }
    if (p.guard) {
      watch(b, p, p.guard);
      continue;
    }
    const g = captor(b, p);
    if (g) wave(b, p, g);
    else if (b.tick - p.moodSince > 600 && !b.men.some((e) => e.side !== p.side && fit(e) && near(e, p) < 60)) {
      // The enemy never came to fetch him.
      p.mood = 'shaken';
      p.nerve = 0.25;
      p.moodSince = b.tick;
    }
  }
}

function leave(b: State, p: Man): void {
  const g = p.guard;
  p.guard = null;
  // One man watches all that are there.
  if (g?.guards === p) g.guards = b.men.find((o) => o.guard === g && o.mood === 'surrendered' && !o.gone && !o.sent) ?? null;
}

function captor(b: State, p: Man): Man | null {
  let best: Man | null = null;
  let d = 32;
  for (const e of b.men) if (e.side !== p.side && e.guards && able(e) && near(e, p) < 25 && b.men.filter((o) => o.guard === e).length < 5) return e;
  for (const e of b.men) {
    if (e.side === p.side || !free(e)) continue;
    const q = near(e, p) + (e.weapon.kind === 'lmg' || e.weapon.kind === 'mmg' || e.leads ? 15 : 0);
    if (q < d) {
      d = q;
      best = e;
    }
  }
  return best;
}

/** Hands up, come over here! Nobody walks out into the fire to fetch him. They wait for him a few steps behind the line. */
function wave(b: State, p: Man, g: Man): void {
  const more = g.guards !== null;
  p.guard = g;
  if (!more) g.guards = p;
  p.moodSince = b.tick;
  g.notes.push('brought in a prisoner');
  g.then = null;
  p.pose = 'stand';
  const home = homeOf(b, g.side);
  const a = Math.atan2(home.x - g.x, home.y - g.y);
  const spot = more || g.house >= 0 ? g : b.nav.free({ x: g.x + Math.sin(a) * 4, y: g.y + Math.cos(a) * 4 }, 3) ?? g;
  leaveSlot(p);
  p.way = [];
  if (near(p, spot) > 2 && !send(b, p, spot.x + Math.cos(a) * 1.3, spot.y - Math.sin(a) * 1.3, g.floor, dangerAt(b, p.side, p.x, p.y) > 0.2 || b.tick - g.team.lastFire < 100 ? 'run' : 'walk', 8000)) {
    // No way for him to them. Then somebody has to go.
    send(b, g, p.x + 1.2, p.y, p.floor, 'walk', 8000);
  } else if (!more && g.house < 0) {
    leaveSlot(g);
    send(b, g, spot.x, spot.y, g.floor, 'sneak');
  }
  b.shout(g.team, more ? `${g.rec.name} has another prisoner to watch` : `${g.rec.name} takes a prisoner`, 2, 15);
  b.highlight(2, p, 'A prisoner', `${g.rec.name} brings in ${p.rec.name}`);
}

/** He is searched for half a minute, and when it is quiet he walks to the rear, alone and with his hands up. */
function watch(b: State, p: Man, g: Man): void {
  if (!fit(g) || g.mood === 'fleeing') {
    // Nobody watches him any more. He slips away.
    leave(b, p);
    p.way = [];
    p.mood = 'shaken';
    p.nerve = 0.22;
    p.moodSince = b.tick;
    return;
  }
  const waited = b.tick - p.moodSince;
  if ((p.way.length && waited < 400) || waited < 250) return;
  // Not while bullets fly over the field behind them. So long he keeps one of their men busy.
  if (b.tick - g.team.lastFire < 150 && waited < 1500) return;
  const home = homeOf(b, g.side);
  leave(b, p);
  p.sent = true;
  p.moodSince = b.tick;
  if (!send(b, p, home.x, home.y, 0, dangerAt(b, g.side, p.x, p.y) > 0.25 ? 'run' : 'walk')) p.way = [];
  listen(b, p, g);
}

// ---------------------------------------------------------------- what he tells

/** What a prisoner knew when he was led away. By the time he has told it, they may have moved. */
export interface Statement { tick: number; to: Side; guard: Team; teams: { team: Team; x: number; y: number }[]; mines: Minefield | null }

/** What each kind of team is called by somebody who points over his shoulder. The first are the most worth knowing. */
export const CALLED: [kind: string, words: string, guess: Known['guess']][] = [
  ['gun', 'an anti-tank gun', 'gun'], ['machineGun', 'a machine gun', 'machineGun'], ['vehicle', 'a tank', 'tank'], ['mortar', 'a mortar', 'mortar'],
  ['companyHq', 'their command post', 'infantry'], ['platoonHq', 'a platoon leader and his men', 'infantry'], ['rifle', 'a squad', 'infantry'], ['antiTank', 'men with a rocket launcher', 'infantry'],
];

/** He is gone to the rear with his guard. Half of them talk, the frightened ones more often, the leaders less often. */
function listen(b: State, p: Man, guard: Man): void {
  const to = enemyOf(p.side);
  if (b.talks.some((x) => x.to === to) || b.tick - (b.talked[to] ?? -9999) < 1500) return;
  if (!b.rngMen.chance(clamp(0.8 - 0.5 * p.rec.traits.nerve - (p.leads ? 0.2 : 0), 0.15, 0.8))) return;
  // He knows his neighbours. A mortar behind the hill he has only heard, but he knows where the ration party went.
  const teams = b.teams.filter((t) => t.side === p.side && t !== p.team && !t.gone && t.men.some(fit) && (!t.vehicle || t.vehicle.def.kind !== 'halftrack') && CALLED.some((c) => c[0] === t.tpl.kind) && near(t.centre, p) < (p.leads ? 260 : 170))
    .map((team) => ({ team, x: team.centre.x, y: team.centre.y }));
  const mines = b.mines.filter((f) => f.side === p.side && !f.found && near(f, p) < 140).sort((q, r) => near(q, p) - near(r, p))[0] ?? null;
  if (!teams.length && !mines) return;
  b.talks.push({ tick: b.tick + b.rngMen.int(250, 800), to, guard: guard.team, teams, mines });
}

/** Once a second: somebody has found the words, or somebody who speaks the language. */
export function questions(b: State): void {
  for (let i = b.talks.length - 1; i >= 0; i--) {
    const s = b.talks[i]!;
    if (b.tick < s.tick) continue;
    b.talks.splice(i, 1);
    b.talked[s.to] = b.tick;
    const chief = (kind: string): Team | undefined => b.teams.find((t) => t.side === s.to && !t.gone && t.tpl.kind === kind && t.men.some(fit));
    const by = chief('companyHq') ?? chief('platoonHq') ?? (s.guard.men.some(fit) ? s.guard : undefined);
    if (!by) continue;
    const said = learned(b, s.to, by, s.teams, s.mines);
    if (said.length) b.shout(by, `A prisoner talks: ${said.join(', and ')}`, 3, 60, 'prisoner');
  }
}

/** Somebody has told them where others are: marks on the map, and the words for it. Only what is new to them, the most useful first. */
export function learned(b: State, to: Side, by: Team, teams: Statement['teams'], mines: Minefield | null): string[] {
  const said: string[] = [];
  // Nothing they have seen with their own eyes since then.
  const news = teams.filter(({ team }) => !b.known[to].some((k) => k.team === team && k.lastSign >= 0 && k.unc < 16 && b.tick - k.lastSign < 1800));
  const rank = (t: Team): number => CALLED.findIndex((c) => c[0] === t.tpl.kind);
  news.sort((p, q) => rank(p.team) - rank(q.team));
  for (const { team, x, y } of news.slice(0, b.rngMen.chance(0.4) ? 2 : 1)) {
    const [, words, guess] = CALLED[rank(team)]!;
    const k = note(b, to, team, x, y, b.rngMen.range(9, 18), 'suspected', false);
    if (!k) continue;
    if (k.guess === 'unknown' || k.guess === 'infantry') k.guess = guess;
    said.push(`${words} ${where(b, by, { x, y })}`);
  }
  if (mines && b.mines.includes(mines) && !mines.found && (said.length < 1 || b.rngMen.chance(0.6))) {
    reveal(b, mines);
    said.push(`mines ${where(b, by, mines)}`);
  }
  return said;
}

/** "at the cider press", or "150 metres to the south" of whoever reports it. */
function where(b: State, from: Team, at: { x: number; y: number }): string {
  const place = b.map.places.map((p) => ({ p, d: near(p.at, at) - p.radius })).sort((p, q) => p.d - q.d)[0];
  if (place && place.d < 15) return `at ${inText(place.p.name)}`;
  return `${Math.max(1, Math.round(near(at, from.centre) / 50)) * 50} metres to the ${compass(Math.atan2(at.x - from.centre.x, at.y - from.centre.y))} of us`;
}
