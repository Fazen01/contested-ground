import type { TeamView } from '../../shared/index.ts';
import { dist } from '../../shared/index.ts';
import { sim } from '../../sim/index.ts';
import { kindOf, standing } from './words.ts';

/** Two small teams can become one until the battle is over (src/sim/join.ts). What the screen has to know about it before anybody asks the rules. */

/** More than that nobody leads by voice. The same number as in the rules. */
const MOST = 10;
/** A team that has shrunk to this many would be better off with others. */
const SMALL = 4;
/** Further than that nobody walks through a battle to shake hands. */
const FAR = 250;

export const up = (t: TeamView): number => t.soldiers.filter(standing).length;
const crewed = (t: TeamView): boolean => t.soldiers.some((s) => standing(s) && (sim.weapons[s.weapon]?.kind === 'mortar' || sim.weapons[s.weapon]?.kind === 'atGun'));

/** Can this team go to others at all? The command stays on its own, and a crew does not leave its mortar. */
const free = (t: TeamView): boolean => !t.vehicle && !t.joined && up(t) > 0 && !/Hq$/.test(kindOf(t)) && !crewed(t);

/** Why these two cannot become one, in a few words. Null if they can. */
export function apart(t: TeamView, host: TeamView): string | null {
  if (host.id === t.id) return 'That is the team itself';
  if (host.vehicle) return 'A crew stays with its vehicle';
  if (!free(t)) return 'They stay on their own';
  const [men, there] = [up(t), up(host)];
  if (host.joined || !there) return 'Nobody is left there';
  return men + there > MOST ? `${men + there} men are too many for one sergeant` : null;
}

/** Those a team could go to, the nearest first. */
export const others = (t: TeamView, own: TeamView[]): TeamView[] =>
  own.filter((o) => !o.rides && !apart(t, o) && dist(o.at, t.at) < FAR).sort((a, b) => dist(a.at, t.at) - dist(b.at, t.at));

/** A team that has lost men, is small now, and has somebody close by to go to. Only then the button is there. */
export const better = (t: TeamView, own: TeamView[]): boolean => free(t) && !t.rides && up(t) <= SMALL && t.soldiers.some((s) => !standing(s)) && others(t, own).length > 0;

/** The team that has these men now. */
export function hostOf(t: TeamView, own: TeamView[]): TeamView {
  let now = t;
  for (let i = 0; i < own.length && now.joined; i++) now = own.find((o) => o.id === now.joined) ?? now;
  return now;
}
