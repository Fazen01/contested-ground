import * as THREE from 'three';
import type { BattleMap, SideView, SoldierView, TeamView, Vec2 } from '../../shared/index.ts';
import { SURFACES, clamp } from '../../shared/index.ts';
import { Banks, floorHeight, groundHeight } from '../core/height.ts';
import type { Env } from '../core/light.ts';
import { litMaterial } from '../core/light.ts';
import { hash01 } from '../core/noise.ts';
import { Blood } from './blood.ts';
import type { Shadows } from '../core/shadows.ts';
import { depthMaterial } from '../core/shadows.ts';
import type { Box } from '../plants/plants.ts';
import type { Model, Skeleton, V3 } from './model.ts';
import { loadModels } from './model.ts';
import type { Person } from './moves.ts';
import { blanket } from './blanket.ts';
import { shellFrame } from './load.ts';
import type { Faces } from './faces.ts';
import { FACE_GLSL, fitFaces } from './faces.ts';
import { moment } from './moves.ts';
import type { Pose } from './solve.ts';
import { K, KEYS, SLOTS, SLOT_OTHER, SLOT_WEAPON, Solver, apply, euler, m3, mul } from './solve.ts';

export type Nation = 'us' | 'de' | 'su';
/** Colours as on a photo, in the order of the materials in art/men/soldier.py. */
const COLOURS: Record<Nation, V3[]> = {
  us: [[196, 148, 118], [78, 58, 40], [255, 255, 255], [111, 105, 83], [84, 76, 56], [86, 83, 60], [70, 51, 37], [110, 106, 78], [74, 76, 49], [50, 51, 50], [96, 62, 38], [84, 58, 36], [122, 116, 78], [104, 102, 76], [120, 36, 30], [228, 226, 218]],
  su: [[198, 150, 120], [88, 68, 46], [255, 255, 255], [118, 110, 82], [104, 98, 73], [100, 96, 74], [44, 38, 33], [130, 118, 88], [62, 69, 46], [52, 53, 53], [112, 66, 38], [62, 42, 29], [118, 114, 79], [112, 108, 102], [150, 30, 25], [228, 226, 218]],
  de: [[196, 148, 118], [96, 74, 48], [255, 255, 255], [91, 95, 82], [82, 84, 79], [102, 102, 84], [42, 37, 33], [104, 104, 78], [74, 79, 70], [42, 43, 46], [80, 54, 36], [44, 36, 30], [112, 110, 84], [80, 60, 42], [66, 76, 65], [228, 226, 218]],
};
/** Which army a team belongs to, by its template. */
export const nationOf = (template: string, side = 'allied'): Nation => (template.startsWith('su') ? 'su' : template.startsWith('de') || (side === 'axis' && !template.startsWith('us')) ? 'de' : 'us');
const PART = { helmet: 1, pack: 2, medic: 3, radio: 4, leader: 5, belt: 6, bandage: 7, sling: 8, cap: 9, fur: 10, cape: 11, drum: 12 } as const;
const ROWS = 512;
/** The bone of the chest, which carries the pack. */
const SLOT_BACK = 3;

/** Where somebody was hit, on the resting body: height and to the side. Chest, belly, shoulder, thighs, arm, lower leg. */
const WOUNDS = [[0.09, 1.27], [-0.10, 1.20], [0.05, 1.07], [-0.17, 1.38], [0.12, 0.80], [-0.12, 0.72], [0.30, 1.31], [0.15, 0.42]] as const;

export const MAN_VERTEX = /* glsl */ `
in vec2 aPart; in vec4 aPaint;
in vec4 aMan;   // row, optional parts, tone, hidden height
in vec4 aFoot;  // x, ground, z, second tone
uniform highp sampler2D uBones;
uniform vec3 uPalette[16];
// Weapons and blankets follow a single bone. Bodies (slot below 0) follow up to four.
uniform float uSlot;
in vec4 aBone; in vec4 aWeight;
#if defined(CLOSE) && CLOSE
${FACE_GLSL}
#endif
out vec3 vW; out vec3 vN; out vec3 vC; out vec3 vRest; out vec3 vKind; out float vOver; flat out int vMat; flat out float vWhite; flat out float vLuck; flat out float vBrim; flat out float vCold; flat out vec3 vHair; flat out vec3 vWound;
const vec2 wounds[8] = vec2[8](${WOUNDS.map(([x, y]) => `vec2(${x.toFixed(3)}, ${y.toFixed(3)})`).join(', ')});
void main() {
  vLuck = fract(aMan.z * 43.7 + aFoot.w * 17.3 + 3.0);
  // Something on his head that shades the face, and the colour of his eyebrows.
  vBrim = float(((int(aMan.y + 0.5) >> 1) | (int(aMan.y + 0.5) >> 9) | (int(aMan.y + 0.5) >> 10)) & 1);
  vCold = float((int(aMan.y + 0.5) >> 14) & 1);
  vHair = uPalette[1] * mix(vec3(0.35), vec3(2.0, 2.35, 2.9), smoothstep(-0.6, 1.0, aMan.z));
  int row = int(aMan.x + 0.5);
  vec4 a = vec4(0.0), b = vec4(0.0), c = vec4(0.0);
  if (uSlot >= 0.0) {
    int s = int(uSlot + 0.5) * 3;
    a = texelFetch(uBones, ivec2(s, row), 0); b = texelFetch(uBones, ivec2(s + 1, row), 0); c = texelFetch(uBones, ivec2(s + 2, row), 0);
  } else for (int i = 0; i < 4; i++) {
    if (aWeight[i] <= 0.0) continue;
    int s = int(aBone[i] + 0.5) * 3;
    a += aWeight[i] * texelFetch(uBones, ivec2(s, row), 0); b += aWeight[i] * texelFetch(uBones, ivec2(s + 1, row), 0); c += aWeight[i] * texelFetch(uBones, ivec2(s + 2, row), 0);
  }
  vec3 at = position, face = normal;
#if defined(CLOSE) && CLOSE
  if (uSlot < 0.0) wearFace(at, face, vLuck);
#endif
  vec4 p = vec4(at, 1.0);
  vW = vec3(dot(a, p), dot(b, p), dot(c, p));
  int part = int(aPart.x + 0.5);
  if (part > 0 && ((int(aMan.y + 0.5) >> part) & 1) == 0) vW = aFoot.xyz;
  vN = normalize(vec3(dot(a.xyz, face), dot(b.xyz, face), dot(c.xyz, face)));
  int mat = int(aPart.y + 0.5);
  vMat = mat;
  vC = uPalette[mat] * aPaint.rgb * aPaint.rgb * 4.0;
  // The black uniform of the German tank men.
  if ((mat == 3 || mat == 4 || mat == 14) && ((int(aMan.y + 0.5) >> 15) & 1) == 1) vC = vec3(0.024, 0.024, 0.026) * aPaint.rgb * aPaint.rgb * 4.0;
  // White smock and trousers over everything. Some have only the smock.
  vWhite = 0.0;
  if (uSlot < 0.0 && ((int(aMan.y + 0.5) >> 14) & 1) == 1) vWhite = mat == 3 || mat == 4 && aFoot.w > -0.55 ? 1.0 : mat == 8 ? 0.6 : 0.0;
  if (vWhite > 0.9) vC = mix(vec3(0.56, 0.575, 0.58), vec3(0.43, 0.42, 0.39), aMan.z * 0.5 + 0.5) * aPaint.rgb * aPaint.rgb * 4.0;
  // No two uniforms have faded alike.
  if (mat == 3) vC *= vec3(1.0 + aMan.z * 0.2, 1.0 + aMan.z * 0.17, 1.0 + aMan.z * 0.1);
  if (mat == 4 || mat == 5 || mat == 8) vC *= vec3(1.0 + aFoot.w * 0.2, 1.0 + aFoot.w * 0.18, 1.0 + aFoot.w * 0.14);
  // Sunburnt, pale, dirty: and hair from fair to black.
  if (mat == 0) vC *= mix(vec3(0.70, 0.64, 0.60), vec3(0.98, 0.96, 0.94), aFoot.w * 0.5 + 0.5);
  if (mat == 1) vC *= mix(vec3(0.35), vec3(2.0, 2.35, 2.9), smoothstep(-0.6, 1.0, aMan.z));
  vKind = vec3(mat <= 2 ? 1.0 : 0.0, mat == 8 || mat == 9 ? 1.0 : mat == 6 || mat == 11 || mat == 10 ? 0.55 : 0.0, aPaint.a);
  vRest = position;
  // Bits 16 to 21: he has been hit, where, and how much of it has come through the cloth.
  int hit = int(aMan.y + 0.5) >> 16;
  vWound = uSlot < 0.0 && (hit & 1) == 1 ? vec3(wounds[(hit >> 1) & 7], 0.055 + 0.022 * float((hit >> 4) & 3)) : vec3(0.0);
  vOver = vW.y - aFoot.y - aMan.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
/** CLOSE: for the army screen, where a man fills the picture. From the air none of that could be seen, so there it is left out of the program. */
export const MAN_FRAGMENT = /* glsl */ `
in vec3 vW; in vec3 vN; in vec3 vC; in vec3 vRest; in vec3 vKind; in float vOver; flat in int vMat; flat in float vWhite; flat in float vLuck; flat in float vBrim; flat in float vCold; flat in vec3 vHair; flat in vec3 vWound;
uniform float uBoost, uDetail, uQuilt, uSlot;
layout(location = 0) out vec4 o;
void main() {
  if (vOver < 0.0 && vOver < (noise(vW.xz * 11.0) - 0.7) * 0.3) discard;
  vec3 n = normalize(vN);
  // The inside of collars and flaps. At the outline of a body back sides show up too, but there the normal is right as it is.
  if (dot(n, cameraPosition - vW) < -0.3 * distance(cameraPosition, vW)) n = -n;
  float ao = vKind.z;
  vec3 c = vC;
  if (uDetail > 0.0 && vKind.x < 0.5) {
    // Woven cloth, wear and Norman mud.
    float w = noise(vRest.xy * 210.0 + vRest.z * 90.0) + noise(vRest.zy * 95.0);
    c *= 1.0 + (w - 1.0) * 0.12 * uDetail * (1.0 - vKind.y);
    float blot = noise(vRest.xy * 13.0 + vRest.z * 17.0);
    c *= 0.93 + 0.14 * blot;
    if (uSlot >= 0.0) {
#if CLOSE
    float along = vRest.z, across = vRest.y * 1.3 + vRest.x;
    if (vMat == 10) {
      // Oiled walnut: long dark streaks, fine pores, darker where hands and years have been.
      float bend = noise(vec2(along * 5.0, across * 9.0)) * 0.5;
      float band = noise(vec2(along * 3.0, across * 62.0 + bend * 7.0)), fine = noise(vec2(along * 22.0, across * 420.0 + bend * 20.0));
      c *= 0.62 + 0.62 * band + 0.24 * (fine - 0.5);
      c = mix(c, c * vec3(0.62, 0.55, 0.5), smoothstep(0.5, 0.9, blot) * 0.6);
      n = normalize(n + vec3(0.0, (fine - 0.5) * 0.10, 0.0));
    } else if (vMat == 9) {
      // Phosphated or blued steel: scratched along, bright where it rubs.
      float scratch = noise(vec2(along * 26.0, across * 700.0)), rub = noise(vRest.zy * 60.0) * 0.6 + noise(vRest.zx * 190.0) * 0.4;
      float bent = clamp(length(fwidth(n)) / max(length(fwidth(vRest)), 1e-5) * 0.0035, 0.0, 1.0);
      c *= 0.86 + 0.28 * scratch;
      c = mix(c, vec3(0.19, 0.185, 0.175), smoothstep(0.35, 0.8, bent * 0.8 + rub * 0.35 - 0.05) * 0.55);
    }
#endif
    } else {
    if (uQuilt > 0.5 && vWhite < 0.5 && (vMat == 3 || vMat == 4) && vRest.y > 0.42) {
      // Quilted: seams that run down the body, along the sleeves and down the legs, with the padding swelling between them.
      vec2 arm = vec2(abs(vRest.x) - 0.17, vRest.y - 1.41), dir = normalize(vec2(0.52, -0.40));
      bool sleeve = vMat == 3 && dot(arm, dir) > 0.03 && abs(vRest.x) > 0.19;
      float turn = vMat == 4 && vRest.y < 0.86 ? atan(vRest.z, abs(vRest.x) - 0.105) * 11.0 / 6.2832 : sleeve ? atan(vRest.z, dot(arm, vec2(dir.y, -dir.x))) * 9.0 / 6.2832 : atan(vRest.x, vRest.z) * 26.0 / 6.2832;
      float seam = abs(fract(turn) - 0.5) * 2.0;
      c *= 0.84 + 0.24 * smoothstep(0.0, 0.5, 1.0 - seam);
      c *= 1.0 - 0.34 * smoothstep(0.86, 0.97, seam);
    }
#if CLOSE
    float px = max(length(fwidth(vRest)), 1e-5), near = clamp(0.0042 / px - 0.5, 0.0, 1.0) * (vWhite > 0.5 ? 0.8 : 1.0);
    if (near > 0.0 && (vMat == 3 || vMat == 4 || vMat == 5)) {
      // Creases: across the sleeves, slanting over chest and back, bunched at the knees. Sharp ridges with soft valleys between them.
      vec2 arm1 = vec2(abs(vRest.x) - 0.17, vRest.y - 1.41), dir1 = vec2(0.7926, -0.6097);
      float t = dot(arm1, dir1), sleeve1 = vMat == 3 ? smoothstep(0.10, 0.20, t) * step(0.19, abs(vRest.x)) : 0.0;
      vec2 body = vec2(vRest.x * 5.5 + vRest.z * 7.0, vRest.y * 15.0 + abs(vRest.x) * 16.0 + vRest.z * 5.0);
      vec2 cuff = vec2(vRest.z * 11.0 + dot(arm1, vec2(dir1.y, -dir1.x)) * 9.0, t * 30.0 + vRest.z * 6.0);
      vec2 leg = vec2(vRest.x * 8.0 + 3.0, vRest.y * 14.0 - vRest.z * 11.0 + abs(vRest.x) * 5.0);
      vec2 w0 = (vMat == 3 ? mix(body, cuff, step(0.5, sleeve1)) : leg) + vLuck * 23.0;
      w0 += gnoise2(w0 * 0.55) * 0.9;
      float f1 = 1.0 - min(abs(gnoise(w0)) * 2.4, 1.0), f2 = 1.0 - min(abs(gnoise(w0 * 2.1 + 9.0)) * 2.4, 1.0);
      float where = clamp(0.35 + gnoise(w0 * 0.23 + 60.0) * 1.3 + (vMat == 4 ? exp(-pow((vRest.y - 0.50) / 0.10, 2.0)) * 0.5 : exp(-pow((vRest.y - 1.02) / 0.07, 2.0)) * 0.5) + sleeve1 * 0.25, 0.08, 1.0);
      float fold = (f1 * f1 * 0.65 + f2 * f2 * 0.35) * where, bump = fold * 0.0030 * near;
      vec3 dx = dFdx(vW), dy = dFdy(vW), r1 = cross(dy, n), r2 = cross(n, dx);
      float det = dot(dx, r1);
      vec3 lean = sign(det) * (dFdx(bump) * r1 + dFdy(bump) * r2), bent = abs(det) * n - lean;
      if (dot(bent, bent) > 0.0) n = normalize(bent);
      c *= mix(1.0, 0.86 + 0.24 * fold, near * 0.9);
      // Sun and washing have bleached shoulders and ridges, sweat has darkened the armpits and the back.
      c = mix(c, c * vec3(1.16, 1.15, 1.12), fold * 0.4 * near + smoothstep(0.4, 0.9, n.y) * 0.22);
      float wetback = smoothstep(0.35, 1.0, exp(-dot(arm1, arm1) * 90.0) * 0.6 + smoothstep(0.02, 0.09, vRest.z) * 0.35 + (noise(vRest.xy * 9.0 + vLuck * 17.0) - 0.5) * 0.5);
      if (vMat == 3) c *= 1.0 - 0.26 * wetback;
      // Mud from lying down: elbows, belly, knees. Rubbed in and dried, without an edge, or it would look like camouflage.
      float low1 = exp(-pow((vRest.y - 0.50) / 0.10, 2.0)) * smoothstep(0.05, -0.03, vRest.z) + exp(-pow((t - 0.29) / 0.06, 2.0)) * step(0.19, abs(vRest.x)) + 0.35 * exp(-pow((vRest.y - 1.08) / 0.12, 2.0)) * smoothstep(0.0, -0.08, vRest.z) + smoothstep(0.42, 0.1, vRest.y) * 0.8;
      float grain1 = noise(vRest.xy * 190.0 + vRest.z * 170.0) * 0.55 + noise(vRest.xy * 74.0 + vRest.z * 61.0) * 0.45;
      float mudd = clamp(low1, 0.0, 1.0) * smoothstep(0.15, 0.95, grain1 + fold * 0.35) + 0.10 * smoothstep(0.5, 0.9, grain1);
      c = mix(c, vec3(0.175, 0.138, 0.095), mudd * 0.55 * near);
      c *= mix(1.0, 0.86, near);
    }
    if (near > 0.0 && (vMat == 7 || vMat == 12)) {
      // Webbing and canvas: a coarse weave with dirty edges.
      float weave = sin(vRest.y * 2600.0) * sin((vRest.x + vRest.z) * 2600.0) * clamp(0.0011 / px - 0.4, 0.0, 1.0);
      c *= (1.0 + weave * 0.12) * mix(1.0, 0.72 + 0.44 * noise(vRest.xy * 37.0 + vRest.z * 31.0 + vLuck * 11.0), near);
    }
#endif
    c = mix(c, vec3(0.120, 0.094, 0.062), smoothstep(0.62, 0.0, vRest.y) * smoothstep(0.25, 0.8, blot) * 0.62);
    }
  }
  if (vWound.z > 0.0 && (vMat == 3 || vMat == 4 || vMat == 5)) {
    // Wool drinks it: a dark, damp stain without a sharp edge, on both sides of the body.
    vec2 q = (vRest.xy - vWound.xy) * vec2(1.15, 0.85);
    float stain = smoothstep(vWound.z, vWound.z * 0.35, length(q) + gnoise(vRest.xy * 13.0 + vWound.xy * 40.0) * 0.045);
    c = mix(c, c * vec3(0.30, 0.09, 0.08) + vec3(0.010, 0.0008, 0.0008), stain * 0.88);
  }
  float matt = vMat == 8 && uSlot < 0.0 ? 0.34 : 1.0;
#if CLOSE
  if (vMat == 8 && uDetail > 0.0 && vWhite < 0.1 && uSlot < 0.0) {
    // Paint with cork or sand in it, so that nothing shines: rubbed, scratched and dusty after a month.
    // From above a pixel is larger than the grain, so there only the mean of it is left.
    float seen = clamp(0.0022 / max(length(fwidth(vRest)), 1e-5) - 0.4, 0.0, 1.0);
    float g1 = mix(0.5, noise(vRest.xz * 900.0 + vRest.y * 700.0), seen), g2 = mix(0.5, noise(vRest.zy * 260.0 + vRest.x * 210.0), seen);
    n = normalize(n + (vec3(g1, g2, mix(0.5, noise(vRest.xy * 880.0 + vRest.z * 300.0), seen)) - 0.5) * 0.34 * uDetail);
    c *= 0.84 + 0.30 * g1 * uDetail;
    float worn = smoothstep(0.66, 0.78, noise(vRest.xz * 41.0 + vRest.y * 57.0 + vLuck * 30.0) * 0.62 + g2 * 0.38);
    c = mix(c, c * 1.45 + 0.012, worn * 0.55);
    float line = smoothstep(0.86, 0.91, noise(vec2(vRest.x * 30.0 + vRest.y * 22.0, vRest.z * 520.0 + vRest.x * 240.0 + vLuck * 90.0)));
    c = mix(c, vec3(0.13, 0.12, 0.105), line * 0.32 * seen);
    c = mix(c, vec3(0.20, 0.165, 0.115), smoothstep(0.35, 0.85, noise(vRest.xz * 11.0 + vLuck * 40.0)) * 0.3 * smoothstep(-0.1, 0.8, n.y));
  }
  // Measured on the resting head: eyes 0.0294 m to each side at a height of 1.6396 m, the chin at 1.54 m, the face looks along -z.
  bool face = uSlot < 0.0 && uDetail > 0.0 && vRest.y > 1.48 && vRest.z < 0.02 && (vMat == 0 || vMat == 2 && vRest.y < 1.66);
  float under = 1.0;
  vec2 eye = vec2(abs(vRest.x) - 0.0294, vRest.y - 1.6396);
  if (face && vMat == 2) {
    float r = length(eye), a = atan(eye.y, eye.x);
    vec3 iris = vLuck < 0.4 ? vec3(0.095, 0.052, 0.028) : vLuck < 0.72 ? vec3(0.105, 0.155, 0.185) : vec3(0.105, 0.110, 0.055);
    iris *= 0.45 + 0.5 * noise(vec2(a * 7.0, r * 300.0)) * smoothstep(0.0024, 0.005, r);
    c = mix(vec3(0.33, 0.295, 0.265), vec3(0.17, 0.115, 0.095), smoothstep(0.0066, 0.0130, r));
    c = mix(c, iris, smoothstep(0.0064, 0.0056, r));
    c *= mix(1.0, 0.35, smoothstep(0.0046, 0.0058, r) * smoothstep(0.0072, 0.0060, r));
    c = mix(c, vec3(0.006), smoothstep(0.0027, 0.0021, r));
    // The upper lid throws its shade on the ball.
    c *= mix(1.0, 0.34, smoothstep(-0.0005, 0.0062, eye.y));
    ao = 0.8;
  }
  if (face && vMat == 0) {
    vec3 q = vRest;
    float side = abs(q.x), front = -q.z, seed = vLuck * 50.0;
    // Pores, freckles, blood below the skin of cheeks, nose and ears.
    float pore = noise(q.xy * 1100.0 + q.z * 800.0) * 0.6 + noise(q.xy * 430.0 + q.z * 370.0) * 0.4;
    c *= 0.93 + 0.14 * pore;
    c = mix(c, c * vec3(1.08, 0.84, 0.78), smoothstep(0.35, 0.8, noise(q.xy * 31.0 + q.z * 23.0 + seed)) * 0.45);
    // Lashes along the lid, the fold above it, eyebrows with single hairs.
    float lid = length(eye / vec2(0.0158, 0.0080));
    c *= 1.0 - 0.62 * (1.0 - smoothstep(0.0, 0.30, abs(lid - 1.02))) * smoothstep(-0.2, 0.55, eye.y / 0.0080);
    c *= 1.0 - 0.30 * (1.0 - smoothstep(0.0, 0.30, abs(lid - 1.75))) * smoothstep(0.1, 0.8, eye.y / 0.0080);
    float arch = 0.0165 + 0.0046 * (1.0 - pow((eye.x - 0.004) / 0.021, 2.0)), strand = noise(vec2(side * 1500.0 + eye.y * 900.0, eye.y * 420.0));
    float brow = smoothstep(0.0044, 0.0014, abs(eye.y - arch) + strand * 0.0014) * smoothstep(0.0215, 0.012, abs(eye.x - 0.003));
    c = mix(c, vHair * 0.55, brow * (0.55 + 0.35 * strand) * uDetail);
    // Days without a razor or soap.
    float beard = smoothstep(1.604 + smoothstep(0.035, 0.072, side) * 0.05, 1.588 + smoothstep(0.035, 0.072, side) * 0.04, q.y) * smoothstep(1.492, 1.522, q.y) * smoothstep(0.0, 0.035, front);
    beard *= 1.0 - (1.0 - smoothstep(0.7, 1.1, length(vec2(side / 0.024, (q.y - 1.572) / 0.0085)))) * smoothstep(0.09, 0.11, front);
    float hair = 0.72 + 0.56 * noise(q.xy * 900.0 + q.z * 700.0);
    c = mix(c, c * vec3(0.50, 0.50, 0.53), beard * hair * mix(0.38, 0.95, fract(vLuck * 3.7)) * uDetail);
    if (vLuck > 0.9) c = mix(c, vHair * 0.5 * hair, smoothstep(0.034, 0.026, side) * smoothstep(1.5835, 1.5865, q.y) * smoothstep(1.601, 1.596, q.y) * smoothstep(0.10, 0.115, front) * 0.85);
    float dirt = noise(q.xy * 34.0 + q.z * 29.0 + seed) * 0.65 + noise(q.xy * 110.0 + q.z * 90.0 + seed) * 0.35;
    c = mix(c, vec3(0.135, 0.095, 0.065), smoothstep(0.52, 0.86, dirt + (fract(vLuck * 7.0) - 0.5) * 0.2) * 0.42 * uDetail);
  }
  if (face) {
    // Below the rim of the helmet hardly any sky and no sun reaches the forehead.
    float rim = vBrim * smoothstep(1.622, 1.668, vRest.y);
    ao *= 1.0 - 0.55 * rim;
    under = 1.0 - 0.8 * vBrim * smoothstep(1.648, 1.668, vRest.y);
  }
#endif
#if CLOSE
  if (vMat == 0 && !face && uSlot < 0.0 && uDetail > 0.0) {
    // Hands that dig, carry and clean weapons: blood in the knuckles, earth in every crease.
    float blood = noise(vRest.xy * 58.0 + vRest.z * 71.0 + vLuck * 13.0), crease = noise(vRest.xy * 260.0 + vRest.z * 310.0), grime = noise(vRest.zy * 83.0 + vRest.x * 67.0 + vLuck * 31.0);
    c *= mix(vec3(0.80, 0.80, 0.82), vec3(1.0, 0.87, 0.83), blood) * (0.88 + 0.2 * crease);
    c = mix(c, vec3(0.115, 0.085, 0.062), smoothstep(0.42, 0.85, grime * 0.7 + crease * 0.3) * 0.5);
  }
#endif
  // Whitewash on helmets, put on with a rag and half rubbed off again.
  if (vMat == 8 && vWhite > 0.1) {
    // Strokes of a rag around the dome, thin on top where hands and branches rub, chips down to the paint.
    float round1 = atan(vRest.x, vRest.z + 0.02), stroke = noise(vec2(round1 * 5.0 + vLuck * 40.0, vRest.y * 210.0)) * 0.6 + noise(vec2(round1 * 17.0, vRest.y * 520.0 + vLuck * 20.0)) * 0.4;
    float rub = noise(vRest.xz * 24.0 + vRest.y * 19.0 + vLuck * 50.0) * 0.55 + noise(vRest.zy * 83.0 + vRest.x * 71.0) * 0.3 + noise(vRest.xz * 260.0 + vRest.y * 220.0) * 0.15;
    float lime = smoothstep(0.30, 0.52, rub + (stroke - 0.5) * 0.35 + 0.05);
    c = mix(c, vec3(0.46, 0.465, 0.455) * (0.78 + 0.30 * stroke), lime * 0.93);
    c = mix(c, vec3(0.20, 0.17, 0.13), smoothstep(0.55, 0.9, noise(vRest.xz * 15.0 + vLuck * 30.0)) * 0.22);
  }
  if (vKind.x < 0.5) c *= 1.0 - uWet * 0.22;
  c *= uBoost;
  // Men in the shade of a hedge must still be found.
  vec3 help = c * uSkyCol * (uBoost - 1.0) * 1.6;
  float sun = sunlit(vW, n);
#if CLOSE
  sun *= under;
#endif
  // Weeks in the open: sunburnt, some paler.
  if (vKind.x > 0.5) c *= mix(vec3(0.70, 0.67, 0.65), vec3(0.58, 0.52, 0.485), fract(vLuck * 5.3)) * mix(vec3(1.0), vec3(1.42, 1.50, 1.58), vCold); // Winter: pale, and the film is exposed for snow.
  vec3 l = lit(c, n, sun, 0.35 + 0.65 * ao, vW);
  vec3 v = normalize(cameraPosition - vW), h = normalize(v + uSunDir);
  float gloss = max(vKind.y, uWet * 0.6);
  gloss *= matt;
  l += uSunCol * sun * gloss * pow(max(dot(n, h), 0.0), 26.0) * 0.16;
  l += uSkyCol * gloss * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.16;
#if CLOSE
  if (uDetail > 0.0 && (vMat == 9 || vMat == 8 || vMat == 10)) {
    // The world mirrored in metal and oiled wood: bright sky above, dark grass below, the low sun.
    vec3 r = reflect(-v, n);
    vec3 world = mix(vec3(0.05, 0.06, 0.025), uSkyCol * 1.25 + uHazeCol * 0.35, smoothstep(-0.12, 0.3, r.y)) * (0.4 + 0.6 * ao);
    world += uSunCol * sun * pow(max(dot(r, uSunDir), 0.0), vMat == 9 ? 48.0 : 20.0) * (vMat == 9 ? 1.6 : 0.5);
    float edge = pow(1.0 - max(dot(n, v), 0.0), 4.0);
    l += world * (vMat == 9 ? 0.060 + edge * 0.30 : vMat == 8 ? 0.018 + edge * 0.10 : 0.028 + edge * 0.16) * uDetail;
  }
#endif
  l += help;
  // Skin lets some light through.
  l += c * uSunCol * vec3(0.26, 0.085, 0.045) * vKind.x * sun * clamp(0.35 - abs(dot(n, uSunDir)), 0.0, 1.0);
#if CLOSE
  if (face) {
    // A film of sweat on the skin, and the sky in the wet eye.
    l += (uSunCol * sun * pow(max(dot(n, h), 0.0), 16.0) * 0.022 + uSkyCol * pow(1.0 - max(dot(n, v), 0.0), 4.0) * 0.05) * (vMat == 0 ? 1.0 : 0.0);
    if (vMat == 2) l += (uSkyCol * 0.9 + uSunCol * sun * 0.5) * smoothstep(0.00135, 0.0006, length(vec2(vRest.x - sign(vRest.x) * 0.0294 + 0.0017, vRest.y - 1.6416)));
  }
#endif
  o = vec4(develop(l, vW), 1.0);
}`;

/**
 * A thin rim around each man, so that he is found when the camera is higher up: a warm pale grey for one's own men, red for the enemy, none for the dead.
 * One must see a soldier first, and only then that he is easy to find. So it is less than a pixel wide, half clear, and comes slowly with the height.
 * It is his own outline, grown a little and laid on the ground along the line of sight. So it never covers him, and trees and walls hide it as they hide him.
 */
const RIM_VERTEX = /* glsl */ `
in vec2 aPart; in vec4 aBone; in vec4 aWeight;
in vec4 aMan;   // row, optional parts, 1 = own -1 = enemy, how clear
in vec4 aFoot;  // x, ground, z
uniform highp sampler2D uBones;
uniform vec2 uScreen;
uniform float uRim;
flat out vec2 vSide; out vec3 vW;
void main() {
  vSide = aMan.zw;
  int row = int(aMan.x + 0.5), part = int(aPart.x + 0.5);
  vec4 a = vec4(0.0), b = vec4(0.0), c = vec4(0.0);
  for (int i = 0; i < 4; i++) {
    if (aWeight[i] <= 0.0) continue;
    int s = int(aBone[i] + 0.5) * 3;
    a += aWeight[i] * texelFetch(uBones, ivec2(s, row), 0); b += aWeight[i] * texelFetch(uBones, ivec2(s + 1, row), 0); c += aWeight[i] * texelFetch(uBones, ivec2(s + 2, row), 0);
  }
  vec4 p = vec4(position, 1.0);
  vec3 w = vec3(dot(a, p), dot(b, p), dot(c, p)), n = vec3(dot(a.xyz, normal), dot(b.xyz, normal), dot(c.xyz, normal));
  if (part > 0 && ((int(aMan.y + 0.5) >> part) & 1) == 0) w = aFoot.xyz;
  // Down to the ground, seen from the camera.
  float low = aFoot.y + 0.1;
  w = cameraPosition + (w - cameraPosition) * ((cameraPosition.y - low) / max(cameraPosition.y - w.y, 0.1));
  vW = w;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  vec2 out1 = (viewMatrix * vec4(n, 0.0)).xy;
  gl_Position.xy += out1 / max(length(out1), 0.2) * uRim * 2.0 / uScreen * gl_Position.w;
  // All of it at one depth, a little above the ground: so every pixel is coloured once, however many arms and legs lie over each other there.
  vec4 f = projectionMatrix * viewMatrix * vec4(aFoot.x, aFoot.y + 0.35, aFoot.z, 1.0);
  gl_Position.z = f.z / f.w * gl_Position.w;
}`;
const RIM_FRAGMENT = /* glsl */ `
flat in vec2 vSide; in vec3 vW;
uniform vec3 uOwn, uFoe;
layout(location = 0) out vec4 o;
void main() {
  vec3 c = vSide.x > 0.0 ? uOwn : uFoe;
  // On dark ground a little clearer.
  o = vec4(c * mix(1.0, 0.62, uNight * (1.0 - uLamp)), min(vSide.y * mix(1.5, 1.0, sunlitStill(vW, vec3(0.0, 1.0, 0.0))), 0.9));
}`;

interface Mind {
  from: Pose;
  last: Pose;
  key: string;
  mix: number;
  span: number;
  x0: number; y0: number; x1: number; y1: number; tick: number;
  heading: number;
  person: Person;
  muzzle: V3 | null;
  /** A dead man does not move any more: where he lay and how, when his bones were last worked out. */
  rest?: { x: number; y: number; h: number; size: number; heading: number; hold: Person['hold']; bones: Float32Array };
  seen: number;
  shotAt: number;
  /** Where he has walked through standing crops since the last time it was painted. */
  trail: Vec2[];
  /** In a hatch: how far he stands out of it. Below 0: not known yet. */
  up: number;
}

/** One shape, drawn for many men at once. */
export class Crowd {
  readonly geometry = new THREE.InstancedBufferGeometry();
  private man: THREE.InstancedBufferAttribute;
  private foot: THREE.InstancedBufferAttribute;
  private meshes: THREE.Mesh[] = [];
  count = 0;
  constructor(shape: THREE.BufferGeometry, max: number, material: THREE.Material | null, scene: THREE.Scene, dark: THREE.Material | null, shade: THREE.Scene, order = 0) {
    this.geometry.index = shape.index;
    for (const [name, a] of Object.entries(shape.attributes)) this.geometry.setAttribute(name, a);
    this.man = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.foot = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    for (const a of [this.man, this.foot]) a.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('aMan', this.man);
    this.geometry.setAttribute('aFoot', this.foot);
    for (const [s, m] of [[scene, material], [shade, dark]] as const) {
      if (!m) continue;
      const mesh = new THREE.Mesh(this.geometry, m);
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      mesh.renderOrder = order;
      s.add(mesh);
      this.meshes.push(mesh);
    }
  }
  add(row: number, flags: number, tone: number, hidden: number, x: number, h: number, z: number, tone2: number): void {
    const i = this.count++;
    this.man.setXYZW(i, row, flags, tone, hidden);
    this.foot.setXYZW(i, x, h, z, tone2);
  }
  done(): void {
    this.geometry.instanceCount = this.count;
    for (const m of this.meshes) m.visible = this.count > 0;
    if (!this.count) return;
    for (const a of [this.man, this.foot]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.count * 4);
      a.needsUpdate = true;
    }
  }
}

/** What one army needs: its men, and the weapons in its file. */
export interface Army { nations: Partial<Record<Nation, { skeleton: Skeleton; man: Model }>>; weapons: Record<string, Model> }
export interface MenAssets extends Army { }
let assets: Promise<MenAssets> | null = null;
let east: Promise<Army> | null = null;
const folder = () => `${import.meta.env.BASE_URL}models/`;
/** withEast: the Red Army too. Otherwise its files are fetched when its first team shows up. */
export async function loadMen(withEast = false): Promise<MenAssets> {
  assets ??= Promise.all([loadModels(`${folder()}men-us.bin`, 'man'), loadModels(`${folder()}men-de.bin`, 'man'), loadModels(`${folder()}weapons.bin`, 'thing')]).then(([us, de, w]) => ({
    nations: { us: { skeleton: us.skeleton!, man: us.models['man']! }, de: { skeleton: de.skeleton!, man: de.models['man']! } }, weapons: { ...w.models },
  }));
  const west = await assets;
  if (!withEast) return west;
  const more = await loadEast();
  return { nations: { ...west.nations, ...more.nations }, weapons: { ...west.weapons, ...more.weapons } };
}
export function loadEast(): Promise<Army> {
  east ??= Promise.all([loadModels(`${folder()}men-su.bin`, 'man'), loadModels(`${folder()}weapons-su.bin`, 'thing')])
    .then(([su, w]) => ({ nations: { su: { skeleton: su.skeleton!, man: su.models['man']! } }, weapons: w.models }));
  return east;
}

/** Whose colours a weapon wears. */
export const armyOf = (weapon: string): Nation => (/k98|kar98|g43|mp40|mg42|fg42|p38|panzer|granat|geball|grw|pak/i.test(weapon) ? 'de' : /mosin|svt40|ppsh|dp27|sg43|tt33|ptrd|^f1$|rdg1|rpg43|rm41|bm82|^charge$/.test(weapon) ? 'su' : 'us');

export const palette = (nation: Nation) => ({ value: COLOURS[nation].map((c) => new THREE.Vector3(...c.map((v) => (v / 255) ** 2.2))) });

export interface Seen { id: string; team: string; own: boolean; x: number; y: number; h: number; /** On a floor or on a tank: what lies round about does not count. */ level: boolean }

const PLAIN = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** Where a man has walked through corn, long grass or snow. */
export interface Trail { points: Vec2[]; snow: boolean; crawl: boolean }

export class Men {
  /** Where everybody on the screen is right now, for the pointer, the marks on the ground and the leaves. */
  readonly seen: Seen[] = [];
  readonly blood: Blood;
  private env: Env;
  private minds = new Map<string, Mind>();
  private bones = new Float32Array(ROWS * SLOTS * 12);
  private picture: THREE.DataTexture;
  private solvers: Partial<Record<Nation, Solver>> = {};
  private bodies: Partial<Record<Nation, Crowd[]>> = {};
  private shades: Partial<Record<Nation, Crowd[]>> = {};
  private enlist: (a: Army) => void;
  private called = false;
  private arms = new Map<string, Crowd[]>();
  private blankets: Partial<Record<Nation, Crowd>> = {};
  /** Frames with shells on the backs of those who fetch them. */
  private frames: Partial<Record<Nation, Crowd>> = {};
  private map: BattleMap;
  private assets: MenAssets;
  private now = 0;
  private frame = 0;
  private given = false;
  private near: boolean;
  readonly banks: Banks;
  /** Height of the ground floor of every house. */
  private floors = new Map<string, number>();
  private boost = { value: 1 };
  private detail = { value: 1 };
  private rims: Partial<Record<Nation, Crowd>> = {};
  private rim = { value: 1.6 };
  private world = m3();
  private crowds: Crowd[] = [];
  private turnY = m3();
  private tilt = m3();

  /** Near: true on the army screen, where faces are close enough to look at. */
  constructor(map: BattleMap, env: Env, scene: THREE.Scene, shadows: Shadows, a: MenAssets, near = false, faces: Faces | null = null) {
    this.map = map;
    this.env = env;
    this.blood = new Blood(map, env, scene);
    this.banks = new Banks(map);
    for (const b of map.buildings) this.floors.set(b.id, floorHeight(map, b.outline) + 0.03);
    this.near = near;
    this.assets = a;
    this.picture = new THREE.DataTexture(this.bones, SLOTS * 3, ROWS, THREE.RGBAFormat, THREE.FloatType);
    const common = { uBones: { value: this.picture }, uBoost: this.boost, uDetail: this.detail };
    const defines = { CLOSE: near ? 1 : 0 };
    const crowds = (nation: Nation, levels: THREE.BufferGeometry[]) => {
      const head = near && faces && levels[0] ? fitFaces(levels[0], faces) : null;
      const uniforms = { ...common, ...(head && { uFaces: head, uFaceSize: { value: new THREE.Vector2(head.value.userData['points'] as number, faces!.count) } }), uPalette: palette(nation), uSlot: { value: -1 }, uQuilt: { value: nation === 'su' ? 1 : 0 } };
      const material = litMaterial(env, { vertex: MAN_VERTEX, fragment: MAN_FRAGMENT, uniforms, defines, side: THREE.DoubleSide });
      const dark = depthMaterial(MAN_VERTEX, uniforms);
      return { seen: (near ? levels : levels.slice(1)).map((g) => new Crowd(g, ROWS, material, scene, null, shadows.moving)), dark: levels.slice(2).map((g) => new Crowd(g, ROWS, null, scene, dark, shadows.moving)) };
    };
    const cover = blanket();
    const shells = shellFrame();
    // Pale on green, strong on snow.
    const snow = map.season === 'winter' || map.season === 'thaw';
    const tones = { uOwn: { value: snow ? new THREE.Vector3(0.10, 0.34, 0.62) : new THREE.Vector3(0.84, 0.81, 0.69) }, uFoe: { value: snow ? new THREE.Vector3(0.80, 0.14, 0.07) : new THREE.Vector3(0.90, 0.38, 0.24) } };
    this.enlist = (army) => {
      for (const [n, one] of Object.entries(army.nations) as [Nation, { skeleton: Skeleton; man: Model }][]) {
        this.solvers[n] = new Solver(one.skeleton);
        const c = crowds(n, one.man.levels);
        this.bodies[n] = c.seen;
        this.shades[n] = c.dark;
        if (!near) {
          const line = litMaterial(env, { vertex: RIM_VERTEX, fragment: RIM_FRAGMENT, uniforms: { uBones: common.uBones, uRim: this.rim, ...tones }, side: THREE.DoubleSide, transparent: true });
          line.depthFunc = THREE.LessDepth;
          this.rims[n] = new Crowd(one.man.levels[one.man.levels.length - 1]!, ROWS, line, scene, null, shadows.moving, 3);
        }
        const uniforms = { ...common, uPalette: palette(n), uSlot: { value: SLOT_OTHER }, uQuilt: { value: 0 } };
        this.blankets[n] = new Crowd(cover, 96, litMaterial(env, { vertex: MAN_VERTEX, fragment: MAN_FRAGMENT, uniforms, defines, side: THREE.DoubleSide }), scene, depthMaterial(MAN_VERTEX, uniforms), shadows.moving);
        const back = { ...uniforms, uSlot: { value: SLOT_BACK } };
        this.frames[n] = new Crowd(shells, 24, litMaterial(env, { vertex: MAN_VERTEX, fragment: MAN_FRAGMENT, uniforms: back, defines, side: THREE.DoubleSide }), scene, depthMaterial(MAN_VERTEX, back), shadows.moving);
      }
      for (const [name, m] of Object.entries(army.weapons)) arm(name, m);
      if (army !== this.assets) Object.assign(this.assets.weapons, army.weapons);
      this.crowds = [...Object.values(this.bodies).flat(), ...Object.values(this.shades).flat(), ...Object.values(this.blankets), ...Object.values(this.frames), ...Object.values(this.rims), ...[...this.arms.values()].flat()];
    };
    const arm = (name: string, m: Model) => {
      const uniforms = { ...common, uPalette: palette(armyOf(name)), uSlot: { value: SLOT_WEAPON }, uQuilt: { value: 0 } };
      const material = litMaterial(env, { vertex: MAN_VERTEX, fragment: MAN_FRAGMENT, uniforms, defines, side: THREE.DoubleSide });
      const dark = depthMaterial(MAN_VERTEX, uniforms);
      this.arms.set(name, m.levels.map((g) => new Crowd(g, 160, material, scene, dark, shadows.moving)));
    };
    this.enlist(a);
  }

  /** The Red Army comes in files of its own, because the first campaign never needs them. */
  async callEast(): Promise<void> {
    if (this.called || this.bodies.su) return;
    this.called = true;
    this.enlist(await loadEast());
  }

  /** The gun of this man has just fired. Returns where the muzzle is, if he is on the screen. */
  shot(id: string): V3 | null {
    const m = this.minds.get(id);
    if (!m) return null;
    m.shotAt = this.now;
    return m.seen >= this.frame - 1 ? m.muzzle : null;
  }

  update(view: SideView, blend: number, metresPerPixel: number, box: Box, posts: Map<string, { at: V3; heading: number; hands: Person['hands']; open: boolean }>, chosen: readonly string[] = [], sharpness = 1): void {
    const time = (view.tick + blend) / 10;
    const dt = clamp(time - this.now, 0, 0.5);
    this.now = time;
    this.frame++;
    this.seen.length = 0;
    this.blood.begin(time);
    this.banks.open(view.scars.gaps);
    const level = metresPerPixel < 0.052 ? 0 : metresPerPixel < 0.12 ? 1 : 2;
    // Far away men are drawn a little larger, as on a staff map, so that they can still be found.
    const scale = this.near ? 1 : clamp(1.08 + (metresPerPixel - 0.03) * 8.4, 1.08, 2.5);
    // Width and strength follow the size on the screen, not the sharpness of the picture, which changes with the speed of the computer.
    const rise = clamp((metresPerPixel * sharpness - 0.042) / 0.06, 0, 1);
    const clear = this.near ? 0 : rise * rise * (3 - 2 * rise);
    this.rim.value = Math.max(0.75, 0.85 * sharpness);
    this.size = scale;
    this.boost.value = this.near ? 1 : 1.18 + clamp((metresPerPixel - 0.03) * 6, 0, 0.62);
    this.detail.value = level === 0 ? 1 : 0;
    const all = this.crowds;
    for (const c of all) c.count = 0;
    let row = 0;
    const team = (t: TeamView, own: boolean) => {
      const picked = own && chosen.includes(t.id);
      // Who carries whom: a helper on the move with a fallen man at the same spot.
      const loads = new Map<string, SoldierView>();
      const bearers = new Set<string>();
      for (const a of t.soldiers) {
        if (a.health !== 'down') continue;
        const by = t.soldiers.find((b) => b.id !== a.id && b.action === 'help' && Math.hypot(b.at.x - a.at.x, b.at.y - a.at.y) < 0.45);
        if (!by || (this.minds.get(by.id)?.person.speed ?? 0) < 0.15) continue;
        loads.set(a.id, by);
        bearers.add(by.id);
      }
      let nation = nationOf(t.template, t.side);
      if (!this.bodies[nation]) {
        void this.callEast();
        nation = 'us';
      }
      const tank = /Sherman|Stuart|M10|Panther|Panzer4|Stug|Tiger|T34|Su76/.test(t.template);
      const black = /Panther|Panzer4|Tiger/.test(t.template);
      for (const s of t.soldiers) {
        const inside = t.vehicle && Math.hypot(s.at.x - t.vehicle.at.x, s.at.y - t.vehicle.at.y) < 2.5 && (t.vehicle.state !== 'abandoned' || s.health === 'dead');
        // Of a crew only the commander is seen, from the chest up in his hatch, while nobody shoots at him. Where there is no roof, all of them, and they duck.
        const post = inside && s.health === 'fit' ? posts.get(`${t.id}/${s.role}`) : undefined;
        if (inside && !post) continue;
        const mind = this.mind(s, view.tick);
        // Below a roof the rules say whether he looks out. He climbs up and ducks in half a second.
        const up = !post || post.open ? 1 : t.vehicle!.open ? 1 : 0;
        mind.up = mind.up < 0 || dt > 0.4 ? up : clamp(mind.up + Math.sign(up - mind.up) * dt * 2.2, 0, 1);
        const hatch = post && mind.up > 0.05 ? post : undefined;
        if (inside && !hatch) continue;
        const x = hatch ? hatch.at[0] : mind.x0 + (mind.x1 - mind.x0) * blend;
        const y = hatch ? -hatch.at[2] : mind.y0 + (mind.y1 - mind.y0) * blend;
        const h = hatch ? hatch.at[1] - (hatch.open ? (s.pinned < 0.15 ? 0 : 0.4) : (1 - mind.up) * 0.62) : (this.floors.get(s.inBuilding ?? '') ?? this.banks.at(x, y)) + s.lift;
        if (!hatch) this.seen.push({ id: s.id, team: t.id, own, x, y, h, level: s.lift > 0.05 || !!s.inBuilding });
        mind.person.hands = hatch?.hands;
        this.advance(mind, hatch ? { ...s, posture: 'stand', action: 'idle', heading: hatch.heading, weapon: '', inBuilding: 'hatch' } : loads.has(s.id) ? { ...s, heading: loads.get(s.id)!.heading } : s, dt, loads.has(s.id) ? 'load' : bearers.has(s.id) ? 'bearer' : null);
        if (!hatch && s.health !== 'fit') this.blood.man(s, mind.person.luck, x, y, h, loads.has(s.id), dt);
        if (x < box.x0 - 3 || x > box.x1 + 3 || y < box.y0 - 3 || y > box.y1 + 3 || row >= ROWS) continue;
        mind.seen = this.frame;
        this.place(mind, mind.person.view, nation, x, y, h, hatch ? 1 : scale, row);
        const luck = mind.person.luck;
        const lame = s.health !== 'fit';
        const carried = loads.has(s.id);
        // Red Army: some in fur caps, some wrapped in their tent sheets.
        const fur = nation === 'su' && !tank && (luck * 17) % 1 < (s.role === 'leader' ? 0.65 : 0.36);
        const cape = nation === 'su' && !s.asleep && this.map.season !== 'winter' && !tank && !inside && !carried && s.role !== 'radioman' && s.role !== 'medic' && (luck * 29) % 1 < 0.3;
        let flags = carried || s.asleep ? 0 : 1 << (tank ? PART.cap : fur ? PART.fur : PART.helmet);
        if (cape && !s.burden) flags |= 1 << PART.cape;
        if (nation === 'su' && /ppsh|dp27/.test(s.weapon)) flags |= 1 << PART.drum;
        if (black) flags |= 1 << 15;
        // On snow both sides wear white over their coats.
        const white = this.map.season === 'winter' && !tank && !inside;
        if (white) flags |= 1 << 14;
        if (s.role === 'radioman') flags |= 1 << PART.radio;
        else if (s.role === 'medic') flags |= 1 << PART.medic;
        else if (s.role === 'leader' || (tank && s.role === 'vehicleCommander')) flags |= 1 << PART.leader;
        else if (!inside && !carried && !tank && !cape && !s.asleep && !s.burden && (luck * 13) % 1 < 0.62) flags |= 1 << PART.pack;
        if ((s.role === 'loader' || s.role === 'ammoBearer' || s.role === 'gunner') && /mg42|m19/.test(s.weapon)) flags |= 1 << PART.belt;
        if (s.health === 'wounded' || carried) flags |= 1 << PART.bandage;
        if (mind.person.slung) flags |= 1 << PART.sling;
        if (lame && this.blood.show && !hatch) flags |= (1 | (Math.floor((luck * 101) % 1 * 8) << 1) | (Math.floor((luck * 47) % 1 * 4) << 4)) << 16;
        const tone = ((luck * 7) % 1) * 2 - 1;
        const tone2 = ((luck * 31) % 1) * 2 - 1;
        const hidden = s.lift > 0.5 || hatch ? -9 : this.cover(x, y, s) * scale;
        this.bodies[nation]![level]!.add(row, flags, tone, hidden, x, h, -y, tone2);
        this.shades[nation]![Math.min(level, 1)]!.add(row, flags, tone, -9, x, h, -y, tone2);
        if (clear > 0 && s.health !== 'dead') this.rims[nation]?.add(row, flags, own ? 1 : -1, clear * (own ? (picked ? 0.62 : 0.36) : 0.56) * (s.health === 'down' ? 0.65 : 1), x, h, -y, 0);
        if (s.burden === 'shells' && !carried && s.health !== 'dead' && this.frames[nation]!.count < 24) this.frames[nation]!.add(row, flags, 0, hidden, x, h, -y, tone2);
        if (s.asleep && this.blankets[nation]!.count < 96) this.blankets[nation]!.add(row, flags, tone, -99, x, h, -y, tone2);
        if (!hatch && !carried) this.arms.get(s.weapon)?.[Math.min(level, 2)]?.add(row, flags, 0, hidden, x, h, -y, tone2);
        row++;
      }
    };
    for (const t of view.own) team(t, true);
    for (const c of view.contacts) if (c.team) team(c.team, false);
    for (const c of all) c.done();
    this.blood.end(box, metresPerPixel, this.env.uWet.value, dt);
    if (row > 0) {
      // Only the rows in use go to the graphics card. The first time all of them, because that makes the room.
      if (this.frame > 1 && this.given) (this.picture.image as { height: number }).height = row;
      this.given = true;
      this.picture.needsUpdate = true;
    }
    if (this.frame % 600 === 0) for (const [id, m] of this.minds) if (m.tick < view.tick - 600) this.minds.delete(id);
  }

  private mind(s: SoldierView, tick: number): Mind {
    let m = this.minds.get(s.id);
    if (!m) {
      let n = 0;
      for (let i = 0; i < s.id.length; i++) n = Math.imul(n ^ s.id.charCodeAt(i), 16777619);
      m = {
        from: new Float32Array(KEYS.length), last: new Float32Array(KEYS.length), key: '', mix: 1, span: 0.4, x0: s.at.x, y0: s.at.y, x1: s.at.x, y1: s.at.y, tick, heading: s.heading,
        person: { view: s, luck: hash01(n, 17), time: 0, walked: 0, speed: 0, since: 9, sinceShot: 9, hold: null, atGun: false, carry: null }, muzzle: null, seen: 0, shotAt: -99, trail: [], up: -1,
      };
      this.minds.set(s.id, m);
    }
    if (m.tick !== tick) {
      const jump = Math.hypot(s.at.x - m.x1, s.at.y - m.y1) > 3;
      m.x0 = jump ? s.at.x : m.x1;
      m.y0 = jump ? s.at.y : m.y1;
      m.x1 = s.at.x;
      m.y1 = s.at.y;
      this.tread(m, s);
      m.person.speed = (Math.hypot(m.x1 - m.x0, m.y1 - m.y0) * 10) / Math.max(1, tick - m.tick);
      m.tick = tick;
    }
    return m;
  }

  /** Men leave a trail in corn and long grass. */
  private tread(m: Mind, s: SoldierView): void {
    const last = m.trail[m.trail.length - 1];
    if (last && Math.hypot(last.x - s.at.x, last.y - s.at.y) < 0.8) return;
    const snow = this.snowy(s.at.x, s.at.y);
    const tall = (snow || this.crop(s.at.x, s.at.y) > 0.3) && !s.inBuilding && s.lift < 0.5;
    if (last && Math.hypot(last.x - s.at.x, last.y - s.at.y) > 4) m.trail = [];
    if (tall) m.trail.push({ ...s.at });
    if (m.trail.length > 1 && (!tall || m.trail.length > 24)) {
      this.trails.push({ points: m.trail, snow: this.snowy(m.trail[0]!.x, m.trail[0]!.y), crawl: s.posture === 'prone' });
      m.trail = tall ? [{ ...s.at }] : [];
    } else if (!tall) m.trail = [];
  }
  private trails: Trail[] = [];
  private snowy(x: number, y: number): boolean {
    const { width: w, height: h, surface } = this.map;
    return /snow/i.test(SURFACES[surface[clamp(Math.floor(y), 0, h - 1) * w + clamp(Math.floor(x), 0, w - 1)] ?? 0] ?? '');
  }
  /** Army screen: which way each man stands. */
  portraits: Map<string, number> | null = null;
  private flushed = 0;
  private size = 1;
  /** Fresh trails, handed over every few seconds because painting the ground costs time. */
  takeTrails(): Trail[] {
    if (this.now - this.flushed < (this.map.season === 'winter' ? 6 : 3.5) && this.now >= this.flushed) return [];
    this.flushed = this.now;
    for (const m of this.minds.values()) {
      if (m.trail.length < 3) continue;
      this.trails.push({ points: m.trail, snow: this.snowy(m.trail[0]!.x, m.trail[0]!.y), crawl: m.person.view.posture === 'prone' });
      m.trail = m.trail.slice(-1);
    }
    return this.trails.splice(0);
  }

  /** Lets time pass for one man: turning, walking, and gliding from one way of standing to the next. */
  private advance(m: Mind, s: SoldierView, dt: number, carry: Person['carry']): void {
    const p = m.person;
    p.view = s;
    p.carry = carry;
    p.time += dt;
    p.since += dt;
    p.walked += p.speed * dt;
    p.sinceShot = this.now - m.shotAt;
    p.hold = this.assets.weapons[s.weapon]?.hold ?? null;
    p.portrait = this.portraits?.get(s.id);
    const moving = s.action === 'walk' || s.action === 'run' || s.action === 'crawl';
    p.atGun = p.hold?.ground !== undefined && !moving && s.health !== 'down' && s.health !== 'dead' && (s.posture === 'prone' || p.hold.ground > 0.3 || p.hold.ground === 0);
    const act = s.action === 'fire' ? 'aim' : s.action === 'fall' ? 'hide' : s.action;
    const key = carry ? carry : s.asleep ? 'fallen asleep' : s.health === 'down' || s.health === 'dead' ? 'fallen' : `${s.posture}${act}${s.nerve === 'surrendered' ? 's' : s.nerve === 'frozen' ? 'f' : ''}${p.atGun ? 'g' : ''}`;
    if (key !== m.key) {
      m.from.set(m.last);
      const quick = m.key === '' || Math.abs(dt) > 0.4;
      m.span = key === 'fallen' || carry ? 0.6 : m.key.slice(0, 4) !== key.slice(0, 4) ? 0.6 : 0.32;
      m.mix = quick ? 1 : 0;
      m.key = key;
      p.since = 0;
    }
    m.mix = Math.min(1, m.mix + dt / m.span);
    let turn = s.heading - m.heading;
    turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
    const rate = (s.posture === 'prone' ? 2.4 : 7) * dt;
    m.heading += key === 'fallen' ? 0 : dt > 0.4 || dt === 0 && m.seen === 0 ? turn : clamp(turn, -rate, rate);
  }

  private place(m: Mind, s: SoldierView, nation: Nation, x: number, y: number, h: number, scale: number, row: number): void {
    const size = scale * (0.965 + 0.07 * ((m.person.luck * 53) % 1));
    const start = row * SLOTS * 12;
    const quiet = s.health === 'dead' && m.mix >= 1 && !m.person.carry, rest = m.rest;
    if (quiet && rest && rest.x === x && rest.y === y && rest.h === h && rest.size === size && rest.heading === m.heading && rest.hold === m.person.hold) {
      this.bones.set(rest.bones, start);
      return;
    }
    const goal = moment(m.person);
    const k = m.mix * m.mix * (3 - 2 * m.mix);
    const p = m.last;
    for (let i = 0; i < p.length; i++) p[i] = m.from[i]! + (goal[i]! - m.from[i]!) * k;
    if (k >= 1) p.set(goal);
    // The ground under him.
    const sin = Math.sin(m.heading);
    const cos = Math.cos(m.heading);
    const g = (dx: number, dy: number) => this.banks.at(x + dx, y + dy);
    const inside = s.lift > 0.3 || s.inBuilding !== undefined;
    const ahead = inside ? 0 : (g(sin * 0.7, cos * 0.7) - g(-sin * 0.7, -cos * 0.7)) / 1.4;
    const right = inside ? 0 : (g(cos * 0.5, -sin * 0.5) - g(-cos * 0.5, sin * 0.5)) / 1.0;
    const lying = m.person.carry === 'load' ? 0 : clamp(1 - (p[K.py]! - 0.2) / 0.2, 0, 1);
    const upright = m.person.carry === 'load' ? 0 : 1 - lying;
    p[K.lfy]! += clamp(-p[K.lfz]! * ahead + p[K.lfx]! * right, -0.3, 0.3) * upright;
    p[K.rfy]! += clamp(-p[K.rfz]! * ahead + p[K.rfx]! * right, -0.3, 0.3) * upright;
    const solver = this.solvers[nation]!;
    const hold = m.person.hold;
    if (m.person.atGun && hold?.ground !== undefined) {
      // The gun stands on its legs in front of him, and he reaches for it.
      const mortar = hold.mortar;
      p[K.ws] = 0;
      p[K.wl] = 0;
      p[K.wx] = mortar ? 0 : 0.07;
      p[K.wy] = hold.ground + (mortar ? 0.02 : 0);
      p[K.wz] = mortar ? -0.85 : -0.46;
      p[K.wyaw] = 0;
      if (mortar) { p[K.lw] = 0; p[K.rw] = 0; p[K.lhx] = -0.12; p[K.lhy] = 0.62; p[K.lhz] = -0.62; p[K.rhx] = 0.18; p[K.rhy] = 0.5 + 0.3 * Math.exp(-m.person.sinceShot * 2); p[K.rhz] = -0.6; }
    }
    solver.solve(p, hold);
    euler(this.turnY, (m.heading * 180) / Math.PI, 0, 0);
    if (lying > 0) {
      euler(this.tilt, 0, (Math.atan(ahead) * lying * 180) / Math.PI, (-Math.atan(right) * lying * 180) / Math.PI);
      mul(this.world, this.turnY, this.tilt);
    } else this.world.set(this.turnY);
    const other = solver.at[SLOT_OTHER]!;
    other[0] = other[2] = 0;
    other[1] = s.asleep ? 0 : -5;
    if (s.asleep) solver.turn[SLOT_OTHER]!.set(PLAIN);
    const l = m.person.luck;
    const vary = (k: number) => ((l * k) % 1) - 0.5;
    const build = solver.build;
    build.headX = 1 + vary(191) * 0.09;
    build.headY = 1 + vary(313) * 0.07;
    build.headZ = 1 + vary(417) * 0.07;
    build.broad = 1 + vary(537) * 0.10;
    solver.write(this.bones, start, this.world, x, h, -y, size);
    if (quiet) m.rest = { x, y, h, size, heading: m.heading, hold: m.person.hold, bones: this.bones.slice(start, start + SLOTS * 12) };
    if (hold) {
      const w = solver.at[SLOT_WEAPON]!;
      const q = apply(solver.turn[SLOT_WEAPON]!, hold.muzzle[0], hold.muzzle[1], hold.muzzle[2]);
      const v = apply(this.world, w[0] + q[0], w[1] + q[1], w[2] + q[2]);
      const z = (m.muzzle ??= [0, 0, 0]);
      z[0] = x + v[0] * size;
      z[1] = h + v[1] * size;
      z[2] = -y + v[2] * size;
    }
  }

  /** How high the crop stands, as far as it hides a man. */
  private crop(x: number, y: number): number {
    const code = this.map.surface[clamp(Math.floor(y), 0, this.map.height - 1) * this.map.width + clamp(Math.floor(x), 0, this.map.width - 1)] ?? 0;
    return { wheat: 0.85, reeds: 1.1, tallGrass: 0.4, crops: 0.25, marsh: 0.4 }[SURFACES[code] as string] ?? 0;
  }
  /** Standing corn hides legs. But never so much that the player loses his man. */
  private cover(x: number, y: number, s: SoldierView): number {
    const deep = this.crop(x, y);
    if (!deep) return -9;
    const tall = s.health === 'down' || s.health === 'dead' || s.posture === 'prone' ? 0.09 : s.posture === 'crouch' ? 0.45 : 0.85;
    return Math.min(deep, tall);
  }

  spots(): Vec2[] {
    return this.seen;
  }
  /** What throws a shadow, for the light. */
  casters(): { x: number; y: number; up: number; tall: number; reach: number }[] {
    return this.seen.map((m) => ({ x: m.x, y: m.y, up: Math.max(0, m.h - groundHeight(this.map, m.x, m.y)), tall: 1.9 * this.size, reach: 1.2 * this.size }));
  }
}
