import * as THREE from 'three';
import type { Env } from '../core/light.ts';
import { litMaterial } from '../core/light.ts';
import { NOISE_GLSL, folded, lattice } from '../core/noise.ts';
import { depthMaterial } from '../core/shadows.ts';
import { STUFF } from './shape.ts';

/** What is left of a wall or roof. Shared by the picture and the shadow. State: x = cut height, y = damage, z = opened, w = chance. */
const LEFT_GLSL = /* glsl */ `
uniform highp sampler2D uState;
bool gone(vec4 info, vec2 spot, vec3 w, vec4 st, out float edge) {
  edge = 0.0;
  int s = int(info.x + 0.5);
  if (info.y < 0.5) return false;
  if (info.w > st.x) return true;
  float d = st.y;
  // Nothing stays up higher than the walls that could still carry it.
  if (d > 0.28 && s != 14 && s < 25 && info.w > mix(9.0, 0.5, smoothstep(0.28, 0.98, d)) * 1.7 + 1.0 + 1.6 * noise(w.xz * 0.9)) return true;
  // What stands on the ground floor stays, table tops too.
  bool downstairs = info.z > 1.1 && info.z < 1.4 && info.w <= 2.1;
  if (d <= 0.0 || s == 14 || s == 25 || s == 26 || downstairs || s == 11 && info.w < 0.5 || s == 12) return false;
  float n = noise(w.xz * 0.42 + st.w * 40.0) * 0.6 + noise(w.xz * 1.3 + st.w * 9.0) * 0.28 + noise(w.xz * 4.1 + w.y * 2.0) * 0.12;
  // Furniture upstairs (inside = 1.25) goes where its floor goes.
  bool loose = info.z > 1.1 && info.z < 1.4 && info.w > 2.1;
  if (s >= 5 && s <= 8 && info.z < 1.1 || s == 11 || s == 9 && info.z > 1.5 || loose) {
    // Roof skin falls in first, rafters and floors later.
    float k = s == 9 && !loose ? smoothstep(0.45, 0.95, d) : smoothstep(0.04, 0.72, d);
    float left = n - k * 1.02 + 0.02;
    edge = 1.0 - smoothstep(0.0, 0.09, left);
    return left < 0.0;
  }
  // Walls lose their tops and stay standing longest at the corners.
  float top = mix(30.0, 0.35, smoothstep(0.28, 1.0, d)) * (0.35 + 1.3 * n);
  // Even of a flattened house some pieces of wall stay up.
  float stump = smoothstep(0.62, 0.74, noise(w.xz * 0.27 + st.w * 70.0)) * (0.8 + 2.6 * noise(w.xz * 1.1 + 5.0));
  if (d > 0.28) top = min(top, mix(9.0, 0.5, smoothstep(0.28, 0.98, d)) * (0.3 + 1.4 * n));
  top = max(top, stump);
  edge = 1.0 - smoothstep(0.0, 0.5, top - info.w);
  return info.w > top;
}`;

const VERTEX = /* glsl */ `
in vec4 aInfo; in vec2 aSpot;
uniform highp sampler2D uState;
out vec3 vW; out vec3 vN; out vec4 vInfo; out vec2 vSpot; flat out vec4 vState; flat out vec2 vBurnt;
void main() {
  vBurnt = aInfo.y > 0.5 ? texelFetch(uState, ivec2(int(aInfo.y + 0.5), 1), 0).xy : vec2(0.0);
  vState = aInfo.y > 0.5 ? texelFetch(uState, ivec2(int(aInfo.y + 0.5), 0), 0) : vec4(1000.0, 0.0, 0.0, 0.5);
  vW = position; vN = normal; vInfo = aInfo; vSpot = aSpot;
  // Rubble rises as the house falls.
  int kind = int(aInfo.x + 0.5);
  if ((kind == 14 || kind == 25 || kind == 26 && aInfo.z < 0.5) && aInfo.y > 0.5) {
    // As long as the house stands there is none.
    if (vState.y < 0.16) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vW.y = position.y - aInfo.w + mix(-4.0, aInfo.w, smoothstep(0.16, 0.4, vState.y) * (0.45 + 0.55 * smoothstep(0.3, 1.0, vState.y)));
  }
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
    vec2 q = s == 0 ? p * vec2(2.3, 3.4) : s == 12 ? p * 1.8 : p * vec2(1.6, 2.6);
    vec4 t = cells(q + mid * 0.12, 0.85);
    float joint = smoothstep(0.02, 0.16, t.y - t.x);
    vec3 a = mix(K(150.0, 138.0, 116.0), K(124.0, 116.0, 104.0), t.z);
    a = mix(a, K(166.0, 146.0, 112.0), step(0.74, t.w));
    c = mix(K(166.0, 155.0, 132.0), a, mix(0.7, joint, vis(0.3))) * (0.9 + 0.2 * fine);
    n = normalize(n + vec3(gnoise(q * 3.0), 0.0, gnoise(q * 3.0 + 9.0)) * 0.18 * vis(0.2));
    if (s == 16) { vec4 u = cells(p * vec2(2.4, 1.3) + 3.0, 0.7); c = K(160.0, 150.0, 128.0) * (0.78 + 0.3 * u.z + 0.14 * fine) * mix(0.72, 1.0, smoothstep(0.03, 0.14, u.y - u.x)); c = mix(c, K(118.0, 118.0, 84.0), smoothstep(0.1, 0.6, big + mid * 0.7) * 0.4); }`],
  [['rubble'], `
    // Broken masonry in all sizes, each piece tilted its own way, with plaster dust in the hollows.
    vec2 q1 = vW.xz * 2.3 + vW.y * 0.7 + mid * 0.3, q2 = vW.xz * 5.6 + vW.y * 1.4, q3 = vW.xz * 11.0 + vW.y * 5.0;
    vec4 k1 = cells(q1, 1.0), k2 = cells(q2, 1.0), k3 = cells(q3, 1.0);
    float e1 = step(0.55, k1.z) * smoothstep(0.05, 0.13, k1.y - k1.x), e2 = step(0.3, k2.z) * smoothstep(0.05, 0.14, k2.y - k2.x) * vis(0.2), e3 = smoothstep(0.04, 0.16, k3.y - k3.x) * vis(0.1);
    vec3 powder = K(166.0, 155.0, 135.0) * (0.86 + 0.2 * fine + 0.18 * big);
    float dust = smoothstep(-0.25, 0.5, mid * 0.7 + big * 0.6 + 0.12);
    c = mix(masonry(k3.w) * (0.62 + 0.38 * e3), powder, 0.35 + dust * 0.5);
    c = mix(c, masonry(k2.w) * (0.75 + 0.5 * k2.z), e2 * (1.0 - dust * 0.6));
    c = mix(c, masonry(k1.w) * (0.75 + 0.4 * k1.z), e1 * (1.0 - dust * 0.35));
    vec2 lean = (vec2(k3.z, k3.w) - 0.5) * 0.7 * e3 * (1.0 - dust * 0.7) + (vec2(k2.w, fract(k2.z * 7.0)) - 0.5) * 1.3 * e2 + (vec2(k1.w, fract(k1.z * 7.0)) - 0.5) * 1.1 * e1;
    n = normalize(n + vec3(lean.x, 0.0, lean.y));
    ao = 0.62 + 0.38 * max(max(e1, e2), dust * 0.8);`],
  [['brick', 'chimney'], `
    vec3 t = courses(p, 0.23, 0.075, 0.0);
    float joint = smoothstep(0.06, 0.16, t.y) * t.x;
    c = mix(K(120.0, 72.0, 54.0), K(143.0, 90.0, 67.0), t.z);
    c = mix(K(150.0, 134.0, 112.0), c, mix(0.8, joint, vis(0.09)));
    c *= 0.9 + 0.15 * big + 0.1 * fine;
    if (s == 15) c *= mix(1.0, 0.42, smoothstep(0.4, 1.0, p.y));`],
  [['timber'], `
    // Beams with clay and straw between.
    float bx = abs(fract(p.x / 0.62) - 0.5) * 0.62, by = abs(fract(p.y / 1.35 + 0.08) - 0.5) * 1.35;
    float slant = abs(fract((p.x + p.y * 0.8) / 2.48) - 0.5) * 2.48;
    float beam = max(max(smoothstep(0.235, 0.245, bx), smoothstep(0.585, 0.6, by)), smoothstep(1.17, 1.18, slant) * 0.9);
    c = mix(K(190.0, 172.0, 136.0) * (0.92 + 0.16 * mid), K(74.0, 58.0, 44.0) * (0.8 + 0.4 * noise(p * vec2(60.0, 9.0))), beam);`],
  [['concrete'], `
    c = K(142.0, 138.0, 128.0) * (0.9 + 0.12 * mid + 0.1 * fine); c *= 1.0 - 0.2 * smoothstep(0.2, 0.6, gnoise(vec2(p.x * 1.6, p.y * 0.3)));`],
  [['clay', 'plaster'], `
    c = (s == 4 ? K(186.0, 164.0, 126.0) : K(176.0, 164.0, 140.0)) * (0.94 + 0.1 * mid + 0.06 * fine); c = mix(c, K(140.0, 122.0, 96.0), smoothstep(0.35, 0.6, mid + big) * 0.5);`],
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
    c = mix(c, K(176.0, 168.0, 140.0), smoothstep(0.86, 0.95, noise(vW.xz * 7.0)) * 0.5);
    gloss = 0.35 * (1.0 - moss);`],
  [['tile'], `
    vec3 t = courses(p, 0.19, 0.16, 0.05);
    c = mix(K(122.0, 74.0, 54.0), K(150.0, 98.0, 70.0), t.z);
    c = mix(c, K(92.0, 64.0, 53.0), step(0.84, t.z) * 0.8);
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
    float wave = sin(p.x * 6.28318 / 0.09);
    vec2 id = floor(vec2(p.x / 0.8, p.y / 1.9));
    c = mix(K(100.0, 99.0, 95.0), K(102.0, 70.0, 52.0), clamp(hash1(id + 5.0) * 0.8 + mid * 0.5 + smoothstep(0.9, 1.0, fract(p.y / 1.9)) * 0.4, 0.0, 1.0));
    c *= 1.0 + wave * 0.16 * vis(0.09);
    gloss = 0.4;`],
  [['wood', 'rail'], `
    float grain = noise(vec2(p.x * 46.0, p.y * 6.0)) - 0.5;
    c = (s == 9 ? K(98.0, 78.0, 58.0) : K(134.0, 122.0, 102.0)) * (1.0 + grain * 0.4 + mid * 0.16);`],
  [['paint'], `
    float line = smoothstep(0.0, 0.06, abs(fract(p.x / 0.16) - 0.5));
    vec3 a = age < 0.3 ? K(104.0, 120.0, 118.0) : age < 0.55 ? K(92.0, 106.0, 84.0) : age < 0.75 ? K(178.0, 170.0, 150.0) : K(116.0, 74.0, 58.0);
    c = a * mix(1.0, 0.7 + 0.3 * line, vis(0.1)) * (0.9 + 0.2 * fine);`],
  [['planks'], `
    float line = smoothstep(0.0, 0.05, abs(fract(p.x / 0.18) - 0.5));
    c = K(134.0, 110.0, 82.0) * (0.86 + 0.24 * hash1(vec2(floor(p.x / 0.18), 4.0))) * mix(0.95, 0.6 + 0.4 * line, vis(0.12)) * (0.92 + 0.16 * noise(vec2(p.x * 40.0, p.y * 5.0)));`],
  [['core'], `
    // The core of a wall that the player looks into: rubble and mortar between two dressed faces.
    vec4 t = cells(p * 5.2, 0.9);
    c = mix(K(126.0, 114.0, 95.0), mix(K(150.0, 139.0, 118.0), K(108.0, 101.0, 90.0), t.z), smoothstep(0.03, 0.14, t.y - t.x) * vis(0.2)) * (0.86 + 0.2 * fine);
    n = vec3(0.0, 1.0, 0.0);`],
  [['wattle'], `
    // Willow rods woven in and out around upright sticks.
    float row = floor(p.y / 0.042), stick = p.x / 0.36;
    float over = sin((stick + mod(row, 2.0)) * 3.14159), round1 = 1.0 - abs(fract(p.y / 0.042) - 0.5) * 2.0;
    float grain = noise(vec2(p.x * 7.0, row * 3.7)), v = vis(0.05);
    c = mix(K(96.0, 80.0, 60.0), K(142.0, 124.0, 98.0), hash1(vec2(row, floor(stick * 0.25)))) * (0.8 + 0.4 * grain);
    c *= mix(0.72, (0.35 + 0.65 * round1) * (0.72 + 0.28 * over), v);
    n = normalize(n + vec3(n.z, 0.0, -n.x) * cos(stick * 3.14159) * 0.35 * v);`],
  [['rug'], `
    // Woven: stripes, a border, faded in the middle.
    vec2 q = p * vec2(1.0, 1.0);
    float stripe = step(0.5, fract(q.y * 5.0 + age * 3.0)), hue = fract(vInfo.x) * 2.2;
    vec3 base1 = hue < 0.35 ? K(122.0, 62.0, 50.0) : hue < 0.65 ? K(82.0, 92.0, 106.0) : K(116.0, 108.0, 74.0);
    c = mix(base1, base1 * 0.62 + K(150.0, 138.0, 112.0) * 0.3, stripe * 0.7) * (0.85 + 0.3 * noise(q * vec2(60.0, 90.0)) * vis(0.03));`],
  [['block'], `
    // A piece of wall that came down whole: stone or brick inside, plaster on one face.
    vec4 t = cells(vW.xz * 4.2 + vW.y * 5.0, 0.9);
    c = mix(masonry(fract(t.w * 0.8)), K(178.0, 168.0, 146.0), step(0.6, fract(age * 7.0 + floor(vW.x) * 0.37 + floor(vW.z) * 0.61)) * 0.6) * (0.6 + 0.45 * smoothstep(0.03, 0.15, t.y - t.x)) * (0.85 + 0.3 * fine);
    n = normalize(n + vec3(t.z - 0.5, 0.0, t.w - 0.5) * 0.35);`],
  [['fallen'], `
    float grain = noise(vec2(p.x * 9.0, p.y * 70.0)) - 0.5;
    c = mix(K(118.0, 98.0, 74.0), K(52.0, 45.0, 39.0), smoothstep(0.35, 0.75, noise(floor(vW.xz * 0.6) + age * 9.0))) * (1.0 + grain * 0.6);`],
  [['dark'], `
    c = K(30.0, 32.0, 34.0); gloss = 0.8;`],
  [['bank'], `
    // Earth bank: overgrown with grass, ivy and moss, bare earth and roots where it is steep or worn.
    // Its foot frays into the ground (p.y = across the bank, 0 to 6) instead of ending in a straight line.
    if (min(p.y, 6.0 - p.y) < 0.62 + gnoise(vW.xz * 1.7) * 0.42 + gnoise(vW.xz * 5.3 + 9.0) * 0.34 + (fine - 0.5) * 0.12) discard;
    float side = vW.x * 0.8 + vW.z * 0.6, low = vW.y * 1.7;
    vec4 t = cells(vec2(side, low) * 2.3, 1.0);
    float grit = noise(vec2(side, low) * 23.0), blade = noise(vec2(side * 34.0, vW.y * 5.0)) * 0.6 + noise(vec2(side * 75.0 + 9.0, vW.y * 9.0)) * 0.4;
    float green = smoothstep(-0.3, 0.12, mid * 0.6 + big * 0.5 + gnoise(vec2(side, low) * 1.1) * 0.45 + n.y * 0.55 + 0.06);
    float root = smoothstep(0.42, 0.5, noise(vec2(side * 3.1 + noise(vec2(vW.y * 3.0, side)) * 1.6, vW.y * 0.9)));
    vec3 earth = K(94.0, 80.0, 58.0) * (0.55 + 0.35 * t.z + 0.5 * grit) * mix(0.75, 1.0, root);
    vec4 ivy = cells(vec2(side, low) * 7.5 + 3.0, 1.0);
    vec3 grass = mix(K(74.0, 88.0, 44.0), K(120.0, 122.0, 66.0), blade * blade) * (0.55 + 0.75 * blade);
    vec3 leaf = mix(K(48.0, 66.0, 34.0), K(82.0, 100.0, 50.0), ivy.z) * (1.15 - ivy.x * 0.9);
    if (uSnow > 0.0) { grass = mix(grass, K(138.0, 122.0, 88.0) * (0.5 + 0.7 * blade), uSnow * 0.9); leaf = mix(leaf, K(96.0, 82.0, 60.0) * (1.1 - ivy.x * 0.8), uSnow * 0.8); }
    c = mix(earth, mix(grass, leaf, smoothstep(0.05, 0.3, gnoise(vec2(side, low) * 0.7 + 8.0))), green);
    n = normalize(n + (vec3(blade, grit, ivy.w) - 0.5) * 0.7 * (1.0 - smoothstep(0.45, 0.8, n.y)));
    // The top, where the hedge grows: leaf litter, tufts of grass, old stools cut back every ten years.
    float flat1 = smoothstep(0.45, 0.8, n.y);
    if (flat1 > 0.0) {
      vec4 lit1 = cells(vW.xz * 6.3, 1.0), tuft = cells(vW.xz * 1.9 + mid * 0.4, 1.0), stool = cells(vW.xz * 0.95 + 7.0, 0.8);
      float straw = noise(vec2(vW.x * 31.0 + mid * 6.0, vW.z * 9.0)) * 0.5 + noise(vec2(vW.x * 8.0, vW.z * 29.0 + mid * 6.0)) * 0.5;
      vec3 litter = mix(K(112.0, 97.0, 72.0), K(82.0, 76.0, 54.0), lit1.z) * (1.18 - lit1.x * 0.7) * (0.8 + 0.4 * grit);
      vec3 tufts = mix(mix(K(82.0, 94.0, 48.0), K(126.0, 126.0, 72.0), tuft.w), K(140.0, 124.0, 90.0), min(uSnow, 0.9)) * (0.6 + 0.8 * straw);
      vec3 upper = mix(litter, tufts, smoothstep(0.55, 0.25, tuft.x + (straw - 0.5) * 0.3) * step(0.25, tuft.z));
      upper = mix(upper, K(64.0, 54.0, 44.0) * (0.7 + 0.6 * straw), (1.0 - smoothstep(0.10, 0.17, stool.x + grit * 0.05)) * step(0.45, stool.z));
      c = mix(c, upper, flat1);
      n = normalize(n + vec3(lit1.z - 0.5, 0.0, lit1.w - 0.5) * 0.5 * flat1);
    }
    n = normalize(n + vec3(gnoise(vW.xz * 3.0), 0.0, gnoise(vW.xz * 3.0 + 20.0)) * 0.4);
    ao = mix(0.72, 0.95, flat1);`],
  [['wire', 'iron'], `
    c = K(92.0, 82.0, 72.0) * (0.8 + 0.4 * fine); gloss = 0.3;`],
  [['hay'], `
    // Combed downwards: tresses, single stalks, bleached on top, brown and damp where the rain does not dry.
    float lock = gnoise(vec2(p.x * 4.1 + gnoise(p * 1.7) * 0.7, p.y * 0.9)), fine1 = gnoise(vec2(p.x * 11.0 + lock * 1.5, p.y * 2.3)) * vis(0.09), stalk = gnoise(vec2(p.x * 31.0, p.y * 5.0)) * vis(0.035);
    float mess = gnoise(vW.xz * 5.7 + vW.y) * 0.6 + gnoise(vW.xz * 13.0 - vW.y * 3.0) * vis(0.08) * 0.6;
    // Loose hay trodden into the grass around it.
    bool loose = vInfo.w < 0.11 && n.y > 0.9;
    if (loose && p.y < 1.05 && mess * 0.9 + 0.55 > p.y * 1.35) discard;
    c = mix(K(118.0, 102.0, 68.0), K(184.0, 168.0, 122.0), clamp(0.1 + n.y * 0.7 + big * 0.3 + lock * 0.3 + mess * 0.35, 0.0, 1.0)) * (1.0 + fine1 * 0.75 + stalk * 0.8 + mess * 0.3);
    if (loose) c = K(170.0, 156.0, 110.0) * (1.0 + mess * 0.7);
    n = normalize(n + vec3(lock + fine1 * 1.4, 0.0, -lock - fine1 * 1.4) * 0.36 + vec3(mess, 0.0, gnoise(vW.zx * 5.0 + 7.0)) * 0.4);
    ao = loose ? 0.9 : mix(0.62, 1.0, smoothstep(0.0, 1.1, vInfo.w));`],
  [['linen'], `
    // Sheets, shirts and towels: white, cream, blue, some with stripes.
    float own = fract(vInfo.x + 0.001) * 2.3;
    c = own < 0.45 ? K(224.0, 221.0, 212.0) : own < 0.65 ? K(206.0, 194.0, 166.0) : own < 0.82 ? K(118.0, 138.0, 164.0) : mix(K(214.0, 208.0, 196.0), K(150.0, 76.0, 68.0), smoothstep(0.42, 0.5, abs(fract(p.x * 7.0) - 0.5)));
    c *= 0.94 + 0.1 * fine;`],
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
    // Straw and dung, forked up over the winter: dark and wet, steaming, with bright straw from yesterday.
    float st = gnoise(vec2(vW.x * 17.0 + mid * 5.0, vW.z * 5.0)) * 0.5 + gnoise(vec2(vW.x * 5.0, vW.z * 19.0 + mid * 5.0)) * 0.5;
    c = mix(K(92.0, 79.0, 58.0), K(124.0, 107.0, 76.0), clamp(0.5 + mid * 0.6 + st * 0.5, 0.0, 1.0));
    c = mix(c, K(158.0, 142.0, 98.0) * (1.0 + st * 0.4), smoothstep(0.12, 0.42, gnoise(vW.xz * 1.7 + 4.0) + st * 0.5) * 0.75);
    c = mix(c, K(82.0, 94.0, 48.0) * (0.8 + st * 0.6), smoothstep(0.3, 0.5, gnoise(vW.xz * 1.1 + 31.0) + fine * 0.1) * 0.7);
    n = normalize(n + vec3(st + mid * 0.6, 0.0, gnoise(vW.zx * 4.0) - st) * 0.5);`],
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
interface Group { stuffs: Name[]; house?: boolean; rooms?: boolean; wet?: boolean; patches?: boolean; heaps?: boolean }
/**
 * Which stuffs share a program. One program with all of them needed 35 seconds on Windows, and everybody waited for it. Many small ones are
 * prepared side by side, and only those that the map needs.
 */
const GROUPS: Group[] = [
  { stuffs: ['stone', 'flags', 'trim', 'brick', 'chimney', 'timber', 'concrete', 'clay', 'plaster', 'core'], house: true, rooms: true },
  { stuffs: ['slate', 'tile', 'thatch', 'tin'], house: true },
  { stuffs: ['wood', 'rail', 'paint', 'planks', 'wattle', 'rug', 'dark', 'wire', 'iron', 'boat', 'cloth', 'linen', 'water'], house: true, rooms: true, wet: true, patches: true },
  { stuffs: ['rubble', 'block', 'fallen'], heaps: true },
  { stuffs: ['bank'] },
  { stuffs: ['hay', 'tomb', 'earth', 'bark', 'dung', 'hide'], wet: true, patches: true },
];
const LOOKUP = new Map<number, number>(GROUPS.flatMap((g, i) => g.stuffs.map((n): [number, number] => [STUFF[n], i])));
export const PROGRAMS = GROUPS.length;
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
void main() {
  px = max(length(fwidth(vW)), 0.004);
  float edge = 0.0;
  ${g.house ? 'if (gone(vInfo, vSpot, vW, vState, edge)) discard;' : g.heaps ? 'if (vInfo.y > 0.5 && vInfo.w > vState.x) discard;' : ''}
  int s = int(vInfo.x + 0.5);
  vec3 n = normalize(vN);
  bool back = !gl_FrontFacing;
  if (back) n = -n;
  vec3 plain = n, c = vec3(0.4);
  float age = vState.w, gloss = 0.0, ao = 1.0;
  vec2 p = vSpot;
  float big = gnoise(vW.xz * 0.35 + age * 20.0), mid = gnoise(vW.xz * 1.4 + vW.y), fine = noise(vW.xz * 17.0 + vW.y * 13.0);
  ${own.map(([names, body]) => `if (${is(names)}) {${body}\n  }`).join(' else ')}
  ${g.rooms ? `bool indoor = vInfo.z > 0.5 && vInfo.z < 1.5 || s == ${STUFF.core};
  // Plaster dust and splinters on the floors.
  if (indoor && (s == ${STUFF.planks} || s == ${STUFF.flags})) c = mix(c, K(182.0, 173.0, 154.0) * (0.94 + 0.12 * fine), smoothstep(-0.1, 0.9, mid * 0.5 + big * 0.5 + vState.y * 1.1 + gnoise(vW.xz * 5.3) * 0.3 + gnoise(vW.xz * 23.0) * 0.16) * 0.5);` : 'const bool indoor = false;'}
  ${has('bank') ? '' : `if (back && s != ${STUFF.wire} && s != ${STUFF.cloth} && s != ${STUFF.linen}) {
    // Looking into the cut wall.
    c = K(74.0, 66.0, 56.0) * (0.8 + 0.4 * fine);
    n = vec3(0.0, 1.0, 0.0);
  }`}
  float ember = 0.0;
  ${g.house || g.heaps ? `// Fire and dust around holes.
  c = mix(c, K(46.0, 41.0, 37.0), edge * 0.6);
  c *= 1.0 - vState.y * 0.18;
  if (vBurnt.x > 0.0) {
    // Soot spreads over the roof from where it burns, and licks up the walls above doors and windows.
    float soot = clamp(vBurnt.x * 1.7 - 0.55 + big * 0.6 + mid * 0.5 + edge * 0.8 + (s <= 4 ? smoothstep(0.4, 2.6, vInfo.w) * 0.5 - 0.5 : 0.0), 0.0, 1.0);
    c = mix(c, K(38.0, 34.0, 31.0) * (0.7 + 0.6 * fine), soot * 0.86);
    ember = edge * vBurnt.y * smoothstep(0.3, 0.75, noise(vW.xz * 3.1 + vec2(uTime * 0.5, -uTime * 0.3)));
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
    ${g.heaps ? `// Heaps of stone: the snow fills the gaps and rounds everything off, only edges and beams look out.
    lies = uSnow * 0.93 * smoothstep(0.42, 0.66, plain.y * 0.95 + gnoise(vW.xz * 0.9) * 0.55 + gnoise(vW.xz * 4.1) * 0.22 - (s == ${STUFF.fallen} ? 0.42 : 0.12));` : ''}
    n = normalize(mix(n, plain, lies * 0.8));
    c = mix(c, vec3(0.80, 0.84, 0.90), lies);
  }` : ''}
  // Rain darkens stone, wood and slate, most where it lands.
  if (!indoor) c *= 1.0 - uWet * mix(0.14, 0.42, smoothstep(-0.1, 0.6, n.y));
  float sun = sunlit(vW, n);
  // The more of the roof is gone, the more sky looks in.
  if (indoor) { sun = mix(sun, 0.5, vState.z); ao = mix(0.42, 0.85, max(vState.z, smoothstep(0.15, 0.6, vState.y))); }
  vec3 l = lit(c, n, sun, ao, vW);
  vec3 v = normalize(cameraPosition - vW), h = normalize(v + uSunDir);
  gloss = max(gloss, uWet * mix(0.3, 0.9, smoothstep(0.2, 0.8, n.y)));
  l += uSunCol * sun * gloss * pow(max(dot(n, h), 0.0), 22.0) * 0.14 + uSkyCol * gloss * pow(1.0 - max(dot(n, v), 0.0), 4.0) * 0.3;
  l += vec3(1.7, 0.42, 0.07) * ember;
  o = vec4(develop(l, vW), 1.0);
}`;
}

export function buildingMaterials(env: Env, state: THREE.Texture, snow: number): { seen: THREE.ShaderMaterial[]; dark: THREE.ShaderMaterial } {
  const uniforms = { uState: { value: state }, uSnow: { value: snow }, uLattice: { value: lattice() } };
  return {
    seen: GROUPS.map((g) => litMaterial(env, { vertex: VERTEX, fragment: folded(fragment(g, snow > 0)), uniforms, side: THREE.DoubleSide })),
    // The shadow stays that of the whole house when the roof is opened for the player.
    dark: depthMaterial(VERTEX, uniforms, `${NOISE_GLSL}\n${LEFT_GLSL}\nin vec3 vW; in vec4 vInfo; in vec2 vSpot; flat in vec4 vState;
      void main() { float e; vec4 st = vState; st.x = 1000.0; if (gone(vInfo, vSpot, vW, st, e)) discard; }`),
  };
}
