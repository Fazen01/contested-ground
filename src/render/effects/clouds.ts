import * as THREE from 'three';
import type { BattleMap, SideView, Vec2 } from '../../shared/index.ts';
import { clamp } from '../../shared/index.ts';
import { groundHeight } from '../core/height.ts';
import type { Env } from '../core/light.ts';
import { litMaterial } from '../core/light.ts';
import type { Box } from '../plants/plants.ts';

const CELL = 4;
/** Layers from the ground up: the shadow first, then smoke that gets thinner with height. */
const LAYERS = [0.08, 1.5, 3.4, 6.2] as const;
const MAX = 2600;

const VERTEX = /* glsl */ `
in vec4 aCell;    // first corner x, y (map), layer, height of the layer above ground
in vec4 aHeights; // ground at the four corners: 00, 10, 01, 11
out vec3 vW; flat out float vLayer; out float vSoot;
uniform vec3 uSoot[6]; // x, z, metres
void main() {
  vec2 c = position.xy;
  float g = mix(mix(aHeights.x, aHeights.y, c.x), mix(aHeights.z, aHeights.w, c.x), c.y);
  vW = vec3(aCell.x + c.x * ${CELL}.0, g + aCell.w, -(aCell.y + c.y * ${CELL}.0));
  vLayer = aCell.z;
  // Smoke of burning houses and tanks is black, and turns grey on its way.
  vSoot = 0.0;
  for (int i = 0; i < 6; i++) if (uSoot[i].z > 0.0) vSoot = max(vSoot, 1.0 - smoothstep(0.35, 1.0, distance(vW.xz, uSoot[i].xy) / uSoot[i].z));
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const FRAGMENT = /* glsl */ `
in vec3 vW; flat in float vLayer; in float vSoot;
uniform sampler2D uSmoke;
uniform vec2 uSmokeSize, uAdrift, uAlong;
uniform float uRoll;
layout(location = 0) out vec4 o;
/** Thickness that the rules know, torn into streamers and billows that travel with it. */
float smoke(vec2 p, float layer) {
  float d = textureLod(uSmoke, vec2(p.x, -p.y) / uSmokeSize, 0.0).r;
  if (d <= 0.004) return 0.0;
  vec2 q = p - uAdrift;
  // Drawn out along the wind, and slowly rolling over.
  q = vec2(dot(q, uAlong) * 0.70, dot(q, vec2(-uAlong.y, uAlong.x))) + layer * vec2(5.3, 9.1);
  vec2 bend = vec2(gnoise(q / 6.1 + uRoll * 0.05), gnoise(q / 6.1 + 40.0 - uRoll * 0.04)) * 2.2;
  float n = gnoise((q + bend) / 5.2) * 0.62;
  n += (0.34 - abs(gnoise((q + bend * 0.7) / 2.6 + uRoll * 0.03)) * 1.5) * 0.42;
  n += (0.30 - abs(gnoise((q + bend * 0.4) / 1.15 - uRoll * 0.05)) * 1.4) * 0.24;
  return clamp(sqrt(d) * 1.18 + n * (0.95 - d * 0.35) - 0.20 - layer * 0.11, 0.0, 1.0) * smoothstep(0.004, 0.14, d);
}
void main() {
  vec2 toSun = uSunDir.xz / max(uSunDir.y, 0.25);
  if (vLayer < 0.5) {
    // The shadow, as far to the side as the sun is low.
    float s = smoke(vW.xz + toSun * 2.6, 1.0);
    if (s <= 0.01) discard;
    o = vec4(develop(vec3(0.0), vW), smoothstep(0.0, 0.8, s) * 0.42 * (1.0 - uNight * 0.7));
    return;
  }
  float d = smoke(vW.xz, vLayer);
  if (d <= 0.01) discard;
  // Billows are bright where the smoke gets thinner towards the sun, and grey in the folds behind.
  vec2 sunward = normalize(uSunDir.xz), here = vec2(vW.x, -vW.z) / uSmokeSize;
  float ahead = smoke(vW.xz + sunward * 1.1, vLayer);
  // The large shape comes from the grid alone, that is much cheaper.
  float bulk = textureLod(uSmoke, here, 0.0).r - textureLod(uSmoke, here + vec2(sunward.x, -sunward.y) * 5.0 / uSmokeSize, 0.0).r;
  float lightIn = clamp(0.56 + (d - ahead) * 1.9 + bulk * 0.5 - d * 0.10, 0.05, 1.0);
  float fine = gnoise((vW.xz - uAdrift) * 2.1 + vLayer * 7.0) * 0.5 + gnoise((vW.xz - uAdrift) * 4.7 + uRoll * 0.1) * 0.35;
  vec3 l = uSunCol * uSunDir.y * 1.5 * lightIn * (1.0 + fine * 0.16) * cloudShade(vW) + uSkyCol * (0.62 + 0.3 * lightIn);
  if (uFlares > 0.0) l += flareLight(vW, vec3(0.0, 1.0, 0.0), 1.0);
  float a = 1.0 - exp(-d * (1.75 - vLayer * 0.2) * (1.0 + fine * 0.35));
  o = vec4(develop(mix(vec3(0.47, 0.47, 0.46), vec3(0.050, 0.046, 0.042), vSoot * (0.86 + 0.14 * fine)) * l, vW), min(a, mix(0.74, 0.6, vSoot)));
}`;

/**
 * Smoke screens. The rules keep smoke as a grid of thickness. It is handed to the graphics card as a small picture, and drawn as a few
 * layers above the ground with one and the same function of place, so that a screen is one body of smoke and never a row of balls.
 */
export class Clouds {
  private map: BattleMap;
  private geometry = new THREE.InstancedBufferGeometry();
  private cells = new THREE.InstancedBufferAttribute(new Float32Array(MAX * LAYERS.length * 4), 4);
  private corners = new THREE.InstancedBufferAttribute(new Float32Array(MAX * LAYERS.length * 4), 4);
  private mesh: THREE.Mesh;
  private w: number;
  private h: number;
  private goal: Float32Array;
  private now: Float32Array;
  private bytes: Uint8Array;
  private picture: THREE.DataTexture;
  private ground: Float32Array;
  private uniforms;
  private empty = true;
  constructor(map: BattleMap, env: Env, scene: THREE.Scene) {
    this.map = map;
    this.w = Math.ceil(map.width / CELL);
    this.h = Math.ceil(map.height / CELL);
    const n = this.w * this.h;
    this.goal = new Float32Array(n);
    this.now = new Float32Array(n);
    this.bytes = new Uint8Array(n);
    this.picture = new THREE.DataTexture(this.bytes, this.w, this.h, THREE.RedFormat);
    this.picture.minFilter = this.picture.magFilter = THREE.LinearFilter;
    this.picture.unpackAlignment = 1;
    this.ground = new Float32Array((this.w + 1) * (this.h + 1));
    for (let j = 0; j <= this.h; j++) for (let i = 0; i <= this.w; i++) this.ground[j * (this.w + 1) + i] = groundHeight(map, Math.min(i * CELL, map.width), Math.min(j * CELL, map.height));
    this.uniforms = { uSmoke: { value: this.picture }, uSmokeSize: { value: new THREE.Vector2(this.w * CELL, this.h * CELL) }, uAdrift: { value: new THREE.Vector2() }, uAlong: { value: new THREE.Vector2(1, 0) }, uSoot: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) }, uRoll: { value: 0 } };
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
    this.geometry.setIndex([0, 1, 2, 0, 2, 3]);
    this.geometry.setAttribute('aCell', this.cells);
    this.geometry.setAttribute('aHeights', this.corners);
    this.mesh = new THREE.Mesh(this.geometry, litMaterial(env, { vertex: VERTEX, fragment: FRAGMENT, uniforms: this.uniforms, transparent: true, depthWrite: false }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 9;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** fires: burning houses and tanks, with their size. */
  update(smoke: SideView['smoke'], wind: Vec2, dt: number, box: Box, fires: { at: Vec2; radius: number }[] = []): void {
    if (!smoke.length && this.empty) { this.mesh.visible = false; return; }
    const strong = Math.hypot(wind.x, wind.y) || 1;
    const [mx, my] = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
    const nearest = fires.length > 6 ? [...fires].sort((a, b) => Math.hypot(a.at.x - mx, a.at.y - my) - Math.hypot(b.at.x - mx, b.at.y - my)) : fires;
    this.uniforms.uSoot.value.forEach((v, i) => {
      const f = nearest[i];
      // Most of it hangs downwind of the fire.
      if (f) v.set(f.at.x + (wind.x / strong) * 7, -f.at.y - (wind.y / strong) * 7, f.radius + 22); else v.set(0, 0, 0);
    });
    const { w, h, goal, now } = this;
    const first = this.empty;
    this.uniforms.uAdrift.value.x += wind.x * dt;
    this.uniforms.uAdrift.value.y -= wind.y * dt;
    this.uniforms.uRoll.value += dt;
    const speed = Math.hypot(wind.x, wind.y);
    if (speed > 0.05) this.uniforms.uAlong.value.set(wind.x / speed, -wind.y / speed);
    goal.fill(0);
    for (const s of smoke) {
      const i = Math.floor(s.at.x / CELL);
      const j = Math.floor(s.at.y / CELL);
      if (i >= 0 && j >= 0 && i < w && j < h) goal[j * w + i] = Math.max(goal[j * w + i]!, s.density);
    }
    // It follows the rules without jumps: quick to come, slow to go.
    let most = 0;
    for (let k = 0; k < now.length; k++) {
      const g = goal[k]!;
      const v = now[k]!;
      if (g === 0 && v === 0) continue;
      const next = first || dt > 0.3 ? g : v + (g - v) * Math.min(1, dt * (g > v ? 1.6 : 0.8));
      now[k] = next < 0.004 && g === 0 ? 0 : next;
      if (now[k]! > most) most = now[k]!;
      this.bytes[k] = clamp(now[k]!, 0, 1) * 255;
    }
    this.empty = most === 0;
    this.picture.needsUpdate = true;
    // Only the squares with smoke in or near them are drawn: near, because its edge is soft and its shadow falls to the side.
    const list: number[] = [];
    const i0 = clamp(Math.floor((box.x0 - 10) / CELL), 0, w - 1);
    const i1 = clamp(Math.floor((box.x1 + 10) / CELL), 0, w - 1);
    const j0 = clamp(Math.floor((box.y0 - 10) / CELL), 0, h - 1);
    const j1 = clamp(Math.floor((box.y1 + 10) / CELL), 0, h - 1);
    for (let j = j0; j <= j1 && list.length < MAX; j++) for (let i = i0; i <= i1 && list.length < MAX; i++) {
      let near = false;
      for (let b = Math.max(0, j - 2); b <= Math.min(h - 1, j + 2) && !near; b++) for (let a = Math.max(0, i - 2); a <= Math.min(w - 1, i + 2) && !near; a++) near = now[b * w + a]! > 0;
      if (near) list.push(j * w + i);
    }
    let n = 0;
    LAYERS.forEach((up, layer) => {
      for (const k of list) {
        const i = k % w;
        const j = (k - i) / w;
        const g = j * (w + 1) + i;
        this.cells.setXYZW(n, i * CELL, j * CELL, layer, up);
        this.corners.setXYZW(n, this.ground[g]!, this.ground[g + 1]!, this.ground[g + w + 1]!, this.ground[g + w + 2]!);
        n++;
      }
    });
    this.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    for (const a of [this.cells, this.corners]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * 4);
      a.needsUpdate = true;
    }
  }
}
