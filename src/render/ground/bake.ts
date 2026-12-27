import * as THREE from 'three';
import type { BattleMap, LineFeature, Vec2 } from '../../shared/index.ts';
import { SURFACES, clamp } from '../../shared/index.ts';
import { lineLength, slice, solidParts } from '../core/height.ts';
import type { Env } from '../core/light.ts';
import { NOISE_GLSL, noiseUniforms } from '../core/noise.ts';
import { findFields, TOWN } from './fields.ts';
import type { PathEnd } from './paths.ts';
import { liftPaths } from './paths.ts';
import type { Field } from './fields.ts';
import type { Looks } from './looks.ts';
import type { Step, TileContent } from './paint.ts';
import { Painter } from './paint.ts';

/** How far around a line its influence is written, in metres. */
const REACH = 12;
export const TILE = 512;
const RIM = 96;
const FULL = TILE + RIM * 2;
/** Ground drawn beyond the playable edge. */
export const MARGIN = 60;

const BANKS: Partial<Record<LineFeature['kind'], number>> = { bocage: 1, hedge: 2, stoneWall: 3, fence: 4, wire: 5 };
const CUTS: Partial<Record<LineFeature['kind'], number>> = { ditch: 1, sunkenLane: 2, stream: 3, trench: 4, railway: 5 };

/** Something the battle, or daily life, has left on the ground. */
export type Mark =
  | { kind: 'crater'; at: Vec2; radius: number }
  | { kind: 'burn'; at: Vec2; radius: number }
  /** A patch of a field that has burnt down. Patches side by side join into one black field. */
  | { kind: 'scorch'; at: Vec2; radius: number }
  | { kind: 'bare'; at: Vec2; radius: number }
  | { kind: 'path'; points: Vec2[]; width: number; strength: number; ends?: PathEnd[] | undefined }
  /** Corn and long grass trodden down by men who walked through. */
  | { kind: 'trod'; points: Vec2[]; width: number; strength: number }
  /** Footprints of one man in snow. crawl: he has dragged himself along instead. */
  | { kind: 'steps'; points: Vec2[]; width: number; strength: number; crawl: boolean }
  | { kind: 'tracks'; points: Vec2[]; width: number; gauge: number; strength: number };

/** values: when the number differs from point to point, as in a lane that rises to a crossroads. */
interface Strip { points: Vec2[]; half: number; value: number; values?: number[] | undefined; /** Like values, for the width. */ halves?: number[]; /** Metres along the line at its first point. */ start?: number; /** First and last end: does it lead nowhere? */ dead?: boolean[];
  /** 0 to 1: roads that rule inside their own width, the lowest number first. */ order?: number }

/** The last metres of a road that leads nowhere. */
const deadNear = (s: Strip, p: Vec2): boolean => !!s.dead?.some((d, k) => { const e = s.points[k ? s.points.length - 1 : 0]!; return d && Math.hypot(e.x - p.x, e.y - p.y) < 5; });

/** Distance to the nearest line, drawn as tents: the depth test keeps the closest one. */
function tents(strips: Strip[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const data: number[] = [];
  const index: number[] = [];
  // Compared by distance to the EDGE of the line, so that a wide road wins over a narrow track inside its own width.
  const put = (x: number, y: number, d: number, along: number, s: Strip, at: number, first = 0): number => {
    const half = s.halves?.[at] ?? s.half;
    pos.push(x, y, d - half + 6 - first);
    data.push(d, along, half, s.values?.[at] ?? s.value);
    return pos.length / 3 - 1;
  };
  for (const s of strips) {
    let along = s.start ?? 0;
    for (let i = 0; i < s.points.length; i++) {
      const p = s.points[i]!;
      // Beyond an end that leads nowhere the distance along the road is below zero (minus 24 at the end itself), so that the painter can let it break off.
      // Not further down: the picture that holds it knows large numbers only in steps of half a metre.
      // It holds how far beyond the end a place lies, and wins over the road itself for the last metres.
      const dead = s.dead?.[i === 0 ? 0 : i === s.points.length - 1 ? 1 : 2];
      const before = s.points[i === 0 ? 1 : i - 1] ?? p;
      const away = Math.hypot(p.x - before.x, p.y - before.y) || 1;
      const reach = (x: number, y: number) => (dead ? -24 + ((x - p.x) * (p.x - before.x) + (y - p.y) * (p.y - before.y)) / away : along);
      const apex = put(p.x, p.y, 0, reach(p.x, p.y), s, i, dead ? 3 : 0);
      let last = -1;
      for (let k = 0; k <= 20; k++) {
        const a = (k / 20) * Math.PI * 2;
        const [x, y] = [p.x + (Math.cos(a) * REACH) / Math.cos(Math.PI / 20), p.y + (Math.sin(a) * REACH) / Math.cos(Math.PI / 20)];
        const v = put(x, y, REACH, reach(x, y), s, i, dead ? 3 : 0);
        if (last >= 0) index.push(apex, last, v);
        last = v;
      }
      const q = s.points[i + 1];
      if (!q) continue;
      const length = Math.hypot(q.x - p.x, q.y - p.y);
      if (length < 1e-6) continue;
      const nx = (-(q.y - p.y) / length) * REACH;
      const ny = ((q.x - p.x) / length) * REACH;
      const a0 = put(p.x, p.y, 0, along, s, i);
      const b0 = put(q.x, q.y, 0, along + length, s, i + 1);
      for (const side of [1, -1]) {
        const a1 = put(p.x + nx * side, p.y + ny * side, REACH, along, s, i);
        const b1 = put(q.x + nx * side, q.y + ny * side, REACH, along + length, s, i + 1);
        index.push(a0, b0, b1, a0, b1, a1);
      }
      // Inside its own width the more important road rules, whatever joins it there. Otherwise a side road would cut a wedge out of it.
      if (s.order !== undefined && !deadNear(s, p) && !deadNear(s, q)) {
        const band = -7 + s.order * 6;
        const inner = (at: Vec2, i1: number, l: number, side: number): number => {
          const half = s.halves?.[i1] ?? s.half;
          pos.push(at.x + (nx / REACH) * half * side, at.y + (ny / REACH) * half * side, band + Math.abs(side) * half * 0.02);
          data.push(Math.abs(side) * half, l, half, s.values?.[i1] ?? s.value);
          return pos.length / 3 - 1;
        };
        const [c0, c1] = [inner(p, i, along, 0), inner(q, i + 1, along + length, 0)];
        for (const side of [1, -1]) index.push(c0, c1, inner(q, i + 1, along + length, side), c0, inner(q, i + 1, along + length, side), inner(p, i, along, side));
        // The gap on the outside of a bend. Not where the last metres of a road that leads nowhere begin, or its disc would show as a round end.
        if (i > 0 && !deadNear(s, s.points[i - 1]!)) {
          const half = s.halves?.[i] ?? s.half;
          const mid = inner(p, i, along, 0);
          let prev = -1;
          for (let k = 0; k <= 16; k++) {
            const a = (k / 16) * Math.PI * 2;
            pos.push(p.x + Math.cos(a) * half, p.y + Math.sin(a) * half, band + half * 0.02 + 0.004);
            data.push(half, along, half, s.values?.[i] ?? s.value);
            const v = pos.length / 3 - 1;
            if (prev >= 0) index.push(mid, prev, v);
            prev = v;
          }
        }
      }
      along += length;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('data', new THREE.Float32BufferAttribute(data, 4));
  g.setIndex(index);
  return g;
}

/** A side road ends at the edge of the main road, wide and worn from the turning carts, instead of poking into its middle. */
function meetRoads(roads: Strip[]): void {
  const away = (p: Vec2, s: Strip) => {
    let d = Infinity;
    for (let i = 0; i + 1 < s.points.length; i++) {
      const [a, b] = [s.points[i]!, s.points[i + 1]!];
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      d = Math.min(d, Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y));
    }
    return d;
  };
  const before = roads.map((s) => ({ ...s, points: s.points }));
  // Paved before earth before a field track, and among equals the wider one.
  const rank = (s: Strip) => [0, 0, 1, 2, 0][Math.floor(s.value)] ?? 0;
  const above = (o: Strip, s: Strip) => rank(o) !== rank(s) ? rank(o) > rank(s) : o.half > s.half + 0.05;
  roads.forEach((s, k) => {
    for (const last of [false, true]) {
      const end = last ? s.points[s.points.length - 1]! : s.points[0]!;
      const main = before.find((o, j) => j !== k && above(o, s) && away(end, o) < o.half * 0.8
        // Not where one simply goes on as the other.
        && ![o.points[0]!, o.points[o.points.length - 1]!].some((q) => Math.hypot(q.x - end.x, q.y - end.y) < 2.5));
      if (!main) continue;
      const fine = slice(s.points, 0, Infinity).flatMap((p, i, all) => {
        const q = all[i + 1];
        if (!q) return [p];
        const n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 1));
        return Array.from({ length: n }, (_, j) => ({ x: p.x + ((q.x - p.x) * j) / n, y: p.y + ((q.y - p.y) * j) / n }));
      });
      const list = last ? fine.reverse() : fine;
      const first = list.findIndex((p) => away(p, main) > main.half - 0.35);
      if (first < 0 || list.length - first < 4) continue;
      const kept = list.slice(first);
      const kind = Math.floor(s.value);
      const near = (i: number) => clamp(1 - i / 7, 0, 1) ** 1.5;
      const wide = kept.map((_, i) => s.half + near(i) * 1.1);
      // Just short of the next whole number means: here the ruts run out.
      const worn = kept.map((_, i) => kind + (kind === 4 ? clamp(s.value - kind + near(i) * 0.95, 0, 0.95) : i <= s.half + 1 ? 0.995 : s.value - kind + (0.95 - (s.value - kind)) * near(i)));
      // Values that the other end already has are kept.
      if (s.halves || s.values) continue;
      s.points = last ? kept.reverse() : kept;
      s.halves = last ? wide.reverse() : wide;
      s.values = last ? worn.reverse() : worn;
    }
  });
}

/** Where one road goes on as another, a wide street narrows down to a lane over some metres, instead of ending in a step. */
function joinRoads(roads: Strip[]): void {
  const ends = roads.flatMap((s) => [0, 1].map((last) => {
    const n = s.points.length;
    const [e, b] = last ? [s.points[n - 1]!, s.points[Math.max(0, n - 3)]!] : [s.points[0]!, s.points[Math.min(n - 1, 2)]!];
    const l = Math.hypot(e.x - b.x, e.y - b.y) || 1;
    return { s, last, e, dx: (e.x - b.x) / l, dy: (e.y - b.y) / l };
  }));
  for (const a of ends) {
    const b = ends.find((o) => o.s !== a.s && Math.hypot(o.e.x - a.e.x, o.e.y - a.e.y) < 2.5 && o.dx * a.dx + o.dy * a.dy < -0.6);
    if (!b) continue;
    const alike = Math.floor(a.s.value) === Math.floor(b.s.value);
    const [half, value] = [(a.s.half + b.s.half) / 2, alike ? (a.s.value + b.s.value) / 2 : a.s.value];
    a.s.halves ??= a.s.points.map(() => a.s.half);
    a.s.values ??= a.s.points.map(() => a.s.value);
    a.s.points.forEach((p, i) => {
      const k = Math.max(0, 1 - Math.hypot(p.x - a.e.x, p.y - a.e.y) / 16) ** 2 * (3 - 2 * Math.max(0, 1 - Math.hypot(p.x - a.e.x, p.y - a.e.y) / 16));
      a.s.halves![i]! += (half - a.s.half) * k;
      a.s.values![i]! += (value - a.s.value) * k;
    });
    if (!a.last && b.last) a.s.start = (b.s.start ?? 0) + lineLength(b.s.points);
  }
}

/** Makes lines that end at the edge of the map run on outside it. */
function extend(points: Vec2[], map: BattleMap): Vec2[] {
  const out = points.map((p) => ({ ...p }));
  const grow = (end: Vec2, before: Vec2): Vec2 | null => {
    if (end.x > 3 && end.y > 3 && end.x < map.width - 3 && end.y < map.height - 3) return null;
    const l = Math.hypot(end.x - before.x, end.y - before.y) || 1;
    return { x: end.x + ((end.x - before.x) / l) * (MARGIN + 40), y: end.y + ((end.y - before.y) / l) * (MARGIN + 40) };
  };
  if (out.length < 2) return out;
  const a = grow(out[0]!, out[1]!);
  const b = grow(out[out.length - 1]!, out[out.length - 2]!);
  if (a) out.unshift(a);
  if (b) out.push(b);
  return out;
}

/** Height or depth of a line at a distance along it. */
export function heightAlong(line: LineFeature, along: number): number {
  const { points, heights } = line;
  if (!heights?.length) return line.height;
  let at = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const l = Math.hypot(points[i + 1]!.x - points[i]!.x, points[i + 1]!.y - points[i]!.y);
    const a = heights[i] ?? line.height;
    const b = heights[i + 1] ?? a;
    if (along <= at + l) return a + (b - a) * clamp(l > 1e-6 ? (along - at) / l : 0, 0, 1);
    at += l;
  }
  return heights[heights.length - 1]!;
}


const FLAT_VERTEX = /* glsl */ `
uniform vec4 uTile;
in vec4 data;
out vec4 vData;
out vec2 vP;
void main() {
  vData = data;
  vP = position.xy;
  gl_Position = vec4((position.xy - uTile.xy) / uTile.zw * 2.0 - 1.0, (position.z + 8.0) / ${(REACH + 15).toFixed(1)} * 2.0 - 1.0, 1.0);
}`;

const MARK_VERTEX = /* glsl */ `
uniform vec4 uTile;
in vec4 data;
in float kind;
out vec4 vData;
out vec2 vP;
flat out int vKind;
void main() {
  vData = data; vP = position.xy; vKind = int(kind + 0.5);
  gl_Position = vec4((position.xy - uTile.xy) / uTile.zw * 2.0 - 1.0, 0.0, 1.0);
}`;
/** Marks are combined with "largest wins", so overlapping craters and paths join cleanly. */
const MARK_FRAGMENT = /* glsl */ `
precision highp float;
${NOISE_GLSL}
uniform float uTexel, uFrost;
in vec4 vData;
in vec2 vP;
flat in int vKind;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
void main() {
  o0 = vec4(0.0); o1 = vec4(0.0);
  float wob = gnoise(vP * 1.3) * 0.5 + gnoise(vP * 4.1) * 0.25;
  if (vKind <= 2 || vKind == 6) {
    vec2 d = vData.xy; float r = length(d), size = vData.z, seed = vData.w;
    float a = atan(d.y, d.x);
    float ray = noise(vec2(a * 7.0 + seed * 40.0, seed * 9.0)) * 0.6 + noise(vec2(a * 17.0 + seed * 70.0, r)) * 0.4;
    float q = r / size + wob * 0.13;
    if (vKind == 0) {
      // No shell comes straight down: the hole is longer one way, its edge has slumped here and stands steep there, and most of the earth flies forwards.
      float way = seed * 40.0, fresh = fract(seed * 7.7);
      vec2 lie = vec2(cos(way), sin(way)), e = vec2(dot(d, lie), dot(d, vec2(-lie.y, lie.x)));
      float turn = atan(e.y, e.x), ahead = 0.5 + 0.5 * cos(turn);
      vec2 round1 = vec2(cos(turn), sin(turn));
      float ragged = gnoise(round1 * 1.1 + seed * 31.0) * 0.26 + gnoise(round1 * 2.9 + seed * 17.0) * 0.06 + gnoise(vP * 2.3 / max(size * 0.5, 0.6)) * 0.05;
      float bowl = length(e * vec2(0.90 - 0.1 * fract(seed * 5.0), 1.08)) / size * (1.0 + ragged) + wob * 0.05;
      // Steep sides and a flat, crumbled floor.
      // Even enough all round for one crescent of shadow: with rougher walls the sun leaves black spots like holes.
      float slump = 0.96 + 0.20 * gnoise(round1 * 1.3 + seed * 53.0);
      o0.r = max(0.0, 1.0 - pow(min(bowl, 1.0), 2.6 * slump + 0.4)) * size * 0.50 * (0.66 + 0.34 * fresh);
      // Thrown out in tongues and single streaks, thick at the rim, then clod by clod.
      float streak = clamp(0.42 + gnoise(round1 * 1.7 + seed * 23.0) * 0.6 + gnoise(round1 * 4.7 + seed * 41.0 + bowl * 0.3) * 0.36 + gnoise(round1 * 11.0 + seed * 7.0 + bowl * 0.8) * 0.2, 0.0, 1.2);
      float clods = 0.5 + gnoise(vP * 2.7 + seed * 20.0) * 0.36 + gnoise(vP * 6.9 + seed * 9.0) * 0.46 + gnoise(vP * 15.0) * 0.4;
      float far = 1.5 + (0.35 + 1.5 * ahead * ahead) * streak * 1.25 + ragged * 0.4;
      float cover = 1.0 - smoothstep(0.92, far, bowl);
      // Closed at the rim, then fewer and fewer clods.
      o0.g = smoothstep(0.46, 0.78, cover * 1.15 + (clods - 0.5) * 0.85);
      o0.g *= 0.42 + 0.58 * smoothstep(0.08, 0.5, fresh);
      // Only the newest are still black from the powder, more on one side.
      o0.b = ((1.0 - smoothstep(0.2, 1.05, bowl)) * 0.55 + (1.0 - smoothstep(0.9, 1.3 + streak * 1.7, bowl)) * 0.35 * smoothstep(0.3, 0.7, clods)) * smoothstep(0.55, 0.95, fresh);
      o1.r = exp(-pow((bowl - 1.13) / 0.2, 2.0)) * size * 0.15 * (0.25 + 1.2 * ahead * (0.4 + streak)) * (0.35 + 0.65 * fresh);
      // The blast has laid down whatever stood around it.
      // Ground water stands in some, in others not. Decided for the whole hole and its neighbours, or it would end in the middle of it. (In snow this place belongs to footprints.)
      if (uFrost < 0.5) o1.a = bowl < 1.5 && hash1(floor((vP - d) / 13.0 + 0.0137)) < 0.38 ? 1.0 : 0.0;
      o1.b = (1.0 - smoothstep(1.1, 2.2, bowl + gnoise(vP * 1.9) * 0.4 + gnoise(vP * 0.8) * 0.3)) * 0.95;
    } else if (vKind == 1) {
      o0.b = 1.0 - smoothstep(0.35, 0.7 + ray * 0.45, q);
      o0.g = (1.0 - smoothstep(0.3, 0.8, q)) * 0.5;
      o1.b = 1.0 - smoothstep(0.5, 0.9, q);
    } else if (vKind == 6) {
      // Bent by the same noise everywhere, so that neighbouring patches join without showing that they are round.
      vec2 bent = d + gnoise2(vP * 0.33) * 1.7 + gnoise2(vP * 1.1) * 0.8;
      o0.b = 1.0 - smoothstep(0.86, 1.04, length(bent) / size + wob * 0.16);
      o1.b = o0.b;
    } else {
      o0.a = (1.0 - smoothstep(0.25, 1.0, q)) * 0.95;
    }
  } else if (vKind == 3) {
    // One line that feet have found: it wanders a little, narrows and widens, and here and there the grass has closed over it.
    vec2 w = vP + gnoise2(vP * 0.31) * 1.6;
    float sway = gnoise(w * 0.42 + 11.0) * 0.55 + gnoise(w * 1.15 + 3.0) * 0.28;
    float hw = vData.z * (0.78 + gnoise(w * 0.23 + 70.0) * 0.55), lat = abs(vData.x + sway * vData.z * 0.75);
    float edge = gnoise(vP * 2.3) * 0.32 + gnoise(vP * 5.7 + 9.0) * 0.26 + gnoise(vP * 13.0) * 0.16;
    float path = 1.0 - smoothstep(hw * 0.22, hw * 1.05, lat + edge * hw * 0.9);
    o0.a = path * vData.w * clamp(0.80 + gnoise(w * 0.37 + 90.0) * 0.75, 0.25, 1.0);
    o1.b = path * vData.w * 0.7;
  } else if (vKind == 7) {
    // Left, right, left: each print deeper at the heel. From further away they run together into a trodden line.
    float stride = vData.y / 0.40, foot = mod(floor(stride), 2.0) * 2.0 - 1.0;
    vec2 q = vec2(vData.x + wob * 0.05 - foot * 0.095, (fract(stride) - 0.5 + (hash1(vec2(floor(stride), 5.0)) - 0.5) * 0.3) * 0.40);
    float print = 1.0 - smoothstep(0.55, 1.1, length(q / vec2(0.062, 0.155)));
    float seen = clamp(0.055 / uTexel - 0.35, 0.0, 1.0);
    o1.a = vData.w * mix((1.0 - smoothstep(0.08, 0.3, abs(vData.x + wob * 0.08))) * 0.42, print, seen);
  } else if (vKind == 8) {
    o1.a = vData.w * (1.0 - smoothstep(0.10, 0.34, abs(vData.x + wob * 0.16 + (noise(vP * 7.0) - 0.5) * 0.22))) * (0.55 + 0.45 * noise(vec2(vData.y * 3.1, vData.x * 5.0)));
  } else if (vKind == 5) {
    float lat = abs(vData.x + wob * 0.1), hw = vData.z;
    o1.b = (1.0 - smoothstep(hw * 0.5, hw, lat)) * clamp(vData.w * (0.85 + wob * 0.6), 0.0, 1.0);
  } else {
    // Two belts, with the print of the track plates.
    float lat = abs(abs(vData.x) - floor(vData.z) * 0.01), w = fract(vData.z) * 2.0;
    float belt = 1.0 - smoothstep(w * 0.42, w * 0.55, lat + wob * 0.03);
    float plate = mix(0.55, 1.0, smoothstep(0.15, 0.85, abs(fract(vData.y / 0.16 + wob * 0.12) - 0.5) * 2.0));
    float show = clamp(0.16 / uTexel * 0.42 - 0.6, 0.0, 1.0);
    o1.g = belt * mix(0.78, plate, show) * vData.w * clamp(0.75 + wob * 0.9, 0.2, 1.2);
    // The links press the grass flat everywhere, and tear it open in places, crumb by crumb.
    float torn = gnoise(vP * 0.7 + 40.0) * 0.75 + gnoise(vP * 3.7 + 9.0) * 0.45 + gnoise(vP * 11.0) * 0.4 + (plate - 0.75) * 0.8 * show;
    o0.a = belt * vData.w * clamp(0.45 + torn * 1.5, 0.0, 1.0);
    o1.b = belt;
  }
}`;

function sunSteps(): string {
  const out: string[] = [];
  for (let t = 2; t <= RIM - 1; t += Math.max(1, t * 0.22)) out.push(`  t = ${t.toFixed(3)}; ray = h + 0.012 + t * uTexel * rise; dark = max(dark, (H(px + ivec2(s * t)) - ray) / (0.02 + t * uTexel * 0.09));`);
  return out.join('\n');
}
/** Turns heights into slopes, hollows and the small shadows of furrows, ruts, tussocks and standing corn. */
const RELIEF_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uCol, uHgt, uGround;
uniform vec2 uOffset;
uniform vec3 uSunDir;
uniform vec4 uGrid;
uniform float uTexel;
in vec2 vP;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oNrm;
float H(ivec2 q) { return texelFetch(uHgt, clamp(q, ivec2(0), ivec2(${FULL - 1})), 0).r; }
float T(ivec2 c) { return texelFetch(uGround, clamp(c, ivec2(0), ivec2(uGrid.yz) - 1), 0).r; }
vec2 slope(vec2 p) {
  vec2 g = p / uGrid.x, i = floor(g), f = g - i;
  vec2 a = f * f, b = a * f;
  vec4 wx = vec4(1.0 - 3.0 * f.x + 3.0 * a.x - b.x, 4.0 - 6.0 * a.x + 3.0 * b.x, 1.0 + 3.0 * f.x + 3.0 * a.x - 3.0 * b.x, b.x) / 6.0;
  vec4 wy = vec4(1.0 - 3.0 * f.y + 3.0 * a.y - b.y, 4.0 - 6.0 * a.y + 3.0 * b.y, 1.0 + 3.0 * f.y + 3.0 * a.y - 3.0 * b.y, b.y) / 6.0;
  vec4 dx = vec4(-0.5 * (1.0 - f.x) * (1.0 - f.x), 1.5 * a.x - 2.0 * f.x, -1.5 * a.x + f.x + 0.5, 0.5 * a.x);
  vec4 dy = vec4(-0.5 * (1.0 - f.y) * (1.0 - f.y), 1.5 * a.y - 2.0 * f.y, -1.5 * a.y + f.y + 0.5, 0.5 * a.y);
  vec2 s = vec2(0.0);
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
    float t = T(ivec2(i) + ivec2(x - 1, y - 1));
    s += t * vec2(dx[x] * wy[y], wx[x] * dy[y]);
  }
  return s / uGrid.x;
}
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy) - ivec2(uOffset) + ${RIM};
  vec4 col = vec4(sqrt(clamp(texelFetch(uCol, px, 0).rgb, 0.0, 1.0)), clamp(texelFetch(uHgt, px, 0).g, 0.0, 1.0));
  float h = H(px);
  vec2 micro = vec2(H(px + ivec2(1, 0)) - H(px - ivec2(1, 0)), H(px + ivec2(0, 1)) - H(px - ivec2(0, 1))) / (2.0 * uTexel);
  micro /= 1.0 + length(micro) * 0.55;
  vec2 macro = slope(vP);
  vec2 g = macro + micro * 0.85;
  float inv = 1.0 / sqrt(1.0 + dot(g, g));
  // Open sky: compare with the ground around, near and a little further.
  float near = 0.0, far = 0.0;
  float r1 = max(0.16 / uTexel, 1.5), r2 = clamp(0.75 / uTexel, 3.0, ${RIM - 2}.0);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785398 + 0.3;
    vec2 d = vec2(cos(a), sin(a));
    near += max(H(px + ivec2(d * r1)) - h, 0.0);
    far += max(H(px + ivec2(d * r2)) - h, 0.0);
  }
  float ao = 1.0 / (1.0 + near / 8.0 / 0.16 * 0.9 + far / 8.0 / 0.75 * 1.3);
  // Walk towards the sun.
  vec2 s = vec2(uSunDir.x, -uSunDir.z);
  float rise = (uSunDir.y / max(length(s), 1e-3)) + dot(macro, normalize(s)) * -1.0;
  s = normalize(s);
  float dark = 0.0, t, ray;
  // Written out step by step: a loop that can be left early is what Windows needs longest to prepare.
${sunSteps()}
  float shade = 1.0 - smoothstep(0.0, 1.0, dark) * 0.94;
  oCol = col;
  oNrm = vec4(vec2(-g) * inv * 0.5 + 0.5, shade, ao);
}`;

class Pass {
  scene = new THREE.Scene();
  constructor(...objects: THREE.Object3D[]) {
    for (const o of objects) {
      o.frustumCulled = false;
      this.scene.add(o);
    }
  }
}

function floats(count: number, depth: boolean, type: THREE.TextureDataType = THREE.HalfFloatType): THREE.WebGLRenderTarget {
  return new THREE.WebGLRenderTarget(FULL, FULL, {
    count, type, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
    depthBuffer: depth, generateMipmaps: false,
  });
}

/** One kept picture of the ground: the whole map, or a window that follows the camera. */
class Sheet {
  target: THREE.WebGLRenderTarget;
  tiles: number;
  /** World tile held by each slot, and how fresh it is. */
  slots: { i: number; j: number; state: 'empty' | 'stale' | 'ready'; since: number; lacks?: string[] }[] = [];
  texel = 1;
  constructor(tiles: number, mipmaps: boolean) {
    this.tiles = tiles;
    this.target = new THREE.WebGLRenderTarget(tiles * TILE, tiles * TILE, {
      count: 2, format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: false,
      minFilter: mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false,
      wrapS: mipmaps ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping, wrapT: mipmaps ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping,
    });
    for (let k = 0; k < tiles * tiles; k++) this.slots.push({ i: 1e6, j: 1e6, state: 'empty', since: 0 });
  }
}

/** A tile that is being painted, step by step over several pictures. */
interface Job { sheet: Sheet; slot: number; i: number; j: number; texel: number; steps: Step[]; next: number; box: { x0: number; y0: number; x1: number; y1: number }; lacks: string[]; again: boolean }

export class GroundBake {
  readonly whole: Sheet;
  /** The window that follows the camera, and the one of the zoom step before: it stays in the picture until the new one is painted. */
  near: Sheet;
  private last: Sheet;
  /** The whole map in a single small tile. It is painted first of all and spread over the large picture, so that there is always something to show. */
  private rough = new Sheet(1, false);
  readonly fields: Field[];
  readonly label: Int32Array;
  readonly uniforms: Record<string, THREE.IUniform>;
  /** Side of the square the whole-map picture covers, and its south-west corner. */
  readonly span: number;
  readonly origin: Vec2;
  private map: BattleMap;
  private env: Env;
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private lines: THREE.WebGLRenderTarget[];
  private marksTarget: THREE.WebGLRenderTarget;
  private linePasses: Pass[];
  private markMaterial: THREE.ShaderMaterial;
  private markPass: Pass;
  private painter: Painter;
  private strips: { roads: Strip[]; cuts: Strip[]; banks: Strip[] };
  private spots: { x0: number; y0: number; x1: number; y1: number; hole: boolean }[] = [];
  private relief: { pass: Pass; material: THREE.ShaderMaterial };
  private tile = { value: new THREE.Vector4() };
  private texel = { value: 0.1 };
  private offset = { value: new THREE.Vector2() };
  private state: THREE.DataTexture;
  private bakedSun = new THREE.Vector3();
  private marks: Mark[] = [];
  private marksDirty = false;
  private cells: Uint8Array;
  private clock = 0;
  private cuts: Strip[];
  private nearOn: boolean;

  constructor(map: BattleMap, env: Env, looks: Looks, wholeTiles: number, nearTiles = 5) {
    // Without the near window everything is coarser and starts much faster: only for trying things out.
    this.nearOn = nearTiles > 0;
    nearTiles = Math.max(1, nearTiles);
    this.map = map;
    this.env = env;
    const lifted = liftPaths(map);
    const { cells, fields, label } = findFields({ ...map, surface: lifted.surface });
    this.fields = fields;
    this.cells = cells;
    this.label = label;
    this.span = Math.max(map.width, map.height) + MARGIN * 2;
    this.origin = { x: map.width / 2 - this.span / 2, y: map.height / 2 - this.span / 2 };
    this.whole = new Sheet(wholeTiles, true);
    this.whole.texel = this.span / (wholeTiles * TILE);
    this.near = new Sheet(nearTiles, false);
    this.last = new Sheet(nearTiles, false);
    this.near.texel = this.last.texel = 0;
    this.rough.texel = this.span / TILE;

    const cellTexture = new THREE.DataTexture(cells, map.width, map.height, THREE.RGBAFormat, THREE.UnsignedByteType);
    cellTexture.needsUpdate = true;
    const g = map.ground;
    const ground = new THREE.DataTexture(new Float32Array(g.h), g.cols, g.rows, THREE.RedFormat, THREE.FloatType);
    ground.needsUpdate = true;

    const roads: Strip[] = (map.roads ?? []).map((r) => ({
      points: extend(r.points, map), half: r.width / 2,
      value: Math.max(2, SURFACES.indexOf(r.surface)) + clamp(r.traffic ?? 0.4, 0, 1) * 0.95,
    }));
    meetRoads(roads);
    joinRoads(roads);
    // Roads that end in the rubble, neither at the edge of the map nor at another road. A hard road does not go on as a field track: it crumbles where the track begins.
    for (const r of roads) r.dead = [r.points[0]!, r.points[r.points.length - 1]!].map((p) => {
      if (p.x < 3 || p.y < 3 || p.x > map.width - 3 || p.y > map.height - 3) return false;
      return !roads.some((o) => o !== r && !(Math.floor(r.value) === 3 && o.value >= 4) && o.points.some((a, i) => {
        const b = o.points[i + 1] ?? a;
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
        return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y) < o.half + r.half + 1;
      }));
    });
    // Paved before earth before a field track, and among equals the wider one.
    [...roads].sort((a, b) => [0, 0, 1, 0, 2][Math.floor(a.value)]! - [0, 0, 1, 0, 2][Math.floor(b.value)]! || b.half - a.half).forEach((r, i, all) => { r.order = i / all.length; });
    const cuts: Strip[] = [];
    const banks: Strip[] = [];
    for (const line of map.lines) {
      const cut = CUTS[line.kind];
      const bank = BANKS[line.kind];
      const whole = line.gaps.length ? solidParts(line) : [{ points: line.points, from: 0 }];
      for (const part of whole) {
        const s = { points: line.gaps.length ? part.points : extend(part.points, map), half: line.width / 2, value: 0 };
        if (cut) {
          // Extended lines start before the first real point.
          const before = s.points[0]!.x === part.points[0]!.x && s.points[0]!.y === part.points[0]!.y ? 0 : Math.hypot(s.points[1]!.x - s.points[0]!.x, s.points[1]!.y - s.points[0]!.y);
          let along = part.from - before;
          const values = line.heights && s.points.map((p, i) => {
            if (i) along += Math.hypot(p.x - s.points[i - 1]!.x, p.y - s.points[i - 1]!.y);
            return cut * 8 + clamp(heightAlong(line, along), 0, 6);
          });
          cuts.push({ ...s, value: cut * 8 + clamp(line.height, 0, 6), values });
        }
        if (bank) banks.push({ ...s, half: bank >= 3 ? Math.min(line.width / 2, 0.3) : line.width / 2, value: bank });
      }
    }
    this.cuts = cuts;
    this.lines = [0, 1, 2].map(() => floats(1, true, THREE.FloatType));
    const lineMaterial = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: { uTile: this.tile }, vertexShader: `precision highp float;${FLAT_VERTEX}`, side: THREE.DoubleSide,
      fragmentShader: 'precision highp float; in vec4 vData; layout(location = 0) out vec4 o; void main() { o = vData + vec4(0.0, 0.0, 0.0, 1.0); }',
    });
    this.linePasses = [roads, cuts, banks].map((s) => new Pass(new THREE.Mesh(tents(s), lineMaterial)));

    this.marksTarget = floats(2, false);
    this.markMaterial = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: { uTile: this.tile, uTexel: this.texel, uFrost: { value: map.season === 'winter' || map.season === 'thaw' ? 1 : 0 }, ...noiseUniforms() }, vertexShader: `precision highp float;${MARK_VERTEX}`,
      fragmentShader: MARK_FRAGMENT, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
    this.markPass = new Pass();

    this.strips = { roads, cuts, banks };
    this.painter = new Painter(map, FULL, {
      uTile: this.tile, uTexel: this.texel, uCells: { value: cellTexture }, uSize: { value: new THREE.Vector2(map.width, map.height) },
      uRoad: { value: this.lines[0]!.texture }, uCut: { value: this.lines[1]!.texture }, uBank: { value: this.lines[2]!.texture },
      uMark0: { value: this.marksTarget.textures[0] }, uMark1: { value: this.marksTarget.textures[1] },
    }, looks);
    // The relief step draws only the middle of the tile, straight into its place on the sheet.
    this.relief = (() => {
      const material = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
        vertexShader: `precision highp float; uniform vec4 uTile; out vec2 vP; const float k = ${(TILE / FULL).toFixed(9)};
          void main() { vP = uTile.xy + uTile.zw * (0.5 + (uv - 0.5) * k); gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        fragmentShader: RELIEF_FRAGMENT,
        uniforms: {
          uTile: this.tile, uTexel: this.texel, uOffset: this.offset, uSunDir: env.uPaintSun,
          uCol: { value: this.painter.target.textures[0] }, uHgt: { value: this.painter.target.textures[1] }, uGround: { value: ground },
          uGrid: { value: new THREE.Vector4(g.cell, g.cols, g.rows, 0) },
        },
      });
      return { material, pass: new Pass(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)) };
    })();

    this.spread = new Pass(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { uCol: { value: this.rough.target.textures[0] }, uNrm: { value: this.rough.target.textures[1] } },
      vertexShader: 'out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'precision highp float; uniform sampler2D uCol, uNrm; in vec2 vUv; layout(location = 0) out vec4 a; layout(location = 1) out vec4 b; void main() { a = textureLod(uCol, vUv, 0.0); b = textureLod(uNrm, vUv, 0.0); }',
    })));

    // Two rows of tiles above each other: the window of now, and the one before.
    this.state = new THREE.DataTexture(new Uint8Array(nearTiles * nearTiles * 8), nearTiles, nearTiles * 2);
    this.state.needsUpdate = true;
    this.uniforms = {
      uWholeCol: { value: this.whole.target.textures[0] }, uWholeNrm: { value: this.whole.target.textures[1] },
      uNearCol: { value: this.near.target.textures[0] }, uNearNrm: { value: this.near.target.textures[1] },
      uLastCol: { value: this.last.target.textures[0] }, uLastNrm: { value: this.last.target.textures[1] }, uLast: { value: new THREE.Vector4(1, 1, nearTiles, 0) },
      uNearState: { value: this.state },
      uPlain: { value: new THREE.Vector3(...(map.season === 'winter' ? [226, 231, 238] : map.season === 'thaw' ? [140, 126, 96] : [98, 102, 60]).map((v) => (v / 255) ** 1.1)) },
      uWhole: { value: new THREE.Vector4(this.origin.x, this.origin.y, 1 / this.span, 0) },
      /** x = 1 / size of the near window in metres, y = 1 / tile size in metres, z = tiles per side, w = 0 when not used. */
      uNear: { value: new THREE.Vector4(1, 1, nearTiles, 0) },
    };
    this.marks.push(...dailyLife(map), ...lifted.paths.map((points, i): Mark => ({ kind: 'path', points, width: 1.45, strength: 0.95, ends: lifted.ends[i] })));
    this.marksDirty = true;
  }

  /** For pictures at eye level, where the ground is seen at a slant. From the air it only costs time. */
  slant(): void {
    for (const t of this.whole.target.textures) t.anisotropy = 4;
  }

  /** What there is to paint in this box, so that nothing else is drawn. */
  private content(x0: number, y0: number, x1: number, y1: number): TileContent {
    const { width: w, height: h } = this.map;
    const codes = new Set<number>();
    const at = (v: number, max: number) => clamp(Math.floor(v), 0, max - 1);
    for (let y = at(y0 - 2, h); y <= at(y1 + 2, h); y++) for (let x = at(x0 - 2, w); x <= at(x1 + 2, w); x++) codes.add(this.cells[(y * w + x) * 4]!);
    const near = (s: Strip) => s.points.some((p, i) => {
      const q = s.points[i + 1] ?? p;
      const r = s.half + 3;
      return Math.min(p.x, q.x) - r < x1 && Math.max(p.x, q.x) + r > x0 && Math.min(p.y, q.y) - r < y1 && Math.max(p.y, q.y) + r > y0;
    });
    const roads = this.strips.roads.filter(near).map((s) => Math.floor(s.value));
    // Below a road there is always some grass.
    if (roads.length) codes.add(0);
    if (roads.includes(3)) codes.add(TOWN);
    const marks = this.spots.filter((m) => m.x0 < x1 && m.x1 > x0 && m.y0 < y1 && m.y1 > y0);
    return {
      codes, banks: this.strips.banks.some(near), roads: { soft: roads.some((k) => k !== 3), hard: roads.includes(3) },
      cuts: new Set(this.cuts.filter(near).map((s) => Math.floor(s.value / 8))), wear: marks.some((m) => !m.hole), holes: marks.some((m) => m.hole),
    };
  }

  /**
   * Prepares the shaders for this map. `must`: what every tile needs. `rest`: one program for each surface and layer. The battle can begin without them, what is
   * missing shows its average colour until then. The battle may dig trenches and shell holes later, so those are always included.
   */
  prepare(renderer: THREE.WebGLRenderer): { must: Promise<unknown>; rest: Promise<unknown> } {
    const all = this.content(0, 0, this.map.width, this.map.height);
    all.cuts.add(4);
    const must = Promise.all([
      this.painter.prepare(renderer), renderer.compileAsync(this.relief.pass.scene, this.camera), renderer.compileAsync(this.spread.scene, this.camera),
      renderer.compileAsync(this.markPass.scene, this.camera), ...this.linePasses.map((p) => renderer.compileAsync(p.scene, this.camera)),
    ]);
    const rest = this.painter.prepareAll(renderer, { ...all, wear: true, holes: true }, () => {
      for (const s of [...this.whole.slots, ...this.near.slots, ...this.rough.slots]) {
        if (s.state === 'ready' && s.lacks?.length && s.lacks.every((name) => this.painter.ready.has(name))) s.state = 'stale';
      }
    });
    return { must, rest };
  }

  /** Foxholes and trenches dug by the men of this battle. */
  addTrenches(lines: Vec2[][]): void {
    if (!lines.length) return;
    this.cuts.push(...lines.filter((l) => l.length > 1).map((points) => ({ points, half: 0.45, value: 4 * 8 + 1.1 })));
    const mesh = this.linePasses[1]!.scene.children[0] as THREE.Mesh;
    mesh.geometry.dispose();
    mesh.geometry = tents(this.cuts);
    for (const l of lines) this.touch(Math.min(...l.map((p) => p.x)) - 3, Math.min(...l.map((p) => p.y)) - 3, Math.max(...l.map((p) => p.x)) + 3, Math.max(...l.map((p) => p.y)) + 3);
  }

  /** Everything painted in this box must be painted again. */
  private touch(x0: number, y0: number, x1: number, y1: number): void {
    for (const sheet of [this.whole, this.near]) {
      const size = sheet.texel * TILE;
      const ox = sheet === this.near ? 0 : this.origin.x;
      const oy = sheet === this.near ? 0 : this.origin.y;
      for (const s of sheet.slots) {
        if (s.state === 'ready' && ox + s.i * size < x1 && ox + (s.i + 1) * size > x0 && oy + s.j * size < y1 && oy + (s.j + 1) * size > y0) s.state = 'stale';
      }
    }
    const b = this.job?.box;
    if (b && b.x0 < x1 && b.x1 > x0 && b.y0 < y1 && b.y1 > y0) this.job!.again = true;
  }

  addMarks(marks: Mark[]): void {
    if (!marks.length) return;
    this.marks.push(...marks);
    this.marksDirty = true;
    for (const m of marks) {
      const pts = 'points' in m ? m.points : [m.at];
      const pad = 'radius' in m ? m.radius * 3.7 : 3;
      this.touch(Math.min(...pts.map((p) => p.x)) - pad, Math.min(...pts.map((p) => p.y)) - pad, Math.max(...pts.map((p) => p.x)) + pad, Math.max(...pts.map((p) => p.y)) + pad);
    }
  }

  /**
   * Keeps both pictures fresh. Box = visible ground, metresPerPixel = how fine the screen is. One tile takes about ten steps. Budget: how many steps this
   * picture may take, or everything that shows. Returns the number of tiles still missing.
   */
  update(renderer: THREE.WebGLRenderer, box: { x0: number; y0: number; x1: number; y1: number }, metresPerPixel: number, budget: number | 'all', dt: number): number {
    this.clock += dt;
    if (this.marksDirty) this.buildMarks();
    if (this.bakedSun.angleTo(this.env.uPaintSun.value) > 0.035) {
      this.bakedSun.copy(this.env.uPaintSun.value);
      for (const s of [...this.whole.slots, ...this.near.slots, ...this.rough.slots]) if (s.state === 'ready') s.state = 'stale';
      if (this.job) this.job.again = true;
    }
    const cx = (box.x0 + box.x1) / 2;
    const cy = (box.y0 + box.y1) / 2;
    const jobs: { sheet: Sheet; slot: number; i: number; j: number; rank: number }[] = [];

    // The near window: only when it is clearly finer than the whole-map picture.
    const n = this.near.tiles;
    const span = Math.max(box.x1 - box.x0, box.y1 - box.y0);
    const need = Math.max(span / ((n - 1) * TILE), metresPerPixel * 0.8);
    const texel = 0.02 * 1.5 ** Math.ceil(Math.log(need / 0.02) / Math.log(1.5) - 1e-6);
    const useNear = this.nearOn && texel < this.whole.texel * 0.8;
    if (useNear) {
      if (Math.abs(texel - this.near.texel) > 1e-6) {
        // Worth keeping only if all of it was there. When somebody zooms fast, the last complete one stays.
        if (this.complete) {
          [this.near, this.last] = [this.last, this.near];
          for (const [k, sheet] of [['uNear', this.near], ['uLast', this.last]] as const) {
            this.uniforms[`${k}Col`]!.value = sheet.target.textures[0];
            this.uniforms[`${k}Nrm`]!.value = sheet.target.textures[1];
          }
        }
        if (this.job && this.job.sheet !== this.whole && this.job.sheet !== this.rough) this.job = null;
        this.near.texel = texel;
        for (const s of this.near.slots) s.state = 'empty';
      }
      const size = texel * TILE;
      // A little more than the flat box, because hills near the edge of the screen stand in the way of what lies behind it.
      const range = (a: number, b: number): [number, number] => {
        const pad = (b - a) * 0.07;
        const [i0, i1] = [Math.floor((a - pad) / size), Math.floor((b + pad) / size)];
        return i1 - i0 < n ? [i0, i1] : [Math.floor(a / size), Math.floor(b / size)];
      };
      const [i0, i1] = range(box.x0, box.x1);
      const [j0, j1] = range(box.y0, box.y1);
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const slot = (((j % n) + n) % n) * n + (((i % n) + n) % n);
          const s = this.near.slots[slot]!;
          if (s.i !== i || s.j !== j) Object.assign(s, { i, j, state: 'empty' });
          if (s.state !== 'ready') jobs.push({ sheet: this.near, slot, i, j, rank: (s.state === 'stale' ? 500 : 0) + Math.hypot((i + 0.5) * size - cx, (j + 0.5) * size - cy) / size });
        }
      }
    }
    const w = this.whole.tiles;
    const size = this.whole.texel * TILE;
    for (let j = 0; j < w; j++) {
      for (let i = 0; i < w; i++) {
        const s = this.whole.slots[j * w + i]!;
        if (s.state === 'ready') continue;
        const x = this.origin.x + (i + 0.5) * size;
        const y = this.origin.y + (j + 0.5) * size;
        const seen = x + size / 2 > box.x0 && x - size / 2 < box.x1 && y + size / 2 > box.y0 && y - size / 2 < box.y1;
        jobs.push({ sheet: this.whole, slot: j * w + i, i, j, rank: (seen ? (useNear ? 100 : 0) : 1000) + (s.state === 'stale' ? 400 : 0) + Math.hypot(x - cx, y - cy) / size });
      }
    }
    this.complete = useNear && !jobs.some((q) => q.sheet === this.near && this.near.slots[q.slot]!.state === 'empty');
    const base = this.rough.slots[0]!;
    if (base.state !== 'ready') jobs.push({ sheet: this.rough, slot: 0, i: 0, j: 0, rank: base.state === 'empty' ? -1 : 900 });
    jobs.sort((a, b) => a.rank - b.rank);
    const old = renderer.getRenderTarget();
    const auto = renderer.autoClear;
    const clear = renderer.getClearColor(new THREE.Color());
    const alpha = renderer.getClearAlpha();
    renderer.autoClear = false;
    if (budget === 'all') {
      this.job = null;
      // At most 30, or nobody could zoom out before the whole map is painted. The rough picture shows everywhere else until then.
      for (const q of jobs.filter((v) => v.sheet === this.rough || (useNear ? v.sheet === this.near : v.rank < 1000)).slice(0, 30)) {
        const job = this.plan(q.sheet, q.slot, q.i, q.j);
        for (const step of job.steps) step.run(renderer);
        this.finish(renderer, job, true);
      }
    } else {
      let left = budget;
      let k = 0;
      // What nobody sees has time: tiles outside the picture that are out of date, and the coarse ones as long as finer ones cover them completely.
      const unseen = (q: { sheet: Sheet; slot: number; i: number; j: number; rank: number }) => (q.rank >= 1000 || this.complete && q.sheet !== this.near) && q.sheet.slots[q.slot]!.state === 'stale';
      if (jobs.length && jobs.every(unseen)) left = Math.min(left, 1.5);
      while (left > 0) {
        const job = this.job;
        if (!job) {
          const q = jobs[k++];
          if (!q) break;
          // Finished a moment ago in this same picture.
          this.job = this.plan(q.sheet, q.slot, q.i, q.j);
          continue;
        }
        const step = job.steps[job.next++];
        if (step) {
          step.run(renderer);
          left -= step.weight;
          continue;
        }
        this.finish(renderer, job, false);
        left -= 1;
        this.job = null;
      }
    }
    // The small versions of the whole-map picture, for looking at it from far away. They cover all of it, so they wait until several tiles are done.
    if (this.blurred && (this.sharpened < 0 || metresPerPixel > this.whole.texel * 0.8 && (!jobs.some((q) => q.sheet === this.whole) || this.clock - this.sharpened > 2.5))) {
      this.blurred = false;
      this.sharpened = this.clock;
      for (const x of this.whole.target.textures) x.generateMipmaps = true;
      renderer.setRenderTarget(this.whole.target);
      renderer.render(this.nothing, this.camera);
      for (const x of this.whole.target.textures) x.generateMipmaps = false;
    }
    renderer.setClearColor(clear, alpha);
    renderer.autoClear = auto;
    renderer.setRenderTarget(old);
    const data = this.state.image.data as Uint8Array;
    [...this.near.slots, ...this.last.slots].forEach((s, k) => {
      data[k * 4] = ((s.i % 256) + 256) % 256;
      data[k * 4 + 1] = ((s.j % 256) + 256) % 256;
      data[k * 4 + 2] = s.state === 'empty' ? 0 : Math.round(clamp((this.clock - s.since) / 0.22, 0, 1) * 255);
    });
    this.state.needsUpdate = true;
    (this.uniforms['uNear']!.value as THREE.Vector4).set(1 / (texel * TILE * n), 1 / (texel * TILE), n, useNear ? 1 : 0);
    const was = this.last.texel;
    // Only while something is missing, and never one that is much too fine: it would flicker.
    (this.uniforms['uLast']!.value as THREE.Vector4).set(1 / (was * TILE * n || 1), 1 / (was * TILE || 1), n, was > 0 && was > texel * 0.4 && jobs.length ? 1 : 0);
    return jobs.length;
  }

  private job: Job | null = null;
  private nothing = new THREE.Scene();
  private spread: Pass;
  private blurred = false;
  /** Everything on the screen is painted as finely as the zoom asks for. */
  private complete = false;
  private sharpened = 0;
  private plan(sheet: Sheet, slot: number, i: number, j: number): Job {
    const t = sheet.texel;
    const ox = sheet === this.near ? 0 : this.origin.x;
    const oy = sheet === this.near ? 0 : this.origin.y;
    this.texel.value = t;
    const [x, y, wide] = [ox + (i * TILE - RIM) * t, oy + (j * TILE - RIM) * t, FULL * t];
    this.tile.value.set(x, y, wide, wide);
    const box = { x0: x, y0: y, x1: x + wide, y1: y + wide };
    const { steps, lacks } = this.painter.steps(this.content(box.x0, box.y0, box.x1, box.y1));
    const first: Step = {
      weight: 0.8, run: (renderer) => {
        // Alpha must be 1, because the colour is multiplied by it. The kind is therefore stored one higher.
        renderer.setClearColor(new THREE.Color(99, 0, 0), 1);
        this.lines.forEach((target, k) => {
          renderer.setRenderTarget(target);
          renderer.clear();
          renderer.render(this.linePasses[k]!.scene, this.camera);
        });
        renderer.setClearColor(0, 0);
        renderer.setRenderTarget(this.marksTarget);
        renderer.clear();
        renderer.render(this.markPass.scene, this.camera);
      },
    };
    return { sheet, slot, i, j, texel: t, steps: [first, ...steps], next: 0, box, lacks, again: false };
  }

  /** Slopes, hollows and small shadows, and the tile goes to its place on the sheet. */
  private finish(renderer: THREE.WebGLRenderer, job: Job, atOnce: boolean): void {
    const { sheet, slot, i, j } = job;
    const s = sheet.slots[slot]!;
    // The camera has moved on meanwhile, and the place belongs to another tile.
    if (sheet === this.near && (sheet.texel !== job.texel || s.i !== i || s.j !== j)) return;
    const sx = (slot % sheet.tiles) * TILE;
    const sy = Math.floor(slot / sheet.tiles) * TILE;
    sheet.target.viewport.set(sx, sy, TILE, TILE);
    sheet.target.scissor.set(sx, sy, TILE, TILE);
    sheet.target.scissorTest = true;
    this.offset.value.set(sx, sy);
    renderer.setRenderTarget(sheet.target);
    renderer.render(this.relief.pass.scene, this.camera);
    if (sheet !== this.near) this.blurred = true;
    if (sheet === this.rough && s.state === 'empty') {
      this.whole.target.scissorTest = false;
      this.whole.target.viewport.set(0, 0, this.whole.tiles * TILE, this.whole.tiles * TILE);
      renderer.setRenderTarget(this.whole.target);
      renderer.render(this.spread.scene, this.camera);
      this.sharpened = -9;
    }
    if (s.state === 'empty') s.since = atOnce ? -1 : this.clock;
    Object.assign(s, { i, j, state: job.again ? 'stale' : 'ready', lacks: job.lacks });
  }

  /** Marks as the graphics card has them. A long battle leaves thousands, so new ones are written behind the old ones, and nothing is built twice. */
  private drawn = { marks: 0, points: 0, corners: 0, room: 0, pos: new Float32Array(0), data: new Float32Array(0), kind: new Float32Array(0), index: new Uint32Array(0), geometry: null as THREE.BufferGeometry | null };
  private buildMarks(): void {
    this.marksDirty = false;
    const d = this.drawn;
    const fresh = this.marks.slice(d.marks);
    // At most this many points and corners.
    const more = fresh.reduce((n, m) => n + ('at' in m ? 4 : m.points.length * 2), 0);
    if (!d.geometry || d.points + more > d.room) {
      d.room = Math.max(2048, (d.points + more) * 2);
      const wider = <T extends Float32Array | Uint32Array>(old: T, n: number): T => { const next = new (old.constructor as new (n: number) => T)(n); next.set(old); return next; };
      d.pos = wider(d.pos, d.room * 3);
      d.data = wider(d.data, d.room * 4);
      d.kind = wider(d.kind, d.room);
      // Never more than three corners for each point.
      d.index = wider(d.index, d.room * 3);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
      g.setAttribute('data', new THREE.BufferAttribute(d.data, 4));
      g.setAttribute('kind', new THREE.BufferAttribute(d.kind, 1));
      g.setIndex(new THREE.BufferAttribute(d.index, 1));
      d.geometry?.dispose();
      d.geometry = g;
      const mesh = new THREE.Mesh(g, this.markMaterial);
      mesh.frustumCulled = false;
      this.markPass.scene.clear();
      this.markPass.scene.add(mesh);
    }
    const [points, corners, first] = [d.points, d.corners, d.marks];
    for (const m of fresh) {
      const pts = 'points' in m ? m.points : [m.at];
      const r = 'radius' in m ? m.radius * 3.7 : 3;
      this.spots.push({ x0: Math.min(...pts.map((p) => p.x)) - r, y0: Math.min(...pts.map((p) => p.y)) - r, x1: Math.max(...pts.map((p) => p.x)) + r, y1: Math.max(...pts.map((p) => p.y)) + r, hole: m.kind === 'crater' || m.kind === 'burn' || m.kind === 'scorch' });
    }
    const put = (x: number, y: number, a: number, b: number, c: number, e: number, k: number): number => {
      const i = d.points++;
      d.pos[i * 3] = x;
      d.pos[i * 3 + 1] = y;
      d.data[i * 4] = a;
      d.data[i * 4 + 1] = b;
      d.data[i * 4 + 2] = c;
      d.data[i * 4 + 3] = e;
      d.kind[i] = k;
      return i;
    };
    const face = (a: number, b: number, c: number): void => { d.index[d.corners++] = a; d.index[d.corners++] = b; d.index[d.corners++] = c; };
    fresh.forEach((m, i) => {
      const n = first + i;
      if ('at' in m) {
        const k = m.kind === 'crater' ? 0 : m.kind === 'burn' ? 1 : m.kind === 'scorch' ? 6 : 2;
        const r = m.radius * (k === 0 ? 3.7 : k === 6 ? 1.8 : 1.3);
        const seed = (n * 0.618 + m.at.x * 0.13) % 1;
        const [a, b, c, e] = [[-r, -r], [r, -r], [r, r], [-r, r]].map(([x, y]) => put(m.at.x + x!, m.at.y + y!, x!, y!, m.radius, Math.abs(seed), k)) as [number, number, number, number];
        face(a, b, c);
        face(a, c, e);
        return;
      }
      const reach = m.kind === 'path' ? m.width * 1.25 : m.kind !== 'tracks' ? m.width * 0.9 : m.gauge / 2 + m.width;
      const z = m.kind !== 'tracks' ? m.width / 2 : Math.round((m.gauge / 2) * 100) + clamp(m.width / 2, 0.01, 0.49);
      const k = m.kind === 'path' ? 3 : m.kind === 'trod' ? 5 : m.kind === 'steps' ? (m.crawl ? 8 : 7) : 4;
      let along = 0;
      const total = m.kind === 'path' ? m.points.reduce((sum, p, i) => sum + (i ? Math.hypot(p.x - m.points[i - 1]!.x, p.y - m.points[i - 1]!.y) : 0), 0) : 0;
      const run = Math.min(12, total * 0.45);
      let last: [number, number] | null = null;
      m.points.forEach((p, i) => {
        const a = m.points[Math.max(0, i - 1)]!;
        const b = m.points[Math.min(m.points.length - 1, i + 1)]!;
        const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const nx = -(b.y - a.y) / l;
        const ny = (b.x - a.x) / l;
        if (i) along += Math.hypot(p.x - m.points[i - 1]!.x, p.y - m.points[i - 1]!.y);
        const fade = m.kind !== 'path' ? 1 : i === 0 ? Number(m.ends?.[0] === 'met') : i === m.points.length - 1 ? Number(m.ends?.[1] === 'met')
          : Math.min(m.ends?.[0] === 'loose' ? along / run : 1, m.ends?.[1] === 'loose' ? (total - along) / run : 1, 1);
        const now: [number, number] = [
          put(p.x + nx * reach, p.y + ny * reach, reach, along, z, m.strength * fade, k),
          put(p.x - nx * reach, p.y - ny * reach, -reach, along, z, m.strength * fade, k),
        ];
        if (last) { face(last[0], last[1], now[1]); face(last[0], now[1], now[0]); }
        last = now;
      });
    });
    d.marks = this.marks.length;
    d.geometry.setDrawRange(0, d.corners);
    for (const [a, from, to] of [[d.geometry.getAttribute('position'), points * 3, d.points * 3], [d.geometry.getAttribute('data'), points * 4, d.points * 4], [d.geometry.getAttribute('kind'), points, d.points], [d.geometry.index!, corners, d.corners]] as [THREE.BufferAttribute, number, number][]) {
      a.addUpdateRange(from, to - from);
      a.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const t of [...this.lines, this.marksTarget, this.whole.target, this.near.target, this.last.target, this.rough.target]) t.dispose();
    this.painter.dispose();
  }
}

/** Ground worn by people and cattle: gates, doors, and the ways between them. */
function dailyLife(map: BattleMap): Mark[] {
  const marks: Mark[] = [];
  const at = (points: Vec2[], along: number) => {
    const p = slice(points, Math.max(0, along - 0.5), along + 0.5);
    const a = p[0] ?? points[0]!;
    const b = p[p.length - 1] ?? a;
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, nx: -(b.y - a.y) / l, ny: (b.x - a.x) / l };
  };
  for (const line of map.lines) {
    for (const g of line.gaps) {
      // Openings torn by shells or men have no worn way through them.
      if (g.kind !== 'gate') continue;
      const p = at(line.points, (g.from + g.to) / 2);
      const wide = g.to - g.from;
      marks.push({ kind: 'bare', at: { x: p.x, y: p.y }, radius: Math.max(1.8, wide * 0.62) });
      const bend = ((p.x * 7.3 + p.y * 3.1) % 1) - 0.5;
      const pts = [-13, -9, -5, -2, 0, 2, 5, 9, 13].map((t) => ({ x: p.x + p.nx * t - p.ny * bend * t * t * 0.045, y: p.y + p.ny * t + p.nx * bend * t * t * 0.045 }));
      marks.push({ kind: 'path', points: pts, width: Math.min(wide, 3), strength: 0.42 });
    }
  }
  for (const b of map.buildings) {
    for (const o of b.openings) {
      if (o.kind !== 'door' || o.storey > 0) continue;
      const p = b.outline[o.edge];
      const q = b.outline[(o.edge + 1) % b.outline.length];
      if (!p || !q) continue;
      const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const out = { x: (q.y - p.y) / l, y: -(q.x - p.x) / l };
      const d = { x: p.x + ((q.x - p.x) / l) * o.at, y: p.y + ((q.y - p.y) / l) * o.at };
      marks.push({ kind: 'bare', at: { x: d.x + out.x * 1.4, y: d.y + out.y * 1.4 }, radius: 2.6 });
      marks.push({ kind: 'path', points: [0.2, 2, 4, 7].map((t) => ({ x: d.x + out.x * t, y: d.y + out.y * t })), width: 1.6, strength: 0.9 });
    }
  }
  return marks;
}
