import * as THREE from 'three';
import type { BattleMap, Building, MapScars, Rng, Vec2 } from '../../shared/index.ts';
import { clamp, createRng } from '../../shared/index.ts';
import type { Env } from '../core/light.ts';
import type { Shadows } from '../core/shadows.ts';
import type { Looks } from '../ground/looks.ts';
import { buildHouse, cutAbove } from './houses.ts';
import { buildLines } from './lines.ts';
import type { Mines } from './mines.ts';
import { buildMines } from './mines.ts';
import { PROGRAMS, ROOFS, buildingMaterials, programOf } from './material.ts';
import { buildProps } from './props.ts';
import { BIG, SMALL, beside, buildTorn } from './torn.ts';
import { Shape } from './shape.ts';

interface House { id: string; storeyHeight: number; storeys: number; top: number; cut: number; goal: number; damage: number; burnt: number; hot: number; /** How far the fire has eaten the roof, on the scale of damage. */ open: number; luck: number; outline: Vec2[];
  /** The damage and the number of openings it was last built with, and its own meshes since it was built anew by itself. */
  built: number; holes: number; /** How much more of the roof the fire has eaten since the shadows were drawn. */ eaten: number; own: THREE.Mesh[] | null }
/** Houses close together are one piece for the graphics card. It is built again when a wall is blown open. */
interface Group { members: { index: number; building: Building }[]; meshes: THREE.Mesh[] }

/** Houses, walls, fences and things lying about. Houses open like a doll's house above the men inside. */
export class Buildings {
  private state: THREE.DataTexture;
  private data: Float32Array;
  private houses: House[] = [];
  private groups: Group[] = [];
  /** Close enough to see beams and stones on the heaps. */
  private close = true;
  private chance: Rng;
  private places = new Map<string, number>();
  private breaches = new Map<number, Building['openings']>();
  private first = true;
  private dirty = false;
  private flues = new Map<string, [number, number, number][]>();
  private lineMeshes: THREE.Mesh[] = [];
  private tornMeshes: THREE.Mesh[] = [];
  private counted = 0;
  private opened = 0;
  /** Hay that hangs out of the stacks: thinner than a pixel from further away. */
  private fine: THREE.Mesh[];
  private near = true;
  /** How many gaps the lines were built with, which points of the large piece belong to which line, and lines that were broken since then, by squares. */
  private gapped = -1;
  private spans = new Map<string, [number, number]>();
  private broken = new Map<string, { ids: Set<string>; meshes: THREE.Mesh[] }>();
  private map: BattleMap;
  private shadows: Shadows;
  private scenes: [THREE.Scene, THREE.Scene];
  private materials: ReturnType<typeof buildingMaterials>;

  constructor(map: BattleMap, env: Env, scene: THREE.Scene, shadows: Shadows, looks: Looks) {
    this.map = map;
    this.shadows = shadows;
    this.scenes = [scene, shadows.still];
    // Every house has two places: one in its group, one for the time after it has been hit and built anew.
    const n = Math.max(2, map.buildings.length * 2 + 1);
    // First row: cut height, damage, opened, chance. Second row: how black it has burnt, how hot it still is.
    this.data = new Float32Array(n * 8);
    this.state = new THREE.DataTexture(this.data, n, 2, THREE.RGBAFormat, THREE.FloatType);
    this.materials = buildingMaterials(env, this.state, map.season === 'winter' ? 1 : map.season === 'thaw' ? 0.35 : 0, looks);
    this.chance = createRng(map.seed).fork('houses');
    // A few large pieces instead of one, so that what is off the screen can be skipped.
    const groups = new Map<string, Group>();
    map.buildings.forEach((building, index) => {
      const key = `${Math.floor(building.outline[0]!.x / 64)}:${Math.floor(building.outline[0]!.y / 64)}`;
      const g = groups.get(key) ?? { members: [], meshes: [] };
      groups.set(key, g);
      g.members.push({ index, building });
      this.places.set(building.id, index);
    });
    this.groups = [...groups.values()];
    for (const g of this.groups) this.raise(g);
    const props = new Shape();
    const fine = new Map<string, Shape>();
    buildProps(props, map, (at) => {
      const key = `${Math.floor(at.x / 128)}:${Math.floor(at.y / 128)}`;
      const s = fine.get(key) ?? new Shape();
      fine.set(key, s);
      return s;
    });
    if (!props.empty) this.show(props, 'things', 96);
    this.fine = [...fine.values()].flatMap((s) => (s.empty ? [] : this.show(s, 'things')));
    this.write();
  }

  private raise(g: Group): void {
    for (const m of g.meshes) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    const shape = new Shape();
    const bits = new Shape();
    for (const { index, building } of g.members) this.build(shape, bits, index, building, index + 1);
    g.meshes = this.showHouses(shape, bits);
  }
  private showHouses(shape: Shape, bits: Shape): THREE.Mesh[] {
    shape.details(bits);
    const list = shape.empty ? [] : this.show(shape);
    this.fineness(list);
    return list;
  }
  /** Beams and stones on the heaps are drawn from close by only. */
  private fineness(list: THREE.Mesh[]): void {
    for (const m of list) {
      const main = m.geometry.userData['main'] as number;
      m.geometry.setDrawRange(0, this.close ? Infinity : main);
      m.visible = this.close || main > 0;
    }
  }
  /** Where smoke would come out of this house, if a chimney still stands. */
  flue(id: string): [number, number, number] | undefined { return this.flues.get(id)?.[0]; }
  private build(shape: Shape, bits: Shape, index: number, plan: Building, owner: number): void {
    shape.owner = bits.owner = owner;
    const old = this.houses[index];
    const b = { ...plan, damage: Math.max(plan.damage, old?.damage ?? 0) };
    const r = this.chance.fork(b.id);
    const { top, flues } = buildHouse(shape, this.map, b, r, bits);
    this.flues.set(b.id, flues);
    if (old) Object.assign(old, { top, built: b.damage, holes: b.openings.length });
    else this.houses[index] = { id: b.id, storeyHeight: b.storeyHeight, storeys: b.storeys, top, cut: top, goal: top, damage: b.damage, built: b.damage, holes: b.openings.length, burnt: b.burnt ? 0.6 : 0, hot: 0, open: 0, eaten: 0, luck: r.next(), outline: b.outline, own: null };
  }

  /** What shells and charges have done since the houses were built: more damage, and holes in walls. A house that has changed is built anew, by itself. */
  private mend(scars: MapScars, all: boolean): void {
    const changed: number[] = [];
    for (const s of scars.buildings) {
      const index = this.places.get(s.id);
      if (index === undefined) continue;
      const h = this.houses[index]!;
      if (s.damage > h.damage + 0.004) { h.damage = s.damage; this.dirty = true; }
      const holes = this.map.buildings[index]!.openings.length + (s.breaches?.length ?? 0);
      if (holes !== h.holes || h.damage > h.built + (h.built < 0.05 ? 0.02 : 0.035)) {
        this.breaches.set(index, (s.breaches ?? []).map((v) => ({ ...v, kind: 'breach' as const })));
        changed.push(index);
      }
    }
    if (!changed.length) return;
    this.dirty = true;
    if (all) this.shadows.dirty = true;
    const plan = (index: number): Building => { const b = this.map.buildings[index]!; return { ...b, openings: [...b.openings, ...(this.breaches.get(index) ?? [])] }; };
    if (all) {
      // Before the first picture: whole groups at once.
      for (const g of this.groups) if (g.members.some((m) => changed.includes(m.index))) {
        for (const m of g.members) m.building = plan(m.index);
        this.raise(g);
      }
      return;
    }
    // One for each picture, because it takes a few thousandths of a second.
    const index = changed[0]!;
    const h = this.houses[index]!;
    this.shadows.touch(h.outline[0]!.x, h.outline[0]!.y, 40);
    for (const m of h.own ?? []) { m.removeFromParent(); m.geometry.dispose(); }
    const [shape, bits] = [new Shape(), new Shape()];
    this.build(shape, bits, index, plan(index), index + 1 + this.map.buildings.length);
    h.own = this.showHouses(shape, bits);
  }

  /** name: only for measuring. cell: see `geometry`. order: things that leaves mostly hide are drawn after them. */
  private show(shape: Shape, name = 'houses', cell?: number, order = 0): THREE.Mesh[] {
    const { whole, parts } = shape.geometry(programOf, PROGRAMS, cell);
    const make = (g: THREE.BufferGeometry, m: THREE.ShaderMaterial, scene: THREE.Scene): THREE.Mesh => {
      const mesh = new THREE.Mesh(g, m);
      mesh.matrixAutoUpdate = false;
      mesh.name = name;
      mesh.renderOrder = order;
      scene.add(mesh);
      return mesh;
    };
    // Roofs first: what they hide is then never worked on.
    const seen = parts.flatMap((l, i) => l.map((g) => { const m = make(g, this.materials.seen[i]!, this.scenes[0]); if (i === ROOFS) m.renderOrder -= 0.2; return m; }));
    return [...seen, ...whole.map((g) => make(g, this.materials.dark, this.scenes[1]))];
  }

  private write(): void {
    const n = this.map.buildings.length;
    const row = this.data.length / 2;
    this.houses.forEach((h, i) => {
      const now = [h.cut >= h.top - 0.01 ? 1000 : h.cut, Math.max(h.built, h.burnt * 0.3, h.open), clamp((h.top - h.cut) / 1.2, 0, 1), h.luck];
      // The one in the group is not drawn any more once the house has been built anew.
      this.data.set(h.own ? [-100, now[1]!, 0, h.luck] : now, (i + 1) * 4);
      this.data.set(now, (i + 1 + n) * 4);
      for (const k of [0, n]) this.data.set([h.burnt, h.hot], row + (i + 1 + k) * 4);
    });
    this.state.needsUpdate = true;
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
    this.mineMeshes = shape.empty ? [] : this.show(shape, 'things');
    this.shadows.dirty = true;
  }

  /** Inside: for each house with own men in it, the highest floor they stand on. */
  update(inside: Map<string, number>, scars: MapScars, dt: number, burnt?: Map<string, { black: number; hot: number; open: number }>, metresPerPixel = 0.05): void {
    this.mend(scars, this.first);
    this.first = false;
    const near = metresPerPixel < 0.075;
    if (near !== this.near) {
      this.near = near;
      for (const m of this.fine) m.visible = near;
    }
    const close = metresPerPixel < 0.2;
    if (close !== this.close) {
      this.close = close;
      this.shadows.dirty = true;
      for (const g of this.groups) this.fineness(g.meshes);
      for (const h of this.houses) if (h.own) this.fineness(h.own);
    }
    if (scars.gaps.length !== this.gapped) {
      const fresh = this.gapped >= 0 && scars.gaps.length > this.gapped ? scars.gaps.slice(this.gapped) : null;
      this.gapped = scars.gaps.length;
      if (fresh) this.tear(new Set(fresh.map((g) => g.lineId)), scars.gaps);
      else {
        for (const m of [...this.lineMeshes, ...[...this.broken.values()].flatMap((b) => b.meshes)]) { m.removeFromParent(); m.geometry.dispose(); }
        this.broken.clear();
        this.spans.clear();
        const shape = buildLines(this.map, scars.gaps, undefined, this.spans);
        this.lineMeshes = shape.empty ? [] : this.show(shape, 'banks and walls', 96, 0.5);
        this.shadows.dirty = true;
      }
    }
    // Only what is new is built, or every shell beside a hedge would make the picture stand still for a moment. Most fall on open ground and tear nothing.
    const [craters, gaps] = [scars.craters.slice(this.counted).filter((c) => c.radius >= BIG || c.radius >= SMALL && beside(this.map, c)), scars.gaps.slice(this.opened)];
    this.counted = scars.craters.length;
    this.opened = scars.gaps.length;
    if (craters.length || gaps.length) {
      const many = this.tornMeshes.length > 60;
      if (many) for (const m of this.tornMeshes.splice(0)) { m.removeFromParent(); m.geometry.dispose(); }
      const shape = buildTorn(this.map, many ? scars : { ...scars, craters, gaps });
      if (!shape.empty) this.tornMeshes.push(...this.show(shape, 'things', 96));
      if (gaps.length || many) this.shadows.dirty = true;
      else for (const c of craters) this.shadows.touch(c.at.x, c.at.y, 12);
    }
    let moved = this.dirty;
    this.dirty = false;
    if (burnt?.size) for (const h of this.houses) {
      const v = burnt.get(h.id);
      if (!v || Math.abs(v.black - h.burnt) + Math.abs(v.hot - h.hot) + Math.abs(v.open - h.open) < 0.03) continue;
      const before = Math.max(h.built, h.burnt * 0.3, h.open);
      h.burnt = v.black;
      h.open = v.open;
      h.hot = v.hot;
      moved = true;
      // Soot and embers throw no shadow. Only holes in the roof let the sun through.
      h.eaten += Math.max(h.built, h.burnt * 0.3, h.open) - before;
      if (h.eaten > 0.02) { h.eaten = 0; this.shadows.touch(h.outline[0]!.x, h.outline[0]!.y, 40); }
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

  /**
   * A bank or wall has been opened during the battle. Building all lines of a map takes a tenth of a second, and the picture would stand still for as long.
   * So the line is taken out of the large piece, and built anew together with the others that were broken in the same square.
   */
  private tear(ids: Set<string>, gaps: MapScars['gaps']): void {
    const again = new Set<string>();
    const out: [number, number][] = [];
    for (const line of this.map.lines) {
      if (!ids.has(line.id)) continue;
      const key = `${Math.floor(line.points[0]!.x / 96)}:${Math.floor(line.points[0]!.y / 96)}`;
      const b = this.broken.get(key) ?? { ids: new Set<string>(), meshes: [] };
      this.broken.set(key, b);
      again.add(key);
      const span = this.spans.get(line.id);
      if (!b.ids.has(line.id) && span && span[1] > span[0]) out.push(span);
      b.ids.add(line.id);
    }
    if (out.length) for (const m of this.lineMeshes) {
      const index = m.geometry.index!;
      const list = index.array;
      let touched = false;
      for (let t = 0; t < list.length; t += 3) {
        const p = list[t]!;
        for (const [a, z] of out) if (p >= a && p < z) { list[t + 1] = list[t + 2] = p; touched = true; break; }
      }
      if (touched) index.needsUpdate = true;
    }
    for (const key of again) {
      const b = this.broken.get(key)!;
      for (const m of b.meshes) { m.removeFromParent(); m.geometry.dispose(); }
      const shape = buildLines(this.map, gaps, b.ids);
      b.meshes = shape.empty ? [] : this.show(shape, 'banks and walls', 96, 0.5);
    }
    this.shadows.dirty = true;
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
