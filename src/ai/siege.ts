import type { Vec2 } from '../shared/index.ts';
import { dist, headingTo } from '../shared/index.ts';
import type { Track } from './beliefs.ts';
import type { Unit } from './forces.ts';
import { WORTH, firepower } from './forces.ts';
import type { Mind } from './mind.ts';
import { carefully, legRisk, pickSpots, seconds } from './mind.ts';
import { route } from './paths.ts';

/** A cell counts as seen when a third of the squad over there has a line to it. */
const LINE = 60;

/**
 * One known post, and everybody who is near it. Measured on 27 December: once an enemy was found, the machine guns shot at him in two seconds of a hundred, the rifle squads in four. The
 * others walked, lay where they saw nothing, or shot at hedges with nobody in them. So now it goes like this: all of them line up along the hedges from which the post can be seen, and
 * shoot at it, with the mortars. When it keeps its head down one or two teams go around it by a way that nobody else looks at. Is there no such way, they go straight in behind smoke.
 */
export class Siege {
  readonly target: string;
  fixers: string[];
  flankers: string[] = [];
  phase: 'fix' | 'around' | 'along' | 'storm' | 'won' | 'lost' = 'fix';
  at: Vec2;
  /** Smoke on the post itself would open the way now. */
  wantsSmoke = false;
  private home: Vec2;
  private readonly start: Vec2;
  private readonly began: number;
  private readonly men: number;
  private since: number;
  private cell = -1;
  private rush: Vec2 | null = null;
  private tries = 0;
  private weak = 0;
  private sought = -1e9;
  private asked = -1e9;
  /** Danger, in seconds before a machine gun, that a team accepts on the way to a place from which it can shoot. */
  private dare = 1.2;
  /** Teams that have been given a place, and when. */
  private sent = new Map<string, number>();

  private constructor(m: Mind, post: Track, us: Unit[]) {
    this.target = post.id;
    this.at = { ...post.at };
    this.home = this.start = { ...post.at };
    this.fixers = us.map((u) => u.id);
    this.men = us.reduce((a, u) => a + u.men, 0);
    this.began = this.since = seconds(m);
  }

  /** Is it worth it? Only with twice the strength of all who can fight back there. */
  static begin(m: Mind, us: Unit[], post: Track): Siege | null {
    const able = us.filter((u) => u.men > 1 && !u.broken && u.kind !== 'mortar' && u.kind !== 'vehicle');
    const own = able.reduce((a, u) => a + WORTH[u.kind] * u.strength * (1 - 0.5 * u.pinned), 0);
    let foe = 0;
    for (const x of m.beliefs.tracks) if (!x.beaten && x.sure > 0.4 && x.guess !== 'mortar' && dist(x.at, post.at) < 65) foe += (x.guess === 'machineGun' ? 1.4 : x.guess === 'tank' ? 4 : 1) * x.strength * x.sure;
    // Only a post that stands alone. With a second one that shoots at everybody who lines up it becomes a duel, and the side behind the bank wins those.
    if (m.beliefs.tracks.some((x) => x !== post && !x.beaten && x.sure > 0.4 && x.strength > 0.2 && x.guess !== 'mortar' && dist(x.at, post.at) < 200)) return null;
    if (able.length < 3 || own < 2 * foe) return null;
    m.notes.push(`Pin ${post.guess === 'machineGun' ? 'the machine gun' : 'the post'} at ${Math.round(post.at.x)}, ${Math.round(post.at.y)} and go around it`);
    return new Siege(m, post, able);
  }

  get wantsShells(): boolean {
    return this.phase === 'fix' || this.phase === 'around';
  }
  /** Nobody gets ready quietly here: it has begun. */
  hot(): void {}
  join(ids: string[]): void {
    this.fixers.push(...ids.filter((id) => !this.fixers.includes(id) && !this.flankers.includes(id)));
  }

  think(m: Mind): void {
    const now = seconds(m);
    const get = (ids: string[]) => ids.map((id) => m.units.get(id)).filter((u): u is Unit => !!u && u.men > 0 && !u.broken);
    const fix = get(this.fixers);
    const go = get(this.flankers);
    const post = m.beliefs.tracks.find((x) => x.id === this.target);
    if (post) this.at = { ...post.at };
    const gone = !post || post.beaten || post.sure < 0.25 || post.strength < 0.15;
    if (gone && this.phase !== 'storm') return this.next(m, 'won');
    if (post && dist(post.at, this.home) > 26 + post.loose * 0.5) {
      // A few steps along his hedge: everything goes on as before. When he is gone for good, nobody runs after him.
      if (dist(post.at, this.start) > 70) {
        m.notes.push('They have cleared out. Nobody runs after them');
        return this.next(m, 'won');
      }
      this.home = { ...post.at };
      if (this.phase !== 'fix' && !go.some((u) => dist(u.at, post.at) < 40)) return this.back(m);
    }
    const men = [...fix, ...go].reduce((a, u) => a + u.men, 0);
    if (men < this.men * 0.62 || now - this.began > 480 || fix.length + go.length < 2) return this.next(m, 'lost');
    for (const u of go) m.desk.bold.add(u.id);
    const waited = now - this.since;
    // First only by the best ways. When nobody finds one, somebody has to take a little more upon himself, or they lie there until the evening.
    this.dare = Math.min(5, 1.2 + Math.max(0, waited - 30) / 40);
    const upper = this.fire(m, fix, go, post);
    const pinned = post?.pinned ?? 1;
    if (this.phase === 'fix') {
      // Nobody has a line to him, and nobody finds one: then he does not matter here.
      if (waited > 150 && upper < 0.15 && !fix.some((u) => u.moving)) return this.next(m, 'lost');
      if (waited < 25 || (upper < 1.4 && pinned < 0.4) || now - this.asked < 6) return;
      this.asked = now;
      if (this.aroundHim(m, fix, post)) return this.next(m, 'around');
      if (waited > 60) this.wantsSmoke = true;
      const blind = m.view.smoke.some((c) => c.density > 0.35 && dist(c.at, this.at) < c.radius + 5);
      if (waited > 60 && (blind || pinned > 0.65)) this.straightIn(m, fix);
      return;
    }
    // If he gets the upper hand again while our men are still on the way, they come back before it becomes a massacre.
    this.weak = upper < 0.6 ? this.weak + 1 : 0;
    if (go.length === 0 || (this.weak > 10 && this.phase === 'around' && !go.some((u) => dist(u.at, this.at) < 40))) return this.back(m);
    if (this.phase === 'around') {
      const p = m.t.centre(this.cell);
      for (const u of go) m.desk.go(u, this.cell, dist(u.at, p) < 45 ? 'fast' : 'move', carefully(m, 0.55), headingTo(p, this.at));
      if (go.every((u) => u.pinned > 0.65) && waited > 40) return this.back(m);
      if (go.filter((u) => dist(u.at, p) < 16).length >= Math.max(1, go.length * 0.6)) this.next(m, go.some((u) => this.sees(m, u)) ? 'along' : 'storm');
      else if (waited > 150) this.back(m);
      return;
    }
    if (this.phase === 'along') {
      // They lie beside him and shoot along the hedge, where no bank protects anybody. Measured by the Battle session: after a minute of that the post falls sixteen times of
      // sixteen, and going in at once costs four men.
      for (const u of go) if (!u.moving && this.sees(m, u)) m.desk.fire(u, this.at, 'fire', this.target);
      if (waited > 60 || (waited > 20 && pinned > 0.7) || !go.some((u) => this.sees(m, u))) this.next(m, 'storm');
      return;
    }
    // One place to run to. Where exactly he lies is never quite sure, and a new order for every four metres makes men run to and fro in front of him.
    if (!this.rush || dist(this.rush, this.at) > 14) this.rush = { ...this.at };
    const goal = m.t.index(this.rush);
    for (const u of go) m.desk.go(u, goal, 'assault', carefully(m, 0.2), headingTo(u.at, this.rush));
    const inside = go.some((u) => dist(u.at, this.at) < 9);
    if ((gone && waited > 6) || (inside && waited > 12 && (post?.sure ?? 0) < 0.7)) return this.next(m, 'won');
    if (waited > 80) this.back(m);
  }

  /** Everybody who sees him shoots at him, everybody else gets to where he sees him. Returns our fire compared with what he can still give back. */
  private fire(m: Mind, fix: Unit[], go: Unit[], post: Track | undefined): number {
    const v = m.t.viewOf(this.at);
    const close = go.some((u) => dist(u.at, this.at) < 24);
    let own = 0;
    for (const u of fix) {
      if (u.moving) continue;
      if (v[m.t.index(u.at)]! <= LINE || dist(u.at, this.at) > 280) continue;
      if (close) m.desk.hold(u, headingTo(u.at, this.at), undefined, 'hold', true);
      else if (u.ammo > 0.1) m.desk.fire(u, this.at, 'fire', this.target);
      own += firepower(u.kind, dist(u.at, this.at)) * u.strength * (1 - u.pinned);
    }
    const near = Math.min(300, ...fix.map((u) => dist(u.at, this.at)));
    const upper = post ? own / Math.max(0.08, firepower(post.guess, near) * post.strength * (1 - 0.85 * post.pinned)) : 9;
    if (!close) this.lineUp(m, fix, v, upper);
    return upper;
  }
  /**
   * Places in cover along the hedges that look at him, the best ones for the machine guns. Two teams at a time, only as many as are needed to win the firefight, and only by a way that
   * his friends and he do not see. The first version sent everybody at once: half of all men lost in thirty battles fell on these runs.
   */
  private lineUp(m: Mind, fix: Unit[], v: Uint8Array, upper: number): void {
    const now = seconds(m);
    if (upper > 2.5 || now - this.sought < 5) return;
    this.sought = now;
    const { t, beliefs: b } = m;
    const busy = fix.filter((u) => u.moving).length;
    if (busy >= 2) return;
    const need = fix.filter((u) => !u.moving && u.kind !== 'platoonHq' && u.pinned < 0.4 && v[t.index(u.at)]! <= LINE && now - (this.sent.get(u.id) ?? -1e9) > 40);
    if (need.length === 0) return;
    const others = b.tracks.filter((x) => x.id !== this.target && !x.beaten && x.sure > 0.4 && dist(x.at, this.at) < 260).map((x) => ({ x, v: t.viewOf(x.at) }));
    const taken = fix.filter((u) => !need.includes(u)).map((u) => m.desk.job(u.id)?.to ?? u.at);
    const cells = pickSpots(t, this.at, 175, 6, (i, d) => {
      if (d < 40 || v[i]! < 80 || t.cover[i]! < 0.3) return -Infinity;
      const p = t.centre(i);
      let way = Infinity;
      for (const u of need) way = Math.min(way, dist(u.at, p));
      if (way > 120) return -Infinity;
      let seen = 0;
      for (const o of others) seen += (o.v[i]! / 255) * firepower(o.x.guess, dist(o.x.at, p)) * (1 - 0.6 * o.x.pinned);
      return t.cover[i]! + 0.3 * t.hide[i]! + (0.6 * v[i]!) / 255 - way * 0.012 - seen * 0.7 - b.killingAt(i) * 0.3;
    }, 12, taken);
    const price = carefully(m, 1.5);
    const left = [...need].sort((x, y) => (y.kind === 'machineGun' ? 1 : 0) - (x.kind === 'machineGun' ? 1 : 0) || dist(x.at, this.at) - dist(y.at, this.at) || x.id.localeCompare(y.id));
    const free = [...cells];
    let going = busy;
    for (const u of left.slice(0, 4)) {
      if (free.length === 0 || going >= 2) return;
      this.sent.set(u.id, now - 20);
      const near = free.map((c) => ({ c, d: dist(t.centre(c), u.at) })).filter((x) => x.d < 120).sort((x, y) => x.d - y.d).slice(0, 2);
      for (const { c, d } of near) {
        const way = route(t, t.index(u.at), c, price);
        if (!way || way.length * 4 > d + 60 || legRisk(m, way, 1.6) > this.dare * m.style.risk) continue;
        free.splice(free.indexOf(c), 1);
        this.sent.set(u.id, now);
        going++;
        // Bent low behind the hedge for the last stretch.
        m.desk.go(u, c, d < 45 ? 'sneak' : d > 90 ? 'move' : 'fast', price, headingTo(t.centre(c), this.at));
        break;
      }
    }
  }
  private sees(m: Mind, u: Unit): boolean {
    return m.t.viewOf(this.at)[m.t.index(u.at)]! > LINE && dist(u.at, this.at) < 120;
  }

  /** Who could go: riflemen who are not needed for the fire, best those who have no line to him anyway. */
  private candidates(m: Mind, fix: Unit[]): Unit[] {
    const foot = fix.filter((u) => u.kind !== 'platoonHq' && u.kind !== 'machineGun' && u.men >= 3 && u.pinned < 0.5 && !u.shaken);
    const idle = (u: Unit) => (this.sees(m, u) ? 0 : 0.5) + u.strength - u.pinned - 0.4 * u.tired - dist(u.at, this.at) * 0.005 + (u.kind === 'engineer' ? 0.1 : 0);
    const out = foot.sort((x, y) => idle(y) - idle(x) || x.id.localeCompare(y.id)).slice(0, fix.length >= 5 ? 2 : 1);
    return fix.length - out.length >= 2 ? out : out.slice(0, 1);
  }
  /** Is there a way to a place beside him that the others do not see? */
  private aroundHim(m: Mind, fix: Unit[], post: Track | undefined): boolean {
    const go = this.candidates(m, fix);
    const first = go[0];
    if (!post || !first || fix.length < 3) return false;
    const { t, beliefs: b } = m;
    const line = headingTo(this.at, first.at);
    const view = t.viewOf(this.at);
    const others = b.tracks.filter((x) => x !== post && !x.beaten && x.sure > 0.3 && dist(x.at, this.at) < 320).map((x) => ({ x, v: t.viewOf(x.at) }));
    const spots = pickSpots(t, this.at, 78, 8, (i, d) => {
      if (d < 22 || t.cover[i]! + t.hide[i]! < 0.7) return -Infinity;
      const p = t.centre(i);
      const a = headingTo(this.at, p) - line;
      const turn = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      if (turn < 0.7) return -Infinity;
      let seen = 0;
      for (const o of others) seen += (o.v[i]! / 255) * firepower(o.x.guess, dist(o.x.at, p)) * (1 - 0.6 * o.x.pinned);
      return t.cover[i]! * 0.7 + t.hide[i]! * 0.3 + Math.min(turn, 1.9) * 0.45 + (view[i]! > 80 ? 0.35 : 0) - seen * 0.9 - b.guess[i]! * 0.4 - Math.abs(d - 42) * 0.008 - dist(p, first.at) * 0.004 - b.killingAt(i) * 0.5;
    }, 22);
    const best = b.heldDown([post], () => {
      const price = carefully(m, 0.7);
      let top: { cell: number; worth: number } | null = null;
      for (const cell of spots) {
        const way = route(t, t.index(first.at), cell, price);
        if (!way || way.length * 4 > 280) continue;
        const risk = legRisk(m, way, 1.6);
        if (risk > 5.5 * m.style.risk * (1 + 0.4 * m.hurry)) continue;
        if (!top || risk + way.length / 15 < top.worth) top = { cell, worth: risk + way.length / 15 };
      }
      return top;
    });
    if (!best) return false;
    this.cell = best.cell;
    this.assign(go);
    return true;
  }
  /** Over the field, the shortest way, while he cannot see it or does not dare to look. */
  private straightIn(m: Mind, fix: Unit[]): void {
    const go = this.candidates(m, fix.filter((u) => dist(u.at, this.at) < 130));
    if (go.length === 0) return;
    this.assign(go);
    this.next(m, 'storm');
  }
  private assign(go: Unit[]): void {
    this.flankers = go.map((u) => u.id);
    this.fixers = this.fixers.filter((id) => !this.flankers.includes(id));
  }
  /** That did not work. Everybody shoots again, and after a while somebody tries it another time. */
  private back(m: Mind): void {
    this.fixers.push(...this.flankers);
    this.flankers = [];
    this.rush = null;
    this.weak = 0;
    this.wantsSmoke = false;
    this.next(m, ++this.tries >= 3 ? 'lost' : 'fix');
  }
  private next(m: Mind, phase: Siege['phase']): void {
    this.phase = phase;
    this.since = seconds(m);
  }
}
