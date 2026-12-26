import type { Side } from '../../shared/index.ts';

/** Words for each battle map: what the ground is like and what each side is there to do. Facts from maps/<id>/NOTES.md. */
export interface PlaceText {
  title: string;
  where: string;
  when: string;
  hour: number;
  /** Who attacked in reality. */
  attacker: Side;
  ground: string;
  attack: Record<Side, string>;
  defend: Record<Side, string>;
  enemy: Record<Side, string>;
}
const FALLBACK: PlaceText = {
  title: 'Practice ground', where: 'Normandy', when: 'July 1944', hour: 6, attacker: 'allied',
  ground: 'A lane, two hedges and one farm.',
  attack: { allied: 'Take the farm and hold it.', axis: 'Take the farm and hold it.' },
  defend: { allied: 'Keep the farm.', axis: 'Keep the farm.' },
  enemy: { allied: 'German infantry, somewhere behind the second hedge.', axis: 'American infantry in the lane to the south.' },
};
const PLACES: Record<string, PlaceText> = {
  testfield: FALLBACK,
  hill192: {
    title: 'Hill 192', where: 'East of Saint-Lô', when: '11 July 1944', hour: 6.25, attacker: 'allied',
    ground: 'A gentle slope cut into small fields by earth banks and hedges. From the top you can see into the far half of every field. There is always a hidden way, and it is always longer.',
    attack: {
      allied: 'Climb the hill one hedge at a time, clear Cloville, and take the top. Where they can see you, their mortars will follow.',
      axis: 'Win back the hill before they have dug in on it.',
    },
    defend: {
      allied: 'Keep the top. If it falls, they see every road behind us.',
      axis: 'Hold the top. Give up fields if you must, but make each one cost them time and men.',
    },
    enemy: {
      allied: 'Paratroopers of the 3rd Parachute Division. They have had a month to dig into the banks. Expect machine guns in the far corners of the fields, and mortars on the middle.',
      axis: 'Infantry of the 2nd Division with engineers and some Shermans. Heavy artillery behind them.',
    },
  },
};
export const placeText = (id: string, name?: string): PlaceText => PLACES[id] ?? { ...FALLBACK, title: name ?? id, ground: '' };
