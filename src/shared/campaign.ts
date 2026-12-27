import type { Vec2 } from './math.ts';
import type { MapScars } from './map.ts';
import type { BattleResult, SupportAsset, Weather } from './battle.ts';
import type { Medal, Side, SoldierRecord, TeamRecord } from './units.ts';

export type Phase = 'morning' | 'afternoon' | 'night';

/** Fixed facts about a campaign. */
export interface CampaignDef {
  id: string;
  name: string;
  startDate: string;
  days: number;
  regions: Region[];
  roads: { a: string; b: string; kind: 'main' | 'minor' | 'bridge' }[];
  /** Regions where supply enters. */
  supply: Record<Side, string[]>;
  intro: string;
}

/** One area on the campaign map. Each has its own battle map. */
export interface Region {
  id: string;
  name: string;
  battleMap: string;
  /** Outline on the campaign map, 0 to 1000 in both directions, y = north. */
  outline: Vec2[];
  centre: Vec2;
  terrain: 'bocage' | 'village' | 'town' | 'ridge' | 'river' | 'open' | 'valley';
  value: 1 | 2 | 3;
  note: string;
  /** Behind the front of this side: troops and supply come in here. No battles, and the other side cannot enter. battleMap is empty. */
  base?: Side;
}

export interface Battlegroup {
  id: string;
  name: string;
  side: Side;
  region: string;
  teams: TeamRecord[];
  /** 0 to 1. */
  supply: number;
  cohesion: number;
  digIn: number;
  stance: 'attack' | 'hold' | 'rest' | 'support' | 'scout';
  /** The region that it supports or scouts. */
  target?: string;
  /** Took new ground on this day. It must bring up guns and ammunition overnight before it can go further into the enemy. */
  tookDay?: number;
  /** One line on who they are, for the area map. */
  story?: string;
  /** Men it had when it came to the front. Its strength today is measured by it. */
  full?: number;
}

/** A man who will not be there tomorrow. For the roll at the end of the campaign. */
export interface Fallen {
  name: string; rank: string; group: string; side: Side; day: number; place: string; how: 'dead' | 'captured' | 'evacuated';
  /** The man himself with his whole story. For the dead and the captured of the player's side. */
  man?: SoldierRecord;
}

/** A medal or a new rank. It is on its way until `day`, and must not be shown before `given` is set. */
export interface Honour {
  soldier: string;
  /** Name and rank at the time of the deed. */
  name: string;
  rank: string;
  group: string;
  side: Side;
  day: number;
  given?: boolean;
  /** Either a medal, */
  medal?: Medal;
  /** or a new rank, because he leads a team now that has lost its leader. */
  promoted?: string;
  /** He did not live to see it. */
  posthumous?: boolean;
}

export interface CampaignState {
  def: string;
  seed: number;
  day: number;
  phase: Phase;
  weather: Weather;
  player: Side;
  /** How strong the other side is, chosen at the start: 0.8 = weaker than it was, 1 (or left out) = as it was, 1.25 = stronger. The same numbers as in a quick battle. */
  odds?: number;
  holders: Record<string, Side | 'none'>;
  groups: Battlegroup[];
  scars: Record<string, MapScars>;
  support: Record<Side, SupportAsset[]>;
  /** What each side knows about enemy groups. */
  intel: Record<Side, { group: string; region: string; confidence: number; day: number }[]>;
  battles: { day: number; phase: Phase; region: string; result: BattleResult }[];
  diary: { day: number; phase: Phase; text: string }[];
  /** Regions with a battle that has not been fought yet. The clock moves on when the last one is finished. */
  pending?: string[];
  /** Groups that marched or fought in this phase. They get neither rest nor time to dig. */
  busy?: string[];
  /** Which region each battery supports in this phase: asset id to region id. */
  assigned?: Record<string, string>;
  /** Wounded men who may come back. */
  hospital?: { soldier: SoldierRecord; team: string; group: string; day: number }[];
  /** Groups that arrive later: the enemy's are not known to the player. */
  coming?: { group: Battlegroup; day: number }[];
  fallen?: Fallen[];
  /** Medals for bravery and promotions, those on their way and those that have been given. Medals for wounds are only on the men themselves. */
  honours?: Honour[];
  /** For campaigns about a way out: phases that the way has been open without a break. */
  open?: number;
  /** Set when it is over. */
  outcome?: { winner: Side | 'none'; title: string; text: string };
}

export type CampaignOrder =
  | { type: 'move'; group: string; to: string }
  | { type: 'stance'; group: string; stance: Battlegroup['stance']; target?: string }
  | { type: 'relieve'; group: string; other: string }
  | { type: 'assignSupport'; asset: string; region: string };
