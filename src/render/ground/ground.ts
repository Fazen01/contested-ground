import * as THREE from 'three';
import type { BattleMap } from '../../shared/index.ts';
import { groundHeight } from '../core/height.ts';
import type { Env } from '../core/light.ts';
import { litMaterial } from '../core/light.ts';
import { GroundBake, TILE } from './bake.ts';
import type { Looks } from './looks.ts';
import { groundNet } from './net.ts';

const VERTEX = /* glsl */ `
out vec3 vW;
void main() {
  vW = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;

/** Reads the kept pictures of the ground. Used by the ground itself and by anything that should melt into it. */
export const GROUND_READ_GLSL = /* glsl */ `
const float TILE_SIZE = ${TILE}.0;
uniform sampler2D uWholeCol, uWholeNrm, uNearCol, uNearNrm, uNearState, uLastCol, uLastNrm;
uniform vec4 uWhole, uNear, uLast;
uniform vec3 uPlain;
/** Is this place painted in the window? Returns how far it has faded in, and where it lies on the sheet. */
float onSheet(vec2 p, vec4 sheet, int rows, out vec2 q) {
  q = vec2(0.0);
  if (sheet.w < 0.5) return 0.0;
  ivec2 tile = ivec2(floor(p * sheet.y));
  int n = int(sheet.z);
  ivec2 slot = ((tile % n) + n) % n;
  vec4 s = texelFetch(uNearState, slot + ivec2(0, rows * n), 0);
  if (ivec2(s.xy * 255.0 + 0.5) != ((tile % 256) + 256) % 256) return 0.0;
  // Never read across the border of a tile: its neighbour on the sheet may be a different place, or not painted yet.
  q = (vec2(slot) + clamp(p * sheet.y - vec2(tile), 0.5 / TILE_SIZE, 1.0 - 0.5 / TILE_SIZE)) / sheet.z;
  return s.z;
}
void readGround(vec2 p, out vec4 col, out vec4 nrm) {
  vec2 px = dFdx(p), py = dFdy(p), q;
  col = nrm = vec4(0.0);
  float fine = onSheet(p, uNear, 0, q);
  if (fine > 0.0) { col = textureLod(uNearCol, q, 0.0); nrm = textureLod(uNearNrm, q, 0.0); }
  // What was painted for the zoom before, or the picture of the whole map, only where the fine one is missing or still fading in.
  if (fine < 1.0) {
    vec4 c, n;
    if (onSheet(p, uLast, 1, q) > 0.5) { c = textureLod(uLastCol, q, 0.0); n = textureLod(uLastNrm, q, 0.0); }
    else {
      vec2 uv = (p - uWhole.xy) * uWhole.z;
      float dots = uWhole.z * float(textureSize(uWholeCol, 0).x);
      float level = max(0.0, 0.5 * log2(max(dot(px, px), dot(py, py)) * dots * dots));
      c = textureLod(uWholeCol, uv, level); n = textureLod(uWholeNrm, uv, level);
    }
    // Not painted yet: the usual colour of this country instead of black.
    if (n.w < 0.02) { c = vec4(uPlain, 0.05); n = vec4(0.5, 0.5, 1.0, 1.0); }
    col = mix(c, col, fine);
    nrm = mix(n, nrm, fine);
  }
  col.rgb *= col.rgb;
}
`;

const FRAGMENT = /* glsl */ `
in vec3 vW;
${GROUND_READ_GLSL}
layout(location = 0) out vec4 o;
void main() {
  vec4 col, nrm;
  // Beyond the edge the land goes on until it fades into the dark: for a metre or two as its own mirror image, stirred up a little, so that nothing breaks off in a straight line, then as a copy
  // of what lies further in. A mirror alone shows where it is folded.
  vec2 place = vec2(vW.x, -vW.z), size = vec2(uBounds.z, -uBounds.y);
  vec2 past = max(max(-place, place - size), 0.0);
  float out1 = max(past.x, past.y), copy = out1 > 0.0 ? smoothstep(-0.45, 0.45, out1 - 1.3 - gnoise(vW.xz * 0.31) * 1.5 - gnoise(vW.xz * 1.1) * 0.7 - gnoise(vW.xz * 4.3) * 0.3) : 0.0;
  if (copy < 1.0) {
    vec2 at = abs(place + vec2(gnoise(vW.xz * 3.1), gnoise(vW.xz * 3.1 + 40.0)) * min(out1 * 1.6, 1.1));
    readGround(mix(at, 2.0 * size - at, step(size, at)), col, nrm);
  }
  if (copy > 0.0) {
    vec2 slid = mix(place, mix(24.0 - past, size - 24.0 + past, step(size, place)), step(0.0001, past));
    vec4 col1 = col, nrm1 = nrm;
    readGround(clamp(slid, vec2(0.0), size), col, nrm);
    if (copy < 1.0) { col = mix(col1, col, copy); nrm = mix(nrm1, nrm, copy); }
  }
  vec2 g = nrm.xy * 2.0 - 1.0;
  vec3 n = vec3(g.x, sqrt(max(1.0 - dot(g, g), 0.02)), -g.y);
  float wet = col.a;
  if (uWet > 0.0) {
    // Rain: everything darker, water gathers where the ground is low.
    // Only trodden earth and roads hold it: grass drinks.
    float hollow = gnoise(vW.xz / 7.3 + 3.0) * 0.75 + gnoise(vW.xz / 2.4 + 17.0) * 0.42 + gnoise(vW.xz / 0.8 + 29.0) * 0.16 + (1.0 - nrm.w) * 0.9;
    float earth = smoothstep(0.055, 0.085, wet);
    float pool = smoothstep(0.20, 0.30, hollow) * earth * smoothstep(0.93, 0.99, n.y);
    wet = max(wet, max(pool * 0.92, 0.3) * uWet);
    // Wet earth is much darker and browner than dry, grass only a little.
    col.rgb *= mix(vec3(1.0), mix(vec3(0.60), vec3(0.40, 0.385, 0.375), earth), uWet);
  }
  // Gusts run over standing corn and long grass (the bake marks them with very little gloss).
  float crop = smoothstep(0.045, 0.036, col.a);
  if (crop > 0.0) {
    vec2 q = vW.xz - uWind * uTime * 1.9;
    float gust = gnoise(q / vec2(13.0, 13.0)) * 0.6 + gnoise(q / 4.6 + 9.0) * 0.4;
    col.rgb *= 1.0 + crop * gust * 0.2;
    n = normalize(n + vec3(uWind.x, 0.0, uWind.y) * gust * 0.07 * crop);
  }
  vec3 view = normalize(cameraPosition - vW);
  float sun = sunlit(vW, vec3(0.0, 1.0, 0.0)) * mix(nrm.z, 1.0, uLamp);
  // The wind ruffles open water in long lanes and leaves the rest as smooth as glass.
  float lanes = 0.0;
  if (wet > 0.45) {
    vec2 a = uWind / max(length(uWind), 1e-3), w = vec2(dot(vW.xz, a), dot(vW.xz, vec2(-a.y, a.x)));
    lanes = smoothstep(-0.15, 0.45, gnoise(vec2(w.x / 13.0 - uTime * 0.05, w.y / 3.6)) + gnoise(vec2(w.x / 4.0 - uTime * 0.1, w.y / 1.3)) * 0.3);
    vec2 q = vW.xz * 2.1;
    vec2 r = vec2(gnoise(q + uTime * 0.35), gnoise(q * 1.3 - uTime * 0.28)) * 0.05 + vec2(gnoise(vW.xz * 0.45 - uTime * 0.11), gnoise(vW.zx * 0.45 + uTime * 0.1)) * 0.05;
    r *= 0.45 + 0.9 * lanes;
    n = normalize(mix(n, vec3(r.x, 1.0, r.y), smoothstep(0.62, 0.8, wet)));
  }
  // The kept small shadows belong to the sun. Under a flare the slopes must tell the shape: lit on one side, dark on the other.
  float open = nrm.w;
  if (uLamp > 0.0 && wet < 0.8) {
    n = normalize(vec3(n.x * (1.0 + 1.3 * uLamp), n.y, n.z * (1.0 + 1.3 * uLamp)));
    open = mix(open, 0.45 + 0.55 * open, uLamp);
    vec3 to = normalize(uFlarePos[0].xyz - vW);
    sun *= mix(1.0, smoothstep(-0.05, 0.75, dot(n, to) / max(to.y, 0.3)), uLamp * 0.85);
  }
  vec3 c = lit(col.rgb, n, sun, open, vW);
  vec3 h = normalize(view + uSunDir);
  float f = 0.03 + 0.97 * pow(1.0 - max(dot(n, view), 0.0), 5.0);
  float shine = wet * wet;
  c += uSunCol * sun * pow(max(dot(n, h), 0.0), mix(18.0, 420.0, shine)) * mix(0.012, 2.6, shine * shine) * shine;
  // Broken sky in open water: brighter where the ripples lean towards the light.
  if (wet > 0.9) c += (uSkyCol * 0.10 + uSunCol * sun * 0.05) * smoothstep(0.02, 0.09, n.x * uSunDir.x + n.z * uSunDir.z) * smoothstep(0.955, 0.985, wet);
  // What water mirrors: the sky, darker where trees and banks stand over it.
  float bright = wet > 0.8 ? (0.35 + 0.65 * sun) * nrm.w * (0.72 + 0.28 * lanes) : 1.0;
  c = mix(c, uSkyCol * mix(vec3(0.16, 0.20, 0.13), vec3(0.72, 0.78, 0.74), bright), clamp(shine * (0.1 + f * 1.6) * smoothstep(0.35, 0.9, wet), 0.0, 1.0));
  o = vec4(develop(c, vW), 1.0);
}`;

export interface Ground {
  bake: GroundBake;
  mesh: THREE.Object3D;
  /** Same shape, for the shadow picture. */
  geometries: THREE.BufferGeometry[];
}

export function createGround(map: BattleMap, env: Env, looks: Looks, wholeTiles: number, nearTiles: number): Ground {
  const bake = new GroundBake(map, env, looks, wholeTiles, nearTiles);
  const material = litMaterial(env, { vertex: VERTEX, fragment: FRAGMENT, uniforms: bake.uniforms });
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const place = (g: THREE.BufferGeometry) => {
    g.computeBoundingSphere();
    geometries.push(g);
    const mesh = new THREE.Mesh(g, material);
    // After houses, plants and men: what they hide need not be worked out.
    mesh.renderOrder = 1;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  };
  for (const g of groundNet(map)) place(g);
  // The land goes on outside the playable edge.
  const apron = (x0: number, y0: number, x1: number, y1: number) => {
    const pos: number[] = [];
    const index: number[] = [];
    const nx = Math.max(1, Math.round((x1 - x0) / 20));
    const ny = Math.max(1, Math.round((y1 - y0) / 20));
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const x = x0 + ((x1 - x0) * i) / nx;
        const y = y0 + ((y1 - y0) * j) / ny;
        pos.push(x, groundHeight(map, x, y) - 0.05, -y);
        if (i < nx && j < ny) {
          const a = j * (nx + 1) + i;
          index.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    place(g);
  };
  const far = 500;
  apron(-far, -far, 0, map.height + far);
  apron(map.width, -far, map.width + far, map.height + far);
  apron(0, -far, map.width, 0);
  apron(0, map.height, map.width, map.height + far);
  return { bake, mesh: group, geometries };
}
