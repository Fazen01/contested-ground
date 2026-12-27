import type { BattleMap, LineFeature, LineKind, MapScars, Prop, Rng, RoadLine, Surface, Tree, Vec2 } from '../shared/index.ts';
import { SURFACES, clamp, createRng } from '../shared/index.ts';
import { boxesOf, raiseBuilding } from './buildings.ts';
import { crossings } from './crossings.ts';
import { dist, bounds, closed, curve, inside, layers, length, nearest, noise2, offset, pointAt, resample, slice, toEdge, vec, vecs } from './geometry.ts';
import { buildGround, carveRiver, heightAt, level, raiseDeck } from './ground.ts';
import { dealDamage } from './fate.ts';
import { buildHomesteads } from './homesteads.ts';
import { laneWidth, sunkenLines } from './lanes.ts';
import { signsOfLife } from './life.ts';
import type { FieldPlan, FieldUse, MapPlan } from './plan.ts';
import { SOLID } from './plan.ts';
import { buildStreets, growFarms } from './village.ts';
import { besideHedges } from './shells.ts';
import { snowfall } from './winter.ts';

const code = Object.fromEntries(SURFACES.map((s, i) => [s, i])) as Record<Surface, number>;

/** A line while it is being worked on. */
interface Piece {
  id: string;
  kind: LineKind;
  points: Vec2[];
  width: number;
  height: number;
  trees: number;
  gaps: LineFeature['gaps'];
  /** Belongs to this road: that road does not cut it. */
  road?: string;
}
interface Road { id: string; line: Vec2[]; width: number; surface: Surface; traffic: number; sunken: number; vehicles: boolean }
/** A closed area between lines and roads. */
export interface Field { id: number; cells: number[]; use: FieldUse; centre: Vec2; axis: number }

/** What stands in a square metre, while fields are being found. Fields are numbered from FIRST_FIELD. */
const FREE = 0;
const LINE = 1;
const ROAD = 2;
const WOOD = 3;
const YARD = 4;
const WATER = 5;
/** Splits fields like a hedge, but anyone can step over it. */
const DITCH = 6;
const FIRST_FIELD = 10;

const GREEN: LineKind[] = ['bocage', 'hedge'];
const SHAPE: Record<LineKind, { width: number; height: number; trees: number }> = {
  bocage: { width: 3.2, height: 3.3, trees: 7 }, hedge: { width: 1.6, height: 1.9, trees: 1.5 }, stoneWall: { width: 0.6, height: 1.3, trees: 0 },
  fence: { width: 0.3, height: 1.2, trees: 0 }, wire: { width: 1.6, height: 0.9, trees: 0 }, ditch: { width: 1.4, height: 0.7, trees: 0 },
  sunkenLane: { width: 4.5, height: 1.3, trees: 0 }, stream: { width: 1.6, height: 0.6, trees: 0 }, trench: { width: 0.9, height: 1.2, trees: 0 },
  railway: { width: 4, height: 0.4, trees: 0 },
};

export interface Composed { map: BattleMap; fields: Field[]; roads: Road[]; fieldAt: Int16Array }

export function compose(plan: MapPlan): BattleMap {
  return composeAll(plan).map;
}

/** The map and the working parts that the checker needs. */
export function composeAll(written: MapPlan): Composed {
  const { width: W, height: H, seed } = written;
  const root = createRng(seed);
  const streets = buildStreets(written, root.fork('streets'));
  const grown = buildHomesteads(written.homesteads ? streets : growFarms(streets, root.fork('farms'), written.buildings.length), root.fork('homesteads'));
  const plan = dealDamage(grown, root.fork('damage'), written.buildings.length);
  const ground = buildGround(plan.ground, W, H, seed);
  const within = (p: Vec2, m = 0): boolean => p.x >= m && p.y >= m && p.x <= W - m && p.y <= H - m;
  const cell = (p: Vec2): number => clamp(Math.floor(p.y), 0, H - 1) * W + clamp(Math.floor(p.x), 0, W - 1);

  const shells = (plan.shelled ?? []).map((s) => ({ ...s, c: vec(s.at) }));
  /** 0 = untouched, 1 = shelled for weeks. */
  const battered = (p: Vec2): number =>
    clamp(shells.reduce((m, s) => m + ((s.craters * 260) / (s.radius * s.radius)) * clamp(1.3 - dist(s.c, p) / s.radius, 0, 1), 0), 0, 1);

  // ------------------------------------------------------------ rivers and bridges
  const rivers = (plan.rivers ?? []).map((r, k) => ({
    ...r, line: curve(vecs(r.points), 5), half: (along: number): number => (r.width / 2) * (1 + 0.14 * noise2(along / 31, k * 5.3, seed + 91)),
  }));
  const base = plan.ground.base ?? 0;
  /** Metres from the water's edge for every square metre, negative in the river. Only filled near rivers. */
  const shore = new Float32Array(rivers.length ? W * H : 0).fill(1e3);
  for (const r of rivers) {
    for (let s = 0, total = length(r.line); s <= total; s += 1) {
      const { at } = pointAt(r.line, s);
      const half = r.half(s);
      const reach = half + 28;
      for (let y = Math.max(0, Math.floor(at.y - reach)); y <= Math.min(H - 1, at.y + reach); y++) {
        for (let x = Math.max(0, Math.floor(at.x - reach)); x <= Math.min(W - 1, at.x + reach); x++) {
          const [dx, dy] = [x + 0.5 - at.x, y + 0.5 - at.y];
          const d = Math.sqrt(dx * dx + dy * dy) - half;
          if (d < shore[y * W + x]!) shore[y * W + x] = d;
        }
      }
    }
  }
  const beyond = (x: number, y: number): number => (rivers.length ? shore[clamp(Math.floor(y), 0, H - 1) * W + clamp(Math.floor(x), 0, W - 1)]! : 1e3);
  const wet = (p: Vec2, more = 0): boolean => beyond(p.x, p.y) < more;
  const bridges = (plan.bridges ?? []).map((b) => ({ ...b, a: vec(b.from), b: vec(b.to) }));
  const deckEnds = bridges.map((b): [number, number] => [heightAt(ground, b.a.x, b.a.y), heightAt(ground, b.b.x, b.b.y)]);
  for (const r of rivers) carveRiver(ground, beyond, r.level - base, r.bank);
  bridges.forEach((b, i) => {
    const low = Math.max(...rivers.map((r) => r.level - base)) + 0.5;
    if (b.kind === 'stone') raiseDeck(ground, b.a, b.b, b.width, deckEnds[i]!, b.rise ?? 0.8);
    // The fallen arch: the deck sags down to the water in the middle.
    else if (b.kind === 'ruined') raiseDeck(ground, b.a, b.b, b.width, deckEnds[i]!, low - (deckEnds[i]![0] + deckEnds[i]![1]) / 2);
    else raiseDeck(ground, b.a, b.b, b.width, [low, low], 0);
  });

  // ------------------------------------------------------------ roads and lines
  const roads: Road[] = plan.roads.map((r) => ({
    id: r.id, line: curve(vecs(r.points), 4), width: r.width, surface: r.surface, traffic: r.traffic ?? 0.4,
    sunken: r.sunken ?? 0, vehicles: r.vehicles ?? true,
  }));

  const boxes = new Map(roads.map((r) => [r, bounds(r.line)]));
  const boxOf = (r: Road): ReturnType<typeof bounds> => boxes.get(r)!;
  /** Lets a line wander a little, as hedges and streams do. The ends stay where they are. */
  const natural = (line: Vec2[], amount: number, salt: number): Vec2[] => {
    const pts = resample(line, 5);
    const side = offset(pts, 1);
    const total = length(pts);
    let along = 0;
    return pts.map((p, i) => {
      if (i > 0) along += dist(pts[i - 1]!, p);
      const hold = clamp(Math.min(along, total - along) / 8, 0, 1);
      const push = (noise2(along / 17, salt * 7.3, seed + 3) + 0.6 * noise2(along / 47, salt * 3.1, seed + 4)) * amount * hold;
      return { x: p.x + (side[i]!.x - p.x) * push, y: p.y + (side[i]!.y - p.y) * push };
    });
  };

  /** Old hedges follow the plough and forgotten plots: many bow a little, some have a step in the middle, only the young ones are straight. */
  const bent = (ends: Vec2[], name: string, free: (p: Vec2) => boolean): Vec2[] => {
    const [a, b] = [ends[0]!, ends[ends.length - 1]!];
    const len = dist(a, b);
    const bentRng = root.fork(`bent ${name}`);
    const most = Math.min(7, len * 0.09);
    const side = bentRng.chance(0.5) ? 1 : -1;
    const size = side * most * bentRng.range(0.25, 1);
    const luck = bentRng.next();
    const at = bentRng.range(0.35, 0.65);
    const shape = (t: number): number => {
      if (luck < 0.2 || len < 35) return 0;
      // One bow, a double bend, or a step between two straight halves.
      if (luck < 0.62) return Math.sin(Math.PI * t) * size;
      if (luck < 0.82) return Math.sin(2 * Math.PI * t) * size * 0.6;
      const turn = clamp((t - at) * (len / 9) + 0.5, 0, 1);
      return (turn - t) * size * 1.3;
    };
    const [nx, ny] = [-(b.y - a.y) / (len || 1), (b.x - a.x) / (len || 1)];
    const n = Math.max(1, Math.round(len / 5));
    const line = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      return { x: a.x + (b.x - a.x) * t + nx * shape(t), y: a.y + (b.y - a.y) * t + ny * shape(t) };
    });
    // Only over open ground of this field.
    const clear = line.slice(1, -1).every((p) => [3, -3].every((d) => free({ x: p.x + nx * d, y: p.y + ny * d }) || dist(p, a) < 6 || dist(p, b) < 6));
    return clear ? line : ends;
  };

  const villages = (plan.villages ?? []).map(vecs);
  const houses = plan.buildings.flatMap((b) => boxesOf(b)).map((shape) => ({ shape, box: bounds(shape, 3) }));
  const pieces: Piece[] = [];
  /** Every line, field and gate draws its own numbers from its name or place, so that a change in one corner leaves the rest alone. */
  const shaped = (id: string, kind: LineKind, style: { width?: number; height?: number; trees?: number }): Pick<Piece, 'width' | 'height' | 'trees'> => {
    const styleRng = root.fork(`style ${id}`);
    const s = SHAPE[kind];
    const vary = GREEN.includes(kind);
    return {
      width: +(style.width ?? s.width * (vary ? styleRng.range(0.85, 1.2) : 1)).toFixed(2),
      height: +(style.height ?? s.height * (vary ? 0.68 + 0.55 * styleRng.next() ** 1.3 : 1)).toFixed(2),
      // Some hedges are bare, some are nearly a row of trees.
      trees: style.trees ?? s.trees * (vary ? 0.15 + 2.4 * styleRng.next() ** 1.7 : 1),
    };
  };

  const yards = (plan.patches ?? []).filter((k) => k.surface === 'courtyard').map((k) => ({ shape: vecs(k.outline), box: bounds(vecs(k.outline)) }));
  /** Removes the parts where a road runs, and what is outside the map. */
  const cut = (p: Piece, skipRoads: boolean): Piece[] => {
    const total = length(p.points);
    // Nobody lets a hedge grow across his own yard. One that only runs along the edge stays.
    const through: [number, number][] = [];
    if (GREEN.includes(p.kind)) for (const y of yards) {
      let from = -1;
      let deep = 0;
      for (let s = 0; s < total + 0.5; s += 0.5) {
        const { at } = pointAt(p.points, Math.min(s, total));
        const within = s <= total && at.x > y.box.x0 && at.x < y.box.x1 && at.y > y.box.y0 && at.y < y.box.y1 && inside(y.shape, at);
        if (within) {
          if (from < 0) [from, deep] = [s, 0];
          deep = Math.max(deep, Math.abs(toEdge(y.shape, at)));
        } else if (from >= 0) {
          if (deep > 3) through.push([from - 0.3, s]);
          from = -1;
        }
      }
    }
    const clear = (s: number): boolean => {
      if (through.some(([a, b]) => s > a && s < b)) return false;
      const { at } = pointAt(p.points, s);
      if (!within(at) || (p.kind !== 'stream' && wet(at, p.width / 2))) return false;
      if (skipRoads) return true;
      if (p.road && villages.some((v) => inside(v, at))) return false;
      // Hedges end where a house stands.
      if (GREEN.includes(p.kind) && houses.some(({ shape, box }) => at.x > box.x0 && at.x < box.x1 && at.y > box.y0 && at.y < box.y1 && toEdge(shape, at) < p.width / 2 + 0.4)) return false;
      return roads.every((r) => {
        const own = r.id === p.road;
        // Water runs right up to the bridge, hedges and ditches stop a step before the road.
        const room = r.width / 2 + p.width / 2 + (own ? 0.1 : p.kind === 'stream' ? 0.25 : 0.7);
        const b = boxOf(r);
        return at.x < b.x0 - room || at.x > b.x1 + room || at.y < b.y0 - room || at.y > b.y1 + room || nearest(r.line, at).d > room;
      });
    };
    const out: Piece[] = [];
    let start = -1;
    // One step past the end, always, so that the last piece is closed.
    for (let s = 0; s < total + 0.5; s += 0.5) {
      const ok = s <= total && clear(s);
      if (ok && start < 0) start = s;
      const last = s + 0.5 >= total + 0.5;
      if ((!ok || last) && start >= 0) {
        const end = ok ? Math.min(total, s) : Math.min(total, s - 0.5);
        if (end - start > 3) {
          const whole = start === 0 && end >= total - 0.5;
          out.push({ ...p, id: whole ? p.id : `${p.id}.${out.length + 1}`, points: whole ? p.points : slice(p.points, start, end), gaps: [] });
        }
        start = -1;
      }
    }
    return out;
  };

  /** Moves an end onto the nearest line or the map edge, so that there is no accidental slit. */
  const join = (line: Vec2[]): Vec2[] => {
    const pts = line.map((p) => ({ ...p }));
    for (const i of [0, pts.length - 1]) {
      const p = pts[i]!;
      let best = 7;
      let to: Vec2 | null = null;
      for (const q of pieces) {
        const n = nearest(q.points, p);
        if (n.d < best) [best, to] = [n.d, n.at];
      }
      if (p.x < best) [best, to] = [p.x, { x: 0, y: p.y }];
      if (p.y < best) [best, to] = [p.y, { x: p.x, y: 0 }];
      if (W - p.x < best) [best, to] = [W - p.x, { x: W, y: p.y }];
      if (H - p.y < best) [best, to] = [H - p.y, { x: p.x, y: H }];
      if (to) pts[i] = to;
    }
    return pts;
  };

  plan.roads.forEach((r, i) => {
    const road = roads[i]!;
    const sides = r.hedges === 'both' ? [1, -1] : r.hedges === 'left' ? [1] : r.hedges === 'right' ? [-1] : [];
    for (const side of sides) {
      const s = shaped(`${r.id}${side}`, 'bocage', r.hedge ?? {});
      const line = offset(road.line, side * (Math.max(road.width / 2 + 0.8, laneWidth(road) / 2 + 0.1) + s.width / 2));
      pieces.push(...cut({ id: `${r.id}-${side > 0 ? 'left' : 'right'}`, kind: 'bocage', points: natural(line, 0.35, i * 2 + side), ...s, gaps: [], road: r.id }, false));
    }
  });
  for (const b of bridges) {
    if (b.kind !== 'stone' && b.kind !== 'ruined') continue;
    const long = dist(b.a, b.b);
    for (const side of [1, -1]) {
      // Of the ruined one only the stumps at both banks still have their walls.
      const gone: LineFeature['gaps'] = b.kind === 'ruined' ? [{ from: +(long * 0.24).toFixed(1), to: +(long * (side > 0 ? 0.7 : 0.8)).toFixed(1), kind: 'hole' }] : [];
      pieces.push({ id: `${b.id}-wall${side}`, kind: 'stoneWall', points: offset([b.a, b.b], side * (b.width / 2 + 0.1)), width: 0.5, height: 1, trees: 0, gaps: gone });
    }
  }
  /** Where a real road crosses a stream there is a small stone bridge: a low wall on both sides of the road. */
  const parapets = (id: string, water: Vec2[], wide: number): Piece[] => {
    const out: Piece[] = [];
    if (wide < 2) return out;
    for (const r of roads) {
      if (r.width < 3.6 || (r.surface !== 'pavedRoad' && r.surface !== 'dirtRoad')) continue;
      let before = 1e9;
      for (let s = 0, total = length(water); s <= total; s += 0.5) {
        const { at, dir } = pointAt(water, s);
        const { d, along } = nearest(r.line, at);
        // The closest point of a crossing, not of a stream that only runs beside the road.
        if (d < 0.4 && d <= before && !out.some((o) => dist(o.points[0]!, at) < 14)) {
          const way = pointAt(r.line, along).dir;
          const slant = Math.max(0.45, Math.abs(way.x * dir.y - way.y * dir.x));
          const half = Math.min(wide / slant / 2 + 1.4, 6);
          const reach = (side: number): Vec2[] => offset(slice(r.line, Math.max(0, along - half), Math.min(length(r.line), along + half)), side * (r.width / 2 + 0.4));
          for (const side of [1, -1]) out.push({ id: `${id}-bridge${out.length + 1}`, kind: 'stoneWall', points: reach(side), width: 0.45, height: 0.75, trees: 0, gaps: [] });
        }
        before = d;
      }
    }
    // Not where another road comes in.
    return out.filter((w) => length(w.points) > 3 && roads.every((r) => w.points.every((q) => nearest(r.line, q).d > r.width / 2 + 0.3)));
  };
  const levelCrossings = (rails: Vec2[]): LineFeature['gaps'] => {
    const found: LineFeature['gaps'] = [];
    for (const r of roads) {
      let from = -1;
      for (let s = 0, total = length(rails); s <= total; s += 0.5) {
        const on = nearest(r.line, pointAt(rails, s).at).d < r.width / 2 + 0.9;
        if (on && from < 0) from = s;
        if (from >= 0 && (!on || s + 0.5 > total)) {
          found.push({ from, to: s, kind: 'gate' });
          from = -1;
        }
      }
    }
    return found.sort((a, b) => a.from - b.from);
  };
  plan.lines.forEach((l, i) => {
    const kind = l.kind ?? 'bocage';
    const wild = !l.straight && (GREEN.includes(kind) || kind === 'stream' || kind === 'ditch');
    let pts = vecs(l.points);
    if (!l.loose && (GREEN.includes(kind) || kind === 'stoneWall' || kind === 'fence')) pts = join(pts);
    if (l.curved) pts = curve(pts, 5);
    pts = wild ? natural(pts, 1.1, 40 + i) : pts;
    if (kind === 'stream' && !l.overRoads) pieces.push(...parapets(l.id ?? `line${i + 1}`, pts, l.width ?? SHAPE.stream.width));
    const made = cut({ id: l.id ?? `line${i + 1}`, kind, points: pts, ...shaped(l.id ?? `line${i + 1}`, kind, l), gaps: [] }, l.overRoads ?? false);
    // A railway runs over the roads, but its bank does not: every road has a level crossing.
    if (l.overRoads) for (const p of made) p.gaps.push(...levelCrossings(p.points));
    pieces.push(...made);
  });

  // ------------------------------------------------------------ closed areas
  const area = new Int16Array(W * H);
  const stamp = (line: readonly Vec2[], radius: number, value: number): void => {
    for (let s = 0, total = length(line); s <= total; s += 0.5) {
      const { at } = pointAt(line, s);
      for (let y = Math.max(0, Math.floor(at.y - radius)); y <= Math.min(H - 1, at.y + radius); y++) {
        for (let x = Math.max(0, Math.floor(at.x - radius)); x <= Math.min(W - 1, at.x + radius); x++) {
          const [dx, dy] = [x + 0.5 - at.x, y + 0.5 - at.y];
          if (dx * dx + dy * dy <= radius * radius) area[y * W + x] = value;
        }
      }
    }
  };
  const fillShape = (shape: Vec2[], act: (i: number, x: number, y: number) => void, grow = 0): void => {
    const b = bounds(shape, grow);
    for (let y = Math.max(0, Math.floor(b.y0)); y < Math.min(H, b.y1); y++) {
      for (let x = Math.max(0, Math.floor(b.x0)); x < Math.min(W, b.x1); x++) {
        const at = { x: x + 0.5, y: y + 0.5 };
        if (grow === 0 ? inside(shape, at) : toEdge(shape, at) < grow) act(y * W + x, x, y);
      }
    }
  };
  const woods = (plan.woods ?? []).map((w) => ({ ...w, shape: vecs(w.outline) }));
  const patches = (plan.patches ?? []).map((p) => ({ ...p, shape: vecs(p.outline) }));
  for (const w of woods) fillShape(w.shape, (i) => { area[i] = WOOD; });
  for (const p of patches) if (p.surface === 'courtyard' || p.surface === 'garden') fillShape(p.shape, (i) => { area[i] = YARD; });
  for (const b of plan.buildings) for (const box of boxesOf(b)) fillShape(box, (i) => { area[i] = YARD; }, 3);
  for (let i = 0; i < shore.length; i++) if (shore[i]! < 0.5) area[i] = WATER;
  for (const r of roads) stamp(r.line, r.width / 2 + 0.8, ROAD);
  for (const b of bridges) stamp([b.a, b.b], b.width / 2, ROAD);
  const closes = (k: LineKind): boolean => GREEN.includes(k) || k === 'stoneWall' || k === 'fence';
  for (const p of pieces) if (p.kind === 'ditch' || p.kind === 'stream') stamp(p.points, Math.max(0.9, p.width / 2), DITCH);
  for (const p of pieces) if (closes(p.kind)) stamp(p.points, Math.max(1, p.width / 2), LINE);

  const fields: Field[] = [];
  const flood = (from: number, match: number, to: number): number[] => {
    const cells = [from];
    area[from] = to;
    for (let k = 0; k < cells.length; k++) {
      const i = cells[k]!;
      const x = i % W;
      for (let k2 = 0; k2 < 4; k2++) {
        const j = k2 === 0 ? (x > 0 ? i - 1 : -1) : k2 === 1 ? (x < W - 1 ? i + 1 : -1) : k2 === 2 ? i - W : i + W;
        if (j >= 0 && j < area.length && area[j] === match) {
          area[j] = to;
          cells.push(j);
        }
      }
    }
    return cells;
  };
  const measure = (cells: number[]): { centre: Vec2; axis: number; ratio: number } => {
    let [sx, sy] = [0, 0];
    for (const i of cells) {
      sx += i % W;
      sy += Math.floor(i / W);
    }
    const cx = sx / cells.length;
    const cy = sy / cells.length;
    let [xx, yy, xy] = [0, 0, 0];
    for (const i of cells) {
      const dx = (i % W) - cx;
      const dy = Math.floor(i / W) - cy;
      xx += dx * dx;
      yy += dy * dy;
      xy += dx * dy;
    }
    const axis = 0.5 * Math.atan2(2 * xy, xx - yy);
    const mid = (xx + yy) / 2;
    const span = Math.sqrt(((xx - yy) / 2) ** 2 + xy * xy);
    return { centre: { x: cx + 0.5, y: cy + 0.5 }, axis, ratio: Math.sqrt((mid + span) / Math.max(1, mid - span)) };
  };
  const seen = new Int32Array(area.length);
  let turn = 0;
  /** Does a hedge from a to b really make two fields out of these cells? */
  const splits = (cells: number[], id: number, a: Vec2, b: Vec2): boolean => {
    turn++;
    const long = dist(a, b);
    const on = (i: number): boolean => {
      const [x, y] = [(i % W) + 0.5 - a.x, Math.floor(i / W) + 0.5 - a.y];
      return Math.abs(x * (b.y - a.y) - y * (b.x - a.x)) / long < 1.1 && x * (b.x - a.x) + y * (b.y - a.y) > -1.5 * long && x * (b.x - a.x) + y * (b.y - a.y) < (long + 1.5) * long;
    };
    const first = cells.find((i) => !on(i));
    if (first === undefined) return false;
    const queue = [first];
    seen[first] = turn;
    let reached = 0;
    while (queue.length) {
      const i = queue.pop()!;
      reached++;
      const x = i % W;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
        if (j < 0 || j >= area.length || seen[j] === turn || area[j] !== id || on(j)) continue;
        seen[j] = turn;
        queue.push(j);
      }
    }
    const free = cells.reduce((n, i) => n + (on(i) ? 0 : 1), 0);
    return reached > free * 0.1 && reached < free * 0.9;
  };
  const described = plan.fields.map((f) => ({ ...f, i: cell(vec(f.at)) }));

  const openGround = (plan.open ?? []).map(vecs);
  let nextId = FIRST_FIELD;
  const settle = (from: number): void => {
    const id = nextId++;
    const cells = flood(from, area[from]!, id);
    const m = measure(cells);
    const divideRng = root.fork(`divide ${Math.round(m.centre.x / 12)} ${Math.round(m.centre.y / 12)}`);
    const wishes = described.filter((f) => area[f.i] === id);
    const whole = (wishes.length === 1 && wishes[0]!.whole) || openGround.some((o) => inside(o, m.centre));
    const limit = plan.divide.largest * divideRng.range(0.8, 1.15);
    const tooBig = plan.divide.largest > 0 && !whole && (cells.length > limit || (m.ratio > 2.9 && cells.length > plan.divide.smallest * 2));
    if (tooBig && cells.length > plan.divide.smallest * 1.9) {
      const cast = (p: Vec2, angle: number): Vec2 | null => {
        if (!within(p) || area[cell(p)] !== id) return null;
        for (let s = 0; ; s += 0.5) {
          const q = { x: p.x + Math.cos(angle) * s, y: p.y + Math.sin(angle) * s };
          if (!within(q) || area[cell(q)] !== id) return { x: clamp(q.x, 0, W), y: clamp(q.y, 0, H) };
        }
      };
      // Try many cuts and keep the one a farmer would make: short, meeting the old hedges squarely, in two fair halves.
      const long = Math.sqrt(cells.length * m.ratio);
      type Cut = { a: Vec2; b: Vec2; cost: number };
      /** The best few, the cheapest first. */
      const cuts: Cut[] = [];
      const enough = (): number => (cuts.length < 6 ? Infinity : cuts[cuts.length - 1]!.cost);
      for (let attempt = 0; attempt < 70; attempt++) {
        const shift = divideRng.range(-0.2, 0.2) * long;
        const angle = m.axis + Math.PI / 2 + divideRng.range(-0.7, 0.7);
        const wild = divideRng.range(0, 0.22);
        const p = { x: m.centre.x + Math.cos(m.axis) * shift, y: m.centre.y + Math.sin(m.axis) * shift };
        const a = cast(p, angle + Math.PI);
        const b2 = cast(p, angle);
        if (!a || !b2) continue;
        const len = dist(a, b2);
        if (len < 14) continue;
        const aside = { x: Math.cos(angle + Math.PI / 2) * 5, y: Math.sin(angle + Math.PI / 2) * 5 };
        const lean = (end: Vec2, way: number): number => {
          const l = cast({ x: p.x + aside.x, y: p.y + aside.y }, way);
          const r = cast({ x: p.x - aside.x, y: p.y - aside.y }, way);
          if (!l || !r) return 1;
          return Math.min(1.5, Math.abs(dist(l, { x: p.x + aside.x, y: p.y + aside.y }) - dist(r, { x: p.x - aside.x, y: p.y - aside.y })) / 10) + Math.min(1, Math.abs(dist(l, end) - 5) / 20);
        };
        // The cheap part of the cost first: most cuts are out already and their halves need not be counted.
        const shape = len / Math.sqrt(cells.length) + 0.9 * (lean(a, angle + Math.PI) + lean(b2, angle));
        if (shape + wild >= enough()) continue;
        let left = 0;
        const nx = -(b2.y - a.y);
        const ny = b2.x - a.x;
        for (let k = 0; k < cells.length; k += 7) if (((cells[k]! % W) - a.x) * nx + (Math.floor(cells[k]! / W) - a.y) * ny > 0) left += 7;
        const small = Math.min(left, cells.length - left);
        if (small < plan.divide.smallest) continue;
        // A cut that ends at a lone house, or in the same corner as another hedge, leaves a wedge nobody could plough.
        const wedge = (end: Vec2): number => {
          let bad = within(end) && area[cell(end)] === YARD ? 1.1 : 0;
          for (const q of pieces) {
            if (!closes(q.kind) || q.points.length < 2) continue;
            for (const [tip, next] of [[q.points[0]!, q.points[1]!], [q.points[q.points.length - 1]!, q.points[q.points.length - 2]!]] as const) {
              const d = dist(tip, end);
              if (d > 16) continue;
              const other = end === a ? b2 : a;
              const u = { x: (next.x - tip.x) / (dist(next, tip) || 1), y: (next.y - tip.y) / (dist(next, tip) || 1) };
              const v = { x: (other.x - end.x) / len, y: (other.y - end.y) / len };
              // The same way out from nearly the same spot.
              if (u.x * v.x + u.y * v.y > 0.72) bad = Math.max(bad, 1.2 - d / 22);
            }
          }
          return bad;
        };
        const plain = shape + 0.8 * (0.5 - small / cells.length) + wild;
        if (plain >= enough()) continue;
        const cost = plain + wedge(a) + wedge(b2);
        if (cost < enough()) {
          cuts.push({ a, b: b2, cost });
          cuts.sort((c, d) => c.cost - d.cost);
          cuts.length = Math.min(6, cuts.length);
        }
      }
      // Where one can walk around the end of the new hedge, past a wall that stands alone, it divides nothing. Without this test the same field was cut again and again in the same place.
      const best = cuts.find((c) => splits(cells, id, c.a, c.b));
      if (best) {
        const kind = plan.divide.kind ?? 'bocage';
        // Room for wheels where it meets a road or a yard.
        const total = dist(best.a, best.b);
        const back = (p: Vec2): number => ([ROAD, YARD].includes(area[cell(p)]!) ? 2 : 0);
        const ends = slice([best.a, best.b], back(best.a), total - back(best.b));
        const id2 = `field-${Math.round((best.a.x + best.b.x) / 2)}-${Math.round((best.a.y + best.b.y) / 2)}`;
        const piece: Piece = { id: id2, kind, points: natural(bent(ends, id2, (p) => within(p) && area[cell(p)] === id), 1.3, Math.round(best.a.x + best.a.y * 3)), ...shaped(id2, kind, plan.divide.hedge ?? {}), gaps: [] };
        pieces.push(piece);
        stamp(piece.points, Math.max(1, piece.width / 2), LINE);
        // The two metres for the wheels belong to neither field, or they would still be one.
        stamp([best.a, piece.points[0]!], 1, LINE);
        stamp([piece.points[piece.points.length - 1]!, best.b], 1, LINE);
        const parts = cells.filter((i) => area[i] === id);
        for (const i of parts) if (area[i] === id) settle(i);
        return;
      }
    }
    if (cells.length < 120) return;
    const want: FieldPlan | undefined = described.find((f) => area[f.i] === id);
    // A strip a few steps wide between a fence and a ditch: no plough and no scythe goes in there.
    const strip = m.ratio > 6 && Math.sqrt(cells.length / m.ratio) < 6;
    fields.push({ id, cells, use: want?.use ?? (strip ? 'waste' : 'leave'), centre: m.centre, axis: want?.rows !== undefined ? ((90 - want.rows) * Math.PI) / 180 : m.axis });
  };
  for (let i = 0; i < area.length; i++) if (area[i] === FREE) settle(i);

  // Fields nobody described get a use from the mix, never the same as a neighbour if it can be helped.
  const mix = Object.entries(plan.mix) as [FieldUse, number][];
  const neighbours = new Map<number, Set<number>>();
  const sidesOf = (p: Piece, visit: (along: number, left: number, right: number) => void): void => {
    const total = length(p.points);
    for (let s = 1; s < total; s += 1.5) {
      const { at, dir } = pointAt(p.points, s);
      const look = (sign: number): number => {
        for (const extra of [1.2, 2.2, 3.2]) {
          const q = { x: at.x - dir.y * sign * (p.width / 2 + extra), y: at.y + dir.x * sign * (p.width / 2 + extra) };
          if (!within(q)) return -1;
          const v = area[cell(q)]!;
          if (v !== LINE && v !== DITCH) return v;
        }
        return LINE;
      };
      visit(s, look(1), look(-1));
    }
  };
  for (const p of pieces) {
    if (!closes(p.kind)) continue;
    sidesOf(p, (_s, l, r) => {
      if (l < FIRST_FIELD || r < FIRST_FIELD || l === r) return;
      (neighbours.get(l) ?? neighbours.set(l, new Set()).get(l)!).add(r);
      (neighbours.get(r) ?? neighbours.set(r, new Set()).get(r)!).add(l);
    });
  }
  const byId = new Map(fields.map((f) => [f.id, f]));
  for (const f of fields) {
    if (f.use !== 'leave') continue;
    if (f.cells.length < plan.divide.smallest * 0.35) {
      f.use = 'waste';
      continue;
    }
    const mixRng = root.fork(`mix ${Math.round(f.centre.x / 15)} ${Math.round(f.centre.y / 15)}`);
    const around = [...(neighbours.get(f.id) ?? [])].map((n) => byId.get(n)?.use);
    let best: FieldUse = 'pasture';
    let score = -1;
    for (const [use, weight] of mix) {
      const s = mixRng.next() * weight * (around.includes(use) ? 0.35 : 1);
      if (s > score) [best, score] = [use, s];
    }
    f.use = best;
  }
  // Nobody grows corn between his house and his barn. What lies inside the walls of a farm is grass with a few fruit trees.
  for (const f of fields) {
    if (!['wheat', 'crops', 'ploughed', 'cutHay'].includes(f.use) || f.cells.length > 2800) continue;
    const yard = f.cells.reduce((n, i) => n + ([1, -1, W, -W].some((d) => area[i + d] === YARD) ? 1 : 0), 0);
    if (yard > 24) f.use = f.cells.length > 900 ? 'orchard' : 'pasture';
  }

  // ------------------------------------------------------------ gates
  const open = (p: Piece, along: number, w: number, kind: 'gate' | 'hole' | 'ford'): boolean => {
    const total = length(p.points);
    if (total < w + 1) return false;
    const mid = clamp(along, w / 2 + 0.3, total - w / 2 - 0.3);
    if (p.gaps.some((g) => mid + w / 2 > g.from - 1 && mid - w / 2 < g.to + 1)) return true;
    p.gaps.push({ from: +(mid - w / 2).toFixed(1), to: +(mid + w / 2).toFixed(1), kind });
    p.gaps.sort((a, b) => a.from - b.from);
    return true;
  };
  const wantedGaps: { at: Vec2; piece: Piece }[] = [];
  for (const g of plan.gaps ?? []) {
    const at = vec(g.at);
    let best: { p: Piece; n: { d: number; along: number; at: Vec2 } } | null = null;
    for (const p of pieces) {
      if (!closes(p.kind) && p.kind !== 'wire' && p.kind !== 'stream') continue;
      const n = nearest(p.points, at);
      if (!best || n.d < best.n.d) best = { p, n };
    }
    if (best && best.n.d < 9) {
      open(best.p, best.n.along, g.width ?? (g.kind === 'hole' ? 2.6 : 3.8), g.kind ?? 'gate');
      wantedGaps.push({ at: best.n.at, piece: best.p });
    }
  }
  // Where people have trodden a path there is a way through: a stile, two steps, a hole that everybody uses.
  for (const path of (plan.paths ?? []).map(vecs)) {
    for (const p of pieces) {
      if (!closes(p.kind)) continue;
      let best = { d: 0.7, along: -1 };
      for (let s = 0, total = length(path); s <= total; s += 0.5) {
        const n = nearest(p.points, pointAt(path, s).at);
        if (n.d < best.d) best = { d: n.d, along: n.along };
      }
      if (best.along > 1 && best.along < length(p.points) - 1 && !p.gaps.some((g) => best.along > g.from - 2 && best.along < g.to + 2)) open(p, best.along, 1.6, 'hole');
    }
  }
  /** Stretches of a line with the same area on each side. */
  interface Border { p: Piece; from: number; to: number; l: number; r: number }
  const borders: Border[] = [];
  for (const p of pieces) {
    if (!closes(p.kind)) continue;
    let run: Border | null = null;
    sidesOf(p, (s, l, r) => {
      if (run && run.l === l && run.r === r) run.to = s;
      else {
        if (run && run.to - run.from > 6) borders.push(run);
        run = { p, from: s, to: s, l, r };
      }
    });
    if (run && (run as Border).to - (run as Border).from > 6) borders.push(run);
  }
  const group = new Map<number, number>();
  const find = (a: number): number => {
    let k = a;
    while ((group.get(k) ?? k) !== k) k = group.get(k)!;
    return k;
  };
  const link = (a: number, b: number): void => { if (a > 0 && b > 0) group.set(find(a), find(b)); };
  for (const b of borders) for (const g of b.p.gaps) if (g.from >= b.from - 2 && g.to <= b.to + 2) link(b.l, b.r);
  for (const p of pieces) if (p.kind === 'ditch' || p.kind === 'stream') sidesOf(p, (_s, l, r) => link(l, r));
  const outdoors = (v: number): boolean => v >= FIRST_FIELD || v === ROAD || v === YARD || v === WOOD;
  const rngOf = (b: Border): Rng => root.fork(`gate ${b.p.id} ${Math.round(b.from / 8)}`);
  const gateIn = (b: Border): void => {
    const gateRng = rngOf(b).fork('in');
    const span = b.to - b.from;
    // Farmers put gates near corners.
    const near = Math.min(span / 2, gateRng.range(5, 11));
    const at = gateRng.chance(0.75) ? (gateRng.chance(0.5) ? b.from + near : b.to - near) : b.from + span * gateRng.range(0.35, 0.65);
    if (open(b.p, at, +gateRng.range(3.4, 4.2).toFixed(1), 'gate')) link(b.l, b.r);
  };
  const candidates = borders.filter((b) => outdoors(b.l) && outdoors(b.r) && b.l !== b.r && b.to - b.from > 9);
  // Gates to a road first, then between fields, until everything hangs together.
  const order = candidates.map((b) => ({ b, key: rngOf(b).next() + (b.l === ROAD || b.r === ROAD ? 0 : b.l === WOOD || b.r === WOOD ? 2 : 1) }))
    .sort((a, b) => a.key - b.key).map((x) => x.b);
  for (const b of order) {
    const f = b.l >= FIRST_FIELD ? b.l : b.r;
    if (find(b.l) !== find(b.r) && f >= FIRST_FIELD) gateIn(b);
  }
  // Proof on the ground: walk from the roads through every opening. Whatever stays closed gets a gate in its longest side.
  const walked = (): Uint8Array => {
    const seen = new Uint8Array(area.length);
    const openAt = new Uint8Array(area.length);
    for (const p of pieces) {
      if (!closes(p.kind)) continue;
      for (const g of p.gaps) {
        for (let s = g.from + 1; s <= g.to - 1; s += 0.4) {
          const { at, dir } = pointAt(p.points, s);
          for (let k = -p.width / 2 - 1; k <= p.width / 2 + 1; k += 0.5) {
            const q = { x: at.x - dir.y * k, y: at.y + dir.x * k };
            if (within(q)) openAt[cell(q)] = 1;
          }
        }
      }
    }
    const queue: number[] = [];
    for (let i = 0; i < area.length; i++) if (area[i] === ROAD) { seen[i] = 1; queue.push(i); }
    for (let k = 0; k < queue.length; k++) {
      const i = queue[k]!;
      const x = i % W;
      for (let k2 = 0; k2 < 4; k2++) {
        const j = k2 === 0 ? (x > 0 ? i - 1 : -1) : k2 === 1 ? (x < W - 1 ? i + 1 : -1) : k2 === 2 ? i - W : i + W;
        if (j >= 0 && j < area.length && !seen[j] && (area[j] !== LINE || openAt[j])) { seen[j] = 1; queue.push(j); }
      }
    }
    return seen;
  };
  for (let round = 0; round < 6; round++) {
    const seen = walked();
    const shut = fields.filter((f) => f.cells.filter((i) => seen[i]).length < f.cells.length / 2);
    if (!shut.length) break;
    for (const f of shut) {
      const sides = candidates.filter((b) => b.l === f.id || b.r === f.id).sort((a, b) => b.to - b.from - (a.to - a.from));
      const b = sides[round % Math.max(1, sides.length)];
      if (b) open(b.p, (b.from + b.to) / 2, 3.8, 'gate');
    }
  }
  // Now and then a second way: a gap where cows broke through, wide enough for one man.
  for (const b of candidates) {
    const gateRng = rngOf(b).fork('second');
    if (plan.openings !== 'few' && b.to - b.from > 22 && gateRng.chance(0.22)) open(b.p, b.from + (b.to - b.from) * gateRng.range(0.2, 0.8), +gateRng.range(2.4, 2.9).toFixed(1), 'hole');
  }

  // Weeks of shelling: hedges are cut down to the bank in places, and torn open.
  for (const p of pieces) {
    if (!GREEN.includes(p.kind)) continue;
    const gateRng = root.fork(`torn ${p.id}`);
    const total = length(p.points);
    let sum = 0;
    let n = 0;
    for (let s = 2; s < total; s += 4) {
      const b = battered(pointAt(p.points, s).at);
      sum += b;
      n++;
      if (gateRng.chance(b * 0.05)) open(p, s, +gateRng.range(2.4, 3.6).toFixed(1), 'hole');
    }
    if (n) p.height = +Math.max(1.5, p.height * (1 - 0.4 * (sum / n))).toFixed(2);
  }
  // The described ways are true: where one meets a closed hedge, there is an opening.
  for (const a of plan.approaches) {
    if (a.closed) continue;
    for (let round = 0; round < 3; round++) {
      const closedAt = crossings(pieces, vecs(a.path));
      if (!closedAt.length) break;
      for (const c of closedAt) open(c.line, c.along, a.vehicles ? 4 : 2.7, a.vehicles ? 'gate' : 'hole');
    }
  }
  for (const [k, d] of (plan.dugIn ?? []).entries()) {
    const at = vec(d.at);
    let best: { p: Piece; d: number; along: number; at: Vec2 } | null = null;
    for (const p of pieces) {
      if (!closes(p.kind)) continue;
      const near = nearest(p.points, at);
      if (!best || near.d < best.d) best = { p, d: near.d, along: near.along, at: near.at };
    }
    if (!best || best.d > 15) throw new Error(`${plan.id}: no hedge near the position at ${d.at.join(', ')}`);
    const total = length(best.p.points);
    const line = slice(best.p.points, clamp(best.along - d.long / 2, 0, total), clamp(best.along + d.long / 2, 0, total));
    const { dir } = pointAt(best.p.points, best.along);
    const side = Math.sign(dir.x * (at.y - best.at.y) - dir.y * (at.x - best.at.x)) || 1;
    pieces.push({ id: `position${k + 1}`, kind: 'trench', points: offset(line, side * (best.p.width / 2 + 0.75)), width: 0.9, height: 1.1, trees: 0, gaps: [] });
  }

  // ------------------------------------------------------------ the ground as seen from above
  const surface = new Uint8Array(W * H).fill(code.tallGrass);
  const FIELD_SURFACE: Record<FieldUse, Surface> = {
    pasture: 'grass', meadow: 'tallGrass', cutHay: 'stubble', orchard: 'orchardFloor', oldOrchard: 'orchardFloor', lowOrchard: 'orchardFloor', wheat: 'wheat',
    crops: 'crops', ploughed: 'ploughed', garden: 'garden', wood: 'forestFloor', waste: 'tallGrass', yard: 'courtyard', leave: 'grass',
  };
  for (const f of fields) {
    const base = code[FIELD_SURFACE[f.use]];
    for (const i of f.cells) {
      surface[i] = base;
      if (f.use === 'pasture' || f.use === 'cutHay') {
        // Grass the cows left standing.
        const x = i % W;
        const y = Math.floor(i / W);
        if (layers(x / 4.5, y / 4.5, seed + f.id, 3) > (f.use === 'pasture' ? 0.5 : 0.72)) surface[i] = code.tallGrass;
      }
    }
  }
  // No team of horses turns where it is narrower than six metres: strips between a fence and a ditch, and sharp corners, stay rough.
  const sweep = (d: Float32Array): void => {
    const step = (i: number, j: number, far: number): void => { if (area[i] === area[j] && d[j]! + far < d[i]!) d[i] = d[j]! + far; };
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; step(i, i - 1, 1); step(i, i - W, 1); step(i, i - W - 1, 1.4); step(i, i - W + 1, 1.4); }
    for (let y = H - 2; y > 0; y--) for (let x = W - 2; x > 0; x--) { const i = y * W + x; step(i, i + 1, 1); step(i, i + W, 1); step(i, i + W + 1, 1.4); step(i, i + W - 1, 1.4); }
  };
  const worked = new Set<number>(fields.filter((f) => ['cutHay', 'wheat', 'crops', 'ploughed'].includes(f.use)).map((f) => f.id));
  const edge = new Float32Array(W * H).fill(1e3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if ((x > 0 && area[i - 1] !== area[i]) || (x < W - 1 && area[i + 1] !== area[i]) || (y > 0 && area[i - W] !== area[i]) || (y < H - 1 && area[i + W] !== area[i])) edge[i] = 0.5;
  }
  sweep(edge);
  const wide = edge.map((d) => (d > 3 ? 0 : 1e3));
  sweep(wide);
  for (let i = 0; i < area.length; i++) if (worked.has(area[i]!) && wide[i]! > 3.6) surface[i] = code.tallGrass;
  // Woods end raggedly: bays and tongues of undergrowth, then rough grass.
  for (const w of woods) {
    fillShape(w.shape, (i, x, y) => {
      const e = toEdge(w.shape, { x: x + 0.5, y: y + 0.5 }) + 3.2 * layers(x / 7, y / 7, seed + 71, 3);
      if (area[i] === LINE || area[i] === ROAD) return;
      if (e < -0.6) surface[i] = code.forestFloor;
      else if (e < 2.4) surface[i] = code.tallGrass;
    }, 5);
  }
  /** Paints around a line with an uneven edge. */
  const brush = (line: readonly Vec2[], radius: number, s: Surface, uneven: number, only?: (at: number) => boolean): void => {
    const total = length(line);
    for (let a = 0; a <= total; a += 0.4) {
      const { at } = pointAt(line, a);
      const r = radius + uneven * noise2(a / 5, radius * 13.7 + line[0]!.x, seed + 21);
      for (let y = Math.max(0, Math.floor(at.y - r)); y <= Math.min(H - 1, at.y + r); y++) {
        for (let x = Math.max(0, Math.floor(at.x - r)); x <= Math.min(W - 1, at.x + r); x++) {
          const i = y * W + x;
          const [dx, dy] = [x + 0.5 - at.x, y + 0.5 - at.y];
          if (dx * dx + dy * dy <= r * r && (!only || only(surface[i]!))) surface[i] = code[s];
        }
      }
    }
  };
  // Uncut grass along every hedge, and under it.
  for (const p of pieces) if (GREEN.includes(p.kind)) brush(p.points, p.width / 2 + 1, 'tallGrass', 0.7);
  const corn = [code.wheat, code.crops, code.stubble, code.ploughed];
  for (const p of patches) {
    const soft = p.soft ?? 1;
    fillShape(p.shape, (i, x, y) => {
      const edge = toEdge(p.shape, { x: x + 0.5, y: y + 0.5 });
      if (p.surface === 'reeds') {
        // No bog is one piece: bays and tongues at the edge, pools inside, and thin places where the snow lies between the stalks.
        if (edge > noise2(x / 3.1, y / 3.1, seed + 31) * 2.4 + noise2(x / 19, y / 19, seed + 33) * soft * 1.7) return;
        const deep = layers(x / 27, y / 20, seed + 34, 2) + 0.16 * noise2(x / 3.4, y / 3.4, seed + 35);
        surface[i] = deep > 0.44 ? code.marsh : deep < -0.62 ? code.tallGrass : code.reeds;
      } else if (edge < noise2(x / 3.1, y / 3.1, seed + 31) * soft && (!p.overCrops || corn.includes(surface[i]!))) surface[i] = code[p.surface];
    }, p.surface === 'reeds' ? soft * 1.7 + 3 : soft);
  }
  const worn = (s: number): boolean => s !== code.pavedRoad && s !== code.courtyard;
  for (const path of plan.paths ?? []) brush(natural(curve(vecs(path), 4), 0.8, path[0]![0]), 0.55, 'track', 0.25, worn);
  // Cows and carts all pass the gates: bare ground that frays out, and thin paths from gate to gate.
  const gatesOf = new Map<number, Vec2[]>();
  for (const p of pieces) {
    for (const g of p.gaps) {
      const { at, dir } = pointAt(p.points, (g.from + g.to) / 2);
      const reach = g.kind === 'gate' ? 4.6 : 1.8;
      const wet = g.kind === 'gate' && noise2(at.x, at.y, seed) > 0.35;
      for (let y = Math.max(0, Math.floor(at.y - reach - 2)); y <= Math.min(H - 1, at.y + reach + 2); y++) {
        for (let x = Math.max(0, Math.floor(at.x - reach - 2)); x <= Math.min(W - 1, at.x + reach + 2); x++) {
          const dx = x + 0.5 - at.x;
          const dy = y + 0.5 - at.y;
          const across = Math.abs(dx * dir.x + dy * dir.y) / ((g.to - g.from) / 2 + 0.3);
          const through = Math.abs(dy * dir.x - dx * dir.y) / reach;
          const d = Math.hypot(across * (0.75 + through * 0.25), through) + 0.38 * layers(x / 2.6, y / 2.6, seed + 61, 2);
          const i = y * W + x;
          if (d < 0.95 && worn(surface[i]!)) surface[i] = d < 0.5 && wet ? code.mud : code.track;
        }
      }
      if (g.kind !== 'gate') continue;
      for (const sign of [1, -1]) {
        const q = { x: at.x - dir.y * sign * (p.width / 2 + 2.5), y: at.y + dir.x * sign * (p.width / 2 + 2.5) };
        const id = within(q) ? area[cell(q)]! : 0;
        if (id >= FIRST_FIELD) (gatesOf.get(id) ?? gatesOf.set(id, []).get(id)!).push(q);
      }
    }
  }
  const grazed = (s: number): boolean => s === code.grass || s === code.tallGrass || s === code.orchardFloor || s === code.stubble;
  for (const f of fields) {
    const gates = gatesOf.get(f.id) ?? [];
    const pathRng = root.fork(`path ${Math.round(f.centre.x / 6)} ${Math.round(f.centre.y / 6)}`);
    for (let k = 0; k + 1 < Math.min(3, gates.length); k++) {
      if (!pathRng.chance(0.75)) continue;
      const [a, b] = [gates[k]!, gates[k + 1]!];
      const pull = pathRng.range(0.1, 0.45);
      const mid = { x: (a.x + b.x) / 2 + (f.centre.x - (a.x + b.x) / 2) * pull, y: (a.y + b.y) / 2 + (f.centre.y - (a.y + b.y) / 2) * pull };
      // Worn through in some stretches, grown over in others.
      const way = natural(curve([a, mid, b], 4), 1.4, f.id);
      // Cows do not walk through walls. A field can lie around one.
      const long = length(way);
      if (way.some((p) => { const { along } = nearest(way, p); return along > 4 && along < long - 4 && area[cell(p)] === LINE; })) continue;
      for (let s = 0, total = length(way); s < total; s += 6) {
        if (noise2(s / 19, f.id * 1.7, seed + 81) > -0.25) brush(slice(way, s, Math.min(total, s + 6.5)), 0.62, 'track', 0.18, grazed);
      }
    }
  }
  for (const r of roads) {
    brush(r.line, r.width / 2 + 1, 'tallGrass', 0.3, (s) => s !== code.courtyard && s !== code.mud && s !== code.track);
    // In a village the ground beside the road is trodden hard up to the house fronts.
    if (villages.length && r.vehicles) {
      for (let s = 0, total = length(r.line); s < total; s += 4) {
        const { at } = pointAt(r.line, s);
        if (villages.some((v) => inside(v, at) && toEdge(v, at) < -6)) brush(slice(r.line, s, Math.min(total, s + 4.5)), r.width / 2 + 2.1, 'courtyard', 0.7, (q) => q === code.tallGrass || q === code.grass);
      }
    }
    brush(r.line, r.width / 2, r.surface, r.surface === 'pavedRoad' ? 0.12 : 0.3);
  }
  if (rivers.length) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const d = shore[i]!;
        if (d < 0) surface[i] = code.deepWater;
        else if (d < 9 && worn(surface[i]!) && surface[i] !== code.dirtRoad && surface[i] !== code.track) {
          if (d < 1) surface[i] = code.mud;
          else if (d < rivers[0]!.bank * 0.8 + 1.3 * noise2(x / 5, y / 5, seed + 93)) surface[i] = code.tallGrass;
        }
      }
    }
    for (const b of bridges) {
      const roadway = roads.find((r) => nearest(r.line, b.a).d < 6 && nearest(r.line, b.b).d < 6);
      brush([b.a, b.b], b.width / 2, b.kind === 'ruined' ? 'rubble' : b.kind === 'stone' ? (roadway?.surface ?? 'pavedRoad') : b.kind === 'wreck' ? 'shallowWater' : b.kind === 'floes' ? 'ice' : 'track', b.kind === 'floes' ? 2.6 : 0);
    }
  }
  for (const p of pieces) if (p.kind === 'stream') brush(p.points, p.width / 2, 'shallowWater', 0.4);

  // ------------------------------------------------------------ buildings
  const buildings = plan.buildings.map((b, i) => raiseBuilding(b, b.id ?? `b${i + 1}`, root.fork(`building${i}`)));
  const bare = { ...ground, h: ground.h.slice() };
  const slopes = roads.map((r) => ({ line: r.line, half: r.width / 2, box: bounds(r.line, r.width / 2 + 7) }));
  /** The street keeps its slope. */
  const besideRoads = (x: number, y: number): number => {
    let room = 1;
    for (const r of slopes) if (x > r.box.x0 && x < r.box.x1 && y > r.box.y0 && y < r.box.y1) room = Math.min(room, clamp((nearest(r.line, { x, y }).d - r.half - 0.5) / 5, 0, 1));
    return room;
  };
  // A farmer levels his yard. Nobody levels a whole quarter of a town.
  for (const p of patches) {
    const b = bounds(p.shape);
    if (p.surface === 'courtyard' && Math.max(b.x1 - b.x0, b.y1 - b.y0) < 60) level(ground, p.shape, 14, bare, besideRoads);
  }
  for (const b of buildings) {
    level(ground, b.outline, 13, bare, besideRoads);
    if (b.damage > 0.3) {
      const reach = b.damage * 4;
      fillShape(b.outline, (i, x, y) => {
        if (toEdge(b.outline, { x: x + 0.5, y: y + 0.5 }) < reach * (0.5 + 0.5 * noise2(x / 2.7, y / 2.7, seed + 41))) surface[i] = code.rubble;
      }, reach);
    }
  }

  // ------------------------------------------------------------ trees
  const trees: Tree[] = [];
  let treeRng = root.fork('trees');
  const clearOf = (p: Vec2, room: number): boolean =>
    within(p, 1) && !wet(p, 0.6) && bridges.every((b) => nearest([b.a, b.b], p).d > b.width / 2 + 1.5) && buildings.every((b) => toEdge(b.outline, p) > room + 0.6) && roads.every((r) => {
      const b = boxOf(r);
      return p.x < b.x0 - 6 || p.x > b.x1 + 6 || p.y < b.y0 - 6 || p.y > b.y1 + 6 || nearest(r.line, p).d > r.width / 2 + 0.9;
    });
  const plant = (at: Vec2, kind: Tree['kind'], crown: number, tall: number, room = 0.5, frail = 1): void => {
    if (!clearOf(at, room)) return;
    let k = kind;
    const luck = root.fork(`tree ${Math.round(at.x * 3)} ${Math.round(at.y * 3)}`);
    if (kind !== 'bush' && luck.chance(battered(at) * 0.45 * frail)) k = luck.chance(0.4) ? 'stump' : 'deadTree';
    trees.push({ at: { x: +at.x.toFixed(2), y: +at.y.toFixed(2) }, kind: k, crown: +(k === 'stump' ? 0.5 : crown).toFixed(2), height: +(k === 'stump' ? 1.4 : tall).toFixed(2) });
  };
  const HEDGE_TREES: [Tree['kind'], number, number, number, number][] = [
    ['oak', 3, 5.2, 8, 13], ['oak', 2.4, 4, 7, 10], ['elm', 2.6, 4.2, 11, 17], ['elm', 2, 3.2, 8, 13], ['willow', 2, 3, 5, 7],
  ];
  for (const p of pieces) {
    if (!GREEN.includes(p.kind) || p.trees <= 0) continue;
    treeRng = root.fork(`trees ${p.id}`);
    const total = length(p.points);
    for (let s = treeRng.range(0, 14); s < total; s += Math.max(2.5, -Math.log(1 - treeRng.next() * 0.97) * (100 / p.trees))) {
      if (p.gaps.some((g) => s > g.from - 1.5 && s < g.to + 1.5)) continue;
      const { at, dir } = pointAt(p.points, s);
      const side = treeRng.range(-0.25, 0.25) * p.width;
      const [kind, c0, c1, h0, h1] = treeRng.pick(HEDGE_TREES);
      const size = treeRng.next();
      plant({ x: at.x - dir.y * side, y: at.y + dir.x * side }, kind, c0 + (c1 - c0) * size, h0 + (h1 - h0) * size);
    }
  }
  const taken = (at: Vec2, room: number): boolean => trees.some((t) => Math.abs(t.at.x - at.x) < room && Math.abs(t.at.y - at.y) < room && dist(t.at, at) < room);
  for (const w of woods) {
    treeRng = root.fork(`wood ${w.shape[0]!.x} ${w.shape[0]!.y}`);
    const b = bounds(w.shape);
    const tries = Math.round(((b.x1 - b.x0) * (b.y1 - b.y0) * 3.5) / (w.spacing * w.spacing));
    for (let k = 0; k < tries; k++) {
      const at = { x: treeRng.range(b.x0, b.x1), y: treeRng.range(b.y0, b.y1) };
      const room = w.spacing * (0.75 + 0.5 * (noise2(at.x / 14, at.y / 14, seed + 51) + 1) * 0.5);
      if (!inside(w.shape, at) || taken(at, room)) continue;
      const size = treeRng.next();
      plant(at, treeRng.pick(w.kinds), w.spacing * (0.55 + 0.32 * size), 9 + 8 * size, 0.5, 0.35);
    }
    // Brambles and young growth along the edge.
    const rim = closed(w.shape);
    for (let s = 0, total = length(rim); s < total; s += treeRng.range(1.2, 3.4)) {
      const { at } = pointAt(rim, s);
      const p = { x: at.x + treeRng.range(-2.5, 2.5), y: at.y + treeRng.range(-2.5, 2.5) };
      if (area[cell(p)] !== LINE) plant(p, 'bush', treeRng.range(0.7, 1.7), treeRng.range(1, 2.6));
    }
    for (let k = 0; k < ((b.x1 - b.x0) * (b.y1 - b.y0) * (w.bushes ?? 1.5)) / 100; k++) {
      const at = { x: treeRng.range(b.x0, b.x1), y: treeRng.range(b.y0, b.y1) };
      if (inside(w.shape, at) && noise2(at.x / 9, at.y / 9, seed + 52) > -0.2) plant(at, 'bush', treeRng.range(0.6, 1.3), treeRng.range(0.8, 1.9));
    }
  }
  for (const r of rivers) {
    if (!r.trees) continue;
    treeRng = root.fork(`bank ${r.id}`);
    for (const side of [1, -1]) {
      for (let s = treeRng.range(0, 12), total = length(r.line); s < total; s += Math.max(2.5, -Math.log(1 - treeRng.next() * 0.97) * (100 / r.trees))) {
        const { at, dir } = pointAt(r.line, s);
        const d = side * (r.half(s) + treeRng.range(1.2, 4));
        const size = treeRng.next();
        const kind = treeRng.pick(r.kinds ?? (['willow', 'willow', 'poplar', 'bush'] as const));
        const [crown, tall] = kind === 'poplar' ? [1.5 + size * 0.7, 13 + size * 7] : kind === 'bush' ? [0.8 + size, 1 + size * 1.4] : [2 + size * 1.6, 5 + size * 4];
        plant({ x: at.x - dir.y * d, y: at.y + dir.x * d }, kind, crown, tall);
      }
    }
  }
  const paved = [code.pavedRoad, code.courtyard, code.rubble, code.garden];
  const owner = new Int32Array(W * H);
  for (const f of fields) for (const i of f.cells) owner[i] = f.id;
  for (const f of fields) {
    treeRng = root.fork(`planted ${Math.round(f.centre.x / 6)} ${Math.round(f.centre.y / 6)}`);
    const inField = (p: Vec2, room: number): boolean =>
      [[0, 0], [room, 0], [-room, 0], [0, room], [0, -room]].every(([dx, dy]) => within({ x: p.x + dx!, y: p.y + dy! }) && owner[cell({ x: p.x + dx!, y: p.y + dy! })] === f.id);
    if (f.use === 'orchard' || f.use === 'oldOrchard' || f.use === 'lowOrchard') {
      const old = f.use === 'oldOrchard';
      // Cider trees with branches down to a man's chest: standing one sees leaves, kneeling one sees trunks.
      const low = f.use === 'lowOrchard';
      const row = treeRng.range(7.5, 8.8) * (old ? 1.12 : low ? 0.8 : 1);
      const step = treeRng.range(6.5, 7.8) * (old ? 1.15 : low ? 0.82 : 1);
      const miss = old ? 0.3 : 0.08;
      // One farmer planted ten years ago, the next one forty. In old orchards whole corners have died out.
      const grown = treeRng.range(0.72, 1.22);
      const thin = treeRng.range(0.3, 0.75);
      const reach = Math.ceil(Math.sqrt(f.cells.length) * 1.6 / step);
      const [ux, uy] = [Math.cos(f.axis), Math.sin(f.axis)];
      for (let a = -reach; a <= reach; a++) {
        for (let b = -reach; b <= reach; b++) {
          const [du, dv] = [a * step + (b % 2 === 0 ? 0 : step / 2) * (old ? 1 : 0) + treeRng.range(-0.5, 0.5), b * row + treeRng.range(-0.4, 0.4)];
          const at = { x: f.centre.x + ux * du - uy * dv, y: f.centre.y + uy * du + ux * dv };
          if (!inField(at, 3) || treeRng.chance(miss) || paved.includes(surface[cell(at)]!)) continue;
          if (old && noise2(at.x / 19, at.y / 19, seed + 57) > thin) continue;
          const size = treeRng.range(old ? 0.3 : 0.1, old ? 1 : 0.8);
          if (low) plant(at, 'apple', 2.45 + 0.35 * size, 3 + 0.45 * size, 1.5);
          else plant(at, 'apple', (1.9 + 1.5 * size) * grown, (3.6 + 2.4 * size) * Math.min(1.1, grown), 1.5);
        }
      }
    } else if (f.use === 'waste') {
      // Forgotten corners: nettles, brambles, an old fruit tree.
      for (let k = 0; k < f.cells.length / 26; k++) {
        const at = pointOf(f.cells[treeRng.int(0, f.cells.length - 1)]!, W, treeRng.next(), treeRng.next());
        if (taken(at, 2.4)) continue;
        if (treeRng.chance(0.8)) plant(at, 'bush', treeRng.range(0.6, 1.4), treeRng.range(0.8, 2));
        else plant(at, treeRng.pick(['apple', 'apple', 'elm', 'willow'] as const), treeRng.range(1.5, 2.6), treeRng.range(3.5, 7));
      }
    } else if (f.use === 'wood') {
      for (let k = 0; k < f.cells.length / 9; k++) {
        const at = pointOf(f.cells[treeRng.int(0, f.cells.length - 1)]!, W, treeRng.next(), treeRng.next());
        if (taken(at, 2.6)) continue;
        if (treeRng.chance(0.55)) plant(at, 'bush', treeRng.range(0.7, 1.5), treeRng.range(1, 2.4));
        else plant(at, treeRng.pick(['oak', 'elm', 'willow', 'birch'] as const), treeRng.range(1.6, 3.2), treeRng.range(6, 12));
      }
    } else if (f.use === 'pasture' && f.cells.length > 2500 && treeRng.chance(0.3)) {
      const at = pointOf(f.cells[treeRng.int(0, f.cells.length - 1)]!, W, 0.5, 0.5);
      if (inField(at, 9)) plant(at, treeRng.pick(['oak', 'elm', 'apple'] as const), treeRng.range(3, 4.8), treeRng.range(7, 12));
    }
  }
  for (const r of plan.rows ?? []) {
    const line = vecs(r.line);
    for (let s = 0, total = length(line); s <= total; s += r.every * treeRng.range(0.9, 1.1)) {
      const size = treeRng.next();
      if (r.kind === 'bush') {
        // Scrub comes up where it likes: closer here, a gap there, seldom one alone.
        const own = root.fork(`scrub ${r.line[0]!.join(' ')} ${Math.round(s)}`);
        if (own.chance(0.12)) continue;
        const { at, dir } = pointAt(line, clamp(s + own.range(-0.45, 0.45) * r.every, 0, total));
        const side = own.range(-1.7, 1.7);
        const first = { x: at.x - dir.y * side, y: at.y + dir.x * side };
        plant(first, 'bush', 1.8 + size * 1.5, 2.6 + size * 2.6);
        for (let k = own.pick([0, 0, 1, 1, 2]); k > 0; k--) {
          const turn = own.range(0, Math.PI * 2);
          const off = own.range(1.3, 2.9);
          plant({ x: first.x + Math.cos(turn) * off, y: first.y + Math.sin(turn) * off }, 'bush', own.range(1, 2), own.range(1.4, 3));
        }
        continue;
      }
      const [crown, tall] = r.kind === 'poplar' ? [1.4 + size * 0.7, 13 + size * 7] : r.kind === 'apple' ? [2 + size, 4 + size * 2] : [2.4 + size * 1.8, 7 + size * 6];
      plant(pointAt(line, s).at, r.kind, crown, tall);
    }
  }
  for (const t of plan.trees ?? []) plant(vec(t.at), t.kind, t.crown ?? treeRng.range(2.2, 4), t.height ?? treeRng.range(7, 12));

  // ------------------------------------------------------------ small things, scars and the rest
  const props: Prop[] = (plan.props ?? []).map(([kind, x, y, heading]) => ({
    at: { x, y }, heading: ((heading ?? 0) * Math.PI) / 180, kind, ...(SOLID[kind] ? { solid: SOLID[kind] } : {}),
  }));
  props.push(...signsOfLife({
    width: W, height: H, fields, owner, buildings, lines: pieces, roads, ways: plan.approaches.map((a) => vecs(a.path)), trees, props, battered,
    open: (p) => within(p) && ![LINE, ROAD, WATER, DITCH].includes(area[cell(p)]!),
  }, root.fork('life')));
  const fallen: MapScars['craters'] = [...(plan.before?.craters ?? [])];
  const clear = (c: MapScars['craters'][number]): boolean => within(c.at, 3) && !wet(c.at, c.radius) && buildings.every((b) => toEdge(b.outline, c.at) > c.radius);
  for (const s of shells) {
    const shellRng = root.fork(`shells ${s.at.join(' ')}`);
    for (let k = 0; k < s.craters; k++) {
      const a = shellRng.range(0, Math.PI * 2);
      const r = s.radius * Math.sqrt(shellRng.next()) * shellRng.range(0.55, 1);
      const at = { x: +(s.c.x + Math.cos(a) * r).toFixed(1), y: +(s.c.y + Math.sin(a) * r).toFixed(1) };
      // Mostly mortar and light shells, now and then a heavy one.
      const radius = +(shellRng.chance(0.12) ? shellRng.range(2.2, 3.6) : shellRng.range(0.7, 1.7)).toFixed(2);
      if (clear({ at, radius })) fallen.push({ at, radius });
    }
  }
  const settled = besideHedges(fallen, pieces, battered, clear);
  const { craters } = settled;
  if (plan.snow) {
    const running = new Set<number>();
    // Moving water does not freeze in this weather, and nobody lets the snow lie on a road.
    for (const p of pieces) if (p.kind === 'stream') for (let s = 0, total = length(p.points); s <= total; s += 0.5) {
      const { at } = pointAt(p.points, s);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.hypot(dx, dy) <= p.width / 2 + 0.3) running.add(cell({ x: at.x + dx, y: at.y + dy }));
    }
    snowfall({
      width: W, height: H, surface, seed, code, lines: pieces, buildings, ground: (x, y) => heightAt(ground, x, y),
      keep: (i) => area[i] === ROAD || running.has(i) || (shore.length > 0 && shore[i]! < 0),
    }, plan.snow);
  }
  const round = (p: Vec2): Vec2 => ({ x: +p.x.toFixed(2), y: +p.y.toFixed(2) });
  const lines: LineFeature[] = sunkenLines(roads, within).map((l) => ({ ...l, points: l.points.map(round) }));
  for (const p of pieces) lines.push({ id: p.id, kind: p.kind, points: p.points.map(round), width: p.width, height: p.height, gaps: p.gaps });

  const roadLines: RoadLine[] = roads.map((r) => ({ points: r.line.map(round), width: r.width, surface: r.surface, traffic: r.traffic }));
  const map: BattleMap = {
    id: plan.id, name: plan.name, width: W, height: H, seed, season: plan.season, ground, surface, roads: roadLines, lines, buildings, trees, props,
    places: plan.places.map((p) => ({ ...p, at: vec(p.at) })),
    zones: plan.zones.map(({ home, ...z }) => ({ ...z, outline: vecs(z.outline), ...(home ? { home: vec(home) } : {}) })),
    views: plan.views.map((v) => ({ ...v, at: vec(v.at) })),
  };
  if (craters.length || plan.before) {
    map.before = {
      craters, buildings: [], gaps: [...(plan.before?.gaps ?? []), ...settled.gaps], wrecks: plan.before?.wrecks ?? [], trenches: plan.before?.trenches ?? [], tracks: plan.before?.tracks ?? [],
    };
  }
  return { map, fields, roads, fieldAt: area };
}

function pointOf(i: number, W: number, dx: number, dy: number): Vec2 {
  return { x: (i % W) + dx, y: Math.floor(i / W) + dy };
}

