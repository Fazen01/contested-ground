import * as THREE from 'three';
import type { BattleMap, MapScars, Vec2 } from '../../shared/index.ts';
import { clamp, createRng } from '../../shared/index.ts';
import type { Env } from '../core/light.ts';
import type { Shadows } from '../core/shadows.ts';
import { buildHouse } from './houses.ts';
import { buildLines } from './lines.ts';
import { buildingMaterials } from './material.ts';
import { buildProps } from './props.ts';
import { Shape } from './shape.ts';

interface House { id: string; storeyHeight: number; storeys: number; top: number; cut: number; goal: number; damage: number; luck: number; outline: Vec2[] }

/** Houses, walls, fences and things lying about. Houses open like a doll's house above the men inside. */
export class Buildings {
  private state: THREE.DataTexture;
  private data: Float32Array;
  private houses: House[] = [];
  private lines: THREE.BufferGeometry | null = null;
  private lineMeshes: THREE.Mesh[] = [];
  private lineKey = '';
  private map: BattleMap;
  private shadows: Shadows;
  private scenes: [THREE.Scene, THREE.Scene];
  private materials: { seen: THREE.ShaderMaterial; dark: THREE.ShaderMaterial };

  constructor(map: BattleMap, env: Env, scene: THREE.Scene, shadows: Shadows) {
    this.map = map;
    this.shadows = shadows;
    this.scenes = [scene, shadows.still];
    const n = Math.max(2, map.buildings.length + 1);
    this.data = new Float32Array(n * 4);
    this.state = new THREE.DataTexture(this.data, n, 1, THREE.RGBAFormat, THREE.FloatType);
    this.materials = buildingMaterials(env, this.state, map.season === 'winter' ? 1 : map.season === 'thaw' ? 0.35 : 0);
    const rng = createRng(map.seed).fork('houses');
    // A few large pieces instead of one, so that what is off the screen can be skipped.
    const groups = new Map<string, Shape>();
    map.buildings.forEach((b, i) => {
      const key = `${Math.floor(b.outline[0]!.x / 120)}:${Math.floor(b.outline[0]!.y / 120)}`;
      const shape = groups.get(key) ?? new Shape();
      groups.set(key, shape);
      shape.owner = i + 1;
      const r = rng.fork(b.id);
      const top = buildHouse(shape, map, b, r);
      this.houses.push({ id: b.id, storeyHeight: b.storeyHeight, storeys: b.storeys, top, cut: top, goal: top, damage: b.damage, luck: r.next(), outline: b.outline });
    });
    const props = new Shape();
    buildProps(props, map);
    for (const s of [...groups.values(), props]) if (!s.empty) this.show(s.geometry());
    this.write();
  }

  private show(g: THREE.BufferGeometry): THREE.Mesh[] {
    return [this.materials.seen, this.materials.dark].map((m, i) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.matrixAutoUpdate = false;
      this.scenes[i]!.add(mesh);
      return mesh;
    });
  }

  private write(): void {
    this.houses.forEach((h, i) => this.data.set([h.cut >= h.top - 0.01 ? 1000 : h.cut, h.damage, clamp((h.top - h.cut) / 1.2, 0, 1), h.luck], (i + 1) * 4));
    this.state.needsUpdate = true;
  }

  damage(id: string, value: number): void {
    const h = this.houses.find((x) => x.id === id);
    if (!h || Math.abs(h.damage - value) < 0.005) return;
    h.damage = value;
    this.shadows.dirty = true;
    this.write();
  }

  /** Inside: for each house with own men in it, the highest floor they stand on. */
  update(inside: Map<string, number>, scars: MapScars, dt: number): void {
    for (const b of scars.buildings) this.damage(b.id, b.damage);
    const key = scars.gaps.length.toString();
    if (key !== this.lineKey) {
      this.lineKey = key;
      for (const m of this.lineMeshes) m.removeFromParent();
      this.lines?.dispose();
      const shape = buildLines(this.map, scars.gaps);
      this.lineMeshes = [];
      if (!shape.empty) {
        this.lines = shape.geometry();
        this.lineMeshes = this.show(this.lines);
      }
      this.shadows.dirty = true;
    }
    let moved = false;
    for (const h of this.houses) {
      const lift = inside.get(h.id);
      h.goal = lift === undefined ? h.top : Math.min(h.top, Math.round(lift / h.storeyHeight) * h.storeyHeight + Math.min(1.75, h.storeyHeight - 0.4));
      if (Math.abs(h.goal - h.cut) < 0.005) continue;
      const k = dt > 0 ? 1 - Math.exp(-dt * 5) : 1;
      h.cut += (h.goal - h.cut) * k;
      if (Math.abs(h.goal - h.cut) < 0.02) h.cut = h.goal;
      moved = true;
    }
    if (moved) this.write();
  }

  /** The house at a spot on the ground. */
  at(p: Vec2): string | undefined {
    return this.houses.find((h) => {
      let odd = false;
      for (let i = 0, j = h.outline.length - 1; i < h.outline.length; j = i++) {
        const a = h.outline[i]!;
        const b = h.outline[j]!;
        if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) odd = !odd;
      }
      return odd;
    })?.id;
  }
}
