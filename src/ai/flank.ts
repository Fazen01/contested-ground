import type { Vec2 } from '../shared/index.ts';
import { dist, headingTo } from '../shared/index.ts';
import type { Track } from './beliefs.ts';
import type { Unit } from './forces.ts';
import { WORTH, firepower } from './forces.ts';
import type { Mind } from './mind.ts';
import { carefully, legRisk, pickSpots, seconds } from './mind.ts';
import { route } from './paths.ts';

/**
 * The main loop of infantry fighting: some teams get into position without a sound, open fire together and keep one enemy
 * post down. Only when it is down, one or two others go around it by a covered way and finish it from the side.
 */
export class Flank {
  readonly target: string;
  fixers: string[];
  flankers: string[];
  phase: 'ready' | 'fix' | 'around' | 'storm' | 'won' | 'lost' = 'ready';
  /** Where the last run ends. */
  private rush: Vec2 | null = null;
  private weak = 0;
  private creeping = false;
  private stay = new Set<string>();
  /** A mortar that is told to shoot at this post would help right now. */
  get wantsShells(): boolean {
    return this.phase === 'ready' || this.phase === 'fix' || this.phase === 'around';
  }
  at: Vec2;
  private readonly cell: number;
  private since: number;
  /** Where the post was when this began. */
  private readonly home: Vec2;
  private readonly men: number;
  private readonly began: number;

  private constructor(m: Mind, target: Track, fixers: Unit[], flankers: Unit[], cell: number) {
    this.target = target.id;
    this.at = { ...target.at };
    this.home = { ...target.at };
    this.fixers = fixers.map((u) => u.id);
    this.flankers = flankers.map((u) => u.id);
    this.cell = cell;
    this.since = this.began = seconds(m);
    this.men = flankers.reduce((a, u) => a + u.men, 0);
  }

  /**
   * Is there a post to take, enough men to hold it down, and a way around it that the others do not see?
   * In a counter-attack the target is known, and `stay` are the teams of the line: they shoot from where they are.
   */
  static plan(m: Mind, us: Unit[], from: Vec2, only?: Track, stay?: Set<string>, surprise = m.silent === true): Flank | null {
    const { t, beliefs: b } = m;
    const able = us.filter((u) => u.men >= 2 && u.pinned < 0.6);
    if (able.length < (only && only.strength < 0.7 ? 2 : 3)) return null;
    const posts = only ? [only] : b.tracks.filter((x) => !x.beaten && x.sure > 0.4 && x.loose < 25 && x.guess !== 'tank' && x.guess !== 'mortar' && dist(x.at, from) < 190)
      .sort((x, y) => dist(x.at, from) - dist(y.at, from)).slice(0, 3);
    for (const post of posts) {
      const others = b.tracks.filter((x) => x !== post && !x.beaten && x.sure > 0.3 && dist(x.at, post.at) < 320).map((x) => ({ x, v: t.viewOf(x.at) }));
      // Too many friends beside it: whoever goes around one walks into the next.
      if (others.filter((o) => dist(o.x.at, post.at) < 55).length > 1) continue;
      if (surprise && dist(post.at, from) < 135) {
        // They sleep. No preparation and no fire: up to three teams creep close and go in, the others lie ready.
        const go = [...able].filter((u) => u.kind !== 'platoonHq' && u.kind !== 'machineGun').sort((x, y) => score(y, post.at) - score(x, post.at) || x.id.localeCompare(y.id)).slice(0, Math.max(1, Math.min(3, able.length - 1)));
        const rest = able.filter((u) => !go.includes(u));
        if (go.length === 0 || rest.length === 0) continue;
        const raid = new Flank(m, post, rest, go, t.index(go[0]!.at));
        raid.creeping = true;
        raid.next(m, 'storm');
        m.notes.push(m.silent ? 'Without a sound, straight at them' : 'At the nearest ones, before they have their boots on');
        return raid;
      }
      if (dist(post.at, from) < 38) {
        // Already on top of them. No time for a plan: half goes in, half shoots.
        const close = [...able].sort((x, y) => score(y, post.at) - score(x, post.at) || x.id.localeCompare(y.id)).filter((u) => u.kind !== 'platoonHq' && u.kind !== 'machineGun' && !stay?.has(u.id));
        const go = close.slice(0, Math.ceil(close.length / 2));
        const rest = able.filter((u) => !go.includes(u));
        if (go.length === 0 || rest.length === 0) continue;
        const rush = new Flank(m, post, rest, go, t.index(go[0]!.at));
        if (stay) rush.stay = stay;
        rush.next(m, 'storm');
        if (!only) m.notes.push('Close enough to rush them');
        return rush;
      }
      // Men who have just broken in look towards the goal they want.
      const line = headingTo(post.at, stay ? m.ground.places[0]!.at : from);
      const spots = pickSpots(t, post.at, 78, 5, (i, d) => {
        if (d < 22 || t.cover[i]! + t.hide[i]! < 0.7) return -Infinity;
        const p = t.centre(i);
        const turn = Math.abs(Math.atan2(Math.sin(headingTo(post.at, p) - line), Math.cos(headingTo(post.at, p) - line)));
        if (turn < 0.7) return -Infinity;
        let seen = 0;
        for (const o of others) seen += (o.v[i]! / 255) * firepower(o.x.guess, dist(o.x.at, p)) * (1 - 0.6 * o.x.pinned);
        return t.cover[i]! * 0.7 + t.hide[i]! * 0.3 + Math.min(turn, 1.9) * 0.45 - seen * 0.9 - b.guess[i]! * 0.4 - Math.abs(d - 42) * 0.008 - dist(p, from) * 0.004 - b.killingAt(i) * 0.5;
      }, 22);
      // The post itself is kept down. What counts on the way are the others.
      const price = carefully(m, 0.55);
      let best: { cell: number; risk: number; length: number } | null = null;
      for (const cell of spots) {
        const way = route(t, t.index(from), cell, price);
        if (!way) continue;
        const own = legRisk(m, way, 1.6) * 0.6;
        const length = way.length * 4;
        if (length > 260 || own > 9 * m.style.risk * (1 + 0.4 * m.hurry)) continue;
        if (!best || own + length / 60 < best.risk + best.length / 60) best = { cell, risk: own, length };
      }
      if (!best) continue;
      const goal = t.centre(best.cell);
      const fit = [...able].sort((x, y) => score(y, goal) - score(x, goal) || x.id.localeCompare(y.id));
      const n = able.length >= 5 || stay ? 2 : 1;
      const flankers = fit.filter((u) => u.kind !== 'platoonHq' && u.kind !== 'machineGun' && !stay?.has(u.id)).slice(0, n);
      const fixers = able.filter((u) => !flankers.includes(u));
      const power = fixers.reduce((a, u) => a + WORTH[u.kind] * u.strength, 0);
      // One team against one squad pins nobody. Two to one is the least.
      if (flankers.length === 0 || power < 1.9 * post.strength + (post.guess === 'machineGun' ? 0.4 : 0)) continue;
      if (!only) m.notes.push(`Pin ${post.guess === 'machineGun' ? 'the machine gun' : 'the post'} at ${Math.round(post.at.x)}, ${Math.round(post.at.y)} and go around it`);
      const plan = new Flank(m, post, fixers, flankers, best.cell);
      if (stay) plan.stay = stay;
      return plan;
    }
    return null;
  }

  /** The others are shooting at him already: no quiet getting ready, on with it. */
  hot(m: Mind): void {
    if (this.phase === 'ready') this.next(m, 'fix');
  }

  think(m: Mind): void {
    const now = seconds(m);
    const get = (ids: string[]) => ids.map((id) => m.units.get(id)).filter((u): u is Unit => !!u && u.men > 0 && !u.broken);
    const fix = get(this.fixers);
    const go = get(this.flankers);
    const post = m.beliefs.tracks.find((x) => x.id === this.target);
    if (post) this.at = { ...post.at };
    const gone = !post || post.beaten || post.sure < 0.25 || post.strength < 0.15;
    if (gone && this.phase !== 'storm') return this.end('won');
    // He has cleared out: the place is free, and that was the point. Whoever runs after him runs into the next line.
    if (post && this.stay.size === 0 && dist(post.at, this.home) > 26 + post.loose * 0.5) {
      m.notes.push('They have cleared out. Nobody runs after them');
      return this.end('won');
    }
    const men = go.reduce((a, u) => a + u.men, 0);
    if (this.phase === 'around' || this.phase === 'storm') for (const u of go) m.desk.bold.add(u.id);
    if (go.length === 0 || men < this.men * 0.6 || fix.length === 0 || now - this.began > (this.creeping ? 400 : this.tubes(m) ? 340 : 260)) return this.end('lost');
    if (this.phase === 'ready') {
      const set = this.takePosts(m, fix);
      const waited = now - this.since;
      if (set >= Math.max(2, fix.filter((u) => u.kind !== 'platoonHq').length * 0.8) || (this.stay.size > 0 && set >= 1 && waited > 12) || (set >= 1 && waited > 32) || fix.some((u) => u.pinned > 0.3)) this.next(m, 'fix');
      else if (waited > 45) return this.end('lost');
      return;
    }
    if (!m.silent) this.keepDown(m, fix, go);
    const upper = this.upperHand(m, fix, post);
    if (this.phase === 'fix') {
      const waited = now - this.since;
      const shelled = this.tubes(m);
      if (upper > 1.5 && waited > 9 && ((post?.pinned ?? 1) > (shelled ? 0.55 : 0.3) || waited > (shelled ? 75 : 18))) this.next(m, 'around');
      // With mortars on the way it pays to wait: it is they who open the hedge.
      else if (waited > (this.tubes(m) ? 130 : 40)) return this.end('lost');
      return;
    }
    // If they get the upper hand again while our men are still on the way, call it off before it becomes a massacre.
    this.weak = upper < 0.8 ? this.weak + 1 : 0;
    if (this.weak > 10 && this.phase === 'around' && !go.some((u) => dist(u.at, this.at) < 40)) return this.end('lost');
    if (this.phase === 'around') {
      const facing = headingTo(m.t.centre(this.cell), this.at);
      for (const u of go) m.desk.go(u, this.cell, dist(u.at, m.t.centre(this.cell)) < 45 ? 'fast' : 'move', carefully(m, 0.55), facing);
      const there = go.filter((u) => dist(u.at, m.t.centre(this.cell)) < 16).length;
      const held = go.filter((u) => u.pinned > 0.65).length;
      if (held === go.length && now - this.since > 40) return this.end('lost');
      if (there >= Math.max(1, go.length * 0.6)) this.next(m, 'storm');
      return;
    }
    // Close, from the side, while the others still shoot. Then there is nothing left to wait for.
    // They run to one place. Where exactly he lies is never quite sure, and a new order for every four metres made them run to and fro in front of him.
    if (!this.rush || dist(this.rush, this.at) > 14) this.rush = { ...this.at };
    const goal = m.t.index(this.rush);
    for (const u of go) m.desk.go(u, goal, 'assault', carefully(m, 0.2), headingTo(u.at, this.rush));
    // Not before nobody is left who fights. Whoever turns his back on men in a ditch is shot from it.
    const inside = go.some((u) => dist(u.at, this.at) < 9);
    if ((gone && now - this.since > 6) || (inside && now - this.since > 12 && (post?.sure ?? 0) < 0.7)) return this.end('won');
    if (now - this.since > (this.creeping ? 240 : 75)) this.end('lost');
  }

  /** Every man of the base of fire goes to cover from which he sees the post, and waits there without shooting. */
  private takePosts(m: Mind, fix: Unit[]): number {
    const v = m.t.viewOf(this.at);
    const taken: Vec2[] = [];
    let set = 0;
    for (const u of fix) {
      const facing = headingTo(u.at, this.at);
      if (v[m.t.index(u.at)]! > 60) {
        if (!u.moving) m.desk.hold(u, facing, 20, 'ambush');
        taken.push(u.at);
        if (!u.moving) set++;
        continue;
      }
      if (u.kind === 'platoonHq' || u.moving || this.stay.has(u.id)) continue;
      const cell = pickSpots(m.t, u.at, 60, 1, (i, d) => (v[i]! < 80 || m.t.cover[i]! < 0.3 ? -Infinity : m.t.cover[i]! + 0.4 * m.t.hide[i]! - d * 0.012), 13, [...taken, ...fix.filter((o) => o !== u).map((o) => o.at)])[0];
      if (cell === undefined) continue;
      taken.push(m.t.centre(cell));
      m.desk.go(u, cell, 'move', carefully(m, 0.5), headingTo(m.t.centre(cell), this.at), 20);
    }
    return set;
  }
  private tubes(m: Mind): boolean {
    return [...m.units.values()].some((u) => u.kind === 'mortar' && u.men > 0 && !u.broken && m.desk.firing(u) && dist(m.desk.job(u.id)?.aim ?? u.at, this.at) < 25);
  }
  /** Our fire on the post compared with what it still gives back. */
  private upperHand(m: Mind, fix: Unit[], post: Track | undefined): number {
    if (!post) return 9;
    const v = m.t.viewOf(this.at);
    let own = 0;
    for (const u of fix) if (!u.moving && v[m.t.index(u.at)]! > 60) own += firepower(u.kind, dist(u.at, this.at)) * u.strength * (1 - u.pinned);
    const near = Math.min(300, ...fix.map((u) => dist(u.at, this.at)));
    return own / Math.max(0.08, firepower(post.guess, near) * post.strength * (1 - 0.85 * post.pinned));
  }

  /** Those who hold it down: from where they are if they see it, otherwise from the nearest cover that does. */
  private keepDown(m: Mind, fix: Unit[], go: Unit[]): void {
    const close = go.some((u) => dist(u.at, this.at) < 24);
    const v = m.t.viewOf(this.at);
    const taken: Vec2[] = [];
    for (const u of fix) {
      if (u.moving) continue;
      if (close) {
        m.desk.hold(u, headingTo(u.at, this.at), undefined, 'hold', true);
        continue;
      }
      if (v[m.t.index(u.at)]! > 60 && dist(u.at, this.at) < 260) {
        if (u.ammo > 0.12) m.desk.fire(u, this.at, 'fire', this.target);
        continue;
      }
      if (u.kind === 'platoonHq' || u.pinned > 0.5 || this.stay.has(u.id)) continue;
      const cell = pickSpots(m.t, u.at, 48, 1, (i, d) => (v[i]! < 80 ? -Infinity : m.t.cover[i]! + 0.3 * m.t.hide[i]! - d * 0.012 - Math.max(0, m.beliefs.known[i]! - 1) * 0.3), 14,
        [...taken, ...fix.filter((o) => o !== u).map((o) => o.at)])[0];
      if (cell === undefined || m.t.cover[cell]! < 0.3) continue;
      taken.push(m.t.centre(cell));
      m.desk.go(u, cell, 'fast', carefully(m, 0.6), headingTo(m.t.centre(cell), this.at));
    }
  }
  private next(m: Mind, phase: Flank['phase']): void {
    this.phase = phase;
    this.since = seconds(m);
  }
  private end(how: 'won' | 'lost'): void {
    this.phase = how;
  }
}

const score = (u: Unit, goal: Vec2): number => u.strength * 1.2 - u.pinned - dist(u.at, goal) * 0.006 + (u.kind === 'engineer' ? 0.1 : 0) - (u.shaken ? 0.5 : 0);
