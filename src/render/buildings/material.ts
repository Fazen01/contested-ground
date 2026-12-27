import * as THREE from 'three';
import type { Env } from '../core/light.ts';
import { litMaterial } from '../core/light.ts';
import { NOISE_GLSL, folded, noiseUniforms } from '../core/noise.ts';
import { depthMaterial } from '../core/shadows.ts';
import type { LookName, Looks } from '../ground/looks.ts';
import { LOOKS_GLSL, lookUniforms } from '../ground/looks.ts';
import { STUFF } from './shape.ts';

/**
 * What is not there: everything above the height at which a house is cut open, and the slates that a roof has lost. They go one by one, in patches that
 * grow with the damage. Walls, floors and rafters are built broken (walls.ts, ruins.ts, roofs.ts). Shared by the picture and the shadow.
 * State: x = cut height, y = damage, z = opened, w = chance.
 */
const LEFT_GLSL = /* glsl */ `
uniform highp sampler2D uState;
bool gone(vec4 info, vec2 spot, vec4 st, out float edge) {
  edge = 0.0;
  if (info.y < 0.5) return false;
  if (info.w > st.x) return true;
  int s = int(info.x + 0.5);
  if (st.y < 0.03 || s < 5 || s > 8) return false;
  vec2 mid = spot;
  float own = 0.0;
  if (s == 7) own = noise(spot * vec2(7.0, 1.6)) - 0.5;
  else {
    vec2 size = s == 5 ? vec2(0.24, 0.17) : s == 6 ? vec2(0.19, 0.16) : vec2(0.8, 1.9);
    float row = floor(spot.y / size.y), shift = s == 8 ? 0.0 : mod(row, 2.0) * 0.5 + hash1(vec2(row, 3.0)) * (s == 5 ? 0.12 : 0.05);
    float col = floor(spot.x / size.x + shift);
    mid = vec2((col + 0.5 - shift) * size.x, (row + 0.5) * size.y);
    own = hash1(vec2(col, row) + 11.0) - 0.5;
  }
  float n = noise(mid * vec2(0.42, 0.36) + st.w * 40.0) * 0.68 + noise(mid * vec2(1.25, 0.8) + st.w * 9.0) * 0.32 + own * 0.16;
  float left = n - smoothstep(0.0, 0.76, st.y) * 1.12 + 0.10;
  edge = 1.0 - smoothstep(0.0, 0.07, left);
  return left < 0.0;
}`;

const VERTEX = /* glsl */ `
in vec4 aInfo; in vec2 aSpot;
uniform highp sampler2D uState;
out vec3 vW; out vec3 vN; out vec4 vInfo; out vec2 vSpot; flat out vec4 vState; flat out vec2 vBurnt;
void main() {
  vBurnt = aInfo.y > 0.5 ? texelFetch(uState, ivec2(int(aInfo.y + 0.5), 1), 0).xy : vec2(0.0);
  vState = aInfo.y > 0.5 ? texelFetch(uState, ivec2(int(aInfo.y + 0.5), 0), 0) : vec4(1000.0, 0.0, 0.0, 0.5);
  vW = position; vN = normal; vInfo = aInfo; vSpot = aSpot;
  int kind = int(aInfo.x + 0.5);
  if (kind == 36) {
    // Laundry: lifted by the wind, flapping more the lower it hangs.
    float t = uTime + position.x * 0.7 + position.z * 1.1, gust = 0.75 + 0.35 * sin(t * 0.83) + 0.18 * sin(t * 2.3);
    float ripple = sin(t * 5.1 - aSpot.y * 3.6 + aSpot.x * 2.4) * 0.09 + sin(t * 8.3 + aSpot.x * 5.0) * 0.035;
    vW.xz += uWind * aSpot.y * (0.36 * gust + ripple);
    vW.y += dot(uWind, uWind) * aSpot.y * 0.09 * gust * gust;
    vN = normalize(vN + vec3(ripple, 0.35, -ripple) * 1.6);
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;

type Name = keyof typeof STUFF;
/** How each stuff looks: sets c (colour), n (direction), and if needed gloss and ao. big, mid and fine are noise that all of them share. */
const CASES: [Name[], string][] = [
  [['stone', 'flags', 'trim'], `
    // Rough field stone in lime mortar.
    // Laid in rough courses, large and small ones mixed, grey schist and warm sandstone, washed out at the joints.
    vec2 q = s == 0 ? p * vec2(2.7, 5.2) : s == 12 ? p * 1.8 : p * vec2(1.6, 2.6);
    vec4 t = cells(q + vec2(mid * 0.12, gnoise(p * 1.7) * 0.18), 0.78);
    float joint = smoothstep(0.03, 0.2, t.y - t.x);
    vec3 a = mix(K(146.0, 134.0, 114.0), K(126.0, 119.0, 107.0), t.z);
    a = mix(a, K(158.0, 142.0, 114.0), step(0.78, t.w));
    a *= 0.86 + 0.28 * fract(t.w * 7.0);
    c = mix(K(150.0, 139.0, 118.0), a * mix(0.82, 1.04, joint), mix(0.75, joint, vis(0.3))) * (0.9 + 0.2 * fine) * (1.0 + mid * 0.1);
    n = normalize(n + (vec3(t.z, 0.0, t.w) - vec3(0.5, 0.0, 0.5)) * 0.22 * vis(0.2) + vec3(gnoise(q * 3.0), 0.0, gnoise(q * 3.0 + 9.0)) * 0.12 * vis(0.2));
    if (s == 16) { vec4 u = cells(p * vec2(2.4, 1.3) + 3.0, 0.7); c = K(160.0, 150.0, 128.0) * (0.78 + 0.3 * u.z + 0.14 * fine) * mix(0.72, 1.0, smoothstep(0.03, 0.14, u.y - u.x)); c = mix(c, K(118.0, 118.0, 84.0), smoothstep(0.1, 0.6, big + mid * 0.7) * 0.4); }`],
  [['coping'], `
    // The slabs on top of a field stone wall: split, not dressed. A century of rain, with lichen on the dry ones and moss where it stays damp.
    float r = fract(vInfo.x + 0.001) * 2.27, rim = min((1.0 - abs(p.x)) * 0.28, (1.0 - abs(p.y)) * 0.27);
    vec2 wild = gnoise2(vW.xz * 7.3 + r * 30.0), tiny = gnoise2(vW.xz * 23.0 + r * 11.0);
    float grit = 0.5 + wild.x * 0.7, speck = 0.5 + tiny.x * 0.7;
    float joint = smoothstep(0.0, 0.045, rim + (grit - 0.5) * 0.05);
    c = r > 0.72 ? K(144.0, 128.0, 102.0) : r > 0.36 ? K(122.0, 115.0, 101.0) : K(106.0, 104.0, 97.0);
    c *= (0.72 + 0.34 * grit + 0.22 * speck) * (0.86 + 0.28 * fract(r * 13.0));
    c = mix(c, K(160.0, 158.0, 141.0), smoothstep(0.16, 0.34, wild.y + tiny.y * 0.55) * 0.5);
    c = mix(c, K(168.0, 126.0, 58.0), smoothstep(0.26, 0.42, gnoise(vW.xz * 5.1 + 77.0) + tiny.x * 0.5 + big * 0.12) * 0.5);
    float moss = smoothstep(0.10, 0.42, big * 0.55 + mid * 0.5 + gnoise(vW.xz * 4.3) * 0.35 + (1.0 - joint) * 0.26 - 0.10);
    c = mix(c, K(88.0, 97.0, 46.0) * (0.66 + 0.6 * speck), moss * 0.85);
    c *= mix(1.0, 0.5 + 0.5 * joint, vis(0.12) * (1.0 - moss * 0.6));
    n = normalize(n + vec3(gnoise(vW.xz * 7.0), 0.0, gnoise(vW.xz * 7.0 + 19.0)) * 0.34 * vis(0.15));`],
  [['rubble'], `
    // The heap: real pieces from a picture. It ends in single stones, not in a line (p.x = height of the heap).
    // As sharp as the ground beside it: the slope does not count.
    Look b = rubble_(vW.xz, max(length(fwidth(vW.xz)) * 0.68, 0.003));
    if (p.x + b.h * 0.9 < 0.07 + mid * 0.07 + gnoise(vW.xz * 4.3) * 0.07 + (noise(vW.xz * 11.0) - 0.5) * 0.08) discard;
    float dust = smoothstep(-0.2, 0.7, mid * 0.5 + big * 0.5 + gnoise(vW.xz * 0.6 + 9.0) * 0.5);
    c = mix(b.c * rubble_mean, K(156.0, 144.0, 122.0) * (0.9 + 0.2 * fine), 0.06 + 0.26 * dust) * (1.0 + big * 0.16);
    n = normalize(n + vec3(b.n.x, 0.0, -b.n.y) * 1.15);
    ao = 0.8 + 0.2 * smoothstep(-0.1, 0.12, b.h);`],
  [['brick', 'chimney'], `
    vec3 t = courses(p, 0.23, 0.075, 0.0);
    float joint = smoothstep(0.06, 0.16, t.y) * t.x;
    c = mix(K(120.0, 72.0, 54.0), K(143.0, 90.0, 67.0), t.z);
    c = mix(K(150.0, 134.0, 112.0), c, mix(0.8, joint, vis(0.09)));
    c *= 0.9 + 0.15 * big + 0.1 * fine;
    if (s == 15) c *= mix(1.0, 0.42, smoothstep(0.4, 1.0, p.y));`],
  [['timber'], `
    if (uSnow > 0.0) {
      // The Ukraine: logs laid flat one on the other, grey with age, moss and clay in the joints, boards on the gables.
      float log1 = p.y / 0.23, row = floor(log1), bulge = 1.0 - pow(abs(fract(log1) - 0.5) * 2.0, 2.0);
      float grain = noise(vec2(p.x * 3.0 + row * 7.0, p.y * 52.0)), r = hash1(vec2(row, floor(p.x / 4.7 + row * 0.37)));
      c = mix(K(92.0, 80.0, 66.0), K(128.0, 116.0, 98.0), r * 0.7 + grain * 0.4) * (0.8 + 0.3 * grain);
      c = mix(K(142.0, 128.0, 100.0), c, mix(0.86, smoothstep(0.05, 0.22, bulge), vis(0.2)));
      c *= mix(0.9, 0.55 + 0.5 * bulge, vis(0.2));
      n = normalize(n + vec3(0.0, (fract(log1) - 0.5) * 1.1, 0.0) * vis(0.2));
    } else {
    // Beams with clay and straw between.
    float bx = abs(fract(p.x / 0.62) - 0.5) * 0.62, by = abs(fract(p.y / 1.35 + 0.08) - 0.5) * 1.35;
    float slant = abs(fract((p.x + p.y * 0.8) / 2.48) - 0.5) * 2.48;
    float beam = max(max(smoothstep(0.235, 0.245, bx), smoothstep(0.585, 0.6, by)), smoothstep(1.17, 1.18, slant) * 0.9);
    c = mix(K(190.0, 172.0, 136.0) * (0.92 + 0.16 * mid), K(74.0, 58.0, 44.0) * (0.8 + 0.4 * noise(p * vec2(60.0, 9.0))), beam);
    }`],
  [['concrete'], `
    c = K(142.0, 138.0, 128.0) * (0.9 + 0.12 * mid + 0.1 * fine); c *= 1.0 - 0.2 * smoothstep(0.2, 0.6, gnoise(vec2(p.x * 1.6, p.y * 0.3)));`],
  [['clay', 'plaster'], `
    c = (s == 4 ? K(186.0, 164.0, 126.0) : K(182.0, 172.0, 150.0)) * (0.94 + 0.1 * mid + 0.06 * fine); c = mix(c, K(140.0, 122.0, 96.0), smoothstep(0.35, 0.6, mid + big) * 0.5);
    if (s == 10) {
      // Inside: every room has its own paint or paper, a darker dado below, and holes where the joists of the next floor sat.
      float high = 2.0 + fract(vInfo.x + 0.001) * 5.0, k = floor(p.y / high), up = p.y - k * high;
      float r = hash1(vec2(floor(p.x / 4.3 + hash1(vec2(k, 9.0))), k + floor(age * 60.0)));
      vec3 paper = r < 0.22 ? K(142.0, 146.0, 118.0) : r < 0.42 ? K(166.0, 134.0, 118.0) : r < 0.6 ? K(128.0, 142.0, 150.0) : r < 0.75 ? K(176.0, 156.0, 112.0) : c;
      c = mix(c, paper * (0.95 + 0.1 * step(0.5, fract(p.x / 0.11)) * vis(0.1)), 0.8);
      c *= mix(0.74, 1.0, smoothstep(0.86, 0.90, up));
      if (vState.y > 0.12) {
        float hole = (1.0 - smoothstep(0.055, 0.065, abs(fract(p.x / 0.72) - 0.5) * 0.72)) * step(high - 0.25, up) * step(up, high - 0.05);
        // The paper has faded and hangs in strips, the grey plaster under it shows, and where damp has loosened that too, field stone.
        float tear = gnoise(p * 0.8 + age * 30.0) * 0.55 + gnoise(p * vec2(3.6, 1.5)) * 0.3 + gnoise(p * 9.0) * 0.16 + noise(p * 27.0) * 0.08;
        c = mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1))) * vec3(1.05, 1.0, 0.89), 0.25 + 0.5 * smoothstep(0.15, 0.7, vState.y));
        c = mix(c, K(150.0, 142.0, 124.0) * (0.9 + 0.2 * fine), smoothstep(0.0, 0.07, tear - 0.22 + vState.y * 0.5));
        float bare = smoothstep(0.0, 0.05, tear - 0.52 + vState.y * 0.5);
        vec4 t = cells(p * vec2(2.3, 3.4), 0.85);
        c = mix(c, mix(K(136.0, 125.0, 104.0), K(112.0, 104.0, 90.0), t.z) * mix(0.72, 1.0, smoothstep(0.02, 0.14, t.y - t.x)), bare);
        // A thin shadow under the edge of what still holds.
        c *= 1.0 - 0.25 * bare * (1.0 - smoothstep(0.05, 0.12, tear - 0.52 + vState.y * 0.5));
        c *= 1.0 - hole * 0.8;
        // Rain runs down the open walls.
        c *= 1.0 - 0.28 * smoothstep(0.1, 0.5, gnoise(vec2(p.x * 1.9, p.y * 0.22) + 7.0)) * smoothstep(0.25, 0.5, vState.y);
      }
    }`],
  [['slate'], `
    vec3 t = courses(p, 0.24, 0.17, 0.12);
    c = mix(K(70.0, 71.0, 72.0), K(98.0, 96.0, 92.0), t.z);
    c = mix(c, K(80.0, 76.0, 76.0), step(0.62, fract(t.z * 5.0)) * 0.5);
    c = mix(c, K(104.0, 96.0, 84.0), step(0.86, t.z) * 0.7);
    float v = vis(0.17);
    c *= mix(0.92, t.x * (0.62 + 0.42 * smoothstep(0.0, 0.3, t.y)), v);
    // Rows still show from high up, because no roof is quite even.
    c *= 1.0 + (hash1(vec2(floor(p.y / 0.17), age * 90.0)) - 0.5) * 0.16 + big * 0.12 + mid * 0.08;
    n = normalize(n + vec3((t.z - 0.5) * 0.12, 0.0, (fract(t.z * 7.0) - 0.5) * 0.12));
    float moss = smoothstep(0.32, 0.62, big * 0.7 + mid * 0.5 + (0.5 - n.z * 0.3) * 0.25 + fine * 0.15);
    c = mix(c, K(104.0, 108.0, 66.0), moss * 0.55);
    // Lichen: rings and crusts from the size of a coin to that of a plate, close together where the roof is oldest.
    float crust = noise(vW.xz * 9.0 + 3.0) * 0.55 + noise(vW.xz * 21.0) * 0.3 + noise(vW.xz * 47.0) * 0.2 + gnoise(vW.xz * 0.8 + age * 13.0) * 0.22;
    c = mix(c, K(158.0, 152.0, 128.0), smoothstep(0.72, 0.84, crust) * mix(0.25, 0.46, vis(0.05)));
    gloss = 0.35 * (1.0 - moss);`],
  [['tile'], `
    vec3 t = courses(p, 0.19, 0.16, 0.05);
    c = mix(K(112.0, 80.0, 65.0), K(142.0, 106.0, 84.0), t.z);
    c = mix(c, K(88.0, 68.0, 59.0), step(0.80, t.z) * 0.8);
    c = mix(c, K(152.0, 124.0, 98.0), step(t.z, 0.07) * 0.7);
    c *= mix(0.9, t.x * (0.62 + 0.42 * smoothstep(0.0, 0.35, t.y)), vis(0.16)) * (1.0 + big * 0.16 + mid * 0.1);
    n = normalize(n + vec3((t.z - 0.5) * 0.14, 0.0, (fract(t.z * 7.0) - 0.5) * 0.14));
    c = mix(c, K(150.0, 142.0, 104.0), smoothstep(0.35, 0.7, big * 0.6 + mid * 0.6 + fine * 0.2) * 0.45);`],
  [['thatch'], `
    // Reed or straw, laid in courses, weathered in streaks from ridge to eaves, moss on the damp side.
    float straw = gnoise(vec2(p.x * 26.0, p.y * 3.1)) * vis(0.05) + gnoise(vec2(p.x * 9.0, p.y * 1.3)) * vis(0.14) + gnoise(vec2(p.x * 3.1, p.y * 0.5)) * 0.8;
    float lay = fract(p.y / 0.62 + gnoise(vec2(p.x * 0.9, 3.0)) * 0.22);
    c = mix(K(118.0, 101.0, 74.0), K(84.0, 74.0, 58.0), clamp(0.5 + big * 0.7 + mid * 0.45, 0.0, 1.0));
    c *= (1.0 + straw * 0.34) * mix(0.8, 1.06, smoothstep(0.0, 0.25, lay));
    c *= 0.86 + 0.28 * noise(vW.xz * 6.5);
    c = mix(c, K(88.0, 95.0, 52.0) * (1.0 + straw * 0.2), smoothstep(0.02, 0.4, big + mid * 0.7 - n.z * 0.12) * 0.7);
    n = normalize(n + vec3(gnoise(vW.xz * 1.1), 0.0, gnoise(vW.xz * 1.1 + 30.0)) * 0.3 + vec3(straw, 0.0, straw) * 0.16);`],
  [['tin'], `
    // Zinc on iron, all of one age, row over row. Rust starts where water stands, under the laps and round the nails, and runs down from there.
    float wave = sin(p.x * 6.28318 / 0.09), over = p.y / 1.85 + 0.1, side = p.x / 0.82 + hash1(vec2(floor(over), age * 70.0)) * 0.12;
    vec2 id = vec2(floor(side), floor(over)), in1 = vec2(side, over) - id;
    float r = hash1(id + age * 31.0), low = 1.0 - in1.y;
    float run = gnoise(vec2(p.x * 4.6, p.y * 0.42) + age * 40.0) * 0.55 + gnoise(vec2(p.x * 13.0, p.y * 0.9)) * 0.3 * vis(0.08);
    float lap = 1.0 - smoothstep(0.0, 0.5 + r * 0.4, low);
    float rust = fract(age * 7.3) * 0.55 - 0.12 + (r - 0.5) * 0.24 + big * 0.5 + mid * 0.3 + run * 0.6 + lap * 0.26;
    c = mix(K(92.0, 92.0, 89.0), K(112.0, 110.0, 104.0), r * 0.7 + fine * 0.3) * (1.0 + run * 0.16 + mid * 0.1);
    c = mix(c, mix(K(112.0, 88.0, 70.0), K(82.0, 62.0, 50.0), clamp(rust * 1.1 + fine * 0.3 - 0.2, 0.0, 1.0)), smoothstep(0.12, 0.62, rust) * 0.9);
    // A few sheets were nailed on last year.
    c = mix(c, K(124.0, 124.0, 119.0) * (0.95 + 0.1 * fine), step(0.965, fract(r * 13.0)) * 0.6);
    float edge = min(in1.x, 1.0 - in1.x) * 0.82;
    c *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.03, edge)) * vis(0.05) - 0.34 * (1.0 - smoothstep(0.0, 0.035, in1.y * 1.85)) * vis(0.07);
    vec2 nail = (fract(p / vec2(0.27, 0.925) + vec2(0.5, 0.15)) - 0.5) * vec2(0.27, 0.925);
    c = mix(c, K(78.0, 56.0, 44.0), (1.0 - smoothstep(0.012, 0.03, length(nail * vec2(1.0, 0.45)))) * vis(0.03) * 0.7);
    c *= 1.0 + wave * 0.15 * vis(0.09);
    gloss = 0.3 * (1.0 - smoothstep(0.1, 0.6, rust));`],
  [['wood', 'rail'], `
    float grain = noise(vec2(p.x * 46.0, p.y * 6.0)) - 0.5;
    c = (s == 9 ? K(106.0, 92.0, 74.0) : K(138.0, 126.0, 106.0)) * (1.0 + grain * 0.45 + mid * 0.2 + big * 0.2);`],
  [['paint'], `
    float line = smoothstep(0.0, 0.06, abs(fract(p.x / 0.16) - 0.5));
    // Paint of its house: grey-blue, green, cream, ox blood. Window frames (hue above 0.35) are always pale.
    float own = fract(vInfo.x + 0.001) * 3.0;
    own = own > 1.02 ? 0.6 : own < 0.01 ? age : own;
    vec3 a = own < 0.3 ? K(104.0, 120.0, 118.0) : own < 0.55 ? K(92.0, 106.0, 84.0) : own < 0.78 ? K(176.0, 168.0, 148.0) : K(116.0, 80.0, 66.0);
    c = a * mix(1.0, 0.7 + 0.3 * line, vis(0.1)) * (0.9 + 0.2 * fine);`],
  [['planks'], `
    float line = smoothstep(0.0, 0.05, abs(fract(p.x / 0.18) - 0.5));
    c = K(134.0, 110.0, 82.0) * (0.86 + 0.24 * hash1(vec2(floor(p.x / 0.18), 4.0))) * mix(0.95, 0.6 + 0.4 * line, vis(0.12)) * (0.92 + 0.16 * noise(vec2(p.x * 40.0, p.y * 5.0)));`],
  [['core'], `
    // The core of a wall: rubble of every size thrown into clay between two better faces, washed out by rain, with the dust of the fall on it.
    vec2 q = p * 4.6 + age * 9.0 + gnoise2(p * 2.7) * 0.6;
    vec4 t = cells(q, 1.0), u = cells(q * 2.4 + 7.0, 1.0);
    float big1 = smoothstep(0.55, 0.7, t.z + mid * 0.2), gap = mix(u.y - u.x, (t.y - t.x) * 1.3, big1), r = mix(u.z, t.w, big1);
    float joint = smoothstep(0.02, 0.24, gap);
    vec3 stone = mix(K(166.0, 157.0, 138.0), K(124.0, 117.0, 105.0), r) * (0.9 + 0.2 * noise(p * 23.0));
    vec3 clay2 = K(126.0, 114.0, 93.0) * (0.86 + 0.28 * noise(p * 17.0));
    c = mix(clay2, stone, mix(0.5, joint, vis(0.16)));
    // Most of it lies under crumbs and dust.
    float dusty = smoothstep(-0.2, 0.32, gnoise(p * 1.3 + age * 20.0) * 0.8 + gnoise(p * 4.7) * 0.45);
    c = mix(c, K(154.0, 144.0, 123.0) * (0.8 + 0.4 * noise(p * 31.0)), dusty * 0.62);
    c *= 0.9 + 0.2 * mid;
    n = normalize(n + (vec3(r, fract(r * 7.0), fract(r * 13.0)) - 0.5) * 0.6 * vis(0.16) * (1.0 - dusty * 0.6));
    ao = mix(1.0, 0.74 + 0.26 * joint, vis(0.16) * (1.0 - dusty * 0.7));`],
  [['wattle'], `
    // Willow rods woven in and out around upright sticks.
    float row = floor(p.y / 0.042), stick = p.x / 0.36;
    float over = sin((stick + mod(row, 2.0)) * 3.14159), round1 = 1.0 - abs(fract(p.y / 0.042) - 0.5) * 2.0;
    float grain = noise(vec2(p.x * 7.0, row * 3.7)), v = vis(0.05);
    c = mix(K(96.0, 80.0, 60.0), K(142.0, 124.0, 98.0), hash1(vec2(row, floor(stick * 0.25)))) * (0.8 + 0.4 * grain);
    c *= mix(0.72, (0.35 + 0.65 * round1) * (0.72 + 0.28 * over), v);
    n = normalize(n + vec3(n.z, 0.0, -n.x) * cos(stick * 3.14159) * 0.35 * v);`],
  [['rug'], `
    float hue = fract(vInfo.x) * 2.2;
    vec3 base1 = hue < 0.35 ? K(116.0, 64.0, 53.0) : hue < 0.65 ? K(80.0, 88.0, 99.0) : K(112.0, 100.0, 72.0);
    if (p.x > 40.0) {
      // A carpet: two borders around a field of lozenges, fringes at the ends, worn where people walk. (Counted from its middle, which lies at 50.)
      vec2 q = p - 50.0, e = vec2(1.1, 0.75) - abs(q);
      if (e.x < 0.055 && noise(vec2(q.y * 95.0, 3.0 + sign(q.x))) < 0.5 || min(e.x, e.y) + gnoise(q * 7.0) * 0.012 < 0.004) discard;
      float d = min(e.x - 0.055, e.y), loz = abs(fract(q.x / 0.37 + 0.5) - 0.5) * 2.0 + abs(fract(q.y / 0.31 + 0.5) - 0.5) * 2.0;
      vec3 deep = base1 * vec3(0.46, 0.44, 0.48), pale = mix(K(168.0, 154.0, 124.0), base1, 0.25);
      vec3 field = mix(mix(base1, deep, step(loz, 0.62)), pale, step(abs(loz - 0.70), 0.09) + step(loz, 0.2));
      vec3 rim = mix(deep, pale, step(0.55, fract((q.x + q.y) / 0.085)) * step(0.045, d) * step(d, 0.105));
      c = mix(mix(base1, deep, 0.35), d < 0.0 ? pale : d < 0.15 ? rim : field, d < 0.0 ? 1.0 : vis(0.09));
      float worn = smoothstep(-0.2, 0.45, gnoise(q * 1.7 + age * 30.0) + gnoise(q * 5.1) * 0.35);
      c = mix(c, mix(base1, pale, 0.45), worn * 0.5) * (0.80 + 0.36 * noise(q * vec2(75.0, 150.0)) * vis(0.02) + 0.18 * (1.0 - vis(0.02)));
    } else {
      // A blanket of wool: broad soft stripes near the ends.
      float stripe = smoothstep(0.40, 0.46, abs(fract(p.y * 1.3 + age * 3.0) - 0.5));
      c = mix(base1, base1 * 0.55 + K(150.0, 138.0, 112.0) * 0.35, stripe * 0.7) * (0.84 + 0.3 * noise(p * vec2(60.0, 90.0)) * vis(0.03) + mid * 0.1);
    }`],
  [['block'], `
    // Single stones, some with mortar still on them, dust on top.
    float own = fract(vInfo.x + 0.001) * 2.27;
    c = masonry(own) * (0.86 + 0.24 * fine + 0.14 * gnoise(vW.xz * 6.0 + vW.y * 5.0 + own * 40.0));
    c = mix(c, K(168.0, 157.0, 134.0), smoothstep(0.55, 0.95, n.y) * (0.22 + 0.3 * noise(vW.xz * 2.1 + own * 9.0)));
    n = normalize(n + vec3(gnoise(vW.xz * 9.0 + own * 9.0), 0.0, gnoise(vW.zx * 9.0 + own * 5.0)) * 0.16);
    ao = 0.82;`],
  [['fallen'], `
    float grain = noise(vec2(p.x * 9.0, p.y * 70.0)) - 0.5;
    c = mix(K(118.0, 98.0, 74.0), K(52.0, 45.0, 39.0), smoothstep(0.35, 0.75, noise(floor(vW.xz * 0.6) + age * 9.0))) * (1.0 + grain * 0.6);`],
  [['dark'], `
    c = K(30.0, 32.0, 34.0); gloss = 0.8;`],
  [['bank'], `
    // Earth bank: overgrown with grass, ivy and moss, bare earth and roots where it is steep or worn.
    // Its foot frays into the ground (p.y = across the bank, 0 to 6) instead of ending in a straight line.
    if (min(p.y, 6.0 - p.y) < 0.62 + gnoise(vW.xz * 1.7) * 0.42 + gnoise(vW.xz * 5.3 + 9.0) * 0.34 + (fine - 0.5) * 0.12) discard;
    // Laid on from above, as the player looks at it: so nothing is drawn out along the slope.
    vec2 q = vW.xz;
    float near1 = max(length(fwidth(q)) * 0.68, 0.003);
    Look b = litter_(q, near1), g = grass_(q * 1.1 + 4.0, near1 * 1.1);
    float flat1 = smoothstep(0.45, 0.8, plain.y), grit = noise(q * 23.0);
    float thick = gnoise(q * 0.75 + 8.0) * 0.6 + gnoise(q * 2.3) * 0.4 + gnoise(q * 6.7 + 3.0) * 0.24 + g.h * 5.0;
    // On the slope bare earth with roots, washed out by rain, and grass that holds it together. On top last year's leaves with tufts and moss.
    float green = mix(smoothstep(-0.42, -0.08, thick + big * 0.4), smoothstep(-0.04, 0.26, thick), flat1);
    float vein = abs(gnoise(q * 1.5 + 21.0) + gnoise(q * 4.7) * 0.35), root = (1.0 - smoothstep(0.015, 0.05, vein)) * smoothstep(-0.1, 0.25, gnoise(q * 0.9 + 60.0)) * vis(0.05);
    vec3 earth = mix(K(92.0, 77.0, 56.0), K(70.0, 58.0, 43.0), grit) * mix(vec3(1.0), b.c, 0.7);
    vec3 leaves = mix(K(108.0, 94.0, 66.0), K(86.0, 79.0, 54.0), clamp(0.5 + mid, 0.0, 1.0)) * mix(vec3(1.0), b.c, 0.95);
    c = mix(earth, leaves, flat1);
    c = mix(c, K(92.0, 78.0, 60.0) * (0.8 + 0.4 * grit), root * 0.8);
    vec3 grass = mix(K(74.0, 87.0, 44.0), K(112.0, 114.0, 62.0), clamp(0.5 + thick * 0.6 + mid * 0.4, 0.0, 1.0));
    // Ivy creeps over it in places, dark and smooth.
    vec4 ivy = cells(q * 9.0 + gnoise2(q * 5.0) * 0.4, 1.0);
    float creeps = smoothstep(0.12, 0.34, gnoise(q * 0.6 + 31.0) + gnoise(q * 2.9) * 0.3);
    vec3 leaf = mix(K(50.0, 66.0, 36.0), K(80.0, 96.0, 52.0), ivy.z) * mix(0.9, 1.12 - ivy.x * 0.7, vis(0.1));
    if (uSnow > 0.0) { grass = mix(grass, K(138.0, 122.0, 88.0), uSnow * 0.9); leaf = mix(leaf, K(96.0, 82.0, 60.0), uSnow * 0.8); }
    c = mix(c, mix(grass * mix(vec3(1.0), g.c, 0.95), leaf, creeps * 0.8), green * 0.92);
    // Old stools, cut back every ten years.
    vec4 stool = cells(vW.xz * 0.95 + 7.0, 0.8);
    c = mix(c, K(66.0, 57.0, 47.0) * (0.7 + 0.6 * noise(q * 14.0)), (1.0 - smoothstep(0.08, 0.17, stool.x + (fine - 0.5) * 0.08 + gnoise(q * 5.0) * 0.05)) * step(0.45, stool.z) * flat1 * 0.85);
    vec2 slope = mix(b.n, g.n, green);
    n = normalize(n + vec3(slope.x, 0.0, -slope.y) * 0.9 + vec3(gnoise(q * 3.0), 0.0, gnoise(q * 3.0 + 20.0)) * 0.3);
    ao = mix(0.76, 0.95, flat1);`],
  [['wire', 'iron'], `
    c = K(92.0, 82.0, 72.0) * (0.8 + 0.4 * fine); gloss = 0.3;`],
  [['hay'], `
    // Combed downwards: bleached on top, brown and damp where the rain does not dry. Locks (spot above 100) each have their own tone.
    bool lock = p.y > 50.0;
    float tone = lock ? fract(vInfo.x + 0.001) * 2.27 : 0.12, crown = smoothstep(0.55, 0.9, plain.y);
    float strand = gnoise(vec2(p.x * 7.0 + gnoise(p * 1.7) * 0.7, p.y * 1.3)) * (lock ? 0.6 : 1.0 - crown), stalk = gnoise(vec2(p.x * 31.0, p.y * 4.0)) * vis(0.035);
    c = mix(K(116.0, 100.0, 64.0), K(190.0, 172.0, 122.0), clamp(0.16 + 0.42 * tone + plain.y * 0.34 + big * 0.22 + mid * 0.18 + strand * 0.3, 0.0, 1.0)) * (0.92 + stalk * 0.5);
    c = mix(c, K(134.0, 130.0, 78.0), smoothstep(0.1, 0.6, mid * 0.6 + gnoise(vW.xz * 3.1 + vW.y * 2.0) * 0.7) * 0.4);
    Look b = straw_(lock || crown < 0.5 ? p : vW.xz, px);
    c *= mix(vec3(1.0), b.c, 0.9);
    n = normalize(n + vec3(b.n.x, 0.0, -b.n.y) * 0.5 + vec3(strand, 0.0, -strand) * 0.25);
    ao = mix(0.74, 1.0, smoothstep(0.0, 0.9, vInfo.w)) * (lock ? 1.0 : 0.86);`],
  [['skin'], `
    // An aircraft: dark green, corrugated along the way it flies, under whitewash that rain and boots have half taken off again. The hue tells what it is.
    float own = fract(vInfo.x + 0.001), ripple = sin(p.x * 125.0) * vis(0.05), rib = smoothstep(0.46, 0.495, abs(fract(p.x / 1.05) - 0.5)) + smoothstep(0.47, 0.495, abs(fract(p.y / 1.3) - 0.5));
    float worn = gnoise(vW.xz * 0.9 + 5.0) * 0.55 + gnoise(vW.xz * 3.1) * 0.35 + gnoise(vec2(p.x * 2.1, p.y * 0.5) * 3.0) * 0.35;
    if (own < 0.19) {
      c = mix(K(47.0, 52.0, 46.0), K(60.0, 64.0, 51.0), smoothstep(-0.04, 0.04, gnoise(vW.xz * 0.42 + 21.0)));
      // Put on with brooms along the metal, thin in the middle of each stroke. It goes first on the front edges, along the seams and where people climb.
      float broom = gnoise(vec2(p.x * 9.0, p.y * 0.9 + vW.x * 0.2)) * 0.30 + gnoise(vec2(p.x * 23.0, p.y * 2.0)) * 0.16;
      float lime = smoothstep(-0.10, 0.34, worn + broom + (own - 0.115) * 4.2 - min(rib, 1.0) * 0.22 - smoothstep(0.35, 0.0, p.y) * step(0.0, p.y) * 0.3);
      c = mix(c, mix(K(134.0, 135.0, 124.0), K(172.0, 172.0, 162.0), lime) * (0.90 + 0.14 * fine), lime * 0.88);
      // Oil, mud and rain, drawn out along the flow of the air.
      c = mix(c, c * vec3(0.66, 0.60, 0.52), smoothstep(0.0, 0.6, gnoise(vec2(p.x * 6.0, p.y * 0.8)) + mid * 0.5) * 0.6);
      c *= 1.0 - min(rib, 1.0) * 0.16;
      gloss = 0.12;
    } else if (own < 0.22) { c = K(112.0, 112.0, 108.0) * (0.8 + 0.4 * fine); gloss = 0.5; }
    else if (own < 0.255) c = K(38.0, 38.0, 37.0) * (0.8 + 0.4 * fine);
    else if (own < 0.29) c = K(190.0, 189.0, 180.0) * (0.86 + 0.2 * fine);
    else if (own < 0.325) { c = K(46.0, 54.0, 58.0); gloss = 1.0; }
    else if (own < 0.36) c = mix(K(152.0, 124.0, 54.0), K(84.0, 80.0, 54.0), smoothstep(-0.15, 0.4, worn + fine * 0.2 - 0.1)) * (1.0 - min(rib, 1.0) * 0.12);
    else if (own < 0.40) { c = mix(K(120.0, 118.0, 112.0), K(44.0, 40.0, 37.0), smoothstep(-0.25, 0.25, worn + mid * 0.3)); c = mix(c, K(150.0, 146.0, 138.0), smoothstep(0.35, 0.6, gnoise(vW.xz * 5.0))); }
    else if (p.y > 50.0) {
      if (p.x * 1.0 + gnoise(vW.xz * 0.7) * 0.22 + gnoise(vW.xz * 2.6) * 0.14 + gnoise(vW.xz * 8.0) * 0.08 > 0.92) discard;
      c = mix(K(40.0, 36.0, 33.0), K(96.0, 90.0, 82.0), smoothstep(0.05, 0.6, gnoise(vW.xz * 1.9) + gnoise(vW.xz * 7.0) * 0.5) * 0.8) * (0.8 + 0.4 * fine);
      // Outwards the soot is only a stain on the mud.
      c = mix(c, K(92.0, 78.0, 61.0) * (0.85 + 0.3 * fine), smoothstep(0.42, 0.95, p.x + gnoise(vW.xz * 0.9 + 30.0) * 0.30 + gnoise(vW.xz * 3.7) * 0.22) * 0.9);
    } else c = mix(K(78.0, 58.0, 45.0), K(44.0, 39.0, 36.0), smoothstep(-0.3, 0.2, worn)) * (0.8 + 0.4 * fine);
    if (own < 0.19 || own > 0.325 && own < 0.36) { c *= 1.0 + ripple * 0.16; }`],
  [['linen'], `
    // Sheets, shirts and towels: white, cream, blue, some with stripes.
    float own = fract(vInfo.x + 0.001) * 2.3;
    c = own < 0.45 ? K(224.0, 221.0, 212.0) : own < 0.65 ? K(206.0, 194.0, 166.0) : own < 0.82 ? K(118.0, 138.0, 164.0) : mix(K(214.0, 208.0, 196.0), K(150.0, 76.0, 68.0), smoothstep(0.42, 0.5, abs(fract(p.x * 7.0) - 0.5)));
    c *= 0.94 + 0.1 * fine;`],
  [['sack'], `
    // Jute, bleached by the sun, with earth trickling out of the seams.
    c = mix(K(132.0, 116.0, 86.0), K(160.0, 144.0, 112.0), noise(vW.xz * 1.9 + vW.y * 4.0)) * (0.84 + 0.2 * fine + 0.14 * noise(vW.xz * 31.0 + vW.y * 27.0));
    c = mix(c, K(108.0, 90.0, 64.0), smoothstep(0.5, 0.8, noise(vW.xz * 4.3 + vW.y * 7.0)) * 0.6);
    n = normalize(n + vec3(gnoise(vW.xz * 5.0), 0.0, gnoise(vW.zx * 5.0)) * 0.35);`],
  [['tomb'], `
    // Granite and slate that has stood in the rain for a hundred years: lichen, moss, green at the foot. The hue tells the stones apart.
    float own = fract(vInfo.x + 0.001) * 2.2;
    c = mix(K(118.0, 114.0, 104.0), K(82.0, 82.0, 80.0), own) * (0.9 + 0.2 * fine + mid * 0.12);
    c = mix(c, K(156.0, 154.0, 132.0), smoothstep(0.30, 0.42, gnoise(vW.xz * 4.7 + own * 30.0) + (fine - 0.5) * 0.3) * 0.7);
    c = mix(c, K(76.0, 88.0, 48.0), smoothstep(0.05, 0.4, gnoise(vW.xz * 2.1 + own * 50.0 + 9.0) + (fine - 0.5) * 0.3) * 0.65);
    ao = 0.6 + 0.4 * smoothstep(-0.05, 0.2, vInfo.w);`],
  [['earth'], `
    // Dug earth, a few weeks old: dry crumbs, first weeds.
    c = mix(K(132.0, 112.0, 82.0), K(98.0, 81.0, 59.0), clamp(0.5 + mid * 0.7 + (fine - 0.5) * 0.6, 0.0, 1.0));
    c = mix(c, K(96.0, 106.0, 58.0), smoothstep(0.22, 0.5, gnoise(vW.xz * 2.3 + 11.0) + fine * 0.2) * 0.6);
    n = normalize(n + vec3(gnoise(vW.xz * 6.0), 0.0, gnoise(vW.zx * 6.0 + 5.0)) * 0.35);`],
  [['bark'], `
    float ridge = gnoise(vec2(p.x * 9.0 + gnoise(p * 1.3) * 1.5, p.y * 1.1)) * 0.7 + gnoise(vec2(p.x * 23.0, p.y * 3.0)) * vis(0.06) * 0.5;
    c = mix(K(74.0, 64.0, 52.0), K(134.0, 120.0, 99.0), clamp(0.45 + ridge * 0.8 + mid * 0.3, 0.0, 1.0));
    c = mix(c, K(86.0, 94.0, 56.0), smoothstep(0.1, 0.5, mid + n.y * 0.3 - 0.1) * 0.35);
    n = normalize(n + vec3(ridge, 0.0, -ridge) * 0.4);`],
  [['water'], `
    // Rain water with sky in it, green at the rim.
    c = mix(K(62.0, 70.0, 48.0), K(128.0, 142.0, 146.0), smoothstep(-0.3, 0.4, gnoise(vW.xz * 1.3 + 9.0) + n.x));
    gloss = 0.9;`],
  [['dung'], `
    // Straw and dung, forked up over the winter: dark and wet, with bright straw from yesterday. It thins out over the ground at its foot, p.y counts from the top.
    float foot = 2.6 - p.y - 0.12 - (gnoise(vW.xz * 2.1) * 0.5 + gnoise(vW.xz * 6.3) * 0.34 + gnoise(vW.xz * 19.0) * 0.16) * 0.8;
    if (foot < 0.0) discard;
    float fine1 = max(length(fwidth(vW.xz)) * 0.68, 0.003);
    Look b = straw_(vW.xz * 1.15, fine1 * 1.15), b2 = straw_(vW.zx * 0.8 + 3.0, fine1 * 0.8);
    float fork = gnoise(vW.xz * 2.7 + 11.0) * 0.7 + gnoise(vW.xz * 6.1) * 0.4, fresh = smoothstep(0.08, 0.34, gnoise(vW.xz * 0.9 + 4.0 + age * 30.0) * 0.8 + fork * 0.3 + b.h * 4.0 - 0.05);
    vec3 wet = mix(K(58.0, 47.0, 34.0), K(92.0, 75.0, 50.0), clamp(0.45 + fork * 0.45 + gnoise(vW.xz * 9.0) * 0.4 + mid * 0.2, 0.0, 1.0)) * mix(vec3(1.0), b2.c, 0.95);
    c = mix(wet, K(152.0, 132.0, 86.0) * mix(vec3(1.0), b.c, 0.95), fresh * 0.8 + 0.12);
    // Around the foot more straw than dung, trodden flat.
    c = mix(c, K(128.0, 110.0, 74.0) * mix(vec3(1.0), b.c, 1.0), (1.0 - smoothstep(0.0, 0.5, foot)) * 0.6);
    c *= 1.0 - 0.2 * smoothstep(0.0, 0.5, -fork) * vis(0.3);
    n = normalize(n + vec3(b.n.x, 0.0, -b.n.y) * 0.7 + vec3(gnoise(vW.xz * 3.3) + gnoise(vW.xz * 9.0) * 0.8, 0.0, gnoise(vW.zx * 3.3 + 9.0) + gnoise(vW.zx * 9.0 + 5.0) * 0.8) * 0.36);
    gloss = 0.08 * (1.0 - fresh);`],
  [['hide'], `
    // Hides: Norman cows are white with brown and brindled patches, some red-brown, some black and white. Horses bay or grey.
    int kind = int(fract(vInfo.x + 0.001) * 10.0);
    float patch0 = gnoise(vW.xz * 2.1 + 3.0) + gnoise(vW.xz * 5.7 + vW.y * 3.0) * 0.35, hair = gnoise(vec2(p.x * 19.0, p.y * 4.0)) * vis(0.06);
    float spots = smoothstep(0.02, 0.07, patch0 + 0.02);
    vec3 white = K(208.0, 198.0, 178.0), brown = K(96.0, 68.0, 48.0) * (1.0 + 0.5 * smoothstep(0.0, 0.5, gnoise(vec2(p.x * 8.0, p.y * 1.5))));
    c = kind == 0 ? mix(white, brown, spots) : kind == 1 ? mix(brown * 0.9, white, smoothstep(0.18, 0.26, patch0)) : kind == 2 ? mix(K(204.0, 198.0, 186.0), K(38.0, 34.0, 32.0), spots) : kind == 3 ? K(92.0, 60.0, 40.0) : K(150.0, 144.0, 134.0);
    c *= 1.0 + hair * 0.3;
    c = mix(c, K(112.0, 92.0, 66.0), smoothstep(0.25, 0.0, vInfo.w + mid * 0.1) * 0.6);
    gloss = 0.25;
    n = normalize(n + vec3(hair, 0.0, -hair) * 0.12);
    ao = 0.45 + 0.55 * smoothstep(-0.05, 0.3, vInfo.w);`],
  [['boat'], `
    c = K(92.0, 92.0, 66.0) * (0.85 + 0.2 * fine + 0.1 * mid);`],
  [['cloth'], `
    c = K(212.0, 206.0, 190.0) * (0.92 + 0.1 * mid);`],
];

/** What can happen to the things a program draws. Everything else is left out of it. */
interface Group { stuffs: Name[]; house?: boolean; rooms?: boolean; wet?: boolean; patches?: boolean; heaps?: boolean; looks?: LookName[] }
/**
 * Which stuffs share a program. One program with all of them needed 35 seconds on Windows, and everybody waited for it. Many small ones are
 * prepared side by side, and only those that the map needs.
 */
const GROUPS: Group[] = [
  { stuffs: ['stone', 'flags', 'trim', 'brick', 'chimney', 'timber', 'concrete', 'clay', 'plaster', 'core'], house: true, rooms: true },
  { stuffs: ['slate', 'tile', 'thatch', 'tin'], house: true },
  { stuffs: ['wood', 'rail', 'paint', 'planks', 'wattle', 'rug', 'dark', 'wire', 'iron', 'boat', 'cloth', 'sack', 'linen', 'water'], house: true, rooms: true, wet: true, patches: true },
  { stuffs: ['rubble', 'block', 'fallen'], heaps: true, looks: ['rubble'] },
  { stuffs: ['bank', 'coping'], looks: ['litter', 'grass'] },
  { stuffs: ['hay', 'tomb', 'earth', 'bark', 'dung', 'hide', 'skin'], wet: true, patches: true, looks: ['straw'] },
];
const LOOKUP = new Map<number, number>(GROUPS.flatMap((g, i) => g.stuffs.map((n): [number, number] => [STUFF[n], i])));
export const PROGRAMS = GROUPS.length;
/** The program that draws slates, tiles, thatch and tin. */
export const ROOFS = GROUPS.findIndex((g) => g.stuffs.includes('slate'));
export const programOf = (stuff: number): number => LOOKUP.get(stuff) ?? 2;

function fragment(g: Group, snow: boolean): string {
  const has = (...names: Name[]) => names.some((n) => g.stuffs.includes(n));
  const is = (names: Name[]) => names.map((n) => `s == ${STUFF[n]}`).join(' || ');
  const own = CASES.filter(([names]) => has(...names));
  return /* glsl */ `
in vec3 vW; in vec3 vN; in vec4 vInfo; in vec2 vSpot; flat in vec4 vState; flat in vec2 vBurnt;
uniform float uSnow;
layout(location = 0) out vec4 o;
vec3 K(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
/** One broken piece: mostly pale stone, some brick, slate and tile. */
vec3 masonry(float r) {
  vec3 a = mix(K(158.0, 147.0, 126.0), K(118.0, 112.0, 102.0), fract(r * 9.0));
  return r > 0.93 ? K(134.0, 100.0, 82.0) : r > 0.87 ? K(113.0, 109.0, 103.0) : r > 0.79 ? K(182.0, 174.0, 156.0) : a;
}
float px;
float vis(float size) { return clamp(size / px * 0.42 - 0.6, 0.0, 1.0); }
/** Courses of slates or tiles: returns shade, height step and a random number for each piece. */
vec3 courses(vec2 p, float wide, float high, float ragged) {
  float row = floor(p.y / high);
  float x = p.x / wide + mod(row, 2.0) * 0.5 + hash1(vec2(row, 3.0)) * ragged;
  vec2 id = vec2(floor(x), row);
  float fy = fract(p.y / high + (hash1(id + 7.0) - 0.5) * ragged * 0.25);
  float gap = smoothstep(0.0, 0.08, min(fract(x), 1.0 - fract(x)));
  return vec3(mix(1.0, gap, 0.35), fy, hash1(id));
}
${g.house ? LEFT_GLSL : ''}
${g.looks ? LOOKS_GLSL(g.looks) : ''}
void main() {
  px = max(length(fwidth(vW)), 0.004);
  float edge = 0.0;
  ${g.house ? 'if (gone(vInfo, vSpot, vState, edge)) discard;' : g.heaps ? 'if (vInfo.y > 0.5 && vInfo.w > vState.x) discard;' : ''}
  int s = int(vInfo.x + 0.5);
  vec3 n = normalize(vN);
  bool back = !gl_FrontFacing;
  if (back${has('hay') ? ` && s != ${STUFF.hay}` : ''}) n = -n;
  vec3 plain = n, c = vec3(0.4);
  float age = vState.w, gloss = 0.0, ao = 1.0;
  vec2 p = vSpot;
  float big = gnoise(vW.xz * 0.35 + age * 20.0), mid = gnoise(vW.xz * 1.4 + vW.y), fine = noise(vW.xz * 17.0 + vW.y * 13.0);
  ${own.map(([names, body]) => `if (${is(names)}) {${body}\n  }`).join(' else ')}
  ${g.rooms ? `bool indoor = vInfo.z > 0.5 && vInfo.z < 1.5 || s == ${STUFF.core};
  // Plaster dust and splinters on the floors.
  if (indoor && (s == ${STUFF.planks} || s == ${STUFF.flags})) c = mix(c, K(182.0, 173.0, 154.0) * (0.94 + 0.12 * fine), smoothstep(-0.1, 0.9, mid * 0.5 + big * 0.5 + vState.y * 1.1 + gnoise(vW.xz * 5.3) * 0.3 + gnoise(vW.xz * 23.0) * 0.16) * 0.5);
  // In a ruin the floor lies under weeks of dirt and rain. Boards and flags look out where it is thin, and chips of the walls and the roof lie on top, most of them in drifts.
  if (indoor && vState.y > 0.35 && (s == ${STUFF.planks} || s == ${STUFF.flags})) {
    float ruin = smoothstep(0.35, 0.7, vState.y), drift = gnoise(vW.xz * 0.62 + age * 40.0) * 0.8 + gnoise(vW.xz * 2.3 + 7.0) * 0.35;
    float thick = smoothstep(-0.42, 0.16, drift + gnoise(vW.xz * 7.1) * 0.2);
    vec3 dirt = mix(K(102.0, 93.0, 78.0), K(136.0, 127.0, 109.0), clamp(0.5 + drift * 0.6 + (fine - 0.5) * 0.35, 0.0, 1.0)) * (0.84 + 0.32 * noise(vW.xz * 41.0));
    c = mix(c * 0.8, dirt, ruin * (0.35 + 0.6 * thick));
    float many = ruin * smoothstep(-0.25, 0.5, drift);
    for (int i = 0; i < 2; i++) {
      float size = i == 0 ? 0.11 : 0.27;
      vec4 t = cells(vW.xz / size + float(i) * 17.0 + age * 9.0, 1.0);
      float bit = step(1.0 - many * (i == 0 ? 0.6 : 0.34), t.z) * smoothstep(0.05, 0.13, t.y - t.x) * vis(size * 0.8);
      float r = fract(t.z * 37.0);
      vec3 piece = r < 0.12 ? K(120.0, 86.0, 72.0) : r < 0.3 ? K(80.0, 80.0, 80.0) : r < 0.4 ? K(104.0, 88.0, 68.0) : mix(K(172.0, 162.0, 140.0), K(126.0, 118.0, 104.0), t.w);
      c = mix(c, piece * (0.85 + 0.25 * fine), bit * 0.9);
      // A dark line on the side away from the light, so that they lie on the floor and not in it.
      c *= 1.0 - 0.4 * step(1.0 - many * (i == 0 ? 0.6 : 0.34), t.z) * (1.0 - smoothstep(0.0, 0.08, t.y - t.x)) * vis(size * 0.8);
      n = normalize(n + vec3(t.w - 0.5, 0.0, fract(t.w * 7.0) - 0.5) * 0.7 * bit);
    }
  }` : 'const bool indoor = false;'}
  ${has('bank') ? '' : `if (back && s != ${STUFF.wire} && s != ${STUFF.cloth} && s != ${STUFF.linen} && s != ${STUFF.hay} && s != ${STUFF.skin}) {
    // Looking into the cut wall.
    c = K(74.0, 66.0, 56.0) * (0.8 + 0.4 * fine);
    n = vec3(0.0, 1.0, 0.0);
  }`}
  float ember = 0.0;
  ${g.house || g.heaps ? `// Fire and dust around holes.
  c = mix(c, K(46.0, 41.0, 37.0), edge * 0.3);
  c *= 1.0 - vState.y * 0.1;
  if (vBurnt.x > 0.0) {
    // Soot spreads over the roof from where it burns, and licks up the walls above doors and windows.
    float soot = clamp(vBurnt.x * 1.7 - 0.55 + big * 0.6 + mid * 0.5 + edge * 0.8 + (s <= 4 ? smoothstep(0.4, 2.6, vInfo.w) * 0.5 - 0.5 : 0.0), 0.0, 1.0);
    // Above doors and windows the flames came out: black tongues that thin out upwards. They travel in the fraction of the stuff.
    float tongue = s <= 4 && !indoor ? smoothstep(0.02, 0.62, fract(vInfo.x + 0.001) * 2.27 + (mid + gnoise(vW.xz * 2.7 + vW.y * 2.0)) * 0.22) : 0.0;
    soot = max(soot, tongue);
    c = mix(c, K(38.0, 34.0, 31.0) * (0.7 + 0.6 * fine), soot * 0.86);
    // The holes in the roof eat outwards with a glowing rim, and below them everything that is wood burns: seen from above a house is on fire inside.
    float lick = noise(vW.xz * 1.1 + vec2(uTime * 0.35, -uTime * 0.22)) * 0.55 + noise(vW.xz * 3.3 + vec2(-uTime * 0.9, uTime * 0.7)) * 0.45;
    ember = edge * vBurnt.y * smoothstep(0.35, 0.7, lick) * 0.8;
    ${g.rooms ? `if (indoor || s == ${STUFF.wood} || s == ${STUFF.core}) {
      // In some corners more than in others, and the beams are mostly charcoal by now.
      float seat = smoothstep(-0.25, 0.4, gnoise(vW.xz * 0.45 + age * 17.0) * 0.8 + gnoise(vW.xz * 1.7) * 0.3);
      float deep = smoothstep(0.42, 0.85, lick + seat * 0.22 - (indoor ? 0.0 : 0.14) + (fine - 0.5) * 0.18) * vBurnt.y * (0.35 + 0.65 * seat);
      c = mix(c, K(27.0, 24.0, 22.0) * (0.7 + 0.6 * fine), vBurnt.y * 0.88);
      ember = max(ember * 0.6, deep * (indoor ? 1.25 : 0.6));
    }` : ''}
    gloss *= 1.0 - soot;
  }` : ''}
  ${has('stone') ? `// Damp and dirt at the foot of walls.
  if (s <= 4 && !indoor && vInfo.y > 0.5) { c = mix(c, c * vec3(0.72, 0.74, 0.66), smoothstep(0.9, 0.0, vInfo.w + mid * 0.4) * 0.7); ao *= 0.72 + 0.28 * smoothstep(0.0, 1.2, vInfo.w); }` : ''}
  ${g.wet ? 'bool river = vInfo.z < -0.5;\n  if (river) { c *= mix(0.42, 0.72, smoothstep(0.2, 1.3, vInfo.w)); gloss = max(gloss, 0.6); }' : 'const bool river = false;'}
  ${snow ? `if (!indoor && !river) {
    ${has('wood') ? `// Wood that has stood in snow and thaw for weeks is dark.
    if (vInfo.y < 0.5 && (s == ${STUFF.wood} || s == ${STUFF.planks})) c *= vec3(0.58, 0.62, 0.70);` : ''}
    float lies = smoothstep(0.45, 0.72, n.y + mid * 0.16) * uSnow * 0.92;
    ${g.patches ? `// On carts, crates and animals only patches stay: most on hay and canvas, hardly any on bars, wheels and hides.
    if (vInfo.y < 0.5 && s != ${STUFF.tomb} && s != ${STUFF.earth} && s != ${STUFF.dung} && s != ${STUFF.wattle} && s != ${STUFF.water})
      lies *= smoothstep(0.02, 0.22, gnoise(vW.xz * 1.6 + 3.0) * 0.7 + gnoise(vW.xz * 5.3) * 0.35 + (s == ${STUFF.hay} || s == ${STUFF.cloth} ? 0.16 : s == ${STUFF.planks} ? 0.02 : -0.12));` : ''}
    ${has('hay') ? `// On straw it lies as a cap that ends in single stalks. The straw itself has stood in the rain since August and is grey.
    if (s == ${STUFF.hay}) {
      lies = uSnow * 0.93 * smoothstep(0.74, 1.06, plain.y * 1.22 + gnoise(vW.xz * 0.5 + 3.0) * 0.42 + gnoise(vW.xz * 2.3) * 0.12 + gnoise(vW.xz * 9.0 + vW.y * 4.0) * 0.26 + (fine - 0.5) * 0.3);
      c = mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1))) * vec3(1.16, 1.0, 0.74), 0.62) * 0.82;
    }` : ''}
    // Dung is warm inside. It steams and stays bare but for a few old crusts.
    ${has('dung') ? `if (s == ${STUFF.dung}) c = mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1))) * vec3(1.12, 0.98, 0.82), 0.55) * 0.62;
    if (s == ${STUFF.dung}) lies *= smoothstep(0.24, 0.42, gnoise(vW.xz * 1.3 + 3.0) * 0.8 + gnoise(vW.xz * 4.7) * 0.4);` : ''}
    ${g.heaps ? `// Heaps of stone: the snow fills the gaps and rounds everything off, only edges and beams look out.
    lies = uSnow * 0.93 * smoothstep(0.42, 0.66, plain.y * 0.95 + gnoise(vW.xz * 0.9) * 0.55 + gnoise(vW.xz * 4.1) * 0.22 - (s == ${STUFF.fallen} ? 0.42 : 0.12));` : ''}
    ${has('skin') ? `// None on what has burnt, and only a little on the paint.
    if (s == ${STUFF.skin}) lies *= fract(vInfo.x + 0.001) > 0.36 ? 0.0 : 0.8;` : ''}
    // Fire has melted it. On houses that burnt out days ago it has fallen again.
    lies *= 1.0 - max(smoothstep(0.0, 0.35, vBurnt.y), smoothstep(0.65, 0.95, vBurnt.x));
    n = normalize(mix(n, plain, lies * 0.8));
    c = mix(c, vec3(0.80, 0.84, 0.90), lies);
  }
  ${g.rooms ? `// Snow has fallen into a house without a roof: on floors and wall tops, thin and blown about.
  if (indoor && vState.y > 0.4) {
    float in1 = uSnow * smoothstep(0.4, 0.62, vState.y) * smoothstep(0.6, 0.85, plain.y) * (1.0 - max(smoothstep(0.0, 0.35, vBurnt.y), smoothstep(0.65, 0.95, vBurnt.x))) * smoothstep(-0.42, 0.05, gnoise(vW.xz * 0.8 + 5.0) * 0.6 + gnoise(vW.xz * 3.7) * 0.4 + fine * 0.2);
    n = normalize(mix(n, plain, in1 * 0.8));
    c = mix(c, vec3(0.80, 0.84, 0.90), in1 * 0.93);
  }` : ''}` : ''}
  // Rain darkens stone, wood and slate, most where it lands.
  if (!indoor) c *= 1.0 - uWet * mix(0.14, 0.42, smoothstep(-0.1, 0.6, n.y));
  float sun = sunlit(vW, n);
  // The more of the roof is gone, the more sky looks in.
  if (indoor) { sun = mix(sun, 0.5, vState.z); ao = mix(0.42, 0.85, max(vState.z, smoothstep(0.15, 0.6, vState.y))); }
  vec3 l = lit(c, n, sun, ao, vW);
  vec3 v = normalize(cameraPosition - vW), h = normalize(v + uSunDir);
  gloss = max(gloss, uWet * mix(0.3, 0.9, smoothstep(0.2, 0.8, n.y)));
  l += uSunCol * sun * gloss * pow(max(dot(n, h), 0.0), 22.0) * 0.14 + uSkyCol * gloss * pow(1.0 - max(dot(n, v), 0.0), 4.0) * 0.3;
  ${g.house || g.heaps ? '// Sunlit ground throws light back at the walls.\n  l += c * uSunCol * 0.13 * (0.5 - 0.5 * n.y) * ao;' : ''}
  // Red where it only smoulders, yellow where it burns.
  l += mix(vec3(0.95, 0.15, 0.015), vec3(2.3, 0.72, 0.11), smoothstep(0.3, 1.1, ember)) * ember;
  o = vec4(develop(l, vW), 1.0);
}`;
}

export function buildingMaterials(env: Env, state: THREE.Texture, snow: number, looks: Looks): { seen: THREE.ShaderMaterial[]; dark: THREE.ShaderMaterial } {
  const uniforms = { uState: { value: state }, uSnow: { value: snow }, ...noiseUniforms(), ...lookUniforms(looks) };
  return {
    seen: GROUPS.map((g) => litMaterial(env, { vertex: VERTEX, fragment: folded(fragment(g, snow > 0)), uniforms, side: THREE.DoubleSide })),
    // The shadow stays that of the whole house when the roof is opened for the player.
    dark: depthMaterial(VERTEX, uniforms, `${NOISE_GLSL}\n${LEFT_GLSL}\nin vec3 vW; in vec4 vInfo; in vec2 vSpot; flat in vec4 vState;
      void main() { float e; vec4 st = vState; st.x = st.x < -50.0 ? st.x : 1000.0; if (gone(vInfo, vSpot, st, e)) discard; }`),
  };
}
