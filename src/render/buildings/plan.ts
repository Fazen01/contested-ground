import type { BattleMap, Building, Rng, Vec2 } from '../../shared/index.ts';
import { floorHeight, groundHeight } from '../core/height.ts';
import { hash01, noise01 } from '../core/noise.ts';
import type { P, Shape } from './shape.ts';
import { STUFF } from './shape.ts';

export interface Rect { x0: number; y0: number; x1: number; y1: number }
const WALL = { stone: STUFF.stone, brick: STUFF.brick, timber: STUFF.timber, concrete: STUFF.concrete, clay: STUFF.clay } as const;
const ROOF = { slate: STUFF.slate, tile: STUFF.tile, thatch: STUFF.thatch, tin: STUFF.tin, none: STUFF.slate } as const;
const PITCH = { slate: 1.0, tile: 0.88, thatch: 1.05, tin: 0.35, none: 0.95 } as const;

/** Turns a house plan with right angles into overlapping rectangles, each with its own gable roof. */
export function wings(outline: Vec2[]): { rects: Rect[]; angle: number } {
  let best = 0;
  let angle = 0;
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length]!;
    const l = Math.hypot(q.x - p.x, q.y - p.y);
    if (l > best) [best, angle] = [l, Math.atan2(q.y - p.y, q.x - p.x)];
  });
  const c = Math.cos(-angle);
  const s = Math.sin(-angle);
  const local = outline.map((p) => ({ x: p.x * c - p.y * s, y: p.x * s + p.y * c }));
  const lines = (v: number[]) => [...v].sort((a, b) => a - b).filter((x, i, a) => i === 0 || x - a[i - 1]! > 0.7);
  const xs = lines(local.map((p) => p.x));
  const ys = lines(local.map((p) => p.y));
  const inside = (x: number, y: number) => {
    let odd = false;
    for (let i = 0, j = local.length - 1; i < local.length; j = i++) {
      const a = local[i]!;
      const b = local[j]!;
      if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) odd = !odd;
    }
    return odd;
  };
  const nx = xs.length - 1;
  const ny = ys.length - 1;
  const full = (i: number, j: number) => inside((xs[i]! + xs[i + 1]!) / 2, (ys[j]! + ys[j + 1]!) / 2);
  const covered = new Set<number>();
  const rects: Rect[] = [];
  const all: { r: Rect; cells: number[]; area: number }[] = [];
  for (let i0 = 0; i0 < nx; i0++) for (let i1 = i0; i1 < nx; i1++) for (let j0 = 0; j0 < ny; j0++) for (let j1 = j0; j1 < ny; j1++) {
    const cells: number[] = [];
    let ok = true;
    for (let i = i0; i <= i1 && ok; i++) for (let j = j0; j <= j1 && ok; j++) if (full(i, j)) cells.push(j * nx + i); else ok = false;
    if (ok) all.push({ r: { x0: xs[i0]!, x1: xs[i1 + 1]!, y0: ys[j0]!, y1: ys[j1 + 1]! }, cells, area: (xs[i1 + 1]! - xs[i0]!) * (ys[j1 + 1]! - ys[j0]!) });
  }
  all.sort((a, b) => b.area - a.area);
  for (const a of all) {
    if (a.cells.every((k) => covered.has(k))) continue;
    a.cells.forEach((k) => covered.add(k));
    rects.push(a.r);
    if (rects.length >= 5) break;
  }
  if (!rects.length) rects.push({ x0: xs[0]!, x1: xs[nx]!, y0: ys[0]!, y1: ys[ny]! });
  return { rects, angle };
}

/** One roof: a ridge from l0 to l1 over a rectangle from w0 to w1. */
export interface RoofPlan {
  alongX: boolean;
  l0: number; l1: number; w0: number; w1: number;
  mid: number; half: number; rise: number; pitch: number;
  /** The end runs into another roof, and how far the end leans back (0 = upright gable). */
  joined: [boolean, boolean]; hips: [number, number];
  e0: number; e1: number; over: number; skin: number; drop: number; slope: number;
  /** Height of the ridge above the floor, and how far old rafters hang through between ridge and eaves. */
  ridge: (l: number) => number; dip: number;
  /** Place at l along the ridge, w across, h above the floor. */
  pt: (l: number, w: number, h: number) => P;
  chimneys: { l: number; wide: number; deep: number; high: number; pots: number; end: number }[];
}

/** Everything the parts of a house need to know about it. */
export interface Site {
  shape: Shape; bits: Shape; map: BattleMap; b: Building; rng: Rng;
  /** Damage it is built with: 0 = whole, 1 = heap. For a house that has burnt out: that of its walls, which mostly stand. */
  d: number;
  burnt: boolean;
  /** Its own number, the same every time it is built, so that the parts that still stand do not change when more falls. */
  luck: number;
  floor: number; foot: number; H: number; eaves: number; thick: number; wall: number; stuff: number;
  rects: Rect[]; angle: number; roofs: RoofPlan[];
  /** Mouths of the chimneys that still stand. */
  flues: P[];
  at: (x: number, h: number, y: number) => P;
  /** From the frame of the house, in which its walls run along x and y. */
  world: (x: number, h: number, y: number) => P;
  local: (x: number, y: number) => Vec2;
}

export function survey(shape: Shape, bits: Shape, map: BattleMap, b: Building, rng: Rng): Site {
  const ground = Math.min(...b.outline.map((p) => groundHeight(map, p.x, p.y)));
  const floor = floorHeight(map, b.outline);
  const { rects, angle } = wings(b.outline);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const at = (x: number, h: number, y: number): P => [x, floor + h, -y];
  const world = (x: number, h: number, y: number): P => at(x * c - y * s, h, x * s + y * c);
  const eaves = b.storeys * b.storeyHeight + 0.15;
  const first = b.outline[0]!;
  const luck = hash01(Math.round(first.x * 10), Math.round(first.y * 10), 5);
  const own = rng.fork('roof');
  const old = own.next();
  const kind = b.roof;
  const pitch = PITCH[kind] * (kind === 'tin' ? 1 : own.range(0.92, 1.12));
  const roofs = rects.map((r, i): RoofPlan => {
    const alongX = r.x1 - r.x0 >= r.y1 - r.y0;
    let [l0, l1] = alongX ? [r.x0, r.x1] : [r.y0, r.y1];
    const [w0, w1] = alongX ? [r.y0, r.y1] : [r.x0, r.x1];
    // A wing ends below the ridge of the main house, not at its far wall.
    const joined: [boolean, boolean] = [false, false];
    for (const m of rects.slice(0, i)) {
      const mainX = m.x1 - m.x0 >= m.y1 - m.y0;
      if (mainX === alongX) continue;
      const [m0, m1] = mainX ? [m.y0, m.y1] : [m.x0, m.x1];
      const [n0, n1] = mainX ? [m.x0, m.x1] : [m.y0, m.y1];
      if (w0 < n0 - 0.5 || w1 > n1 + 0.5) continue;
      if (Math.abs(l0 - m0) < 0.8) { l0 = (m0 + m1) / 2; joined[0] = true; }
      else if (Math.abs(l1 - m1) < 0.8) { l1 = (m0 + m1) / 2; joined[1] = true; }
    }
    const half = (w1 - w0) / 2;
    // A church with several storeys is its own tower, and has the steep saddle roof of the Manche.
    const steep = b.kind === 'church' && b.storeys > 1 ? 2 : pitch;
    const rise = half * steep;
    const mid = (w0 + w1) / 2;
    const lean = kind === 'thatch' ? Math.min(half * 0.55, (l1 - l0) * 0.25) : b.kind === 'manor' ? half * 0.8 : 0;
    const hips: [number, number] = [joined[0] ? 0 : lean, joined[1] ? 0 : lean];
    const over = kind === 'thatch' ? 0.5 : own.range(0.22, 0.38);
    const skin = kind === 'thatch' ? 0.34 : 0.1;
    const tight = b.walls === 'stone' && kind !== 'thatch' ? 0.06 : over * 0.7;
    const long = l1 - l0;
    const sag = Math.min(0.28, long * (0.006 + old * 0.014)) * (kind === 'tin' ? 0.3 : 1);
    const pt = (l: number, w: number, h: number): P => (alongX ? world(l, h, w) : world(w, h, l));
    const ridge = (l: number) => eaves + rise + skin - sag * Math.sin(Math.min(1, Math.max(0, (l - l0) / long)) * Math.PI) + (noise01(l * 0.5 + i * 9, first.x, 3) - 0.5) * (0.05 + old * 0.12);
    const chimneys: RoofPlan['chimneys'] = [];
    const lived = b.kind === 'farmhouse' || b.kind === 'house' || b.kind === 'manor' || b.kind === 'shop';
    if (lived && i < 2) {
      const ends = own.chance(0.55) && i === 0 ? [0, 1] : [joined[1] ? 0 : 1];
      for (const end of ends) if (!joined[end]) {
        const wide = own.range(0.42, 0.72);
        chimneys.push({ l: end ? l1 - hips[1] - 0.42 : l0 + hips[0] + 0.42, wide, deep: own.range(0.26, 0.34), high: own.range(0.75, 1.5), pots: wide > 0.58 ? 3 : own.chance(0.3) ? 1 : 2, end });
      }
      if (i === 0 && long > 13 && own.chance(0.6)) chimneys.push({ l: l0 + long * own.range(0.4, 0.6), wide: own.range(0.4, 0.55), deep: 0.32, high: own.range(0.7, 1.1), pots: 2, end: -1 });
    }
    return {
      alongX, l0, l1, w0, w1, mid, half, rise, pitch: steep, joined, hips, over, skin, pt, ridge, chimneys, drop: over * steep, slope: Math.hypot(half + over, rise + over * steep), dip: kind === 'tin' ? 0 : 0.02 + old * 0.09,
      e0: joined[0] ? l0 : l0 - (hips[0] ? over : tight), e1: joined[1] ? l1 : l1 + (hips[1] ? over : tight),
    };
  });
  return {
    flues: [], shape, bits, map, b, rng, d: b.burnt ? (b.walls === 'timber' ? 0.92 : 0.36 + Math.max(0, b.damage - 0.8)) : b.damage, burnt: !!b.burnt, luck, floor, foot: ground - floor - 0.5, H: b.storeyHeight, eaves, rects, angle, roofs, at, world,
    thick: b.walls === 'stone' ? 0.55 : b.walls === 'timber' ? 0.2 : b.walls === 'clay' ? 0.45 : 0.36,
    // Sheds in the Ukraine are woven from willow.
    wall: b.walls === 'timber' && b.kind === 'shed' && (map.season === 'winter' || map.season === 'thaw') ? STUFF.wattle : WALL[b.walls], stuff: ROOF[kind],
    local: (x, y) => ({ x: x * c + y * s, y: -x * s + y * c }),
  };
}

/** How far the upright end of a roof rises above the eaves at a spot on the outline. */
export function gableAt(site: Site, x: number, y: number): number {
  const q = site.local(x, y);
  let best = 0;
  for (const r of site.roofs) for (const end of [0, 1] as const) {
    if (r.joined[end] || r.hips[end]) continue;
    const [l, w] = r.alongX ? [q.x, q.y] : [q.y, q.x];
    if (Math.abs(l - (end ? r.l1 : r.l0)) > 0.4 || w < r.w0 - 0.2 || w > r.w1 + 0.2) continue;
    best = Math.max(best, r.rise * (1 - Math.min(1, Math.abs(w - r.mid) / r.half)));
  }
  return best;
}
