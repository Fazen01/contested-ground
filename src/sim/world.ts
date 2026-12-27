import type { BattleMap, Building, LineFeature, MapScars, Prop, Surface, Vec2 } from '../shared/index.ts';
import { SURFACES, clamp } from '../shared/index.ts';
import { vehicles } from './data/vehicles.ts';

/**
 * The ground as the rules see it: real heights, banks, walls with windows and doors, trees, crops and smoke.
 * Heights given to sight and bullets are absolute (ground + height above it).
 *
 * How things block:
 * - The earth bank inside a hedgerow, stone walls, house walls and hills stop both eyes and bullets.
 * - Leaves, crops and smoke only stop eyes, little by little.
 * - Somebody right behind a hedge has made himself a hole to look through. He sees out better than others see in.
 */

/** Height, how much sight it takes away per metre, and how slow it is to walk through (1 = grass). 0 = cannot be crossed on foot. */
const SURFACE_FACTS: Record<Surface, { top: number; dense: number; walk: number; fold: number }> = {
  // fold: chance that a small dip saves a man who lies flat
  grass: { top: 0.25, dense: 0.1, walk: 1, fold: 0.55 },
  tallGrass: { top: 0.6, dense: 0.14, walk: 1.1, fold: 0.6 },
  dirtRoad: { top: 0, dense: 0, walk: 0.9, fold: 0.2 },
  pavedRoad: { top: 0, dense: 0, walk: 0.88, fold: 0.05 },
  track: { top: 0, dense: 0, walk: 0.92, fold: 0.35 },
  ploughed: { top: 0, dense: 0, walk: 1.25, fold: 0.65 },
  wheat: { top: 1.1, dense: 0.2, walk: 1.2, fold: 0.5 },
  orchardFloor: { top: 0.25, dense: 0.1, walk: 1, fold: 0.55 },
  forestFloor: { top: 0.4, dense: 0.12, walk: 1.2, fold: 0.65 },
  mud: { top: 0, dense: 0, walk: 1.7, fold: 0.5 },
  shallowWater: { top: 0, dense: 0, walk: 2.5, fold: 0.2 },
  deepWater: { top: 0, dense: 0, walk: 0, fold: 0 },
  rubble: { top: 0.4, dense: 0.3, walk: 1.7, fold: 0.75 },
  courtyard: { top: 0, dense: 0, walk: 0.92, fold: 0.1 },
  sand: { top: 0, dense: 0, walk: 1.3, fold: 0.3 },
  snow: { top: 0, dense: 0, walk: 1.3, fold: 0.35 },
  deepSnow: { top: 0.3, dense: 0.3, walk: 2, fold: 0.5 },
  ice: { top: 0, dense: 0, walk: 1.3, fold: 0 },
  garden: { top: 0.5, dense: 0.14, walk: 1.1, fold: 0.55 },
  marsh: { top: 0.7, dense: 0.12, walk: 2.2, fold: 0.55 },
  stubble: { top: 0.15, dense: 0.05, walk: 1, fold: 0.5 },
  crops: { top: 0.55, dense: 0.18, walk: 1.15, fold: 0.55 },
  reeds: { top: 2.3, dense: 0.2, walk: 1.6, fold: 0.5 },
};

/** A dead tank or half-track, as three round pieces along its length, as high as a man can shoot over. */
function hulks(scars: MapScars): Prop[] {
  return scars.wrecks.flatMap((q) => {
    const size = vehicles[q.vehicle]?.size ?? { length: 5.5, width: 2.6, height: 2 };
    return [-1, 0, 1].map((k): Prop => ({
      kind: 'wreck', heading: q.heading, solid: { radius: size.width * 0.46, height: Math.min(1.45, size.height * 0.75) },
      at: { x: q.at.x + Math.sin(q.heading) * (k * size.length) / 3, y: q.at.y + Math.cos(q.heading) * (k * size.length) / 3 },
    }));
  });
}

const BUCKET = 8;
const SMOKE_CELL = 4;
const SMOKE_TOP = 7;
/** Bullets go through these walls this often. */
const SOFT: Record<Building['walls'], number> = { stone: 0, brick: 0, timber: 0.55, concrete: 0, clay: 0.25 };

export const DIRS: readonly (readonly [number, number])[] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

/** One straight piece of something long: hedge, wall or house wall. */
export interface Seg {
  ax: number; ay: number; bx: number; by: number;
  kind: 'bank' | 'wall' | 'hedge' | 'fence' | 'house' | 'inner';
  /** Above the ground, stops everything below it. */
  solid: number;
  /** Top of the leaves, total width, and sight lost per metre. */
  leaf: number; width: number; dense: number;
  building: number; edge: number;
  line: number;
  /** A gap begins at this end. */
  openA?: boolean; openB?: boolean;
  /** Which squares of the search grid it touches. Worked out once. */
  cells?: number[];
}

export interface House {
  src: Building;
  base: number;
  damage: number;
  cx: number; cy: number; radius: number;
  /** Ways in on the ground floor. */
  doors: { x: number; y: number; nx: number; ny: number }[];
  stairs: Vec2;
}

/** Squares from x0 to x1 and y0 to y1, both included. */
export interface Area { x0: number; y0: number; x1: number; y1: number }

export type Hit = 'nothing' | 'ground' | 'bank' | 'wall' | 'house' | 'tree' | 'thing';

export function bankHeight(line: Pick<LineFeature, 'height'>): number {
  return Math.min(1.5, line.height * 0.4);
}

const pristine = new WeakMap<object, World>();

export class World {
  readonly W: number;
  readonly H: number;
  readonly map: BattleMap;
  /** Ground height per square metre, ditches and lanes included. */
  readonly g: Float32Array;
  readonly surface: Uint8Array;
  /** House index per square metre, -1 outside. */
  readonly bld: Int16Array;
  /** Time to cross one metre compared with grass. 0 = impossible on foot. */
  readonly walk: Float32Array;
  /** Bit per direction in DIRS: a house wall is in the way. */
  readonly walls: Uint8Array;
  /** 1 close to something that hides or protects. */
  readonly lee: Uint8Array;
  houses: House[] = [];
  segs: Seg[] = [];
  /** Known minefields: a man can still go through, very slowly, but only if there is no other way. */
  readonly mined: { x: number; y: number; r: number }[] = [];
  /** Extra gaps made during this and earlier battles. */
  readonly newGaps: { line: number; from: number; to: number }[] = [];
  readonly smoke: Float32Array;
  readonly sw: number;
  readonly sh: number;
  smokeAny = false;
  /** The part of the ground, in metres, that has any smoke. Lines outside it need not ask. */
  /** Grows whenever the smoke changes. */
  smokeStamp = 0;
  readonly smokeBox = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  /** Grows when walls or hedges change, so that others know their paths are old. */
  version = 0;
  /** Things worked out about the untouched ground, shared by all battles on it. Only valid while version is still cleanVersion. */
  readonly shared = new Map<string, unknown>();
  cleanVersion = 0;
  /** Which part of the ground changed with every new version, so that others need not look at all of it again. */
  readonly changes: { version: number; area: Area }[] = [];
  /** Parts of the ground that have to be worked out again before the next step. */
  private pending: Area[] = [];
  /** The pieces of every line and house, so that only those close to a change are made again. */
  private lineSegs: Seg[][] = [];
  private houseSegs: Seg[][] = [];
  /** Only squares in here are worked out. Normally the whole map. */
  private part: Area = { x0: 0, y0: 0, x1: 0, y1: 0 };

  blockedBy: Hit | 'leaves' | 'crops' | 'smoke' = 'nothing';
  hitKind: Hit = 'nothing';
  hitSeg = -1;

  private readonly lineIndex = new Map<string, number>();
  private readonly top = new Float32Array(SURFACES.length);
  private readonly dense = new Float32Array(SURFACES.length);
  private bw = 0;
  private bh = 0;
  private bStart = new Int32Array(0);
  private bItems = new Int32Array(0);
  /** Trees stay where they are: square and number, one after the other. */
  private treeCells: number[] = [];
  private seen = new Int32Array(0);
  private ray = 0;
  // Trees and solid things, one flat list.
  private tx: Float32Array;
  private ty: Float32Array;
  private tr: Float32Array;
  private tLow: Float32Array;
  private tTop: Float32Array;
  private tTrunk: Float32Array;
  private tTrunkTop: Float32Array;
  private tBase: Float32Array;

  /** Things that stand about, and the wrecks of earlier fights: bullets stop there, men lie behind them. */
  readonly props: readonly Prop[];

  constructor(map: BattleMap, scars?: MapScars) {
    this.map = map;
    this.W = Math.floor(map.width);
    this.H = Math.floor(map.height);
    const n = this.W * this.H;
    this.g = new Float32Array(n);
    this.surface = Uint8Array.from(map.surface);
    this.bld = new Int16Array(n).fill(-1);
    this.walk = new Float32Array(n);
    this.walls = new Uint8Array(n);
    this.lee = new Uint8Array(n);
    this.sw = Math.ceil(this.W / SMOKE_CELL);
    this.sh = Math.ceil(this.H / SMOKE_CELL);
    this.smoke = new Float32Array(this.sw * this.sh);
    SURFACES.forEach((s, i) => {
      this.top[i] = SURFACE_FACTS[s].top;
      this.dense[i] = SURFACE_FACTS[s].dense;
    });
    this.part = { x0: 0, y0: 0, x1: this.W - 1, y1: this.H - 1 };
    for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) this.g[y * this.W + x] = this.smoothGround(x + 0.5, y + 0.5);
    map.lines.forEach((l, i) => this.lineIndex.set(l.id, i));
    const lanes = new Map<number, number>();
    for (const l of map.lines) this.dig(l, lanes);
    for (const [i, d] of lanes) this.g[i] = this.g[i]! - d;
    for (const gap of scars?.gaps ?? []) {
      const line = this.lineIndex.get(gap.lineId);
      if (line !== undefined) this.newGaps.push({ line, from: gap.from, to: gap.to });
    }
    this.houses = map.buildings.map((b) => {
      const old = scars?.buildings.find((s) => s.id === b.id);
      const holes = (old?.breaches ?? []).map((x) => ({ ...x, kind: 'breach' as const }));
      return this.makeHouse(holes.length ? { ...b, openings: [...b.openings, ...holes] } : b, old?.damage ?? b.damage);
    });
    this.houses.forEach((h, i) => this.markInside(h, i));

    this.props = scars?.wrecks.length ? [...map.props, ...hulks(scars)] : map.props;
    const solids = this.props.filter((p) => p.solid);
    const count = map.trees.length + solids.length;
    this.tx = new Float32Array(count);
    this.ty = new Float32Array(count);
    this.tr = new Float32Array(count);
    this.tLow = new Float32Array(count);
    this.tTop = new Float32Array(count);
    this.tTrunk = new Float32Array(count);
    this.tTrunkTop = new Float32Array(count);
    this.tBase = new Float32Array(count);
    map.trees.forEach((t, i) => {
      const bush = t.kind === 'bush';
      const bare = t.kind === 'stump' || t.kind === 'deadTree';
      this.tx[i] = t.at.x;
      this.ty[i] = t.at.y;
      this.tr[i] = bare ? 0.3 : t.crown;
      this.tTop[i] = t.height;
      this.tLow[i] = bush ? 0 : bare ? t.height : Math.max(Math.min(1.7, t.height * 0.4), t.height - t.crown * 2.2);
      this.tTrunk[i] = bush ? 0 : clamp(t.height * 0.025, 0.12, 0.4);
      this.tTrunkTop[i] = t.kind === 'stump' ? 0.5 : t.height * 0.7;
      this.tBase[i] = this.ground(t.at.x, t.at.y);
    });
    solids.forEach((p, k) => {
      const i = map.trees.length + k;
      this.tx[i] = p.at.x;
      this.ty[i] = p.at.y;
      this.tr[i] = p.solid!.radius;
      this.tTrunk[i] = p.solid!.radius;
      this.tTrunkTop[i] = this.tTop[i] = this.tLow[i] = p.solid!.height;
      this.tBase[i] = this.ground(p.at.x, p.at.y);
    });
    this.rebuild();
  }

  /**
   * A fresh copy for one battle. Working out a large map takes a tenth of a second, and the placement screen starts a new battle
   * every time a team is moved, so the untouched ground is kept.
   */
  static of(map: BattleMap, scars?: MapScars): World {
    const key = scars ?? map;
    let clean = pristine.get(key);
    if (!clean || clean.map !== map) {
      pristine.set(key, (clean = new World(map, scars)));
      clean.cleanVersion = clean.version;
    }
    const w = Object.assign(Object.create(World.prototype) as World, clean);
    const own = w as { -readonly [K in keyof World]: World[K] };
    own.g = clean.g.slice();
    own.surface = clean.surface.slice();
    own.walk = clean.walk.slice();
    own.walls = clean.walls.slice();
    own.lee = clean.lee.slice();
    own.smoke = new Float32Array(clean.smoke.length);
    own.newGaps = [...clean.newGaps];
    own.changes = [];
    w.pending = [];
    w.lineSegs = [...clean.lineSegs];
    w.houseSegs = [...clean.houseSegs];
    own.mined = [];
    own.smokeBox = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    own.houses = clean.houses.map((h) => ({ ...h }));
    w.seen = new Int32Array(clean.seen.length);
    return w;
  }

  // ---------------------------------------------------------------- reading the ground

  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.W && y < this.H;
  }
  index(x: number, y: number): number {
    const cx = x < 0 ? 0 : x >= this.W ? this.W - 1 : x | 0;
    const cy = y < 0 ? 0 : y >= this.H ? this.H - 1 : y | 0;
    return cy * this.W + cx;
  }
  /** Height of the ground a man stands on. */
  ground(x: number, y: number): number {
    return this.g[this.index(x, y)]!;
  }
  surfaceAt(x: number, y: number): Surface {
    return SURFACES[this.surface[this.index(x, y)]!] ?? 'grass';
  }
  /** How tall the grass or grain is here. */
  growth(x: number, y: number): number {
    return this.top[this.surface[this.index(x, y)]!]!;
  }
  fold(x: number, y: number): number {
    return SURFACE_FACTS[this.surfaceAt(x, y)].fold;
  }
  houseAt(x: number, y: number): number {
    return this.inside(x, y) ? this.bld[this.index(x, y)]! : -1;
  }
  smokeAt(x: number, y: number): number {
    if (!this.smokeAny || !this.inside(x, y)) return 0;
    return this.smoke[((y / SMOKE_CELL) | 0) * this.sw + ((x / SMOKE_CELL) | 0)]!;
  }

  private smoothGround(x: number, y: number): number {
    const { cell, cols, rows, h } = this.map.ground;
    const cx = clamp(x / cell, 0, cols - 1.001);
    const cy = clamp(y / cell, 0, rows - 1.001);
    const c = Math.floor(cx);
    const r = Math.floor(cy);
    const fx = cx - c;
    const fy = cy - r;
    const i = r * cols + c;
    return (h[i]! * (1 - fx) + h[i + 1]! * fx) * (1 - fy) + (h[i + cols]! * (1 - fx) + h[i + cols + 1]! * fx) * fy;
  }

  // ---------------------------------------------------------------- building it up

  /** Calls back for every square metre whose middle is within reach of a line, with the distance to it and the place along it. */
  private alongLine(points: Vec2[], reach: number, each: (i: number, d: number, along: number) => void): void {
    let done = 0;
    for (let k = 0; k + 1 < points.length; k++) {
      const a = points[k]!;
      const b = points[k + 1]!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      if (len === 0) continue;
      const x0 = Math.max(this.part.x0, Math.floor(Math.min(a.x, b.x) - reach));
      const x1 = Math.min(this.part.x1, Math.floor(Math.max(a.x, b.x) + reach));
      const y0 = Math.max(this.part.y0, Math.floor(Math.min(a.y, b.y) - reach));
      const y1 = Math.min(this.part.y1, Math.floor(Math.max(a.y, b.y) + reach));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const t = clamp(((x + 0.5 - a.x) * dx + (y + 0.5 - a.y) * dy) / (len * len), 0, 1);
          const d = Math.hypot(x + 0.5 - a.x - dx * t, y + 0.5 - a.y - dy * t);
          if (d <= reach) each(y * this.W + x, d, done + t * len);
        }
      }
      done += len;
    }
  }

  private dig(l: LineFeature, cut: Map<number, number>): void {
    if (l.kind !== 'ditch' && l.kind !== 'sunkenLane' && l.kind !== 'stream' && l.kind !== 'trench') return;
    const half = Math.max(0.6, l.width / 2);
    // Where lanes cross, the deeper one counts, not both together.
    const depth = l.kind === 'sunkenLane' ? cut : new Map<number, number>();
    const deep = l.kind === 'sunkenLane' && l.heights?.length === l.points.length ? l.heights : null;
    const starts = [0];
    for (let k = 0; k + 1 < l.points.length; k++) starts.push(starts[k]! + Math.hypot(l.points[k + 1]!.x - l.points[k]!.x, l.points[k + 1]!.y - l.points[k]!.y));
    this.alongLine(l.points, half, (i, d, along) => {
      const slope = l.kind === 'trench' ? 1 : clamp((half - d) / Math.min(0.8, half * 0.5) + 0.35, 0, 1);
      let here = l.height;
      if (deep) {
        // The bottom rises to the crossroads like a ramp.
        let k = 0;
        while (k + 2 < starts.length && along > starts[k + 1]!) k++;
        const t = clamp((along - starts[k]!) / (starts[k + 1]! - starts[k]! || 1), 0, 1);
        here = deep[k]! + (deep[k + 1]! - deep[k]!) * t;
      }
      depth.set(i, Math.max(depth.get(i) ?? 0, here * slope));
    });
    if (depth !== cut) for (const [i, d] of depth) this.g[i] = this.g[i]! - d;
  }

  private makeHouse(b: Building, damage: number): House {
    const n = b.outline.length;
    const cx = b.outline.reduce((s, p) => s + p.x, 0) / n;
    const cy = b.outline.reduce((s, p) => s + p.y, 0) / n;
    const h: House = {
      src: b, damage, cx, cy, radius: Math.max(...b.outline.map((p) => Math.hypot(p.x - cx, p.y - cy))),
      base: b.outline.reduce((s, p) => s + this.smoothGround(p.x, p.y), this.smoothGround(cx, cy)) / (n + 1),
      doors: [], stairs: { x: cx, y: cy },
    };
    return h;
  }

  private markInside(h: House, index: number): void {
    const o = h.src.outline;
    const free: number[] = [];
    for (let y = Math.max(0, Math.floor(h.cy - h.radius)); y <= Math.min(this.H - 1, h.cy + h.radius); y++) {
      for (let x = Math.max(0, Math.floor(h.cx - h.radius)); x <= Math.min(this.W - 1, h.cx + h.radius); x++) {
        if (!inPolygon(o, x + 0.5, y + 0.5)) continue;
        const i = y * this.W + x;
        this.bld[i] = index;
        this.g[i] = h.base;
        free.push(i);
      }
    }
    // Stairs: the free spot nearest the middle.
    let best = Infinity;
    for (const i of free) {
      const x = (i % this.W) + 0.5;
      const y = Math.floor(i / this.W) + 0.5;
      const d = Math.hypot(x - h.cx, y - h.cy);
      if (d < best) {
        best = d;
        h.stairs = { x, y };
      }
    }
  }

  /** Line pieces with the gaps cut out. */
  private cutGaps(l: LineFeature, index: number, make: (a: Vec2, b: Vec2, openA: boolean, openB: boolean) => void): void {
    const gaps = [...l.gaps, ...this.newGaps.filter((g) => g.line === index)].map((g) => [Math.min(g.from, g.to), Math.max(g.from, g.to)] as const)
      .sort((a, b) => a[0] - b[0]);
    let done = 0;
    for (let k = 0; k + 1 < l.points.length; k++) {
      const a = l.points[k]!;
      const b = l.points[k + 1]!;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len === 0) continue;
      const at = (s: number): Vec2 => ({ x: a.x + ((b.x - a.x) * s) / len, y: a.y + ((b.y - a.y) * s) / len });
      let from = 0;
      for (const [g0, g1] of gaps) {
        const s0 = clamp(g0 - done, 0, len);
        const s1 = clamp(g1 - done, 0, len);
        if (s1 <= from) continue;
        if (s0 - from > 0.05) make(at(from), at(s0), from > 0, true);
        from = Math.max(from, s1);
      }
      if (len - from > 0.05) make(at(from), at(len), from > 0, false);
      done += len;
    }
  }

  /** Makes walls, hedges, ways and hiding places again after something was built or broken there. No areas: everywhere. */
  rebuild(...areas: Area[]): void {
    this.version++;
    const whole = { x0: 0, y0: 0, x1: this.W - 1, y1: this.H - 1 };
    const parts = areas.length ? areas.map((a) => ({ x0: Math.max(0, a.x0), y0: Math.max(0, a.y0), x1: Math.min(this.W - 1, a.x1), y1: Math.min(this.H - 1, a.y1) })) : [whole];
    for (const area of parts) this.changes.push({ version: this.version, area });
    const all = !this.lineSegs.length && !this.houseSegs.length;
    const near = (x0: number, y0: number, x1: number, y1: number): boolean => all || parts.some((p) => x1 >= p.x0 - 2 && x0 <= p.x1 + 3 && y1 >= p.y0 - 2 && y0 <= p.y1 + 3);
    this.map.lines.forEach((l, line) => {
      if (!l.points.some((p, k) => {
        const q = l.points[k + 1] ?? p;
        return near(Math.min(p.x, q.x), Math.min(p.y, q.y), Math.max(p.x, q.x), Math.max(p.y, q.y));
      })) {
        this.lineSegs[line] ??= [];
        return;
      }
      const segs: Seg[] = [];
      this.lineSegs[line] = segs;
      const add = (kind: Seg['kind'], solid: number, leaf: number, dense: number) =>
        this.cutGaps(l, line, (a, b, openA, openB) => segs.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, kind, solid, leaf, width: l.width, dense, building: -1, edge: -1, line, openA, openB }));
      if (l.kind === 'bocage') add('bank', bankHeight(l), l.height, 1.1);
      else if (l.kind === 'hedge') add('hedge', 0.15, l.height, 1.9);
      else if (l.kind === 'stoneWall') add('wall', l.height, 0, 0);
      else if (l.kind === 'railway') add('bank', l.height, 0, 0);
      else if (l.kind === 'fence') add('fence', 0, l.height, 0.25 / Math.max(0.1, l.width));
    });
    this.houses.forEach((h, building) => {
      if (!near(h.cx - h.radius, h.cy - h.radius, h.cx + h.radius, h.cy + h.radius)) return;
      const b = h.src;
      const segs: Seg[] = [];
      this.houseSegs[building] = segs;
      const top = b.storeys * b.storeyHeight * (h.damage > 0.45 ? clamp(1.35 - h.damage, 0.15, 1) : 1);
      const add = (p: Vec2, q: Vec2, kind: Seg['kind'], edge: number) =>
        segs.push({ ax: p.x, ay: p.y, bx: q.x, by: q.y, kind, solid: top, leaf: 0, width: 0.4, dense: 0, building, edge, line: -1 });
      b.outline.forEach((p, e) => add(p, b.outline[(e + 1) % b.outline.length]!, 'house', e));
      if (h.damage < 0.8) b.innerWalls.forEach((w, e) => add(w.a, w.b, 'inner', e));
      h.doors = [];
      for (const o of this.waysIn(h)) {
        const p = b.outline[o.edge]!;
        const q = b.outline[(o.edge + 1) % b.outline.length]!;
        const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
        // Outline runs counter-clockwise, so outside is to the right of the direction of travel.
        h.doors.push({ x: p.x + ((q.x - p.x) * o.at) / len, y: p.y + ((q.y - p.y) * o.at) / len, nx: (q.y - p.y) / len, ny: -(q.x - p.x) / len });
      }
    });
    const segs: Seg[] = [];
    for (const l of this.lineSegs) for (const s of l) segs.push(s);
    for (const l of this.houseSegs) for (const s of l) segs.push(s);
    this.segs = segs;
    this.fillBuckets();
    for (const p of parts) {
      this.part = p;
      this.fillWalking();
    }
    this.part = whole;
  }

  private waysIn(h: House): { edge: number; at: number; width: number }[] {
    const low = h.src.openings.filter((o) => o.storey === 0);
    const doors = low.filter((o) => o.kind !== 'window');
    const ways = doors.length ? doors : low;
    if (ways.length) return ways;
    return [{ edge: 0, at: Math.hypot(h.src.outline[1]!.x - h.src.outline[0]!.x, h.src.outline[1]!.y - h.src.outline[0]!.y) / 2, width: 1 }];
  }

  /** Sorts everything that can stop a look or a bullet into squares of the search grid. */
  private fillBuckets(): void {
    this.bw = Math.ceil(this.W / BUCKET);
    this.bh = Math.ceil(this.H / BUCKET);
    const { bw, bh, segs } = this;
    const squares = (x0: number, y0: number, x1: number, y1: number, each: (cell: number, bx: number, by: number) => void) => {
      for (let by = Math.max(0, Math.floor(y0 / BUCKET)); by <= Math.min(bh - 1, Math.floor(y1 / BUCKET)); by++) {
        for (let bx = Math.max(0, Math.floor(x0 / BUCKET)); bx <= Math.min(bw - 1, Math.floor(x1 / BUCKET)); bx++) each(by * bw + bx, bx, by);
      }
    };
    if (!this.treeCells.length) {
      for (let i = 0; i < this.tx.length; i++) {
        const r = Math.max(this.tr[i]!, this.tTrunk[i]!);
        squares(this.tx[i]! - r, this.ty[i]! - r, this.tx[i]! + r, this.ty[i]! + r, (cell) => this.treeCells.push(cell, i));
      }
    }
    const start = new Int32Array(bw * bh + 1);
    let total = this.treeCells.length / 2;
    for (const s of segs) {
      if (!s.cells) {
        const cells: number[] = [];
        s.cells = cells;
        squares(Math.min(s.ax, s.bx), Math.min(s.ay, s.by), Math.max(s.ax, s.bx), Math.max(s.ay, s.by), (cell, bx, by) => {
          if (segDistance((bx + 0.5) * BUCKET, (by + 0.5) * BUCKET, s.ax, s.ay, s.bx, s.by) <= BUCKET * 0.7072 + 0.01) cells.push(cell);
        });
      }
      total += s.cells.length;
      for (const c of s.cells) start[c + 1]!++;
    }
    const trees = this.treeCells;
    for (let k = 0; k < trees.length; k += 2) start[trees[k]! + 1]!++;
    for (let c = 0; c < bw * bh; c++) start[c + 1]! += start[c]!;
    const items = new Int32Array(total);
    const at = start.slice();
    for (let i = 0; i < segs.length; i++) for (const c of segs[i]!.cells!) items[at[c]!++] = i;
    for (let k = 0; k < trees.length; k += 2) items[at[trees[k]!]!++] = segs.length + trees[k + 1]!;
    this.bStart = start;
    this.bItems = items;
    if (this.seen.length < segs.length + this.tx.length) {
      this.seen = new Int32Array(segs.length + this.tx.length + 200);
      this.ray = 0;
    }
  }

  private fillWalking(): void {
    const { walk, lee, W } = this;
    const { x0, y0, x1, y1 } = this.part;
    for (let y = y0; y <= y1; y++) {
      lee.fill(0, y * W + x0, y * W + x1 + 1);
      this.walls.fill(0, y * W + x0, y * W + x1 + 1);
      for (let i = y * W + x0; i <= y * W + x1; i++) walk[i] = SURFACE_FACTS[SURFACES[this.surface[i]!] ?? 'grass'].walk;
    }
    const slow = (points: Vec2[], reach: number, cost: number, s?: Seg) => {
      const len = s ? Math.hypot(s.bx - s.ax, s.by - s.ay) : 0;
      this.alongLine(points, reach, (i) => {
        if (s && (s.openA || s.openB)) {
          // At a gate the bank ends square, so the opening is as wide as it looks.
          const along = (((i % W) + 0.5 - s.ax) * (s.bx - s.ax) + (((i / W) | 0) + 0.5 - s.ay) * (s.by - s.ay)) / len;
          if ((s.openA && along < 0.05) || (s.openB && along > len - 0.05)) return;
        }
        if (walk[i]! > 0 && walk[i]! < cost) walk[i] = cost;
      });
    };
    for (const s of this.segs) {
      if (Math.max(s.ax, s.bx) < x0 - 4 || Math.min(s.ax, s.bx) > x1 + 5 || Math.max(s.ay, s.by) < y0 - 4 || Math.min(s.ay, s.by) > y1 + 5) continue;
      const p = [{ x: s.ax, y: s.ay }, { x: s.bx, y: s.by }];
      // Seconds, not metres: about ten to push through a hedgerow, four over a wall.
      if (s.kind === 'bank') slow(p, 0.75, s.dense > 0 ? 9 : 2, s);
      else if (s.kind === 'wall') slow(p, 0.75, s.solid > 1.6 ? 7 : 3.5, s);
      else if (s.kind === 'hedge') slow(p, 0.75, 5, s);
      else if (s.kind === 'fence') slow(p, 0.75, 2.2, s);
      if (s.kind !== 'fence' && s.kind !== 'inner') this.alongLine(p, 3.2, (i) => (lee[i] = 1));
    }
    this.map.lines.forEach((l) => {
      if (l.kind === 'wire') slow(l.points, 0.75, 12);
      if (l.kind === 'stream') this.cutGaps(l, -1, (a, b) => slow([a, b], Math.max(0.75, l.width / 2), 2.6));
      if (l.kind === 'ditch' || l.kind === 'trench') slow(l.points, 0.75, 1.7);
      if (l.kind === 'ditch' || l.kind === 'trench' || l.kind === 'sunkenLane') this.alongLine(l.points, l.width / 2 + 0.5, (i) => (lee[i] = 1));
    });
    const trees = this.map.trees.length;
    for (let i = 0; i < this.tx.length; i++) {
      const reach = this.tr[i]! + 1;
      if (this.tx[i]! < x0 - reach || this.tx[i]! > x1 + 1 + reach || this.ty[i]! < y0 - reach || this.ty[i]! > y1 + 1 + reach) continue;
      const at = this.index(this.tx[i]!, this.ty[i]!);
      const solid = i >= trees && this.tr[i]! > 0.5;
      if (!solid) {
        if (walk[at]! > 0) walk[at] = Math.max(walk[at]!, 2.5);
        continue;
      }
      const r = this.tr[i]!;
      for (let y = Math.floor(this.ty[i]! - r); y <= this.ty[i]! + r; y++) {
        for (let x = Math.floor(this.tx[i]! - r); x <= this.tx[i]! + r; x++) {
          if (this.inside(x, y) && Math.hypot(x + 0.5 - this.tx[i]!, y + 0.5 - this.ty[i]!) < r) walk[y * W + x] = this.tTop[i]! < 1.3 ? 5 : 0;
        }
      }
    }
    for (const q of this.mined) {
      for (let y = Math.max(y0, Math.floor(q.y - q.r)); y <= Math.min(y1, q.y + q.r); y++) {
        for (let x = Math.max(x0, Math.floor(q.x - q.r)); x <= Math.min(x1, q.x + q.r); x++) {
          const i = y * W + x;
          if (walk[i]! > 0 && Math.hypot(x + 0.5 - q.x, y + 0.5 - q.y) < q.r) walk[i] = Math.max(walk[i]!, 25);
        }
      }
    }
    // House walls close the way between two neighbouring squares, except through doors.
    for (const h of this.houses) {
      if (h.cx + h.radius < x0 - 2 || h.cx - h.radius > x1 + 3 || h.cy + h.radius < y0 - 2 || h.cy - h.radius > y1 + 3) continue;
      const b = h.src;
      const ways = this.waysIn(h);
      const blocked: { a: Vec2; b: Vec2; open: [number, number][] }[] = b.outline.map((p, e) => ({
        a: p, b: b.outline[(e + 1) % b.outline.length]!,
        open: ways.filter((o) => o.edge === e).map((o) => [o.at - Math.max(0.55, o.width / 2), o.at + Math.max(0.55, o.width / 2)]),
      }));
      if (h.damage < 0.8) for (const w of b.innerWalls) blocked.push({ a: w.a, b: w.b, open: w.doorAt === undefined ? [] : [[w.doorAt - 0.6, w.doorAt + 0.6]] });
      for (const w of blocked) this.closeWall(w.a, w.b, w.open);
    }
  }

  private closeWall(a: Vec2, b: Vec2, open: [number, number][]): void {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    for (let y = Math.max(this.part.y0, Math.floor(Math.min(a.y, b.y) - 1.5)); y <= Math.min(this.part.y1, Math.max(a.y, b.y) + 1.5); y++) {
      for (let x = Math.max(this.part.x0, Math.floor(Math.min(a.x, b.x) - 1.5)); x <= Math.min(this.part.x1, Math.max(a.x, b.x) + 1.5); x++) {
        for (let k = 0; k < 8; k++) {
          const u = crossing(x + 0.5, y + 0.5, x + 0.5 + DIRS[k]![0], y + 0.5 + DIRS[k]![1], a.x, a.y, b.x, b.y);
          if (u < 0) continue;
          const at = u * len;
          if (!open.some(([lo, hi]) => at >= lo && at <= hi)) this.walls[y * this.W + x]! |= 1 << k;
        }
      }
    }
  }

  // ---------------------------------------------------------------- change

  lineOf(id: string): number {
    return this.lineIndex.get(id) ?? -1;
  }
  /** The nearest hedge, wall or fence within reach that is not open there already. */
  lineNear(at: Vec2, reach: number): { x: number; y: number; line: number; along: number } | null {
    let best: { x: number; y: number; line: number; along: number } | null = null;
    let bestD = reach;
    this.map.lines.forEach((l, line) => {
      if (l.kind !== 'bocage' && l.kind !== 'hedge' && l.kind !== 'stoneWall' && l.kind !== 'fence' && l.kind !== 'wire') return;
      let done = 0;
      for (let k = 0; k + 1 < l.points.length; k++) {
        const a = l.points[k]!;
        const b = l.points[k + 1]!;
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const t = len ? clamp(((at.x - a.x) * (b.x - a.x) + (at.y - a.y) * (b.y - a.y)) / (len * len), 0, 1) : 0;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        const d = Math.hypot(at.x - x, at.y - y);
        const along = done + t * len;
        done += len;
        if (d > bestD || this.gapAt(line, along)) continue;
        best = { x, y, line, along };
        bestD = d;
      }
    });
    return best;
  }
  private gapAt(line: number, along: number): boolean {
    const l = this.map.lines[line]!;
    return l.gaps.some((g) => along >= g.from && along <= g.to) || this.newGaps.some((g) => g.line === line && along >= g.from && along <= g.to);
  }
  puff(i: number, amount: number): void {
    this.smoke[i]! += amount;
    this.smokeStamp++;
    this.smokeAny = true;
    this.smokeReaches(i % this.sw, (i / this.sw) | 0);
  }

  /** The cells that can hold smoke. */
  smokeCells(): { c0: number; r0: number; c1: number; r1: number } {
    const o = this.smokeBox;
    if (o.x0 > o.x1) return { c0: 0, r0: 0, c1: -1, r1: -1 };
    return { c0: Math.max(0, o.x0 / SMOKE_CELL), r0: Math.max(0, o.y0 / SMOKE_CELL), c1: Math.min(this.sw - 1, o.x1 / SMOKE_CELL), r1: Math.min(this.sh - 1, o.y1 / SMOKE_CELL) };
  }

  smokeReaches(c: number, r: number): void {
    const o = this.smokeBox;
    o.x0 = Math.min(o.x0, (c - 1) * SMOKE_CELL);
    o.y0 = Math.min(o.y0, (r - 1) * SMOKE_CELL);
    o.x1 = Math.max(o.x1, (c + 2) * SMOKE_CELL);
    o.y1 = Math.max(o.y1, (r + 2) * SMOKE_CELL);
  }

  /** Opens a hedge, wall or fence around a point. Returns the stretch that was opened, or null if there is nothing to open. */
  breach(at: Vec2, reach: number, width: number): { line: LineFeature; from: number; to: number } | null {
    const found = this.lineNear(at, reach);
    if (!found) return null;
    const from = Math.max(0, found.along - width / 2);
    const to = found.along + width / 2;
    this.newGaps.push({ line: found.line, from, to });
    const r = width + 5;
    this.rebuild({ x0: Math.floor(found.x - r), y0: Math.floor(found.y - r), x1: Math.ceil(found.x + r), y1: Math.ceil(found.y + r) });
    return { line: this.map.lines[found.line]!, from, to };
  }

  /** Blows a hole into the outer wall next to a point. Returns it, or null if there is no wall or already a way in. */
  breachHouse(index: number, at: Vec2, storey: number, width: number): { edge: number; at: number; width: number; storey: number } | null {
    const h = this.houses[index];
    if (!h) return null;
    const o = h.src.outline;
    let best: { edge: number; at: number; d: number; len: number } | null = null;
    o.forEach((a, edge) => {
      const b = o[(edge + 1) % o.length]!;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const s = clamp(((at.x - a.x) * (b.x - a.x) + (at.y - a.y) * (b.y - a.y)) / (len || 1), 0, len);
      const d = Math.hypot(at.x - a.x - ((b.x - a.x) * s) / (len || 1), at.y - a.y - ((b.y - a.y) * s) / (len || 1));
      if (!best || d < best.d) best = { edge, at: s, d, len };
    });
    const f = best as { edge: number; at: number; d: number; len: number } | null;
    if (!f || f.d > 2.5 || f.len < width + 0.6) return null;
    const hole = { edge: f.edge, at: clamp(f.at, width / 2 + 0.3, f.len - width / 2 - 0.3), width, storey: clamp(storey, 0, h.src.storeys - 1) };
    if (h.src.openings.some((x) => x.edge === hole.edge && x.storey === hole.storey && x.kind !== 'window' && Math.abs(x.at - hole.at) < (x.width + width) / 2)) return null;
    h.src = { ...h.src, openings: [...h.src.openings, { ...hole, kind: 'breach' }] };
    const r = h.radius + 5;
    this.rebuild({ x0: Math.floor(h.cx - r), y0: Math.floor(h.cy - r), x1: Math.ceil(h.cx + r), y1: Math.ceil(h.cy + r) });
    return hole;
  }

  /** Several houses can be hit in the same moment. The ground is worked out once for all of them. True if something changed. */
  flush(): boolean {
    if (!this.pending.length) return false;
    this.rebuild(...this.pending.splice(0));
    return true;
  }

  damageHouse(index: number, amount: number): number {
    const h = this.houses[index];
    if (!h) return 0;
    const before = h.damage;
    h.damage = clamp(h.damage + amount, 0, 1);
    // Rebuilding is only needed when walls fall or new holes open.
    if (Math.floor(before * 12) !== Math.floor(h.damage * 12)) {
      const r = h.radius + 5;
      const a = { x0: Math.floor(h.cx - r), y0: Math.floor(h.cy - r), x1: Math.ceil(h.cx + r), y1: Math.ceil(h.cy + r) };
      if (!this.pending.some((p) => p.x0 === a.x0 && p.y0 === a.y0 && p.x1 === a.x1 && p.y1 === a.y1)) this.pending.push(a);
    }
    return h.damage;
  }

  // ---------------------------------------------------------------- walls of houses

  /** Is there a hole in this house wall at this height? along: 0 to 1 on the edge, z above the floor of the house. */
  private open(s: Seg, along: number, z: number, needStorey: number): boolean {
    const h = this.houses[s.building]!;
    const b = h.src;
    if (z > s.solid) return z > s.solid + (b.roof === 'none' || h.damage > 0.6 ? 0 : 1.6);
    if (z < 0) return false;
    const storey = Math.min(b.storeys - 1, (z / b.storeyHeight) | 0);
    if (needStorey >= 0 && storey !== needStorey) return false;
    const local = z - storey * b.storeyHeight;
    const len = Math.hypot(s.bx - s.ax, s.by - s.ay);
    const at = along * len;
    if (s.kind === 'inner') {
      const door = b.innerWalls[s.edge]!.doorAt;
      return door !== undefined && Math.abs(at - door) < 0.5 && local < 2.1;
    }
    for (const o of b.openings) {
      if (o.edge !== s.edge || o.storey !== storey || Math.abs(at - o.at) > o.width / 2) continue;
      if (local < (o.kind === 'breach' ? 2.4 : 2.1) && local > (o.kind === 'window' ? 0.9 : 0)) return true;
    }
    if (h.damage > 0.15) {
      // Shell holes: always the same ones for the same amount of damage.
      const cell = ((at / 1.2) | 0) * 7 + storey * 131 + s.edge * 977 + s.building * 3571 + ((local / 1.2) | 0) * 53;
      const roll = ((Math.imul(cell ^ (cell >>> 3), 0x9e3779b1) >>> 8) & 0xffff) / 65536;
      if (roll < (h.damage - 0.15) * 0.75) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- seeing

  /**
   * How clearly b is seen from a, 0 to 1. Heights are absolute. Houses are given as an index (-1 = outside) because
   * a man at a window is inside the wall. a is the one who looks.
   */
  clear(ax: number, ay: number, az: number, bx: number, by: number, bz: number, aHouse = -1, bHouse = -1): number {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const d = Math.sqrt(dx * dx + dy * dy);
    this.blockedBy = 'nothing';
    if (d < 0.6) return 1;
    let left = 1;
    const { g, W, H, surface, top, dense } = this;
    // Hedges, walls, houses and trees, square by square. They come first: most looks end at a hedge.
    const mark = ++this.ray;
    const { bw, bh, bStart, bItems, seen, segs } = this;
    const trees = segs.length;
    let cx = Math.floor(ax / BUCKET);
    let cy = Math.floor(ay / BUCKET);
    const ex = Math.floor(bx / BUCKET);
    const ey = Math.floor(by / BUCKET);
    const sx = dx > 0 ? 1 : -1;
    const sy = dy > 0 ? 1 : -1;
    let tx = dx === 0 ? Infinity : ((cx + (dx > 0 ? 1 : 0)) * BUCKET - ax) / dx;
    let ty = dy === 0 ? Infinity : ((cy + (dy > 0 ? 1 : 0)) * BUCKET - ay) / dy;
    const ddx = dx === 0 ? Infinity : BUCKET / Math.abs(dx);
    const ddy = dy === 0 ? Infinity : BUCKET / Math.abs(dy);
    const aStorey = aHouse >= 0 ? this.storeyOf(aHouse, az) : -1;
    const bStorey = bHouse >= 0 ? this.storeyOf(bHouse, bz) : -1;
    if (aHouse >= 0 && aHouse === bHouse && aStorey !== bStorey) {
      this.blockedBy = 'house';
      return 0;
    }
    for (let guard = 0; guard < 400; guard++) {
      if (cx >= 0 && cy >= 0 && cx < bw && cy < bh) {
        const cell = cy * bw + cx;
        for (let k = bStart[cell]!; k < bStart[cell + 1]!; k++) {
          const item = bItems[k]!;
          if (seen[item] === mark) continue;
          seen[item] = mark;
          if (item >= trees) {
            const i = item - trees;
            const px = this.tx[i]! - ax;
            const py = this.ty[i]! - ay;
            const t = (px * dx + py * dy) / (d * d);
            if (t < 0 || t > 1) continue;
            const off = Math.abs(px * dy - py * dx) / d;
            const r = this.tr[i]!;
            const trunk = this.tTrunk[i]!;
            if (off >= r && off >= trunk) continue;
            const z = az + dz * t - this.tBase[i]!;
            if (off < trunk && z < this.tTrunkTop[i]!) {
              // A trunk hides most of a man. A cart or a boulder hides all of him.
              left *= i < this.map.trees.length ? 0.35 : 0;
              this.blockedBy = i < this.map.trees.length ? 'tree' : 'thing';
            }
            if (off < r && z > this.tLow[i]! && z < this.tTop[i]!) {
              const chord = Math.min(2 * Math.sqrt(r * r - off * off), d);
              left *= Math.exp(-(this.tLow[i]! === 0 ? 0.9 : 0.4) * chord);
              if (left < 0.02) this.blockedBy = 'leaves';
            }
            if (left < 0.02) return 0;
            continue;
          }
          const s = segs[item]!;
          const wx = s.bx - s.ax;
          const wy = s.by - s.ay;
          const den = dx * wy - dy * wx;
          if (den === 0) continue;
          const t = ((s.ax - ax) * wy - (s.ay - ay) * wx) / den;
          if (t <= 0 || t >= 1) continue;
          const u = ((s.ax - ax) * dy - (s.ay - ay) * dx) / den;
          if (u < 0 || u > 1) continue;
          const zAbs = az + dz * t;
          if (s.building >= 0) {
            const z = zAbs - this.houses[s.building]!.base;
            const need = s.building === aHouse ? aStorey : s.building === bHouse ? bStorey : -1;
            if (this.open(s, u, z, need)) {
              if (z < s.solid) left *= 0.92;
              continue;
            }
            this.blockedBy = 'house';
            return 0;
          }
          const z = zAbs - g[this.index(s.ax + wx * u, s.ay + wy * u)]!;
          if (z < s.solid) {
            this.blockedBy = s.kind === 'bank' ? 'bank' : 'wall';
            return 0;
          }
          if (z < s.leaf) {
            const sin = Math.abs(den) / (d * Math.hypot(wx, wy));
            const through = Math.min(s.width / Math.max(sin, 0.2), s.width * 4);
            let part = Math.exp(-s.dense * through);
            const own = t * d;
            if (own < s.width / 2 + 1.3) part = Math.max(part, 0.6);
            else if (d - own < s.width / 2 + 1.3) part = Math.max(part, 0.3);
            left *= part;
            if (left < 0.02) {
              this.blockedBy = 'leaves';
              return 0;
            }
          }
        }
      }
      if (cx === ex && cy === ey) break;
      if (tx < ty) {
        if (tx > 1) break;
        tx += ddx;
        cx += sx;
      } else {
        if (ty > 1) break;
        ty += ddy;
        cy += sy;
      }
    }
    // Ground, crops and smoke, with small steps near both ends.
    for (let s = 0.9; s < d - 0.5;) {
      const t = s / d;
      const x = ax + dx * t;
      const y = ay + dy * t;
      const near = s < d - s ? s : d - s;
      const step = near < 2 ? 1 : near < 8 ? near * 0.5 : 4;
      if (x >= 0 && y >= 0 && x < W && y < H) {
        const i = (y | 0) * W + (x | 0);
        const over = az + dz * t - g[i]!;
        if (over < -0.02 && this.bld[i]! < 0) {
          this.blockedBy = 'ground';
          return 0;
        }
        if (over < 2.4) {
          const c = surface[i]!;
          if (over < top[c]! && near > 1.2) {
            left *= Math.exp(-dense[c]! * step);
            if (left < 0.02) {
              this.blockedBy = 'crops';
              return 0;
            }
          }
        }
        if (this.smokeAny && over < SMOKE_TOP) {
          const m = this.smoke[((y / SMOKE_CELL) | 0) * this.sw + ((x / SMOKE_CELL) | 0)]!;
          if (m > 0.001) {
            left *= Math.exp(-m * step);
            if (left < 0.02) {
              this.blockedBy = 'smoke';
              return 0;
            }
          }
        }
      }
      s += step;
    }
    return left;
  }

  storeyOf(house: number, z: number): number {
    const h = this.houses[house]!;
    return clamp(Math.floor((z - h.base) / h.src.storeyHeight), 0, h.src.storeys - 1);
  }

  // ---------------------------------------------------------------- bullets and fragments

  /**
   * Flies straight from a in direction (ux, uy), rising by slope metres per metre. Returns the distance to the first hard thing, or max.
   * hitKind and hitSeg tell what it was. roll (0 to 1) decides if a thin wall lets it through.
   */
  fly(ax: number, ay: number, az: number, ux: number, uy: number, slope: number, max: number, aHouse: number, roll: number): number {
    const { g, W, H } = this;
    this.hitKind = 'nothing';
    this.hitSeg = -1;
    let stop = max;
    for (let s = 1; s < stop; s += s < 12 ? 1.5 : 3) {
      const x = ax + ux * s;
      const y = ay + uy * s;
      if (x < 0 || y < 0 || x >= W || y >= H) {
        stop = s;
        break;
      }
      const i = (y | 0) * W + (x | 0);
      if (az + slope * s < g[i]! && this.bld[i]! < 0) {
        stop = s;
        this.hitKind = 'ground';
        break;
      }
    }
    const mark = ++this.ray;
    const { bw, bh, bStart, bItems, seen, segs } = this;
    const trees = segs.length;
    let cx = Math.floor(ax / BUCKET);
    let cy = Math.floor(ay / BUCKET);
    const sx = ux > 0 ? 1 : -1;
    const sy = uy > 0 ? 1 : -1;
    let tx = ux === 0 ? Infinity : ((cx + (ux > 0 ? 1 : 0)) * BUCKET - ax) / ux;
    let ty = uy === 0 ? Infinity : ((cy + (uy > 0 ? 1 : 0)) * BUCKET - ay) / uy;
    const ddx = ux === 0 ? Infinity : BUCKET / Math.abs(ux);
    const ddy = uy === 0 ? Infinity : BUCKET / Math.abs(uy);
    const aStorey = aHouse >= 0 ? this.storeyOf(aHouse, az) : -1;
    for (let guard = 0; guard < 600; guard++) {
      if (cx >= 0 && cy >= 0 && cx < bw && cy < bh) {
        const cell = cy * bw + cx;
        for (let k = bStart[cell]!; k < bStart[cell + 1]!; k++) {
          const item = bItems[k]!;
          if (seen[item] === mark) continue;
          seen[item] = mark;
          if (item >= trees) {
            const i = item - trees;
            const px = this.tx[i]! - ax;
            const py = this.ty[i]! - ay;
            const s = px * ux + py * uy;
            if (s < 0.3 || s > stop || Math.abs(px * uy - py * ux) > this.tTrunk[i]!) continue;
            if (az + slope * s - this.tBase[i]! < this.tTrunkTop[i]!) {
              stop = s;
              this.hitKind = i < this.map.trees.length ? 'tree' : 'thing';
              this.hitSeg = -1;
            }
            continue;
          }
          const w = segs[item]!;
          if (w.solid <= 0.2) continue;
          const wx = w.bx - w.ax;
          const wy = w.by - w.ay;
          const den = ux * wy - uy * wx;
          if (den === 0) continue;
          const s = ((w.ax - ax) * wy - (w.ay - ay) * wx) / den;
          if (s <= 0 || s >= stop) continue;
          const u = ((w.ax - ax) * uy - (w.ay - ay) * ux) / den;
          if (u < 0 || u > 1) continue;
          const zAbs = az + slope * s;
          if (w.building >= 0) {
            const h = this.houses[w.building]!;
            if (this.open(w, u, zAbs - h.base, w.building === aHouse ? aStorey : -1)) continue;
            if (roll < (w.kind === 'inner' ? 0.4 : SOFT[h.src.walls])) continue;
            stop = s;
            this.hitKind = 'house';
          } else {
            if (zAbs - g[this.index(w.ax + wx * u, w.ay + wy * u)]! >= w.solid) continue;
            stop = s;
            this.hitKind = w.kind === 'bank' ? 'bank' : 'wall';
          }
          this.hitSeg = item;
        }
      }
      if (tx < ty) {
        if (tx > stop) break;
        tx += ddx;
        cx += sx;
      } else {
        if (ty > stop) break;
        ty += ddy;
        cy += sy;
      }
    }
    return stop;
  }

  /** Does a house wall cross this straight walk, other than at a door? Used only close to houses. */
  wallBetween(ax: number, ay: number, bx: number, by: number): boolean {
    let x = Math.floor(ax);
    let y = Math.floor(ay);
    const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 0.4);
    for (let k = 1; k <= steps; k++) {
      const nx = Math.floor(ax + ((bx - ax) * k) / steps);
      const ny = Math.floor(ay + ((by - ay) * k) / steps);
      if (nx === x && ny === y) continue;
      if (!this.inside(nx, ny) || !this.inside(x, y)) return true;
      const dir = DIR_OF[(ny - y + 1) * 3 + (nx - x + 1)]!;
      if (this.walls[y * this.W + x]! & (1 << dir)) return true;
      x = nx;
      y = ny;
    }
    return false;
  }
}

const DIR_OF: number[] = Array.from({ length: 9 }, (_, i) => {
  const dx = (i % 3) - 1;
  const dy = Math.floor(i / 3) - 1;
  return Math.max(0, DIRS.findIndex(([a, b]) => a === dx && b === dy));
});

export function inPolygon(p: readonly Vec2[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i]!;
    const b = p[j]!;
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export function segDistance(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
}

/** Where a-b crosses c-d, as a share of c-d. -1 if it does not. */
function crossing(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number): number {
  const rx = bx - ax;
  const ry = by - ay;
  const sx = dx - cx;
  const sy = dy - cy;
  const den = rx * sy - ry * sx;
  if (den === 0) return -1;
  const t = ((cx - ax) * sy - (cy - ay) * sx) / den;
  const u = ((cx - ax) * ry - (cy - ay) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? u : -1;
}
