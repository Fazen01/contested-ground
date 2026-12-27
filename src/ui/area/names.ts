import type { CampaignDef, Nation, Side } from '../../shared/index.ts';
import { nationOn, placeText } from '../game/places.ts';

/** What a marker says: "E/117" for Company E, 117th Infantry, "Heintz" for Battlegroup Heintz, "GR 105", "7 Gds" for a Guards division. */
const SHORT: [RegExp, string][] = [
  [/^Company (\w+), (\d+).*$/, '$1/$2'], [/^(\d+)\w* Company, .*?(\d+)$/, '$1/$2'], [/^Grenadier Regiment (\d+)$/, 'GR $1'], [/^Battlegroup of the (\d+)\w+ Panzer Division$/, '$1 Pz'], [/^Heavy Tank Regiment /, ''],
  [/^Corps Detachment (\w+)$/, 'Corps $1'], [/^Assault guns$/, 'StuGs'], [/^(\d+)\w+ Guards Cavalry Division$/, '$1 Cav'], [/^(\d+)\w+ Guards .*Division$/, '$1 Gds'], [/^(\d+)\w+ Rifle Division$/, '$1 Rifle'], [/^(\d+)\w+ Tank Corps$/, '$1 Tank'], [/^(Battlegroup|Kampfgruppe) /, ''], [/^The garrison of .*$/, 'Garrison'],
];
export const shortGroup = (name: string): string => { const rule = SHORT.find(([re]) => re.test(name)); return rule ? name.replace(rule[0], rule[1]) : name; };

/** Day 1 is the first day of the campaign. */
export function dateOf(startDate: string, day: number): string {
  const d = new Date(`${startDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + day - 1);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
}

/** The rules write the day of a campaign as a number. Day 0 is some time before it, on another front. */
export const whenIn = (startDate: string) => (day: string, place: string): string => [/^\d+$/.test(day) ? (Number(day) ? dateOf(startDate, Number(day)) : '') : day, place].filter(Boolean).join(', ');
/** Snow or summer, from its first battlefield. */
export const seasonIn = (def: CampaignDef): 'winter' | 'summer' => (placeText(def.regions.find((r) => r.battleMap)?.battleMap ?? '').winter ? 'winter' : 'summer');
/** Which army a side leads in this campaign: the one that fought on its ground. */
export const nationIn = (def: CampaignDef, side: Side): Nation => nationOn(def.regions.find((r) => r.battleMap)?.battleMap ?? '', side);
