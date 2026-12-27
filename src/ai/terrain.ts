import type { BattleMap, LineFeature, MapScars, SideView, Vec2, Weather } from '../shared/index.ts';
import { SURFACES, clamp } from '../shared/index.ts';
import { visibility } from './light.ts';
import { Wheels } from './wheels.ts';

/**
 * The ground as an officer reads it: what blocks sight, what stops bullets, what is slow to cross.
 * One value per 4 x 4 metres. The battle rules are more exact; this is for planning.
 */
export const CELL = 4;
/** Eyes of a kneeling man, and the height at which a crouching man is seen. */
export const EYE = 1.4;
export const TOP = 1.0;

interface Ground { walk: number; drive: number; cover: number; hide: number; veil: number }
/** walk and drive: 1 = normal speed over grass. cover: stops bullets. hide: hard to spot. veil: share of sight lost per cell. */
const G = (walk: number, drive: number, cover = 0, hide = 0, veil = 0): Ground => ({ walk, drive, cover, hide, veil });
const SURFACE: Record<(typeof SURFACES)[number], Ground> = {
  grass: G(1, 1, 0, 0.05), tallGrass: G(1.1, 1, 0, 0.35, 0.01), dirtRoad: G(0.85, 0.5), pavedRoad: G(0.8, 0.4), track: G(0.9, 0.6),
  ploughed: G(1.35, 1.5, 0.1, 0.1), wheat: G(1.25, 1.1, 0, 0.6, 0.03), orchardFloor: G(1, 1.4, 0.05, 0.25, 0.03),
  forestFloor: G(1.3, 3, 0.3, 0.7, 0.18), mud: G(1.7, 2.5), shallowWater: G(2.5, 3), deepWater: G(Infinity, Infinity),
  rubble: G(1.8, 2.5, 0.65, 0.6), courtyard: G(0.9, 0.7), sand: G(1.3, 1.3), snow: G(1.5, 1.4), deepSnow: G(2.4, 2.2),
  ice: G(1.6, 2), garden: G(1.2, 1.2, 0.05, 0.4, 0.05), marsh: G(2.3, 6, 0, 0.3), stubble: G(1, 1, 0, 0.08),
  crops: G(1.2, 1.1, 0, 0.5, 0.02), reeds: G(1.6, 6, 0, 0.9, 0.2),
};
/** Extra seconds for a team to get across, one man after the other, and whether a vehicle can. A bank takes each man ten. */
const LINE: Record<LineFeature['kind'], { cross: number; vehicle: boolean; cover: number; hide: number; blocks: boolean }> = {
  bocage: { cross: 26, vehicle: false, cover: 0.85, hide: 0.9, blocks: true },
  hedge: { cross: 10, vehicle: true, cover: 0.3, hide: 0.8, blocks: true },
  stoneWall: { cross: 8, vehicle: true, cover: 0.8, hide: 0.6, blocks: true },
  fence: { cross: 3, vehicle: true, cover: 0.05, hide: 0.1, blocks: false },
  wire: { cross: 20, vehicle: true, cover: 0, hide: 0, blocks: false },
  ditch: { cross: 3, vehicle: true, cover: 0.65, hide: 0.65, blocks: false },
  sunkenLane: { cross: 0, vehicle: true, cover: 0.65, hide: 0.7, blocks: false },
  stream: { cross: 8, vehicle: false, cover: 0.4, hide: 0.4, blocks: false },
  trench: { cross: 3, vehicle: true, cover: 0.92, hide: 0.75, blocks: false },
  railway: { cross: 2, vehicle: true, cover: 0.3, hide: 0.1, blocks: false },
};

/** One man at a time: a company needs minutes for a tree trunk, whatever a single man needs. */
export const PLANK = 10;
/** From here on it does not matter any more how clear the day is. */
const DAY = 480;
/** Sight maps of undamaged ground, shared by everyone who looks at the same map. */
const pristine = new WeakMap<BattleMap, Map<number, Uint8Array>>();
const roads = new WeakMap<BattleMap, Map<string, Wheels>>();

export class Terrain {
  readonly map: BattleMap;
  readonly cols: number;
  readonly rows: number;
  readonly size: number;
  readonly h: Float32Array;
  /** Metres above the ground that no one sees through. */
  readonly block: Float32Array;
  /** Share of sight lost when looking across the cell. */
  readonly veil: Float32Array;
  readonly cover: Float32Array;
  readonly hide: Float32Array;
  /** Seconds per metre, walking carefully. Infinity = no way through. */
  readonly walk: Float32Array;
  readonly drive: Float32Array;
  /** Index into map.buildings, or -1. */
  readonly building: Int16Array;
  /** 1 = hedge, wall, ditch, trench or lane: a line men can hold or follow. */
  readonly line: Uint8Array;
  /** Gates in hedges: the easy ways, and the first places to be mined. */
  readonly gate: Uint8Array;
  /** Trenches: somebody has thought about this place before. */
  readonly dug: Uint8Array;
  /**
   * Above 1 near the edge of the map. That ground belongs to the neighbours, nobody knows who watches it from outside,
   * and a commander who always creeps along the edge would be playing the map and not the battle.
   */
  readonly rim: Float32Array;
  private smoke: { x: number; y: number; r: number; d: number }[] = [];
  private smokeKey = '';
  private smokeTick = -1e9;
  private scarKey = '';
  private ready = false;
  private scars: MapScars | undefined;
  private worn = new Map<string, { key: string; wheels: Wheels }>();
  private views = new Map<number, Uint8Array>();
  private dimmed = new Map<number, Uint8Array>();
  /** How far a man can be made out. Fog and darkness make every gun shorter, and open fields crossable. */
  sight = 1000;
  private lit: { x: number; y: number; r: number }[] = [];
  private litKey = '';

  constructor(map: BattleMap, scars?: MapScars) {
    this.map = map;
    this.cols = Math.ceil(map.width / CELL);
    this.rows = Math.ceil(map.height / CELL);
    this.size = this.cols * this.rows;
    const f = () => new Float32Array(this.size);
    this.h = f(); this.block = f(); this.veil = f(); this.cover = f(); this.hide = f(); this.walk = f(); this.drive = f();
    this.building = new Int16Array(this.size);
    this.line = new Uint8Array(this.size);
    this.gate = new Uint8Array(this.size);
    this.dug = new Uint8Array(this.size);
    this.rim = Float32Array.from({ length: this.size }, (_, i) => {
      const c = i % this.cols;
      const r = Math.floor(i / this.cols);
      const d = Math.min(c, this.cols - 1 - c, r, this.rows - 1 - r) * CELL;
      return d < 44 ? 1 + 0.8 * (1 - d / 44) : 1;
    });
    this.read(scars);
  }

  index(p: Vec2): number {
    const c = clamp(Math.floor(p.x / CELL), 0, this.cols - 1);
    const r = clamp(Math.floor(p.y / CELL), 0, this.rows - 1);
    return r * this.cols + c;
  }
  centre(i: number): Vec2 {
    return { x: ((i % this.cols) + 0.5) * CELL, y: (Math.floor(i / this.cols) + 0.5) * CELL };
  }
  /** Where a man puts his feet in this square: the middle, or the dry part of it beside deep water. */
  footing(i: number): Vec2 {
    const p = this.centre(i);
    if (!this.wet(p.x, p.y) || !Number.isFinite(this.walk[i]!)) return p;
    let best = p;
    let near = Infinity;
    for (let dy = -2; dy <= 2; dy += 0.5) {
      for (let dx = -2; dx <= 2; dx += 0.5) {
        const d = Math.hypot(dx, dy);
        if (d < near && !this.wet(p.x + dx, p.y + dy)) [best, near] = [{ x: p.x + dx, y: p.y + dy }, d];
      }
    }
    return best;
  }
  gap(a: number, b: number): number {
    return Math.hypot((a % this.cols) - (b % this.cols), Math.floor(a / this.cols) - Math.floor(b / this.cols)) * CELL;
  }
  /** Where this kind of vehicle fits through, square metre by square metre. Holes in banks and wrecks change it, a few loose tiles do not. */
  wheels(type = 'tank'): Wheels {
    const all = roads.get(this.map) ?? new Map<string, Wheels>();
    roads.set(this.map, all);
    const s = this.scars;
    const key = s && (s.gaps.length > 0 || s.wrecks.length > 0 || s.buildings.some((b) => b.damage > 0.95))
      ? `${s.gaps.map((g) => `${g.lineId}${g.from.toFixed()}`).join()}/${s.wrecks.map((w) => `${w.at.x.toFixed()},${w.at.y.toFixed()}`).join()}/${s.buildings.filter((b) => b.damage > 0.95).map((b) => b.id).join()}` : '';
    if (!key) {
      if (!all.has(type)) all.set(type, new Wheels(this.map, undefined, type));
      return all.get(type)!;
    }
    if (this.worn.get(type)?.key !== key) this.worn.set(type, { key, wheels: new Wheels(this.map, s, type) });
    return this.worn.get(type)!.wheels;
  }

  /** Calls back for every cell whose centre is within the radius. */
  around(p: Vec2, radius: number, fn: (i: number, d: number) => void): void {
    const c0 = Math.max(0, Math.floor((p.x - radius) / CELL));
    const c1 = Math.min(this.cols - 1, Math.floor((p.x + radius) / CELL));
    const r0 = Math.max(0, Math.floor((p.y - radius) / CELL));
    const r1 = Math.min(this.rows - 1, Math.floor((p.y + radius) / CELL));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const d = Math.hypot((c + 0.5) * CELL - p.x, (r + 0.5) * CELL - p.y);
        if (d <= radius) fn(r * this.cols + c, d);
      }
    }
  }

  /** Follow what the battle has done to the ground: new holes, ruins, smoke. */
  light(hour: number, weather: Weather, flares: { at: Vec2; radius: number }[] = []): void {
    // At dawn he reckons with the light there will be when his men are half way, not with the dark they start in.
    const sight = Math.max(visibility(hour, weather, this.map.season), visibility(hour + 0.4, weather, this.map.season));
    const key = flares.map((f) => `${Math.round(f.at.x / 8)},${Math.round(f.at.y / 8)}`).join();
    if (key === this.litKey && Math.abs(sight - this.sight) < this.sight * 0.12) return;
    if (sight < DAY || this.sight < DAY) this.dimmed.clear();
    this.sight = sight;
    this.litKey = key;
    this.lit = flares.map((f) => ({ x: f.at.x, y: f.at.y, r: f.radius }));
  }

  refresh(view: Pick<SideView, 'scars' | 'smoke'> & Partial<Pick<SideView, 'hour' | 'weather' | 'flares' | 'tick'>>): void {
    if (view.hour !== undefined && view.weather) this.light(view.hour, view.weather, view.flares);
    const s = view.scars;
    const key = `${s.gaps.length}/${s.buildings.map((b) => b.damage.toFixed(1)).join()}/${s.trenches.length}/${s.wrecks.length}`;
    if (key !== this.scarKey) {
      this.read(s);
      this.scarKey = key;
    }
    const sk = view.smoke.map((c) => `${Math.round(c.at.x / 4)},${Math.round(c.at.y / 4)},${Math.round(c.radius / 2)},${c.density.toFixed(1)}`).join();
    // Smoke drifts all the time. Looking again every four seconds is enough, except when it comes up or is gone.
    const count = view.smoke.length;
    if (sk !== this.smokeKey && (view.tick === undefined || view.tick - this.smokeTick >= 40 || (count === 0) !== (this.smoke.length === 0))) {
      this.smokeKey = sk;
      this.smokeTick = view.tick ?? 0;
      this.smoke = clouds(view.smoke);
      this.dimmed.clear();
    }
  }

  /** Share of a crouching man seen from a point, 0 to 255 for every cell. Keep the result read-only. */
  viewFrom(from: number, eye = EYE): Uint8Array {
    const lift = this.building[from]! >= 0 ? this.upper(this.building[from]!) : 0;
    const height = eye + lift;
    const key = from * 64 + Math.min(63, Math.round(height * 4));
    let known = this.views.get(key);
    if (!known) {
      if (this.views.size > 1500) this.views.clear();
      known = this.cast(from, height);
      this.views.set(key, known);
    }
    if (this.smoke.length === 0 && this.sight >= DAY) return known;
    let dim = this.dimmed.get(key);
    if (!dim) {
      dim = this.sight < DAY ? this.inTheDark(known, this.centre(from)) : known;
      if (this.smoke.length > 0) dim = this.throughSmoke(dim, this.centre(from));
      this.dimmed.set(key, dim);
    }
    return dim;
  }

  /** Rays to every cell on the edge of the map. */
  private cast(from: number, height: number): Uint8Array {
    const { cols, rows, h, block, veil } = this;
    const out = new Uint8Array(this.size);
    const c0 = from % cols;
    const r0 = (from - c0) / cols;
    const z = h[from]! + height;
    out[from] = 255;
    const reach = Math.ceil(520 / CELL);
    const rim = 2 * (cols + rows) - 4;
    for (let e = 0; e < rim; e++) {
      const tc = e < cols ? e : e < 2 * cols ? e - cols : e < 2 * cols + rows - 2 ? 0 : cols - 1;
      const tr = e < cols ? 0 : e < 2 * cols ? rows - 1 : e < 2 * cols + rows - 2 ? e - 2 * cols + 1 : e - 2 * cols - rows + 3;
      const n = Math.max(Math.abs(tc - c0), Math.abs(tr - r0));
      if (n === 0) continue;
      const dc = (tc - c0) / n;
      const dr = (tr - r0) / n;
      const metre = Math.sqrt(dc * dc + dr * dr) * CELL;
      const steps = n < reach ? n : reach;
      let slope = -1e9;
      let clear = 1;
      let x = c0 + 0.5;
      let y = r0 + 0.5;
      let d = 0;
      for (let k = 1; k <= steps; k++) {
        x += dc;
        y += dr;
        d += metre;
        const i = (y | 0) * cols + (x | 0);
        const g = h[i]!;
        // A man in a hedge or a house shows himself at its edge, so only what lies before him hides him.
        if ((g + TOP - z) / d >= slope) {
          const v = (clear * 255 + 0.5) | 0;
          if (v > out[i]!) out[i] = v;
        }
        const s = (g + block[i]! - z) / d;
        if (s > slope) slope = s;
        const w = veil[i]!;
        if (w > 0) {
          clear *= 1 - (z + slope * d - g > 2.4 ? w * 0.3 : w);
          if (clear <= 0.04) break;
        }
        // Nothing that stands behind such a wall can still be seen.
        if (slope > 0.6) break;
      }
    }
    return out;
  }

  private inTheDark(clear: Uint8Array, o: Vec2): Uint8Array {
    const out = new Uint8Array(clear.length);
    const far = this.sight * 1.15;
    const put = (p: Vec2, r: number, all: boolean): void => {
      const { cols, rows } = this;
      for (let y = Math.max(0, Math.floor((p.y - r) / CELL)); y <= Math.min(rows - 1, (p.y + r) / CELL); y++) {
        for (let x = Math.max(0, Math.floor((p.x - r) / CELL)); x <= Math.min(cols - 1, (p.x + r) / CELL); x++) {
          const i = y * cols + x;
          if (clear[i] === 0) continue;
          const d = Math.hypot((x + 0.5) * CELL - p.x, (y + 0.5) * CELL - p.y);
          if (d <= r) out[i] = Math.max(out[i]!, clear[i]! * (all ? 1 : clamp((far - d) / (0.35 * this.sight), 0, 1)));
        }
      }
    };
    put(o, far, false);
    for (const f of this.lit) put(f, f.r, true);
    return out;
  }

  private throughSmoke(clear: Uint8Array, o: Vec2): Uint8Array {
    const out = new Uint8Array(clear);
    const { cols, rows } = this;
    const all = this.smoke.map((s) => ({ x: s.x - o.x, y: s.y - o.y, rr: s.r * s.r, d: s.d }));
    for (let r = 0, i = 0; r < rows; r++) {
      const py = (r + 0.5) * CELL - o.y;
      for (let c = 0; c < cols; c++, i++) {
        if (out[i] === 0) continue;
        const px = (c + 0.5) * CELL - o.x;
        const far = px * px + py * py;
        if (far < 1) continue;
        let lost = 0;
        for (const s of all) {
          // Most clouds are nowhere near this line of sight. That is quickly said without a root.
          const cross = s.x * py - s.y * px;
          if (cross * cross >= s.rr * far) continue;
          const dot = s.x * px + s.y * py;
          if (dot < 0 && s.x * s.x + s.y * s.y >= s.rr) continue;
          const len = Math.sqrt(far);
          const along = dot / len;
          const half = Math.sqrt(s.rr - (cross * cross) / far);
          const inside = Math.min(len, along + half) - Math.max(0, along - half);
          if (inside > 0) lost += inside * s.d;
        }
        if (lost > 0) out[i] = out[i]! * Math.exp(-lost / 6);
      }
    }
    return out;
  }
  /** 0 = hidden, 1 = in full view. */
  sees(from: Vec2, to: Vec2): number {
    return this.viewFrom(this.index(from))[this.index(to)]! / 255;
  }

  private upper(b: number): number {
    const x = this.map.buildings[b]!;
    return x.damage > 0.6 ? 0 : (x.storeys - 1) * x.storeyHeight;
  }

  private wet(x: number, y: number): boolean {
    const { map } = this;
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) return true;
    return SURFACES[map.surface[Math.floor(y) * map.width + Math.floor(x)]!] === 'deepWater';
  }
  /** A fallen tree, a plank, a row of carts: a dry strip narrower than one of these squares, with deep water on both sides. */
  private plank(p: Vec2): boolean {
    const crosses = (sx: number, sy: number): boolean => {
      let strips = 0;
      for (let k = -1.5; k <= 1.5; k++) {
        const wet = (d: number): boolean => this.wet(p.x + sx * k + sy * d, p.y + sy * k + sx * d);
        // Scan across: water, something dry in the middle, water again. Or the bank itself, where the strip begins.
        const middle = [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2].filter((d) => !wet(d)).length;
        if (middle === 0) return false;
        if (middle < 9 && [3, 4, 5].some((d) => wet(-d)) && [3, 4, 5].some(wet)) strips++;
        else if (middle < 9) return false;
      }
      return strips > 0;
    };
    return crosses(1, 0) || crosses(0, 1);
  }

  private read(scars?: MapScars): void {
    const { map } = this;
    this.scars = scars;
    const damaged = scars !== undefined && (scars.gaps.length > 0 || scars.buildings.length > 0 || scars.trenches.length > 0 || scars.wrecks.length > 0);
    const seen = this.views;
    const before = this.ready ? { block: this.block.slice(), veil: this.veil.slice() } : null;
    this.dimmed.clear();
    for (let i = 0; i < this.size; i++) {
      const p = this.centre(i);
      this.h[i] = groundAt(map, p);
      const s = SURFACE[SURFACES[map.surface[Math.min(map.height - 1, Math.floor(p.y)) * map.width + Math.min(map.width - 1, Math.floor(p.x))]!] ?? 'grass'];
      this.walk[i] = Number.isFinite(s.walk) ? s.walk / 1.3 : this.plank(p) ? PLANK : Infinity;
      this.drive[i] = s.drive / 3;
      this.cover[i] = s.cover;
      this.hide[i] = s.hide;
      this.veil[i] = s.veil;
      this.block[i] = 0;
      this.building[i] = -1;
      this.line[i] = 0;
      this.gate[i] = 0;
      this.dug[i] = 0;
    }
    for (const t of map.trees) {
      const i = this.index(t.at);
      const bush = t.kind === 'bush';
      this.cover[i] = Math.max(this.cover[i]!, bush ? 0.05 : 0.3);
      this.hide[i] = Math.max(this.hide[i]!, bush ? 0.7 : 0.35);
      this.veil[i] = Math.min(0.7, this.veil[i]! + (bush ? 0.4 : t.kind === 'pine' ? 0.12 : 0.05));
      this.drive[i] = Math.max(this.drive[i]!, bush ? 0.5 : 1.6);
    }
    for (const l of map.lines) this.readLine(l, scars?.gaps.filter((g) => g.lineId === l.id) ?? []);
    for (const t of scars?.trenches ?? []) this.stroke(t, 1.5, (i) => this.asLine(i, LINE.trench, 0, 1.5));
    map.buildings.forEach((b, n) => {
      const damage = Math.max(b.damage, scars?.buildings.find((x) => x.id === b.id)?.damage ?? 0);
      const box = bounds(b.outline);
      let any = false;
      const put = (i: number) => {
        any = true;
        this.building[i] = n;
        this.block[i] = (b.storeys * b.storeyHeight + 2) * (1 - damage * 0.8);
        this.cover[i] = b.walls === 'timber' || b.walls === 'clay' ? 0.45 : 0.85;
        this.hide[i] = 0.85;
        this.walk[i] = 2.2 / 1.3;
        this.drive[i] = Infinity;
      };
      for (let y = Math.floor(box.y0 / CELL); y <= box.y1 / CELL; y++) {
        for (let x = Math.floor(box.x0 / CELL); x <= box.x1 / CELL; x++) {
          const p = { x: (x + 0.5) * CELL, y: (y + 0.5) * CELL };
          if (x >= 0 && y >= 0 && x < this.cols && y < this.rows && inside(p, b.outline)) put(y * this.cols + x);
        }
      }
      if (!any) put(this.index({ x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 }));
    });
    for (const p of map.props) {
      if (!p.solid) continue;
      const i = this.index(p.at);
      this.cover[i] = Math.max(this.cover[i]!, 0.5);
      this.hide[i] = Math.max(this.hide[i]!, 0.4);
      this.drive[i] = Infinity;
    }
    for (const w of scars?.wrecks ?? []) {
      const i = this.index(w.at);
      this.cover[i] = Math.max(this.cover[i]!, 0.7);
      this.block[i] = Math.max(this.block[i]!, 2);
      this.drive[i] = Infinity;
    }
    this.ready = true;
    if (!damaged) {
      this.views = pristine.get(map) ?? new Map<number, Uint8Array>();
      pristine.set(map, this.views);
    } else this.views = before ? this.stillTrue(seen, before) : new Map();
  }
  /** One roof less changes what is seen past that house, and nothing else. All other views stay as they are. */
  private stillTrue(views: Map<number, Uint8Array>, before: { block: Float32Array; veil: Float32Array }): Map<number, Uint8Array> {
    const { cols, size } = this;
    const other: number[] = [];
    for (let i = 0; i < size; i++) if (Math.abs(this.block[i]! - before.block[i]!) > 0.4 || Math.abs(this.veil[i]! - before.veil[i]!) > 0.02) other.push(i);
    if (other.length === 0) return new Map(views);
    const out = new Map<number, Uint8Array>();
    if (other.length > 400) return out;
    for (const [key, v] of views) {
      const from = Math.floor(key / 64);
      if (!other.some((i) => this.gap(from, i) < 12 || [i, i - 1, i + 1, i - cols, i + cols].some((q) => q >= 0 && q < size && v[q]! > 0))) out.set(key, v);
    }
    return out;
  }

  private asLine(i: number, k: (typeof LINE)['bocage'], height: number, width: number): void {
    this.cover[i] = Math.max(this.cover[i]!, k.cover);
    this.hide[i] = Math.max(this.hide[i]!, k.hide);
    if (k.blocks) this.block[i] = Math.max(this.block[i]!, height);
    if (Number.isFinite(this.walk[i]!)) this.walk[i] = Math.max(this.walk[i]!, 1 / 1.3) + k.cross / Math.max(CELL, width);
    // Tanks push over hedges and low garden walls, slowly. Banks and high walls stop them.
    if (!k.vehicle || (k === LINE.stoneWall && height >= 1.7)) this.drive[i] = Infinity;
    else if (k.blocks && Number.isFinite(this.drive[i]!)) this.drive[i] = this.drive[i]! + 2;
    if (k.cover > 0.2 || k.hide > 0.5) this.line[i] = 1;
  }

  private readLine(l: LineFeature, holes: { from: number; to: number }[]): void {
    const k = LINE[l.kind];
    const gaps = [...l.gaps, ...holes];
    if (l.kind === 'sunkenLane') {
      // The lane itself is the way: easy to follow, hidden from the fields beside it.
      this.stroke(l.points, l.width / 2, (i) => {
        this.cover[i] = Math.max(this.cover[i]!, k.cover);
        this.hide[i] = Math.max(this.hide[i]!, k.hide);
        this.line[i] = 1;
        this.h[i] = Math.min(this.h[i]!, this.h[i]! - Math.max(0, l.height - this.carved(i)));
      });
      return;
    }
    this.stroke(l.points, l.width / 2, (i, along) => {
      const gap = gaps.find((g) => along >= g.from - 1.5 && along <= g.to + 1.5);
      if (gap && 'kind' in gap && gap.kind === 'gate' && k.blocks) this.gate[i] = 1;
      if (!gap && l.kind === 'trench') this.dug[i] = 1;
      if (!gap) this.asLine(i, k, l.height, l.width);
      // Six men in single file need some seconds for a gate as well.
      else if (k.blocks && Number.isFinite(this.walk[i]!)) this.walk[i] = this.walk[i]! + 1.2;
      // A hole that men slip through does not let a tank pass. A gate does.
      else if (l.kind === 'bocage' && gap.to - gap.from < 3) this.drive[i] = Infinity;
    });
  }

  /** How deep the ground at a cell already lies below its surroundings, so that a carved lane is not counted twice. */
  private carved(i: number): number {
    const p = this.centre(i);
    let sum = 0;
    for (const [x, y] of [[10, 0], [-10, 0], [0, 10], [0, -10]] as const) sum += groundAt(this.map, { x: p.x + x, y: p.y + y });
    return Math.max(0, sum / 4 - this.h[i]!);
  }

  /** Every cell a line passes through, with the distance along the line. */
  private stroke(points: Vec2[], half: number, fn: (i: number, along: number) => void): void {
    const best = new Map<number, number>();
    let walked = 0;
    for (let k = 0; k + 1 < points.length; k++) {
      const a = points[k]!;
      const b = points[k + 1]!;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len === 0) continue;
      const nx = -(b.y - a.y) / len;
      const ny = (b.x - a.x) / len;
      const side = Math.max(0, half - 1);
      for (let s = 0; s <= len; s += 1) {
        for (const o of side > 0.5 ? [-side, 0, side] : [0]) {
          const p = { x: a.x + ((b.x - a.x) * s) / len + nx * o, y: a.y + ((b.y - a.y) * s) / len + ny * o };
          if (p.x < 0 || p.y < 0 || p.x >= this.map.width || p.y >= this.map.height) continue;
          const i = this.index(p);
          if (!best.has(i)) best.set(i, walked + s);
          else if (Math.hypot(p.x - this.centre(i).x, p.y - this.centre(i).y) < 1) best.set(i, walked + s);
        }
      }
      walked += len;
    }
    best.forEach((along, i) => fn(i, along));
  }
}

/** The battle reports smoke in many small puffs. For planning, a few round clouds are enough. */
function clouds(puffs: SideView['smoke']): { x: number; y: number; r: number; d: number }[] {
  const left = puffs.filter((p) => p.density > 0.06).sort((a, b) => b.density - a.density || a.at.x - b.at.x || a.at.y - b.at.y);
  const out: { x: number; y: number; r: number; d: number }[] = [];
  while (left.length > 0 && out.length < 12) {
    const core = left[0]!;
    const reach = Math.max(9, core.radius);
    let x = 0;
    let y = 0;
    let d = 0;
    let n = 0;
    let area = 0;
    for (let i = left.length - 1; i >= 0; i--) {
      const p = left[i]!;
      if (Math.hypot(p.at.x - core.at.x, p.at.y - core.at.y) > reach) continue;
      x += p.at.x; y += p.at.y; d += p.density; area += p.radius * p.radius; n++;
      left.splice(i, 1);
    }
    out.push({ x: x / n, y: y / n, r: n === 1 ? core.radius : Math.min(reach + 2, Math.sqrt(area) * 0.95), d: clamp(d / n, 0, 1) });
  }
  return out;
}

export function groundAt(map: BattleMap, p: Vec2): number {
  const g = map.ground;
  const x = clamp(p.x / g.cell, 0, g.cols - 1.001);
  const y = clamp(p.y / g.cell, 0, g.rows - 1.001);
  const c = Math.floor(x);
  const r = Math.floor(y);
  const fx = x - c;
  const fy = y - r;
  const at = (cc: number, rr: number) => g.h[rr * g.cols + cc] ?? 0;
  return (at(c, r) * (1 - fx) + at(c + 1, r) * fx) * (1 - fy) + (at(c, r + 1) * (1 - fx) + at(c + 1, r + 1) * fx) * fy;
}

export function bounds(points: Vec2[]): { x0: number; y0: number; x1: number; y1: number } {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const p of points) {
    b.x0 = Math.min(b.x0, p.x); b.y0 = Math.min(b.y0, p.y); b.x1 = Math.max(b.x1, p.x); b.y1 = Math.max(b.y1, p.y);
  }
  return b;
}

export function inside(p: Vec2, outline: Vec2[]): boolean {
  let hit = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[i]!;
    const b = outline[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}
