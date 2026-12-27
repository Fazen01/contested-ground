import type { Minefield } from './mines.ts';
import type { Statement } from './prisoners.ts';
import type {
  BattleEvent, BattleMap, BattleResult, BattleSetup, Contact, Health, MapScars, Nerve, OrderKind, Posture, Rng, Side, SoldierRecord, SupportAsset, TeamKind,
  Order, TeamRecord, TeamTemplate, Vec2, VehicleDef, WeaponDef,
} from '../shared/index.ts';
import { createRng } from '../shared/index.ts';
import type { Blaze } from './burning.ts';
import type { Solo } from './daring.ts';
import type { Book } from './deeds.ts';
import type { Errand } from './errands.ts';
import type { Folk } from './locals.ts';
import type { Way } from './nav.ts';
import { DANGER_CELL, Nav } from './nav.ts';
import type { Slot } from './slots.ts';
import { Slots } from './slots.ts';
import { VehicleNav } from './vnav.ts';
import { firstWords } from './quiet.ts';
import { noticed } from './see.ts';
import { matterOf, otherWords } from './words.ts';
import { World } from './world.ts';

/** Everything that changes during a battle. The other files in this folder are functions that work on it. */

export type Gait = 'walk' | 'run' | 'sneak' | 'crawl';
export type Act = 'idle' | 'walk' | 'run' | 'crawl' | 'aim' | 'fire' | 'reload' | 'throw' | 'setup' | 'help' | 'hide' | 'fall';

export interface Step {
  x: number;
  y: number;
  /** Floor of the house at the end of this step. */
  floor: number;
}

export interface Man {
  rec: SoldierRecord;
  id: number;
  team: Team;
  side: Side;
  level: number;
  /** What he has learned: the kind of team he came with. An engineer who joins the riflemen still knows a mine when he sees one. */
  trade: TeamKind;
  /** In charge of the team right now. */
  leads: boolean;
  x: number;
  y: number;
  house: number;
  floor: number;
  /** Height of the floor under his boots. */
  z: number;
  heading: number;
  pose: Posture;
  /** Head up, looking and shooting. Otherwise he makes himself small. */
  up: boolean;
  duckUntil: number;
  slot: Slot | null;
  inSlot: boolean;
  /** Depth of the hole he has dug for himself, in metres. */
  hole: number;
  health: Health;
  hurt: boolean;
  /** Tick at which an untreated man dies, or 0. */
  bleedOut: number;
  pinned: number;
  /** 0 to 1: how much a leader close by helps him, as of the last second. */
  led: number;
  nerve: number;
  base: number;
  mood: Nerve;
  moodSince: number;
  tired: number;
  weapon: WeaponDef;
  mag: number;
  /** The gun is on its legs and loaded. */
  ready: boolean;
  act: Act;
  /** Ticks until the present action is done. */
  busy: number;
  then: (() => void) | null;
  way: Step[];
  gait: Gait;
  /** Position on the way of the team, or -1 when he goes his own way. */
  track: number;
  /** Running for cover. He does not stop for a near miss. */
  dash: boolean;
  target: Man | null;
  spot: { x: number; y: number; z: number; spread: number } | null;
  aimed: number;
  /** How clearly he sees his target, 0 to 1. */
  sees: number;
  nextShot: number;
  lastShot: number;
  /** Where his last burst went. */
  aimX: number;
  aimY: number;
  /** Rounds through this barrel. */
  hot: number;
  lastMoved: number;
  lastNearMiss: number;
  /** Direction the latest fire came from. */
  fireFrom: Vec2 | null;
  /** What the other side knows about him: below 0.35 nothing, 1 seen, 2 recognised. */
  known: number;
  knownAt: number;
  /** Shots fired and enemies hit, for the story afterwards. */
  kills: number;
  shots: number;
  helped: number;
  /** Stood up to fire that stopped others. */
  brave: number;
  /** Stopped on the way because of fire. */
  halted: boolean;
  /** Whose gun he has taken over or is going to fetch. */
  fetch: Man | null;
  /** Sleeps beside his weapon until somebody wakes him. */
  rests: boolean;
  /** A wounded friend he looks after, or carries. */
  helps: Man | null;
  /** The team falls back: he does not bandage him here, he picks him up. */
  lifts: boolean;
  carries: Man | null;
  carriedBy: Man | null;
  /** Prisoner and guard. */
  guards: Man | null;
  guard: Man | null;
  /** On his way to the rear with his hands up. */
  sent: boolean;
  captured: boolean;
  /** Left the field in good order. */
  safe: boolean;
  lastCause: string;
  lastHitTick: number;
  /** Things he did that are worth a line in his book. */
  notes: string[];
  taken: boolean;
  lastCover: number;
  /** Ticks he has let the man in front go ahead. */
  waited: number;
  /** Inside a vehicle. */
  inside: boolean;
  /** On the back of one. */
  rides: Vehicle | null;
  /** Gone at the enemy all by himself. */
  solo: Solo | null;
  /** Out for a wounded friend, or staying behind at the gun (errands.ts). */
  errand: Errand | null;
  /** What he did that may be worth remembering (deeds.ts). */
  book: Book;
  gone: boolean;
}

export interface ActiveOrder {
  kind: OrderKind;
  path: Vec2[];
  target?: Vec2;
  contact?: string;
  facing?: number;
  openFireAt?: number;
  signal?: 1 | 2 | 3;
  /** The team gave itself this order. */
  own?: boolean;
  /** Climb on this vehicle, by team id. */
  board?: string;
  /** Walk over to this own team, by team id, and be one with it from then on. */
  join?: string;
  /** Out from under the shells: nobody stops for a near miss. */
  escape?: boolean;
  /** The way that was found when the order was given, and what was true then. */
  way?: Way;
  wayAt?: { tick: number; version: number; x: number; y: number };
}

export interface TrackPoint {
  x: number;
  y: number;
  dx: number;
  dy: number;
  left: number;
  right: number;
  /** On the way to this point they climb over a bank or push through a hedge: what that costs. */
  over?: number;
}

export interface Team {
  rec: TeamRecord;
  id: string;
  side: Side;
  tpl: TeamTemplate;
  men: Man[];
  order: ActiveOrder | null;
  queue: ActiveOrder[];
  /** Ticks until they have understood the order and start. */
  delay: number;
  phase: 'rest' | 'moving' | 'stopped' | 'settling' | 'assault' | 'rush';
  phaseSince: number;
  track: TrackPoint[];
  way: Way | null;
  facing: number;
  centre: Vec2;
  openFireAt: number;
  holdFire: boolean;
  fireAt: { x: number; y: number; z: number; spread: number; until: number; contact?: string; /** Along the hedge or wall: half the width they keep under fire, and its direction. */ wide?: number; ax?: number; ay?: number } | null;
  ammo: Record<string, number>;
  start: Record<string, number>;
  status: { text: string; tone: 'calm' | 'busy' | 'trouble' | 'lost' };
  inCommand: boolean;
  lastFired: number;
  /** Last tick with bullets close by, and where from. */
  lastFire: number;
  /** Last tick somebody of the team was hit. */
  lastHit: number;
  fireFrom: Vec2 | null;
  broken: boolean;
  dig: number;
  half: 0 | 1;
  halfSince: number;
  told: Record<string, number>;
  settledAt: number;
  vehicle: Vehicle | null;
  gone: boolean;
  tries: number;
  /** Where the half that is moving now stops, as a position on the way. */
  boundTo: number;
  asked: number;
  /** Where an anti-tank gun was left standing. */
  gunLeft: { x: number; y: number } | null;
  /** Where the last order took them, and when they got there. */
  sent: { x: number; y: number; tick: number } | null;
  /** They went back and not everybody came along. Whoever still lies over there goes here when he can. */
  regroup: (Vec2 & { who?: number[] }) | null;
  /** When shells fell close by, newest last. */
  shelled: number[];
  /** The place they had to leave because of shells. They go back there when it is over. */
  back: { x: number; y: number; facing: number; tick: number } | null;
  /** A tank or a gun has fired into their place: who, how often, and when last. */
  gunned: { by: Man; tick: number; n: number; /** One went off in their house or at the wall beside them. */ inside: boolean } | null;
  /** Out of its sight for a while. Where they lay before. */
  ducked: { by: Man; x: number; y: number; facing: number; tick: number; order: ActiveOrder | null; /** Since when it does not look there any more. */ free: number; /** The places it could see. */ from: { x: number; y: number; z: number; house: number }[] } | null;
  /** Contact with the enemy has begun for this team. */
  inFight: boolean;
  /** When an ambush was sprung. The first volley is aimed in peace. */
  sprung: number;
  /** The last mortar or artillery shell close enough to frighten them. */
  lastBurst: number;
  /** Men hit by aimed fire while they hold theirs. */
  hitBy: number;
  /** Asleep except for the sentries, and when something will have woken them. */
  dozes: boolean;
  wakeAt: number;
  /** When the alarm got them out of their sleep. */
  woke: number;
  /** All the others are gone. A man alone hides and slips away, unless he has very strong nerves. */
  lone: boolean;
  /** They have become one with this team, and what part of its cartridges came with them. */
  joined: { id: string; share: Record<string, number> } | null;
  /** They sit on this vehicle. */
  riding: Vehicle | null;
  /** Friends cross in front of the target: shoot fast, that is what the ammunition is for. */
  rapid: boolean;
  /** Last time somebody shot past friends who are in the way. */
  shifted: number;
}

export interface Vehicle {
  def: VehicleDef;
  team: Team;
  x: number;
  y: number;
  z: number;
  heading: number;
  turret: number;
  speed: number;
  state: 'ok' | 'immobilised' | 'gunDisabled' | 'abandoned' | 'knockedOut' | 'burning';
  known: number;
  knownAt: number;
  way: Vec2[];
  /** Drives backwards, front towards the enemy. */
  back: boolean;
  /** Where the hull should point when it stands. */
  face: number | null;
  /** Stands still until this tick: to look, to shoot, or because somebody is in the way. */
  halt: number;
  /** On an advance: when this stop began (-1 while rolling), and until when it does not stop again for infantry. */
  stood: number;
  /** When it last looked for a place with a clear shot. */
  sought: number;
  roll: number;
  blocked: number;
  aim: { vehicle: Vehicle | null; man: Man | null; x: number; y: number; z: number; spot: boolean } | null;
  aimed: number;
  /** Shots at the same target. The second and third are much better than the first. */
  bracket: number;
  /** Own men or another tank stand where it should fire: it fires beside them for a while. masked: last time it had to hold back. */
  shift: { x: number; y: number; until: number } | null;
  masked: number;
  loaded: number;
  mgNext: number[];
  driverGone: number;
  lastHit: number;
  hitFrom: Vec2 | null;
  trail: Vec2[];
  retreat: number;
  /** Has pulled aside to let this one pass, and goes on to its goal afterwards. */
  yields: { to: Vehicle; goal: Vec2; since: number } | null;
}

export interface Known {
  id: string;
  side: Side;
  team: Team;
  x: number;
  y: number;
  unc: number;
  /** Fixed direction of the error, length 0 to 1. */
  ex: number;
  ey: number;
  level: Contact['level'];
  guess: Contact['guess'];
  lastSeen: number;
  lastSign: number;
  /** Since when somebody has looked right into the place and seen nobody. */
  empty: number | null;
  /** Last time it fired, as far as this side noticed. */
  lastFire: number;
  bursts: number;
  /** Danger to walk within its view, per cell of 8 m. */
  field: Float32Array | null;
  fieldAt: { x: number; y: number; tick: number };
  announced: Contact['level'] | null;
}

export interface Shell {
  tick: number;
  x: number;
  y: number;
  /** Height above ground where it goes off. */
  up: number;
  radius: number;
  fragments: number;
  size: 'grenade' | 'mortar' | 'shell' | 'heavy' | 'charge';
  smoke: number;
  by: Man | null;
  side: Side;
  weapon: string;
  pen: number;
  /** Opens a gap this wide in a hedge or wall. */
  opens?: number;
  /** Radius of the hole it digs, when that is not the usual one for its size. */
  dig?: number;
}

export interface Charge {
  man: Man;
  x: number;
  y: number;
  weapon: WeaponDef;
  state: 'carried' | 'laid';
  until: number;
}

export interface LoggedEvent {
  /** What really happened. */
  e: BattleEvent;
  /** What each side noticed of it, or null. */
  allied: BattleEvent | null;
  axis: BattleEvent | null;
}

export const SIDES: readonly Side[] = ['allied', 'axis'];
export const enemyOf = (s: Side): Side => (s === 'allied' ? 'axis' : 'allied');

export class State {
  tick = 0;
  readonly setup: BattleSetup;
  readonly map: BattleMap;
  readonly world: World;
  readonly nav: Nav;
  readonly slots: Slots;
  readonly roads: VehicleNav;
  readonly rng: Rng;
  readonly rngSee: Rng;
  readonly rngFire: Rng;
  readonly rngMen: Rng;
  readonly rngTalk: Rng;
  teams: Team[] = [];
  men: Man[] = [];
  vehicles: Vehicle[] = [];
  known: Record<Side, Known[]> = { allied: [], axis: [] };
  /** Danger as each side believes it, per cell of 8 m. */
  danger: Record<Side, Float32Array>;
  dangerCols: number;
  dangerRows: number;
  shells: Shell[] = [];
  charges: Charge[] = [];
  fires: { x: number; y: number; until: number }[] = [];
  /** Burning fields and houses, and what is burnt already. */
  readonly blaze: Blaze = { field: new Map(), houses: new Map() };
  readonly burnt = new Set<number>();
  flares: { x: number; y: number; radius: number; until: number }[] = [];
  log: LoggedEvent[] = [];
  nextContact: Record<Side, number> = { allied: 1, axis: 1 };
  /** Where the last shells came down. */
  bursts: { x: number; y: number; tick: number }[] = [];
  /** What prisoners are about to tell, and when somebody last talked. See prisoners.ts. */
  readonly talks: Statement[] = [];
  /** People who have stayed in their houses. */
  readonly folk: Folk[] = [];
  /** What was said between the fights, and when somebody may say something again (quiet.ts). */
  readonly told = new Set<string>();
  readonly nextWords = firstWords();
  readonly talked: Partial<Record<Side, number>> = {};
  /** Mines in front of prepared positions. See mines.ts. */
  mines: Minefield[] = [];
  scars: MapScars;
  support: Record<Side, { asset: SupportAsset; state: 'ready' | 'coming' | 'used'; missions: number; /** Broken off once already because nobody saw the shells. */ checked?: boolean }[]>;
  morale: Record<Side, number> = { allied: 1, axis: 1 };
  strength: Record<Side, number> = { allied: 0, axis: 0 };
  withdrawing: Record<Side, number> = { allied: 0, axis: 0 };
  /** Their commander has called them back. Nobody turns around then. */
  recalled: Record<Side, boolean> = { allied: false, axis: false };
  /** They were on their way out and have turned around once. */
  turned: Record<Side, boolean> = { allied: false, axis: false };
  truceBy: Side | null = null;
  /** Where each side came from. Worked out when first asked for. */
  home: Partial<Record<Side, Vec2>> = {};
  /** Groups of reserves that are already here. */
  readonly arrived = new Set<string>();
  holders: Record<string, Side | 'none' | 'disputed'> = {};
  /** What each side believes about the places. Nobody is told that the enemy has walked into an empty street at night. */
  believed: Record<Side, Record<string, Side | 'none' | 'disputed'>> = { allied: {}, axis: {} };
  /** Who had it last, before it was fought over. Whoever keeps his place has not taken it. */
  lastOwner: Record<Side, Record<string, Side>> = { allied: {}, axis: {} };
  result: BattleResult | null = null;
  moments: (BattleResult['highlights'][number] & { weight: number })[] = [];
  /** Since when the attacker holds the ground that decides, or 0. */
  heldSince = 0;
  /** Who was hit by what, for tuning: side, then weapon or shell. */
  readonly causes: Record<string, number> = {};
  readonly ranges: Record<string, number[]> = {};
  /** Everybody who was put out of the fight, in order. */
  readonly fallen: { tick: number; x: number; y: number; side: Side; cause: string; name: string; team: string }[] = [];
  lastShotTick = -9999;
  wind: Vec2;
  /** 0 (night) to 1 (day). */
  light: number;
  /** The weather now. Fog may lift during the battle. */
  weather: BattleSetup['weather'];
  /** 1 = thick fog, 0 = none. */
  mist: number;
  readonly lift: { from: number; over: number; then: BattleSetup['weather'] } | null;
  /** Metres one can see at best. */
  sightRange: number;

  constructor(setup: BattleSetup) {
    this.setup = setup;
    this.map = setup.map;
    const before = setup.scars ?? setup.map.before;
    this.scars = before ? structuredClone(before) : { craters: [], buildings: [], gaps: [], wrecks: [], trenches: [], tracks: [] };
    this.world = World.of(setup.map, before);
    this.nav = new Nav(this.world);
    this.slots = new Slots(this.world);
    this.roads = new VehicleNav(this.world);
    // Old shell holes and trenches give shelter, wrecks too.
    for (const c of this.scars.craters) if (c.radius > 0.8 && this.world.houseAt(c.at.x, c.at.y) < 0) this.slots.addHole(c.at.x, c.at.y, Math.min(1, c.radius * 0.45));
    for (const t of this.scars.trenches) {
      for (let i = 0; i + 1 < t.length; i++) {
        const [p, q] = [t[i]!, t[i + 1]!];
        const n = Math.max(1, Math.round(Math.hypot(q.x - p.x, q.y - p.y) / 2.2));
        for (let k = 0; k < n; k++) this.slots.addHole(p.x + ((q.x - p.x) * (k + 0.5)) / n, p.y + ((q.y - p.y) * (k + 0.5)) / n, 1);
      }
    }
    this.rng = createRng(setup.seed);
    this.rngSee = this.rng.fork('see');
    this.rngFire = this.rng.fork('fire');
    this.rngMen = this.rng.fork('men');
    this.rngTalk = this.rng.fork('talk');
    this.dangerCols = Math.ceil(this.world.W / DANGER_CELL);
    this.dangerRows = Math.ceil(this.world.H / DANGER_CELL);
    this.danger = { allied: new Float32Array(this.dangerCols * this.dangerRows), axis: new Float32Array(this.dangerCols * this.dangerRows) };
    const blow = this.rng.fork('wind');
    const angle = blow.range(0, Math.PI * 2);
    const force = blow.range(0.3, 1.6);
    this.wind = { x: Math.sin(angle) * force, y: Math.cos(angle) * force };
    this.weather = setup.weather;
    this.mist = setup.weather === 'fog' ? 1 : 0;
    this.lift = liftOf(setup, this.rng.fork('sky'));
    this.light = daylight(setup.startHour, setup.weather, setup.map.season);
    this.sightRange = sightRange(this.light, setup.weather, this.mist);
    this.support = { allied: [], axis: [] };
    for (const side of SIDES) this.support[side] = setup.forces[side].support.map((asset) => ({ asset, state: 'ready', missions: asset.missions }));
  }

  /** Remember an event. only: just this side hears of it. who: the man it is about, so that his enemy learns no more than he could see. */
  tell(input: BattleEventInput, only?: Side, who?: Man): void {
    const e = { ...input, tick: this.tick } as BattleEvent;
    const seen = (side: Side): BattleEvent | null => (only && only !== side ? null : who && who.side !== side ? noticed(this, e, side, who) : e);
    this.log.push({ e, allied: seen('allied'), axis: seen('axis') });
  }

  /** Something worth showing again afterwards. weight decides which ones stay when there are too many. */
  highlight(weight: number, at: Vec2, title: string, text: string): void {
    this.moments.push({ weight, tick: this.tick, at: { x: at.x, y: at.y }, title, text });
  }

  /** Is anybody still asleep? */
  get sleepers(): boolean {
    return this.light < 0.6 && this.teams.some((t) => t.dozes);
  }

  /** After walls or hedges changed: the men keep their places if these still exist. */
  groundChanged(): void {
    this.slots.refresh();
    for (const m of this.men) {
      if (!m.slot || m.slot.owner === m.rec.id) continue;
      m.slot = null;
      m.inSlot = false;
    }
  }

  /** To find out later if something is still true. */
  stamp(): { tick: number; version: number } {
    return { tick: this.tick, version: this.world.version };
  }

  /** Daylight, or the light of a flare. */
  lightAt(x: number, y: number): number {
    let l = this.light;
    for (const f of this.flares) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < f.radius) l = Math.max(l, 0.75 * (1 - (d / f.radius) ** 2));
    }
    return l;
  }

  /** How far off one still sees a shell burst or a muzzle flash. In fog not further than anything else, at night much further than a man. */
  flashRange(): number {
    return this.mist > 0.3 ? this.sightRange * 1.1 : Math.max(this.sightRange, 350);
  }

  /** Men who went at the enemy alone. */
  readonly solos: { side: Side; team: string; tick: number }[] = [];
  /** The squad whose sergeant leads the platoon since its command is gone, and since when there is none. */
  /** When somebody last said that the enemy has gone quiet. */
  readonly hushed: Partial<Record<Side, number>> = {};
  readonly acting: Record<Side, Team | null> = { allied: null, axis: null };
  readonly headless: Record<Side, number> = { allied: 0, axis: 0 };
  /** Where shells have struck a hedge, a wall or a bank without opening it yet. */
  readonly wear: { line: number; along: number; sum: number }[] = [];
  /** How often somebody went out for a wounded man. */
  readonly rescues: Record<Side, number> = { allied: 0, axis: 0 };

  /** Warnings that a side hears once in a battle. */
  readonly warned = new Set<string>();

  private readonly said = new Map<string, { tick: number; x: number; y: number }>();
  private readonly turns = new Map<string, { n: number; tick: number }>();

  /** about: the same matter in other words also counts as said. */
  shout(t: Team, text: string, importance: 1 | 2 | 3, everySeconds = 25, about = text, offer?: Order): void {
    const last = t.told[about];
    if (last !== undefined && this.tick - last < everySeconds * 10) return;
    t.told[about] = this.tick;
    // When five teams run from the same shells, one of them says so.
    const key = `${t.side} ${text}`;
    const heard = this.said.get(key);
    if (heard && this.tick - heard.tick < 120 && Math.hypot(heard.x - t.centre.x, heard.y - t.centre.y) < 120) return;
    this.said.set(key, { tick: this.tick, x: t.centre.x, y: t.centre.y });
    // The next one says it in other words. Several who shout at the same time shout the same.
    const matter = matterOf(text);
    let words = text;
    if (matter >= 0) {
      const who = `${t.side} ${matter}`;
      const turn = this.turns.get(who) ?? { n: -1, tick: -9999 };
      if (this.tick - turn.tick > 200) turn.n++;
      turn.tick = this.tick;
      this.turns.set(who, turn);
      words = otherWords(text, matter, turn.n);
    }
    this.tell({ type: 'shout', at: { ...t.centre }, team: t.id, side: t.side, text: words, importance, ...(offer ? { offer } : {}) }, t.side);
  }
}

type WithoutTick<T> = T extends unknown ? Omit<T, 'tick'> : never;
export type BattleEventInput = WithoutTick<BattleEvent>;

/** Their vehicle, as long as it is one. A wreck is a thing that stands about, and its crew are men on foot. */
export const drives = (t: Team): Vehicle | null => (t.vehicle && !/knockedOut|burning|abandoned/.test(t.vehicle.state) ? t.vehicle : null);
export const fit = (m: Man): boolean => (m.health === 'fit' || m.health === 'wounded') && !m.gone && m.mood !== 'surrendered';
/** Still sits in a vehicle that somebody can use. */
export const manned = (t: Team): boolean => t.vehicle !== null && t.men.some((m) => m.inside && fit(m));
/** Can carry out orders. */
export const able = (m: Man): boolean => fit(m) && (m.mood === 'steady' || m.mood === 'shaken') && !m.inside && !m.solo && !m.errand;

export function daylight(hour: number, weather: BattleSetup['weather'], season: BattleMap['season'] = 'summer'): number {
  const h = ((hour % 24) + 24) % 24;
  // Normandy in July on double summer time: first light about 05:15, sunrise 06:10, sunset 22:00.
  // Central Ukraine in February, local time: sunrise about 7:15, sunset about 17:00.
  const cold = season === 'winter' || season === 'thaw';
  const up = h < 12 ? (h - (cold ? 6.5 : 4.9)) / 1.4 : ((cold ? 17.7 : 22.9) - h) / 1.4;
  const sun = Math.min(1, Math.max(0, up));
  const grey = weather === 'clear' ? 1 : weather === 'overcast' ? 0.9 : weather === 'rain' ? 0.75 : weather === 'fog' ? 0.7 : 0.8;
  // Snow throws back the little light there is.
  return Math.max(season === 'winter' ? 0.12 : 0.09, sun * grey);
}

/**
 * Morning fog does not wait for anybody. When the sun has been up for a while it may thin out and go, in the middle of a battle, and nobody knows beforehand if and when.
 * from = the tick at which it begins, over = how many ticks it takes, then = the weather behind it.
 */
function liftOf(setup: BattleSetup, rng: Rng): { from: number; over: number; then: BattleSetup['weather'] } | null {
  const cold = setup.map.season === 'winter' || setup.map.season === 'thaw';
  const stays = rng.next();
  const from = rng.range(9, 34);
  const over = rng.range(5, 9);
  const clear = rng.chance(cold ? 0.3 : 0.6);
  const hour = setup.startHour + from / 60;
  if (setup.weather !== 'fog' || stays < 0.3 || hour < (cold ? 7.4 : 6.3) || hour > 13) return null;
  return { from: Math.round(from * 600), over: Math.round(over * 600), then: clear ? 'clear' : 'overcast' };
}

/** The one who speaks for a side. */
const voice = (b: State, side: Side): Team | undefined => b.teams.find((x) => x.side === side && !x.gone && x.tpl.kind === 'platoonHq') ?? b.teams.find((x) => x.side === side && !x.gone);

function thinOut(b: State): void {
  const l = b.lift;
  if (!l || b.tick < l.from || b.mist <= 0) return;
  const was = b.mist;
  b.mist = Math.max(0, 1 - (b.tick - l.from) / l.over);
  if (b.mist < 0.35) b.weather = l.then;
  const news = was === 1 ? 'The fog is getting thinner. In a few minutes they can see us, and we them' : was >= 0.5 && b.mist < 0.5 ? 'It is clearing. Now you can see what is over there' : b.mist <= 0 ? 'The fog is gone' : '';
  if (!news) return;
  for (const side of SIDES) {
    const t = voice(b, side);
    if (t) b.shout(t, news, was === 1 ? 2 : 1);
  }
}

/** Twice a minute: a battle that starts at dawn ends in daylight, and one in the evening ends in the dark. */
export function passTime(b: State): void {
  const was = b.light;
  thinOut(b);
  b.light = daylight(b.setup.startHour + b.tick / 36000, b.weather, b.map.season);
  b.sightRange = sightRange(b.light, b.weather, b.mist);
  for (const [limit, up, down] of [[0.3, 'First light. Soon they can see us, and we them', 'It is dark now'], [0.6, 'It is getting light', 'It is getting dark']] as const) {
    if (was < limit === b.light < limit) continue;
    for (const side of SIDES) {
      const t = voice(b, side);
      if (t) b.shout(t, b.light > was ? up : down, 1);
    }
  }
}

export function sightRange(light: number, weather: BattleSetup['weather'], mist = weather === 'fog' ? 1 : 0): number {
  const air = mist > 0 ? 90 * (1200 / 90) ** (1 - mist) : weather === 'rain' ? 450 : weather === 'snow' ? 350 : 1200;
  return Math.min(air, 60 + 1200 * light * light);
}

/** Top of his head above the floor. */
export function topOf(b: State, m: Man): number {
  if (m.inSlot && m.slot) return m.up ? b.slots.eye(m.slot) + 0.13 : m.pose === 'prone' ? 0.34 : Math.max(0.28, Math.min(m.slot.h - 0.08, 1.05));
  if (m.hole > 0) return m.up ? m.hole + 0.35 : m.hole - 0.05;
  return m.pose === 'stand' ? 1.72 : m.pose === 'crouch' ? 1.15 : m.up ? 0.42 : 0.3;
}
export function eyeOf(b: State, m: Man): number {
  if (m.inSlot && m.slot) return m.up ? b.slots.eye(m.slot) : m.pose === 'prone' ? 0.3 : Math.max(0.2, m.slot.h - 0.2);
  if (m.hole > 0) return m.up ? m.hole + 0.25 : m.hole - 0.1;
  const eye = m.pose === 'stand' ? 1.6 : m.pose === 'crouch' ? 1.05 : 0.33;
  // In tall wheat a man rises just enough to look over it.
  if (m.up && m.pose !== 'stand') {
    const grown = b.world.growth(m.x, m.y);
    if (grown > eye && grown < 1.6) return Math.min(1.6, grown + 0.1);
  }
  return eye;
}
/** Square metres that can be seen or hit when nothing is in the way. */
export function bodyArea(m: Man): number {
  if (m.inSlot && m.slot) return m.up ? (m.slot.h > 0.6 ? 0.14 : 0.22) : 0.05;
  if (m.hole > 0) return m.up ? 0.09 : 0.01;
  return m.pose === 'stand' ? 0.75 : m.pose === 'crouch' ? 0.45 : m.up ? 0.22 : 0.16;
}

export function teamCentre(t: Team): Vec2 {
  // Two who have gone back for shells do not pull the others after them.
  const away = (m: Man): boolean => m.errand?.kind === 'shells';
  let x = 0;
  let y = 0;
  let n = 0;
  for (const m of t.men) {
    if (!fit(m) || away(m)) continue;
    x += m.x;
    y += m.y;
    n++;
  }
  return n ? { x: x / n, y: y / n } : t.centre;
}

/** An officer and his men, or the sergeant who has taken his place. */
export const commands = (b: State, t: Team): boolean => t.tpl.kind === 'platoonHq' || t.tpl.kind === 'companyHq' || b.acting[t.side] === t;

/**
 * What kind of leader he is, from 0 to 1. A careful one takes his men down early, waits until it is quiet and brings them out in time. A bold one goes on under fire and holds on longer. Both are right on some days.
 */
export const boldness = (r: SoldierRecord): number => 0.65 * r.traits.nerve + 0.35 * r.traits.initiative;
export const characterOf = (r: SoldierRecord): 'careful' | 'steady' | 'bold' => (boldness(r) < 0.5 ? 'careful' : boldness(r) > 0.68 ? 'bold' : 'steady');
/** Minus one for a very careful leader, plus one for a very bold one. */
export function daringOf(t: Team): number {
  const l = t.men.find((m) => m.leads && able(m));
  return l ? Math.max(-1, Math.min(1, (boldness(l.rec) - 0.59) * 4.2)) : -0.4;
}

export function leaderOf(t: Team): Man | null {
  let best: Man | null = null;
  for (const m of t.men) {
    if (!fit(m) || m.mood === 'frozen' || m.mood === 'fleeing') continue;
    if (m.leads) return m;
    if (!best || m.rec.traits.leadership > best.rec.traits.leadership) best = m;
  }
  return best;
}
