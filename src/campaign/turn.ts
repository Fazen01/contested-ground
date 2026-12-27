import type {
  Battlegroup, BattleResult, BattleSetup, CampaignOrder, CampaignState, MapScars, PendingBattle, Phase, Rng, Side, SupportAsset, TeamRecord, Weather,
} from '../shared/index.ts';
import { clamp, createRng, startZones } from '../shared/index.ts';
import { mapgen } from '../mapgen/index.ts';
import type { BattleMap } from '../shared/index.ts';
import type { Board, Fight, Piece } from './board.ts';
import { PHASES, at, baseOf, conclude, endPhase, move, neighbours, other, place } from './board.ts';
import { choose, fitMen, force, isVehicle, leaderFirst, learn, led, pointsOf, powerOf, raiseGroup, replace, resupply, tiredOf } from './muster.ts';
import { fieldFor, minutesFor } from './field.ts';
import type { CampaignPlan } from './saintlo.ts';
import { PLANS } from './saintlo.ts';

export const SIDES: Side[] = ['allied', 'axis'];
export const planOf = (id: string): CampaignPlan => {
  const p = PLANS[id];
  if (!p) throw new Error(`Unknown campaign: ${id}`);
  return p;
};
export const EMPTY: MapScars = { craters: [], buildings: [], gaps: [], wrecks: [], trenches: [], tracks: [] };
/** A stream of chance that depends only on the campaign, the moment and the question. */
export const dice = (s: CampaignState, what: string): Rng => createRng(s.seed).fork(`${s.day}/${s.phase}/${what}`);

// ---------------------------------------------------------------- start

export function start(def: string, player: Side, seed: number): CampaignState {
  const plan = planOf(def);
  const rng = createRng(seed);
  const holders: CampaignState['holders'] = {};
  for (const r of plan.def.regions) holders[r.id] = r.base ?? plan.start[r.id] ?? 'axis';
  const raise = (p: (typeof plan.groups)[number]): Battlegroup => ({
    id: p.id, name: p.name, side: p.side, region: p.region, teams: raiseGroup(p.company, p.id, rng.fork(p.id)), supply: p.supply ?? 1,
    cohesion: 0.75, digIn: p.digIn ?? 0, stance: 'hold', story: p.story,
  });
  const s: CampaignState = {
    def, seed, day: 1, phase: 'morning', weather: 'overcast', player, holders,
    groups: plan.groups.filter((g) => !g.day || g.day <= 1).map(raise),
    coming: plan.groups.filter((g) => g.day && g.day > 1).map((g) => ({ group: raise(g), day: g.day! })),
    scars: {}, support: { allied: batteries('allied'), axis: batteries('axis') }, intel: { allied: [], axis: [] }, battles: [], diary: [], pending: [], assigned: {}, hospital: [], fallen: [],
  };
  s.weather = weather(s);
  look(s);
  say(s, plan.goalText[player]);
  return s;
}

function batteries(side: Side): SupportAsset[] {
  return side === 'allied'
    ? [{ id: 'guns1', kind: 'howitzerBattery', missions: 2, delaySeconds: 90 }, { id: 'guns2', kind: 'howitzerBattery', missions: 2, delaySeconds: 90 },
      { id: 'smoke1', kind: 'smokeBarrage', missions: 2, delaySeconds: 70 }, { id: 'air1', kind: 'airStrike', missions: 1, delaySeconds: 150 }]
    : [{ id: 'mortars1', kind: 'mortarBattery', missions: 1, delaySeconds: 80 }, { id: 'guns1de', kind: 'howitzerBattery', missions: 1, delaySeconds: 110 }];
}
const WEIGHT: Record<SupportAsset['kind'], number> = { howitzerBattery: 0.14, smokeBarrage: 0.08, airStrike: 0.1, mortarBattery: 0.1, flares: 0.03 };

function weather(s: CampaignState): Weather {
  // July 1944 was unusually wet: low clouds on most days, rain on many.
  const roll = dice(s, 'weather').next();
  if (s.phase === 'morning' && roll < 0.14) return 'fog';
  return roll < 0.45 ? 'overcast' : roll < 0.68 ? 'rain' : 'clear';
}
export function say(s: CampaignState, text: string): void {
  s.diary.push({ day: s.day, phase: s.phase, text });
}

// ---------------------------------------------------------------- between the full state and the light board

export function board(s: CampaignState): Board {
  const def = planOf(s.def).def;
  const pieces: Piece[] = s.groups.map((g) => ({
    id: g.id, side: g.side, region: g.region, power: powerOf(g), tired: tiredOf(g), supply: g.supply, digIn: g.digIn, stance: g.stance, target: g.target, tookDay: g.tookDay ?? 0,
  }));
  const guns: Board['guns'] = [];
  for (const [id, region] of Object.entries(s.assigned ?? {})) {
    for (const side of SIDES) {
      const a = s.support[side].find((x) => x.id === id);
      if (a && a.missions > 0) guns.push({ side, region, weight: WEIGHT[a.kind] });
    }
  }
  return { def, day: s.day, phase: s.phase, holders: { ...s.holders }, pieces, guns };
}
function store(s: CampaignState, b: Board): void {
  s.holders = b.holders;
  for (const p of b.pieces) {
    const g = s.groups.find((x) => x.id === p.id);
    if (!g) continue;
    g.region = p.region;
    g.stance = p.stance;
    g.digIn = p.digIn;
    g.supply = p.supply;
    if (p.target) g.target = p.target;
    else delete g.target;
    if (p.tookDay) g.tookDay = p.tookDay;
  }
}

// ---------------------------------------------------------------- one phase

const HOUR: Record<Phase, number> = { morning: 6, afternoon: 14.5, night: 23 };
const maps = new Map<string, BattleMap>();
/** Battle maps must be loaded before battles can be built. Regions whose map is not finished yet borrow one of the same kind. */
export async function loadMaps(def: string): Promise<void> {
  for (const r of planOf(def).def.regions) if (r.battleMap) await fetchMap(standIn(r.battleMap, r.terrain));
}
async function fetchMap(id: string): Promise<void> {
  if (!maps.has(id)) maps.set(id, await mapgen.loadMap(id));
}
const LIKE: Record<string, string[]> = {
  river: ['fromond', 'ponthebert'], town: ['ponthebert', 'georges'], village: ['georges', 'ponthebert'], ridge: ['hill192'], bocage: ['hill192', 'georges'], valley: ['fromond', 'hill192'], open: ['hill192'],
};
export function standIn(map: string, terrain: string): string {
  const all = mapgen.mapIds();
  if (all.includes(map)) return map;
  return LIKE[terrain]?.find((m) => all.includes(m)) ?? all.find((m) => m !== 'testfield') ?? all[0]!;
}

/** Marks who fought whom, so that `finish` can put the pieces back. */
const FIGHTS = new WeakMap<BattleSetup, Fight>();

export function advance(old: CampaignState, orders: Record<Side, CampaignOrder[]>): { state: CampaignState; battles: PendingBattle[] } {
  if (old.outcome) return { state: old, battles: [] };
  if ((old.pending ?? []).length > 0) throw new Error('There are battles left to fight');
  const s = structuredClone(old);
  s.assigned = {};
  for (const side of SIDES) {
    for (const o of orders[side]) if (o.type === 'assignSupport' && s.support[side].some((a) => a.id === o.asset && a.missions > 0)) s.assigned[o.asset] = o.region;
  }
  const b = board(s);
  const before = new Map(b.pieces.map((p) => [p.id, p.region]));
  const fights = move(b, orders);
  store(s, b);
  for (const p of b.pieces) {
    const from = before.get(p.id)!;
    if (p.region === from || p.side !== s.player) continue;
    const taken = old.holders[p.region] !== p.side;
    say(s, `${s.groups.find((g) => g.id === p.id)!.name} ${taken ? 'takes' : 'moves to'} ${place(b.def, p.region)}${taken ? ' without a fight' : ''}.`);
  }
  const battles = fights.map((f) => prepare(s, b, f));
  s.pending = battles.map((x) => x.region);
  s.busy = [...new Set([...b.pieces.filter((p) => p.busy).map((p) => p.id), ...fights.flatMap((f) => [...f.groups.allied, ...f.groups.axis, ...f.helpers.allied, ...f.helpers.axis])])];
  if (battles.length === 0) return { state: close(s), battles };
  return { state: s, battles };
}

/** Everything the battle needs: who, with what, on which ground, in what light. */
function prepare(s: CampaignState, b: Board, f: Fight): PendingBattle {
  const region = b.def.regions.find((r) => r.id === f.region)!;
  const plain = maps.get(standIn(region.battleMap, region.terrain));
  const map = plain && fieldFor(plain, f.attacker);
  if (!map) throw new Error(`Battle map ${region.battleMap} is not loaded. Call loadMaps first`);
  const pool = { allied: [] as TeamRecord[], axis: [] as TeamRecord[] };
  const points = { allied: 0, axis: 0 };
  const sides = SIDES.map((side) => {
    const [first, second] = f.groups[side].map((id) => s.groups.find((g) => g.id === id)!);
    if (!first) throw new Error(`Nobody to fight for ${side} in ${f.region}`);
    const attacks = side === f.attacker;
    const teams = choose(first.teams, pointsOf(first), attacks ? 16 : 14);
    pool[side].push(...first.teams.filter((t) => fitMen(t).length > 0));
    points[side] = pointsOf(first);
    const role = attacks ? 'attacker' : 'defender';
    const open = startZones(map, role);
    const zone = (map.zones.find((z) => z.role === role && !open.includes(z)) ?? open[0]!).name;
    const late: { teams: TeamRecord[]; afterMinutes: number; zone: string }[] = [];
    // The second group and the neighbours do not all fit on one field. A few teams come up later.
    if (second) late.push({ teams: choose(second.teams, 60, 5), afterMinutes: attacks ? 12 : 9, zone });
    for (const id of f.helpers[side].slice(0, 2)) {
      const g = s.groups.find((x) => x.id === id)!;
      late.push({ teams: choose(g.teams, 40, 3), afterMinutes: 8, zone });
      say(s, `${g.name} sends help to ${region.name}.`);
    }
    const support = s.support[side].filter((a) => a.missions > 0 && s.assigned?.[a.id] === f.region && !(a.kind === 'airStrike' && (s.weather !== 'clear' || s.phase === 'night')));
    if (s.phase === 'night' && side === 'allied') support.push({ id: `flares-${f.region}`, kind: 'flares', missions: 2, delaySeconds: 40 });
    const known = Math.max(0, ...f.groups[other(side)].map((id) => s.intel[side].find((i) => i.group === id && i.region === f.region)?.confidence ?? 0));
    const morale = 0.45 + 0.25 * first.cohesion + 0.2 * first.supply - 0.25 * tiredOf(first);
    return [side, force(teams, late.filter((l) => l.teams.length > 0).map((l) => ({ ...l, teams: l.teams.map((t) => ({ ...structuredClone(t), soldiers: structuredClone(fitMen(t)) })) })),
      structuredClone(support), morale, attacks ? 0 : first.digIn, known > 0.5 ? known * 0.8 : 0)] as const;
  });
  const setup: BattleSetup = {
    seed: dice(s, f.region).int(1, 1e6), map, startHour: HOUR[s.phase], weather: s.weather, minutes: minutesFor(map), attacker: f.attacker,
    forces: Object.fromEntries(sides) as BattleSetup['forces'], ...(s.scars[f.region] ? { scars: structuredClone(s.scars[f.region]!) } : {}),
  };
  FIGHTS.set(setup, f);
  const own = f.groups[s.player].map((id) => s.groups.find((g) => g.id === id)!.name).join(' and ');
  const many = f.groups[s.player].length > 1;
  say(s, f.attacker === s.player ? `${own} ${many ? 'attack' : 'attacks'} ${region.name}.` : `The enemy attacks ${own} at ${region.name}.`);
  return { region: f.region, groups: structuredClone(f.groups), setup, pool, points };
}

/** The fight behind a battle. After loading a saved game it is worked out again from what the battle itself says. */
function fightOf(s: CampaignState, battle: PendingBattle): Fight {
  const helpers = { allied: [] as string[], axis: [] as string[] };
  for (const g of s.groups) if (g.stance === 'support' && g.target === battle.region && !battle.groups[g.side].includes(g.id)) helpers[g.side].push(g.id);
  return FIGHTS.get(battle.setup) ?? { region: battle.region, attacker: battle.setup.attacker, groups: battle.groups, helpers };
}

export function finish(old: CampaignState, battle: PendingBattle, result: BattleResult): CampaignState {
  const s = structuredClone(old);
  const f = fightOf(s, battle);
  const def = planOf(s.def).def;
  const where = place(def, battle.region);
  for (const side of SIDES) {
    // Which crews walked home? The rules say so, or the hardest hit are taken.
    const crews = result.teams[side].filter(isVehicle);
    if (!crews.some((t) => t.vehicleLost)) for (const t of crews.sort((x, y) => fitMen(x).length - fitMen(y).length).slice(0, result.losses[side].vehicles)) t.vehicleLost = true;
    for (const t of result.teams[side]) bringBack(s, side, t, where);
    for (const a of battle.setup.forces[side].support) {
      const own = s.support[side].find((x) => x.id === a.id);
      if (own) own.missions = 0;
    }
  }
  s.scars[battle.region] = trim(result.scars);
  s.battles.push({ day: s.day, phase: s.phase, region: battle.region, result: { ...result, teams: { allied: [], axis: [] }, scars: EMPTY, highlights: result.highlights.slice(0, 6) } });
  const b = board(s);
  for (const id of [...f.groups.allied, ...f.groups.axis]) {
    const p = b.pieces.find((x) => x.id === id);
    if (p) p.supply = Math.max(0, p.supply - (f.groups[f.attacker].includes(id) ? 0.45 : 0.25));
  }
  // Those who were not in the front line had no quiet day either.
  for (const id of [...f.groups.allied, ...f.groups.axis]) {
    for (const t of s.groups.find((g) => g.id === id)?.teams ?? []) if (!SIDES.some((x) => result.teams[x].some((q) => q.id === t.id))) t.fatigue = clamp(t.fatigue + 0.22, 0, 1);
  }
  const caught = conclude(b, f, result.winner);
  store(s, b);
  for (const id of caught) {
    const g = s.groups.find((x) => x.id === id)!;
    say(s, `${g.name} was surrounded at ${where} and laid down its arms.`);
    for (const t of g.teams) for (const m of fitMen(t)) s.fallen!.push({ name: m.name, rank: m.rank, group: g.name, side: g.side, day: s.day, place: where, how: 'captured' });
  }
  s.groups = s.groups.filter((g) => !caught.includes(g.id) && g.teams.some((t) => fitMen(t).length > 0));
  const loss = (x: Side) => result.losses[x].dead + result.losses[x].wounded + result.losses[x].captured;
  say(s, `${where}: ${result.summary} We lost ${loss(s.player)} men, they lost about ${Math.round(loss(other(s.player)) / 5) * 5}.`);
  s.pending = (s.pending ?? []).filter((r) => r !== battle.region);
  if (s.pending.length > 0) return s;
  return close(s);
}

/** Damage stays, but a saved game must stay small as well. */
function trim(x: MapScars): MapScars {
  const last = <T>(l: T[], n: number): T[] => (l.length > n ? l.slice(l.length - n) : l);
  const round = (n: number): number => Math.round(n * 10) / 10;
  return { craters: last(x.craters, 700).map((c) => ({ at: { x: round(c.at.x), y: round(c.at.y) }, radius: round(c.radius) })), buildings: x.buildings, gaps: last(x.gaps, 200), wrecks: last(x.wrecks, 40), trenches: last(x.trenches, 80), tracks: last(x.tracks, 60) };
}

function bringBack(s: CampaignState, side: Side, t: TeamRecord, where: string): void {
  const g = s.groups.find((x) => x.side === side && x.teams.some((q) => q.id === t.id));
  if (!g) return;
  const old = g.teams.find((q) => q.id === t.id)!;
  const day = `${s.day}`;
  const stay = old.soldiers.filter((m) => !t.soldiers.some((n) => n.id === m.id));
  const kept = [...stay];
  for (const m of t.soldiers) {
    if (m.health === 'dead' || m.health === 'captured' || m.health === 'missing' || m.health === 'evacuated') {
      s.fallen!.push({ name: m.name, rank: m.rank, group: g.name, side, day: s.day, place: where, how: m.health === 'evacuated' ? 'evacuated' : m.health === 'dead' ? 'dead' : 'captured' });
      if (m.health === 'evacuated') {
        m.history.push({ day, place: where, text: 'Wounded and carried back' });
        s.hospital!.push({ soldier: m, team: t.id, group: g.id, day: s.day });
      }
      continue;
    }
    if (m.health === 'lightWound') m.history.push({ day, place: where, text: 'Hit, but stayed with the company' });
    learn(m);
    kept.push(m);
  }
  Object.assign(old, { ...t, soldiers: kept });
  if (kept.length > 0 && led(t) && !kept.some((m) => m.role === 'leader')) {
    // The best of those who are left takes over.
    const next = [...kept].sort((a, b) => b.traits.leadership + b.battles * 0.05 - (a.traits.leadership + a.battles * 0.05))[0]!;
    next.role = 'leader';
    next.history.push({ day, place: where, text: 'Took over the team' });
  }
  leaderFirst(old);
}

/** The end of a phase: supply, rest, digging in, wounded, replacements, new units, weather, and what the patrols saw. */
function close(s: CampaignState): CampaignState {
  const plan = planOf(s.def);
  const night = s.phase === 'night';
  const b = board(s);
  for (const p of b.pieces) p.busy = (s.busy ?? []).includes(p.id);
  scout(s, b);
  const tired = new Map(b.pieces.map((p) => [p.id, p.tired]));
  endPhase(b);
  store(s, b);
  s.day = b.day;
  s.phase = b.phase;
  for (const p of b.pieces) {
    const g = s.groups.find((x) => x.id === p.id)!;
    const change = p.tired - tired.get(p.id)!;
    for (const t of g.teams) {
      t.fatigue = clamp(t.fatigue + change, 0, 1);
      if (change < 0) t.cohesion = clamp(t.cohesion + 0.02, 0, 1);
      if (night) resupply(t, 0.75 * p.supply);
    }
    g.teams = g.teams.filter((t) => t.soldiers.length > 0);
  }
  if (night) {
    dawn(s, b);
    for (const { group, day } of s.coming ?? []) {
      if (day > s.day) continue;
      const room = [group.region, ...(plan.def.supply[group.side])].find((r) => s.groups.filter((g) => g.region === r && g.side === group.side).length < 3) ?? group.region;
      s.groups.push({ ...group, region: room });
      if (group.side === s.player) say(s, `${group.name} has arrived. ${group.story ?? ''}`);
    }
    s.coming = (s.coming ?? []).filter((c) => c.day > s.day);
    for (const side of SIDES) s.support[side] = batteries(side);
  }
  s.weather = weather(s);
  for (const g of s.groups) if (g.stance === 'attack' || g.stance === 'scout') g.stance = 'hold';
  s.assigned = {};
  s.busy = [];
  look(s);
  judge(s, plan);
  return s;
}

/** Light wounds heal, some of the wounded come back, and a group that is supplied gets new men. */
function dawn(s: CampaignState, b: Board): void {
  const rng = dice(s, 'dawn');
  const back = new Map<string, string[]>();
  for (const h of [...s.hospital!]) {
    const away = s.day - h.day;
    if (away < 3 || !rng.chance(0.16)) continue;
    s.hospital!.splice(s.hospital!.indexOf(h), 1);
    const g = s.groups.find((x) => x.id === h.group);
    const t = g?.teams.find((x) => x.id === h.team);
    if (!g || !t) continue;
    h.soldier.health = 'lightWound';
    h.soldier.history.push({ day: `${s.day}`, place: '', text: 'Back from the hospital' });
    // Somebody else has led them since then.
    if (h.soldier.role === 'leader' && t.soldiers.some((m) => m.role === 'leader')) h.soldier.role = 'rifleman';
    t.soldiers.push(h.soldier);
    leaderFirst(t);
    back.set(g.id, [...(back.get(g.id) ?? []), `${h.soldier.rank} ${h.soldier.name}`]);
  }
  for (const g of s.groups) {
    const names = back.get(g.id);
    if (!names || g.side !== s.player) continue;
    say(s, names.length === 1 ? `${names[0]} is back with ${g.name}.` : `${names[0]} and ${names.length === 2 ? names[1] : `${names.length - 1} others`} are back with ${g.name}.`);
  }
  for (const g of s.groups) {
    for (const t of g.teams) for (const m of t.soldiers) if (m.health === 'lightWound' && rng.chance(0.4)) m.health = 'fit';
    const p = b.pieces.find((x) => x.id === g.id)!;
    for (const t of g.teams) {
      if (!t.vehicleLost || p.supply < 0.6 || !rng.chance(g.side === 'allied' ? 0.35 : 0.08)) continue;
      delete t.vehicleLost;
      if (g.side === s.player) say(s, `${g.name} gets a new ${isVehicle(t) ? 'tank' : 'gun'}.`);
    }
    const behind = !!baseOf(b.def, g.region) || neighbours(b.def, g.region).every((n) => s.holders[n.id] === g.side || baseOf(b.def, n.id) === g.side);
    // The American army sent new men every night. The German one had hardly any left.
    const most = p.supply < 0.35 ? 0 : g.side === 'allied' ? (behind ? 10 : 4) : behind ? 5 : 2;
    const n = replace(g, most, rng.fork(g.id), s.day);
    if (n > 0 && g.side === s.player) say(s, n === 1 ? `One new man joins ${g.name}.` : `${n} new men join ${g.name}.`);
    g.cohesion = clamp(g.teams.reduce((a, t) => a + t.cohesion, 0) / Math.max(1, g.teams.length), 0, 1);
  }
}

// ---------------------------------------------------------------- what each side knows

/** Neighbours notice each other, roughly. */
function look(s: CampaignState): void {
  const b = board(s);
  for (const side of SIDES) {
    const known = s.intel[side].map((i) => ({ ...i, confidence: i.confidence - 0.12 })).filter((i) => i.confidence > 0.08 && s.groups.some((g) => g.id === i.group));
    for (const g of s.groups) {
      if (g.side === side || baseOf(b.def, g.region)) continue;
      const touch = at(b, g.region, side).length > 0 || neighbours(b.def, g.region).some((n) => at(b, n.id, side).length > 0);
      if (touch) note(known, g.id, g.region, 0.35, s.day);
    }
    s.intel[side] = known;
  }
}
function note(list: CampaignState['intel'][Side], group: string, region: string, confidence: number, day: number): void {
  const old = list.find((i) => i.group === group);
  if (!old) list.push({ group, region, confidence, day });
  else if (old.region !== region || confidence > old.confidence) Object.assign(old, { region, confidence: Math.max(confidence, old.region === region ? old.confidence : 0), day });
}

/** Patrols: at night they see most, and sometimes somebody does not come back. */
function scout(s: CampaignState, b: Board): void {
  for (const g of s.groups) {
    if (g.stance !== 'scout' || !g.target) continue;
    const rng = dice(s, `scout ${g.id}`);
    const found = s.groups.filter((x) => x.side !== g.side && x.region === g.target);
    const good = s.phase === 'night' ? 0.92 : 0.7;
    const luck = rng.next();
    for (const e of found) if (luck < 0.85) note(s.intel[g.side], e.id, e.region, good, s.day);
    const where = place(b.def, g.target);
    if (g.side === s.player) {
      say(s, luck >= 0.85 ? `The patrol to ${where} was seen and had to turn back.` : found.length === 0 ? `The patrol found nobody at ${where}.`
        : `The patrol found ${found.map((e) => e.name).join(' and ')} at ${where}${found.some((e) => e.digIn > 0.6) ? ', well dug in' : ''}.`);
    }
    if (found.length === 0 || luck < 0.6) continue;
    const team = g.teams.find((t) => fitMen(t).length > 2);
    const man = team && fitMen(team)[rng.int(1, fitMen(team).length - 1)];
    if (!team || !man) continue;
    team.soldiers = team.soldiers.filter((m) => m !== man);
    s.fallen!.push({ name: man.name, rank: man.rank, group: g.name, side: g.side, day: s.day, place: where, how: 'captured' });
    if (g.side === s.player) say(s, `${man.rank} ${man.name} did not come back from the patrol.`);
  }
}

// ---------------------------------------------------------------- the end

function judge(s: CampaignState, plan: CampaignPlan): void {
  const def = plan.def;
  const over = s.day > def.days;
  const held = plan.goals.filter((g) => s.holders[g] === 'allied').length;
  const left = (side: Side) => s.groups.filter((g) => g.side === side).reduce((a, g) => a + powerOf(g), 0) + (s.coming ?? []).filter((c) => c.group.side === side).length;
  const names = plan.goals.map((g) => place(def, g)).join(' and ');
  const are = plan.goals.length > 1 ? 'are' : 'is';
  if (!over && left('allied') < 0.4) s.outcome = { winner: 'axis', title: 'The attack is broken', text: 'There are not enough men left to go on. Another division will have to do it.' };
  else if (!over && left('axis') < 0.25 && held === plan.goals.length) s.outcome = { winner: 'allied', title: 'The road is open', text: `${names} ${are} ours, and there is nobody left to take it back.` };
  else if (over) {
    if (held === plan.goals.length) s.outcome = { winner: 'allied', title: 'The road is open', text: `${names} ${are} in American hands. It has cost more than anybody at home will understand.` };
    else if (held > 0) s.outcome = { winner: 'none', title: 'Half way', text: 'Part of the goal is taken, part of it is not. Both sides are too tired to change it now.' };
    else s.outcome = { winner: 'axis', title: 'The front holds', text: `${names} ${are} still in German hands. Time was what they needed, and time is what they got.` };
  }
  if (s.outcome) say(s, `${s.outcome.title}. ${s.outcome.text}`);
}
