import type { BattleMap, DeployZone, Side, Vec2 } from '../shared/index.ts';
import { startZones } from '../shared/index.ts';
import { GERMAN_ATTACK } from './saintlo.ts';

/** Strip along the edge where a counter-attack enters, metres. */
const DEPTH = 95;
const flipped = new WeakMap<BattleMap, BattleMap>();

/**
 * The battle maps know one attacker and the side he comes from. When the other side attacks in the campaign, to win a place back,
 * he comes from behind the old defence, and the new owner holds the ground between. Same map, other start areas.
 */
export function fieldFor(map: BattleMap, attacker: Side): BattleMap {
  const usual: Side = GERMAN_ATTACK.includes(map.id) ? 'axis' : 'allied';
  if (attacker === usual) return map;
  let turned = flipped.get(map);
  if (!turned) flipped.set(map, (turned = { ...map, zones: turn(map) }));
  return turned;
}

function turn(map: BattleMap): DeployZone[] {
  const W = map.width;
  const H = map.height;
  const old = startZones(map, 'attacker')[0]!;
  const from = middle(old.outline);
  const goal = [...map.places].sort((a, b) => b.value - a.value)[0]!.at;
  // The edge opposite to the old attackers, seen from the place that matters.
  const edges = [
    { name: 'south', gap: goal.y, away: from.y - goal.y, box: [0, 0, W, DEPTH] },
    { name: 'north', gap: H - goal.y, away: goal.y - from.y, box: [0, H - DEPTH, W, H] },
    { name: 'west', gap: goal.x, away: from.x - goal.x, box: [0, 0, DEPTH, H] },
    { name: 'east', gap: W - goal.x, away: goal.x - from.x, box: [W - DEPTH, 0, W, H] },
  ].sort((a, b) => b.away + Math.min(b.gap - DEPTH - 80, 0) * 2 - (a.away + Math.min(a.gap - DEPTH - 80, 0) * 2));
  const e = edges[0]!;
  const [x0, y0, x1, y1] = e.box as [number, number, number, number];
  // The new defenders hold from in front of the goal back towards where they came from.
  const keep = DEPTH + 45;
  const hold = e.name === 'south' ? [0, keep, W, H - 40] : e.name === 'north' ? [0, 40, W, H - keep] : e.name === 'west' ? [keep, 0, W - 40, H] : [40, 0, W - keep, H];
  return [
    { role: 'attacker', name: `From the ${e.name}`, outline: box(x0, y0, x1, y1) },
    { role: 'defender', name: 'The ground taken', outline: box(hold[0]!, hold[1]!, hold[2]!, hold[3]!) },
    { role: 'defender', name: old.name, outline: old.outline },
  ];
}
const box = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const middle = (p: Vec2[]): Vec2 => ({ x: p.reduce((a, q) => a + q.x, 0) / p.length, y: p.reduce((a, q) => a + q.y, 0) / p.length });

/** How long the attackers have. Twice as far over hedges takes twice as long, so a long way gets more of the day. */
export function minutesFor(map: BattleMap): number {
  const goal = [...map.places].sort((a, b) => b.value - a.value)[0]!.at;
  const way = Math.max(...startZones(map, 'attacker').map((z) => Math.hypot(middle(z.outline).x - goal.x, middle(z.outline).y - goal.y)));
  return Math.max(25, Math.min(45, Math.round(20 + way / 22)));
}
