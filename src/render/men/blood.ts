import * as THREE from 'three';
import type { BattleMap, SoldierView } from '../../shared/index.ts';
import { SURFACES, clamp } from '../../shared/index.ts';
import { groundHeight } from '../core/height.ts';
import type { Env } from '../core/light.ts';
import { litMaterial } from '../core/light.ts';
import { hash01 } from '../core/noise.ts';
import type { Box } from '../plants/plants.ts';

/**
 * Blood as it looks from above, and nothing more: a small dark patch under some of those who are badly hurt, drops behind one who crawls or is carried.
 * Wool and earth soak up most of it, so a third show nothing at all. Dark red at first, brown within minutes.
 * The patches darken what lies below them (they are multiplied with it), so by themselves they are clear on snow and stone and hardly seen on grass and earth.
 * They come only from men the player can see at that moment, so no blood gives anybody away.
 */
const VERTEX = /* glsl */ `
in vec4 aSpot;  // x, height, z, radius
in vec4 aLook;  // chance, strength, slope east, slope north
in vec4 aMore;  // how brown (0 to 1), how soft the edge, how long, turn
out vec2 vQ; out vec3 vW; flat out vec4 vLook; flat out vec2 vMore;
void main() {
  float c = cos(aMore.w), s = sin(aMore.w);
  vec2 q = mat2(c, s, -s, c) * (position.xy * vec2(aMore.z, 1.0)) * aSpot.w * 1.5;
  vQ = position.xy * 1.5; vLook = aLook; vMore = aMore.xy;
  vW = vec3(aSpot.x + q.x, aSpot.y + 0.03 + q.x * aLook.z + q.y * aLook.w, aSpot.z - q.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const FRAGMENT = /* glsl */ `
in vec2 vQ; in vec3 vW; flat in vec4 vLook; flat in vec2 vMore;
layout(location = 0) out vec4 o;
void main() {
  // Uneven: it has run along whatever lies lowest.
  float seed = vLook.x * 37.0;
  float r = length(vQ) + gnoise(vQ * 0.9 + seed) * 0.55 + gnoise(vQ * 2.3 + seed * 2.0) * 0.28;
  float thick = smoothstep(1.0, 0.86 - vMore.y * 0.8, r) * (0.72 + 0.28 * smoothstep(0.9, 0.2, r)) * vLook.y;
  // From higher up a patch is smaller than a pixel. Then it is only a trace.
  vec3 tint = mix(vec3(0.42, 0.10, 0.10), vec3(0.44, 0.29, 0.22), vMore.x);
  tint = mix(tint, vec3(0.70, 0.27, 0.26), vMore.y * (1.0 - vMore.x) * smoothstep(0.35, 1.0, r));
  o = vec4(mix(vec3(1.0), tint, clamp(thick, 0.0, 1.0)), 1.0);
}`;

interface Patch { x: number; y: number; h: number; slope: [number, number]; seed: number; size: number; goal: number; full: number; strength: number; soft: number; stretch: number; turn: number; born: number }
interface Man { patch: Patch | null; at: { x: number; y: number }; last: { x: number; y: number }; next: number; since: number; done: boolean }
const MOST = 1600;
/** How much of it can be seen. The rest soaks in. */
const SHOWS: Record<string, number> = { snow: 1, deepSnow: 1, ice: 1, pavedRoad: 0.95, courtyard: 0.95, rubble: 0.8, sand: 0.8, dirtRoad: 0.6, track: 0.55, mud: 0.4, ploughed: 0.45, stubble: 0.45, garden: 0.45, grass: 0.5, orchardFloor: 0.5, forestFloor: 0.4, shallowWater: 0, deepWater: 0 };

export class Blood {
  private map: BattleMap;
  private spot: THREE.InstancedBufferAttribute;
  private look: THREE.InstancedBufferAttribute;
  private more: THREE.InstancedBufferAttribute;
  private geometry = new THREE.InstancedBufferGeometry();
  private mesh: THREE.Mesh;
  private patches: Patch[] = [];
  private men = new Map<string, Man>();
  private now = -1;
  /** False = the player does not want to see any. It goes on being counted, so that it is there when he changes his mind. */
  show = true;
  constructor(map: BattleMap, env: Env, scene: THREE.Scene) {
    this.map = map;
    const quad = new THREE.PlaneGeometry(2, 2);
    this.geometry.index = quad.index;
    this.geometry.setAttribute('position', quad.getAttribute('position'));
    [this.spot, this.look, this.more] = [0, 1, 2].map(() => new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage)) as [THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute];
    this.geometry.setAttribute('aSpot', this.spot);
    this.geometry.setAttribute('aLook', this.look);
    this.geometry.setAttribute('aMore', this.more);
    const material = litMaterial(env, { vertex: VERTEX, fragment: FRAGMENT, transparent: true, depthWrite: false, blending: THREE.CustomBlending, polygonOffset: -3 });
    Object.assign(material, { blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor });
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = 1.5;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** Call once for each picture before the men. */
  begin(time: number): void {
    // A saved battle or a repetition that begins again earlier.
    if (time < this.now - 1) { this.patches = []; this.men.clear(); }
    this.now = time;
  }

  private add(x: number, y: number, h: number, inside: boolean, seed: number, goal: number, strength: number, stretch: number, turn: number): Patch | null {
    const name = SURFACES[this.map.surface[Math.floor(y) * this.map.width + Math.floor(x)] ?? 0] ?? 'grass';
    const shows = inside ? 0.9 : SHOWS[name] ?? 0.3;
    if (shows <= 0) return null;
    const g = (dx: number, dy: number) => groundHeight(this.map, x + dx, y + dy);
    const soft = !inside && /now|ice/.test(name) ? 1 : inside || /paved|court/.test(name) ? 0.12 : 0.4;
    const p: Patch = { x, y, h, slope: inside ? [0, 0] : [(g(0.5, 0) - g(-0.5, 0)), (g(0, 0.5) - g(0, -0.5))], seed, size: goal, goal, full: goal, strength: strength * shows, soft, stretch, turn, born: this.now };
    this.patches.push(p);
    if (this.patches.length > 6000) this.patches.splice(0, 1000);
    return p;
  }

  /** Every man in sight, dead or alive, where he lies or walks right now. carried: somebody has him on his shoulders. */
  man(s: SoldierView, luck: number, x: number, y: number, h: number, carried: boolean, dt: number): void {
    const hurt = s.health === 'down' || s.health === 'dead';
    if (!hurt && !s.bleeding) return;
    let m = this.men.get(s.id);
    if (!m) this.men.set(s.id, (m = { patch: null, at: { x, y }, last: { x, y }, next: 0.6, since: this.now, done: false }));
    const inside = s.inBuilding !== undefined || s.lift > 0.3;
    // Drops behind one who bleeds and moves. Between them long gaps where cloth holds it back.
    const went = Math.hypot(x - m.last.x, y - m.last.y);
    if (went > 4) m.last = { x, y };
    else if (went > m.next && s.bleeding) {
      const k = this.patches.length;
      const n = hash01(k, Math.round(luck * 999), 5);
      const way = Math.atan2(y - m.last.y, x - m.last.x);
      const crawls = !carried && (s.posture === 'prone' || hurt);
      if (n < (s.bleeding === 'bad' ? 0.72 : 0.42)) this.add(x + (n - 0.3) * 0.4, y + (hash01(k, 3, 6) - 0.5) * 0.3, h, inside, n, crawls ? 0.055 + n * 0.05 : 0.022 + n * 0.035, crawls ? 0.5 : 0.75, crawls ? 3 + n * 4 : 1, way);
      m.last = { x, y };
      m.next = 0.45 + hash01(k, 7, 8) * 1.3;
    }
    if (!hurt || carried) return;
    if (m.patch && Math.hypot(x - m.at.x, y - m.at.y) > 1.1) { m.patch = null; m.done = false; }
    if (!m.patch && !m.done) {
      m.done = true;
      m.at = { x, y };
      const chance = (luck * 61) % 1;
      if (chance < 0.34) return;
      // Half hidden by himself: it comes out beside the body.
      const side = (luck * 17) % 1 < 0.5 ? 1 : -1;
      const a = s.heading + side * (Math.PI / 2 + ((luck * 29) % 1) - 0.5);
      const full = chance < 0.86 ? 0.11 + ((luck * 83) % 1) * 0.07 : 0.20 + ((luck * 83) % 1) * 0.06;
      m.patch = this.add(x + Math.sin(a) * 0.27, y + Math.cos(a) * 0.27, h, inside, (luck * 7) % 1, full, 0.95, 1 + ((luck * 43) % 1) * 0.6, luck * 40);
      // Who lay there before he came into sight has bled for a while.
      if (m.patch && s.bleeding && this.now > 2) { m.patch.size = 0.04; m.patch.goal = 0.04; }
    }
    const p = m.patch;
    if (!p) return;
    // It spreads while he bleeds, and stops when somebody has helped him.
    if (s.bleeding) p.goal = Math.min(p.full, p.goal + (p.full * dt) / (s.bleeding === 'bad' ? 70 : 150));
    else if (s.health === 'dead' && p.goal < p.full * 0.8) p.goal = Math.min(p.full * 0.8, p.goal + (p.full * dt) / 60);
    p.size = p.goal;
  }

  /** rain: 0 to 1. */
  end(box: Box, metresPerPixel: number, rain: number, dt: number): void {
    if (rain > 0.3 && dt > 0) {
      for (const p of this.patches) p.strength *= Math.exp((-dt * rain) / 200);
      this.patches = this.patches.filter((p) => p.strength > 0.04);
    }
    // Nobody can see it from high up.
    this.mesh.visible = this.show && metresPerPixel < 0.14 && this.patches.length > 0;
    if (!this.mesh.visible) return;
    let n = 0;
    for (let i = this.patches.length - 1; i >= 0 && n < MOST; i--) {
      const p = this.patches[i]!;
      if (p.x < box.x0 - 1 || p.x > box.x1 + 1 || p.y < box.y0 - 1 || p.y > box.y1 + 1 || p.size < metresPerPixel * 0.3) continue;
      this.spot.setXYZW(n, p.x, p.h, -p.y, p.size);
      this.look.setXYZW(n, p.seed, p.strength, p.slope[0], p.slope[1]);
      this.more.setXYZW(n, 1 - Math.exp(-(this.now - p.born) / (p.soft > 0.9 ? 900 : 200)), clamp(p.soft, 0, 1), p.stretch, p.turn);
      n++;
    }
    this.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    for (const a of [this.spot, this.look, this.more]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
}
