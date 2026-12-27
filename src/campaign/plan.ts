import type { CampaignDef, Phase, Region, Side, SupportAsset, Vec2, Weather } from '../shared/index.ts';
import type { Company } from './forces.ts';
import { outlines } from './geometry.ts';

/** What makes up a campaign: the ground, the companies, what decides it, and how the armies lived there. */
export interface GroupPlan {
  id: string;
  name: string;
  side: Side;
  region: string;
  company: Company;
  story: string;
  /** Day of arrival, 1 = the first. Default: there from the start. */
  day?: number;
  supply?: number;
  digIn?: number;
}

/** Weather, guns and reserves differ from one front to the next. */
export interface Conditions {
  /** Who has to get somewhere. The other side only has to hold. */
  attacker: Side;
  /** roll: 0 to 1. */
  weather: (roll: number, phase: Phase) => Weather;
  hours: Record<Phase, number>;
  batteries: Record<Side, SupportAsset[]>;
  flares: Side[];
  /** New men for a group in one night: in a quiet place, and at the front. */
  men: Record<Side, [quiet: number, front: number]>;
  /** Chance in one night that a lost tank or gun is replaced. */
  tanks: Record<Side, number>;
  /** How strong an enemy company usually is, for those who have to guess. */
  strength: Record<Side, number>;
  /** Share of the supply that gets through from a base, if it is not all of it. */
  lean?: Record<string, number>;
}

/** The words at the end. {goals} stands for the names of the regions that decide. */
export interface Endings {
  won: string;
  half: string;
  lost: string;
  /** The allied side has nobody left to go on. */
  broken: { title: string; text: string };
  titles?: { won: string; half: string; lost: string };
}

export interface CampaignPlan {
  def: CampaignDef;
  groups: GroupPlan[];
  /** Regions the allied side must hold at the end, and the points for a clear win. */
  goals: string[];
  /**
   * Instead of that: the axis side needs a chain of places from one of its bases to the other, and must keep it open for so many
   * phases. The allied side wins by cutting it until the last day is over.
   */
  corridor?: { from: string; to: string; phases: number };
  start: Record<string, Side>;
  goalText: Record<Side, string>;
  endings: Endings;
  conditions: Conditions;
}

/** Maps on which the start areas are laid out for a German attack. On all others the Allies come from the side marked "attacker". */
export const GERMAN_ATTACK = ['dezert', 'madeleine', 'novobuda', 'tikich', 'hill239', 'pochapintsy', 'zhurzhintsy', 'lysyanka'];

export type Place = Omit<Region, 'outline' | 'centre'> & { at: [number, number] };
export type Road = [string, string, 'main' | 'minor' | 'bridge'];

export function build(places: Place[], roads: Road[], ground: Vec2[]): Pick<CampaignDef, 'regions' | 'roads'> {
  const centres = places.map((r) => ({ x: r.at[0], y: r.at[1] }));
  const shapes = outlines(centres, ground);
  return {
    regions: places.map(({ at: _at, ...r }, i) => ({ ...r, centre: centres[i]!, outline: shapes[i]! })),
    roads: roads.map(([a, b, kind]) => ({ a, b, kind })),
  };
}
