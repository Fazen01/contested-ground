import type { Battlegroup, ForceSetup, Rng, SoldierRecord, SupportAsset, TeamRecord } from '../shared/index.ts';
import { clamp } from '../shared/index.ts';
import { sim } from '../sim/index.ts';
import type { Company } from './forces.ts';
import { COMPANIES } from './forces.ts';

/** Teams, men and ammunition of the groups: raising them, choosing who fights, and bringing them back to strength. */
export const MAX_TEAMS = 16;
/** Points of a full attacking company. power 1 = this many. */
const FULL = 195;

export const fitMen = (t: TeamRecord): SoldierRecord[] => t.soldiers.filter((s) => s.health === 'fit' || s.health === 'lightWound');
const cost = (t: TeamRecord): number => sim.templates[t.template]?.cost ?? 10;
const crew = (t: TeamRecord): number => Math.max(1, sim.templates[t.template]?.crew.length ?? t.soldiers.length);
export const usable = (t: TeamRecord): boolean => !t.vehicleLost && fitMen(t).length >= Math.min(2, crew(t));
export const isVehicle = (t: TeamRecord): boolean => sim.templates[t.template]?.kind === 'vehicle';
const SKILL: Record<SoldierRecord['experience'], number> = { green: 0.85, trained: 1, experienced: 1.1, veteran: 1.18, elite: 1.25 };

export function raiseGroup(kind: Company, prefix: string, rng: Rng): TeamRecord[] {
  // A little more than one battle can use, so that somebody can rest and the player has a choice.
  const list: string[] = [...COMPANIES[kind]];
  list.push(...(kind.startsWith('us') ? ['usRifle', 'usBar', 'usBazooka'] : kind.startsWith('su') ? ['suRifle', 'suSmg', 'suRifle'] : ['deGrenadier', 'deRifle']));
  return list.map((t, i) => sim.raiseTeam(t, `${prefix}-${i + 1}`, rng.fork(`${prefix}${i}`)));
}

/** 1 = a full, fresh company of trained men. */
export function powerOf(g: Battlegroup): number {
  let sum = 0;
  for (const t of g.teams) {
    if (!usable(t)) continue;
    const men = fitMen(t);
    sum += cost(t) * Math.min(1, men.length / crew(t)) * (men.reduce((a, s) => a + SKILL[s.experience], 0) / men.length);
  }
  return Math.min(1.25, (sum * (0.8 + 0.2 * g.cohesion)) / FULL);
}
export const tiredOf = (g: Battlegroup): number => {
  const t = g.teams.filter(usable);
  return t.length > 0 ? t.reduce((a, x) => a + x.fatigue, 0) / t.length : 1;
};

/** Points a group may send: supply decides how many can be fed with ammunition at the front. */
export const pointsOf = (g: Battlegroup): number => Math.round(95 + 125 * clamp(g.supply, 0, 1));

/** The officers' choice: rested and complete teams first, in the order a company is built. */
export function choose(pool: TeamRecord[], points: number, most = MAX_TEAMS): TeamRecord[] {
  const all = pool.filter(usable).map((t, i) => ({ t, v: i * 0.35 + t.fatigue * 6 + (1 - fitMen(t).length / crew(t)) * 5 })).sort((a, b) => a.v - b.v);
  const out: TeamRecord[] = [];
  let left = points;
  for (const { t } of all) {
    if (out.length >= most || cost(t) > left) continue;
    out.push(t);
    left -= cost(t);
  }
  return out;
}

/** Copies for the battle: only men who can fight, with the ammunition they really have. */
export function forBattle(t: TeamRecord): TeamRecord {
  return { ...structuredClone(t), soldiers: structuredClone(fitMen(t)) };
}
export function force(teams: TeamRecord[], reserves: ForceSetup['reserves'], support: SupportAsset[], morale: number, digIn: number, scouted: number, standTo = false): ForceSetup {
  return { teams: teams.map(forBattle), reserves, support, morale: clamp(morale, 0.2, 1), digIn: clamp(digIn, 0, 1), scouted: clamp(scouted, 0, 1), ...(standTo ? { standTo } : {}) };
}

export function resupply(t: TeamRecord, share: number): void {
  const full = sim.templates[t.template]?.carried ?? {};
  for (const [id, n] of Object.entries(full)) t.ammo[id] = Math.round(Math.min(Math.max(n, t.ammo[id] ?? 0), (t.ammo[id] ?? 0) + n * share));
}
export function ammoShare(t: TeamRecord): number {
  const full = Object.entries(sim.templates[t.template]?.carried ?? {});
  if (full.length === 0) return 1;
  return full.reduce((a, [id, n]) => a + Math.min(1, (t.ammo[id] ?? 0) / Math.max(1, n)), 0) / full.length;
}

/** New men for the gaps. They are green, and nobody knows their names yet. */
export function replace(g: Battlegroup, most: number, rng: Rng, day: number): number {
  let given = 0;
  for (const t of g.teams) {
    const tpl = sim.templates[t.template];
    if (!tpl || given >= most || t.vehicleLost) continue;
    const missing = tpl.crew.length - t.soldiers.filter((s) => s.health !== 'evacuated').length;
    if (missing <= 0) continue;
    const fresh = sim.raiseTeam(t.template, `${t.id}r${day}`, rng.fork(t.id));
    const have = t.soldiers.map((s) => `${s.role}/${s.weapon}`);
    for (const s of fresh.soldiers) {
      if (given >= most || t.soldiers.length >= tpl.crew.length) break;
      const key = `${s.role}/${s.weapon}`;
      const i = have.indexOf(key);
      if (i >= 0) {
        have.splice(i, 1);
        continue;
      }
      t.soldiers.push({ ...s, experience: 'green', battles: 0 });
      t.cohesion = Math.max(0.25, t.cohesion - 0.08);
      given++;
    }
    leaderFirst(t);
  }
  return given;
}
/** The rules let the first man in the list lead, so whoever has taken over stands there. */
export function leaderFirst(t: TeamRecord): void {
  const i = t.soldiers.findIndex((m) => m.role === 'leader');
  if (i > 0) t.soldiers.unshift(...t.soldiers.splice(i, 1));
}

/** A bazooka or sniper team has no leader of its own. */
export const led = (t: TeamRecord): boolean => sim.templates[t.template]?.crew.some((c) => c.role === 'leader') ?? true;

const NEXT: Partial<Record<SoldierRecord['experience'], [SoldierRecord['experience'], number]>> = { green: ['trained', 1], trained: ['experienced', 3], experienced: ['veteran', 6] };
export function learn(s: SoldierRecord): void {
  const step = NEXT[s.experience];
  if (step && s.battles >= step[1]) s.experience = step[0];
}
