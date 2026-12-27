import * as THREE from 'three';
import type { BattleMap, Building, MapScars, Rng, Vec2 } from '../../shared/index.ts';
import { clamp, createRng } from '../../shared/index.ts';
import type { Env } from '../core/light.ts';
import type { Shadows } from '../core/shadows.ts';
import { buildHouse, cutAbove } from './houses.ts';
import { buildLines } from './lines.ts';
import type { Mines } from './mines.ts';
import { buildMines } from './mines.ts';
import { PROGRAMS, buildingMaterials, programOf } from './material.ts';
import { buildProps } from './props.ts';
import { Shape } from './shape.ts';

interface House { id: string; storeyHeight: number; storeys: number; top: number; cut: number; goal: number; damage: number; burnt: number; hot: number; luck: number; outline: Vec2[] }
/** Houses close together are one piece for the graphics card. It is built again when a wall is blown open. */
interface Group { members: { index: number; building: Building }[]; meshes: THREE.Mesh[]; bits: THREE.Mesh[] }

/** Houses, walls, fences and things lying about. Houses open like a doll's house above the men inside. */
export class Buildings {
  private state: THREE.DataTexture;
  private data: Float32Array;
  private houses: House[] = [];
  private groups: Group[] = [];
  /** Close enough to see beams and stones on the heaps. */
  private close = true;
  private chance: Rng;
  private holes = new Map<string, number>();
  private lineMeshes: THREE.Mesh[] = [];
  private lineKey = '';
  private map: BattleMap;
  private shadows: Shadows;
  private scenes: [THREE.Scene, THREE.Scene];
  private materials: ReturnType<typeof buildingMaterials>;

  constructor(map: BattleMap, env: Env, scene: THREE.Scene, shadows: Shadows) {
    this.map = map;
    this.shadows = shadows;
    this.scenes = [scene, shadows.still];
    const n = Math.max(2, map.buildings.length + 1);
    // First row: cut height, damage, opened, chance. Second row: how black it has burnt, how hot it still is.
    this.data = new Float32Array(n * 8);
    this.state = new THREE.DataTexture(this.data, n, 2, THREE.RGBAFormat, THREE.FloatType);
    this.materials = buildingMaterials(env, this.state, map.season === 'winter' ? 1 : map.season === 'thaw' ? 0.35 : 0);
    this.chance = createRng(map.seed).fork('houses');
    // A few large pieces instead of one, so that what is off the screen can be skipped.
    const groups = new Map<string, Group>();
    map.buildings.forEach((building, index) => {
      const key = `${Math.floor(building.outline[0]!.x / 120)}:${Math.floor(building.outline[0]!.y / 120)}`;
      const g = groups.get(key) ?? { members: [], meshes: [], bits: [] };
      groups.set(key, g);
      g.members.push({ index, building });
      this.holes.set(building.id, 0);
    });
    this.groups = [...groups.values()];
    for (const g of this.groups) this.raise(g);
    const props = new Shape();
    buildProps(props, map);
    if (!props.empty) this.show(props);
    this.write();
  }

  private raise(g: Group): void {
    for (const m of [...g.meshes, ...g.bits]) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    const shape = new Shape();
    const bits = new Shape();
    for (const { index, building: b } of g.members) {
      shape.owner = bits.owner = index + 1;
      const r = this.chance.fork(b.id);
      const top = buildHouse(shape, this.map, b, r, bits);
      this.houses[index] ??= { id: b.id, storeyHeight: b.storeyHeight, storeys: b.storeys, top, cut: top, goal: top, damage: b.damage, burnt: 0, hot: 0, luck: r.next(), outline: b.outline };
    }
    g.meshes = shape.empty ? [] : this.show(shape);
    g.bits = bits.empty ? [] : this.show(bits);
    for (const m of g.bits) m.visible = this.close;
  }

  /** Holes that shells and charges have torn into walls. */
  private breach(scars: MapScars): void {
    for (const s of scars.buildings) {
      const n = s.breaches?.length ?? 0;
      if (n === (this.holes.get(s.id) ?? 0)) continue;
      const g = this.groups.find((v) => v.members.some((m) => m.building.id === s.id));
      const member = g?.members.find((m) => m.building.id === s.id);
      if (!g || !member) continue;
      this.holes.set(s.id, n);
      const plain = this.map.buildings[member.index]!;
      member.building = { ...plain, openings: [...plain.openings, ...(s.breaches ?? []).map((v) => ({ ...v, kind: 'breach' as const }))] };
      this.raise(g);
      this.shadows.dirty = true;
    }
  }

  private show(shape: Shape): THREE.Mesh[] {
    const { whole, parts } = shape.geometry(programOf, PROGRAMS);
    const pieces: [THREE.BufferGeometry | null, THREE.ShaderMaterial, THREE.Scene][] = [...parts.map((g, i): [THREE.BufferGeometry | null, THREE.ShaderMaterial, THREE.Scene] => [g, this.materials.seen[i]!, this.scenes[0]]), [whole, this.materials.dark, this.scenes[1]]];
    return pieces.flatMap(([g, m, scene]) => {
      if (!g) return [];
      const mesh = new THREE.Mesh(g, m);
      mesh.matrixAutoUpdate = false;
      scene.add(mesh);
      return [mesh];
    });
  }

  private write(): void {
    this.houses.forEach((h, i) => this.data.set([h.cut >= h.top - 0.01 ? 1000 : h.cut, Math.max(h.damage, h.burnt * 0.3), clamp((h.top - h.cut) / 1.2, 0, 1), h.luck], (i + 1) * 4));
    const row = this.data.length / 2;
    this.houses.forEach((h, i) => this.data.set([h.burnt, h.hot], row + (i + 1) * 4));
    this.state.needsUpdate = true;
  }

  damage(id: string, value: number): void {
    const h = this.houses.find((x) => x.id === id);
    if (!h || Math.abs(h.damage - value) < 0.005) return;
    h.damage = value;
    this.shadows.dirty = true;
    this.write();
  }

  private mineKey = '';
  private mineMeshes: THREE.Mesh[] = [];
  /** Lids, tape and boards of the minefields this side knows about. */
  mines(list: Mines): void {
    const key = list.map((m) => `${m.at.x.toFixed(1)},${m.at.y.toFixed(1)},${m.own ? 1 : 0}`).join();
    if (key === this.mineKey) return;
    this.mineKey = key;
    for (const m of this.mineMeshes) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    const shape = buildMines(this.map, list);
    this.mineMeshes = shape.empty ? [] : this.show(shape);
    this.shadows.dirty = true;
  }

  /** Inside: for each house with own men in it, the highest floor they stand on. */
  update(inside: Map<string, number>, scars: MapScars, dt: number, burnt?: Map<string, { black: number; hot: number }>, metresPerPixel = 0.05): void {
    this.breach(scars);
    const close = metresPerPixel < 0.2;
    if (close !== this.close) {
      this.close = close;
      this.shadows.dirty = true;
      for (const g of this.groups) for (const m of g.bits) m.visible = close;
    }
    for (const b of scars.buildings) this.damage(b.id, b.damage);
    const key = scars.gaps.length.toString();
    if (key !== this.lineKey) {
      this.lineKey = key;
      for (const m of this.lineMeshes) {
        m.removeFromParent();
        m.geometry.dispose();
      }
      const shape = buildLines(this.map, scars.gaps);
      this.lineMeshes = shape.empty ? [] : this.show(shape);
      this.shadows.dirty = true;
    }
    let moved = false;
    if (burnt?.size) for (const h of this.houses) {
      const v = burnt.get(h.id);
      if (!v || Math.abs(v.black - h.burnt) + Math.abs(v.hot - h.hot) < 0.03) continue;
      h.burnt = v.black;
      h.hot = v.hot;
      moved = this.shadows.dirty = true;
    }
    for (const h of this.houses) {
      const lift = inside.get(h.id);
      h.goal = lift === undefined ? h.top : Math.min(h.top, Math.round(lift / h.storeyHeight) * h.storeyHeight + cutAbove(h.storeyHeight));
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
