import * as THREE from 'three';
import type { Rng } from '../../shared/index.ts';
import { createRng } from '../../shared/index.ts';
import type { Plant } from './crowns.ts';
import { LOOKS } from './crowns.ts';

/**
 * A tree without leaves: trunk, limbs, branches, twigs. The thick parts are tubes, everything else is a line with a true width that the card draws
 * at least one point wide and as faint as it is thin. So a tree in winter is a drawing of branches from every height, and its shadow on the snow too.
 * Attributes as in buildCrown(). Kind 3 (data.w) = a line: position = a place on it, off = its direction times its radius, uv.x = which side.
 */
type V = [number, number, number];
const plus = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const less = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const size = (a: V): number => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V): V => { const l = size(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

interface Habit {
  /** Side branches for a bough of ordinary size, twigs on each, small twigs on each of those. */
  boughs: number; twigs: number; ends: number;
  /** How far the trunk goes on inside the crown, from -1 to 1. */
  leader: number;
  /** Twigs strive upwards (above 0) or hang (below 0). */
  rise: number;
  /** How crooked everything is. */
  crooked: number;
  /** Several stems from the ground instead of one trunk. */
  stems?: boolean;
}
const HABITS: Partial<Record<Plant, Habit>> = {
  oak: { boughs: 10, twigs: 7, ends: 4, leader: 0.1, rise: 0.15, crooked: 0.22 },
  elm: { boughs: 10, twigs: 7, ends: 4, leader: 0.3, rise: 0.35, crooked: 0.12 },
  apple: { boughs: 7, twigs: 6, ends: 4, leader: -0.2, rise: 0.55, crooked: 0.3 },
  poplar: { boughs: 9, twigs: 5, ends: 3, leader: 0.85, rise: 0.9, crooked: 0.08 },
  birch: { boughs: 9, twigs: 7, ends: 4, leader: 0.75, rise: -0.25, crooked: 0.1 },
  willow: { boughs: 9, twigs: 7, ends: 4, leader: -0.3, rise: -0.1, crooked: 0.14 },
  bush: { boughs: 6, twigs: 5, ends: 3, leader: 0, rise: 0.4, crooked: 0.16, stems: true },
  hedge: { boughs: 5, twigs: 5, ends: 3, leader: 0, rise: 0.5, crooked: 0.2, stems: true },
  bramble: { boughs: 5, twigs: 4, ends: 2, leader: 0, rise: 0.1, crooked: 0.3, stems: true },
  // Shot to pieces: boughs that end in stumps, few twigs left.
  deadTree: { boughs: 6, twigs: 4, ends: 2, leader: 0.4, rise: 0.05, crooked: 0.2 },
};
export const canBeBare = (plant: Plant): boolean => plant in HABITS;

/** level: 0 and 1 = close, 2 = normal view (and the shadow), 3 = zoomed out, 4 = the whole map. */
export function buildBare(plant: Plant, variant: number, level: 0 | 1 | 2 | 3 | 4): THREE.BufferGeometry {
  const look = LOOKS[plant];
  const habit = HABITS[plant]!;
  const rng: Rng = createRng(variant * 977 + plant.length * 131 + plant.charCodeAt(0) * 7 + 5);
  const lobes = look.lobes(rng);
  const pos: number[] = [];
  const off: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const data: number[] = [];
  const index: number[] = [];
  /** Points along a branch with their radius. Thick ones become tubes. */
  const line = (points: V[], r0: number, r1: number, ao: number, flex: number) => {
    const rnd = rng.next();
    const first = pos.length / 3;
    points.forEach((p, i) => {
      const dir = unit(less(points[Math.min(points.length - 1, i + 1)]!, points[Math.max(0, i - 1)]!));
      const r = r0 + ((r1 - r0) * i) / (points.length - 1);
      for (const s of [-1, 1]) {
        pos.push(...p);
        off.push(dir[0] * r, dir[1] * r, dir[2] * r);
        nor.push(...unit([p[0], p[1] + 0.6, p[2]]));
        uv.push(s, 0);
        data.push(ao, rnd, flex, 3);
      }
      if (i) index.push(first + i * 2 - 2, first + i * 2 - 1, first + i * 2 + 1, first + i * 2 - 2, first + i * 2 + 1, first + i * 2);
    });
  };
  const tube = (points: V[], r0: number, r1: number, sides: number, kind: number, ao: number) => {
    const first = pos.length / 3;
    points.forEach((p, i) => {
      const dir = unit(less(points[Math.min(points.length - 1, i + 1)]!, points[Math.max(0, i - 1)]!));
      const u = unit(Math.abs(dir[1]) > 0.9 ? [dir[1], -dir[0], 0] : [dir[2], 0, -dir[0]]);
      const w: V = [dir[1] * u[2] - dir[2] * u[1], dir[2] * u[0] - dir[0] * u[2], dir[0] * u[1] - dir[1] * u[0]];
      const r = r0 + ((r1 - r0) * i) / (points.length - 1);
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const n: V = [u[0] * Math.cos(a) + w[0] * Math.sin(a), u[1] * Math.cos(a) + w[1] * Math.sin(a), u[2] * Math.cos(a) + w[2] * Math.sin(a)];
        pos.push(...p); off.push(n[0] * r, n[1] * r, n[2] * r); nor.push(...n);
        uv.push(0.77 + (k / sides) * 0.21, 0.347 + (i / (points.length - 1)) * 0.293);
        data.push(ao, 0.5, 0, kind);
        if (i && k < sides) { const b = first + (i - 1) * (sides + 1) + k; index.push(b, b + 1, b + sides + 2, b, b + sides + 2, b + sides + 1); }
      }
    });
  };
  /** From a to b in a bow, crooked on the way. */
  const bow = (a: V, b: V, belly: V, steps: number): V[] => Array.from({ length: steps + 1 }, (_, i): V => {
    const t = i / steps;
    const off1 = (i && i < steps ? habit.crooked * size(less(b, a)) * 0.3 : 0);
    const k = 2 * t * (1 - t);
    return [0, 1, 2].map((c) => a[c]! * (1 - t) + b[c]! * t + belly[c]! * k + rng.range(-off1, off1)) as V;
  });
  const at = (points: V[], t: number): V => {
    const f = Math.min(points.length - 1.001, Math.max(0, t * (points.length - 1)));
    const i = Math.floor(f);
    return plus(points[i]!, less(points[i + 1]!, points[i]!), f - i);
  };
  /** A direction somewhere around another one. */
  const around = (d: V, wide: number, rise: number): V => unit([d[0] + rng.range(-wide, wide), d[1] + rng.range(-wide, wide) + rise * 0.5, d[2] + rng.range(-wide, wide)]);

  const close = level < 2;
  const many = (n: number, k: number) => Math.max(1, Math.round(n * k));
  const [boughShare, twigShare, endShare, wider] = ([[1, 0.95, 0.5, 0.72], [1, 0.95, 0.5, 0.72], [0.95, 0.8, 0.3, 1.15], [0.9, 0.85, 0, 1.9], [0.7, 0.3, 0, 3.4]] as const)[level];
  const trunk = Math.max(look.trunk, 0.02);
  const foot = 0.0026;
  let top: V = [0, 0, 0];
  if (!habit.stems) {
    const lean: V = [rng.range(-0.06, 0.06), 1, rng.range(-0.06, 0.06)];
    if (level < 4) tube([[0, 0, 0], [lean[0] * 0.4 + rng.range(-0.02, 0.02), 0.5, lean[2] * 0.4 + rng.range(-0.02, 0.02)], lean], trunk, trunk * 0.62, close ? 8 : 5, 1, 0.8);
    top = [lean[0], 0, lean[2]];
  }
  // The trunk goes on into the crown.
  const mast: V[] = habit.stems ? [] : [[top[0], -0.02, top[2]], [top[0] + rng.range(-0.04, 0.04), habit.leader * 0.5, top[2] + rng.range(-0.04, 0.04)], [top[0] + rng.range(-0.08, 0.08), Math.max(habit.leader, 0.02), top[2] + rng.range(-0.08, 0.08)]];
  if (mast.length && habit.leader > 0 && level < 4) tube(mast, trunk * 0.6, trunk * 0.16, close ? 6 : 4, 2, 0.75);
  for (const l of lobes) {
    const far = Math.hypot(l.x, l.z);
    const goal: V = [l.x * 0.96, l.y * 0.92, l.z * 0.96];
    let from: V;
    if (habit.stems) from = [l.x * 0.18 + rng.range(-0.1, 0.1), -1, l.z * 0.18 + rng.range(-0.1, 0.1)];
    else {
      // Boughs leave the trunk below the place they feed, the lower ones flatter.
      const y = Math.min(habit.leader, l.y - far * (0.55 + 0.4 * Math.max(0, habit.rise)) - 0.08);
      from = y > 0 ? at(mast, Math.min(0.95, y / Math.max(habit.leader, 0.02))) : [top[0], Math.max(-0.85, y), top[2]];
    }
    const heavy = Math.sqrt(l.r / 0.38);
    const thick = habit.stems ? 0.016 * heavy : trunk * 0.4 * heavy;
    const bough = bow(from, goal, [0, far * 0.16 * (habit.rise > 0.3 ? -1 : 1), 0], level < 3 ? 5 : 2);
    if (level < 3 && !habit.stems) tube(bough, thick, thick * 0.34, close ? 5 : 3, 2, 0.7);
    else line(bough, thick * (level > 3 ? 1 : 0.8), thick * 0.3, 0.7, 0.05);
    const torn = plant === 'deadTree' && rng.chance(0.45);
    const branches = many(habit.boughs * Math.min(1.6, (l.r / 0.36) ** 1.4) * (torn ? 0.3 : 1), boughShare);
    for (let b = 0; b < branches; b++) {
      const t = Math.min(1, 0.32 + 0.72 * ((b + rng.next()) / branches));
      const start = at(bough, t);
      // To somewhere on the skin of this part of the crown, more outwards and upwards than back to the trunk.
      const out = around(unit([l.x + 0.001, 0.35 + l.y * 0.5, l.z]), 1.35, habit.rise);
      const end = plus([l.x, l.y, l.z], out, l.r * rng.range(0.72, 1.06));
      const way = less(end, start);
      const long = size(way);
      const branch = bow(start, end, [0, long * 0.12 * (habit.rise < 0 ? 1 : -1), 0], level < 2 ? 4 : level === 2 ? 3 : 2);
      const r = Math.max(foot * 2.2, thick * 0.3 * (1 - t * 0.35)) * (level > 3 ? 1.6 : 1);
      const ao = 0.72 + 0.2 * Math.min(1, Math.max(0, end[1] + 0.6));
      line(branch, r, foot * 1.3 * (level > 2 ? 1.5 : 1), ao, 0.25);
      const twigs = twigShare ? many(habit.twigs, twigShare) : 0;
      for (let w = 0; w < twigs; w++) {
        const s = w ? Math.min(1, 0.22 + 0.8 * ((w + rng.next()) / twigs)) : 1;
        const p = at(branch, s);
        const d = around(unit(way), 0.85, habit.rise);
        const reach = l.r * rng.range(0.3, 0.62) * (1.15 - s * 0.35);
        const tip = plus(p, d, reach);
        if (habit.rise < 0) tip[1] -= reach * 0.45;
        const twig = level < 2 ? bow(p, tip, [0, reach * 0.08, 0], 2) : [p, tip];
        line(twig, foot * 1.4 * wider, foot * 0.8 * wider, ao + 0.06, 0.6);
        const ends = endShare ? many(habit.ends, endShare) : 0;
        for (let e = 0; e < ends; e++) {
          const q = at(twig, rng.range(0.25, 1));
          const f = around(d, 0.8, habit.rise * 0.7);
          const n = reach * rng.range(0.28, 0.55);
          const last = plus(q, f, n);
          if (habit.rise < 0) last[1] -= n * 0.7;
          line([q, last], foot * 0.9 * wider, foot * 0.55 * wider, Math.min(1, ao + 0.1), 1);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('off', new THREE.Float32BufferAttribute(off, 3));
  g.setAttribute('normal', new THREE.Int8BufferAttribute(new Int8Array(nor.map((v) => Math.round(v * 127))), 3, true));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('data', new THREE.Uint8BufferAttribute(new Uint8Array(data.map((v, i) => (i % 4 === 3 ? v : Math.round(v * 255)))), 4, false));
  g.setIndex(index);
  return g;
}
