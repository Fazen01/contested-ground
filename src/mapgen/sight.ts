import type { BattleMap, Vec2 } from '../shared/index.ts';
import { SURFACES } from '../shared/index.ts';
import { length, pointAt, toEdge } from './geometry.ts';
import { heightAt } from './ground.ts';

/**
 * Simple sight for checking maps: solid things on a one-metre grid. The battle rules have their own, finer one.
 * Single trees and orchards are ignored. In a wood one sees no further than WOODED metres.
 */
export interface Sight {
  clear(from: Vec2, eye: number, to: Vec2, target: number): boolean;
  /** Metres you can see in a direction (dx, dy = unit vector), looking at men who crouch. */
  far(from: Vec2, eye: number, dx: number, dy: number, target: number): number;
  /** Height of what stands here above the ground. Below zero in lanes and ditches. */
  top: Float32Array;
}

/** Metres of wood that hide a man. */
const WOODED = 40;
const FOREST = SURFACES.indexOf('forestFloor');
/** Reeds: how high they stand, and how many metres of them nobody sees through. From above one looks over them. */
const REEDS = SURFACES.indexOf('reeds');
const REED_TOP = 2.3;
const REEDY = 30;

export function createSight(map: BattleMap): Sight {
  const { width: W, height: H } = map;
  const base = new Float32Array(W * H);
  const top = new Float32Array(W * H);
  /** Which house stands here, so that one can look out of it. */
  const house = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) base[y * W + x] = heightAt(map.ground, x + 0.5, y + 0.5);
  const around = (at: Vec2, r: number, act: (i: number) => void): void => {
    for (let y = Math.max(0, Math.floor(at.y - r)); y <= Math.min(H - 1, at.y + r); y++) {
      for (let x = Math.max(0, Math.floor(at.x - r)); x <= Math.min(W - 1, at.x + r); x++) {
        if (Math.hypot(x + 0.5 - at.x, y + 0.5 - at.y) <= r) act(y * W + x);
      }
    }
  };
  const low = ['sunkenLane', 'ditch', 'stream', 'trench'];
  for (const l of map.lines) {
    if (l.kind !== 'sunkenLane') continue;
    for (let s = 0, t = length(l.points); s <= t; s += 0.5) around(pointAt(l.points, s).at, l.width / 2, (i) => { top[i] = Math.min(top[i]!, -l.height); });
  }
  for (const l of map.lines) {
    if (low.includes(l.kind) || l.kind === 'wire' || l.kind === 'fence' || l.kind === 'railway') continue;
    for (let s = 0, t = length(l.points); s <= t; s += 0.5) {
      if (l.gaps.some((g) => s > g.from && s < g.to)) continue;
      around(pointAt(l.points, s).at, Math.max(0.75, l.width / 2 - 0.3), (i) => { top[i] = Math.max(top[i]!, l.height); });
    }
  }
  for (const [n, b] of map.buildings.entries()) {
    const x = b.outline.map((p) => p.x);
    const y = b.outline.map((p) => p.y);
    // The same as in the battle rules: beyond half destroyed the walls come down.
    const h = b.storeys * b.storeyHeight * (b.damage > 0.45 ? Math.max(0.15, Math.min(1, 1.35 - b.damage)) : 1) + (b.damage > 0.6 ? 0 : 1.6);
    for (let yy = Math.floor(Math.min(...y)); yy <= Math.max(...y); yy++) for (let xx = Math.floor(Math.min(...x)); xx <= Math.max(...x); xx++) {
      if (xx >= 0 && yy >= 0 && xx < W && yy < H && toEdge(b.outline, { x: xx + 0.5, y: yy + 0.5 }) < 0.3) [top[yy * W + xx], house[yy * W + xx]] = [h, n + 1];
    }
  }
  const ray = (from: Vec2, eye: number, dx: number, dy: number, reach: number, target: number, all: boolean): number => {
    const start = Math.floor(from.y) * W + Math.floor(from.x);
    const e = base[start]! + Math.min(0, top[start]!) + eye;
    let steepest = -Infinity;
    let last = 0;
    let wood = 0;
    let reed = 0;
    for (let s = 1.5; s <= reach; s++) {
      const x = Math.floor(from.x + dx * s);
      const y = Math.floor(from.y + dy * s);
      if (x < 0 || y < 0 || x >= W || y >= H) break;
      const i = y * W + x;
      if (map.surface[i] === FOREST && ++wood > WOODED) break;
      if (house[start] && house[i] === house[start]) continue;
      const lane = Math.min(0, top[i]!);
      if ((base[i]! + lane + target - e) / s >= steepest && top[i]! < target) last = s;
      else if (all && s > last + 60) break;
      const blocked = (base[i]! + (map.surface[i] === REEDS && ++reed > REEDY ? REED_TOP : top[i]!) - e) / s;
      if (blocked > steepest) steepest = blocked;
    }
    return last;
  };
  return {
    top,
    clear(from, eye, to, target) {
      const d = Math.hypot(to.x - from.x, to.y - from.y);
      if (d < 2) return true;
      const dx = (to.x - from.x) / d;
      const dy = (to.y - from.y) / d;
      const start = Math.floor(from.y) * W + Math.floor(from.x);
      const goal = Math.floor(to.y) * W + Math.floor(to.x);
      const e = base[start]! + Math.min(0, top[start]!) + eye;
      const z = base[goal]! + Math.min(0, top[goal]!) + target;
      let wood = 0;
      let reed = 0;
      for (let s = 1.5; s < d - 0.7; s++) {
        const i = Math.floor(from.y + dy * s) * W + Math.floor(from.x + dx * s);
        if (map.surface[i] === FOREST && ++wood > WOODED) return false;
        if (house[start] && house[i] === house[start]) continue;
        const line = e + ((z - e) * s) / d;
        if (base[i]! + top[i]! > line || (map.surface[i] === REEDS && base[i]! + REED_TOP > line && ++reed > REEDY)) return false;
      }
      return true;
    },
    far: (from, eye, dx, dy, target) => ray(from, eye, dx, dy, 900, target, true),
  };
}
