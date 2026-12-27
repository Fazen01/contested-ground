import * as THREE from 'three';
import type { BattleMap, LineFeature, Vec2 } from '../../shared/index.ts';
import { SURFACES, clamp } from '../../shared/index.ts';
import { lineLength } from '../core/height.ts';
import type { Env } from '../core/light.ts';
import { NOISE_GLSL } from '../core/noise.ts';
import { findFields } from './fields.ts';
import type { Field } from './fields.ts';
import { SURFACES_GLSL } from './surfaces.ts';

/** How far around a line its influence is written, in metres. */
const REACH = 12;
const TILE = 512;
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
  | { kind: 'bare'; at: Vec2; radius: number }
  | { kind: 'path'; points: Vec2[]; width: number; strength: number }
  /** Corn and long grass trodden down by men who walked through. */
  | { kind: 'trod'; points: Vec2[]; width: number; strength: number }
  | { kind: 'tracks'; points: Vec2[]; width: number; gauge: number; strength: number };

interface Strip { points: Vec2[]; half: number; value: number }

/** Distance to the nearest line, drawn as tents: the depth test keeps the closest one. */
function tents(strips: Strip[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const data: number[] = [];
  const index: number[] = [];
  // Compared by distance to the EDGE of the line, so that a wide road wins over a narrow track inside its own width.
  const put = (x: number, y: number, d: number, along: number, s: Strip): number => {
    pos.push(x, y, d - s.half + 6);
    data.push(d, along, s.half, s.value);
    return pos.length / 3 - 1;
  };
  for (const s of strips) {
    let along = 0;
    for (let i = 0; i < s.points.length; i++) {
      const p = s.points[i]!;
      const apex = put(p.x, p.y, 0, along, s);
      let last = -1;
      for (let k = 0; k <= 20; k++) {
        const a = (k / 20) * Math.PI * 2;
        const v = put(p.x + (Math.cos(a) * REACH) / Math.cos(Math.PI / 20), p.y + (Math.sin(a) * REACH) / Math.cos(Math.PI / 20), REACH, along, s);
        if (last >= 0) index.push(apex, last, v);
        last = v;
      }
      const q = s.points[i + 1];
      if (!q) continue;
      const length = Math.hypot(q.x - p.x, q.y - p.y);
      if (length < 1e-6) continue;
      const nx = (-(q.y - p.y) / length) * REACH;
      const ny = ((q.x - p.x) / length) * REACH;
      const a0 = put(p.x, p.y, 0, along, s);
      const b0 = put(q.x, q.y, 0, along + length, s);
      for (const side of [1, -1]) {
        const a1 = put(p.x + nx * side, p.y + ny * side, REACH, along, s);
        const b1 = put(q.x + nx * side, q.y + ny * side, REACH, along + length, s);
        index.push(a0, b0, b1, a0, b1, a1);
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

/** The parts of a line between its openings. */
export function solidParts(line: LineFeature): { points: Vec2[]; from: number }[] {
  const total = lineLength(line.points);
  const cuts = [...line.gaps].sort((a, b) => a.from - b.from);
  const parts: { points: Vec2[]; from: number }[] = [];
  let from = 0;
  for (const g of [...cuts, { from: total, to: total }]) {
    if (g.from - from > 0.2) parts.push({ points: slice(line.points, from, g.from), from });
    from = Math.max(from, g.to);
  }
  return parts;
}
export function slice(points: Vec2[], from: number, to: number): Vec2[] {
  const out: Vec2[] = [];
  let along = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l > 1e-6 && along + l > from && along < to) {
      const t0 = Math.max(0, (from - along) / l);
      const t1 = Math.min(1, (to - along) / l);
      if (!out.length) out.push({ x: a.x + (b.x - a.x) * t0, y: a.y + (b.y - a.y) * t0 });
      out.push({ x: a.x + (b.x - a.x) * t1, y: a.y + (b.y - a.y) * t1 });
    }
    along += l;
  }
  return out;
}

const FLAT_VERTEX = /* glsl */ `
uniform vec4 uTile;
in vec4 data;
out vec4 vData;
out vec2 vP;
void main() {
  vData = data;
  vP = position.xy;
  gl_Position = vec4((position.xy - uTile.xy) / uTile.zw * 2.0 - 1.0, position.z / ${(REACH + 7).toFixed(1)} * 2.0 - 1.0, 1.0);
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
uniform float uTexel;
in vec4 vData;
in vec2 vP;
flat in int vKind;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
void main() {
  o0 = vec4(0.0); o1 = vec4(0.0);
  float wob = gnoise(vP * 1.3) * 0.5 + gnoise(vP * 4.1) * 0.25;
  if (vKind <= 2) {
    vec2 d = vData.xy; float r = length(d), size = vData.z, seed = vData.w;
    float a = atan(d.y, d.x);
    float ray = noise(vec2(a * 7.0 + seed * 40.0, seed * 9.0)) * 0.6 + noise(vec2(a * 17.0 + seed * 70.0, r)) * 0.4;
    float q = r / size + wob * 0.13;
    if (vKind == 0) {
      o0.r = max(0.0, 1.0 - q * q * 1.02) * size * 0.42;
      o0.g = max(1.0 - smoothstep(0.95, 1.35 + ray * 1.5, q), 0.0);
      // Fresh and old holes: some are burnt black, some are half grown over.
      float fresh = fract(seed * 7.7);
      o0.g *= 0.62 + 0.38 * fresh;
      o0.b = (max(0.0, 1.0 - q * (1.05 + ray * 0.5)) * 0.6 + (1.0 - smoothstep(0.9, 1.6 + ray * 1.9, q)) * 0.2) * fresh * fresh;
      o1.r = exp(-pow((q - 1.12) / 0.2, 2.0)) * size * 0.13 * (0.6 + ray * 0.8);
    } else if (vKind == 1) {
      o0.b = 1.0 - smoothstep(0.35, 0.7 + ray * 0.45, q);
      o0.g = (1.0 - smoothstep(0.3, 0.8, q)) * 0.5;
      o1.b = 1.0 - smoothstep(0.5, 0.9, q);
    } else {
      o0.a = (1.0 - smoothstep(0.25, 1.0, q)) * 0.95;
    }
  } else if (vKind == 3) {
    float lat = abs(vData.x), hw = vData.z;
    float path = 1.0 - smoothstep(hw * 0.25, hw, lat + wob * hw * 0.55);
    o0.a = path * vData.w * (0.8 + wob * 0.5);
    o1.b = path * vData.w * 0.7;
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
    o0.a = belt * vData.w * clamp(0.62 + wob * 1.1, 0.0, 1.0);
    o1.b = belt;
  }
}`;

const PAINT_FRAGMENT = /* glsl */ `
precision highp float;
precision highp int;
${NOISE_GLSL}
${SURFACES_GLSL}
uniform sampler2D uCells, uRoad, uCut, uBank, uMark0, uMark1;
uniform vec2 uSize;
uniform float uWinter;
in vec2 vP;
layout(location = 0) out vec4 oCol;
layout(location = 1) out vec4 oHgt;

Mat blend(Mat a, Mat b, float k) { return Mat(mix(a.c, b.c, k), mix(a.h, b.h, k), mix(a.g, b.g, k)); }

void main() {
  vec2 p = vP;
  ivec2 px = ivec2(gl_FragCoord.xy);
  gBig = fbm(p / 47.0, 3); gMid = fbm(p / 12.0 + 31.0, 3); gSm = gnoise(p / 2.7 + 7.0); gFine = gnoise(p / 0.55 + 90.0);
  vec4 road = texelFetch(uRoad, px, 0), cut = texelFetch(uCut, px, 0), bank = texelFetch(uBank, px, 0);
  road.w -= 1.0; cut.w -= 1.0; bank.w -= 1.0;
  vec4 m0 = texelFetch(uMark0, px, 0), m1 = texelFetch(uMark1, px, 0);
  bool onRoad = road.x < road.z + 2.6;

  // Which surfaces meet here. Borders are bent by noise so that no straight squares show.
  vec2 g = clamp(p + vec2(gnoise(p / 1.9), gnoise(p / 1.9 + 50.0)) * 0.6 + vec2(gnoise(p / 0.6 + 9.0), gnoise(p / 0.6 + 70.0)) * 0.2, vec2(0.51), uSize - 0.51);
  vec2 b = floor(g), f = g - b;
  vec2 w0 = 0.5 * (1.0 - f) * (1.0 - f), w2 = 0.5 * f * f, w1 = 1.0 - w0 - w2;
  int code[4]; float wgt[4]; float top[4]; vec4 par[4]; int n = 0;
  vec4 middle = texelFetch(uCells, ivec2(b), 0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    float w = (i < 0 ? w0.x : i > 0 ? w2.x : w1.x) * (j < 0 ? w0.y : j > 0 ? w2.y : w1.y);
    vec4 c = texelFetch(uCells, clamp(ivec2(b) + ivec2(i, j), ivec2(0), ivec2(uSize) - 1), 0);
    int k = int(c.r * 255.0 + 0.5);
    if (onRoad && k >= 2 && k <= 4) continue;
    int at = -1;
    for (int q = 0; q < n; q++) if (code[q] == k) at = q;
    if (at < 0) { if (n == 4) continue; at = n++; code[at] = k; wgt[at] = 0.0; top[at] = 0.0; }
    wgt[at] += w;
    if (w > top[at]) { top[at] = w; par[at] = c; }
  }
  Mat m;
  if (n == 0) { m = grass(p, middle, 0.0); }
  else {
    float sum = 0.0, best = 0.0;
    for (int q = 0; q < n; q++) best = max(best, wgt[q]);
    m = Mat(vec3(0.0), 0.0, 0.0);
    for (int q = 0; q < n; q++) {
      // Grass runs into long grass gradually, a field of corn ends sharply.
      bool soft = code[q] <= 1 || code[q] == 7 || code[q] == 8;
      float w = smoothstep(best * (soft ? 0.12 : 0.55), best, wgt[q] * (1.0 + gFine * 0.25 + (soft ? gSm * 0.5 : 0.0)));
      if (w <= 0.01) continue;
      Mat s = surface(code[q], p, par[q]);
      w *= 0.4 + s.h;
      m.c += s.c * w; m.h += s.h * w; m.g += s.g * w; sum += w;
    }
    m.c /= sum; m.h /= sum; m.g /= sum;
  }
  float crop = m.h;

  // Paths worn by feet, and crops pressed flat.
  float press = clamp(m1.b, 0.0, 1.0);
  m.h = mix(m.h, min(m.h, 0.10 + gFine * 0.05), press);
  m.c = mix(m.c, m.c * (0.80 + gFine * 0.16) + K(168.0, 152.0, 108.0) * 0.06, press * smoothstep(0.2, 0.5, crop));

  // Along hedges, walls and fences: nettles and long grass, leaf litter below.
  if (bank.w > 0.5) {
    float e = bank.x - bank.z;
    int kind = int(bank.w + 0.5);
    float wide = kind == 1 ? 1.7 : kind == 2 ? 1.1 : 0.6;
    float verge = 1.0 - smoothstep(0.1, wide, e + gSm * 0.5 + gFine * 0.3);
    Mat r = meadow(p, middle);
    r.c = mix(r.c * vec3(0.86, 0.95, 0.78), K(70.0, 84.0, 41.0), 0.45 + gSm * 0.4);
    float patch0 = kind <= 2 ? 1.0 : smoothstep(-0.25, 0.2, gMid + gSm * 0.5);
    m = blend(m, r, verge * patch0 * (kind <= 2 ? 0.92 : 0.75) * (1.0 - uWinter * 0.8));
    if (kind <= 2) {
      float core = 1.0 - smoothstep(-0.55, 0.3, e + gFine * 0.3);
      Mat s = forest(p, middle);
      s.c *= vec3(0.86, 0.82, 0.74);
      m = blend(m, s, core);
    }
  }

  if (onRoad) {
    float hw = road.z;
    int kind = int(floor(road.w));
    float traffic = fract(road.w) / 0.95;
    float ragged = gSm * 0.24 + gFine * 0.2;
    float mask = 1.0 - smoothstep(hw - 0.2, hw + 0.4, road.x + ragged);
    float dust = (1.0 - smoothstep(hw, hw + 2.2, road.x + ragged * 2.0)) * 0.42;
    m.c = mix(m.c, K(152.0, 138.0, 102.0), dust * (0.4 + traffic * 0.6));
    m.h *= 1.0 - dust;
    if (mask > 0.0) {
      Mat r;
      if (kind == 3) r = paved(p, middle, road.x, road.y, hw);
      else r = dirt(p, middle, road.x, road.y, hw, kind == 4 ? traffic * 0.4 : 0.35 + traffic * 0.65);
      if (kind == 4) {
        Mat gr = grass(p, middle, 0.0);
        float rutAt = clamp(hw * 0.52, 0.72, 0.95);
        float worn = max(exp(-sq((road.x - rutAt) / (0.26 + traffic * 0.3))), traffic * 0.7);
        r = blend(gr, r, clamp(worn + gFine * 0.3 + gSm * 0.15, 0.0, 1.0));
      }
      if (uWinter > 0.0) { Mat s = snow(p, 0.2); float rut = exp(-sq((road.x - 0.85) / 0.3)); r = blend(r, s, uWinter * (0.72 - rut * 0.6 - traffic * 0.4 + gSm * 0.3)); }
      m = blend(m, r, mask);
    }
  }

  if (cut.w > 0.5) {
    float hw = cut.z, d = cut.x;
    int kind = int(floor(cut.w / 8.0));
    float deep = cut.w - float(kind) * 8.0;
    float q = (d + gFine * 0.12 + gSm * 0.1) / hw;
    if (kind == 1) {
      float v = 1.0 - smoothstep(0.05, 1.0, q);
      Mat r = meadow(p, middle); r.c *= vec3(0.78, 0.88, 0.66); r.h *= 0.6;
      Mat w = mud(p, middle);
      r = blend(r, w, 1.0 - smoothstep(0.1, 0.4, q));
      m = blend(m, r, 1.0 - smoothstep(0.7, 1.35, q));
      m.h -= deep * v;
    } else if (kind == 2) {
      float floorAt = 0.62;
      float v = 1.0 - smoothstep(floorAt, 1.0, q);
      Mat side = forest(p, middle);
      side.c = mix(side.c, K(74.0, 88.0, 44.0), smoothstep(-0.2, 0.3, gSm + gFine * 0.5) * 0.7);
      Mat lane = dirt(p, middle, d, cut.y, hw * floorAt, 0.3);
      lane.c *= 0.9;
      Mat r = blend(lane, side, smoothstep(floorAt - 0.08, floorAt + 0.05, q));
      m = blend(m, r, 1.0 - smoothstep(0.95, 1.25, q));
      m.h -= deep * v;
    } else if (kind == 3) {
      float v = 1.0 - smoothstep(0.55, 1.0, q);
      Mat r = mud(p, middle); r.g = min(r.g, 0.5);
      r = blend(r, meadow(p, middle), smoothstep(0.7, 1.05, q + gSm * 0.2));
      Mat w = water(p, clamp(deep * 0.7, 0.2, 1.0));
      m = blend(m, r, 1.0 - smoothstep(1.0, 1.5, q));
      m.h -= deep * v * 0.8;
      m = blend(m, Mat(w.c, -deep * 0.7, 1.0), 1.0 - smoothstep(0.58, 0.68, q));
    } else if (kind == 4) {
      Mat e = soil(p, 0.1 + gMid * 0.2);
      e.c *= 1.08;
      float spoil = (1.0 - smoothstep(hw + 0.5, hw + 1.35, d + gSm * 0.4 + gFine * 0.2)) * smoothstep(hw - 0.05, hw + 0.1, d);
      m = blend(m, e, 1.0 - smoothstep(hw + 0.6, hw + 1.5, d + gSm * 0.45 + gFine * 0.25));
      m.h += spoil * 0.34;
      float in1 = 1.0 - smoothstep(hw - 0.08, hw + 0.06, d + gFine * 0.04);
      Mat fl = soil(p, 0.95);
      m = blend(m, fl, in1);
      m.h -= deep * in1;
    } else {
      Mat bal = stones(p, 0.11, K(138.0, 130.0, 118.0), K(112.0, 104.0, 94.0), K(92.0, 82.0, 70.0));
      float bed = 1.0 - smoothstep(1.55, 2.1, d + gFine * 0.2);
      m = blend(m, bal, bed);
      m.h += bed * 0.3;
      float tie = smoothstep(0.38, 0.30, abs(fract(cut.y / 0.62) - 0.5)) * step(d, 1.28) * vis(0.24);
      m.c = mix(m.c, K(84.0, 68.0, 52.0) * (1.0 + gFine * 0.2), tie * 0.9); m.h += tie * 0.05;
      float rail = 1.0 - smoothstep(0.03, 0.055 + uTexel * 0.5, abs(d - 0.74));
      m.c = mix(m.c, K(150.0, 138.0, 126.0), rail); m.h += rail * 0.14; m.g = mix(m.g, 0.6, rail);
    }
  }

  // Marks of the battle and of daily life.
  float wear = clamp(m0.a, 0.0, 1.0);
  if (wear > 0.0) {
    Mat e = soil(p, 0.12 + gMid * 0.3 + m1.g * 0.35);
    e.c = mix(e.c, K(161.0, 143.0, 107.0), 0.45);
    float k = smoothstep(0.12, 0.72, wear + gFine * 0.18 + gSm * 0.08);
    m = blend(m, e, k * 0.86 * (1.0 - m.g * 0.5));
    m.h -= wear * 0.035;
  }
  m.h -= m1.g * 0.05;
  m.c *= 1.0 - m1.g * 0.34;
  if (m0.g > 0.0 || m0.r > 0.0) {
    // Thrown-up subsoil is pale and dry, only the bottom stays damp.
    Mat e = soil(p, clamp(0.02 + m0.r * 0.55 + gMid * 0.2, 0.0, 1.0));
    e.c = mix(e.c, K(158.0, 143.0, 114.0) * (1.0 + gFine * 0.1), 0.42 * (1.0 - clamp(m0.r * 1.6, 0.0, 1.0)));
    vec4 t = cells(p * 3.1, 1.0);
    e.h += (1.0 - smoothstep(0.1, 0.5, t.x)) * 0.08 * t.z;
    float k = clamp(m0.g * 1.25 + gFine * 0.3 * step(0.05, m0.g), 0.0, 1.0);
    m = blend(m, e, k);
  }
  m.h += m1.r - m0.r;
  float burn = clamp(m0.b + gFine * 0.12 * step(0.02, m0.b), 0.0, 1.0);
  m.c = mix(m.c, K(46.0, 42.0, 37.0) * (1.0 + gFine * 0.3), burn * 0.8);
  m.h *= 1.0 - burn * 0.5 * step(0.2, m.h);

  oCol = vec4(sqrt(clamp(m.c, 0.0, 1.0)), clamp(m.g, 0.0, 1.0));
  oHgt = vec4(m.h, 0.0, 0.0, 1.0);
}`;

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
  vec4 col = texelFetch(uCol, px, 0);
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
  float dark = 0.0, t = 1.0;
  for (int i = 0; i < 20; i++) {
    t += max(1.0, t * 0.22);
    if (t > ${RIM - 1}.0) break;
    float ray = h + 0.012 + t * uTexel * rise;
    dark = max(dark, (H(px + ivec2(s * t)) - ray) / (0.02 + t * uTexel * 0.09));
  }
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
  slots: { i: number; j: number; state: 'empty' | 'stale' | 'ready'; since: number }[] = [];
  texel = 1;
  constructor(tiles: number, mipmaps: boolean) {
    this.tiles = tiles;
    this.target = new THREE.WebGLRenderTarget(tiles * TILE, tiles * TILE, {
      count: 2, format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: false,
      minFilter: mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false,
      wrapS: mipmaps ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping, wrapT: mipmaps ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping,
    });
    for (const t of this.target.textures) t.anisotropy = mipmaps ? 4 : 2;
    for (let k = 0; k < tiles * tiles; k++) this.slots.push({ i: 1e6, j: 1e6, state: 'empty', since: 0 });
  }
}

export class GroundBake {
  readonly whole: Sheet;
  readonly near: Sheet;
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
  private paintTarget: THREE.WebGLRenderTarget;
  private linePasses: Pass[];
  private markMaterial: THREE.ShaderMaterial;
  private markPass: Pass;
  private paint: { pass: Pass; material: THREE.ShaderMaterial };
  private relief: { pass: Pass; material: THREE.ShaderMaterial };
  private tile = { value: new THREE.Vector4() };
  private texel = { value: 0.1 };
  private offset = { value: new THREE.Vector2() };
  private state: THREE.DataTexture;
  private bakedSun = new THREE.Vector3();
  private marks: Mark[] = [];
  private marksDirty = false;
  private clock = 0;
  private cuts: Strip[];
  private nearOn: boolean;

  constructor(map: BattleMap, env: Env, wholeTiles: number, nearTiles = 5) {
    // Without the near window everything is coarser and starts much faster: only for trying things out.
    this.nearOn = nearTiles > 0;
    nearTiles = Math.max(1, nearTiles);
    this.map = map;
    this.env = env;
    const { cells, fields, label } = findFields(map);
    this.fields = fields;
    this.label = label;
    this.span = Math.max(map.width, map.height) + MARGIN * 2;
    this.origin = { x: map.width / 2 - this.span / 2, y: map.height / 2 - this.span / 2 };
    this.whole = new Sheet(wholeTiles, true);
    this.whole.texel = this.span / (wholeTiles * TILE);
    this.near = new Sheet(nearTiles, false);
    this.near.texel = 0;

    const cellTexture = new THREE.DataTexture(cells, map.width, map.height, THREE.RGBAFormat, THREE.UnsignedByteType);
    cellTexture.needsUpdate = true;
    const g = map.ground;
    const ground = new THREE.DataTexture(new Float32Array(g.h), g.cols, g.rows, THREE.RedFormat, THREE.FloatType);
    ground.needsUpdate = true;

    const roads: Strip[] = (map.roads ?? []).map((r) => ({
      points: extend(r.points, map), half: r.width / 2,
      value: Math.max(2, SURFACES.indexOf(r.surface)) + clamp(r.traffic ?? 0.4, 0, 1) * 0.95,
    }));
    const cuts: Strip[] = [];
    const banks: Strip[] = [];
    for (const line of map.lines) {
      const cut = CUTS[line.kind];
      const bank = BANKS[line.kind];
      const whole = line.gaps.length ? solidParts(line).map((p) => p.points) : [line.points];
      for (const points of whole) {
        const s = { points: line.gaps.length ? points : extend(points, map), half: line.width / 2, value: 0 };
        if (cut) cuts.push({ ...s, value: cut * 8 + clamp(line.height, 0, 6) });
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
      glslVersion: THREE.GLSL3, uniforms: { uTile: this.tile, uTexel: this.texel }, vertexShader: `precision highp float;${MARK_VERTEX}`,
      fragmentShader: MARK_FRAGMENT, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
    this.markPass = new Pass();

    this.paintTarget = floats(2, false);
    const quadVertex = `precision highp float; uniform vec4 uTile; out vec2 vP;
      void main() { vP = uTile.xy + uv * uTile.zw; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
    const paint = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: quadVertex, fragmentShader: PAINT_FRAGMENT, depthTest: false, depthWrite: false,
      uniforms: {
        uTile: this.tile, uTexel: this.texel, uCells: { value: cellTexture }, uSize: { value: new THREE.Vector2(map.width, map.height) },
        uRoad: { value: this.lines[0]!.texture }, uCut: { value: this.lines[1]!.texture }, uBank: { value: this.lines[2]!.texture },
        uMark0: { value: this.marksTarget.textures[0] }, uMark1: { value: this.marksTarget.textures[1] },
        uWinter: { value: map.season === 'winter' ? 1 : map.season === 'thaw' ? 0.4 : 0 },
      },
    });
    this.paint = { material: paint, pass: new Pass(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), paint)) };
    // The relief step draws only the middle of the tile, straight into its place on the sheet.
    this.relief = (() => {
      const material = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
        vertexShader: `precision highp float; uniform vec4 uTile; out vec2 vP; const float k = ${(TILE / FULL).toFixed(9)};
          void main() { vP = uTile.xy + uTile.zw * (0.5 + (uv - 0.5) * k); gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        fragmentShader: RELIEF_FRAGMENT,
        uniforms: {
          uTile: this.tile, uTexel: this.texel, uOffset: this.offset, uSunDir: env.uPaintSun,
          uCol: { value: this.paintTarget.textures[0] }, uHgt: { value: this.paintTarget.textures[1] }, uGround: { value: ground },
          uGrid: { value: new THREE.Vector4(g.cell, g.cols, g.rows, 0) },
        },
      });
      return { material, pass: new Pass(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)) };
    })();

    this.state = new THREE.DataTexture(new Uint8Array(nearTiles * nearTiles * 4), nearTiles, nearTiles);
    this.state.needsUpdate = true;
    this.uniforms = {
      uWholeCol: { value: this.whole.target.textures[0] }, uWholeNrm: { value: this.whole.target.textures[1] },
      uNearCol: { value: this.near.target.textures[0] }, uNearNrm: { value: this.near.target.textures[1] },
      uNearState: { value: this.state },
      uWhole: { value: new THREE.Vector4(this.origin.x, this.origin.y, 1 / this.span, 0) },
      /** x = 1 / size of the near window in metres, y = 1 / tile size in metres, z = tiles per side, w = 0 when not used. */
      uNear: { value: new THREE.Vector4(1, 1, nearTiles, 0) },
    };
    this.marks.push(...dailyLife(map));
    this.marksDirty = true;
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
      const ox = sheet === this.whole ? this.origin.x : 0;
      const oy = sheet === this.whole ? this.origin.y : 0;
      for (const s of sheet.slots) {
        if (s.state === 'ready' && ox + s.i * size < x1 && ox + (s.i + 1) * size > x0 && oy + s.j * size < y1 && oy + (s.j + 1) * size > y0) s.state = 'stale';
      }
    }
  }

  addMarks(marks: Mark[]): void {
    if (!marks.length) return;
    this.marks.push(...marks);
    this.marksDirty = true;
    for (const m of marks) {
      const pts = 'points' in m ? m.points : [m.at];
      const pad = 'radius' in m ? m.radius * 3 : 3;
      this.touch(Math.min(...pts.map((p) => p.x)) - pad, Math.min(...pts.map((p) => p.y)) - pad, Math.max(...pts.map((p) => p.x)) + pad, Math.max(...pts.map((p) => p.y)) + pad);
    }
  }

  /**
   * Keeps both pictures fresh. Box = visible ground, metresPerPixel = how fine the screen is. Draws at most the given number of tiles, or everything that shows.
   * Returns the number of tiles still missing.
   */
  update(renderer: THREE.WebGLRenderer, box: { x0: number; y0: number; x1: number; y1: number }, metresPerPixel: number, budget: number | 'all', dt: number): number {
    this.clock += dt;
    if (this.marksDirty) this.buildMarks();
    if (this.bakedSun.angleTo(this.env.uPaintSun.value) > 0.035) {
      this.bakedSun.copy(this.env.uPaintSun.value);
      for (const s of [...this.whole.slots, ...this.near.slots]) if (s.state === 'ready') s.state = 'stale';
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
        this.near.texel = texel;
        for (const s of this.near.slots) s.state = 'empty';
      }
      const size = texel * TILE;
      for (let j = Math.floor(box.y0 / size); j <= Math.floor(box.y1 / size); j++) {
        for (let i = Math.floor(box.x0 / size); i <= Math.floor(box.x1 / size); i++) {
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
    jobs.sort((a, b) => a.rank - b.rank);
    const now = budget === 'all' ? jobs.filter((q) => (useNear ? q.sheet === this.near : q.rank < 1000)) : jobs.slice(0, budget);
    if (now.length) {
      const old = renderer.getRenderTarget();
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      const lastWhole = now.findLast((q) => q.sheet === this.whole);
      for (const job of now) this.draw(renderer, job.sheet, job.slot, job.i, job.j, job === lastWhole);
      renderer.autoClear = auto;
      renderer.setRenderTarget(old);
    }
    const data = this.state.image.data as Uint8Array;
    this.near.slots.forEach((s, k) => {
      data[k * 4] = ((s.i % 256) + 256) % 256;
      data[k * 4 + 1] = ((s.j % 256) + 256) % 256;
      data[k * 4 + 2] = s.state === 'empty' ? 0 : Math.round(clamp((this.clock - s.since) / 0.22, 0, 1) * 255);
    });
    this.state.needsUpdate = true;
    (this.uniforms['uNear']!.value as THREE.Vector4).set(1 / (texel * TILE * n), 1 / (texel * TILE), n, useNear ? 1 : 0);
    return jobs.length - now.length;
  }

  private draw(renderer: THREE.WebGLRenderer, sheet: Sheet, slot: number, i: number, j: number, finish: boolean): void {
    const t = sheet.texel;
    const ox = sheet === this.whole ? this.origin.x : 0;
    const oy = sheet === this.whole ? this.origin.y : 0;
    this.texel.value = t;
    this.tile.value.set(ox + (i * TILE - RIM) * t, oy + (j * TILE - RIM) * t, FULL * t, FULL * t);
    const clear = new THREE.Color();
    renderer.getClearColor(clear);
    const alpha = renderer.getClearAlpha();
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
    renderer.setRenderTarget(this.paintTarget);
    renderer.render(this.paint.pass.scene, this.camera);
    renderer.setClearColor(clear, alpha);
    const sx = (slot % sheet.tiles) * TILE;
    const sy = Math.floor(slot / sheet.tiles) * TILE;
    sheet.target.viewport.set(sx, sy, TILE, TILE);
    sheet.target.scissor.set(sx, sy, TILE, TILE);
    sheet.target.scissorTest = true;
    this.offset.value.set(sx, sy);
    const mip = sheet === this.whole && finish;
    for (const x of sheet.target.textures) x.generateMipmaps = mip;
    renderer.setRenderTarget(sheet.target);
    renderer.render(this.relief.pass.scene, this.camera);
    const s = sheet.slots[slot]!;
    if (s.state === 'empty') s.since = this.clock;
    Object.assign(s, { i, j, state: 'ready' });
  }

  private buildMarks(): void {
    this.marksDirty = false;
    const pos: number[] = [];
    const data: number[] = [];
    const kind: number[] = [];
    const index: number[] = [];
    const put = (x: number, y: number, a: number, b: number, c: number, d: number, k: number): number => {
      pos.push(x, y, 0);
      data.push(a, b, c, d);
      kind.push(k);
      return kind.length - 1;
    };
    this.marks.forEach((m, n) => {
      if ('at' in m) {
        const k = m.kind === 'crater' ? 0 : m.kind === 'burn' ? 1 : 2;
        const r = m.radius * (k === 0 ? 3 : 1.3);
        const seed = (n * 0.618 + m.at.x * 0.13) % 1;
        const [a, b, c, d] = [[-r, -r], [r, -r], [r, r], [-r, r]].map(([x, y]) => put(m.at.x + x!, m.at.y + y!, x!, y!, m.radius, Math.abs(seed), k)) as [number, number, number, number];
        index.push(a, b, c, a, c, d);
        return;
      }
      const reach = m.kind !== 'tracks' ? m.width * 0.9 : m.gauge / 2 + m.width;
      const z = m.kind !== 'tracks' ? m.width / 2 : Math.round((m.gauge / 2) * 100) + clamp(m.width / 2, 0.01, 0.49);
      const k = m.kind === 'path' ? 3 : m.kind === 'trod' ? 5 : 4;
      let along = 0;
      let last: [number, number] | null = null;
      m.points.forEach((p, i) => {
        const a = m.points[Math.max(0, i - 1)]!;
        const b = m.points[Math.min(m.points.length - 1, i + 1)]!;
        const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const nx = -(b.y - a.y) / l;
        const ny = (b.x - a.x) / l;
        if (i) along += Math.hypot(p.x - m.points[i - 1]!.x, p.y - m.points[i - 1]!.y);
        const fade = m.kind === 'path' && (i === 0 || i === m.points.length - 1) ? 0 : 1;
        const now: [number, number] = [
          put(p.x + nx * reach, p.y + ny * reach, reach, along, z, m.strength * fade, k),
          put(p.x - nx * reach, p.y - ny * reach, -reach, along, z, m.strength * fade, k),
        ];
        if (last) index.push(last[0], last[1], now[1], last[0], now[1], now[0]);
        last = now;
      });
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('data', new THREE.Float32BufferAttribute(data, 4));
    g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1));
    g.setIndex(index);
    for (const o of this.markPass.scene.children) (o as THREE.Mesh).geometry.dispose();
    const mesh = new THREE.Mesh(g, this.markMaterial);
    mesh.frustumCulled = false;
    this.markPass.scene.clear();
    this.markPass.scene.add(mesh);
  }

  dispose(): void {
    for (const t of [...this.lines, this.marksTarget, this.paintTarget, this.whole.target, this.near.target]) t.dispose();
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
