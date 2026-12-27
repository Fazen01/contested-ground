import * as THREE from 'three';
import type { BattleMap } from '../../shared/index.ts';
import { SURFACES } from '../../shared/index.ts';
import { NOISE_GLSL, folded, noiseUniforms } from '../core/noise.ts';
import { SHORE, STREWN, STRIP, TOWN, TUFTS, WORN } from './fields.ts';
import type { Looks } from './looks.ts';
import { LOOKS_GLSL, lookUniforms } from './looks.ts';
import { SURFACES_GLSL } from './surfaces.ts';

/**
 * Paints one tile of ground in many small steps instead of one enormous shader, because Chrome on Windows needs very long to prepare large
 * shaders. Only the steps that this map needs are prepared, and only those that this tile needs are drawn.
 *
 * 1. "Common" works out the shared noise and which surfaces meet at each point.
 * 2. One step per surface adds colour, height and gloss, by weight.
 * 3. "Settle" divides by the weights and presses down what was trodden.
 * 4. Layers lie on top: hedge banks, roads, ditches and trenches, worn ground, shell holes.
 */
const HEAD = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
${NOISE_GLSL}
${LOOKS_GLSL()}
${SURFACES_GLSL}
uniform sampler2D uNoise, uWho, uWho2;
uniform float uDust;
/** Everything green has withered in winter. */
vec3 season(vec3 c) {
  float l = dot(c, vec3(0.3, 0.6, 0.1));
  // The dust of fallen houses lies on every blade in town.
  if (uDust > 0.0) c = mix(c, l * vec3(1.42, 1.18, 0.84), uDust * smoothstep(0.0, 0.12, (c.g - max(c.r * 0.86, c.b * 1.12)) / max(l, 1e-3)));
  if (uWinter <= 0.0) return c;
  // Only what is greener than it is red or blue: snow, stone and earth keep their colour.
  float green = (c.g - max(c.r * 0.86, c.b * 1.12)) / max(l, 1e-3);
  c = mix(c, l * vec3(1.15, 0.99, 0.74), min(uWinter * 1.6, 0.96) * smoothstep(0.0, 0.12, green));
  // Straw has gone grey too, and frozen earth is dark: the black soil of the Ukraine.
  c = mix(c, l * vec3(1.12, 0.99, 0.80), min(uWinter, 0.7) * smoothstep(0.55, 0.95, (c.g - c.b) / max(l, 1e-3)));
  float warm = smoothstep(0.16, 0.42, (c.r - c.b) / max(l, 1e-3));
  return mix(c, l * vec3(1.13, 0.99, 0.83) * 0.52, min(uWinter * 1.2, 0.86) * warm);
}
in vec2 vP;
vec4 middle;
void begin(ivec2 px) {
  vec4 n = texelFetch(uNoise, px, 0);
  gBig = n.x; gMid = n.y; gSm = n.z; gFine = n.w;
}
/** Surface number and the character of its field, packed into one whole number. */
int unpack(float v, out vec4 field) {
  int i = int(v);
  field = vec4(0.0, float((i >> 5) & 127) / 127.0, float((i >> 12) & 63) / 63.0, float((i >> 18) & 63) / 63.0);
  return i & 31;
}
`;

const COMMON = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
${NOISE_GLSL}
uniform sampler2D uCells, uRoad;
uniform vec2 uSize;
uniform float uWinter;
in vec2 vP;
layout(location = 0) out vec4 oNoise;
layout(location = 1) out vec4 oWho;
layout(location = 2) out vec4 oWho2;
/** Grass runs into long grass gradually, a field of corn ends sharply. */
bool soft(int code) { return code <= 1 || code == 7 || code == 8 || code == 15 || code == 16 || code == 19 || code == ${TUFTS} || code == ${SHORE} || code == ${WORN} || code == ${STREWN}; }
float packUp(int code, vec4 c) { return float(code + (int(c.g * 127.0 + 0.5) << 5) + (int(c.b * 63.0 + 0.5) << 12) + (int(c.a * 63.0 + 0.5) << 18)); }
void main() {
  vec2 p = vP;
  oNoise = vec4(fbm(p / 47.0, 3), fbm(p / 12.0 + 31.0, 3), gnoise(p / 2.7 + 7.0), gnoise(p / 0.55 + 90.0));
  float gSm = oNoise.z, gFine = oNoise.w;
  vec4 road = texelFetch(uRoad, ivec2(gl_FragCoord.xy), 0);
  // On an airstrip a way is only a place where more wheels have rolled.
  bool onRoad = road.w > 1.5 && road.x < road.z + 2.6 && int(texelFetch(uCells, clamp(ivec2(floor(p)), ivec2(0), ivec2(uSize) - 1), 0).r * 255.0 + 0.5) != ${STRIP};
  // Borders are bent by noise so that no straight squares show.
  // Snow has no straight borders at all: the wind has laid it.
  vec2 wind = uWinter > 0.0 ? (gnoise2(p / 6.1 + 60.0) + gnoise2(p / 2.6 + 33.0) * 0.6) * 1.9 * smoothstep(-0.2, 2.6, road.w > 0.5 ? road.x - road.z : 9.0) : vec2(0.0);
  vec2 g = clamp(p + wind + gnoise2(p / 1.9) * 0.6 + gnoise2(p / 0.6 + 9.0) * 0.2, vec2(0.51), uSize - 0.51);
  vec2 b = floor(g), f = g - b;
  vec2 w0 = 0.5 * (1.0 - f) * (1.0 - f), w2 = 0.5 * f * f, w1 = 1.0 - w0 - w2;
  int code[5]; float wgt[5]; float top[5]; vec4 par[5]; int n = 0;
  for (int k = 0; k < 5; k++) { code[k] = 31; wgt[k] = 0.0; top[k] = 0.0; par[k] = vec4(0.0); }
  float paved = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    float w = (i < 0 ? w0.x : i > 0 ? w2.x : w1.x) * (j < 0 ? w0.y : j > 0 ? w2.y : w1.y);
    vec4 c = texelFetch(uCells, clamp(ivec2(b) + ivec2(i, j), ivec2(0), ivec2(uSize) - 1), 0);
    int k = int(c.r * 255.0 + 0.5);
    // The road itself is a layer of its own. Below it goes on what lies beside it, below a field track always short turf.
    if (onRoad && k >= 2 && k <= 4) { if (road.w < 5.0) { paved += w; continue; } k = 0; c.r = 0.0; }
    int at = code[0] == k ? 0 : code[1] == k ? 1 : code[2] == k ? 2 : code[3] == k ? 3 : code[4] == k ? 4 : -1;
    if (at < 0 && n < 5) { at = n; n++; }
    // Written out: Windows is slow at writing to a place in a list that is only known while drawing.
    if (at == 0) { code[0] = k; wgt[0] += w; if (w > top[0]) { top[0] = w; par[0] = c; } }
    else if (at == 1) { code[1] = k; wgt[1] += w; if (w > top[1]) { top[1] = w; par[1] = c; } }
    else if (at == 2) { code[2] = k; wgt[2] += w; if (w > top[2]) { top[2] = w; par[2] = c; } }
    else if (at == 3) { code[3] = k; wgt[3] += w; if (w > top[3]) { top[3] = w; par[3] = c; } }
    else if (at == 4) { code[4] = k; wgt[4] += w; if (w > top[4]) { top[4] = w; par[4] = c; } }
  }
  // Three can be painted on one spot. Snow always stays, since even a little of it shows, then what lies most here: whoever is dropped must not be missed.
  if (n > 3) {
    float gone = 0.0;
    bool snowy = false;
    for (int k = 0; k < 5; k++) if (code[k] == 15 || code[k] == 16) snowy = true;
    for (int k = 3; k < 5; k++) {
      float mine = wgt[k] + (code[k] == 15 || code[k] == 16 ? 2.0 : 0.0);
      float a0 = wgt[0] + (code[0] == 15 || code[0] == 16 ? 2.0 : 0.0), a1 = wgt[1] + (code[1] == 15 || code[1] == 16 ? 2.0 : 0.0), a2 = wgt[2] + (code[2] == 15 || code[2] == 16 ? 2.0 : 0.0);
      float least = min(a0, min(a1, a2));
      if (mine <= least) { gone = max(gone, wgt[k]); continue; }
      if (least < 2.0) gone = max(gone, least);
      if (a0 == least) { code[0] = code[k]; wgt[0] = wgt[k]; par[0] = par[k]; }
      else if (a1 == least) { code[1] = code[k]; wgt[1] = wgt[k]; par[1] = par[k]; }
      else { code[2] = code[k]; wgt[2] = wgt[k]; par[2] = par[k]; }
    }
    // The others give up as much as the largest one left out, or the ground would break off where two of them change places.
    if (!snowy) for (int k = 0; k < 3; k++) wgt[k] = max(wgt[k] - gone, 0.0) + 1e-3;
    n = 3;
  }
  // More road than the street itself needs: a square or a wide crossing.
  if (road.x > road.z + 0.2 && paved > 0.62) { par[0] = texelFetch(uCells, ivec2(b), 0); code[0] = int(par[0].r * 255.0 + 0.5); wgt[0] = 1.0; n = 1; }
  // Below a street lies the ground of the town, below a track short turf.
  if (n == 0) { code[0] = road.w >= 4.0 && road.w < 5.0 ? ${TOWN} : 0; wgt[0] = 1.0; par[0] = texelFetch(uCells, ivec2(b), 0); }
  float best = 0.0;
  // Long grass thins out into the meadow in tufts, not along a line.
  float tufts = gSm * 0.7 + gnoise(p / 1.15 + 13.0) * 0.75 + gFine * 0.45;
  float sharp[3];
  bool drifts = code[0] == 16 || code[1] == 16 || code[2] == 16;
  for (int k = 0; k < 3; k++) {
    // Snow is blown thin at its edges and lies in every furrow and between the tufts.
    float blown = drifts ? gSm * 0.4 : gnoise(p / 0.42 + 5.0) * 0.75 + gnoise(p / 1.3 + 15.0) * 0.9 + gSm * 0.5;
    if (n > 1) wgt[k] *= max(1.0 + (code[k] == 15 ? blown : code[k] == 16 ? gnoise(p / 2.3 + 25.0) * 0.5 : soft(code[k]) ? tufts * (code[k] == 1 || code[k] == ${TUFTS} || code[k] == ${SHORE} ? 0.9 : -0.3) : code[k] == 6 ? exp((gnoise(p / 2.9 + 51.0) * 1.1 + gnoise(p / 0.8 + 9.0) * 0.4) * 3.2) - 1.0 : gFine * 0.25), 0.02);
    best = max(best, wgt[k]);
  }
  for (int k = 0; k < 3; k++) {
    float w = drifts && code[k] >= 15 && code[k] <= 16 ? wgt[k] : smoothstep(best * (code[k] == 16 ? 0.02 : code[k] == 15 ? 0.03 : soft(code[k]) ? 0.34 : 0.55), best, wgt[k]);
    // Down to nothing without a jump: the smallest step in height shows as a line in low sun.
    sharp[k] = max(w - 0.01, 0.0) * 1.0101;
  }
  oWho = vec4(packUp(code[0], par[0]), sharp[0], packUp(code[1], par[1]), sharp[1]);
  // How clearly one surface rules here: 0 on the border between two, 1 well inside. Snow and deep snow are one and the same blanket.
  float second = max(min(wgt[0], wgt[1]), min(max(wgt[0], wgt[1]), wgt[2]));
  oWho2 = vec4(packUp(code[2], par[2]), sharp[2], n > 1 && !drifts ? (best - second) / max(wgt[0] + wgt[1] + wgt[2], 1e-3) : 1.0, 1.0);
}`;

/** Surfaces that differ from another one only by a number share its program. */
const TWINS: Record<number, number> = { 4: 2, 7: 0, 11: 10, 16: 15 };
/** How each surface is called. Same numbers as SURFACES, 22 = reeds, and from 28 on the grounds that only the look knows (fields.ts). */
const CALLS = [
  'grass(p, f, uCode == 7 ? 0.16 : 0.0)', 'meadow(p, f)', 'dirt(p, f, 0.8 + gSm * 0.6, p.x + p.y, 2.0, uCode == 2 ? 0.6 : 0.2)', 'square(p, f)', '',
  'ploughed(p, f)', 'wheat(p, f)', '', 'forest(p, f)', 'mud(p, f)', 'water(p, f, uCode == 11 ? 1.0 : 0.35 + gSm * 0.1)', '',
  'debris(p, f)', 'yard(p, f)', 'sand(p)', 'snow(p, uCode == 16 ? 1.0 : 0.0)', '', 'ice(p)', 'garden(p, f)', 'marsh(p, f)', 'stubble(p, f)',
  'rowCrop(p, f, 0.66, f.z > 0.5 ? K(82.0, 104.0, 52.0) : K(66.0, 92.0, 48.0), 0.34)', 'reeds(p, f)', '', 'jam(p, f)', 'strewn(p, f)', 'worn(p, f)', 'airstrip(p, f)',
  'tufty(p, f)', 'shore(p, f)', 'town(p, f)',
];
const surfaceStep = (code: number) => /* glsl */ `${HEAD}
uniform int uCode;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec4 who = texelFetch(uWho, px, 0), who2 = texelFetch(uWho2, px, 0), f, a, b, c;
  float w = 0.0;
  int k0 = unpack(who.x, a), k1 = unpack(who.z, b), k2 = unpack(who2.x, c);
  if (k0 == uCode) { w = who.y; f = a; } else if (k1 == uCode) { w = who.w; f = b; } else if (k2 == uCode) { w = who2.y; f = c; }
  if (w <= 0.0) discard;
  begin(px);
  vec2 p = vP;
  Mat s = ${CALLS[code] || CALLS[0]!};
  // Corn and grass lean outwards at the rim of a field instead of ending like a cliff.
  ${code === 1 ? '// Long grass thins out over a whole metre, or its shady side would look like a crack in the ground.\n  s.h *= mix(0.12, 1.0, smoothstep(0.0, 1.05, who2.z + gFine * 0.16 + gSm * 0.1));' : 's.h *= mix(0.30, 1.0, smoothstep(0.0, 0.62, who2.z + gFine * 0.12));'}
  w *= max(0.4 + s.h, 0.12);
  o0 = vec4(s.c * w, 0.0);
  o1 = vec4(s.h * w, s.g * w, 0.0, w);
}`;

/** Average colour and height of every surface, for the first seconds of a first start, while Windows is still preparing the programs. */
const PLAIN = /* glsl */ `${HEAD}
uniform vec4 uAverage[31];
uniform int uLate;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
void add(int k, float w) {
  if (w <= 0.0 || k > 30 || ((uLate >> k) & 1) == 0) return;
  vec4 s = uAverage[k];
  w *= max(0.4 + s.w, 0.12);
  o0 += vec4(s.rgb * (1.0 + gMid * 0.18 + gSm * 0.14 + gFine * 0.1) * w, 0.0);
  o1 += vec4((s.w + gSm * 0.02) * w, 0.05 * w, 0.0, w);
}
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec4 who = texelFetch(uWho, px, 0), who2 = texelFetch(uWho2, px, 0), f;
  begin(px);
  o0 = o1 = vec4(0.0);
  add(unpack(who.x, f), who.y); add(unpack(who.z, f), who.w); add(unpack(who2.x, f), who2.y);
}`;
const AVERAGES: [number, number, number, number][] = [
  [0.08, 0.10, 0.032, 0.01], [0.17, 0.17, 0.047, 0.29], [0.29, 0.21, 0.118, -0.03], [0.21, 0.18, 0.125, 0.05], [0.27, 0.20, 0.109, -0.02],
  [0.17, 0.13, 0.072, 0.05], [0.29, 0.25, 0.069, 1.02], [0.076, 0.096, 0.03, 0.01], [0.063, 0.074, 0.024, 0.16], [0.12, 0.09, 0.047, 0],
  [0.10, 0.09, 0.038, -0.2], [0.045, 0.05, 0.03, -0.42], [0.33, 0.27, 0.193, 0.08], [0.23, 0.19, 0.117, 0.01], [0.45, 0.38, 0.25, 0.03],
  [0.75, 0.79, 0.853, 0.11], [0.62, 0.70, 0.813, 0.41], [0.39, 0.44, 0.476, 0.05], [0.17, 0.145, 0.067, 0.15], [0.12, 0.14, 0.032, 0.34],
  [0.27, 0.23, 0.097, 0.07], [0.11, 0.11, 0.046, 0.19], [0.36, 0.29, 0.17, 1.3],
  [0.08, 0.10, 0.032, 0.01], [0.08, 0.10, 0.032, 0.01], [0.08, 0.10, 0.032, 0.01], [0.08, 0.10, 0.032, 0.01], [0.20, 0.155, 0.095, 0.0],
  [0.096, 0.114, 0.035, 0.07], [0.104, 0.097, 0.038, -0.03], [0.26, 0.22, 0.15, 0.03],
];
const SETTLE = /* glsl */ `${HEAD}
uniform sampler2D uSum0, uSum1, uMark0, uMark1;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  begin(px);
  vec4 a = texelFetch(uSum0, px, 0), b = texelFetch(uSum1, px, 0);
  float w = max(b.w, 1e-4);
  vec3 c = season(a.rgb / w);
  float h = b.x / w, g = b.y / w, crop = h;
  float press = clamp(texelFetch(uMark1, px, 0).b, 0.0, 1.0), burn = texelFetch(uMark0, px, 0).b;
  h = mix(h, min(h, 0.10 + gFine * 0.05), press);
  c = mix(c, c * (0.80 + gFine * 0.16) + K(168.0, 152.0, 108.0) * 0.06, press * smoothstep(0.2, 0.5, crop));
  h *= 1.0 - clamp(burn, 0.0, 1.0) * 0.5 * step(0.2, h);
  // Prints in the snow: hollows with blue shade in them.
  float foot = uWinter > 0.0 ? clamp(texelFetch(uMark1, px, 0).a, 0.0, 1.0) : 0.0;
  h -= foot * 0.13;
  c *= mix(vec3(1.0), vec3(0.70, 0.76, 0.86), foot);
  o0 = vec4(c, 1.0);
  o1 = vec4(h, g, 0.0, 1.0);
}`;

/** Layers write what they add, and in alpha how much of the ground below is covered. */
const LAYER = /* glsl */ `${HEAD}
uniform sampler2D uRoad, uCut, uBank, uMark0, uMark1;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
vec4 aC = vec4(0.0, 0.0, 0.0, 1.0), aH = vec4(0.0, 0.0, 0.0, 1.0);
void lay(Mat s, float k) { k = clamp(k, 0.0, 1.0); s.c = season(s.c); aC = vec4(aC.rgb * (1.0 - k) + s.c * k, aC.a * (1.0 - k)); aH = vec4(aH.xy * (1.0 - k) + vec2(s.h, s.g) * k, 0.0, aH.a * (1.0 - k)); }
void tone(vec3 c, float k) { k = clamp(k, 0.0, 1.0); aC = vec4(aC.rgb * (1.0 - k) + c * k, aC.a * (1.0 - k)); }
Mat blend(Mat a, Mat b, float k) { return Mat(mix(a.c, b.c, k), mix(a.h, b.h, k), mix(a.g, b.g, k)); }
void finish() { o0 = vec4(aC.rgb, 1.0 - aC.a); o1 = vec4(aH.xy, 0.0, 1.0 - aH.a); }
`;
const START = /* glsl */ `
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec2 p = vP;
`;
const FIELD = 'begin(px); unpack(texelFetch(uWho, px, 0).x, middle);';

const BANK = (winter: number) => `${LAYER}
void main() {${START}
  vec4 bank = texelFetch(uBank, px, 0);
  int kind = int(bank.w - 0.5);
  float e = bank.x - bank.z;
  if (kind < 1 || e > 2.8) discard;
  ${FIELD}
  float wide = kind == 1 ? 1.7 : kind == 2 ? 1.1 : 0.6;
  // The scythe went closer here than there, and corn has sown itself into the edge.
  float reach = 1.0 - smoothstep(0.1, wide, e + gSm * 0.5 + gFine * 0.3 + (kind <= 2 ? gnoise(p / 3.3 + 17.0) * 1.1 + gnoise(p / 1.2 + 6.0) * 0.45 : 0.0));
  // Nettles and long grass at the foot, leaf litter below the bushes.
  Mat r = verge(p, middle);
  r.c = season(r.c);
  // Along walls and fences only what the scythe does not reach, and it thins out softly.
  if (kind > 2) { r.c *= vec3(0.86, 0.95, 0.84); r.h *= 0.45; reach *= smoothstep(0.0, 0.5, reach + gFine * 0.25 + gnoise(p / 0.9 + 8.0) * 0.3); }
  float patch0 = kind <= 2 ? 1.0 : smoothstep(-0.25, 0.2, gMid + gSm * 0.5);
  lay(r, reach * patch0 * (kind <= 2 ? 0.92 : 0.75) * ${(1 - winter * 0.8).toFixed(3)});
  if (kind <= 2) {
    Mat s = forest(p, middle);
    s.c *= vec3(0.86, 0.82, 0.74);
    lay(s, 1.0 - smoothstep(-0.55, 0.3, e + gFine * 0.3));
  }
  finish();
}`;

/** Kind: 2 and 4 = earth, 3 = hard road. */
const ROAD = (hard: boolean, winter: number) => `${LAYER}
uniform sampler2D uCells;
uniform vec2 uSize;
void main() {${START}
  vec4 road = texelFetch(uRoad, px, 0);
  vec2 near = road.xy;
  road.w -= 1.0;
  int kind = int(floor(road.w));
  float hw = road.z;
  if (road.w < 0.5 || road.x > hw + 2.9 || ${hard ? 'kind != 3' : 'kind == 3'}) discard;
  ${FIELD}
  float traffic = fract(road.w) / 0.95;
  gOut = kind == 4 ? smoothstep(0.78, 0.94, traffic) : smoothstep(1.005, 1.04, traffic);
  traffic = min(traffic, 1.0);
  // A street in a town has kerbs and a pavement of slabs.
  // Villages in the Ukraine have neither. The places it asks are pushed about, or the change would come in squares of a metre.
  float town = 0.0;
  vec2 ask = gnoise2(p / 1.7 + 27.0) * 2.2 + gnoise2(p / 0.5 + 3.0) * 0.5;
  if (uWinter <= 0.0) for (int i = 0; i < 8; i++) {
    vec2 at = p + ask + vec2(cos(float(i) * 0.7854), sin(float(i) * 0.7854)) * (hw + 1.8);
    int k = int(texelFetch(uCells, clamp(ivec2(floor(at)), ivec2(0), ivec2(uSize) - 1), 0).r * 255.0 + 0.5);
    if (k == 12 || k == 13 || k == ${TOWN}) town += 0.125;
  }
  // Towards a paved square the street has no edge.
  vec4 who = texelFetch(uWho, px, 0), spare;
  float square = unpack(who.x, spare) == 3 || who.w > 0.0 && unpack(who.z, spare) == 3 ? 1.0 : 0.0;
  float built = smoothstep(0.2, 0.5, town);
  town = step(0.2, town);
  float ragged = gSm * 0.24 + gFine * 0.2;
  float mask = 1.0 - smoothstep(hw - 0.2, hw + 0.4, road.x + ragged);
  // Where the road leads nowhere it crumbles away over the last metres, the kerb first.
  bool dead = road.y < -12.0;
  float ending = 0.0;
  if (dead) {
    float beyond = road.y + 24.0;
    road.x = sqrt(max(road.x * road.x - beyond * beyond, 0.0));
    road.y = beyond;
    mask = (1.0 - smoothstep(hw - 0.2, hw + 0.4, road.x + ragged)) * (1.0 - smoothstep(-2.0, -0.8, beyond + (gMid * 3.2 + ragged * 4.0 + gnoise(p / 0.9) * 0.9) * smoothstep(-3.2, -1.4, beyond)));
    // The road itself takes over three metres before its end. There both must look the same.
    ending = smoothstep(-3.0, -0.5, beyond);
    square = max(square, smoothstep(-3.0, -1.8, beyond));
  }
  float dust = (1.0 - smoothstep(hw, hw + 2.2, road.x + ragged * 2.0)) * mix(0.42, 0.12, ending);
  // Where everything is worn, no dust shows, and only the ruts are left.
  bool strip = int(texelFetch(uCells, clamp(ivec2(floor(p)), ivec2(0), ivec2(uSize) - 1), 0).r * 255.0 + 0.5) == ${STRIP};
  if (strip) dust = 0.0;
  tone(K(152.0, 138.0, 102.0), dust * (0.4 + traffic * 0.6));
  aH *= 1.0 - dust;
  ${hard ? `if (town > 0.0) {
    float out1 = road.x - hw;
    float walk = smoothstep(-0.05, 0.03, out1) * (1.0 - smoothstep(1.35, 1.5, out1 + gFine * 0.12));
    vec2 slab = vec2(road.y / 0.72, out1 / 0.68);
    vec2 in1 = abs(fract(slab) - 0.5);
    float seam = smoothstep(0.5, 0.46, max(in1.x, in1.y));
    vec3 tone1 = mix(K(134.0, 127.0, 112.0), K(156.0, 147.0, 129.0), hash1(floor(slab))) * mix(1.0, 0.72 + 0.28 * seam, vis(0.09)) * (1.0 + gFine * 0.12);
    tone1 = mix(tone1, K(170.0, 162.0, 144.0), 1.0 - smoothstep(0.14, 0.18, out1));
    // Broken and buried in places.
    tone1 = mix(tone1 * 0.94, K(147.0, 135.0, 111.0) * (1.0 + gFine * 0.15), 0.10 + 0.42 * smoothstep(-0.25, 0.45, gSm * 0.8 + gnoise(p / 0.8 + 61.0) * 0.6));
    // Whole slabs are gone, not scraps of them. Every third is broken, along a straight crack.
    vec2 id = floor(slab), split = vec2(hash1(id + 9.0), hash1(id + 21.0));
    float crack = dot(fract(slab) - 0.5, vec2(cos(split.x * 40.0), sin(split.x * 40.0))) + gnoise(p * 5.0) * 0.035 + (split.y - 0.5) * 0.5;
    float gone = gMid * 0.75 + (hash1(id + 3.0) - 0.5) * 0.75 + 0.20;
    gone = min(gone, split.x > 0.66 ? crack : 1.0);
    walk *= smoothstep(-0.02, 0.02, gone);
    walk *= (1.0 - square) * built;
    lay(Mat(tone1, 0.045 + 0.02 * hash1(floor(slab)), 0.1), walk);
    mask = min(mask, 1.0 - smoothstep(-0.06, 0.02, out1));
  }` : ''}
  if (mask > 0.0) {
    ${hard ? `// Which side of the middle this is.
    ivec2 to = ivec2(px.x > 0 ? -1 : 1, px.y > 0 ? -1 : 1);
    vec2 e1 = texelFetch(uRoad, px + ivec2(to.x, 0), 0).xy - near, e2 = texelFetch(uRoad, px + ivec2(0, to.y), 0).xy - near;
    float hand = (e1.x * e2.y - e1.y * e2.x) * float(to.x * to.y) < 0.0 ? -1.0 : 1.0;
    Mat r = paved(p, middle, road.x * hand, road.y, hw);` : `Mat r = dirt(p, middle, road.x, road.y, hw, kind == 4 ? traffic * 0.4 : 0.35 + traffic * 0.65);
    if (kind == 4) {
      // Only the ruts of a field track are bare.
      float rutAt = clamp(hw * 0.52, 0.72, 0.95);
      float worn = max(exp(-sq((road.x - rutAt) / (0.26 + traffic * 0.3))), traffic * 0.7 * (strip ? 0.0 : 1.0));
      if (strip) r.c *= 0.74;
      mask *= clamp(worn + gFine * 0.3 + gSm * 0.15, 0.0, 1.0);
    }`}
    ${winter > 0 ? `{ Mat s = snow(p, 0.2); float rut = exp(-sq((road.x - 0.85) / 0.3)); r = blend(r, s, clamp(${winter.toFixed(2)} * (0.72 - rut * 0.6 - traffic * 0.4 + gSm * 0.3), 0.0, 1.0)); }` : ''}
    ${hard ? `if (town > 0.0) {
      // Setts below the dust, and dirt in the gutter.
      vec4 sett = cells(p / 0.17, 0.35);
      r.c *= mix(1.0, 0.80 + 0.3 * smoothstep(0.03, 0.16, sett.y - sett.x) * (0.8 + 0.4 * sett.z), 0.7 * vis(0.17));
      float full = 1.0 - smoothstep(0.02, 0.17, sett.y - sett.x);
      r.c = mix(r.c, K(158.0, 146.0, 124.0) * (1.0 + gFine * 0.2), smoothstep(0.35, 0.95, gDust + (full - 0.35) * 0.4 * vis(0.17) + gFine * 0.12) * 0.55);
      r.c *= 1.0 - 0.22 * smoothstep(hw - 0.5, hw - 0.08, road.x);
    }` : ''}
    lay(r, mask);
  }
  finish();
}`;

const CUTS: Record<number, string> = {
  1: `// Dug by hand and never straight: grown over from both sides, here and there choked, with a little water at the bottom.
    q *= 1.0 + gnoise(p / 2.3 + 19.0) * 0.34 + gnoise(p / 0.8 + 3.0) * 0.16;
    float choked = smoothstep(0.1, 0.5, gnoise(vec2(cut.y / 5.0, 7.0)) + gSm * 0.3);
    deep *= 0.72 - choked * 0.3;
    float v = 1.0 - smoothstep(0.0, 1.2, q); v = v * v * (3.0 - 2.0 * v);
    Mat r = verge(p, middle); r.c *= vec3(0.80, 0.88, 0.70); r.h *= 0.55;
    Mat wet = mud(p, middle); wet.c *= 1.25; wet.g = min(wet.g, 0.6);
    r = blend(r, wet, (1.0 - smoothstep(0.08, 0.34, q + gFine * 0.08)) * (1.0 - choked * 0.85));
    // Blown full of snow, only the bottom stays open here and there.
#if WINTER
    r = blend(r, snow(p, 0.45), clamp(uWinter * 1.25, 0.0, 1.0) * smoothstep(0.05, 0.42, q + gSm * 0.35 + gFine * 0.16 + gMid * 0.4));
#endif
    lay(r, 1.0 - smoothstep(0.75, 1.5, q + gSm * 0.2));
    aH.x -= deep * v;`,
  2: `const float floorAt = 0.62;
    float v = 1.0 - smoothstep(floorAt, 1.0, q);
    Mat side = forest(p, middle);
    side.c = mix(side.c, K(74.0, 88.0, 44.0), smoothstep(-0.2, 0.3, gSm + gFine * 0.5) * 0.7);
    Mat lane = dirt(p, middle, d, cut.y, hw * floorAt, 0.3);
    lane.c *= 0.9;
    // Where the lane comes up to the level of a crossroads it has no sides any more.
    float sunk = smoothstep(0.0, 0.55, deep);
    lay(blend(lane, side, smoothstep(floorAt - 0.08, floorAt + 0.05, q) * sunk), (1.0 - smoothstep(0.95, 1.25, q)) * mix(1.0 - smoothstep(floorAt - 0.1, floorAt + 0.1, q), 1.0, sunk) * smoothstep(0.0, 0.2, deep));
    aH.x -= deep * v;`,
  3: `// A brook: undercut banks, a bed of gravel and silt, ribbons of weed that lie in the current.
    q += gnoise(p / 1.7 + 19.0) * 0.16 + gnoise(p / 0.5 + 23.0) * 0.07;
    float v = 1.0 - smoothstep(0.6, 1.0, q);
    Mat r = mud(p, middle); r.g = min(r.g, 0.4);
    r = blend(r, verge(p, middle), smoothstep(0.66, 0.92, q + gSm * 0.25));
#if WINTER
    r = blend(r, snow(p, 0.4), uWinter * smoothstep(0.72, 0.98, q + gSm * 0.3 + gFine * 0.1));
#endif
    lay(r, 1.0 - smoothstep(1.0, 1.5, q));
    aH.x -= deep * v * 0.8;
    float under = clamp((0.72 - q) / 0.62, 0.0, 1.0);
    vec4 peb = cells(p / 0.13, 1.0);
    vec3 bed = mix(K(122.0, 108.0, 80.0), K(92.0, 84.0, 62.0), peb.z) * (1.15 - peb.x * 0.5) * (1.0 + gSm * 0.2);
    vec3 pool = mix(K(74.0, 72.0, 48.0), K(34.0, 40.0, 27.0), clamp(under * 1.3 + gMid * 0.5, 0.0, 1.0));
    vec3 col = mix(bed, pool, smoothstep(0.0, 0.42, under + gSm * 0.12));
    float ribbon = gnoise(vec2(cut.y / 1.9, d / 0.17 + gnoise(p / 1.6) * 2.2)) * 0.6 + gnoise(vec2(cut.y / 0.7, d / 0.07 + gnoise(p / 1.6) * 5.0)) * 0.45;
    float weed = smoothstep(0.08, 0.5, ribbon + gnoise(p / 3.7 + 88.0) * 0.8) * smoothstep(0.1, 0.4, under);
    col = mix(col, mix(K(50.0, 68.0, 30.0), K(88.0, 104.0, 48.0), clamp(ribbon + 0.4, 0.0, 1.0)), weed * 0.75);
    // Leaves, foam and cress in the quiet water at the sides.
    float scum = step(0.8, noise(p * 9.0)) * smoothstep(0.35, 0.05, under) * vis(0.12);
    col = mix(col, K(138.0, 140.0, 92.0), scum * 0.6);
    lay(Mat(col, -deep * 0.7, 1.0 - weed * 0.2 - scum * 0.15), 1.0 - smoothstep(0.64, 0.71, q));`,
  4: `// Dug in a hurry by tired men: no edge is straight, the walls have crumbled, the spoil lies in heaps on both sides and the grass has begun to take it back.
    float rag = gnoise(p / 1.5 + 19.0) * 0.15 + gnoise(p / 0.5 + 7.0) * 0.075 + gFine * 0.04;
    float q1 = d + rag;
    Mat e = soil(p, 0.1 + gMid * 0.2);
    e.c = mix(e.c * 1.1, K(168.0, 148.0, 112.0) * (1.0 + gFine * 0.1), 0.35);
    // How much earth lies here, and how far out.
    float much = 0.35 + 0.65 * smoothstep(-0.35, 0.3, gnoise(p / 2.6 + 41.0) + gSm * 0.25);
    float far1 = hw + 0.45 + much * 0.75;
    float cover = 1.0 - smoothstep(far1 - 0.35, far1 + 0.35, d + gSm * 0.3 + gFine * 0.3 + gnoise(p / 0.9 + 77.0) * 0.35);
    Mat heap = e;
    float over = smoothstep(0.02, 0.35, gnoise(p / 1.1 + 23.0) + gFine * 0.3 + (d - hw - 0.75) * 0.5);
    Mat weeds = verge(p, middle);
    heap = blend(heap, Mat(weeds.c * vec3(0.9, 0.97, 0.84), weeds.h * 0.5, weeds.g), over * 0.75);
#if WINTER
    heap = blend(heap, snow(p, 0.2), uWinter * smoothstep(-0.05, 0.4, gSm * 0.6 + gFine * 0.3 + (d - hw - 0.7) * 0.6) * 0.85);
#endif
    lay(heap, cover);
    float lump = 0.75 + 0.45 * gnoise(p / 0.7 + 60.0) + gFine * 0.25;
    aH.x += cover * smoothstep(hw - 0.05, hw + 0.28, q1) * (1.0 - smoothstep(hw + 0.35, far1 + 0.3, d)) * (0.16 + much * 0.24) * lump;
    // Leaning walls, a trodden floor with a paler middle, and fallen clods at the foot. Painted less deep than it is, or one would see only a black line.
    float in1 = 1.0 - smoothstep(hw - 0.26, hw + 0.07, q1);
    float floor1 = 1.0 - smoothstep(hw - 0.34, hw - 0.16, q1 + gFine * 0.05);
    vec4 clod1 = cells(p / 0.19, 1.0);
    e.c = mix(e.c * 0.74, K(150.0, 131.0, 101.0) * (1.0 + gSm * 0.12 + (noise(p * 13.0) - 0.5) * 0.2), floor1 * 0.55);
    e.h = e.h * 0.4 + step(0.7, clod1.z) * (1.0 - smoothstep(0.1, 0.45, clod1.x)) * 0.05 * (1.0 - floor1 * 0.5);
    e.g = 0.1;
    lay(e, smoothstep(0.0, 0.35, in1));
    aH.x -= deep * 0.46 * in1 + rag * 0.1;`,
  5: `Mat bal = stones(p, 0.11, K(138.0, 130.0, 118.0), K(112.0, 104.0, 94.0), K(92.0, 82.0, 70.0));
    float bed = 1.0 - smoothstep(1.55, 2.1, d + gFine * 0.2);
    bal.h += 0.3;
    lay(bal, bed);
    float tie = smoothstep(0.38, 0.30, abs(fract(cut.y / 0.62) - 0.5)) * step(d, 1.28) * vis(0.24);
    tone(K(84.0, 68.0, 52.0) * (1.0 + gFine * 0.2), tie * 0.9); aH.x += tie * 0.05;
    float rail = 1.0 - smoothstep(0.03, 0.055 + uTexel * 0.5, abs(d - 0.74));
    tone(K(150.0, 138.0, 126.0), rail); aH.x += rail * 0.14; aH.y = mix(aH.y, 0.6, rail);`,
};
const CUT = (kind: number) => `${LAYER}
void main() {${START}
  vec4 cut = texelFetch(uCut, px, 0);
  cut.w -= 1.0;
  float hw = cut.z, d = cut.x;
  if (int(floor(cut.w / 8.0)) != ${kind} || d > hw + 2.4) discard;
  ${FIELD}
  float deep = cut.w - ${kind * 8}.0;
  float q = (d + gFine * 0.12 + gSm * 0.1) / hw;
  ${CUTS[kind]!}
  finish();
}`;

const WEAR = `${LAYER}
void main() {${START}
  vec4 m0 = texelFetch(uMark0, px, 0), m1 = texelFetch(uMark1, px, 0);
  if (m0.a <= 0.0 && m1.g <= 0.0) discard;
  begin(px);
  float wear = clamp(m0.a, 0.0, 1.0);
  // On paving people carry only a little dust about.
  vec4 road = texelFetch(uRoad, px, 0), who = texelFetch(uWho, px, 0), spare;
  bool hard = int(floor(road.w - 1.0)) == 3 && road.x < road.z + 1.6 || unpack(who.x, spare) == 3 && who.y > 0.5;
  if (hard) wear *= 0.3;
  Mat e = soil(p, 0.12 + gMid * 0.3 + m1.g * 0.35);
  e.c = mix(e.c, K(154.0, 140.0, 104.0), 0.5) * (1.0 + (noise(p * 19.0) - 0.5) * 0.22 * vis(0.07) + gSm * 0.1);
  // Trodden flat, with small stones in it. At the edges the grass leans in, blade by blade.
  Look grit = gravel_(p, uTexel);
  e.c *= mix(vec3(1.0), grit.c, 0.8);
  e.h = e.h * 0.15 + grit.h * 0.8;
  lay(e, smoothstep(0.12, 0.72, wear + gFine * 0.18 + gSm * 0.08 - grass_(p, uTexel).h * 4.0) * 0.86);
  aH.x -= wear * 0.035 + m1.g * 0.05;
  aC *= 1.0 - m1.g * 0.34;
  finish();
}`;
const HOLES = `${LAYER}
void main() {${START}
  vec4 m0 = texelFetch(uMark0, px, 0), m1 = texelFetch(uMark1, px, 0);
  if (m0.r + m0.g + m0.b + m1.r <= 0.0) discard;
  begin(px);
  // Water closes over a shell hole. Only stirred-up silt stays for a while.
  vec4 who = texelFetch(uWho, px, 0), spare;
  int under = who.y >= who.w ? unpack(who.x, spare) : unpack(who.z, spare);
  if (under == 10 || under == 11) {
    tone(K(112.0, 100.0, 74.0), clamp(m0.r * 0.9 + m0.g * 0.5 + gFine * 0.2, 0.0, 0.45));
    finish();
    return;
  }
  // Thrown-up subsoil is paler than the turf and dries in the sun, the hole itself stays dark and damp. Every place has its own earth.
  float deep = clamp(m0.r * 1.5, 0.0, 1.0), here = gBig * 0.5 + gMid * 0.4;
  Mat e = soil(p, clamp(0.22 + deep * 0.42 + here * 0.6, 0.0, 1.0));
  e.c = mix(e.c, mix(K(134.0, 114.0, 84.0), K(152.0, 136.0, 108.0), clamp(0.5 + here, 0.0, 1.0)) * soil_(p, uTexel).c, 0.45 * (1.0 - deep));
  e.h *= 1.5;
  lay(e, clamp(m0.g * 1.25 + gFine * 0.3 * step(0.05, m0.g), 0.0, 1.0));
  // Older ones: grass comes back from the edge, and ground water stands in the deepest.
  float place = noise(p * 0.055 + 13.0);
  bool turf = under <= 1 || under == 6 || under == 7 || under == 8 || under >= 18 && under <= 21 || under == ${TUFTS} || under == ${SHORE};
  if (uWinter <= 0.0 && turf) {
    float weeds = smoothstep(0.48, 0.62, place + gSm * 0.12 + gFine * 0.1) * smoothstep(0.9, 0.2, deep);
    Mat g = grass(p, middle, 0.12);
    lay(g, weeds * (under == 20 || under == 6 ? 0.22 : 0.62) * step(0.02, m0.r + m0.g));
  }
  aH.x += m1.r - m0.r;
  // Ground water stands in the deepest, whatever grew above. It is level, muddy at the edge and dark in the middle.
  if (uWinter <= 0.0) {
    float pool = smoothstep(0.43, 0.49, m0.r + gFine * 0.05 + gSm * 0.04) * step(0.5, m1.a), down = smoothstep(0.46, 0.85, m0.r + gSm * 0.05);
    vec3 silt = mix(mix(K(112.0, 98.0, 70.0), K(94.0, 86.0, 62.0), 0.5 + gSm), K(52.0, 52.0, 38.0), down * 0.85);
    if (pool > 0.0) lay(Mat(silt, -0.45, 1.0), pool * 0.97);
  }
  // Soot, with pale ash where it burnt hottest.
  float ash = smoothstep(0.05, 0.5, gnoise(p / 1.9 + 51.0) + gFine * 0.5 + (noise(p * 6.0) - 0.5) * vis(0.3) * 0.35);
  tone(mix(K(44.0, 40.0, 36.0), K(118.0, 112.0, 104.0), ash * 0.5) * (1.0 + gFine * 0.3), clamp(m0.b + gFine * 0.12 * step(0.02, m0.b), 0.0, 1.0) * mix(0.8, 0.95, smoothstep(0.8, 1.0, m0.b)));
  finish();
}`;

export interface TileContent { codes: Set<number>; banks: boolean; roads: { soft: boolean; hard: boolean }; cuts: Set<number>; wear: boolean; holes: boolean }
/** One thing to do on the graphics card. Weight: about how long it takes compared with one surface. */
export interface Step { run: (renderer: THREE.WebGLRenderer) => void; weight: number }

/** 0 in the country, up to 0.6 in a town that has been shot to pieces. */
export function dustOf(map: BattleMap): number {
  const town = new Set(['rubble', 'courtyard', 'pavedRoad'].map((n) => (SURFACES as readonly string[]).indexOf(n)));
  let n = 0;
  for (const s of map.surface) if (town.has(s)) n++;
  return map.season === 'winter' ? 0 : Math.min(0.6, Math.max(0, n / map.surface.length - 0.05) * 3.2);
}

type Mode = 'plain' | 'add' | 'over';
interface Wanted { name: string; fragment: () => string; mode: Mode; code?: number }

export class Painter {
  /** 0 = colour, 1 = height and gloss. */
  readonly target: THREE.WebGLRenderTarget;
  private common: THREE.WebGLRenderTarget;
  private sum: THREE.WebGLRenderTarget;
  private passes = new Map<string, THREE.Scene>();
  /** Names of the programs that the graphics card has finished preparing. */
  readonly ready = new Set<string>();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private uniforms: Record<string, THREE.IUniform>;
  private winter: number;
  constructor(map: BattleMap, size: number, uniforms: Record<string, THREE.IUniform>, looks: Looks) {
    const target = (count: number, type: THREE.TextureDataType) => new THREE.WebGLRenderTarget(size, size, {
      count, type, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false,
    });
    this.common = target(3, THREE.FloatType);
    this.sum = target(2, THREE.HalfFloatType);
    this.target = target(2, THREE.HalfFloatType);
    this.winter = map.season === 'winter' ? 1 : map.season === 'thaw' ? 0.4 : 0;
    this.uniforms = {
      ...uniforms, ...noiseUniforms(), ...lookUniforms(looks), uNoise: { value: this.common.textures[0] }, uWho: { value: this.common.textures[1] }, uWho2: { value: this.common.textures[2] },
      uSum0: { value: this.sum.textures[0] }, uSum1: { value: this.sum.textures[1] }, uWinter: { value: this.winter },
      uDust: { value: dustOf(map) }, uCode: { value: 0 }, uLate: { value: 0 }, uAverage: { value: AVERAGES.map((v) => new THREE.Vector4(...v)) },
    };
  }

  private pass({ name, fragment, mode }: Wanted): THREE.Scene {
    const known = this.passes.get(name);
    if (known) return known;
    const material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: this.uniforms, fragmentShader: folded(fragment()), defines: { WINTER: this.winter > 0 ? 1 : 0 },
      vertexShader: 'precision highp float; uniform vec4 uTile; out vec2 vP; void main() { vP = uTile.xy + uv * uTile.zw; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      ...(mode === 'plain' ? {} : {
        transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: mode === 'add' ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
      }),
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);
    this.passes.set(name, scene);
    return scene;
  }
  /** Without these nothing can be painted at all. */
  private readonly always: Wanted[] = [
    { name: 'common', fragment: () => COMMON, mode: 'plain' }, { name: 'settle', fragment: () => SETTLE, mode: 'plain' }, { name: 'plain', fragment: () => PLAIN, mode: 'add' },
  ];
  private surfaces(t: TileContent): Wanted[] {
    return [...t.codes].map((code) => {
      const own = TWINS[code] ?? code;
      return { name: `surface${own}`, fragment: () => surfaceStep(own), mode: 'add', code };
    });
  }
  private layers(t: TileContent): Wanted[] {
    const layers: Wanted[] = [];
    const add = (name: string, fragment: () => string) => layers.push({ name, fragment, mode: 'over' });
    if (t.banks) add('bank', () => BANK(this.winter));
    if (t.roads.soft) add('lane', () => ROAD(false, this.winter));
    if (t.roads.hard) add('road', () => ROAD(true, this.winter));
    for (const k of t.cuts) if (CUTS[k]) add(`cut${k}`, () => CUT(k));
    if (t.wear) add('wear', () => WEAR);
    if (t.holes) add('holes', () => HOLES);
    return layers;
  }

  /** Prepares what every tile needs. */
  async prepare(renderer: THREE.WebGLRenderer): Promise<void> {
    await Promise.all(this.always.map((w) => this.compile(renderer, w)));
  }
  /** Prepares every step that this map can need, side by side, without stopping the page. Tells when one of them is ready. */
  async prepareAll(renderer: THREE.WebGLRenderer, all: TileContent, done: () => void): Promise<void> {
    await Promise.all([...this.surfaces(all), ...this.layers(all)].map(async (w) => {
      await this.compile(renderer, w);
      done();
    }));
  }
  private async compile(renderer: THREE.WebGLRenderer, w: Wanted): Promise<void> {
    await renderer.compileAsync(this.pass(w), this.camera);
    this.ready.add(w.name);
  }

  /** What to do for one tile, in order. lacks: programs that are still being prepared. Until then their surfaces show their average colour. The renderer must not clear by itself. */
  steps(content: TileContent): { steps: Step[]; lacks: string[] } {
    const lacks: string[] = [];
    const steps: Step[] = [];
    const paint = (target: THREE.WebGLRenderTarget, w: Wanted, weight: number, clear = false) => steps.push({
      weight, run: (renderer) => {
        renderer.setRenderTarget(target);
        if (clear) { renderer.setClearColor(0, 0); renderer.clear(); }
        if (w.code !== undefined) this.uniforms['uCode']!.value = w.code;
        renderer.render(this.pass(w), this.camera);
      },
    });
    const [common, settle, plain] = this.always as [Wanted, Wanted, Wanted];
    paint(this.common, common, 1.6);
    let late = 0;
    const sums = this.surfaces(content).filter((w) => {
      if (this.ready.has(w.name)) return true;
      lacks.push(w.name);
      late |= 1 << w.code!;
      return false;
    });
    if (late) {
      paint(this.sum, plain, 0.6, true);
      const run = steps[steps.length - 1]!.run;
      steps[steps.length - 1]!.run = (renderer) => { this.uniforms['uLate']!.value = late; run(renderer); };
    }
    sums.forEach((w, i) => paint(this.sum, w, 1, i === 0 && !late));
    paint(this.target, settle, 0.7);
    for (const w of this.layers(content)) {
      if (this.ready.has(w.name)) paint(this.target, w, 0.8);
      else lacks.push(w.name);
    }
    return { steps, lacks };
  }
  dispose(): void {
    for (const t of [this.common, this.sum, this.target]) t.dispose();
  }
}
