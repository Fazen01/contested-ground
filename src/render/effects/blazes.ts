import type { BattleMap, SideView, Vec2 } from '../../shared/index.ts';
import { clamp } from '../../shared/index.ts';
import { groundHeight } from '../core/height.ts';
import type { Env } from '../core/light.ts';
import type { Mark } from '../ground/bake.ts';
import type { Box } from '../plants/plants.ts';
import { PUFF, type Particles } from './particles.ts';

type Fires = NonNullable<SideView['fires']>;
interface Spot { at: Vec2; since: number; next: number; black: boolean; house: string | null; seen: number; radius: number }

/** Burning grain and burning houses: flames, smoke, sparks, light at night, and what they leave on the ground. */
/** A place in a house where it burns. x, y: on the map, h: height of the roof there, wait: seconds until the fire has come this far. */
interface Seat { x: number; y: number; h: number; wait: number; size: number }

export class Blazes {
  /** How far each house has burnt and how hot it still is, 0 to 1. The walls and the roof turn black with it. open: how much of the roof is gone, as damage. */
  readonly burnt = new Map<string, { black: number; hot: number; open: number }>();
  private seats = new Map<string, Seat[]>();
  private spots = new Map<string, Spot>();
  private ash: Mark[] = [];
  private paid = 0;
  /** Which way the wind blows, one metre long. */
  private lean: Vec2 = { x: 1, y: 0 };
  private round = 0;
  private map: BattleMap;
  private env: Env;
  private p: Particles;
  private r: (a?: number, b?: number) => number;
  constructor(map: BattleMap, env: Env, particles: Particles, chance: (a?: number, b?: number) => number) {
    this.map = map;
    this.env = env;
    this.p = particles;
    this.r = chance;
  }

  update(fires: Fires | undefined, now: number, box: Box, lean: Vec2): void {
    this.lean = lean;
    this.round++;
    for (const f of fires ?? []) {
      const key = f.building ?? `${f.at.x},${f.at.y}`;
      let s = this.spots.get(key);
      if (!s) {
        // At the very first picture of a battle the fire has been going for a while.
        s = { at: f.at, since: this.round === 1 ? now - 9 : now, next: now, black: false, house: f.kind === 'house' ? f.building ?? '' : null, seen: 0, radius: f.radius };
        this.spots.set(key, s);
      }
      s.seen = this.round;
    }
    const near = [...this.spots.values()].filter((s) => s.at.x > box.x0 - 40 && s.at.x < box.x1 + 40 && s.at.y > box.y0 - 40 && s.at.y < box.y1 + 40).length;
    // Very large fires get fewer flames for each spot.
    const thin = Math.max(1, near / 110);
    for (const [key, s] of this.spots) {
      const age = now - s.since;
      const eaten = (age - 12) / 260;
      if (s.house) this.burnt.set(s.house, { open: clamp(Math.max(this.burnt.get(s.house)?.open ?? 0, eaten * (this.thatched(s.house) ? 1.6 : 1)), 0, 0.68), black: clamp(Math.max(this.burnt.get(s.house)?.black ?? 0, age / 70), 0, 1), hot: s.seen === this.round ? clamp(age / 20, 0, 1) : 0 });
      if (!s.black && !s.house && age > 1.2) {
        s.black = true;
        this.ash.push({ kind: 'scorch', at: s.at, radius: 3.5 });
      }
      if (s.seen !== this.round) {
        this.spots.delete(key);
        continue;
      }
      if (now - s.next > 1.5 || s.next > now + 3) s.next = now;
      const here = s.at.x > box.x0 - 40 && s.at.x < box.x1 + 40 && s.at.y > box.y0 - 40 && s.at.y < box.y1 + 40;
      while (s.next <= now) {
        s.next += s.house ? 0.034 : 0.17 * thin;
        if (here) if (s.house) this.house(s, age, s.next - now); else this.grain(s, age, s.next - now);
      }
    }
    this.light(box, now);
  }

  /** Grain burns fast: a bright front that moves on, then small flames and thin smoke over black ground. */
  private grain(s: Spot, age: number, delay: number): void {
    const front = clamp(age / 1.5, 0, 1) * clamp((11 - age) / 5, 0, 1);
    const spot = () => {
      const x = s.at.x + this.r(-2.6, 2.6);
      const y = s.at.y + this.r(-2.6, 2.6);
      return { x, y: groundHeight(this.map, x, y), z: -y };
    };
    const flames = front * 4 + 0.12;
    for (let i = 0; i < flames; i++) {
      if (i === Math.floor(flames) && this.r() > flames % 1) break;
      const p = spot();
      const big = this.r(0.35, 0.85) * (0.45 + front * 0.75);
      this.p.add({ kind: PUFF.fire, x: p.x, y: p.y + 0.3 + front * 0.5, z: p.z, vy: this.r(0.5, 1.6), delay, life: this.r(0.45, 1), from: big, to: big * 0.55, alpha: 0.9, wind: 0.4 });
    }
    const dark = this.r() < 0.3 + front * 0.35;
    if (this.r() < 0.05 + front * 0.3) {
      const p = spot();
      this.p.add({ kind: dark ? PUFF.black : PUFF.smoke, ...p, y: p.y + 1.2, vy: this.r(1.4, 2.8), delay, life: this.r(4, 9), from: 1.1, to: this.r(4, 7), alpha: dark ? 0.26 : 0.34, drag: 0.3, wind: 1.1, tint: this.r(0.1, 0.8) });
    }
    if (this.r() < 0.04 + front * 0.3) {
      const p = spot();
      this.p.add({ kind: PUFF.spark, ...p, y: p.y + 0.8, vx: this.r(-0.6, 0.6), vy: this.r(2, 4), vz: this.r(-0.6, 0.6), delay, life: this.r(0.8, 2.2), from: 0.05, to: 0.02, drag: 0.5, wind: 1, alpha: 1.4 });
    }
    if (this.r() < 0.3 * front) this.p.add({ kind: PUFF.glow, ...spot(), delay, life: 0.6, from: 4.5, to: 5, alpha: 0.16 + this.env.uNight.value * 0.4 });
  }

  /** Houses that burn right now. */
  houses(): { at: Vec2; radius: number }[] { return [...this.spots.values()].filter((s) => s.house); }
  private thatched(house: string): boolean { return this.map.buildings.find((v) => v.id === house)?.roof === 'thatch'; }
  /** Where it burns in a house: from one place it spreads to the others, and there it stays. */
  private seatsOf(s: Spot): Seat[] {
    const known = this.seats.get(s.house!);
    if (known) return known;
    const b = this.map.buildings.find((v) => v.id === s.house);
    const list: Seat[] = [];
    if (b) {
      const o = b.outline;
      const n = Math.round(clamp(s.radius * 1.3, 4, 11));
      const base = groundHeight(this.map, s.at.x, s.at.y) + b.storeys * b.storeyHeight;
      for (let i = 0; i < n * 4 && list.length < n; i++) {
        // A spot inside the walls. They keep apart from each other.
        const [p, q] = [o[Math.floor(this.r() * o.length) % o.length]!, o[Math.floor(this.r() * o.length) % o.length]!];
        const [k, m] = [Math.sqrt(this.r()) * 0.8, this.r()];
        const [x, y] = [s.at.x + (p.x + (q.x - p.x) * m - s.at.x) * k, s.at.y + (p.y + (q.y - p.y) * m - s.at.y) * k];
        if (list.some((v) => Math.hypot(v.x - x, v.y - y) < 1.7)) continue;
        const first = list[0];
        list.push({ x, y, h: base + (1 - k) * Math.min(3.2, s.radius * 0.5) - 0.5, wait: first ? Math.hypot(first.x - x, first.y - y) * 4.5 : 0, size: this.r(0.6, 1.25) });
      }
    }
    this.seats.set(s.house!, list);
    return list;
  }
  /** A house burns from the roof: flames out of a few seats that grow, a heavy dark column, sparks in the wind. */
  private house(s: Spot, age: number, delay: number): void {
    const seats = this.seatsOf(s);
    const alight = seats.filter((v) => age > v.wait);
    if (!alight.length) return;
    const strong = clamp(age / 25, 0.15, 1);
    const one = alight[Math.floor(this.r() * alight.length) % alight.length]!;
    const grown = clamp((age - one.wait) / 20, 0.25, 1) * one.size;
    const { x, y, h } = one;
    for (let i = 0; i < 1 + strong * 1.9; i++) {
      // Large ones low in the middle, small ones that tear off above.
      const high = this.r() ** 1.6;
      const big = (1 - high * 0.62) * this.r(1.5, 2.5) * (0.35 + grown * 0.7);
      this.p.add({ kind: PUFF.fire, x: x + this.r(-0.55, 0.55) * grown, y: h + high * 1.5 * grown, z: -y + this.r(-0.55, 0.55) * grown, vx: this.r(-0.3, 0.3), vy: this.r(1.5, 4.2), vz: this.r(-0.3, 0.3), delay, life: this.r(0.4, 0.95), from: big, to: big * 0.35, alpha: 0.8, wind: 0.6 });
    }
    if (this.r() < 0.2 * strong + 0.03) this.p.add({ kind: PUFF.black, x: x + this.r(-0.7, 0.7), y: h + 1.4, z: -y + this.r(-0.7, 0.7), vx: this.r(-0.5, 0.5) + this.lean.x * 1.9, vy: this.r(3, 5.5), vz: this.r(-0.5, 0.5) - this.lean.y * 1.9, delay, life: this.r(8, 15), from: 1.5 + grown * 0.6, to: this.r(6, 10.5), alpha: 0.56, drag: 0.22, wind: 1.1, tint: 2 + this.r(0, 0.35) });
    if (this.r() < 0.2 * strong) this.p.add({ kind: PUFF.spark, x, y: h + 1, z: -y, vx: this.r(-1.5, 1.5), vy: this.r(3, 7), vz: this.r(-1.5, 1.5), delay, life: this.r(1.2, 3.4), from: 0.07, to: 0.02, drag: 0.4, wind: 1.2, alpha: 1.6 });
    if (this.r() < 0.07) this.p.add({ kind: PUFF.glow, x, y: h + 1, z: -y, delay, life: 0.5, from: 3.4 * grown + 1, to: 3.6 * grown + 1, alpha: (0.2 + this.env.uNight.value * 0.4) * strong });
  }

  /** At night the largest fires light the ground and the walls around them. They share the three lights with the flares. */
  private light(box: Box, now: number): void {
    const night = this.env.uNight.value;
    const first = Math.min(3, this.env.uFlares.value);
    if (night < 0.1 || !this.spots.size || first >= 3) return;
    const groups = new Map<string, { x: number; y: number; n: number; w: number; high: number }>();
    for (const s of this.spots.values()) {
      const w = (s.house ? 5 : 0.5) * clamp((now - s.since) / (s.house ? 25 : 3), 0.1, 1);
      const key = s.house ?? `${Math.round(s.at.x / 26)},${Math.round(s.at.y / 26)}`;
      const g = groups.get(key) ?? { x: 0, y: 0, n: 0, w: 0, high: s.house ? 8 : 3.5 };
      g.x += s.at.x * w;
      g.y += s.at.y * w;
      g.w += w;
      groups.set(key, g);
    }
    const cx = (box.x0 + box.x1) / 2;
    const cy = (box.y0 + box.y1) / 2;
    const list = [...groups.values()].map((g) => ({ x: g.x / g.w, y: g.y / g.w, w: Math.min(g.w, 6), high: g.high }))
      .sort((a, b) => b.w / (40 + Math.hypot(b.x - cx, b.y - cy)) - a.w / (40 + Math.hypot(a.x - cx, a.y - cy))).slice(0, 3 - first);
    list.forEach((g, i) => {
      const flicker = 0.84 + 0.1 * Math.sin(now * 9.3 + g.x) + 0.08 * Math.sin(now * 17.1 + g.y);
      this.env.uFlarePos.value[first + i]!.set(g.x + Math.sin(now * 3.1) * 0.5, groundHeight(this.map, g.x, g.y) + g.high, -g.y + Math.cos(now * 2.7) * 0.5, 5 + Math.sqrt(g.w) * 3.4);
      this.env.uFlareCol.value[first + i]!.set(3.6, 1.15, 0.2).multiplyScalar(flicker * night * (0.36 + g.w * 0.10));
    });
    this.env.uFlares.value = first + list.length;
  }

  /** Burnt ground, a few patches at a time, because the ground is painted anew for them. */
  takeMarks(now: number): Mark[] {
    if (!this.ash.length || (now - this.paid < 1.6 && now >= this.paid)) return [];
    this.paid = now;
    return this.ash.splice(0);
  }
}
