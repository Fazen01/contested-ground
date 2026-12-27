import type { BattleMap, DeployZone, Side, Vec2 } from '../shared/index.ts';
import { SURFACES, clamp, startZones } from '../shared/index.ts';
import { GERMAN_ATTACK } from './plan.ts';

/** Strip along the edge where a counter-attack enters, metres. */
const DEPTH = 85;
/** And how wide it is. */
const WIDTH = 380;
/** Squares for asking what is under water, metres. */
const STEP = 4;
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

/**
 * He comes from the side opposite to the old attackers, if there is room. But nobody lines up a company under the eyes of the men he wants to
 * attack. Behind two hedges two hundred metres are enough, over open ground he starts further away, if need be from another side.
 * And he must get there without a boat.
 */
function turn(map: BattleMap): DeployZone[] {
  const W = map.width;
  const H = map.height;
  const old = startZones(map, 'attacker')[0]!;
  const from = middle(old.outline);
  const goal = [...map.places].sort((a, b) => b.value - a.value)[0]!.at;
  const dry = shore(map, goal);
  const seen = open(map, goal);
  const edges: { name: string; box: [number, number, number, number]; keep: number; score: number }[] = [];
  for (const name of ['south', 'north', 'west', 'east']) {
    const flat = name === 'south' || name === 'north';
    const long = flat ? W : H;
    const wide = Math.min(long, WIDTH);
    for (let a = 0; a <= long - wide + 1; a += Math.max(1, Math.min(60, long - wide || 60))) {
      const b = Math.min(long, a + wide);
      const box: [number, number, number, number] = name === 'south' ? [a, 0, b, DEPTH] : name === 'north' ? [a, H - DEPTH, b, H] : name === 'west' ? [0, a, DEPTH, b] : [W - DEPTH, a, W, b];
      const c = { x: (box[0] + box[2]) / 2, y: (box[1] + box[3]) / 2 };
      const gap = Math.hypot(Math.max(box[0] - goal.x, 0, goal.x - box[2]), Math.max(box[1] - goal.y, 0, goal.y - box[3]));
      const turned = ((c.x - goal.x) * (goal.x - from.x) + (c.y - goal.y) * (goal.y - from.y)) / Math.max(1, Math.hypot(c.x - goal.x, c.y - goal.y) * Math.hypot(goal.x - from.x, goal.y - from.y));
      const behind = Math.max(0, 300 - Math.hypot(c.x - from.x, c.y - from.y)) / 100;
      const deep = name === 'south' ? goal.y : name === 'north' ? H - goal.y : name === 'west' ? goal.x : W - goal.x;
      edges.push({ name, box, keep: DEPTH + clamp(deep - DEPTH - 50, 40, 150), score: turned * 1.5 - behind - 8 * seen(box) * Math.max(0, 1 - gap / 350) - Math.max(0, 230 - gap) / 40 - Math.max(0, gap - 320) / 250 - (dry(box) < 0.92 ? 10 : 0) });
    }
  }
  const e = edges.sort((p, q) => q.score - p.score)[0]!;
  // The new defenders hold everything else, but not close in front of him either.
  const { keep } = e;
  const hold = e.name === 'south' ? [0, keep, W, H - 40] : e.name === 'north' ? [0, 40, W, H - keep] : e.name === 'west' ? [keep, 0, W - 40, H] : [40, 0, W - keep, H];
  return [
    { role: 'attacker', name: `From the ${e.name}`, outline: box(...e.box) },
    { role: 'defender', name: 'The ground taken', outline: box(hold[0]!, hold[1]!, hold[2]!, hold[3]!) },
    { role: 'defender', name: old.name, outline: old.outline },
  ];
}

/** Which share of a strip lies open to somebody who stands at the goal? One hedge hides a man, a second one hides those who climb over the first. */
function open(map: BattleMap, goal: Vec2): (box: [number, number, number, number]) => number {
  const walls: [Vec2, Vec2, number][] = [];
  for (const l of map.lines) {
    const w = l.kind === 'bocage' ? 0.6 : l.kind === 'hedge' ? 0.4 : l.kind === 'stoneWall' ? 0.25 : 0;
    if (w > 0) for (let k = 1; k < l.points.length; k++) walls.push([l.points[k - 1]!, l.points[k]!, w]);
  }
  for (const b of map.buildings) if (b.damage < 0.6) b.outline.forEach((p, k) => walls.push([p, b.outline[(k + 1) % b.outline.length]!, 0.5]));
  const side = (a: Vec2, b: Vec2, p: Vec2): boolean => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) > 0;
  return ([x0, y0, x1, y1]) => {
    let sum = 0;
    for (let k = 0; k < 15; k++) {
      const p = { x: x0 + ((k % 5) + 0.5) * ((x1 - x0) / 5), y: y0 + (Math.floor(k / 5) + 0.5) * ((y1 - y0) / 3) };
      let hidden = 0;
      for (const [a, b, w] of walls) if (side(goal, p, a) !== side(goal, p, b) && side(a, b, goal) !== side(a, b, p)) hidden += w;
      sum += Math.max(0, 1 - hidden);
    }
    return sum / 15;
  };
}

/** Which share of a strip can be reached from the goal on foot, without swimming? */
function shore(map: BattleMap, goal: Vec2): (box: [number, number, number, number]) => number {
  const cols = Math.floor(map.width / STEP);
  const rows = Math.floor(map.height / STEP);
  const deep = SURFACES.indexOf('deepWater');
  const seen = new Uint8Array(cols * rows);
  const wet = (i: number): boolean => map.surface[Math.floor(((i % cols) + 0.5) * STEP) + Math.floor((Math.floor(i / cols) + 0.5) * STEP) * map.width] === deep;
  const list = [Math.floor(goal.x / STEP) + Math.floor(goal.y / STEP) * cols];
  seen[list[0]!] = 1;
  while (list.length > 0) {
    const i = list.pop()!;
    const x = i % cols;
    for (const n of [x > 0 ? i - 1 : -1, x < cols - 1 ? i + 1 : -1, i - cols, i + cols]) {
      if (n < 0 || n >= seen.length || seen[n] || wet(n)) continue;
      seen[n] = 1;
      list.push(n);
    }
  }
  return ([x0, y0, x1, y1]) => {
    let all = 0;
    let dry = 0;
    for (let y = Math.ceil(y0 / STEP); y < Math.min(rows, y1 / STEP); y++) for (let x = Math.ceil(x0 / STEP); x < Math.min(cols, x1 / STEP); x++) {
      all++;
      dry += seen[x + y * cols]!;
    }
    return dry / Math.max(1, all);
  };
}
const box = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const middle = (p: Vec2[]): Vec2 => ({ x: p.reduce((a, q) => a + q.x, 0) / p.length, y: p.reduce((a, q) => a + q.y, 0) / p.length });

/** How long the attackers have. Twice as far over hedges takes twice as long, so a long way gets more of the day. */
export function minutesFor(map: BattleMap): number {
  const goal = [...map.places].sort((a, b) => b.value - a.value)[0]!.at;
  const way = Math.max(...startZones(map, 'attacker').map((z) => Math.hypot(middle(z.outline).x - goal.x, middle(z.outline).y - goal.y)));
  return Math.max(25, Math.min(45, Math.round(20 + way / 22)));
}
