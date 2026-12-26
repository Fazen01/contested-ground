import * as THREE from 'three';
import type { BattleMap, SideView, SoldierView } from '../shared/index.ts';
import { groundHeight } from './core/height.ts';
import type { Env } from './core/light.ts';
import { litMaterial } from './core/light.ts';
import type { Shadows } from './core/shadows.ts';
import { depthMaterial } from './core/shadows.ts';

/** Simple shapes until the real models are in place. Each part disappears from here when its real version exists. */
const VERTEX = /* glsl */ `
in vec4 aPlace; in vec4 aShape; in vec3 aTint;
out vec3 vW; out vec3 vN; out vec3 vTint;
void main() {
  float c = cos(aPlace.w), s = sin(aPlace.w);
  mat3 r = mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c);
  vec3 p = position * aShape.xyz;
  if (aShape.w > 0.5) p = vec3(p.x, -p.z, p.y);
  vN = r * normalize(aShape.w > 0.5 ? vec3(normal.x, -normal.z, normal.y) : normal);
  vW = r * p + aPlace.xyz; vTint = aTint;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const FRAGMENT = /* glsl */ `
in vec3 vW; in vec3 vN; in vec3 vTint;
layout(location = 0) out vec4 o;
void main() {
  vec3 n = normalize(vN);
  o = vec4(develop(lit(vTint * (0.85 + 0.3 * noise(vW.xz * 3.0)), n, sunlit(vW, n), 0.8, vW), vW), 1.0);
}`;

class Batch {
  geometry: THREE.InstancedBufferGeometry;
  private place: THREE.InstancedBufferAttribute;
  private shape: THREE.InstancedBufferAttribute;
  private tint: THREE.InstancedBufferAttribute;
  count = 0;
  constructor(base: THREE.BufferGeometry, max: number, scene: THREE.Scene, shade: THREE.Scene, material: THREE.Material, dark: THREE.Material) {
    this.geometry = new THREE.InstancedBufferGeometry();
    this.geometry.index = base.index;
    this.geometry.setAttribute('position', base.getAttribute('position'));
    this.geometry.setAttribute('normal', base.getAttribute('normal'));
    this.place = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.shape = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.geometry.setAttribute('aPlace', this.place);
    this.geometry.setAttribute('aShape', this.shape);
    this.geometry.setAttribute('aTint', this.tint);
    for (const [s, m] of [[scene, material], [shade, dark]] as const) {
      const mesh = new THREE.Mesh(this.geometry, m);
      mesh.frustumCulled = false;
      s.add(mesh);
    }
  }
  add(x: number, h: number, y: number, turn: number, sx: number, sy: number, sz: number, lying: boolean, tint: THREE.Color): void {
    const i = this.count++;
    this.place.setXYZW(i, x, h, -y, turn);
    this.shape.setXYZW(i, sx, sy, sz, lying ? 1 : 0);
    this.tint.setXYZ(i, tint.r, tint.g, tint.b);
    this.geometry.instanceCount = this.count;
  }
  done(): void {
    this.place.needsUpdate = this.shape.needsUpdate = this.tint.needsUpdate = true;
    this.geometry.instanceCount = this.count;
  }
}

export function createStopgap(map: BattleMap, env: Env, scene: THREE.Scene, shadows: Shadows) {
  const material = litMaterial(env, { vertex: VERTEX, fragment: FRAGMENT });
  const dark = depthMaterial(VERTEX.replace(/out vec3 \w+;/g, '').replace(/vN = [^;]+;/, '').replace(/vW = ([^;]+);/, 'vec3 vW = $1;').replace('vTint = aTint;', ''));
  const box = new Batch(new THREE.BoxGeometry(1, 1, 1), 40000, scene, shadows.still, material, dark);
  const ball = new Batch(new THREE.IcosahedronGeometry(1, 2), 8000, scene, shadows.still, material, dark);
  const men = new Batch(new THREE.CapsuleGeometry(0.28, 1.1, 3, 8), 2048, scene, shadows.moving, material, dark);
  const leaf = new THREE.Color(0.045, 0.075, 0.02);
  const stone = new THREE.Color(0.24, 0.22, 0.17);
  for (const line of map.lines) {
    if (!['bocage', 'hedge', 'stoneWall'].includes(line.kind)) continue;
    let along = 0;
    for (let i = 0; i + 1 < line.points.length; i++) {
      const a = line.points[i]!;
      const b = line.points[i + 1]!;
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      for (let s = 0; s < length; s += 2) {
        if (line.gaps.some((g) => along + s + 1 > g.from && along + s + 1 < g.to)) continue;
        const x = a.x + ((b.x - a.x) * (s + 1)) / length;
        const y = a.y + ((b.y - a.y) * (s + 1)) / length;
        box.add(x, groundHeight(map, x, y) + line.height / 2, y, Math.atan2(b.y - a.y, b.x - a.x), 2.05, line.height, line.width, false, line.kind === 'stoneWall' ? stone : leaf);
      }
      along += length;
    }
  }
  for (const t of map.trees) ball.add(t.at.x, groundHeight(map, t.at.x, t.at.y) + t.height - t.crown, t.at.y, t.at.x, t.crown, t.crown, t.crown, false, leaf);
  for (const b of map.buildings) {
    const xs = b.outline.map((p) => p.x);
    const ys = b.outline.map((p) => p.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const h = b.storeys * b.storeyHeight;
    box.add((x0 + x1) / 2, groundHeight(map, (x0 + x1) / 2, (y0 + y1) / 2) + h / 2, (y0 + y1) / 2, 0, x1 - x0, h, y1 - y0, false, stone);
  }
  box.done();
  ball.done();
  const tint = { allied: new THREE.Color(0.15, 0.17, 0.06), axis: new THREE.Color(0.13, 0.15, 0.14), lost: new THREE.Color(0.1, 0.04, 0.03) };
  const last = new Map<string, { x0: number; y0: number; x: number; y: number; tick: number }>();
  const man = (s: SoldierView, colour: THREE.Color, tick: number, blend: number) => {
    let q = last.get(s.id);
    if (!q) last.set(s.id, (q = { x0: s.at.x, y0: s.at.y, x: s.at.x, y: s.at.y, tick }));
    if (q.tick !== tick) Object.assign(q, { x0: q.x, y0: q.y, x: s.at.x, y: s.at.y, tick });
    const x = q.x0 + (q.x - q.x0) * blend;
    const y = q.y0 + (q.y - q.y0) * blend;
    const lying = s.posture === 'prone' || s.health === 'down' || s.health === 'dead';
    const low = s.posture === 'crouch' && !lying;
    men.add(x, groundHeight(map, x, y) + s.lift + (lying ? 0.28 : low ? 0.6 : 0.85), y, -s.heading, 1, low ? 0.7 : 1, 1, lying, s.health === 'fit' ? colour : tint.lost);
  };
  return {
    draw(view: SideView, blend: number): void {
      men.count = 0;
      for (const t of view.own) for (const s of t.soldiers) man(s, tint[t.side], view.tick, blend);
      for (const c of view.contacts) if (c.team) for (const s of c.team.soldiers) man(s, tint[c.team.side], view.tick, blend);
      men.done();
    },
  };
}
