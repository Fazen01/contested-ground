import type { CampaignOrder, CampaignState, Rng, Side } from '../shared/index.ts';
import type { Board, Piece } from './board.ts';
import { at, baseOf, chain, chance, conclude, endPhase, move, neighbours, odds, other, refuse, supplyLine, worth } from './board.ts';
import type { CampaignPlan } from './plan.ts';
import { board, dice, planOf } from './turn.ts';

/**
 * The commander above the companies. He makes up a number of plans for the next phase, plays each of them several days ahead against
 * an enemy who also acts sensibly, and takes the one that ends best. He knows only what his patrols have reported.
 */
const PLANS = 26;
const FUTURES = 5;
const AHEAD = 9;

export function plan(s: CampaignState, side: Side): CampaignOrder[] {
  const rng = dice(s, `plan ${side}`);
  const real = board(s);
  const aim = planOf(s.def);
  const guesses = Array.from({ length: FUTURES }, (_, i) => believed(s, aim, real, side, rng.fork(`belief ${i}`)));
  const tries: CampaignOrder[][] = [habit(guesses[0]!, side, aim, rng.fork('habit'), 0)];
  for (let i = 1; i < PLANS; i++) tries.push(habit(guesses[i % FUTURES]!, side, aim, rng.fork(`try ${i}`), 0.35 + (i % 5) * 0.2));
  let best = tries[0]!;
  let top = -Infinity;
  const seen = new Set<string>();
  tries.forEach((orders, k) => {
    const key = JSON.stringify(orders);
    if (seen.has(key)) return;
    seen.add(key);
    let sum = 0;
    guesses.forEach((g, i) => (sum += future(g, side, orders, aim, rng.fork(`future ${k} ${i}`))));
    if (sum > top) {
      top = sum;
      best = orders;
    }
  });
  // Last question before the order goes out: is there any hope in this attack? If not, they hold instead.
  const least = side === aim.conditions.attacker && s.day >= aim.def.days - 1 ? 0.2 : 0.32;
  const kept = best.filter((o) => refuse(guesses[0]!, side, o) === null)
    .map((o): CampaignOrder => (o.type === 'move' && hope(guesses, side, best, o.to) < least ? { type: 'stance', group: o.group, stance: 'hold' } : o));
  return [...kept, ...shells(s, guesses[0]!, side, kept)];
}

/** Chance of an attack, as the average over everything he thinks possible. 1 = nobody is expected there. */
function hope(guesses: Board[], side: Side, orders: CampaignOrder[], region: string): number {
  const own = orders.flatMap((o) => (o.type === 'move' && o.to === region ? [o.group] : []));
  const help = orders.flatMap((o) => (o.type === 'stance' && o.stance === 'support' && o.target === region ? [o.group] : []));
  let sum = 0;
  for (const g of guesses) {
    const foes = at(g, region, other(side));
    if (foes.length === 0) sum += 1;
    else {
      const f = { region, attacker: side, groups: { allied: [] as string[], axis: [] as string[] }, helpers: { allied: [] as string[], axis: [] as string[] } };
      f.groups[side] = own.slice(0, 2);
      f.groups[other(side)] = foes.map((q) => q.id);
      f.helpers[side] = help;
      sum += chance(odds(g, f));
    }
  }
  return sum / guesses.length;
}

/** The board as this side imagines it: enemies that were seen, and a guess about those that were not. */
function believed(s: CampaignState, aim: CampaignPlan, real: Board, side: Side, rng: Rng): Board {
  const b: Board = { ...real, holders: { ...real.holders }, guns: [], pieces: real.pieces.filter((p) => p.side === side).map((p) => ({ ...p })) };
  const foe = other(side);
  const seen = new Set<string>();
  for (const i of s.intel[side]) {
    // Somebody has been noticed there. He may have left since, but nobody plans an attack on the hope that he has.
    if (!rng.chance(0.6 + i.confidence)) continue;
    seen.add(i.region);
    const guess = imagined(aim, `seen-${i.group}`, foe, i.region, rng, i.confidence);
    // A patrol or a day of fighting tells more than that somebody is there: about how many they are, and how deep they lie.
    const met = i.confidence > 0.6 ? real.pieces.find((p) => p.id === i.group && p.region === i.region) : undefined;
    if (met) Object.assign(guess, { power: met.power * rng.range(0.85, 1.15), digIn: Math.min(1, Math.max(0, met.digIn + rng.range(-0.15, 0.15))) });
    b.pieces.push(guess);
  }
  for (const r of b.def.regions) {
    if (r.base || b.holders[r.id] !== foe || seen.has(r.id)) continue;
    const front = neighbours(b.def, r.id).some((n) => b.holders[n.id] === side);
    if (rng.chance(front ? 0.55 : 0.3)) b.pieces.push(imagined(aim, `guess-${r.id}`, foe, r.id, rng, 0));
  }
  return b;
}
function imagined(aim: CampaignPlan, id: string, side: Side, region: string, rng: Rng, sure: number): Piece {
  const full = aim.conditions.strength[side];
  return { id, side, region, power: full * rng.range(0.75 + 0.1 * sure, 1.05), tired: rng.range(0.1, 0.45), supply: rng.range(0.5, 1), digIn: side !== aim.conditions.attacker ? rng.range(0.3, 0.8) : rng.range(0, 0.4), stance: 'hold' };
}

/** Sensible orders without much thought, and a little different every time. Used for both sides in the imagined futures. */
export function habit(b: Board, side: Side, aim: CampaignPlan, rng: Rng, whim: number): CampaignOrder[] {
  const attacker = side === aim.conditions.attacker;
  // Where a chain of places decides, the links that matter are other ones after every move.
  const goals = aim.corridor ? chain(b, aim.corridor.from, aim.corridor.to).way : aim.goals;
  const out: CampaignOrder[] = [];
  const hurry = attacker ? b.day / aim.def.days : 0;
  const dist = distances(b, goals, !aim.corridor);
  const mine = b.pieces.filter((p) => p.side === side && p.power > 0).sort((x, y) => worth(y) - worth(x) || x.id.localeCompare(y.id));
  const sent = new Map<string, number>();
  for (const p of mine) {
    const options: { o: CampaignOrder; v: number }[] = [];
    const here = value(b, p.region, side, goals, dist);
    const front = neighbours(b.def, p.region).some((n) => at(b, n.id, other(side)).length > 0);
    options.push({ o: { type: 'stance', group: p.id, stance: 'hold' }, v: here * (front ? 1 : 0.4) + (front ? 0.25 : 0) });
    options.push({ o: { type: 'stance', group: p.id, stance: 'rest' }, v: here * (front ? 0.7 : 0.4) + p.tired * 1.5 + (1 - p.supply) * 0.5 - (front ? 0.5 : 0) });
    for (const n of neighbours(b.def, p.region)) {
      const o: CampaignOrder = { type: 'move', group: p.id, to: n.id };
      if (refuse(b, side, o) !== null) continue;
      const foes = at(b, n.id, other(side));
      const there = value(b, n.id, side, goals, dist);
      const own = at(b, n.id, side).length + (sent.get(n.id) ?? 0);
      if (foes.length > 0) {
        const f = { region: n.id, attacker: side, groups: { allied: [] as string[], axis: [] as string[] }, helpers: { allied: [], axis: [] } };
        f.groups[side] = [p.id, ...mine.filter((q) => q !== p && neighbours(b.def, q.region).some((x) => x.id === n.id)).map((q) => q.id).slice(0, sent.get(n.id) ? 1 : 0)];
        f.groups[other(side)] = foes.map((q) => q.id);
        const p1 = chance(odds(b, f));
        options.push({ o, v: there * 2.2 * p1 - (1 - p1) * 1.6 - 0.35 + hurry * 1.1 - p.tired * 0.9 + (b.phase === 'night' ? -0.35 : 0) });
      } else if (b.holders[n.id] !== side) options.push({ o, v: there * 1.7 + 0.5 - (attacker ? 0 : 0.3) });
      else {
        const need = neighbours(b.def, n.id).filter((x) => at(b, x.id, other(side)).length > 0).length;
        options.push({ o, v: there * (own === 0 ? 1.1 : 0.45) + (own === 0 ? 0.5 * need : 0.15 * need) - 0.15 - own * 0.35 });
      }
      if (foes.length > 0 && !attacker && front) options.push({ o: { type: 'stance', group: p.id, stance: 'scout', target: n.id }, v: here * 0.8 });
      else if (foes.length > 0 && b.phase === 'night') options.push({ o: { type: 'stance', group: p.id, stance: 'scout', target: n.id }, v: here * 0.9 + 0.35 });
      if (b.holders[n.id] === side && at(b, n.id, side).length > 0 && neighbours(b.def, n.id).some((x) => at(b, x.id, other(side)).length > 0)) {
        options.push({ o: { type: 'stance', group: p.id, stance: 'support', target: n.id }, v: here * 0.6 + there * 0.45 });
      }
    }
    // The last men in an important place do not walk away from it.
    const alone = at(b, p.region, side).length === 1 && !baseOf(b.def, p.region) && neighbours(b.def, p.region).some((n) => b.holders[n.id] !== side);
    for (const x of options) if (alone && x.o.type === 'move' && b.holders[x.o.to] === side) x.v -= here * 1.6 + 0.4;
    for (const x of options) x.v += rng.range(-1, 1) * whim;
    options.sort((x, y) => y.v - x.v);
    const pick = options[0]!;
    if (pick.o.type === 'move') sent.set(pick.o.to, (sent.get(pick.o.to) ?? 0) + 1);
    out.push(pick.o);
  }
  return out;
}

const away = new WeakMap<object, Record<string, number>>();
/** Steps from every region to the nearest goal. */
function distances(b: Board, goals: string[], keep: boolean): Record<string, number> {
  const known = keep ? away.get(b.def) : undefined;
  if (known) return known;
  const d: Record<string, number> = Object.fromEntries(goals.map((g) => [g, 0]));
  const open = [...goals];
  while (open.length > 0) {
    const here = open.shift()!;
    for (const n of neighbours(b.def, here)) {
      if (d[n.id] !== undefined || baseOf(b.def, n.id) === 'axis') continue;
      d[n.id] = d[here]! + 1;
      open.push(n.id);
    }
  }
  if (keep) away.set(b.def, d);
  return d;
}
function value(b: Board, region: string, _side: Side, goals: string[], dist: Record<string, number>): number {
  const r = b.def.regions.find((x) => x.id === region)!;
  if (r.base) return 0.15;
  return 0.35 * r.value + (goals.includes(region) ? 1.6 : 0) + 0.9 / (1 + (dist[region] ?? 6));
}

/** Plays one imagined future and says how good it looks for this side. */
function future(start: Board, side: Side, first: CampaignOrder[], aim: CampaignPlan, rng: Rng): number {
  const { goals, corridor, conditions } = aim;
  const b: Board = { ...start, holders: { ...start.holders }, pieces: start.pieces.map((p) => ({ ...p })), guns: [] };
  const foe = other(side);
  let gain = 0;
  for (let k = 0; k < AHEAD && b.day <= aim.def.days; k++) {
    const orders = { allied: [] as CampaignOrder[], axis: [] as CampaignOrder[] };
    orders[side] = k === 0 ? first : habit(b, side, aim, rng, 0.25);
    orders[foe] = habit(b, foe, aim, rng, 0.25);
    for (const f of move(b, orders)) {
      const won = rng.chance(chance(odds(b, f)));
      const winner = won ? f.attacker : other(f.attacker);
      for (const s of [f.attacker, other(f.attacker)]) {
        for (const id of f.groups[s]) {
          const p = b.pieces.find((x) => x.id === id)!;
          const loss = s === winner ? 0.22 : 0.35;
          p.power *= 1 - loss;
          p.tired = Math.min(1, p.tired * 0.6 + 0.42);
          p.supply = Math.max(0, p.supply - (s === f.attacker ? 0.45 : 0.25));
          gain += (s === side ? -1 : 1) * loss * 1.2;
        }
      }
      conclude(b, f, winner);
    }
    if (b.phase === 'night') for (const p of b.pieces) if (p.supply > 0.4) p.power = Math.min(conditions.strength[p.side] * 1.05, p.power + conditions.men[p.side][0] * 0.006);
    endPhase(b);
    if (corridor && chain(b, corridor.from, corridor.to).gap === 0) gain += side === 'axis' ? 3 : -3;
  }
  let v = 0;
  if (corridor) {
    const { gap } = chain(b, corridor.from, corridor.to);
    v += (side === 'axis' ? 1 : -1) * (gap === 0 ? 8 : gap === 1 ? 3 : gap === 2 ? 1.2 : 0);
  }
  for (const r of b.def.regions) {
    if (r.base) continue;
    const w = 0.5 * r.value + (!corridor && goals.includes(r.id) ? 4 : 0);
    v += b.holders[r.id] === side ? w : -w;
  }
  for (const p of b.pieces) {
    if (p.power <= 0) continue;
    const cut = supplyLine(b, p) === null ? 0.7 : 0;
    v += (p.side === side ? 1 : -1) * (worth(p) * 1.4 - cut);
  }
  return v + gain;
}

/** Batteries go where a fight is certain: to the own attacks first, then to the place that is most likely attacked. */
function shells(s: CampaignState, b: Board, side: Side, orders: CampaignOrder[]): CampaignOrder[] {
  const targets = orders.flatMap((o) => (o.type === 'move' && at(b, o.to, other(side)).length > 0 ? [o.to] : []));
  const seen = new Set(s.intel[side].map((i) => i.region));
  const guard = b.def.regions.filter((r) => !r.base && b.holders[r.id] === side && at(b, r.id, side).length > 0 && neighbours(b.def, r.id).some((n) => seen.has(n.id))).sort((x, y) => y.value - x.value || x.id.localeCompare(y.id)).map((r) => r.id);
  const list = [...new Set([...targets, ...guard])];
  if (list.length === 0) return [];
  return s.support[side].filter((a) => a.missions > 0).map((a, i) => ({ type: 'assignSupport' as const, asset: a.id, region: list[i % Math.min(list.length, Math.max(1, targets.length || 2))]! }));
}
