import type { Vec2 } from './math.ts';
import type { MapScars } from './map.ts';
import type { BattleResult, SupportAsset, Weather } from './battle.ts';
import type { Side, TeamRecord } from './units.ts';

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
}

export interface CampaignState {
  def: string;
  seed: number;
  day: number;
  phase: Phase;
  weather: Weather;
  player: Side;
  holders: Record<string, Side | 'none'>;
  groups: Battlegroup[];
  scars: Record<string, MapScars>;
  support: Record<Side, SupportAsset[]>;
  /** What each side knows about enemy groups. */
  intel: Record<Side, { group: string; region: string; confidence: number; day: number }[]>;
  battles: { day: number; phase: Phase; region: string; result: BattleResult }[];
  diary: { day: number; phase: Phase; text: string }[];
}

export type CampaignOrder =
  | { type: 'move'; group: string; to: string }
  | { type: 'stance'; group: string; stance: Battlegroup['stance']; target?: string }
  | { type: 'relieve'; group: string; other: string }
  | { type: 'assignSupport'; asset: string; region: string };
