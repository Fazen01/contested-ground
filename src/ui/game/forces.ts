import type { Nation, Rng, Side, SupportAsset, TeamRecord, TeamTemplate } from '../../shared/index.ts';
import { createRng } from '../../shared/index.ts';
import { sim } from '../../sim/index.ts';

export const MAX_TEAMS = 16;
export const NATION: Record<Side, Nation> = { allied: 'us', axis: 'de' };
/** Points for the attacker. Self-play says that a defender on prepared ground is worth about half as much again. */
export const SIZES = [{ id: 110, label: 'A platoon' }, { id: 200, label: 'A company' }, { id: 280, label: 'With armour' }] as const;
export const pointsFor = (points: number, attack: boolean): number => (attack ? points : Math.round(points * 0.67));

export const templatesOf = (nation: Nation): TeamTemplate[] => Object.values(sim.templates).filter((t) => t.nation === nation);

/** Preferred order when officers put a force together. Repeats are taken as long as points remain. */
const TASTE: Record<string, string[]> = {
  'us-attack': ['usPlatoonHq', 'usRifle', 'usBar', 'usRifle', 'usMg', 'usMortar60', 'usRifle', 'usEngineer', 'usBazooka', 'usSherman', 'usBar', 'usScout', 'usRifle', 'usSherman', 'usMg', 'usCompanyHq', 'usRifle', 'usBar', 'usRifle'],
  'us-defend': ['usPlatoonHq', 'usMg', 'usRifle', 'usBazooka', 'usBar', 'usRifle', 'usMortar60', 'usHmg', 'usRifle', 'usAt57', 'usBar', 'usScout', 'usRifle', 'usCompanyHq', 'usMg', 'usRifle', 'usBar'],
  'de-attack': ['dePlatoonHq', 'deGrenadier', 'deGrenadier', 'deScout', 'deHmg', 'deGrenadier', 'deMortar80', 'deStug3', 'dePioneer', 'dePanzerschreck', 'deGrenadier', 'deCompanyHq', 'dePanzer4', 'deGrenadier', 'deHmg'],
  'de-defend': ['dePlatoonHq', 'deFallschirm', 'deHmg', 'deScout', 'deGrenadier', 'dePanzerschreck', 'deMortar80', 'deGrenadier', 'deHmg', 'dePak40', 'deRifle', 'deSniper', 'deCompanyHq', 'deStug3', 'deRifle', 'deGrenadier'],
};
export function suggestForce(nation: Nation, attack: boolean, points: number): string[] {
  const picks: string[] = [];
  let left = points;
  for (const id of TASTE[`${nation}-${attack ? 'attack' : 'defend'}`] ?? []) {
    const t = sim.templates[id];
    if (!t || t.cost > left || picks.length >= MAX_TEAMS) continue;
    picks.push(id);
    left -= t.cost;
  }
  // Whatever is left goes to more riflemen.
  const cheap = templatesOf(nation).filter((t) => t.kind === 'rifle').sort((a, b) => a.cost - b.cost)[0];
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
export function supportFor(nation: Nation, attack: boolean, points: number): SupportAsset[] {
  const more = points >= 250 ? 1 : 0;
  if (nation === 'de') return attack || more ? [{ id: 'mortars', kind: 'mortarBattery', missions: 1 + more, delaySeconds: 90 }] : [];
  return attack
    ? [{ id: 'howitzers', kind: 'howitzerBattery', missions: 2 + more, delaySeconds: 90 }, { id: 'smoke', kind: 'smokeBarrage', missions: 2, delaySeconds: 70 }]
    : [{ id: 'howitzers', kind: 'howitzerBattery', missions: 1 + more, delaySeconds: 100 }];
}
