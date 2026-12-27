import * as THREE from 'three';
import type { BattleMap, SideView, Vec2 } from '../../shared/index.ts';
import { groundHeight } from '../core/height.ts';
import type { Env } from '../core/light.ts';
import { litMaterial } from '../core/light.ts';
import type { Box } from '../plants/plants.ts';

const VERTEX = /* glsl */ `
in vec4 aAt;   // x, height, z, size
in vec2 aLook; // strength, chance
out vec2 vQ; out vec3 vW; out float vA; flat out vec3 vTurn;
void main() {
  float a = aLook.y * 6.2831 + (aLook.y - 0.5) * uTime * 0.09;
  vTurn = vec3(cos(a), sin(a), aLook.y);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vW = aAt.xyz + (right * position.x + up * position.y) * aAt.w;
  vQ = position.xy; vA = aLook.x;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const FRAGMENT = /* glsl */ `
in vec2 vQ; in vec3 vW; in float vA; flat in vec3 vTurn;
uniform sampler2D uPuffs;
layout(location = 0) out vec4 o;
void main() {
  mat2 m = mat2(vTurn.x, -vTurn.y, vTurn.y, vTurn.x);
  int tile = int(vTurn.z * 3.99);
  vec4 t = texture(uPuffs, (m * vQ * 0.5 + 0.5 + vec2(tile % 2, tile / 2)) * 0.5);
  // Wisps: thin smoke is torn, thick smoke is closed.
  float torn = noise(vW.xz * 0.55 + vTurn.z * 9.0) * 0.6 + noise(vW.xz * 1.7 - uTime * 0.05) * 0.4;
  float a = t.a * vA * smoothstep(0.62 - vA * 0.75, 1.0 - vA * 0.55, torn + 0.28);
  if (a < 0.004) discard;
  vec2 f = (t.xy * 2.0 - 1.0) * m;
  vec3 n = normalize(vec3(f.x, 0.7, -f.y));
  vec3 l = uSunCol * clamp(dot(n, uSunDir) * 0.6 + 0.3, 0.0, 1.0) * (0.3 + 0.7 * t.z) + uSkyCol * (0.5 + 0.4 * t.z);
  if (uFlares > 0.0) l += flareLight(vW, n, 1.0);
  o = vec4(develop(vec3(0.50, 0.50, 0.49) * l, vW), a);
}`;

interface Wisp { x: number; y: number; a: number; size: number; luck: number; rise: number }
const MAX = 700;
const CELL = 4;

/**
 * Smoke screens. The rules keep smoke as a grid of thickness. Here soft puffs drift with the same wind and take their strength from the
 * grid below them, so that the smoke moves smoothly and thins where the rules say it does.
 */
export class Clouds {
  private map: BattleMap;
  private wisps: Wisp[] = [];
  private geometry = new THREE.InstancedBufferGeometry();
  private at: THREE.InstancedBufferAttribute;
  private look: THREE.InstancedBufferAttribute;
  private mesh: THREE.Mesh;
  private grid: Float32Array;
  private count: Uint8Array;
  private w: number;
  private h: number;
  private luck = 7;
  constructor(map: BattleMap, env: Env, scene: THREE.Scene, puffs: THREE.Texture) {
    this.map = map;
    this.w = Math.ceil(map.width / CELL);
    this.h = Math.ceil(map.height / CELL);
    this.grid = new Float32Array(this.w * this.h);
    this.count = new Uint8Array(this.w * this.h);
    const quad = new THREE.PlaneGeometry(2, 2);
    this.geometry.index = quad.index;
    this.geometry.setAttribute('position', quad.getAttribute('position'));
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2);
    this.geometry.setAttribute('aAt', this.at);
    this.geometry.setAttribute('aLook', this.look);
    this.mesh = new THREE.Mesh(this.geometry, litMaterial(env, { vertex: VERTEX, fragment: FRAGMENT, uniforms: { uPuffs: { value: puffs } }, transparent: true, depthWrite: false }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 9;
    scene.add(this.mesh);
  }
  private r(): number {
    this.luck = (Math.imul(this.luck, 1103515245) + 12345) & 0x7fffffff;
    return (this.luck >>> 8) / 0x7fffff;
  }
  private thick(x: number, y: number): number {
    const cx = x / CELL - 0.5;
    const cy = y / CELL - 0.5;
    const i = Math.floor(cx);
    const j = Math.floor(cy);
    const fx = cx - i;
    const fy = cy - j;
    const g = (a: number, b: number) => (a < 0 || b < 0 || a >= this.w || b >= this.h ? 0 : this.grid[b * this.w + a]!);
    return (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy;
  }

  update(smoke: SideView['smoke'], wind: Vec2, dt: number, box: Box): void {
    if (!smoke.length && !this.wisps.length) { this.mesh.visible = false; return; }
    this.grid.fill(0);
    for (const s of smoke) {
      const i = Math.floor(s.at.x / CELL);
      const j = Math.floor(s.at.y / CELL);
      if (i >= 0 && j >= 0 && i < this.w && j < this.h) this.grid[j * this.w + i] = Math.max(this.grid[j * this.w + i]!, s.density);
    }
    this.count.fill(0);
    const keep: Wisp[] = [];
    for (const p of this.wisps) {
      p.x += wind.x * dt * (0.9 + p.luck * 0.2);
      p.y += wind.y * dt * (0.9 + p.luck * 0.2);
      const goal = this.thick(p.x, p.y);
      p.a += (goal - p.a) * Math.min(1, dt * (goal > p.a ? 1.6 : 0.8));
      if (goal < 0.02 && p.a < 0.02) continue;
      keep.push(p);
      const i = Math.floor(p.x / CELL);
      const j = Math.floor(p.y / CELL);
      if (i >= 0 && j >= 0 && i < this.w && j < this.h) this.count[j * this.w + i]!++;
    }
    this.wisps = keep;
    const fresh = this.wisps.length === 0;
    for (const s of smoke) {
      if (this.wisps.length >= MAX) break;
      const i = Math.floor(s.at.x / CELL);
      const j = Math.floor(s.at.y / CELL);
      if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue;
      const want = s.density > 0.45 ? 2 : s.density > 0.05 ? 1 : 0;
      if (this.count[j * this.w + i]! >= want) continue;
      this.count[j * this.w + i]!++;
      this.wisps.push({ x: s.at.x + (this.r() - 0.5) * CELL, y: s.at.y + (this.r() - 0.5) * CELL, a: fresh || dt > 0.3 ? s.density : 0.02, size: 3.6 + this.r() * 2.6, luck: this.r(), rise: 0.8 + this.r() * 1.8 });
    }
    let n = 0;
    for (const p of this.wisps) {
      if (p.x < box.x0 - 8 || p.x > box.x1 + 8 || p.y < box.y0 - 8 || p.y > box.y1 + 8) continue;
      this.at.setXYZW(n, p.x, groundHeight(this.map, p.x, p.y) + p.rise + 1, -p.y, p.size);
      this.look.setXY(n, Math.min(0.78, Math.sqrt(p.a) * 0.8), p.luck);
      n++;
    }
    this.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    this.at.needsUpdate = this.look.needsUpdate = true;
  }
}
