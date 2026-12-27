import type { Vec2 } from './math.ts';
import type { BattleMap, MapScars } from './map.ts';
import type { Role, Side, TeamKind, TeamRecord } from './units.ts';

export type Weather = 'clear' | 'overcast' | 'rain' | 'fog' | 'snow';

/** Everything needed to start a battle. The same setup and the same orders always give the same battle. */
export interface BattleSetup {
  seed: number;
  map: BattleMap;
  scars?: MapScars;
  /** 24-hour clock, e.g. 5.5 = 05:30. Decides light and sight. */
  startHour: number;
  weather: Weather;
  /** Soft limit. When it passes, the attacker has failed to break through, the fighting does not just stop. */
  minutes: number;
  attacker: Side;
  forces: Record<Side, ForceSetup>;
}

export interface ForceSetup {
  teams: TeamRecord[];
  /** Arrive later at a map edge. */
  reserves: { teams: TeamRecord[]; afterMinutes: number; zone: string }[];
  support: SupportAsset[];
  /** 0 to 1. From the campaign: supply, rest and earlier results. */
  morale: number;
  /** Where teams start, by team id. The rules place teams without an entry inside their zone. */
  placement?: Record<string, Placement>;
  /** 0 to 1. How well the positions are prepared: 0 = just arrived, 0.5 = foxholes, 1 = trenches with cover overhead. */
  digIn?: number;
  /** Everybody is awake and at his weapon, also before dawn: a battery that has fired all night, a place that was attacked a few hours ago. Without it most of the defenders sleep before a night attack. */
  standTo?: boolean;
  /** 0 to 1. Share of the enemy's start positions this side knows about from patrols, as uncertain contacts at the start. */
  scouted?: number;
}

/** A start position, chosen on the placement screen or by the enemy commander. */
export interface Placement {
  at: Vec2;
  facing: number;
}

export interface SupportAsset {
  id: string;
  kind: 'mortarBattery' | 'howitzerBattery' | 'airStrike' | 'smokeBarrage' | 'flares';
  missions: number;
  /** From the call until the first ranging shell. */
  delaySeconds: number;
}

// ---------------------------------------------------------------- orders

export type OrderKind =
  | 'move' | 'fast' | 'sneak' | 'advance' | 'fire' | 'smoke' | 'hold' | 'ambush' | 'assault' | 'fallBack' | 'cancel';

export interface TeamOrder {
  type: 'team';
  teams: string[];
  order: OrderKind;
  /** Way points, or the target of fire and smoke. */
  path?: Vec2[];
  targetTeam?: string;
  /** For hold and ambush. */
  facing?: number;
  /** Ambush: open fire at this distance. Hold: do not fire further than this. */
  openFireAt?: number;
  /** Teams with the same signal wait until it is given. */
  signal?: 1 | 2 | 3;
  /** Add after the current order instead of replacing it. */
  queue?: boolean;
}
export type Order =
  | TeamOrder
  /** Placement. Only before the first step, and only inside an own zone. */
  | { type: 'place'; team: string; at: Vec2; facing?: number }
  | { type: 'signal'; signal: 1 | 2 | 3 }
  | { type: 'support'; asset: string; at: Vec2; spotter: string; radius: number }
  | { type: 'withdraw' }
  | { type: 'offerTruce' }
  | { type: 'answerTruce'; accept: boolean };

export type OrderReply =
  | { ok: true; warnings: string[] }
  /** Always plain words for the player, e.g. "Too exposed, needs smoke". */
  | { ok: false; reason: string };

// ---------------------------------------------------------------- what can be seen

export type Posture = 'stand' | 'crouch' | 'prone';
export type Nerve = 'steady' | 'shaken' | 'frozen' | 'fleeing' | 'surrendered';
export type Health = 'fit' | 'wounded' | 'down' | 'dead';

export interface SoldierView {
  id: string;
  name: string;
  role: Role;
  weapon: string;
  at: Vec2;
  /** Above the ground: 0 outside, more on upper floors. */
  lift: number;
  heading: number;
  posture: Posture;
  /** Drives the animation. */
  action: 'idle' | 'walk' | 'run' | 'crawl' | 'aim' | 'fire' | 'reload' | 'throw' | 'setup' | 'help' | 'hide' | 'fall';
  health: Health;
  nerve: Nerve;
  /** 0 to 1. */
  pinned: number;
  tired: number;
  rounds: number;
  inBuilding?: string;
  /** He loses blood and nobody has helped him yet. 'bad' = he dies of it within minutes if nobody comes. Gone as soon as he is bandaged. */
  bleeding?: 'slow' | 'bad';
  /** Sleeps beside his weapon. Defenders at night, until something wakes them. Only for own men and those who are seen. */
  asleep?: true;
  /** He carries mortar or gun shells on his back to the men at the tube. */
  burden?: 'shells';
}

export interface TeamView {
  id: string;
  template: string;
  /** From the template, so that nobody has to guess it from the name. */
  kind?: TeamKind;
  name: string;
  side: Side;
  at: Vec2;
  soldiers: SoldierView[];
  vehicle?: VehicleView;
  order: OrderKind | 'none';
  path: Vec2[];
  /** What they do right now and why, in plain words. Shown to the player. */
  status: { text: string; tone: 'calm' | 'busy' | 'trouble' | 'lost' };
  /** 0 to 1 of what they started with. */
  ammo: number;
  /** What is left by weapon id: rounds, shells, grenades. Only for own teams. */
  stock?: Record<string, number>;
  inCommand: boolean;
  /** The platoon has lost its command, and the sergeant of this team has taken it over. He can direct guns and pull others along like an officer, but only 55 m around him. */
  acting?: true;
  /** Orders that come after the current one, in turn. Only for own teams. */
  later?: { order: OrderKind; path: Vec2[]; facing?: number; signal?: 1 | 2 | 3 }[];
  /** The own vehicle, by team id, that they ride on. Climbing on is a `move` order with `targetTeam` set to that vehicle's team. */
  rides?: string;
  /** They have become one with this own team, by team id, until the battle is over: a `move`, `fast` or `sneak` order with `targetTeam` set to an own team on foot. Only their wounded are still listed here. */
  joined?: string;
  /** Set while the team waits for this signal. */
  waitsFor?: 1 | 2 | 3;
  /** 0 = nothing, 0.3 = scrape, 0.6 = foxholes, 1 = trench with cover overhead. */
  dugIn?: number;
}

export interface VehicleView {
  type: string;
  at: Vec2;
  heading: number;
  turretHeading: number;
  speed: number;
  state: 'ok' | 'immobilised' | 'gunDisabled' | 'abandoned' | 'knockedOut' | 'burning';
  /** Somebody looks out of the hatch: they see about three times as well, and he can be hit. Bullets on the armour make them shut it for a quarter of a minute. */
  open?: true;
}

/** An enemy as this side knows it. Never more than its men could know. */
/** A place for one man: where he would lie, and what is in front of him. `open` = nothing but grass. */
export interface Post {
  at: Vec2;
  behind: 'bank' | 'wall' | 'hedge' | 'ditch' | 'trench' | 'house' | 'thing' | 'hole' | 'open';
  /** How much of him is covered against fire from the front, 0 to 1. */
  cover: number;
}

export interface Contact {
  id: string;
  /** Best guess. */
  at: Vec2;
  /** Metres. The true position is somewhere inside. */
  uncertainty: number;
  level: 'sound' | 'suspected' | 'seen' | 'identified';
  guess: 'infantry' | 'machineGun' | 'gun' | 'mortar' | 'vehicle' | 'tank' | 'unknown';
  lastSeenTick: number;
  /** Set only while level is 'identified' and in sight right now. */
  team?: TeamView;
}

/** Everything one side is allowed to know. Both the player's screen and the enemy commander get this and nothing more. */
export interface SideView {
  side: Side;
  tick: number;
  hour: number;
  weather: Weather;
  /** How thick the fog still is: 1 as at the start, near 0 when it is almost gone. Left out when there is none. `weather` stays 'fog' until it is thin, then it becomes what is behind it. */
  mist?: number;
  map: BattleMap;
  own: TeamView[];
  contacts: Contact[];
  places: { id: string; holder: Side | 'none' | 'disputed' }[];
  support: { asset: SupportAsset; state: 'ready' | 'coming' | 'used' }[];
  ownMorale: number;
  /** Only a rough impression, never the real number. */
  enemyMood: 'unknown' | 'firm' | 'wavering' | 'breaking';
  truceOffered: boolean;
  scars: MapScars;
  smoke: { at: Vec2; radius: number; density: number }[];
  /** Metres per second that smoke drifts. */
  wind?: Vec2;
  /** Minefields this side knows about: its own, and those of the enemy that were found. */
  mines?: { at: Vec2; radius: number; own: boolean }[];
  /** Burning flares over the field right now. */
  flares?: { at: Vec2; radius: number; secondsLeft: number }[];
  /** Burning grain and burning houses right now. */
  fires?: { at: Vec2; radius: number; kind: 'field' | 'house'; building?: string }[];
  /** Houses with a thin smoke over the chimney: somebody is still at home. Everybody can see that. A team that takes such a house and has a quiet minute there may hear where the enemy is. */
  hearths?: { building: string; at: Vec2 }[];
}

// ---------------------------------------------------------------- events and result

/** Things that happen. The renderer, the sound and the message list all live from these. */
export type BattleEvent = { tick: number; at: Vec2 } & (
  | { type: 'shot'; weapon: string; from: Vec2; to: Vec2; fromLift: number; toLift: number; hit: boolean; shooter: string }
  | { type: 'explosion'; size: 'grenade' | 'mortar' | 'shell' | 'heavy' | 'charge' }
  /** A shell is coming down and can be heard: it lands at `at` in so many ticks. Only for the ear. Nobody may show the place or act on it. */
  | { type: 'incoming'; size: 'mortar' | 'heavy'; ticks: number }
  /** Aircraft come in low: their bombs land at `at` in so many ticks, and they fly towards `heading`. Everybody hears and sees them, whoever called them. Tell it ten to twelve seconds ahead. */
  | { type: 'aircraft'; ticks: number; heading: number }
  | { type: 'casualty'; soldier: string; team: string; side: Side; health: Health }
  | { type: 'nerve'; team: string; side: Side; to: Nerve; because: string }
  | { type: 'vehicleHit'; vehicle: string; result: 'bounce' | 'penetrate' | 'track' | 'burn' }
  | { type: 'buildingDamaged'; building: string; damage: number; breach?: { edge: number; at: number; width: number; storey: number } }
  | { type: 'lineBroken'; line: string; from: number; to: number }
  | { type: 'smoke'; radius: number }
  | { type: 'flare'; seconds: number }
  | { type: 'placeTaken'; place: string; by: Side }
  | { type: 'contact'; side: Side; contact: string; level: Contact['level'] }
  /** quiet: a small moment between two fights, about something true. It decides nothing. To be shown softly where it happens, without a sound and without slowing the clock. */
  | { type: 'shout'; team: string; side: Side; text: string; importance: 1 | 2 | 3; quiet?: true;
      /** What they offer to do. The player can say yes with one click, and this order is given. */
      offer?: Order }
  | { type: 'truce'; by: Side; state: 'offered' | 'accepted' | 'refused' }
  | { type: 'withdrawal'; side: Side }
);

export interface BattleResult {
  winner: Side | 'none';
  how: 'withdrawal' | 'surrender' | 'groundTaken' | 'truce' | 'exhausted' | 'destroyed';
  /** One sentence that explains why it ended like this. */
  summary: string;
  durationTicks: number;
  /** Teams after the battle, with wounds, deaths, ammo, experience and history updated. */
  teams: Record<Side, TeamRecord[]>;
  losses: Record<Side, { dead: number; wounded: number; captured: number; vehicles: number }>;
  places: { id: string; holder: Side | 'none' }[];
  scars: MapScars;
  /** Moments worth showing again. */
  highlights: { tick: number; at: Vec2; title: string; text: string }[];
}
