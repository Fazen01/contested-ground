/** How the five areas talk to each other. Each area exports exactly these from its index.ts. */
import type { BattleEvent, BattleResult, BattleSetup, Order, OrderKind, OrderReply, Placement, Post, SideView } from './battle.ts';
import type { CampaignDef, CampaignOrder, CampaignState } from './campaign.ts';
import type { BattleMap } from './map.ts';
import type { Rng, Vec2 } from './math.ts';
import type { Side, TeamRecord, TeamTemplate, VehicleDef, WeaponDef } from './units.ts';

/** src/sim: the battle itself. No graphics, no clock, no Math.random. */
export interface Battle {
  readonly tick: number;
  /** One tick = 1/10 second. */
  step(): void;
  order(side: Side, order: Order): OrderReply;
  view(side: Side): SideView;
  /** Events since the last call, only what this side could notice. Without a side: everything (replays, tests). */
  events(side?: Side): BattleEvent[];
  /** Metres seen from a point: 0 = hidden, 1 = clear, between = partly hidden. For the sight tool. */
  sight(from: Vec2, eyeHeight: number, to: Vec2): { clear: number; blockedBy?: string };
  /** Danger along a path as this side knows it, one value (0 to 1) per few metres. */
  danger(side: Side, path: Vec2[]): number[];
  /** The way a team would really take through gates and gaps, shown before the order is given. Changes nothing. null = no way there. */
  route?(team: string, order: OrderKind, path: Vec2[]): { points: Vec2[]; seconds: number } | null;
  /** Where the men of a team would lie if they were sent there, what is in front of each, and how much of him it covers against fire from the front, 0 to 1. For the preview of an order. Changes nothing. With `facing` before the first step: where they would stand if they were placed there, looking that way. */
  posts?(team: string, order: OrderKind, at: Vec2, facing?: number): Post[];
  result(): BattleResult | null;
  /** The minutes after the battle: call it instead of `step` once there is a result, as long as somebody still looks. Nobody shoots, the wounded are helped, both sides are seen. The result does not change. */
  after?(): void;
  /** Changes when anything differs. Used to prove that battles repeat exactly. */
  checksum(): number;
}
export interface SimModule {
  createBattle(setup: BattleSetup): Battle;
  weapons: Record<string, WeaponDef>;
  vehicles: Record<string, VehicleDef>;
  templates: Record<string, TeamTemplate>;
  /** Fills a template with named men. */
  raiseTeam(template: string, id: string, rng: Rng): TeamRecord;
}

/** src/ai: the enemy commander. It gets a SideView, so it cannot cheat. */
export interface Commander {
  /** Called about once a second. */
  think(view: SideView): Order[];
  /** What it believes and plans, in words. For debugging and for the review after the battle. */
  explain(): { intent: string; plan: string[]; beliefs: string[] };
}
export interface AiModule {
  createCommander(side: Side, setup: Omit<BattleSetup, 'forces'>, rng: Rng, style?: string): Commander;
  /** Where the computer puts its teams before the battle. Goes into ForceSetup.placement. */
  deploy?(side: Side, setup: Omit<BattleSetup, 'forces'>, teams: TeamRecord[], templates: Record<string, TeamTemplate>,
    rng: Rng, style?: string): Record<string, Placement>;
}

/** src/mapgen: turns maps/<id>/map.ts into a BattleMap. */
export interface MapModule {
  mapIds(): string[];
  loadMap(id: string): Promise<BattleMap>;
}

/** src/render: draws a battle. Never changes it. */
export interface BattleScene {
  /** Dark stains where men were hit. The player can turn it off at any moment, also in a battle: false = draw none, bandages stay. Left out = draw them. */
  blood?: boolean;
  /** Pass the newest view, and how far we are towards the next tick (0 to 1), for smooth movement. */
  draw(view: SideView, blend: number, dtSeconds: number): void;
  play(events: BattleEvent[]): void;
  camera: {
    centre: Vec2;
    /** Metres across the screen. */
    width: number;
    tilt: number;
    turn: number;
  };
  /** Screen pixels to ground, and the team under the pointer. */
  pick(px: number, py: number): { at: Vec2; team?: string; contact?: string; building?: string } | null;
  toScreen(at: Vec2, lift?: number): { x: number; y: number };
  overlay: {
    selected: string[];
    paths: { points: Vec2[]; danger?: number[]; kind: string }[];
    sight?: { from: Vec2; eyeHeight: number; clear: (to: Vec2) => number } | undefined;
    zones: { outline: Vec2[]; tone: 'own' | 'enemy' | 'neutral' }[];
  };
  resize(): void;
  stats(): { fps: number; drawCalls: number; triangles: number };
  dispose(): void;
}
/** A team standing on a piece of ground, for the army screen. */
export interface TeamStage {
  show(team: TeamRecord, season: BattleMap['season']): void;
  showWeapon(id: string | null): void;
  /** Soldier under the pointer. */
  pick(px: number, py: number): string | null;
  /** Turns the camera a little towards one man. null = back to the whole team. */
  mark?(id: string | null): void;
  /** Where a man's head is on the canvas right now, in CSS pixels. null = not in the picture. Ask again for every frame. */
  toScreen?(id: string): { x: number; y: number } | null;
  dispose(): void;
}
export type Quality = 'low' | 'medium' | 'high';
export interface RenderModule {
  createBattleScene(canvas: HTMLCanvasElement, map: BattleMap, quality: Quality): Promise<BattleScene>;
  createTeamStage(canvas: HTMLCanvasElement): Promise<TeamStage>;
}

/** src/campaign: the map of the whole area. */
export interface CampaignModule {
  campaigns: Record<string, CampaignDef>;
  /** odds: how strong the other side is, 0.8 to 1.25. It changes its men, shells, supply and reinforcements, never the rules of a battle. */
  start(def: string, player: Side, seed: number, odds?: number): CampaignState;
  allowed(state: CampaignState, side: Side): CampaignOrder[];
  /** Why this order cannot be given now, in plain words. null = it can. */
  explain?(state: CampaignState, order: CampaignOrder): string | null;
  /** What the computer would order for this side. `advance` already does it for the side that is not the player. */
  plan?(state: CampaignState, side: Side): CampaignOrder[];
  /** A quick result without playing, for battles the player leaves to his officers and for tests. */
  settle?(state: CampaignState, battle: PendingBattle): BattleResult;
  /** How supply reaches a group: the regions on the way from the base, or null if it is cut off. */
  supplyLine?(state: CampaignState, group: string): string[] | null;
  /** Resolves one phase and returns the battles to fight. Without battles the clock moves on at once. */
  advance(state: CampaignState, orders: CampaignOrder[]): { state: CampaignState; battles: PendingBattle[] };
  /** Puts a finished battle back into the campaign. After the last one the phase ends: supply, rest, digging in, weather. */
  finish(state: CampaignState, battle: PendingBattle, result: BattleResult): CampaignState;
}
export interface PendingBattle {
  region: string;
  groups: Record<Side, string[]>;
  setup: BattleSetup;
  /** Every team that could be sent, and the points they may cost together. setup.forces holds a sensible first choice. */
  pool?: Record<Side, TeamRecord[]>;
  points?: Record<Side, number>;
}

/** src/audio */
export interface AudioModule {
  start(): Promise<void>;
  play(events: BattleEvent[], listener: { at: Vec2; width: number }): void;
  ui(sound: 'click' | 'confirm' | 'refuse' | 'page'): void;
  setVolume(channel: 'master' | 'battle' | 'voices' | 'ambient' | 'ui', value: number): void;
}

/** src/ui: owns the page and connects the rest. */
export interface UiModule {
  startApp(root: HTMLElement): Promise<void>;
}
