import type { CampaignDef, Nation, Side } from '../../shared/index.ts';
import { nationOn, placeText } from '../game/places.ts';

/** What a marker says: "E/117" for Company E, 117th Infantry, "Heintz" for Battlegroup Heintz. */
export function shortGroup(name: string): string {
  const letter = name.match(/^Company (\w+), (\d+)/) ?? name.match(/^(\d+)\w* Company, .*?(\d+)$/);
  return letter ? `${letter[1]}/${letter[2]}` : name.replace(/^(Battlegroup|Kampfgruppe) /, '');
}

/** Day 1 is the first day of the campaign. */
export function dateOf(startDate: string, day: number): string {
  const d = new Date(`${startDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + day - 1);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
}

/** Which army a side leads in this campaign: the one that fought on its ground. */
/** Snow or summer, from its first battlefield. */
export const seasonIn = (def: CampaignDef): 'winter' | 'summer' => (placeText(def.regions.find((r) => r.battleMap)?.battleMap ?? '').winter ? 'winter' : 'summer');
export const nationIn = (def: CampaignDef, side: Side): Nation => nationOn(def.regions.find((r) => r.battleMap)?.battleMap ?? '', side);
