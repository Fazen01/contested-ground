import type { Nation, Rng, Side, SupportAsset, TeamRecord, TeamTemplate } from '../../shared/index.ts';
import { createRng } from '../../shared/index.ts';
import { sim } from '../../sim/index.ts';
import { armourAt, shareAt, goneAt, nationOn } from './places.ts';

export const MAX_TEAMS = 16;
/** Points for the attacker. Self-play says that a defender on prepared ground is worth about half as much again. */
export const SIZES = [{ id: 110, label: 'A platoon' }, { id: 200, label: 'A company' }, { id: 280, label: 'With armour' }] as const;
/** A platoon against a third of a platoon is no battle, so with few men a place never takes more from the defender than elsewhere. */
export const pointsFor = (map: string, points: number, attack: boolean): number => (attack ? points : Math.round(points * (points < 200 ? Math.max(0.67, shareAt(map)) : shareAt(map))));

/** Teams that were only on one front: no Tigers near Saint-Lô, and no paratroopers of the 3rd Division at Korsun. */
const ONLY_AGAINST: Record<string, Nation> = { deTiger: 'su', deFallschirm: 'us' };
/** The teams a side can have on this map. */
export function templatesAt(map: string, side: Side): TeamTemplate[] {
  const nation = nationOn(map, side);
  const against = nationOn(map, side === 'axis' ? 'allied' : 'axis');
  const gone = goneAt(map, side)?.kinds ?? [];
  return Object.values(sim.templates).filter((t) => t.nation === nation && (ONLY_AGAINST[t.id] ?? against) === against && !gone.includes(t.kind));
}

/** Preferred order when officers put a force together. Repeats are taken as long as points remain. */
const TASTE: Record<string, string[]> = {
  'us-attack': ['usPlatoonHq', 'usRifle', 'usBar', 'usRifle', 'usMg', 'usMortar60', 'usRifle', 'usEngineer', 'usBazooka', 'usSherman', 'usBar', 'usScout', 'usRifle', 'usSherman', 'usMg', 'usCompanyHq', 'usRifle', 'usBar', 'usRifle'],
  'us-defend': ['usPlatoonHq', 'usMg', 'usRifle', 'usBazooka', 'usBar', 'usRifle', 'usMortar60', 'usHmg', 'usRifle', 'usAt57', 'usBar', 'usScout', 'usRifle', 'usCompanyHq', 'usMg', 'usRifle', 'usBar'],
  'de-attack': ['dePlatoonHq', 'deGrenadier', 'deGrenadier', 'deScout', 'deHmg', 'deGrenadier', 'deMortar80', 'deStug3', 'dePioneer', 'dePanzerschreck', 'deGrenadier', 'deCompanyHq', 'dePanzer4', 'deGrenadier', 'deHmg'],
  'de-defend': ['dePlatoonHq', 'deFallschirm', 'deHmg', 'deScout', 'deGrenadier', 'dePanzerschreck', 'deMortar80', 'deGrenadier', 'deHmg', 'dePak40', 'deRifle', 'deSniper', 'deCompanyHq', 'deStug3', 'deRifle', 'deGrenadier'],
  'su-attack': ['suPlatoonHq', 'suRifle', 'suSmg', 'suRifle', 'suMg', 'suRifle', 'suT34', 'suSmg', 'suMortar82', 'suSapper', 'suAtr', 'suRifle', 'suT34', 'suScout', 'suCompanyHq', 'suRifle', 'suSmg', 'suMg'],
  'su-defend': ['suPlatoonHq', 'suRifle', 'suMg', 'suAtr', 'suRifle', 'suGun45', 'suRifle', 'suMortar50', 'suSmg', 'suMg', 'suScout', 'suRifle', 'suZis3', 'suSniper', 'suCompanyHq', 'suRifle'],
};
export function suggestForce(map: string, side: Side, attack: boolean, points: number): string[] {
  const there = templatesAt(map, side);
  const picks: string[] = [];
  let left = points;
  const taste = TASTE[`${nationOn(map, side)}-${attack ? 'attack' : 'defend'}`] ?? [];
  // With only a platoon to spend, one tank would be all there is. The same when a tank would take half of what a small defence has.
  const first = points > pointsFor(map, 120, attack) ? (armourAt(map)?.first[side] ?? []).filter((id) => (sim.templates[id]?.cost ?? 0) <= points * 0.45) : [];
  for (const id of [...first, ...taste]) {
    const t = there.find((x) => x.id === id);
    if (!t || t.cost > left || picks.length >= MAX_TEAMS) continue;
    // Two commands for half a dozen teams would be one too many.
    if (t.kind === 'platoonHq' && points < 150 && picks.includes(id)) continue;
    picks.push(id);
    left -= t.cost;
  }
  // Whatever is left goes to more riflemen.
  const cheap = there.filter((t) => t.kind === 'rifle').sort((a, b) => a.cost - b.cost)[0];
  while (cheap && left >= cheap.cost && picks.length < MAX_TEAMS) { picks.push(cheap.id); left -= cheap.cost; }
  return sortTeams(picks, (id) => sim.templates[id]!);
}
const ORDER = ['companyHq', 'platoonHq', 'rifle', 'scout', 'sniper', 'engineer', 'machineGun', 'mortar', 'antiTank', 'gun', 'medic', 'vehicle'];
export function sortTeams<T>(teams: T[], of: (t: T) => TeamTemplate): T[] {
  return [...teams].sort((a, b) => ORDER.indexOf(of(a).kind) - ORDER.indexOf(of(b).kind));
}
export function raise(ids: string[], prefix: string, seed: number): TeamRecord[] {
  const rng: Rng = createRng(seed);
  const names = new Set<string>();
  return ids.map((id, i) => {
    // Two leaders with the same family name would be told apart by nobody.
    let team = sim.raiseTeam(id, `${prefix}${i + 1}`, rng.fork(`${prefix}${i}`));
    for (let k = 0; k < 6 && names.has(lead(team)); k++) team = sim.raiseTeam(id, `${prefix}${i + 1}`, rng.fork(`${prefix}${i}-${k}`));
    names.add(lead(team));
    return team;
  });
}
const lead = (t: TeamRecord): string => t.soldiers[0]!.name.split(' ').at(-1)!;

/** Shells on call. The attacker had most of them. */
export function supportFor(map: string, side: Side, attack: boolean, points: number): SupportAsset[] {
  if (goneAt(map, side)) return [];
  const nation = nationOn(map, side);
  const more = points >= 250 ? 1 : 0;
  // The Red Army had guns enough, but they fired by plan. Whoever wanted shells during the fight waited for them.
  if (nation === 'su') return attack ? [{ id: 'howitzers', kind: 'howitzerBattery', missions: 2 + more, delaySeconds: 150 }] : [{ id: 'mortars', kind: 'mortarBattery', missions: 1 + more, delaySeconds: 110 }];
  if (nation === 'de') return attack || more ? [{ id: 'mortars', kind: 'mortarBattery', missions: 1 + more, delaySeconds: 90 }] : [];
  return attack
    ? [{ id: 'howitzers', kind: 'howitzerBattery', missions: 2 + more, delaySeconds: 90 }, { id: 'smoke', kind: 'smokeBarrage', missions: 2, delaySeconds: 70 }]
    : [{ id: 'howitzers', kind: 'howitzerBattery', missions: 1 + more, delaySeconds: 100 }];
}
