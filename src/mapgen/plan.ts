import type { BattleMap, Building, LineKind, MapScars, Place, Prop, Surface, Tree } from '../shared/index.ts';
import type { P } from './geometry.ts';
import type { SnowPlan } from './winter.ts';

/**
 * A map as a person describes it. compose() in compose.ts turns it into a complete BattleMap: it bends lines the way
 * hedges and lanes really run, joins them, divides big blocks into fields, opens gates, plants, builds and wears down.
 * Everything that decides the battle should be placed by hand here. The rest may be filled in by itself.
 */
export interface MapPlan {
  id: string;
  name: string;
  width: number;
  height: number;
  seed: number;
  season: BattleMap['season'];
  ground: GroundPlan;
  roads: RoadPlan[];
  /** Hedges, walls, fences, ditches, streams, trenches. In order: a later line may end on an earlier one. */
  lines: LinePlan[];
  /** How closed areas larger than this are divided by themselves (square metres). 0 = never. */
  divide: { largest: number; smallest: number; kind?: LineKind; hedge?: Partial<HedgeStyle> };
  /** 'few': no extra holes between fields, only what is needed to reach every field, and from the lanes where possible. */
  openings?: 'normal' | 'few';
  fields: FieldPlan[];
  /** Open ground (flood meadows, commons) that is never divided by hedges, whatever its size. */
  open?: P[][];
  /** Used for fields that are not described, in this mix. */
  mix: Partial<Record<FieldUse, number>>;
  woods?: WoodPlan[];
  rivers?: RiverPlan[];
  /** Ways over water. The ground is raised to a deck between the two ends. */
  bridges?: BridgePlan[];
  /** Rows of houses along a street, with their plots behind them. */
  streets?: StreetPlan[];
  /** Clay houses with yard, barn, wattle fence and garden along a village street. */
  homesteads?: HomesteadPlan[];
  /** Snow on everything, for `season: 'winter'` and `'thaw'`. */
  snow?: SnowPlan;
  /** Ground that is empty on purpose, because crossing it is the idea of the map. */
  bare?: { name: string; outline: P[] }[];
  /** Built-up places: no hedge banks along the roads here, houses and walls stand at the street. */
  villages?: P[][];
  /** Surfaces painted by hand: yards, gardens, mud, rubble. */
  patches?: {
    outline: P[];
    surface: Surface;
    soft?: number;
    /** Grass instead of corn, and nothing else: the ground behind houses. */
    overCrops?: boolean;
  }[];
  buildings: BuildingPlan[];
  /**
   * How badly the place was hit: the share of houses that are burnt out or a heap, and the share that a shell has gone through. The others are nearly whole. Which house gets what is worked
   * out in fate.ts. Without it every house keeps the damage it was built with.
   */
  harm?: { wrecked: number; hit: number };
  /** Extra openings in the nearest hedge or wall. */
  gaps?: { at: P; width?: number; kind?: 'gate' | 'hole' | 'ford' }[];
  /** Prepared positions: a trench this long behind the nearest hedge or wall, on the side where the point is. */
  dugIn?: { at: P; long: number }[];
  /** Paths people and cows have walked. Only seen on the ground. */
  paths?: P[][];
  trees?: { at: P; kind: Tree['kind']; crown?: number; height?: number }[];
  rows?: { line: P[]; kind: Tree['kind']; every: number }[];
  /** kind, x, y, heading in degrees. */
  props?: [kind: string, x: number, y: number, heading?: number][];
  /** Shell holes from before the battle: how many, and where they are densest. */
  shelled?: { at: P; radius: number; craters: number }[];
  before?: Partial<MapScars>;
  places: (Omit<Place, 'at'> & { at: P })[];
  /** The first zone of each role is the main one. `use: 'start'` lets teams start in another one too. `home`: where this side leaves the map, if the edge behind its zone is wrong. */
  zones: { role: 'attacker' | 'defender'; name: string; outline: P[]; use?: 'start' | 'reserves'; home?: P }[];
  views: { name: string; at: P; width: number }[];
  /**
   * Ways to attack, for the checker and for people. Each needs a real drawback. Where a way crosses a hedge or wall without an opening
   * nearby, one is made (a gate for vehicles, a hole for men), unless the way is `closed`: then breaking through is the point.
   */
  approaches: { name: string; path: P[]; drawback: string; vehicles?: boolean; closed?: boolean }[];
  /**
   * Long views that are there on purpose: from here you may see far. With `eye` (metres above the ground) it is also a place
   * where the defender watches from, and the checker counts how much of each way to attack it sees.
   */
  longViews: { name: string; from: P; radius: number; eye?: number }[];
}

export interface GroundPlan {
  /** Metres between the numbers in `heights`. */
  step: number;
  /** First row is the south edge, west to east. */
  heights: number[][];
  /** Subtracted from all heights, so that numbers near zero come out. */
  base?: number;
  /** Folds (depth above 0) and ridges (below 0) that the coarse heights miss. With `opens` they begin narrow and shallow and are full after this many metres. */
  folds?: { path: P[]; depth: number; width: number; opens?: number }[];
  /** Small unevenness in metres. */
  rough?: number;
}

export interface RoadPlan {
  id: string;
  points: P[];
  surface: 'pavedRoad' | 'dirtRoad' | 'track' | 'mud';
  /** Metres between the worn edges. */
  width: number;
  traffic?: number;
  /** Metres below the fields beside it. */
  sunken?: number;
  /** Which sides have a hedge bank. Left and right in the direction of the points. */
  hedges?: 'both' | 'left' | 'right';
  hedge?: Partial<HedgeStyle>;
  /** Tanks must be able to use it. Default true. */
  vehicles?: boolean;
}

export interface RiverPlan {
  id: string;
  points: P[];
  width: number;
  /** Height of the water in the same numbers as the ground heights. */
  level: number;
  /** Metres over which the bank falls to the water. */
  bank: number;
  /** Trees along the banks per 100 metres and side. */
  trees?: number;
  kinds?: Tree['kind'][];
}

export interface BridgePlan {
  id: string;
  from: P;
  to: P;
  width: number;
  /** Stone bridges have walls at the side that give cover. A footbridge lies just above the water. A ruined one hangs in the river: men only. Floes: ice that has jammed in a bend, men only as well. */
  kind: 'stone' | 'footbridge' | 'wreck' | 'ruined' | 'floes';
  /** How much higher the middle is than the ends. */
  rise?: number;
}

export interface HomesteadPlan {
  id: string;
  /** Along the street, in the order of the numbers. */
  line: P[];
  side: 'left' | 'right';
  /** Width of the plots. */
  plot: [number, number];
  /** How far the gardens reach. */
  deep: number;
  empty?: number;
  damage: [number, number];
}

export interface StreetPlan {
  id: string;
  /** Along the house fronts, in the order of the numbers. */
  line: P[];
  /** The houses stand on this side of the line and look back at it. */
  side: 'left' | 'right';
  /** Width of house fronts. */
  front: [number, number];
  /** Depth of houses. */
  deep: [number, number];
  /** Metres between houses. 0 = wall to wall. */
  between: [number, number];
  /** Chance that a house is missing (a yard entrance, a bomb gap). */
  empty?: number;
  damage: [number, number];
  /** Depth of the plots behind. 0 = none. */
  plot?: number;
  /** In a town: how far the courts behind the houses reach. Long wings run into them from the street houses, some end in a building across, and walls stand between neighbours. */
  courts?: number;
  /** What the walls and roofs are made of, one of these for each house. Without it: stone, slate and tiles, as in Normandy. */
  walls?: NonNullable<BuildingPlan['walls']>[];
  roofs?: NonNullable<BuildingPlan['roof']>[];
  /** Share of the houses that have only one floor. Without it about a quarter. */
  single?: number;
  kinds?: Building['kind'][];
}

export interface HedgeStyle {
  width: number;
  height: number;
  /** Trees per 100 metres. */
  trees: number;
}

export interface LinePlan extends Partial<HedgeStyle> {
  id?: string;
  kind?: LineKind;
  points: P[];
  /** Keep it exactly straight between the points (walls, wire, trenches). Default: only hedges and streams bend. */
  straight?: boolean;
  /** The ends stay exactly here. Without it they are pulled to the nearest line, so that no accidental slit is left. */
  loose?: boolean;
  /** Soft curve through the points. */
  curved?: boolean;
  /** Do not cut it where a road crosses. */
  overRoads?: boolean;
}

export type FieldUse =
  | 'pasture' | 'meadow' | 'cutHay' | 'orchard' | 'oldOrchard' | 'lowOrchard' | 'wheat' | 'crops' | 'ploughed' | 'garden' | 'wood' | 'waste' | 'yard' | 'leave';

export interface FieldPlan {
  /** Any point inside the field. */
  at: P;
  use: FieldUse;
  /** Never divide this field. */
  whole?: boolean;
  /** Direction of tree rows, degrees. */
  rows?: number;
}

export interface WoodPlan {
  outline: P[];
  /** Metres between trunks. */
  spacing: number;
  kinds: Tree['kind'][];
  /** Undergrowth: bushes per 100 square metres. */
  bushes?: number;
}

export interface BuildingPlan {
  id?: string;
  kind: Building['kind'];
  at: P;
  /** Metres along the front, and from front to back. */
  size: [long: number, deep: number];
  /** A wing at the back, at the left or right end as seen from the street: so many metres wide, so many metres out into the yard. The house becomes an L. */
  wing?: { end: 'left' | 'right'; long: number; deep: number };
  /** Leave it as it is: no wing, no lean-to. For houses the idea of the map depends on. */
  alone?: boolean;
  /** The way the front looks, degrees: 0 = north, 90 = east. */
  front: number;
  storeys?: number;
  walls?: Building['walls'];
  roof?: Building['roof'];
  damage?: number;
  burnt?: boolean;
}

/** What blocks movement and gives cover among the small things. Radius and height in metres. */
export const SOLID: Record<string, NonNullable<Prop['solid']>> = {
  cart: { radius: 1.2, height: 1.4 }, hayWagon: { radius: 1.6, height: 2.6 }, haystack: { radius: 2.2, height: 3 },
  well: { radius: 0.9, height: 1 }, trough: { radius: 0.8, height: 0.7 }, woodpile: { radius: 1.3, height: 1.4 },
  ciderPress: { radius: 1.6, height: 1.2 }, dungHeap: { radius: 2, height: 1.1 }, logPile: { radius: 1.4, height: 1.1 },
  calvary: { radius: 0.6, height: 3.2 }, deadCow: { radius: 0.9, height: 0.7 }, deadHorse: { radius: 0.9, height: 0.7 }, rubblePile: { radius: 1.8, height: 1.25 },
  barrel: { radius: 0.4, height: 0.9 }, boat: { radius: 1.2, height: 0.7 }, pump: { radius: 0.4, height: 1.2 }, planks: { radius: 1.2, height: 0.8 },
  millstone: { radius: 0.9, height: 0.4 },
  // A transport aircraft: the fuselage in the middle, and its two ends as parts of their own that nobody draws. Wings stop no bullet.
  ju52: { radius: 1.7, height: 2.4 }, ju52Burnt: { radius: 1.6, height: 1.2 }, ju52Part: { radius: 1.5, height: 2.1 },
  sandbags: { radius: 0.9, height: 0.9 }, henhouse: { radius: 1.2, height: 1.6 }, roller: { radius: 0.8, height: 0.9 },
};
