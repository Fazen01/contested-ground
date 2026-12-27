import type {
  Battlegroup, BattleResult, BattleSetup, CampaignOrder, CampaignState, MapScars, PendingBattle, Phase, Rng, Side, SoldierRecord, SupportAsset, TeamRecord, Weather,
} from '../shared/index.ts';
import { clamp, createRng, startZones } from '../shared/index.ts';
import { mapgen } from '../mapgen/index.ts';
import { sim } from '../sim/index.ts';
import type { BattleMap } from '../shared/index.ts';
import type { Board, Fight, Piece } from './board.ts';
import { PHASES, at, baseOf, chain, conclude, endPhase, move, neighbours, other, place } from './board.ts';
import { choose, fitMen, force, isVehicle, leaderFirst, learn, led, pointsOf, powerOf, raiseGroup, replace, resupply, tiredOf } from './muster.ts';
import { fieldFor, minutesFor } from './field.ts';
import { clasp, dateOf, morning, nationOf, past, recommend, succession } from './honours.ts';
import type { CampaignPlan } from './plan.ts';
import { planOf } from './plans.ts';

export const SIDES: Side[] = ['allied', 'axis'];
export { planOf };
export const EMPTY: MapScars = { craters: [], buildings: [], gaps: [], wrecks: [], trenches: [], tracks: [] };
/** A stream of chance that depends only on the campaign, the moment and the question. */
export const dice = (s: CampaignState, what: string): Rng => createRng(s.seed).fork(`${s.day}/${s.phase}/${what}`);

// ---------------------------------------------------------------- start

export function start(def: string, player: Side, seed: number, odds = 1): CampaignState {
  const plan = planOf(def);
  const rng = createRng(seed);
  const holders: CampaignState['holders'] = {};
  for (const r of plan.def.regions) holders[r.id] = r.base ?? plan.start[r.id] ?? 'axis';
  const raise = (p: (typeof plan.groups)[number]): Battlegroup => {
    const teams = sized(raiseGroup(p.company, p.id, rng.fork(p.id)), p.side === player ? 1 : odds, p.id, rng);
    past(teams, rng.fork(`${p.id} before`));
    return { id: p.id, name: p.name, side: p.side, region: p.region, teams, full: teams.reduce((n, t) => n + fitMen(t).length, 0), supply: p.supply ?? 1, cohesion: 0.75, digIn: p.digIn ?? 0, stance: 'hold', story: p.story };
  };
  const s: CampaignState = {
    def, seed, day: 1, phase: 'morning', weather: 'overcast', player, ...(odds !== 1 ? { odds } : {}), holders,
    groups: plan.groups.filter((g) => !g.day || g.day <= 1).map(raise),
    coming: plan.groups.filter((g) => g.day && g.day > 1).map((g) => ({ group: raise(g), day: g.day! })),
    scars: {}, support: structuredClone(plan.conditions.batteries), intel: { allied: [], axis: [] }, battles: [], diary: [], pending: [], assigned: {}, hospital: [], fallen: [], honours: [],
  };
  s.support = shells(s);
  s.weather = weather(s);
  look(s);
  say(s, plan.goalText[player]);
  return s;
}

/** The same company, with fewer or more riflemen than it really had. Tanks, guns and leaders stay as they were. */
function sized(teams: TeamRecord[], odds: number, id: string, rng: Rng): TeamRecord[] {
  const plain = teams.filter((t) => ['rifle', 'machineGun'].includes(sim.templates[t.template]?.kind ?? ''));
  const n = Math.round(teams.length * Math.abs(odds - 1) * 0.6);
  if (odds < 1) {
    const gone = plain.slice(-Math.min(n, Math.max(0, plain.length - 3)));
    return n > 0 ? teams.filter((t) => !gone.includes(t)) : teams;
  }
  const more = Array.from({ length: n }, (_, i) => plain[i % Math.max(1, plain.length)]!.template);
  return [...teams, ...more.map((t, i) => sim.raiseTeam(t, `${id}-${teams.length + i + 1}`, rng.fork(`${id} more ${i}`)))];
}
/** What the batteries have today. Shells are what a weaker army misses first. */
function shells(s: CampaignState): CampaignState['support'] {
  const all = structuredClone(planOf(s.def).conditions.batteries);
  const rng = dice(s, 'shells');
  if (s.odds) for (const a of all[other(s.player)]) a.missions = Math.floor(a.missions * s.odds + rng.next());
  return all;
}
const oddsOf = (s: CampaignState, side: Side): number => (side === s.player ? 1 : (s.odds ?? 1));

const WEIGHT: Record<SupportAsset['kind'], number> = { howitzerBattery: 0.14, smokeBarrage: 0.08, airStrike: 0.1, mortarBattery: 0.1, flares: 0.03 };

const weather = (s: CampaignState): Weather => planOf(s.def).conditions.weather(dice(s, 'weather').next(), s.phase);
export function say(s: CampaignState, text: string): void {
  // Some places are called "The ...". In the middle of a sentence that is a small word.
  s.diary.push({ day: s.day, phase: s.phase, text: text.replace(/([a-z]) The /g, '$1 the ') });
}

/** Some groups have a name without being one: in a sentence they are "the assault guns". */
const called = (s: CampaignState, id: string): string => {
  const name = s.groups.find((g) => g.id === id)?.name ?? id;
  return /^[A-Z][a-z]+ guns$/.test(name) ? `The ${name[0]!.toLowerCase()}${name.slice(1)}` : name;
};

const plural = (s: CampaignState, id: string): boolean => /guns$/.test(s.groups.find((g) => g.id === id)?.name ?? '');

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
  return { def, day: s.day, phase: s.phase, holders: { ...s.holders }, pieces, guns, ...(planOf(s.def).conditions.lean ? { lean: planOf(s.def).conditions.lean! } : {}) };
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
    say(s, `${called(s, p.id)} ${plural(s, p.id) ? (taken ? 'take' : 'move to') : taken ? 'takes' : 'moves to'} ${place(b.def, p.region)}${taken ? ' without a fight' : ''}.`);
  }
  for (const o of orders[s.player]) if (o.type === 'move') missed(s, b, o.group, o.to, before, fights);
  const battles = fights.map((f) => prepare(s, b, f));
  s.pending = battles.map((x) => x.region);
  s.busy = [...new Set([...b.pieces.filter((p) => p.busy).map((p) => p.id), ...fights.flatMap((f) => [...f.groups.allied, ...f.groups.axis, ...f.helpers.allied, ...f.helpers.axis])])];
  if (battles.length === 0) return { state: close(s), battles };
  return { state: s, battles };
}

/** An order that came to nothing is in the diary as well. Otherwise the player looks for his battle, and finds no word about it. */
function missed(s: CampaignState, b: Board, group: string, to: string, before: Map<string, string>, fights: Fight[]): void {
  const p = b.pieces.find((x) => x.id === group);
  if (!p || p.region === to || fights.some((f) => f.region === to && f.groups[p.side].includes(group))) return;
  const own = fights.find((f) => f.region === p.region);
  const foes = b.pieces.filter((x) => x.side !== p.side && before.get(x.id) === to).map((x) => x.id);
  const gone = fights.find((f) => f.groups[other(p.side)].some((id) => foes.includes(id)) && f.region !== to);
  const why = own ? `The enemy struck first at ${place(b.def, own.region)}.` : gone ? `The enemy came out and struck first at ${place(b.def, gone.region)}.` : 'The road was full.';
  say(s, `${called(s, group)} did not get to ${place(b.def, to)}. ${why}`);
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
    const most = Math.round(pointsOf(first) * oddsOf(s, side));
    const teams = choose(first.teams, most, attacks ? 16 : 14);
    pool[side].push(...first.teams.filter((t) => fitMen(t).length > 0));
    points[side] = most;
    const role = attacks ? 'attacker' : 'defender';
    const open = startZones(map, role);
    const zone = (map.zones.find((z) => z.role === role && !open.includes(z)) ?? open[0]!).name;
    const late: { teams: TeamRecord[]; afterMinutes: number; zone: string }[] = [];
    // The second group and the neighbours do not all fit on one field. A few teams come up later.
    if (second && attacks && teams.some(isVehicle) && walking(teams) < 40) {
      // Tanks do not go without riflemen. Bäke's regiment used to drive off with its crews and a handful of others, and the infantry came nine minutes later to an attack that was over.
      const foot = choose(second.teams.filter((t) => !isVehicle(t)), 90, 16 - teams.length);
      teams.push(...foot);
      pool[side].push(...foot);
      points[side] += foot.reduce((n, t) => n + (sim.templates[t.template]?.cost ?? 0), 0);
    } else if (second) {
      // Whoever attacks with two companies has planned it: the second one is close behind the first.
      late.push({ teams: choose(second.teams, attacks ? 90 : 60, attacks ? 8 : 5), afterMinutes: 9, zone });
    }
    for (const id of f.helpers[side].slice(0, 2)) {
      const g = s.groups.find((x) => x.id === id)!;
      late.push({ teams: choose(g.teams, 40, 3), afterMinutes: 8, zone });
      say(s, `${called(s, id)} ${plural(s, id) ? 'send' : 'sends'} help to ${region.name}.`);
    }
    const support = s.support[side].filter((a) => a.missions > 0 && s.assigned?.[a.id] === f.region && !(a.kind === 'airStrike' && (s.weather !== 'clear' || s.phase === 'night')));
    if (s.phase === 'night' && planOf(s.def).conditions.flares.includes(side)) support.push({ id: `flares-${side}-${f.region}`, kind: 'flares', missions: 2, delaySeconds: 40 });
    const known = Math.max(0, ...f.groups[other(side)].map((id) => s.intel[side].find((i) => i.group === id && i.region === f.region)?.confidence ?? 0));
    const morale = 0.45 + 0.25 * first.cohesion + 0.2 * first.supply - 0.25 * tiredOf(first);
    return [side, force(teams, late.filter((l) => l.teams.length > 0).map((l) => ({ ...l, teams: l.teams.map((t) => ({ ...structuredClone(t), soldiers: structuredClone(fitMen(t)) })) })),
      structuredClone(support), morale, attacks ? 0 : first.digIn, known > 0.5 ? known * 0.8 : 0, !attacks && shaken(s, f.region))] as const;
  });
  const setup: BattleSetup = {
    seed: dice(s, f.region).int(1, 1e6), map, startHour: planOf(s.def).conditions.hours[s.phase], weather: s.weather, minutes: minutesFor(map), attacker: f.attacker,
    forces: Object.fromEntries(sides) as BattleSetup['forces'], ...(s.scars[f.region] ? { scars: structuredClone(s.scars[f.region]!) } : {}),
  };
  FIGHTS.set(setup, f);
  const own = f.groups[s.player].map((id) => called(s, id)).join(' and ');
  const many = f.groups[s.player].length > 1 || f.groups[s.player].some((id) => plural(s, id));
  say(s, f.attacker === s.player ? `${own} ${many ? 'attack' : 'attacks'} ${region.name}.` : `The enemy attacks ${own} at ${region.name}.`);
  return { region: f.region, groups: structuredClone(f.groups), setup, pool, points };
}

const walking = (teams: TeamRecord[]): number => teams.reduce((n, t) => n + (isVehicle(t) ? 0 : fitMen(t).length), 0);

/** Was there a fight for this place in the phase before? Then nobody there takes his boots off tonight. */
function shaken(s: CampaignState, region: string): boolean {
  const k = PHASES.indexOf(s.phase);
  const [day, phase] = k > 0 ? [s.day, PHASES[k - 1]!] : [s.day - 1, 'night'];
  return s.battles.some((x) => x.region === region && x.day === day && x.phase === phase);
}

/** The fight behind a battle. After loading a saved game it is worked out again from what the battle itself says. */
function fightOf(s: CampaignState, battle: PendingBattle): Fight {
  const helpers = { allied: [] as string[], axis: [] as string[] };
  for (const g of s.groups) if (g.stance === 'support' && g.target === battle.region && !battle.groups[g.side].includes(g.id)) helpers[g.side].push(g.id);
  return FIGHTS.get(battle.setup) ?? { region: battle.region, attacker: battle.setup.attacker, groups: battle.groups, helpers };
}

export function finish(old: CampaignState, battle: PendingBattle, result: BattleResult): CampaignState {
  const s = structuredClone(old);
  s.honours ??= [];
  const f = fightOf(s, battle);
  const def = planOf(s.def).def;
  const where = place(def, battle.region);
  for (const side of SIDES) {
    // Which crews walked home? The rules say so, or the hardest hit are taken.
    const crews = result.teams[side].filter(isVehicle);
    if (!crews.some((t) => t.vehicleLost)) for (const t of crews.sort((x, y) => fitMen(x).length - fitMen(y).length).slice(0, result.losses[side].vehicles)) t.vehicleLost = true;
    for (const t of result.teams[side]) bringBack(s, side, t, where);
    for (const g of s.groups) if (g.side === side) succession(s, g, where, dice(s, `lead ${g.id}`));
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
  // Whoever has fought against somebody all day knows who he is and where he lies. Without this the enemy went for the same village again the next morning, hoping that nobody was there.
  for (const x of SIDES) for (const id of f.groups[x]) {
    const g = s.groups.find((q) => q.id === id);
    if (g && !baseOf(b.def, g.region)) note(s.intel[other(x)], g.id, g.region, 1, s.day);
  }
  for (const id of caught) {
    const g = s.groups.find((x) => x.id === id)!;
    say(s, `${g.name} was surrounded at ${where} and laid down its arms.`);
    for (const t of g.teams) for (const m of fitMen(t)) s.fallen!.push({ name: m.name, rank: m.rank, group: g.name, side: g.side, day: s.day, place: where, how: 'captured', ...(g.side === s.player ? { man: m } : {}) });
  }
  s.groups = s.groups.filter((g) => !caught.includes(g.id) && g.teams.some((t) => fitMen(t).length > 0));
  const loss = (x: Side) => result.losses[x].dead + result.losses[x].wounded + result.losses[x].captured;
  say(s, `${where}: ${result.summary} ${loss(s.player) || 'None'} of ours ${loss(s.player) === 1 ? 'was' : 'were'} hit or taken, and about ${Math.round(loss(other(s.player)) / 5) * 5} of theirs.`);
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

const wasHit = (m: SoldierRecord): boolean => m.health === 'dead' || m.health === 'evacuated' || m.health === 'lightWound';

function bringBack(s: CampaignState, side: Side, t: TeamRecord, where: string): void {
  const g = s.groups.find((x) => x.side === side && x.teams.some((q) => q.id === t.id));
  if (!g) return;
  const old = g.teams.find((q) => q.id === t.id)!;
  const day = `${s.day}`;
  const stay = old.soldiers.filter((m) => !t.soldiers.some((n) => n.id === m.id));
  const kept = [...stay];
  const date = dateOf(planOf(s.def).def.startDate, s.day);
  for (const m of t.soldiers) {
    const before = old.soldiers.find((o) => o.id === m.id);
    // The battle does not know the day, and calls the place by the name of the map.
    for (const e of [...m.history, ...(m.deeds ?? [])]) if (e.day === '') Object.assign(e, { day, place: where });
    if (wasHit(m) && !(m.health === 'lightWound' && before?.health === 'lightWound')) m.wounds = (m.wounds ?? 0) + 1;
    const rng = dice(s, `medal ${m.id}`);
    recommend(s, g, nationOf(old), m, (m.deeds ?? []).slice(before?.deeds?.length ?? 0), date, rng);
    if (nationOf(old) === 'de' && !isVehicle(old) && (m.health === 'fit' || m.health === 'lightWound')) clasp(s, g, m, where, rng);
    if (m.health === 'dead' || m.health === 'captured' || m.health === 'missing' || m.health === 'evacuated') {
      s.fallen!.push({ name: m.name, rank: m.rank, group: g.name, side, day: s.day, place: where, how: m.health === 'evacuated' ? 'evacuated' : m.health === 'dead' ? 'dead' : 'captured', ...(m.health !== 'evacuated' && side === s.player ? { man: m } : {}) });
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
    s.support = shells(s);
  }
  s.weather = weather(s);
  for (const g of s.groups) if (g.stance === 'attack' || g.stance === 'scout') g.stance = 'hold';
  s.assigned = {};
  s.busy = [];
  look(s);
  judge(s, plan);
  if (night || s.outcome) morning(s, (text) => say(s, text), dice(s, 'honours'));
  return s;
}

/** Light wounds heal, some of the wounded come back, and a group that is supplied gets new men. */
function dawn(s: CampaignState, b: Board): void {
  const rng = dice(s, 'dawn');
  const men = planOf(s.def).conditions;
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
  const mine = s.groups.filter((g) => g.side === s.player);
  const home = mine.flatMap((g) => (back.get(g.id) ?? []).map((name) => ({ name, group: g.name })));
  if (home.length === 1) say(s, `${home[0]!.name} is back with ${home[0]!.group}.`);
  else if (home.length > 1) say(s, `${home.length} men are back from the hospital, among them ${home[0]!.name} of ${home[0]!.group}.`);
  const fresh: { n: number; group: string }[] = [];
  for (const g of s.groups) {
    for (const t of g.teams) for (const m of t.soldiers) if (m.health === 'lightWound' && rng.chance(0.4)) m.health = 'fit';
    const p = b.pieces.find((x) => x.id === g.id)!;
    for (const t of g.teams) {
      if (!t.vehicleLost || p.supply < 0.6 || !rng.chance(men.tanks[g.side] * oddsOf(s, g.side))) continue;
      delete t.vehicleLost;
      if (g.side === s.player) say(s, `${g.name} gets a new ${isVehicle(t) ? 'tank' : 'gun'}.`);
    }
    const behind = !!baseOf(b.def, g.region) || neighbours(b.def, g.region).every((n) => s.holders[n.id] === g.side || baseOf(b.def, n.id) === g.side);
    const most = p.supply < 0.35 ? 0 : Math.round(men.men[g.side][behind ? 0 : 1] * (1 + 2 * (oddsOf(s, g.side) - 1)));
    const n = replace(g, most, rng.fork(g.id), s.day);
    if (n > 0 && g.side === s.player) fresh.push({ n, group: g.name });
    g.cohesion = clamp(g.teams.reduce((a, t) => a + t.cohesion, 0) / Math.max(1, g.teams.length), 0, 1);
  }
  // One line for all of them. Nobody reads a list every morning.
  const all = fresh.reduce((a, x) => a + x.n, 0);
  const most = fresh.sort((x, y) => y.n - x.n)[0];
  if (most && fresh.length === 1) say(s, most.n === 1 ? `One new man joins ${most.group}.` : `${most.n} new men join ${most.group}.`);
  else if (most) say(s, `${all} new men have come up in the night, ${most.n} of them to ${most.group}.`);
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
    s.fallen!.push({ name: man.name, rank: man.rank, group: g.name, side: g.side, day: s.day, place: where, how: 'captured', ...(g.side === s.player ? { man } : {}) });
    succession(s, g, where, rng);
    if (g.side === s.player) say(s, `${man.rank} ${man.name} did not come back from the patrol.`);
  }
}

// ---------------------------------------------------------------- the end

function judge(s: CampaignState, plan: CampaignPlan): void {
  const { def, endings, corridor } = plan;
  const over = s.day > def.days;
  const left = (side: Side) => s.groups.filter((g) => g.side === side).reduce((a, g) => a + powerOf(g), 0) + (s.coming ?? []).filter((c) => c.group.side === side).length;
  const names = plan.goals.map((g) => place(def, g)).join(' and ');
  const text = (t: string) => t.replace('{goals}', `${names} ${plan.goals.length > 1 ? 'are' : 'is'}`);
  const titles = endings.titles ?? { won: 'The road is open', half: 'Half way', lost: 'The front holds' };
  const won = { winner: 'allied' as const, title: titles.won, text: text(endings.won) };
  const half = { winner: 'none' as const, title: titles.half, text: text(endings.half) };
  const lost = { winner: 'axis' as const, title: titles.lost, text: text(endings.lost) };
  if (!over && left('allied') < 0.4) s.outcome = { winner: 'axis', ...endings.broken };
  else if (corridor) {
    const { gap, way } = chain(board(s), corridor.from, corridor.to);
    const before = s.open ?? 0;
    s.open = gap === 0 ? before + 1 : 0;
    const far = place(def, corridor.to);
    if (s.open >= corridor.phases || (over && gap === 0)) s.outcome = lost;
    else if (over) s.outcome = gap === 1 ? half : won;
    else if (s.open === 1) say(s, s.player === 'axis' ? `The way to ${far} is open. Now it has to stay open.` : `Their way to ${far} is open. Close it before they have all come through!`);
    else if (before > 0) say(s, `The way to ${far} is cut again at ${place(def, way.find((r) => s.holders[r] === 'allied') ?? way[0]!)}.`);
  } else {
    const held = plan.goals.filter((g) => s.holders[g] === 'allied').length;
    if (!over && left('axis') < 0.25 && held === plan.goals.length) s.outcome = { ...won, text: `${names} ${plan.goals.length > 1 ? 'are' : 'is'} ours, and there is nobody left to take it back.` };
    else if (over) s.outcome = held === plan.goals.length ? won : held > 0 ? half : lost;
  }
  if (s.outcome) say(s, `${s.outcome.title}. ${s.outcome.text}`);
}
