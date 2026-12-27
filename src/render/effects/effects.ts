import * as THREE from 'three';
import type { BattleEvent, BattleMap, SideView, Vec2 } from '../../shared/index.ts';
import { SURFACES, clamp } from '../../shared/index.ts';
import { groundHeight } from '../core/height.ts';
import type { Env } from '../core/light.ts';
import type { V3 } from '../men/model.ts';
import type { Box } from '../plants/plants.ts';
import type { Mark } from '../ground/bake.ts';
import { Blazes } from './blazes.ts';
import { Clouds } from './clouds.ts';
import { PUFF, Particles } from './particles.ts';

type Shot = Extract<BattleEvent, { type: 'shot' }>;

/** How a weapon looks when it fires. rounds: bullets in one report, every: seconds between them, flash: metres, tracer: one in how many. */
interface Fire { rounds: number; every: number; flash: number; smoke: number; tracer: number; speed: number; shell?: 'gun' | 'rocket' | 'mortar' }
function fire(weapon: string): Fire {
  const w = weapon.toLowerCase();
  if (/mg42/.test(w)) return { rounds: 7, every: 0.05, flash: 0.5, smoke: 0.5, tracer: 3, speed: 420 };
  if (/sg43|dttank/.test(w)) return { rounds: 6, every: 0.1, flash: 0.5, smoke: 0.5, tracer: 3, speed: 420 };
  if (/dp27/.test(w)) return { rounds: 5, every: 0.11, flash: 0.42, smoke: 0.4, tracer: 4, speed: 420 };
  if (/ppsh/.test(w)) return { rounds: 5, every: 0.066, flash: 0.36, smoke: 0.25, tracer: 0, speed: 320 };
  if (/ptrd/.test(w)) return { rounds: 1, every: 0, flash: 1.0, smoke: 1.6, tracer: 1, speed: 480 };
  if (/rpg43/.test(w)) return { rounds: 0, every: 0, flash: 0, smoke: 0, tracer: 0, speed: 20 };
  if (/mg34/.test(w)) return { rounds: 6, every: 0.07, flash: 0.5, smoke: 0.4, tracer: 3, speed: 420 };
  if (/m2hb/.test(w)) return { rounds: 5, every: 0.11, flash: 0.8, smoke: 0.7, tracer: 2, speed: 430 };
  if (/m1919|m1917/.test(w)) return { rounds: 6, every: 0.12, flash: 0.45, smoke: 0.45, tracer: 3, speed: 420 };
  if (/bar$|fg42/.test(w)) return { rounds: 3, every: 0.11, flash: 0.42, smoke: 0.35, tracer: 9, speed: 420 };
  if (/thompson|mp40/.test(w)) return { rounds: 4, every: 0.09, flash: 0.32, smoke: 0.2, tracer: 0, speed: 300 };
  if (/bazooka|panzerfaust|panzerschreck/.test(w)) return { rounds: 1, every: 0, flash: 1, smoke: 2, tracer: 1, speed: 75, shell: 'rocket' };
  if (/mortar|grw|rm41|bm82/.test(w)) return { rounds: 1, every: 0, flash: 0.7, smoke: 1, tracer: 0, speed: 100, shell: 'mortar' };
  if (/pak|kwk|m3_75|m7_76|m6_37|at57|lefh|sig|^m42$|zis3|f34/.test(w)) return { rounds: 1, every: 0, flash: 2.6, smoke: 3, tracer: 1, speed: 600, shell: 'gun' };
  return { rounds: 1, every: 0, flash: 0.38, smoke: 0.28, tracer: 0, speed: 420 };
}

const BLAST = {
  grenade: { size: 1, clods: 14, dust: 7, black: 1, fire: 0, linger: 5 },
  mortar: { size: 1.45, clods: 26, dust: 11, black: 2, fire: 1, linger: 8 },
  shell: { size: 2.3, clods: 42, dust: 17, black: 4, fire: 2, linger: 11 },
  heavy: { size: 3.6, clods: 64, dust: 26, black: 8, fire: 4, linger: 16 },
  charge: { size: 2.6, clods: 46, dust: 22, black: 5, fire: 3, linger: 12 },
} as const;

/** Tracers, flashes, dust, smoke, explosions and burning things. Only looks: chance here never touches the battle. */
export class Effects {
  private p: Particles;
  private clouds: Clouds;
  readonly blazes: Blazes;
  private map: BattleMap;
  private env: Env;
  private seed = 1;
  private last = 0;
  /** Houses with a fire in the kitchen: when the next puff leaves the chimney. */
  private stoves = new Map<string, number>();
  private fires = new Map<string, { at: Vec2; heading: number; next: number; big: number; since: number }>();
  /** Wrecks from before this battle. They are cold. */
  private cold: Set<string> | null = null;
  private box: Box = { x0: 0, y0: 0, x1: 0, y1: 0 };
  private glow = 0;
  constructor(map: BattleMap, env: Env, scene: THREE.Scene, puffs: THREE.Texture) {
    this.map = map;
    this.env = env;
    this.p = new Particles(env, scene, puffs);
    this.clouds = new Clouds(map, env, scene);
    this.blazes = new Blazes(map, env, this.p, (a, b) => this.r(a, b));
  }

  private r(a = 0, b = 1): number {
    this.seed = (Math.imul(this.seed, 1103515245) + 12345) & 0x7fffffff;
    return a + ((this.seed >>> 8) / 0x7fffff) * (b - a);
  }
  private near(at: Vec2, pad = 30): boolean {
    return at.x > this.box.x0 - pad && at.x < this.box.x1 + pad && at.y > this.box.y0 - pad && at.y < this.box.y1 + pad;
  }
  private surface(at: Vec2): string {
    const { width, height, surface } = this.map;
    return SURFACES[surface[clamp(Math.floor(at.y), 0, height - 1) * width + clamp(Math.floor(at.x), 0, width - 1)] ?? 0] ?? 'grass';
  }

  play(events: BattleEvent[], muzzleOf: (id: string, weapon: string) => V3 | null): void {
    for (const e of events) {
      if (e.type === 'shot') this.shot(e, muzzleOf(e.shooter, e.weapon));
      else if (e.type === 'explosion') this.blast(e.at, e.size);
      else if (e.type === 'vehicleHit') this.hit(e.at, e.result);
      else if (e.type === 'buildingDamaged') this.fall(e.at, 5, 1);
      else if (e.type === 'lineBroken') this.fall(e.at, 2.6, 0.4);
    }
  }

  private shot(e: Shot, muzzle: V3 | null): void {
    const from: V3 = muzzle ?? [e.from.x, groundHeight(this.map, e.from.x, e.from.y) + e.fromLift, -e.from.y];
    const to: V3 = [e.to.x, groundHeight(this.map, e.to.x, e.to.y) + e.toLift, -e.to.y];
    if (!this.near(e.from) && !this.near(e.to)) return;
    const f = fire(e.weapon);
    const d: V3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    const far = Math.hypot(...d) || 1;
    const u: V3 = [d[0] / far, d[1] / far, d[2] / far];
    const dark = this.env.uNight.value;
    const german = /mg42|mg34|kar98|k98|g43|mp40|fg42|pak|kwk|mosin|svt40|ppsh|dp27|sg43|dttank|ptrd/i.test(e.weapon);
    if (f.shell === 'mortar') {
      this.p.add({ kind: PUFF.flash, x: from[0], y: from[1] + 0.6, z: from[2], life: 0.09, from: 0.8, to: 1.1 });
      for (let i = 0; i < 5; i++) this.p.add({ kind: PUFF.smoke, x: from[0], y: from[1] + 0.7, z: from[2], vx: this.r(-1, 1), vy: this.r(1.5, 4), vz: this.r(-1, 1), life: this.r(1.2, 2.6), from: 0.35, to: this.r(1.2, 2), alpha: 0.42, drag: 2, wind: 1 });
      return;
    }
    for (let k = 0; k < f.rounds; k++) {
      const delay = k * f.every;
      const wob = this.r(-0.25, 0.25);
      const [x, y, z] = [from[0] + u[0] * f.flash * 0.6, from[1] + u[1] * f.flash * 0.6, from[2] + u[2] * f.flash * 0.6];
      this.p.add({ kind: PUFF.flash, x, y, z, vx: u[0] * 0.3, vy: u[1] * 0.3, vz: u[2] * 0.3, life: 0.055, from: f.flash * this.r(0.75, 1.15), to: f.flash * 0.9, delay, alpha: 1.2 });
      this.p.add({ kind: PUFF.glow, x, y, z, life: 0.07, from: f.flash * (5 + dark * 7), to: f.flash * (5 + dark * 7), delay, alpha: 0.35 + dark * 0.9 });
      const spread = 0.006 * far * (f.rounds > 1 ? 1 : 0.2);
      const end: V3 = [to[0] + this.r(-spread, spread), to[1], to[2] + this.r(-spread, spread)];
      if (f.tracer > 0 && !f.shell && (k + this.seed) % f.tracer === 0) {
        const len = Math.min(far * 0.4, 7);
        const time = Math.max(0.05, (far - len) / f.speed);
        const v = f.speed;
        this.p.add({ kind: PUFF.tracer, x: from[0] + u[0] * len, y: from[1] + u[1] * len, z: from[2] + u[2] * len, vx: ((end[0] - from[0]) / far) * v, vy: u[1] * v, vz: ((end[2] - from[2]) / far) * v, life: time, from: 0.045 + dark * 0.03, to: len, delay, alpha: 0.75 + dark * 0.6, tint: german ? 1 : 0 });
      }
      if (!f.shell && this.near(e.to, 5)) this.strike(end, delay + far / f.speed, f.flash > 0.7 ? 1.5 : 1, u);
      void wob;
    }
    for (let i = 0; i < Math.ceil(f.smoke * 2.4); i++) {
      this.p.add({ kind: PUFF.smoke, x: from[0] + u[0] * 0.4, y: from[1] + 0.05, z: from[2] + u[2] * 0.4, vx: u[0] * this.r(1, 4) + this.r(-0.4, 0.4), vy: this.r(0.1, 0.7), vz: u[2] * this.r(1, 4) + this.r(-0.4, 0.4), life: this.r(0.7, 1.7) * (0.7 + f.smoke * 0.3), from: 0.14, to: 0.5 + f.smoke * 0.55, alpha: 0.34, drag: 3, wind: 1 });
    }
    if (f.shell === 'gun') {
      // The blast lifts dust from the ground in front of the muzzle.
      for (let i = 0; i < 16; i++) {
        const a = this.r(0, 6.28);
        this.p.add({ kind: PUFF.dust, x: from[0] + u[0] * 2 + Math.cos(a), y: groundHeight(this.map, from[0], -from[2]) + 0.3, z: from[2] + u[2] * 2 + Math.sin(a), vx: Math.cos(a) * 5 + u[0] * 4, vy: 0.5, vz: Math.sin(a) * 5 + u[2] * 4, life: this.r(1.5, 4), from: 0.8, to: this.r(2.2, 3.6), alpha: 0.4, drag: 3.2, wind: 1 });
      }
      for (let i = 0; i < 8; i++) this.p.add({ kind: PUFF.smoke, x: from[0] + u[0] * i * 0.4, y: from[1], z: from[2] + u[2] * i * 0.4, vx: u[0] * this.r(4, 14), vy: this.r(0, 1), vz: u[2] * this.r(4, 14), life: this.r(1.4, 3), from: 0.6, to: this.r(1.8, 3), alpha: 0.5, drag: 4, wind: 1 });
      const time = far / f.speed;
      this.p.add({ kind: PUFF.tracer, x: from[0] + u[0] * 6, y: from[1], z: from[2] + u[2] * 6, vx: u[0] * f.speed, vy: u[1] * f.speed, vz: u[2] * f.speed, life: time, from: 0.12, to: 6, alpha: 1.1 });
    }
    if (f.shell === 'rocket') {
      const time = far / f.speed;
      for (let i = 0; i < 7; i++) this.p.add({ kind: i < 3 ? PUFF.fire : PUFF.smoke, x: from[0] - u[0] * (1.5 + i * 0.3), y: from[1], z: from[2] - u[2] * (1.5 + i * 0.3), vx: -u[0] * this.r(6, 16) + this.r(-1.5, 1.5), vy: this.r(-0.3, 0.8), vz: -u[2] * this.r(6, 16) + this.r(-1.5, 1.5), life: i < 3 ? 0.16 : this.r(1.6, 3.4), from: 0.4, to: i < 3 ? 0.9 : this.r(1.6, 2.8), alpha: i < 3 ? 1 : 0.6, drag: 3.5, wind: 1 });
      const n = Math.min(26, Math.ceil(far / 2.2));
      for (let i = 0; i < n; i++) {
        const k = i / n;
        this.p.add({ kind: PUFF.smoke, x: from[0] + d[0] * k, y: from[1] + d[1] * k, z: from[2] + d[2] * k, vx: this.r(-0.2, 0.2), vy: 0.2, vz: this.r(-0.2, 0.2), life: this.r(1.6, 3), delay: k * time, from: 0.12, to: this.r(0.5, 0.9), alpha: 0.42, wind: 1 });
      }
      this.p.add({ kind: PUFF.tracer, x: from[0], y: from[1], z: from[2], vx: u[0] * f.speed, vy: u[1] * f.speed, vz: u[2] * f.speed, life: time, from: 0.16, to: 1.6, alpha: 1.3 });
    }
  }

  /** A bullet hits the ground, a wall or a hedge. */
  private strike(at: V3, delay: number, size: number, u: V3): void {
    const s = this.surface({ x: at[0], y: -at[2] });
    const wet = /Water|marsh/.test(s);
    const snow = /snow|ice/i.test(s);
    this.p.add({ kind: wet || snow ? PUFF.smoke : PUFF.dust, x: at[0], y: at[1] + 0.05, z: at[2], vx: -u[0] * 0.8 + this.r(-0.5, 0.5), vy: this.r(0.8, 1.8), vz: -u[2] * 0.8 + this.r(-0.5, 0.5), life: this.r(0.5, 1.1), from: 0.08 * size, to: this.r(0.35, 0.6) * size, delay, alpha: 0.6, drag: 3, wind: 0.8, tint: snow ? -0.9 : 0 });
    for (let i = 0; i < 2; i++) this.p.add({ kind: PUFF.clod, x: at[0], y: at[1], z: at[2], vx: this.r(-1.4, 1.4), vy: this.r(1.4, 3), vz: this.r(-1.4, 1.4), life: this.r(0.3, 0.55), from: 0.028 * size, to: 0.028 * size, delay, fall: 9.8, tint: s === 'pavedRoad' || s === 'rubble' ? 1 : 0 });
  }

  blast(at: Vec2, kind: keyof typeof BLAST): void {
    if (!this.near(at, 60)) return;
    const b = BLAST[kind];
    const s = b.size;
    const g = groundHeight(this.map, at.x, at.y);
    const [x, y, z] = [at.x, g + 0.25, -at.y];
    const soil = this.surface(at);
    const wet = /Water|marsh/.test(soil);
    const stone = /paved|rubble|courtyard/.test(soil) ? 0.7 : 0;
    const snow = /snow|ice/i.test(soil);
    const dark = this.env.uNight.value;
    this.p.add({ kind: PUFF.flash, x, y: y + s * 0.4, z, life: 0.1, from: s * 1.1, to: s * 2, alpha: 1.6 });
    this.p.add({ kind: PUFF.glow, x, y: y + 0.5, z, life: 0.26, from: s * (4 + dark * 6), to: s * (3 + dark * 5), alpha: 0.6 + dark * 0.6 });
    for (let i = 0; i < b.fire; i++) this.p.add({ kind: PUFF.fire, x: x + this.r(-0.3, 0.3) * s, y: y + this.r(0, 0.6) * s, z: z + this.r(-0.3, 0.3) * s, vy: this.r(1, 3), life: this.r(0.08, 0.2), from: s * 0.35, to: s * this.r(0.5, 0.8), alpha: 0.9 });
    // Earth thrown up and out, in rays.
    for (let i = 0; i < b.clods; i++) {
      const a = this.r(0, 6.28);
      const out = this.r(1.2, 4.6) * Math.sqrt(s);
      const up = this.r(4, 9.5) * Math.sqrt(s) * 0.8;
      this.p.add({ kind: PUFF.clod, x, y, z, vx: Math.cos(a) * out, vy: up, vz: Math.sin(a) * out, life: (up / 9.8) * 2.05, from: this.r(0.035, 0.12) * Math.sqrt(s), to: this.r(0.035, 0.1) * Math.sqrt(s), fall: 9.8, tint: stone * this.r() });
    }
    // Jets of earth: seen from above a shell burst is a dark star.
    const jets = Math.round(7 + s * 3.5);
    for (let i = 0; i < jets; i++) {
      const a = (i / jets) * 6.28 + this.r(-0.25, 0.25);
      const reach = this.r(2.2, 5.6) * s;
      const powder = snow && i % 3 !== 0;
      for (let k = 1; k <= 8; k++) {
        const q = k / 8;
        this.p.add({ kind: wet || powder ? PUFF.smoke : PUFF.dust, x, y: y + 0.2, z, vx: Math.cos(a) * reach * q * 3.4, vy: this.r(2, 6) * (1.2 - q), vz: Math.sin(a) * reach * q * 3.4, life: this.r(0.7, 1.9) * (1.3 - q * 0.6), from: s * 0.2 * (1.2 - q * 0.7), to: s * this.r(0.45, 0.85) * (1.2 - q * 0.6), alpha: 0.95 - q * 0.35, drag: 3.4, fall: 2.5, wind: 0.6, tint: powder ? -0.9 : stone > 0 ? 0.2 : this.r(0.55, 1) });
      }
    }
    // The dark plume in the middle, thrown straight up: from above it swells towards the eye.
    if (!wet) for (let i = 0; i < 5 + s * 3; i++) {
      this.p.add({ kind: PUFF.dust, x: x + this.r(-0.35, 0.35) * s, y: y + this.r(0, 0.6) * s, z: z + this.r(-0.35, 0.35) * s, vx: this.r(-1, 1) * s, vy: this.r(5, 13) * Math.sqrt(s), vz: this.r(-1, 1) * s, life: this.r(1.6, 3.4) * Math.sqrt(s), from: s * 0.4, to: s * this.r(0.9, 1.5), alpha: 0.9, drag: 1.9, fall: 5, wind: 0.8, tint: stone > 0 ? 0.25 : this.r(0.75, 1) });
    }
    // Powder snow blown out in a flat ring, much wider than the burst.
    if (snow) for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.28 + this.r(0, 0.4);
      this.p.add({ kind: PUFF.smoke, x: x + Math.cos(a) * s * 0.8, y: g + 0.4, z: z + Math.sin(a) * s * 0.8, vx: Math.cos(a) * s * this.r(6, 11), vy: this.r(0.4, 1.4), vz: Math.sin(a) * s * this.r(6, 11), life: this.r(1.6, 3.6), from: s * 0.5, to: s * this.r(1.4, 2.4), alpha: 0.55, drag: 3.6, wind: 0.9, tint: -0.9 });
    }
    // Fast ring along the ground, then the column that slowly comes apart in the wind.
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * 6.28 + this.r(0, 0.5);
      this.p.add({ kind: PUFF.dust, x: x + Math.cos(a) * s * 0.4, y: g + 0.3, z: z + Math.sin(a) * s * 0.4, vx: Math.cos(a) * s * 5.5, vy: 0.3, vz: Math.sin(a) * s * 5.5, life: this.r(1.2, 2.8), from: s * 0.35, to: s * this.r(0.9, 1.5), alpha: 0.24, drag: 4.2, wind: 0.8, tint: stone });
    }
    for (let i = 0; i < b.dust; i++) {
      const a = this.r(0, 6.28);
      const q = this.r();
      this.p.add({ kind: wet ? PUFF.smoke : PUFF.dust, x: x + Math.cos(a) * q * s * 0.4, y: y + this.r(0, 0.8) * s, z: z + Math.sin(a) * q * s * 0.4, vx: Math.cos(a) * q * s * 1.6, vy: this.r(1.5, 5.5) * Math.sqrt(s), vz: Math.sin(a) * q * s * 1.6, life: b.linger * this.r(0.45, 1.1), from: s * 0.45, to: s * this.r(1.5, 2.8), alpha: this.r(0.4, 0.7), drag: 2.3, wind: 1, tint: this.r(0.1, 0.9) });
    }
    for (let i = 0; i < b.black; i++) {
      this.p.add({ kind: PUFF.black, x: x + this.r(-0.3, 0.3) * s, y: y + this.r(0.2, 1) * s, z: z + this.r(-0.3, 0.3) * s, vx: this.r(-1, 1), vy: this.r(2, 5), vz: this.r(-1, 1), life: b.linger * this.r(0.3, 0.6), from: s * 0.35, to: s * this.r(1, 1.7), alpha: 0.5, drag: 1.8, wind: 1 });
    }
    if (/grass|Grass|orchard|wheat|crops|forest|garden/.test(soil)) for (let i = 0; i < b.clods / 2; i++) {
      const a = this.r(0, 6.28);
      this.p.add({ kind: PUFF.leaf, x, y: y + 0.5, z, vx: Math.cos(a) * this.r(1, 5), vy: this.r(3, 8), vz: Math.sin(a) * this.r(1, 5), life: this.r(1, 2.6), from: 0.05, to: 0.06, fall: 4, drag: 1.4, wind: 0.6 });
    }
  }

  private hit(at: Vec2, result: string): void {
    if (!this.near(at)) return;
    const y = groundHeight(this.map, at.x, at.y) + 1.6;
    for (let i = 0; i < (result === 'bounce' ? 22 : 34); i++) {
      const a = this.r(0, 6.28);
      this.p.add({ kind: PUFF.spark, x: at.x, y, z: -at.y, vx: Math.cos(a) * this.r(2, 14), vy: this.r(1, 9), vz: Math.sin(a) * this.r(2, 14), life: this.r(0.2, 0.7), from: 0.05, to: 0.015, fall: 9.8, drag: 1, alpha: 1.6 });
    }
    this.p.add({ kind: PUFF.flash, x: at.x, y, z: -at.y, life: 0.08, from: 1.2, to: 1.8, alpha: 1.5 });
    if (result !== 'bounce') for (let i = 0; i < 10; i++) this.p.add({ kind: PUFF.black, x: at.x + this.r(-0.8, 0.8), y, z: -at.y + this.r(-0.8, 0.8), vx: this.r(-1, 1), vy: this.r(1, 4), vz: this.r(-1, 1), life: this.r(2, 5), from: 0.6, to: this.r(2, 3.6), alpha: 0.65, drag: 1.4, wind: 1 });
  }

  /** Dust of falling walls or a torn hedge. */
  private fall(at: Vec2, size: number, stone: number): void {
    if (!this.near(at, 40)) return;
    const y = groundHeight(this.map, at.x, at.y) + 0.6;
    for (let i = 0; i < 18; i++) {
      const a = this.r(0, 6.28);
      const q = Math.sqrt(this.r()) * size;
      this.p.add({ kind: PUFF.dust, x: at.x + Math.cos(a) * q, y: y + this.r(0, 2), z: -at.y + Math.sin(a) * q, vx: Math.cos(a) * 2, vy: this.r(0.3, 2), vz: Math.sin(a) * 2, life: this.r(4, 11), from: size * 0.3, to: size * this.r(0.7, 1.2), alpha: 0.55, drag: 1.6, wind: 1, tint: stone > 0.5 ? 0.15 : 0.6 });
    }
    for (let i = 0; i < 26; i++) {
      const a = this.r(0, 6.28);
      this.p.add({ kind: PUFF.clod, x: at.x, y: y + 1, z: -at.y, vx: Math.cos(a) * this.r(1, 5), vy: this.r(2, 6), vz: Math.sin(a) * this.r(1, 5), life: this.r(0.7, 1.3), from: this.r(0.05, 0.16), to: this.r(0.05, 0.12), fall: 9.8, tint: stone });
    }
  }

  /** Dust behind wheels and tracks. */
  dust(at: Vec2, speed: number): void {
    if (!this.near(at, 5)) return;
    const s = this.surface(at);
    if (/grass|Grass|orchard|mud|marsh|Water/.test(s) && this.r() > 0.25) return;
    this.p.add({ kind: PUFF.dust, x: at.x + this.r(-1, 1), y: groundHeight(this.map, at.x, at.y) + 0.3, z: -at.y + this.r(-1, 1), vx: this.r(-0.6, 0.6), vy: this.r(0.2, 0.9), vz: this.r(-0.6, 0.6), life: this.r(2, 5), from: 0.5, to: this.r(1.6, 3), alpha: clamp(speed / 14, 0.08, 0.4), drag: 1, wind: 1 });
  }

  update(view: SideView, blend: number, box: Box, flue: (house: string) => V3 | undefined): void {
    this.box = box;
    const now = (view.tick + blend) / 10;
    const dt = clamp(now - this.last, 0, 0.5);
    this.last = now;
    const wind = view.wind ?? { x: 1.2, y: 0.5 };
    this.p.update(now, wind);
    this.clouds.update(view.smoke, wind, dt, box, [...[...this.fires.values()].map((f) => ({ at: f.at, radius: 3 })), ...this.blazes.houses()]);
    // Even on a still day smoke leans to one side, and what burns stays visible below it.
    const lean = { x: wind.x / (Math.hypot(wind.x, wind.y) || 1), y: wind.y / (Math.hypot(wind.x, wind.y) || 1) };
    // Burning wrecks.
    const burning = new Map<string, { at: Vec2; heading: number; big: number }>();
    this.cold ??= new Set(view.scars.wrecks.map((w) => `${w.at.x},${w.at.y}`));
    for (const w of view.scars.wrecks) if (w.burnt && !this.cold.has(`${w.at.x},${w.at.y}`)) burning.set(`${w.at.x},${w.at.y}`, { at: w.at, heading: w.heading, big: 1 });
    for (const t of [...view.own, ...view.contacts.flatMap((c) => (c.team ? [c.team] : []))]) if (t.vehicle?.state === 'burning') burning.set(`${t.vehicle.at.x},${t.vehicle.at.y}`, { at: t.vehicle.at, heading: t.vehicle.heading, big: 1.4 });
    for (const [k, f] of burning) if (!this.fires.has(k)) this.fires.set(k, { ...f, next: now, since: now });
    for (const [k, f] of this.fires) {
      if (!burning.has(k)) { this.fires.delete(k); continue; }
      if (now - f.next > 2) f.next = now;
      while (f.next <= now) {
        // After ten minutes only the oil and the rubber still smoulder.
        const hot = clamp(1 - (now - f.since - 420) / 300, 0.12, 1);
        f.next += 0.16 / (0.4 + hot * 0.6);
        if (!this.near(f.at, 60)) continue;
        const y = groundHeight(this.map, f.at.x, f.at.y) + 1.5;
        const j = () => this.r(-0.7, 0.7);
        // Fire comes out where there is a way out: the hatch of the turret first, then the grilles over the engine, later the hatches in front.
        const [s, c] = [Math.sin(f.heading), Math.cos(f.heading)];
        const age = now - f.since;
        const outlets = [[0.1, 0.25, 0.8], [-1.95, -0.15, age > 4 ? 1.15 : 0], [1.5, 0.55, age > 25 ? 0.5 : 0]] as const;
        const out = outlets.filter((o) => o[2] > 0);
        const place = (o: readonly [number, number, number]) => ({ x: f.at.x + s * o[0] + c * o[1], z: -(f.at.y + c * o[0] - s * o[1]) });
        const from = place(out[Math.floor(this.r() * out.length) % out.length]!);
        this.p.add({ kind: PUFF.black, x: from.x + j() * 0.4, y, z: from.z + j() * 0.4, vx: j() * 0.5 + lean.x * 1.7, vy: this.r(2.5, 4.5), vz: j() * 0.5 - lean.y * 1.7, life: this.r(7, 13), from: 0.7 * f.big, to: this.r(4, 7) * f.big * (0.5 + hot * 0.5), alpha: 0.54 * (0.4 + hot * 0.6), drag: 0.35, wind: 1.1, tint: 2 });
        for (const o of out) if (this.r() < hot * 0.8) for (let i = 0; i < 2; i++) {
          const v = place(o);
          const size = this.r(0.55, 1.05) * f.big * o[2];
          this.p.add({ kind: PUFF.fire, x: v.x + j() * 0.25, y: y - 0.1 + i * 0.35, z: v.z + j() * 0.25, vy: this.r(1.5, 3.8), life: this.r(0.35, 0.8), from: size, to: size * 0.35, alpha: 0.85, wind: 0.4 });
        }
        if (this.r() < 0.3 * hot) this.p.add({ kind: PUFF.glow, x: f.at.x, y, z: -f.at.y, life: 0.3, from: 6, to: 7, alpha: 0.35 + this.env.uNight.value * 0.6 });
      }
    }
    this.hearths(view, now, flue);
    this.flares(view, now);
    this.blazes.update(view.fires, now, box, lean);
  }

  /** Somebody has stayed at home: a thin pale thread over the chimney, that rises slowly and bends with the wind. Only who looks closely sees it. */
  private hearths(view: SideView, now: number, flue: (house: string) => V3 | undefined): void {
    const EVERY = 0.4;
    for (const h of view.hearths ?? []) {
      const at = this.near(h.at, 25) ? flue(h.building) : undefined;
      if (!at) { this.stoves.delete(h.building); continue; }
      // When the house comes into view, the smoke has long been there.
      let next = this.stoves.get(h.building) ?? now - 22;
      if (next > now + 1 || next < now - 22) next = now - 22;
      for (; next <= now; next += EVERY) {
        // The fire breathes: somebody puts on a log, then it burns down again.
        const breath = 0.75 + 0.35 * Math.sin(next * 0.09 + at[0]) + 0.15 * Math.sin(next * 0.31 + at[2]);
        this.p.add({ kind: PUFF.smoke, x: at[0], y: at[1] + 0.05, z: at[2], vx: this.r(-0.05, 0.05), vy: this.r(0.7, 0.9), vz: this.r(-0.05, 0.05), delay: next - now, life: this.r(16, 24), from: 0.16, to: this.r(1.3, 2.1), alpha: 0.25 * breath, drag: 0.2, wind: 1.15, tint: -0.35 });
      }
      this.stoves.set(h.building, next);
    }
  }

  /** What fires leave on the ground. */
  takeMarks(): Mark[] {
    return this.blazes.takeMarks(this.p.now);
  }

  /** Burning flares hang below small parachutes and light the ground from the side. */
  private flares(view: SideView, now: number): void {
    const list = view.flares ?? [];
    this.env.uFlares.value = Math.min(3, list.length);
    list.slice(0, 3).forEach((f, i) => {
      const h = groundHeight(this.map, f.at.x, f.at.y) + 14 + f.secondsLeft * 2.4;
      const fade = clamp(f.secondsLeft / 5, 0, 1) * (0.9 + 0.1 * Math.sin(now * 23) * Math.sin(now * 7.1));
      const p = this.env.uFlarePos.value[i]!;
      p.set(f.at.x + Math.sin(now * 0.7) * 2, h, -f.at.y + Math.cos(now * 0.6) * 2, Math.max(26, f.radius * 0.36));
      this.env.uFlareCol.value[i]!.set(2.5, 2.2, 1.45).multiplyScalar(fade);
      if (now - this.glow > 0.12) this.p.add({ kind: PUFF.flash, x: p.x, y: p.y, z: p.z, life: 0.2, from: 1.2, to: 1.4, alpha: 1.6 });
    });
    if (now - this.glow > 0.12 || now < this.glow) this.glow = now;
    // At night the brightest flare takes over from the moon and throws the shadows, which wander as it sways and sinks.
    const night = this.env.uNight.value;
    if (list.length && night > 0.3) {
      const p = this.env.uFlarePos.value[0]!;
      const cx = (this.box.x0 + this.box.x1) / 2;
      const cy = (this.box.y0 + this.box.y1) / 2;
      const d = new THREE.Vector3(p.x - cx, p.y - groundHeight(this.map, cx, cy), p.z + cy);
      const reach = this.env.uFlareCol.value[0]!.x / 2.5 / (1 + d.lengthSq() / (p.w * p.w));
      const k = clamp(reach * 1.6, 0, 1) * night;
      if (k > 0.03) {
        this.env.uLamp.value = k;
        this.env.uSunDir.value.copy(d.normalize());
        this.env.uSunCol.value.multiplyScalar(1 - k * 0.9);
        this.env.uSkyCol.value.multiplyScalar(1 - k * 0.5);
        this.env.uSat.value += (0.8 - this.env.uSat.value) * k;
        this.env.uExposure.value *= 1 - k * 0.42;
      }
    }
  }
}
