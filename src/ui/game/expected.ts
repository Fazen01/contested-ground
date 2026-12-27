import { startZones } from '../../shared/index.ts';
import type { BattleMap, Vec2 } from '../../shared/index.ts';

const WINDS = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'];
/** The direction from one place to another, as a soldier says it. */
export const wind = (from: Vec2, to: Vec2): string => WINDS[(Math.round(Math.atan2(to.y - from.y, to.x - from.x) / (Math.PI / 4)) + 8) % 8]!;

export const inside = (at: Vec2, o: Vec2[]): boolean => o.reduce((yes, a, i) => {
  const b = o[(i + 1) % o.length]!;
  return a.y > at.y !== b.y > at.y && at.x < ((b.x - a.x) * (at.y - a.y)) / (b.y - a.y) + a.x ? !yes : yes;
}, false);
/** Middle of an area by its surface, not by its corners. */
function middle(o: Vec2[]): Vec2 {
  let a = 0; let x = 0; let y = 0;
  o.forEach((p, i) => {
    const q = o[(i + 1) % o.length]!;
    const c = p.x * q.y - q.x * p.y;
    a += c; x += (p.x + q.x) * c; y += (p.y + q.y) * c;
  });
  return Math.abs(a) < 1 ? o[0]! : { x: x / (3 * a), y: y / (3 * a) };
}

export interface Expected {
  /** The ground the enemy holds, when the player attacks. */
  holds: Vec2[][];
  /** Where he comes from, when the player waits: tail and tip of an arrow outside the own line. */
  comes: { from: Vec2; to: Vec2 }[];
  words: string;
  /** The main direction in one word, to find out whether a text already says it. */
  wind: string;
}
/** What the staff knows about the enemy before the first shot: which side he is on. Never where his teams are. */
export function expected(map: BattleMap, attack: boolean): Expected {
  const own = startZones(map, attack ? 'attacker' : 'defender').map((z) => z.outline);
  const foe = startZones(map, attack ? 'defender' : 'attacker').map((z) => z.outline);
  if (!own.length || !foe.length) return { holds: [], comes: [], words: '', wind: 'x' };
  const us = middle(own[0]!);
  const sides = [...new Set(foe.map((z) => wind(us, middle(z))))].map((w) => `the ${w}`);
  const where = sides.length > 1 ? `${sides.slice(0, -1).join(', ')} and ${sides.at(-1)}` : sides[0]!;
  if (attack) return { holds: foe, comes: [], words: `He holds the ground to ${where}.`, wind: sides[0]! };
  const comes = foe.map((z) => {
    const start = middle(z);
    const goal = own.map(middle).sort((a, b) => Math.hypot(a.x - start.x, a.y - start.y) - Math.hypot(b.x - start.x, b.y - start.y))[0]!;
    const d = Math.hypot(goal.x - start.x, goal.y - start.y) || 1;
    const dir = { x: (goal.x - start.x) / d, y: (goal.y - start.y) / d };
    let tip = 0;
    while (tip < d && !own.some((o) => inside({ x: start.x + dir.x * tip, y: start.y + dir.y * tip }, o))) tip += 4;
    // The arrow stays outside the own line, so that it does not cover the ground the player is looking at.
    tip = Math.max(tip - 14, 40);
    const tail = Math.max(tip - 150, Math.min(0, tip - 90));
    return { from: { x: start.x + dir.x * tail, y: start.y + dir.y * tail }, to: { x: start.x + dir.x * tip, y: start.y + dir.y * tip } };
  });
  return { holds: [], comes, words: `They come from ${where}.`, wind: sides[0]! };
}

/** How a battle went that nobody watched, as an officer would draw it in his report. */
export interface Outline { attack: { from: Vec2; to: Vec2; stopped: boolean }[]; leaves: { from: Vec2; to: Vec2 } | null; goal: Vec2 | null }
export function outline(map: BattleMap, won: boolean): Outline {
  const goal = [...map.places].sort((a, b) => b.value - a.value)[0]?.at ?? null;
  if (!goal) return { attack: [], leaves: null, goal };
  const attack = startZones(map, 'attacker').map((z) => {
    const from = middle(z.outline);
    const d = Math.hypot(goal.x - from.x, goal.y - from.y) || 1;
    const dir = { x: (goal.x - from.x) / d, y: (goal.y - from.y) / d };
    let edge = 0;
    while (edge < d && inside({ x: from.x + dir.x * edge, y: from.y + dir.y * edge }, z.outline)) edge += 4;
    // Taken: up to the place itself. Not taken: a good way out, and then it stopped.
    const tip = won ? d - 26 : edge + (d - edge) * 0.55;
    const tail = Math.max(0, Math.min(edge - 30, tip - 60));
    return { from: { x: from.x + dir.x * tail, y: from.y + dir.y * tail }, to: { x: from.x + dir.x * tip, y: from.y + dir.y * tip }, stopped: !won, d };
  }).filter((a) => a.d > 60).slice(0, 2).map(({ from, to, stopped }) => ({ from, to, stopped }));
  const first = attack[0];
  if (!won || !first) return { attack, leaves: null, goal };
  const d = Math.hypot(goal.x - first.from.x, goal.y - first.from.y) || 1;
  const on = (far: number): Vec2 => ({ x: goal.x + ((goal.x - first.from.x) / d) * far, y: goal.y + ((goal.y - first.from.y) / d) * far });
  return { attack, leaves: { from: on(30), to: on(120) }, goal };
}

/** A broad staff arrow as an outline: tail open, head pointed. In the units of the two points. */
export function staffArrow(from: Vec2, to: Vec2, width: number): Vec2[] {
  const d = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const [ux, uy] = [(to.x - from.x) / d, (to.y - from.y) / d];
  const head = Math.min(width * 1.5, d * 0.6);
  const at = (along: number, across: number): Vec2 => ({ x: from.x + ux * along - uy * across, y: from.y + uy * along + ux * across });
  return [at(0, width * 0.36), at(d - head, width * 0.5), at(d - head, width), at(d, 0), at(d - head, -width), at(d - head, -width * 0.5), at(0, -width * 0.36)];
}
