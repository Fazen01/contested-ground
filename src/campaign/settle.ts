import type { BattleMap, BattleResult, CampaignState, Deed, LineFeature, MapScars, PendingBattle, Rng, Side, SoldierRecord, TeamRecord, Vec2 } from '../shared/index.ts';
import { clamp, createRng, dist } from '../shared/index.ts';
import { sim } from '../sim/index.ts';
import { chance, other } from './board.ts';
import { SIDES, planOf } from './turn.ts';

const GROUND: Record<string, number> = { bocage: 1.45, village: 1.4, town: 1.55, ridge: 1.5, river: 1.5, open: 1, valley: 1.05 };

function strength(teams: TeamRecord[]): number {
  let sum = 0;
  for (const t of teams) {
    const tpl = sim.templates[t.template];
    if (tpl) sum += tpl.cost * Math.min(1, t.soldiers.length / tpl.crew.length) * (1 - 0.45 * t.fatigue);
  }
  return sum;
}

/** How the attack stands against the defence, 1 = even: men, guns, ground, how deep they are dug in, and what the patrols found out. */
export function odds(s: CampaignState, battle: PendingBattle): number {
  const a = battle.setup.attacker;
  const d = other(a);
  const f = battle.setup.forces;
  const terrain = planOf(s.def).def.regions.find((r) => r.id === battle.region)!.terrain;
  const late = (x: Side) => f[x].reserves.reduce((n, r) => n + strength(r.teams), 0) * 0.7;
  const guns = (x: Side) => f[x].support.reduce((n, g) => n + (g.kind === 'howitzerBattery' ? 14 : 9) * Math.min(2, g.missions), 0);
  const attack = (strength(f[a].teams) + late(a) + guns(a)) * (0.7 + 0.4 * f[a].morale) * (1 + 0.15 * (f[a].scouted ?? 0));
  const defence = (strength(f[d].teams) + late(d) + guns(d)) * (0.7 + 0.4 * f[d].morale) * (1 + 0.45 * (f[d].digIn ?? 0)) * (GROUND[terrain] ?? 1.3) * 0.85;
  return attack / Math.max(1, defence);
}

/** A battle fought by the officers alone: no pictures, only the outcome, the losses and a sentence about it. */
export function settle(s: CampaignState, battle: PendingBattle): BattleResult {
  const rng = createRng(battle.setup.seed).fork('settle');
  const a = battle.setup.attacker;
  const d = other(a);
  const f = battle.setup.forces;
  const ratio = odds(s, battle);
  const wins = rng.chance(chance(ratio));
  const winner = wins ? a : d;
  const hard = clamp(1 - Math.abs(Math.log(ratio)) * 0.45, 0.35, 1);
  const share: Record<Side, number> = { allied: 0, axis: 0 };
  // As in the real battles between two officers (docs/BALANCE.md): whoever holds the ground pays as well.
  share[winner] = rng.range(0.2, 0.34) * hard * (winner === a ? 0.95 : 1.4);
  share[other(winner)] = rng.range(0.3, 0.46) * (0.6 + 0.4 * hard) * (winner === a ? 1.3 : 1);
  const losses: BattleResult['losses'] = { allied: none(), axis: none() };
  const teams = { allied: [] as TeamRecord[], axis: [] as TeamRecord[] };
  for (const side of SIDES) {
    for (const t of [...f[side].teams, ...f[side].reserves.flatMap((r) => r.teams)]) teams[side].push(after(t, share[side], side !== winner, losses[side], rng));
  }
  return {
    winner, how: wins ? 'withdrawal' : 'exhausted',
    summary: wins ? (ratio > 1.4 ? 'The attack went as planned.' : 'After hours of close fighting the defenders gave way.') : (ratio < 0.7 ? 'The attack never got past the first field.' : 'The attack came close, and stopped.'),
    durationTicks: 18000, teams, losses, places: battle.setup.map.places.map((p) => ({ id: p.id, holder: p.value === 3 ? winner : 'none' })),
    scars: scarred(battle, rng), highlights: [],
  };
}
const none = () => ({ dead: 0, wounded: 0, captured: 0, vehicles: 0 });

function after(t: TeamRecord, share: number, lost: boolean, sum: BattleResult['losses'][Side], rng: Rng): TeamRecord {
  const out = structuredClone(t);
  const tpl = sim.templates[t.template];
  const front = tpl && (tpl.kind === 'mortar' || tpl.kind === 'companyHq') ? 0.35 : tpl?.kind === 'rifle' || tpl?.kind === 'engineer' ? 1.2 : 0.9;
  for (const m of out.soldiers) {
    m.battles++;
    if (!rng.chance(clamp(share * front, 0, 0.8))) continue;
    const roll = rng.next();
    let health: SoldierRecord['health'];
    if (roll < 0.27) [health, sum.dead] = ['dead', sum.dead + 1];
    else if (lost && roll < 0.42) [health, sum.captured] = ['captured', sum.captured + 1];
    else if (roll < 0.75) [health, sum.wounded] = ['evacuated', sum.wounded + 1];
    else [health, sum.wounded] = ['lightWound', sum.wounded + 1];
    m.health = health;
  }
  remarkable(out, rng);
  for (const id of Object.keys(out.ammo)) out.ammo[id] = Math.round(out.ammo[id]! * rng.range(0.3, 0.7));
  out.fatigue = clamp(out.fatigue * 0.5 + 0.5, 0, 1);
  return out;
}

/** What men do when it goes wrong. Seldom, and only where somebody was hit: a quiet day needs nobody brave. */
const DONE: { kind: Deed['kind']; weight: number; text: string }[] = [
  { kind: 'rescue', weight: 1, text: 'went back for a wounded man and carried him out of the fire' },
  { kind: 'wounded', weight: 1, text: 'was hit early, let himself be bandaged and fought on until evening' },
  { kind: 'rallied', weight: 1, text: 'got the men behind the bank on their feet again when nobody wanted to go on' },
  { kind: 'gun', weight: 1, text: 'took up the gun of a fallen man and kept it firing' },
  { kind: 'stayed', weight: 2, text: 'stayed behind alone and kept the enemy down until the others were back in cover' },
  { kind: 'rescue', weight: 2, text: 'crawled out three times and brought in three wounded men, the last one from close below the enemy' },
  { kind: 'held', weight: 2, text: 'held on with the last of his team for more than an hour, until help came' },
  { kind: 'alone', weight: 3, text: 'crept up to a machine gun that had stopped the whole company, and put it out with hand grenades' },
];
function remarkable(t: TeamRecord, rng: Rng): void {
  const hit = t.soldiers.filter((m) => m.health !== 'fit').length;
  if (hit === 0 || !rng.chance(0.1 + 0.06 * Math.min(4, hit))) return;
  const men = t.soldiers.filter((m) => m.health !== 'captured' && m.traits.nerve > 0.4);
  const m = men[rng.int(0, Math.max(0, men.length - 1))];
  if (!m) return;
  const roll = rng.next();
  const level = roll < 0.03 ? 3 : roll < 0.2 ? 2 : 1;
  const d = rng.pick(DONE.filter((x) => x.weight === level && (x.kind !== 'wounded' || m.health === 'lightWound') && (x.kind !== 'gun' || sim.templates[t.template]?.kind === 'machineGun')));
  (m.deeds ??= []).push({ day: '', place: '', tick: 0, ...d, ...(m.health === 'dead' || m.health === 'evacuated' ? { fell: true } : {}) });
  m.history.push({ day: '', place: '', text: `${d.text[0]!.toUpperCase()}${d.text.slice(1)}` });
}

/** How big a hole must be to open a line right above it. The bank of a bocage stays whole under a single shell. */
const TORN: Partial<Record<LineFeature['kind'], number>> = { fence: 1, wire: 1, hedge: 1.5, stoneWall: 1.5 };

/** No fence, hedge or garden wall stands over a big hole. The same measures as in a battle that is played (`tearLine` in `src/sim/fire.ts`). */
export function tear(map: BattleMap, scars: MapScars, at: Vec2, radius: number): void {
  let near = radius * 0.8 + 0.7;
  let found: { id: string; along: number } | null = null;
  for (const l of map.lines) {
    if (radius < (TORN[l.kind] ?? Infinity)) continue;
    let done = 0;
    for (let k = 0; k + 1 < l.points.length; k++) {
      const a = l.points[k]!;
      const b = l.points[k + 1]!;
      const len = dist(a, b);
      const f = len ? clamp(((at.x - a.x) * (b.x - a.x) + (at.y - a.y) * (b.y - a.y)) / (len * len), 0, 1) : 0;
      const d = Math.hypot(at.x - a.x - (b.x - a.x) * f, at.y - a.y - (b.y - a.y) * f);
      const along = done + f * len;
      done += len;
      if (d > near || l.gaps.some((g) => along >= g.from && along <= g.to) || scars.gaps.some((g) => g.lineId === l.id && along >= g.from && along <= g.to)) continue;
      near = d;
      found = { id: l.id, along };
    }
  }
  const half = clamp(radius * 1.9, 2, 6.5) / 2;
  if (found) scars.gaps.push({ lineId: found.id, from: Math.max(0, found.along - half), to: found.along + half });
}

/** Shell holes near the places that were fought over, so that the ground remembers this battle as well. */
function scarred(battle: PendingBattle, rng: Rng): BattleResult['scars'] {
  const map = battle.setup.map;
  const old = battle.setup.scars ?? map.before;
  const s = old ? structuredClone(old) : { craters: [], buildings: [], gaps: [], wrecks: [], trenches: [], tracks: [] };
  for (const p of map.places) {
    const n = rng.int(4, 14) * p.value;
    for (let i = 0; i < n; i++) {
      const at = { x: clamp(p.at.x + rng.range(-1, 1) * 70, 2, map.width - 2), y: clamp(p.at.y + rng.range(-1, 1) * 70, 2, map.height - 2) };
      const radius = rng.range(0.7, 1.7);
      s.craters.push({ at, radius });
      tear(map, s, at, radius);
    }
    for (const b of map.buildings) {
      const c = b.outline[0]!;
      if (Math.hypot(c.x - p.at.x, c.y - p.at.y) > p.radius + 25 || !rng.chance(0.4)) continue;
      const mark = s.buildings.find((x) => x.id === b.id);
      const more = rng.range(0.05, 0.3);
      if (mark) mark.damage = clamp(mark.damage + more, 0, 1);
      else s.buildings.push({ id: b.id, damage: clamp(b.damage + more, 0, 1) });
    }
  }
  return s;
}
