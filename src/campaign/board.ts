import type { Battlegroup, CampaignDef, CampaignOrder, Phase, Side } from '../shared/index.ts';

/**
 * The rules of the area map on light pieces, without a single soldier. The real campaign and the opponent, who tries out
 * hundreds of futures, both use exactly these.
 */
export interface Piece {
  id: string;
  side: Side;
  region: string;
  /** 1 = a full, fresh company. */
  power: number;
  /** 0 = rested, 1 = worn out. */
  tired: number;
  supply: number;
  digIn: number;
  stance: Battlegroup['stance'];
  target?: string | undefined;
  /** Marched or fought in this phase. */
  busy?: boolean;
  /** Took new ground on this day, or 0. */
  tookDay?: number;
}
export interface Board {
  def: CampaignDef;
  day: number;
  phase: Phase;
  holders: Record<string, Side | 'none'>;
  pieces: Piece[];
  /** Asset id to region, for this phase. */
  guns: { side: Side; region: string; weight: number }[];
  /** Share of the supply that a base can give, where it is not all of it. */
  lean?: Record<string, number>;
}
export interface Fight {
  region: string;
  attacker: Side;
  /** First in each list fights from the start, the second comes later. */
  groups: Record<Side, string[]>;
  /** Neighbours that lend teams. */
  helpers: Record<Side, string[]>;
}

export const STACK = 2;
export const PHASES: Phase[] = ['morning', 'afternoon', 'night'];
export const other = (s: Side): Side => (s === 'allied' ? 'axis' : 'allied');

const near = new WeakMap<CampaignDef, Map<string, { id: string; kind: 'main' | 'minor' | 'bridge' }[]>>();
export function neighbours(def: CampaignDef, region: string): { id: string; kind: 'main' | 'minor' | 'bridge' }[] {
  let all = near.get(def);
  if (!all) {
    all = new Map(def.regions.map((r) => [r.id, []]));
    for (const r of def.roads) {
      all.get(r.a)!.push({ id: r.b, kind: r.kind });
      all.get(r.b)!.push({ id: r.a, kind: r.kind });
    }
    near.set(def, all);
  }
  return all.get(region) ?? [];
}
export const baseOf = (def: CampaignDef, region: string): Side | undefined => def.regions.find((r) => r.id === region)?.base;
export const at = (b: Board, region: string, side?: Side): Piece[] => b.pieces.filter((p) => p.region === region && p.power > 0 && (!side || p.side === side));

/** Why an order cannot be given, or null. `known` hides what the side should not know. */
export function refuse(b: Board, side: Side, o: CampaignOrder, assets?: string[]): string | null {
  if (o.type === 'assignSupport') {
    if (assets && !assets.includes(o.asset)) return 'That battery has nothing left today.';
    return b.def.regions.some((r) => r.id === o.region && !r.base) ? null : 'There is nothing to shoot at.';
  }
  const p = b.pieces.find((x) => x.id === o.group && x.power > 0);
  if (!p) return 'That group is not there any more.';
  if (p.side !== side) return 'They do not take orders from us.';
  if (o.type === 'move') {
    const road = neighbours(b.def, p.region).find((n) => n.id === o.to);
    if (!road) return 'No road leads there from here.';
    if (baseOf(b.def, o.to) === other(side)) return 'That is far behind their front.';
    if (b.holders[o.to] === side && at(b, o.to, side).filter((x) => x.id !== p.id).length >= STACK) return 'Two groups are there already. There is no room for a third.';
    if (b.holders[o.to] !== side && p.tookDay === b.day) return 'They have attacked once today. Guns and ammunition must come up first. Tomorrow they can go on.';
    // Says nothing about who is there: the refusal must not give away what no patrol has seen.
    if (b.holders[o.to] !== side) {
      if (p.tired > (b.phase === 'night' ? 0.4 : 0.55)) return b.phase === 'night' ? 'Too tired for a night attack. Let them rest.' : 'They are worn out and cannot go forward. Let them rest.';
      if (p.supply < 0.5) return 'They have too little ammunition for an attack. Wait for the trucks tonight.';
    }
    return null;
  }
  if (o.type === 'relieve') {
    const q = b.pieces.find((x) => x.id === o.other && x.power > 0);
    if (!q || q.side !== side) return 'Only an own group can be relieved.';
    if (q.region === p.region) return 'They are in the same place already.';
    if (!neighbours(b.def, p.region).some((n) => n.id === q.region)) return 'They are too far apart. A relief works between neighbours.';
    return null;
  }
  if (o.stance === 'support' || o.stance === 'scout') {
    if (!o.target) return 'Say where.';
    if (o.target !== p.region && !neighbours(b.def, p.region).some((n) => n.id === o.target)) return 'Too far away. Only neighbours can be reached.';
    if (baseOf(b.def, o.target)) return 'Nothing happens there.';
    if (o.stance === 'scout' && b.holders[o.target] === side) return 'That is our own ground.';
  }
  if (o.stance === 'rest' && neighbours(b.def, p.region).length === 0) return 'No rest here.';
  if (o.stance === 'attack') return 'Give the direction: move them into the enemy.';
  return null;
}

export function legal(b: Board, side: Side): CampaignOrder[] {
  const out: CampaignOrder[] = [];
  const put = (o: CampaignOrder) => {
    if (refuse(b, side, o) === null) out.push(o);
  };
  for (const p of b.pieces) {
    if (p.side !== side || p.power <= 0) continue;
    for (const n of neighbours(b.def, p.region)) {
      put({ type: 'move', group: p.id, to: n.id });
      put({ type: 'stance', group: p.id, stance: 'support', target: n.id });
      put({ type: 'stance', group: p.id, stance: 'scout', target: n.id });
      for (const q of at(b, n.id, side)) if (p.id < q.id) put({ type: 'relieve', group: p.id, other: q.id });
    }
    put({ type: 'stance', group: p.id, stance: 'hold' });
    put({ type: 'stance', group: p.id, stance: 'rest' });
  }
  return out;
}

/**
 * Both sides move at the same time. Marches into free ground are carried out here. Everything else becomes a fight, and the
 * attackers stay where they were until it is decided.
 */
export function move(b: Board, orders: Record<Side, CampaignOrder[]>): Fight[] {
  const goal = new Map<string, string>();
  const done = new Set<string>();
  for (const p of b.pieces) p.busy = false;
  for (const side of ['allied', 'axis'] as Side[]) {
    for (const o of orders[side]) {
      if (o.type === 'assignSupport' || done.has(o.group) || refuse(b, side, o) !== null) continue;
      const p = b.pieces.find((x) => x.id === o.group)!;
      if (o.type === 'relieve') {
        const q = b.pieces.find((x) => x.id === o.other)!;
        if (done.has(q.id)) continue;
        [p.region, q.region] = [q.region, p.region];
        // The ones who leave show the others the holes and the wires.
        [p.digIn, q.digIn] = [q.digIn * 0.75, 0];
        p.stance = 'hold';
        q.stance = 'rest';
        p.busy = q.busy = true;
        done.add(p.id).add(q.id);
      } else if (o.type === 'move') {
        goal.set(p.id, o.to);
        done.add(p.id);
      } else {
        p.stance = o.stance;
        p.target = o.target;
        done.add(p.id);
      }
    }
  }
  const go = (p: Piece, to: string): void => {
    p.region = to;
    p.digIn = 0;
    p.stance = 'hold';
    p.target = undefined;
    p.busy = true;
    if (baseOf(b.def, to)) return;
    if (b.holders[to] !== p.side) p.tookDay = b.day;
    b.holders[to] = p.side;
  };
  const fights = new Map<string, Fight>();
  const fight = (region: string, attacker: Side): Fight => {
    let f = fights.get(region);
    if (!f) fights.set(region, (f = { region, attacker, groups: { allied: [], axis: [] }, helpers: { allied: [], axis: [] } }));
    return f;
  };
  // Two groups that march towards each other meet on the road: the stronger one is the attacker, the fight is where the other started.
  for (const [id, to] of [...goal]) {
    const p = b.pieces.find((x) => x.id === id)!;
    const q = at(b, to, other(p.side)).find((x) => goal.get(x.id) === p.region);
    if (q && goal.has(id) && (p.power > q.power || (p.power === q.power && p.id < q.id))) goal.delete(q.id);
  }
  // Marches within own ground first, so that somebody who steps back makes room.
  const waiting = [...goal].sort((x, y) => (b.holders[x[1]] === b.pieces.find((p) => p.id === x[0])!.side ? 0 : 1) - (b.holders[y[1]] === b.pieces.find((p) => p.id === y[0])!.side ? 0 : 1) || x[0].localeCompare(y[0]));
  let entering: { p: Piece; to: string }[] = [];
  for (const [id, to] of waiting) {
    const p = b.pieces.find((x) => x.id === id)!;
    if (b.holders[to] === p.side || baseOf(b.def, to) === p.side) {
      if (at(b, to, p.side).length < STACK) go(p, to);
    } else entering.push({ p, to });
  }
  // Whoever is attacked while he forms up for his own attack must stay and defend. The stronger blow falls first.
  const sure = new Set<Piece>();
  for (const e of [...entering].sort((x, y) => y.p.power - x.p.power || x.p.id.localeCompare(y.p.id))) {
    if (!entering.includes(e)) continue;
    const there = at(b, e.to, other(e.p.side));
    if (there.some((q) => sure.has(q))) entering = entering.filter((x) => x !== e);
    else {
      sure.add(e.p);
      entering = entering.filter((x) => !there.includes(x.p));
    }
  }
  for (const { p, to } of entering) {
    const foes = at(b, to, other(p.side));
    const rivals = entering.filter((e) => e.to === to && e.p.side !== p.side);
    if (foes.length > 0 || rivals.length > 0) {
      const strongest = Math.max(0, ...rivals.map((r) => r.p.power));
      const f = fight(to, foes.length > 0 ? p.side : p.power >= strongest ? p.side : other(p.side));
      if (f.groups[p.side].length < STACK) f.groups[p.side].push(p.id);
      for (const q of foes) if (!f.groups[q.side].includes(q.id) && f.groups[q.side].length < STACK) f.groups[q.side].push(q.id);
      p.busy = true;
      p.stance = 'attack';
      p.target = to;
    }
  }
  for (const { p, to } of entering) if (!fights.has(to) && p.region !== to && at(b, to, p.side).length < STACK) go(p, to);
  for (const f of fights.values()) {
    for (const s of ['allied', 'axis'] as Side[]) {
      f.groups[s].sort((x, y) => power(b, y) - power(b, x) || x.localeCompare(y));
      f.helpers[s] = b.pieces.filter((p) => p.side === s && p.stance === 'support' && p.target === f.region && !f.groups[s].includes(p.id) && p.power > 0.2).map((p) => p.id);
    }
  }
  return [...fights.values()];
}
const power = (b: Board, id: string): number => b.pieces.find((p) => p.id === id)?.power ?? 0;

/** Where a beaten group can go: own ground next to it, best on the way to supply. */
export function retreat(b: Board, p: Piece): string | null {
  const line = supplyLine(b, p);
  const ways = neighbours(b.def, p.region).filter((n) => (b.holders[n.id] === p.side || baseOf(b.def, n.id) === p.side) && at(b, n.id, p.side).length < STACK && at(b, n.id, other(p.side)).length === 0);
  if (ways.length === 0) return null;
  return (ways.find((w) => line?.includes(w.id)) ?? ways.sort((x, y) => (x.kind === 'main' ? 0 : 1) - (y.kind === 'main' ? 0 : 1) || x.id.localeCompare(y.id))[0]!).id;
}

/** After a fight. Returns the groups that had nowhere to go. */
export function conclude(b: Board, f: Fight, winner: Side | 'none'): string[] {
  const caught: string[] = [];
  for (const id of [...f.groups.allied, ...f.groups.axis, ...f.helpers.allied, ...f.helpers.axis]) {
    const p = b.pieces.find((x) => x.id === id);
    if (p) p.busy = true;
  }
  if (winner !== f.attacker) {
    for (const id of f.groups[f.attacker]) {
      const p = b.pieces.find((x) => x.id === id);
      if (!p) continue;
      [p.stance, p.target] = ['hold', undefined];
      p.tookDay = b.day;
    }
    return caught;
  }
  for (const p of at(b, f.region, other(f.attacker))) {
    const to = retreat(b, p);
    p.digIn = 0;
    p.stance = 'hold';
    p.target = undefined;
    if (to) p.region = to;
    else {
      p.power = 0;
      caught.push(p.id);
    }
  }
  b.holders[f.region] = f.attacker;
  for (const id of f.groups[f.attacker]) {
    const p = b.pieces.find((x) => x.id === id);
    if (!p || p.power <= 0) continue;
    if (at(b, f.region, p.side).length < STACK) p.region = f.region;
    p.tookDay = b.day;
    p.digIn = 0;
    p.stance = 'hold';
    p.target = undefined;
  }
  return caught;
}

/** Regions from the group back to a base, over roads that the side holds. The best road, not the shortest. */
export function supplyLine(b: Board, p: Pick<Piece, 'region' | 'side'>): string[] | null {
  return supplyWay(b, p)?.way ?? null;
}
function supplyWay(b: Board, p: Pick<Piece, 'region' | 'side'>): { way: string[]; flow: number } | null {
  const best = new Map<string, { flow: number; from: string | null }>([[p.region, { flow: 1, from: null }]]);
  const open = [p.region];
  while (open.length > 0) {
    open.sort((x, y) => best.get(y)!.flow - best.get(x)!.flow || x.localeCompare(y));
    const here = open.shift()!;
    if (b.def.supply[p.side].includes(here)) {
      const way: string[] = [];
      for (let r: string | null = here; r; r = best.get(r)!.from) way.push(r);
      return { way: way.reverse(), flow: best.get(here)!.flow * (b.lean?.[here] ?? 1) };
    }
    for (const n of neighbours(b.def, here)) {
      if (b.holders[n.id] !== p.side && baseOf(b.def, n.id) !== p.side) continue;
      const flow = best.get(here)!.flow * (n.kind === 'main' ? 0.94 : n.kind === 'bridge' ? 0.85 : 0.72);
      if (flow <= (best.get(n.id)?.flow ?? 0)) continue;
      best.set(n.id, { flow, from: here });
      if (!open.includes(n.id)) open.push(n.id);
    }
  }
  return null;
}

/** The best way from one base to another for the axis side: how many places are still missing, and which ones it goes through. */
export function chain(b: Board, from: string, to: string): { gap: number; way: string[] } {
  // Asked a few thousand times for every move of the computer.
  const guard = new Map<string, number>();
  for (const p of b.pieces) if (p.side === 'allied' && p.power > 0) guard.set(p.region, (guard.get(p.region) ?? 0) + p.power);
  const cost = new Map<string, { c: number; gap: number; from: string | null; done: boolean }>([[from, { c: 0, gap: 0, from: null, done: false }]]);
  for (;;) {
    let here = '';
    let least = Infinity;
    for (const [id, x] of cost) if (!x.done && x.c < least) [here, least] = [id, x.c];
    if (!here || here === to) break;
    const mine = cost.get(here)!;
    mine.done = true;
    for (const n of neighbours(b.def, here)) {
      const base = baseOf(b.def, n.id);
      if (base === 'allied' || (base && n.id !== to)) continue;
      const missing = !base && b.holders[n.id] !== 'axis' ? 1 : 0;
      // A place with somebody in it is further away than an empty one.
      const c = mine.c + 0.01 + missing * (1 + 0.35 * (guard.get(n.id) ?? 0));
      if (c < (cost.get(n.id)?.c ?? Infinity)) cost.set(n.id, { c, gap: mine.gap + missing, from: here, done: false });
    }
  }
  const end = cost.get(to);
  if (!end) return { gap: 99, way: [] };
  const way: string[] = [];
  for (let r = end.from; r && r !== from; r = cost.get(r)!.from) way.push(r);
  return { gap: end.gap, way: way.reverse() };
}

/** What a phase does to everyone: marching tires, digging protects, rest restores, and at night the trucks come. */
export function endPhase(b: Board): void {
  const night = b.phase === 'night';
  for (const p of b.pieces) {
    if (p.power <= 0) continue;
    const calm = !p.busy;
    if (p.stance === 'rest' && calm) p.tired = Math.max(0, p.tired - (night ? 0.4 : 0.3));
    else if (calm && night) p.tired = Math.max(0, p.tired - 0.18);
    else p.tired = Math.min(1, p.tired + (p.busy ? 0.1 : 0.02) + (p.stance === 'scout' ? 0.05 : 0) + (night && p.busy ? 0.08 : 0));
    if (calm && !baseOf(b.def, p.region)) p.digIn = Math.min(1, p.digIn + (p.stance === 'hold' ? 0.22 : p.stance === 'rest' ? 0.08 : 0.05));
    p.supply = Math.max(0, p.supply - 0.05);
    const way = supplyWay(b, p);
    if (night) p.supply = way ? Math.min(1, p.supply + 0.55 * way.flow) : Math.max(0, p.supply - 0.15);
  }
  const k = PHASES.indexOf(b.phase);
  if (k === 2) b.day++;
  b.phase = PHASES[(k + 1) % 3]!;
  b.guns = [];
}

/** How much a group is worth in a fight, before the ground is counted. */
export const worth = (p: Piece): number => p.power * (1 - 0.45 * p.tired) * (0.55 + 0.45 * p.supply);
const GROUND: Record<string, number> = { bocage: 1.45, village: 1.4, town: 1.55, ridge: 1.5, river: 1.5, open: 1, valley: 1.05 };

/** Attack strength divided by defence strength. 1 = an even fight. */
export function odds(b: Board, f: Fight): number {
  const sum = (s: Side): number => {
    let v = 0;
    f.groups[s].forEach((id, k) => {
      const p = b.pieces.find((x) => x.id === id)!;
      // What the second company is worth in the battle itself: a few teams, some minutes late. Compared with 80 battles of three campaigns.
      v += worth(p) * (k === 0 ? 1 : s === f.attacker ? 0.35 : 0.25) * (s === f.attacker ? 1 : 1 + 0.45 * p.digIn);
    });
    for (const id of f.helpers[s]) v += 0.25 * worth(b.pieces.find((x) => x.id === id)!);
    for (const g of b.guns) if (g.side === s && g.region === f.region) v += g.weight;
    return v;
  };
  const r = b.def.regions.find((x) => x.id === f.region)!;
  const night = b.phase === 'night' ? 1.1 : 1;
  return sum(f.attacker) / Math.max(0.05, sum(other(f.attacker)) * (GROUND[r.terrain] ?? 1.3) * night * 0.85);
}
/**
 * Measured with real battles between two officers, 27 December, 24 battles each: 16 teams with guns against 10 dug in win four times
 * out of ten, 12 teams three times, 9 teams hardly ever. An attack at even strength is a waste of men.
 */
export const chance = (ratio: number): number => 1 / (1 + Math.exp(-4 * (Math.log(Math.max(0.05, ratio)) - 0.25)));
export const place = (def: CampaignDef, id: string): string => def.regions.find((r) => r.id === id)?.name ?? id;
