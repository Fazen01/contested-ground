import type { Vec2 } from '../shared/index.ts';
import { dist, headingTo } from '../shared/index.ts';
import type { Track } from './beliefs.ts';
import type { Unit } from './forces.ts';
import { WORTH, firepower } from './forces.ts';
import type { Mind } from './mind.ts';
import { carefully, legRisk, pickSpots, seconds } from './mind.ts';
import { route } from './paths.ts';
import { CELL } from './terrain.ts';

/** A cell counts as seen when a third of the squad over there has a line to it. */
const LINE = 60;
/** From further away nobody runs in one go. */
const RUN = 130;

/**
 * One known post, taken by those who look at it anyway. Measured with the real rules, 24 to 32 times each, one squad or machine gun behind a hedge and a hundred metres of field:
 *   two squads together, straight in, after 40 seconds of fire from three teams and a mortar: 24 of 24, half a man lost. Without the mortar 23 of 24, two men.
 *   one squad alone 16 to 18 of 24. With only one team that shoots: 8 of 24, and five men lost.
 *   a second post fifty metres beside it that nobody shoots at: 3 to 15 of 24. With a team or two for it: 22 of 24, two to three men.
 * So: everybody fires, somebody at each neighbour as well, and after three quarters of a minute two squads go in together. Before, a siege lasted eight minutes and changed nothing.
 */
export class Siege {
  readonly target: string;
  fixers: string[];
  flankers: string[] = [];
  phase: 'fix' | 'storm' | 'won' | 'lost' = 'fix';
  at: Vec2;
  private home: Vec2;
  private readonly start: Vec2;
  private readonly began: number;
  private readonly men: number;
  private since: number;
  private last: number;
  /** Seconds in which at least two teams have shot at him, one after the other. */
  private heat = 0;
  /** A mortar shoots at him. */
  private shells = false;
  /** Squads with more than two hedges in between: they go by a way with corners. */
  private winding = new Set<string>();
  /** Where each squad runs to. */
  private aims = new Map<string, Vec2>();
  private tries = 0;
  /** Seconds in which nobody of them came any further. */
  private stall = 0;
  private sought = -1e9;
  /** Teams that have been given a place, and when. */
  private sent = new Map<string, number>();

  private constructor(m: Mind, post: Track, us: Unit[]) {
    this.target = post.id;
    this.at = { ...post.at };
    this.home = this.start = { ...post.at };
    this.fixers = us.map((u) => u.id);
    this.men = us.reduce((a, u) => a + u.men, 0);
    this.began = this.since = this.last = seconds(m);
  }

  /** Is it worth it? Only when enough of us lie where they can shoot at him, and are twice as strong as all who can help him. */
  static begin(m: Mind, us: Unit[], post: Track): Siege | null {
    const able = us.filter((u) => u.men > 1 && !u.broken && u.kind !== 'mortar' && u.kind !== 'vehicle');
    const v = m.t.viewOf(post.at);
    // Whoever does not see him now hardly ever gets to a place from which he does: nine ways of ten lie under somebody's fire. A mortar is worth one team.
    const ready = able.filter((u) => u.pinned < 0.6 && dist(u.at, post.at) < 190 && v[m.t.index(u.at)]! > LINE).length;
    const tube = [...m.units.values()].some((u) => u.kind === 'mortar' && u.men > 0 && !u.broken && !u.moving && u.ammo > 0.15 && dist(u.at, post.at) > 60);
    if (able.length < 3 || ready < (tube ? 1 : 2) || !able.some((u) => squad(u) && dist(u.at, post.at) < RUN)) return null;
    let foe = 0;
    for (const x of m.beliefs.tracks) if (!x.beaten && x.sure > 0.4 && x.guess !== 'mortar' && dist(x.at, post.at) < 110) foe += (x.guess === 'machineGun' ? 1.4 : x.guess === 'tank' ? 4 : 1) * x.strength * x.sure;
    if (able.filter((u) => dist(u.at, post.at) < 170).reduce((a, u) => a + WORTH[u.kind] * u.strength * (1 - 0.5 * u.pinned), 0) < 1.9 * foe) return null;
    m.notes.push(`Pin ${post.guess === 'machineGun' ? 'the machine gun' : 'the post'} at ${Math.round(post.at.x)}, ${Math.round(post.at.y)} and go around it`);
    return new Siege(m, post, able);
  }

  get wantsShells(): boolean {
    return this.phase === 'fix' || this.phase === 'storm';
  }
  /** Nobody gets ready quietly here: it has begun. */
  hot(): void {}
  join(ids: string[]): void {
    this.fixers.push(...ids.filter((id) => !this.fixers.includes(id) && !this.flankers.includes(id)));
  }

  think(m: Mind): void {
    const now = seconds(m);
    const dt = Math.min(5, now - this.last);
    this.last = now;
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
    }
    const men = [...fix, ...go].reduce((a, u) => a + u.men, 0);
    if (men < this.men * 0.6 || now - this.began > 330 || fix.length + go.length < 2) return this.next(m, 'lost');
    for (const u of go) m.desk.bold.add(u.id);
    const others = this.neighbours(m, [...fix, ...go]);
    const { on, free } = this.fire(m, fix, go, others);
    // A mortar on his hedge is worth another team.
    this.shells = [...m.units.values()].some((u) => u.kind === 'mortar' && m.desk.firing(u) && dist(m.desk.job(u.id)?.aim ?? u.at, this.at) < 16);
    this.heat = on >= 2 || (on === 1 && this.shells) ? this.heat + dt : Math.max(0, this.heat - dt * 0.5);
    const waited = now - this.since;
    if (this.phase === 'fix') {
      // Whoever is caught in the open gets down first, while the others answer. Measured, 24 times each, a squad that is ambushed in the middle of a field: straight on 11 of 24 and three men
      // lost, back never and one man, down for forty seconds and then in 18 of 24 and two men. Two squads together 24 of 24.
      if (now - this.began < 25) this.down(m, fix);
      // Whoever is shot at does not hit much. While somebody keeps him busy, the others may show themselves for a moment.
      if ((on < 3 || free > 0) && now - this.sought >= 4) {
        if (post && (on > 0 || this.shells)) m.beliefs.heldDown([post], () => this.lineUp(m, fix, others, 3));
        else this.lineUp(m, fix, others, 1.5);
      }
      const pinned = post?.pinned ?? 1;
      if (this.heat > (free > 0 ? 80 : pinned > 0.55 ? 25 : pinned > 0.35 ? 45 : 75)) this.goIn(m, fix, others.length);
      else if (waited > 110 && this.heat < 5) return this.next(m, 'lost');
      return;
    }
    // They run in, each squad to its own piece of the hedge, and nobody calls them back for four metres more or less.
    for (const u of go) {
      const aim = this.aims.get(u.id) ?? this.at;
      if (this.winding.has(u.id) && dist(u.at, this.at) > 30) m.desk.go(u, m.t.index(aim), 'assault', carefully(m, 0.3), headingTo(u.at, this.at));
      else if (dist(u.at, aim) > 9 || u.moving) m.desk.charge(u, dist(aim, this.at) > 20 ? this.at : aim);
      else m.desk.hold(u, headingTo(u.at, m.ground.places[0]!.at));
    }
    const inside = go.some((u) => dist(u.at, this.at) < 13);
    if ((gone && waited > 6) || (inside && waited > 15 && (post?.sure ?? 0) < 0.7)) return this.next(m, 'won');
    // They need half a minute until everybody has the order and is over the hedge. After that nobody lies in the field for long.
    this.stall = go.some((u) => u.moving && u.pinned < 0.75) ? 0 : this.stall + dt;
    if (go.length === 0 || (waited > 45 && this.stall > 20 && !inside) || waited > 200) this.back(m, go);
  }

  private down(m: Mind, fix: Unit[]): void {
    const v = m.t.viewOf(this.at);
    for (const u of fix) {
      const here = m.t.index(u.at);
      if (!u.moving || this.sent.has(u.id) || v[here]! <= LINE || m.t.cover[here]! > 0.4 || dist(u.at, this.at) > 220) continue;
      this.sent.set(u.id, seconds(m));
      m.desk.hold(u, headingTo(u.at, this.at), undefined, 'hold', true);
    }
  }

  /** Those who can shoot at the men who go in: they need somebody who shoots at them. */
  private neighbours(m: Mind, us: Unit[]): Track[] {
    const near = us.filter((u) => squad(u) && dist(u.at, this.at) < RUN).sort((a, b) => dist(a.at, this.at) - dist(b.at, this.at))[0];
    if (!near) return [];
    const field = [0.25, 0.5, 0.75].map((f) => m.t.index({ x: near.at.x + (this.at.x - near.at.x) * f, y: near.at.y + (this.at.y - near.at.y) * f }));
    return m.beliefs.tracks.filter((x) => {
      if (x.id === this.target || x.beaten || x.sure < 0.4 || x.strength < 0.2 || x.loose > 25 || x.guess === 'mortar' || dist(x.at, this.at) > 170) return false;
      const v = m.t.viewOf(x.at);
      return field.filter((c) => v[c]! > LINE).length >= 2;
    }).sort((a, b) => (b.guess === 'machineGun' ? 1 : 0) - (a.guess === 'machineGun' ? 1 : 0) || dist(a.at, this.at) - dist(b.at, this.at)).slice(0, 3);
  }

  /** Everybody shoots who sees something: one team for each neighbour, all others at the post. Returns how many shoot at him, and how many neighbours nobody shoots at. */
  private fire(m: Mind, fix: Unit[], go: Unit[], others: Track[]): { on: number; free: number } {
    const { t } = m;
    const v = t.viewOf(this.at);
    // The others go on until the first men climb into his hedge. The last twenty metres are the worst, and he must not look up then.
    const close = go.some((u) => dist(u.at, this.at) < 9);
    const able = fix.filter((u) => !u.moving && u.ammo > 0.08 && dist(u.at, this.at) < 300);
    const sees = able.filter((u) => v[t.index(u.at)]! > LINE);
    const used = new Set<string>();
    let free = 0;
    for (const x of others) {
      const w = t.viewOf(x.at);
      const can = able.filter((u) => !used.has(u.id) && w[t.index(u.at)]! > LINE);
      // Best somebody who does not see the post anyway, then a machine gun. Two teams stay on the post itself.
      const u = can.sort((a, b) => (sees.includes(a) ? 1 : 0) - (sees.includes(b) ? 1 : 0) || (m.desk.job(b.id)?.aim && dist(m.desk.job(b.id)!.aim!, x.at) < 15 ? 1 : 0) - (m.desk.job(a.id)?.aim && dist(m.desk.job(a.id)!.aim!, x.at) < 15 ? 1 : 0)
        || (b.kind === 'machineGun' ? 1 : 0) - (a.kind === 'machineGun' ? 1 : 0) || dist(a.at, x.at) - dist(b.at, x.at) || a.id.localeCompare(b.id))[0];
      if (!u || (sees.includes(u) && sees.filter((q) => !used.has(q.id)).length <= 2)) {
        if (x.pinned < 0.5) free++;
        continue;
      }
      used.add(u.id);
      m.desk.fire(u, x.at, 'fire', x.id);
    }
    let on = 0;
    for (const u of sees) {
      if (used.has(u.id)) continue;
      if (close) m.desk.hold(u, headingTo(u.at, this.at), undefined, 'hold', true);
      else m.desk.fire(u, this.at, 'fire', this.target);
      if (u.pinned < 0.7) on++;
    }
    return { on, free };
  }

  /** Two squads, or one when there are no more and he hardly looks up any more. The others go on shooting. */
  private goIn(m: Mind, fix: Unit[], others: number): void {
    const { t } = m;
    const v = t.viewOf(this.at);
    const can = fix.filter((u) => squad(u) && !u.moving && dist(u.at, this.at) < RUN && (this.open(m, u.at) || this.byWay(m, u))).sort((a, b) => worth(b, this.at) - worth(a, this.at) || a.id.localeCompare(b.id));
    // Who goes on shooting when they run? With one team only 13 of 24 storms succeeded and six men fell, with two and a mortar all of them. Two men with rifles are no team.
    const base = (n: number) => (this.shells ? 1 : 0) + fix.filter((u) => !can.slice(0, n).includes(u) && !u.moving && u.pinned < 0.7 && v[t.index(u.at)]! > LINE).reduce((a, u) => a + (u.men < 3 ? 0.4 : u.kind === 'platoonHq' ? 0.6 : 1), 0);
    let n = Math.min(can.length, 2);
    while (n > 0 && base(n) < (others > 0 ? 2.6 : 1.9)) n--;
    // One squad alone gets in three times of four when a mortar and two teams have shot at him for a minute, and hardly anybody is lost when it does not.
    if (n === 0 || (n === 1 && (others > 0 || this.heat < 60))) return;
    const squads = can.slice(0, n);
    // Side by side, each to its own piece of the hedge.
    const along = headingTo(squads[0]!.at, this.at) + Math.PI / 2;
    const side = (u: Unit) => (u.at.x - this.at.x) * Math.sin(along) + (u.at.y - this.at.y) * Math.cos(along);
    squads.sort((a, b) => side(a) - side(b));
    this.aims.clear();
    this.winding = new Set(squads.filter((u) => !this.open(m, u.at)).map((u) => u.id));
    squads.forEach((u, k) => {
      const d = n === 1 ? 0 : k === 0 ? -5 : 5;
      this.aims.set(u.id, { x: this.at.x + Math.sin(along) * d, y: this.at.y + Math.cos(along) * d });
    });
    this.flankers = squads.map((u) => u.id);
    this.fixers = this.fixers.filter((id) => !this.flankers.includes(id));
    this.stall = 0;
    this.next(m, 'storm');
  }
  /** Through gates and along hedges, as long as it is not much further, and he does not see most of it. */
  private byWay(m: Mind, u: Unit): boolean {
    const post = m.beliefs.tracks.find((x) => x.id === this.target);
    if (!post) return false;
    return m.beliefs.heldDown([post], () => {
      const way = route(m.t, m.t.index(u.at), m.t.index(this.at), carefully(m, 0.3));
      return !!way && way.length * CELL < dist(u.at, this.at) * 1.7 + 15 && legRisk(m, way, 1.6) < 14 * m.style.risk;
    });
  }
  /** Straight over the field: his hedge and ours, and nothing else in between that costs time. */
  private open(m: Mind, from: Vec2): boolean {
    const { t } = m;
    const n = Math.ceil(dist(from, this.at) / CELL);
    let lines = 0;
    let on = false;
    for (let k = 0; k <= n; k++) {
      const c = t.index({ x: from.x + ((this.at.x - from.x) * k) / n, y: from.y + ((this.at.y - from.y) * k) / n });
      if (!Number.isFinite(t.walk[c]!) || (t.building[c]! >= 0 && k < n - 3)) return false;
      const hedge = !!t.hedge[c];
      if (hedge && !on) lines++;
      on = hedge;
    }
    return lines <= 2;
  }

  /** Whoever does not see him comes a few steps along the hedge, by a way that he and his friends do not see. Two teams at a time. */
  private lineUp(m: Mind, fix: Unit[], others: Track[], most: number): void {
    const now = seconds(m);
    this.sought = now;
    const { t, beliefs: b } = m;
    const v = t.viewOf(this.at);
    const mine = (u: Unit) => now - (this.sent.get(u.id) ?? -1e9);
    let going = fix.filter((u) => u.moving && mine(u) < 60).length;
    const need = fix.filter((u) => u.pinned < 0.45 && v[t.index(u.at)]! <= LINE && mine(u) > 40);
    if (need.length === 0 || going >= 2) return;
    const eyes = others.map((x) => ({ x, v: t.viewOf(x.at) }));
    const taken = fix.filter((u) => !need.includes(u)).map((u) => m.desk.job(u.id)?.to ?? u.at);
    const cells = pickSpots(t, this.at, 170, 8, (i, d) => {
      if (d < 38 || v[i]! < 80 || t.cover[i]! < 0.3) return -Infinity;
      const p = t.centre(i);
      let way = Infinity;
      for (const u of need) way = Math.min(way, dist(u.at, p));
      if (way > 140) return -Infinity;
      let seen = 0;
      for (const o of eyes) seen += (o.v[i]! / 255) * firepower(o.x.guess, dist(o.x.at, p)) * (1 - 0.6 * o.x.pinned);
      return t.cover[i]! + 0.3 * t.hide[i]! + (0.6 * v[i]!) / 255 - way * 0.014 - seen * 0.5 - b.killingAt(i) * 0.3 - Math.max(0, d - 120) * 0.01;
    }, 11, taken);
    const price = carefully(m, 1.5);
    const free = [...cells];
    for (const u of need.sort((x, y) => (y.kind === 'machineGun' ? 1 : 0) - (x.kind === 'machineGun' ? 1 : 0) || dist(x.at, this.at) - dist(y.at, this.at) || x.id.localeCompare(y.id)).slice(0, 5)) {
      if (free.length === 0 || going >= 2) return;
      this.sent.set(u.id, now - 25);
      const near = free.map((c) => ({ c, d: dist(t.centre(c), u.at) })).filter((x) => x.d < 140).sort((x, y) => x.d - y.d).slice(0, 2);
      for (const { c, d } of near) {
        const way = route(t, t.index(u.at), c, price);
        if (!way || way.length * CELL > d + 45 || legRisk(m, way, 1.6) > most * m.style.risk) continue;
        free.splice(free.indexOf(c), 1);
        this.sent.set(u.id, now);
        going++;
        m.desk.go(u, c, d < 40 ? 'sneak' : 'fast', price, headingTo(t.centre(c), this.at));
        break;
      }
    }
  }

  /** That did not work. Everybody shoots again, and after a while somebody tries it another time. */
  private back(m: Mind, go: Unit[]): void {
    const b = m.beliefs;
    for (const u of go) {
      // Close to him the way back is the longer one. From further away it leads to the nearest cover, not to where they came from.
      if (dist(u.at, this.at) < 26) continue;
      const far = dist(u.at, this.at);
      const cell = pickSpots(m.t, u.at, 70, 1, (i, d) => (m.t.cover[i]! < 0.35 || dist(m.t.centre(i), this.at) < far - 6 ? -Infinity : m.t.cover[i]! + 0.3 * m.t.hide[i]! - d * 0.02 - 0.4 * b.known[i]!))[0];
      if (cell === undefined || dist(m.t.centre(cell), u.at) < 8) m.desk.hold(u, headingTo(u.at, this.at), undefined, 'hold', true);
      else m.desk.go(u, cell, 'fast', carefully(m), headingTo(m.t.centre(cell), this.at), undefined, true);
    }
    this.fixers.push(...this.flankers);
    this.flankers = [];
    this.heat = 0;
    this.next(m, ++this.tries >= 2 ? 'lost' : 'fix');
  }
  private next(m: Mind, phase: Siege['phase']): void {
    this.phase = phase;
    this.since = seconds(m);
  }
}
const squad = (u: Unit): boolean => (u.kind === 'rifle' || u.kind === 'engineer') && u.men >= 4 && u.pinned < 0.5 && !u.shaken;
const worth = (u: Unit, at: Vec2): number => u.men * 0.12 - u.pinned - 0.4 * u.tired - dist(u.at, at) * 0.006;
