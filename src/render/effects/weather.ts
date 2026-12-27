import * as THREE from 'three';
import type { BattleMap, Quality } from '../../shared/index.ts';
import { groundHeight } from '../core/height.ts';
import type { Air, Env } from '../core/light.ts';
import { litMaterial } from '../core/light.ts';
import { NOISE_GLSL } from '../core/noise.ts';

/** Rain and snow fill a box around what the camera sees. Each drop falls, wraps round and begins again, all on the graphics card. */
const FALL_VERTEX = /* glsl */ `
in vec4 aDrop;  // place in the box (0 to 1), chance
uniform vec4 uBox;   // middle x, z, half width, half depth
uniform vec4 uFall;  // height of the box, speed, size, 0 = rain 1 = snow
uniform float uGround;
out vec2 vQ; out vec3 vW; out float vA; flat out float vKind;
void main() {
  vQ = position.xy; vKind = uFall.w;
  float t = uTime * uFall.y * (0.85 + aDrop.w * 0.3) / uFall.x;
  float k = fract(aDrop.y + t);
  // World-fixed, so that rain does not stick to the screen when the camera moves.
  vec2 cell = vec2(uBox.z, uBox.w) * 2.0;
  vec2 xz = (fract((aDrop.xz * cell - uBox.xy) / cell) - 0.5) * cell + uBox.xy;
  vec3 p = vec3(xz.x, uGround + uFall.x * (1.0 - k), xz.y);
  vec3 dir = normalize(vec3(uWind.x * 0.9, -9.0, uWind.y * 0.9));
  if (uFall.w > 0.5) {
    p.xz += uWind * (1.0 - k) * -1.6 + vec2(sin(uTime * 0.9 + aDrop.w * 40.0), cos(uTime * 0.7 + aDrop.w * 70.0)) * 0.5;
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    p += (right * position.x + up * position.y) * uFall.z * (0.6 + aDrop.w * 0.8);
    vA = 0.85;
  } else if (aDrop.w < 0.34) {
    // Splash on the ground: a small ring that widens.
    k = fract(aDrop.y + uTime * 2.4);
    p.y = uGround + 0.06;
    p.xz += position.xy * (0.05 + k * 0.17) * uFall.z * 40.0;
    vA = (1.0 - k) * 0.4; vKind = 2.0;
  } else {
    vec3 side = normalize(cross(dir, normalize(cameraPosition - p)));
    p += side * position.x * uFall.z + dir * position.y * (0.5 + 0.35 * aDrop.w);
    vA = 0.22;
  }
  vW = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const FALL_FRAGMENT = /* glsl */ `
in vec2 vQ; in vec3 vW; in float vA; flat in float vKind;
layout(location = 0) out vec4 o;
void main() {
  float r = length(vQ), a;
  if (vKind > 1.5) a = smoothstep(0.62, 0.85, r) * smoothstep(1.0, 0.88, r);
  else if (vKind > 0.5) a = smoothstep(1.0, 0.3, r);
  else a = (1.0 - abs(vQ.x)) * smoothstep(-1.0, 0.2, vQ.y) * smoothstep(1.0, 0.8, vQ.y);
  o = vec4(develop(vec3(0.85) * (uSkyCol * 1.2 + uSunCol * 0.25), vW), a * vA);
}`;
/** Mist is so soft that its thickness is worked out for the corners of a coarse net. It covers the whole screen, so each pixel must cost next to nothing. */
const MIST_VERTEX = /* glsl */ `
out float vThick; out vec3 vW;
uniform vec4 uBox;
uniform float uGround, uMist, uLow;
uniform highp sampler2D uRelief;
uniform vec4 uGrid;
${NOISE_GLSL}
void main() {
  // Mist gathers in hollows and slowly drifts.
  vW = vec3(uBox.x + position.x * uBox.z * 1.3, uGround + 5.0, uBox.y - position.y * uBox.w * 1.3);
  vec2 p = vW.xz, d = uWind * uTime * 0.35;
  float hollow = smoothstep(uGrid.w, uGrid.z, textureLod(uRelief, vec2(p.x, -p.y) / uGrid.xy, 0.0).r);
  float n = fbm((p - d) / 38.0, 3) * 0.75 + fbm((p - d * 1.6) / 13.0 + 7.0, 2) * 0.4;
  vThick = uMist * (0.42 + n * 0.95 + hollow * 0.45 - uLow) * 0.82;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const MIST_FRAGMENT = /* glsl */ `
in float vThick; in vec3 vW;
uniform float uMist;
layout(location = 0) out vec4 o;
void main() { o = vec4(develop(uHazeCol * 1.12, vW), clamp(vThick, 0.0, uMist * 0.82)); }`;

export class WeatherShow {
  private fall: THREE.Mesh;
  private mist: THREE.Mesh;
  private geometry = new THREE.InstancedBufferGeometry();
  private box = { value: new THREE.Vector4() };
  private rain = { value: new THREE.Vector4(24, 17, 0.012, 0) };
  private ground = { value: 0 };
  private thick = { value: 0 };
  private low = { value: 0 };
  private most: number;
  private map: BattleMap;
  constructor(map: BattleMap, env: Env, scene: THREE.Scene, quality: Quality) {
    this.map = map;
    this.most = { low: 1500, medium: 3400, high: 6000 }[quality];
    const quad = new THREE.PlaneGeometry(2, 2);
    this.geometry.index = quad.index;
    this.geometry.setAttribute('position', quad.getAttribute('position'));
    const drops = new Float32Array(this.most * 4);
    let s = 9;
    for (let i = 0; i < drops.length; i++) {
      s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
      drops[i] = (s >>> 8) / 0x7fffff;
    }
    this.geometry.setAttribute('aDrop', new THREE.InstancedBufferAttribute(drops, 4));
    const g = map.ground;
    const half = new Uint16Array(g.h.length);
    g.h.forEach((v, i) => (half[i] = THREE.DataUtils.toHalfFloat(v)));
    const relief = new THREE.DataTexture(half, g.cols, g.rows, THREE.RedFormat, THREE.HalfFloatType);
    relief.minFilter = relief.magFilter = THREE.LinearFilter;
    relief.needsUpdate = true;
    const low = g.h.reduce((a, b) => Math.min(a, b), 1e9);
    const high = g.h.reduce((a, b) => Math.max(a, b), -1e9);
    const uniforms = { uBox: this.box, uFall: this.rain, uGround: this.ground };
    this.fall = new THREE.Mesh(this.geometry, litMaterial(env, { vertex: FALL_VERTEX, fragment: FALL_FRAGMENT, uniforms, transparent: true, depthWrite: false }));
    this.mist = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 72, 48), litMaterial(env, {
      vertex: MIST_VERTEX, fragment: MIST_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uBox: this.box, uGround: this.ground, uMist: this.thick, uLow: this.low, uRelief: { value: relief }, uGrid: { value: new THREE.Vector4(map.width, map.height, low, low + (high - low) * 0.5) } },
    }));
    this.fall.renderOrder = 20;
    this.mist.renderOrder = 8;
    for (const m of [this.fall, this.mist]) {
      m.frustumCulled = false;
      m.visible = false;
      scene.add(m);
    }
  }
  update(air: Air, hour: number, box: { x0: number; y0: number; x1: number; y1: number }, metresPerPixel: number): void {
    const cx = (box.x0 + box.x1) / 2;
    const cy = (box.y0 + box.y1) / 2;
    this.box.value.set(cx, -cy, (box.x1 - box.x0) / 2, (box.y1 - box.y0) / 2);
    this.ground.value = groundHeight(this.map, cx, cy);
    const snow = air.snow > 0.5;
    this.fall.visible = (air.rain > 0.5 || snow) && metresPerPixel < 0.32;
    if (this.fall.visible) {
      // Thin things must stay at least a pixel wide.
      this.rain.value.set(snow ? 14 : 22, snow ? 1.5 : 17, snow ? Math.max(0.03, metresPerPixel * 0.9) : Math.max(0.008, metresPerPixel * 0.5), snow ? 1 : 0);
      this.geometry.instanceCount = this.most;
    }
    // Mist in the early morning too, in the low ground.
    const dawn = hour > 4 && hour < 8.5 ? Math.max(0, 1 - Math.abs(hour - 6) / 2.4) : 0;
    // A fog that lifts does not grow paler everywhere at once. It tears: holes open in it, banks drift through, and the hollows keep theirs longest.
    const f = air.fog, rest = air.rain * 0.13 + air.clear * dawn * 0.3;
    this.thick.value = f > 0 ? Math.max(rest, (0.5 + 2 * f * (1 - f)) * Math.min(1, f * 2.2) ** 0.7) : rest;
    this.low.value = f > 0 ? 0.05 + 0.5 * (1 - f) ** 1.1 : 0.5;
    this.mist.visible = this.thick.value > 0.02;
  }
}
