import type { Vec2 } from './math.ts';

/** One battle map, ready to play. Built by src/mapgen, read by the battle rules, the renderer and the AI. */
export interface BattleMap {
  id: string;
  name: string;
  /** Metres. */
  width: number;
  height: number;
  /** Fixes all decoration, so a map always looks the same. */
  seed: number;
  season: 'summer' | 'autumn' | 'winter' | 'thaw';
  /** Ground height at grid corners, row by row from the south-west: (cols) x (rows) values. */
  ground: { cell: number; cols: number; rows: number; h: Float32Array };
  /** Surface code per square metre, row by row from the south-west: index = floor(y) * width + floor(x). */
  surface: Uint8Array;
  /** Centre lines of roads and tracks, when known. Only for looks (ruts, verges, camber): the ground itself is in `surface`. */
  roads?: RoadLine[];
  lines: LineFeature[];
  buildings: Building[];
  trees: Tree[];
  props: Prop[];
  places: Place[];
  zones: DeployZone[];
  /**
   * What the war did to this place before the first battle here: shell holes, broken hedges, wrecks, old trenches.
   * Used when BattleSetup has no scars of its own. The campaign starts from it.
   */
  before?: MapScars;
  /** Good camera spots for screenshots and review. */
  views: { name: string; at: Vec2; width: number }[];
}

/** Index in this list = code in BattleMap.surface. Only add at the end. */
export const SURFACES = [
  'grass', 'tallGrass', 'dirtRoad', 'pavedRoad', 'track', 'ploughed', 'wheat', 'orchardFloor',
  'forestFloor', 'mud', 'shallowWater', 'deepWater', 'rubble', 'courtyard', 'sand', 'snow',
  'deepSnow', 'ice', 'garden', 'marsh', 'stubble', 'crops',
  /** Taller than a man, on wet ground. Inside nobody sees or is seen. */
  'reeds',
] as const;
export type Surface = (typeof SURFACES)[number];

export interface RoadLine {
  points: Vec2[];
  /** Metres between the edges of the worn part. */
  width: number;
  surface: Surface;
  /** 0 = a cart now and then, 1 = heavy army traffic. */
  traffic?: number;
}

export type LineKind =
  | 'bocage' | 'hedge' | 'stoneWall' | 'fence' | 'wire' | 'ditch' | 'sunkenLane' | 'stream' | 'trench' | 'railway';

export interface LineFeature {
  id: string;
  kind: LineKind;
  points: Vec2[];
  /** Metres. For bocage: total width of the bank with its bushes. */
  width: number;
  /**
   * Metres above the ground. Bocage: top of the bushes, the earth bank inside is about 40% of it, at most 1.5 m.
   * For ditch, sunkenLane, stream and trench: depth BELOW the surrounding ground. The ground grid does not contain it.
   */
  height: number;
  /**
   * When the line is not equally high or deep everywhere: the value at each point, straight in between. Used where a sunken lane rises to
   * the level of a crossroads. `height` stays a fair average for whoever does not need more.
   */
  heights?: number[];
  /** Openings, as distance along the line. */
  gaps: { from: number; to: number; kind: 'gate' | 'hole' | 'ford' }[];
}

export interface Building {
  id: string;
  kind: 'farmhouse' | 'barn' | 'house' | 'shop' | 'church' | 'shed' | 'manor' | 'factory' | 'ruin' | 'bunker';
  /** Outline, counter-clockwise. */
  outline: Vec2[];
  storeys: number;
  storeyHeight: number;
  walls: 'stone' | 'brick' | 'timber' | 'concrete' | 'clay';
  roof: 'slate' | 'tile' | 'thatch' | 'tin' | 'none';
  /**
   * Which outline edge (edge 0 goes from corner 0 to corner 1), how far along it to the MIDDLE of the opening (metres),
   * and on which storey (0 = ground). Doors start at the floor and are 2.1 m high. Windows go from 0.9 to 2.1 m.
   */
  openings: { edge: number; at: number; width: number; storey: number; kind: 'door' | 'window' | 'breach' }[];
  /** Inner walls on the ground plan, the same on every storey. doorAt: metres from a to the middle of a 1 m door. */
  innerWalls: { a: Vec2; b: Vec2; doorAt?: number }[];
  /** 0 = whole, 1 = heap of rubble. */
  damage: number;
  /** Burnt out before the battle: walls, gables and chimneys stand, nothing of wood is left. The damage is 0.8 or more then. */
  burnt?: boolean;
}

export interface Tree {
  at: Vec2;
  kind: 'oak' | 'apple' | 'poplar' | 'elm' | 'pine' | 'birch' | 'willow' | 'bush' | 'stump' | 'deadTree';
  /** Crown radius and total height in metres. */
  crown: number;
  height: number;
}

export interface Prop {
  at: Vec2;
  heading: number;
  kind: string;
  /** Blocks movement and gives cover when set. */
  solid?: { radius: number; height: number };
}

/** A named spot worth holding. */
export interface Place {
  id: string;
  name: string;
  at: Vec2;
  radius: number;
  /** 1 = minor, 3 = decides the battle. */
  value: 1 | 2 | 3;
}

export interface DeployZone {
  role: 'attacker' | 'defender';
  /** For choosing between start positions, e.g. "north road". */
  name: string;
  outline: Vec2[];
  /**
   * The first zone of a role is always for starting. Others are where reserves arrive, unless they say 'start':
   * then teams may be placed there too, for example men who are cut off, or who have already crossed the river.
   */
  use?: 'start' | 'reserves';
  /** The point at the edge of the map where this side came from, and where its men go when they have had enough. Without it: the edge behind the zone, seen from the enemy. */
  home?: Vec2;
}

/** Where a side may place its teams before the battle. */
export function startZones(map: { zones: DeployZone[] }, role: DeployZone['role']): DeployZone[] {
  return map.zones.filter((z) => z.role === role).filter((z, i) => i === 0 || z.use === 'start');
}

/** What earlier battles did to this ground. The campaign stores it and gives it to the next battle here. */
export interface MapScars {
  craters: { at: Vec2; radius: number }[];
  /** breaches: holes blown into the walls, like Building.openings of kind 'breach'. */
  buildings: { id: string; damage: number; breaches?: { edge: number; at: number; width: number; storey: number }[] }[];
  gaps: { lineId: string; from: number; to: number }[];
  wrecks: { vehicle: string; at: Vec2; heading: number; burnt: boolean }[];
  trenches: Vec2[][];
  tracks: Vec2[][];
}
