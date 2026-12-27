import type { OrderKind, Vec2 } from '../shared/index.ts';
import { clamp, dist, headingTo } from '../shared/index.ts';
import type { Unit } from './forces.ts';
import type { Mind, Threat } from './mind.ts';
import { carefully, legRisk, pickSpots, seconds, threatsTo } from './mind.ts';
import type { Field } from './paths.ts';
import { centre } from './sites.ts';
import { CELL } from './terrain.ts';

/** A way to the goal, with everything needed to compare it with others. */
export interface Course {
  id: number;
  way: number[];
  /** Cost to the goal from everywhere, with the prices this course was planned with. */
  field: Field;
  risk: number;
  time: number;
  enemies: number;
  score: number;
  words: string;
}

/** Danger, in seconds before a machine gun, that a steady commander accepts for one bound. */
const LIMIT = 6;

/**
 * A few teams that go the same way, from cover to cover. Half of them move while the others watch and shoot.
 * It says when it needs fire or smoke, and when the way is closed. The commander decides what to do about it.
 */
export class Mover {
  readonly name: string;
  teams: string[];
  course: Course | null = null;
  /** Index in the way of the cover they are at, and of the one they are going to. */
  at = 0;
  next = -1;
  phase: 'gather' | 'look' | 'lead' | 'trail' | 'stuck' | 'arrived' | 'closed' = 'gather';
  /** What would help right now. */
  want: 'nothing' | 'fire' | 'smoke' = 'nothing';
  leg: number[] = [];
  risk = 0;
  threats: Threat[] = [];
  /** Do not go further than this index. Used by those who pin and by those who wait behind. */
  haltAt = Infinity;
  /** The commander has decided to go in spite of the danger. */
  forced = false;
  sneaking = false;
  private since = 0;
  private lead: string[] = [];
  private menAtStart = 0;
  private trouble = 0;
  private last = 0;
  private dodged = -1e9;
  private rushed = false;
  private spots = new Map<string, number>();

  constructor(name: string, teams: string[]) {
    this.name = name;
    this.teams = teams;
  }

  units(m: Mind): Unit[] {
    return this.teams.map((id) => m.units.get(id)).filter((u): u is Unit => !!u && u.men > 0 && !u.broken);
  }
  men(m: Mind): number {
    return this.units(m).reduce((a, u) => a + u.men, 0);
  }
  where(m: Mind): Vec2 | null {
    const us = this.units(m);
    return us.length > 0 ? centre(us.map((u) => u.at)) : null;
  }
  /** Waiting in cover, so that a new plan can be given without pulling men back from a run. */
  get free(): boolean {
    return this.phase === 'gather' || this.phase === 'look' || this.phase === 'stuck' || this.phase === 'arrived' || this.phase === 'closed';
  }

  follow(m: Mind, course: Course): void {
    this.course = course;
    const here = this.where(m);
    this.at = 0;
    if (here) {
      let near = Infinity;
      course.way.forEach((c, k) => {
        const d = dist(m.t.centre(c), here);
        if (d < near) {
          near = d;
          this.at = k;
        }
      });
      this.enter(m, near > 35 ? 'gather' : 'look');
    }
    this.spots.clear();
    this.forced = false;
    this.haltAt = Infinity;
  }

  private enter(m: Mind, phase: Mover['phase']): void {
    this.phase = phase;
    this.since = seconds(m);
    if (phase !== 'look' && phase !== 'stuck') this.want = 'nothing';
  }
  waited(m: Mind): number {
    return seconds(m) - this.since;
  }

  think(m: Mind): void {
    const all = this.units(m);
    const c = this.course;
    const dt = clamp(seconds(m) - this.last, 0, 5);
    this.last = seconds(m);
    if (all.length === 0 || !c) return;
    // Nobody waits for a team that is far behind. It catches up by itself.
    const stop = m.t.centre(c.way[Math.max(this.at, this.phase === 'trail' ? this.next : 0)]!);
    let us = all.filter((u) => dist(u.at, stop) < 125);
    if (us.length === 0) us = all;
    const late = all.filter((u) => !us.includes(u));
    if (late.length > 0 && this.phase !== 'stuck' && this.phase !== 'closed') this.settle(m, late, this.at, 'move');
    // The first shells only measure. Whoever is still there when the rest come has himself to blame.
    if (us.some((u) => m.beliefs.shelling(u.at, 20) > 0.25) && seconds(m) - this.dodged > 30 && this.phase !== 'lead' && this.phase !== 'trail') {
      this.dodged = seconds(m);
      this.spots.clear();
      if (this.phase === 'arrived' || this.phase === 'closed' || this.phase === 'stuck') this.settle(m, us.filter((u) => u.pinned < 0.75), this.at, 'fast');
      else this.enter(m, 'gather');
    }
    switch (this.phase) {
      case 'gather': {
        this.settle(m, us, this.at, seconds(m) - this.dodged < 25 ? 'fast' : 'move');
        const ready = us.filter((u) => m.desk.there(u)).length;
        if (ready >= us.length * 0.7 || this.waited(m) > 90) this.enter(m, 'look');
        return;
      }
      case 'look': return this.look(m, us, c);
      case 'lead':
      case 'trail': return this.bound(m, us, dt);
      case 'stuck': return this.pinnedDown(m, us);
      case 'arrived':
      case 'closed': return;
    }
  }

  /** Everyone is at the last cover. Choose the next one and decide whether the way there is good enough. */
  private look(m: Mind, us: Unit[], c: Course): void {
    if (this.at >= c.way.length - 3) return this.enter(m, 'arrived');
    this.next = this.nextStop(m, c);
    if (this.at >= this.haltAt || this.next > this.haltAt) {
      this.want = 'nothing';
      return;
    }
    this.leg = c.way.slice(this.at, this.next + 1);
    this.risk = legRisk(m, this.leg);
    this.threats = threatsTo(m, this.leg);
    const limit = LIMIT * m.style.risk * (1 + 0.7 * m.hurry);
    const patience = m.style.patience * (1 - 0.6 * m.hurry);
    const shaken = us.filter((u) => u.pinned > 0.4 || u.shaken).length;
    if (shaken > us.length / 2 && this.waited(m) < patience) return;
    if (this.risk <= limit) return this.go(m, us, c, false);
    // Too dangerous at a walk. Running behind smoke or covering fire may do.
    const dash = legRisk(m, this.leg, 2.4);
    const helped = this.waited(m) > 12 || this.leg.length * CELL < 25 || dash < limit * 0.6;
    if (dash <= limit * (this.forced ? 2.2 : 1) && helped) return this.go(m, us, c, true);
    this.want = dash > limit * 1.6 ? 'smoke' : 'fire';
    if (this.waited(m) > patience * 2) this.enter(m, 'closed');
  }

  private go(m: Mind, us: Unit[], c: Course, run: boolean): void {
    // The platoon leader follows, he does not go first.
    const fit = (u: Unit) => u.strength - u.pinned - (u.kind === 'platoonHq' ? 1 : 0);
    const order = [...us].sort((a, b) => fit(b) - fit(a) || a.id.localeCompare(b.id));
    const calm = this.risk < 1.5 + 3 * m.hurry && !run;
    this.lead = (calm || us.length === 1 ? order : order.slice(0, Math.ceil(us.length / 2))).map((u) => u.id);
    this.menAtStart = us.reduce((a, u) => a + u.men, 0);
    this.trouble = 0;
    this.rushed = false;
    this.enter(m, 'lead');
    this.settle(m, order.filter((u) => this.lead.includes(u.id)), this.next, this.pace(m, c, run));
  }

  private pace(m: Mind, c: Course, run: boolean): OrderKind {
    const end = m.t.centre(c.way[c.way.length - 1]!);
    const close = m.beliefs.tracks.some((x) => !x.beaten && x.sure > 0.4 && dist(x.at, end) < 45);
    if (this.next >= c.way.length - 3 && close) return 'assault';
    if (run) return 'fast';
    if (this.sneaking) return m.beliefs.guess[c.way[this.next]!]! > 0.15 ? 'sneak' : 'move';
    // Past a gate or over a road at a run. Over a wide field in turns, one half firing.
    const seen = this.leg.filter((i) => m.beliefs.known[i]! > 0.12 && m.t.cover[i]! < 0.5).length * CELL;
    return seen === 0 ? 'move' : seen <= 32 ? 'fast' : 'advance';
  }

  private bound(m: Mind, us: Unit[], dt: number): void {
    const c = this.course!;
    const moving = us.filter((u) => this.lead.includes(u.id));
    const men = us.reduce((a, u) => a + u.men, 0);
    const pinned = moving.reduce((a, u) => a + u.pinned, 0) / Math.max(1, moving.length);
    if (pinned > 0.5) this.trouble += dt * (pinned > 0.75 ? 1.6 : 1);
    else this.trouble = Math.max(0, this.trouble - dt);
    const lost = this.menAtStart - men;
    const pace = m.desk.job(moving[0]?.id ?? '')?.kind ?? 'move';
    const there = moving.filter((u) => m.desk.there(u, 12)).length;
    if (moving.length === 0 || lost >= Math.max(2, this.menAtStart * 0.22) || this.trouble > 14) {
      if (there < moving.length * 0.7) {
        // Shells, but nobody who shoots at them directly: lying down there is the worst they can do. Run on, once.
        const shelled = moving.some((u) => m.beliefs.shelling(u.at, 25) > 0.2);
        if (shelled && !this.rushed && !threatsTo(m, moving.map((u) => m.t.index(u.at))).some((x) => x.track && x.weight > 0.1)) {
          this.rushed = true;
          this.trouble = 0;
          this.menAtStart = men;
          this.settle(m, moving, this.next, 'fast');
          return;
        }
        return this.goToGround(m, moving, lost);
      }
    }
    if (there < moving.length * 0.75 && this.waited(m) < 60 + this.leg.length * CELL * 2.2) {
      this.settle(m, moving, this.next, pace === 'hold' ? 'move' : pace);
      return;
    }
    if (this.phase === 'lead' && us.some((u) => !this.lead.includes(u.id))) {
      this.lead = us.filter((u) => !this.lead.includes(u.id)).map((u) => u.id);
      this.trouble = 0;
      this.enter(m, 'trail');
      this.settle(m, us.filter((u) => this.lead.includes(u.id)), this.next, this.pace(m, c, pace === 'fast'));
      return;
    }
    this.at = this.next;
    this.forced = false;
    this.enter(m, 'look');
  }

  /** Hit in the open. Finish the run if the next cover is near, otherwise get down where the threat cannot see. */
  private goToGround(m: Mind, moving: Unit[], lost: number): void {
    const goal = m.t.centre(this.course!.way[this.next]!);
    for (const u of moving) {
      m.beliefs.markKilling(u.at, 0.5 + lost * 0.2);
      if (dist(u.at, goal) < 18) continue;
      const cell = pickSpots(m.t, u.at, 36, 1, (i, d) => m.t.cover[i]! + 0.4 * m.t.hide[i]! - m.beliefs.known[i]! * 1.2 - m.beliefs.guess[i]! * 0.5 - d * 0.02)[0];
      if (cell !== undefined) m.desk.go(u, cell, 'fallBack', carefully(m));
    }
    this.enter(m, 'stuck');
    this.want = 'smoke';
  }

  private pinnedDown(m: Mind, us: Unit[]): void {
    this.threats = threatsTo(m, us.map((u) => m.t.index(u.at)));
    const calm = us.filter((u) => u.pinned < 0.3).length >= us.length * 0.6;
    if (this.waited(m) < 20) return;
    if (calm && this.waited(m) > 25) return this.enter(m, 'closed');
    if (this.waited(m) > m.style.patience * 2) this.enter(m, 'closed');
  }

  /** Spread the teams out in the cover around a point of the way. */
  private settle(m: Mind, us: Unit[], index: number, pace: OrderKind): void {
    const c = this.course!;
    const stop = c.way[index]!;
    const ahead = m.t.centre(c.way[Math.min(c.way.length - 1, index + 12)]!);
    const p = m.t.centre(stop);
    const facing = headingTo(p, dist(p, ahead) > 4 ? ahead : m.t.centre(c.way[c.way.length - 1]!));
    const mine = [...this.spots.values()];
    const missing = us.filter((u) => {
      const s = this.spots.get(u.id);
      return s === undefined || dist(m.t.centre(s), p) > 75;
    });
    if (missing.length > 0) {
      const base = c.field.cost[stop]!;
      const taken = mine.filter((s) => dist(m.t.centre(s), p) < 75).map((s) => m.t.centre(s));
      const found = pickSpots(m.t, p, 48 + (seconds(m) - this.dodged < 30 ? 25 : 0), missing.length, (i, d) => {
        const front = base - c.field.cost[i]!;
        return this.refuge(m, i) - m.beliefs.killingAt(i) * 0.5 - d * 0.01 - m.beliefs.shelling(m.t.centre(i)) * 1.6
          - (front > 6 ? (front - 6) * 0.03 : 0) - (front < -25 ? 0.4 : 0);
      }, 19, taken);
      const left = [...missing];
      for (const cell of found) {
        left.sort((a, b) => dist(a.at, m.t.centre(cell)) - dist(b.at, m.t.centre(cell)));
        const u = left.shift();
        if (u) this.spots.set(u.id, cell);
      }
      for (const u of left) this.spots.set(u.id, stop);
    }
    for (const u of us) m.desk.go(u, this.spots.get(u.id)!, pace, carefully(m), facing);
  }

  /** The next good cover along the way, 20 to 90 metres on. If there is none, further. */
  private nextStop(m: Mind, c: Course): number {
    const last = c.way.length - 1;
    if (last - this.at <= 12) return last;
    let best = -1;
    let top = -Infinity;
    // Where nobody can see them yet they take longer strides.
    let quiet = 0;
    while (quiet < 30 && this.at + quiet < last && m.beliefs.known[c.way[this.at + quiet]!]! + m.beliefs.guess[c.way[this.at + quiet]!]! < 0.05) quiet++;
    const stride = clamp(quiet, 14, 26);
    for (let k = this.at + 5; k <= Math.min(last, this.at + 45); k++) {
      const q = this.shelter(m, c.way[k]!);
      const ahead = k - this.at;
      const v = q + Math.min(ahead, stride) * 0.035 - Math.max(0, ahead - stride - 2) * 0.05;
      if (v > top) {
        top = v;
        best = k;
      }
      if (ahead >= stride + 9 && top > 0.75) break;
    }
    return last - best < 6 ? last : best;
  }
  /** Good cover, or simply out of everybody's sight. */
  private refuge(m: Mind, i: number): number {
    const seen = m.beliefs.known[i]! + m.beliefs.guess[i]! * 0.6;
    return Math.max(m.t.cover[i]! + 0.35 * m.t.hide[i]!, seen < 0.04 ? 0.7 : 0) - clamp(m.beliefs.danger(i) + 0.5 * m.beliefs.known[i]!, 0, 1.2) - 0.4 * m.ground.watched[i]!;
  }
  private shelter(m: Mind, cell: number): number {
    const best = [0, 0, 0];
    m.t.around(m.t.centre(cell), 14, (i) => {
      const v = this.refuge(m, i);
      if (v > best[0]!) {
        best[2] = best[1]!;
        best[1] = best[0]!;
        best[0] = v;
      } else if (v > best[1]!) {
        best[2] = best[1]!;
        best[1] = v;
      } else if (v > best[2]!) best[2] = v;
    });
    // The stop itself must not lie in a line of fire, however good the hedge beside it is.
    return (best[0]! + best[1]! + best[2]!) / 3 - Math.min(0.5, m.beliefs.danger(cell) * 0.5);
  }
}
