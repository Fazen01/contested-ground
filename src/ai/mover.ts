import type { OrderKind, Vec2 } from '../shared/index.ts';
import { clamp, dist, headingTo } from '../shared/index.ts';
import { Flank } from './flank.ts';
import type { Unit } from './forces.ts';
import { WORTH } from './forces.ts';
import type { Mind, Threat } from './mind.ts';
import { carefully, dares, legRisk, pickSpots, seconds, threatsTo } from './mind.ts';
import type { Field } from './paths.ts';
import { Siege } from './siege.ts';
import { centre } from './sites.ts';
import { CELL } from './terrain.ts';

/** A way to the goal, with everything needed to compare it with others. */
export interface Course {
  id: number;
  way: number[];
  /** Cost to the goal from everywhere, with the prices this course was planned with. Only for finding ways. */
  field: Field;
  /** Plain walking time to the goal from everywhere. This says who is in front of whom. */
  ahead: Float32Array;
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
  phase: 'gather' | 'look' | 'lead' | 'trail' | 'stuck' | 'flank' | 'arrived' | 'closed' = 'gather';
  /** One enemy post in the way that is being taken from the side. */
  flank: Flank | Siege | null = null;
  private flanks = 0;
  /** Not before this second does anybody think of a siege again. */
  private again = -1e9;
  /** The last post that they have taken: a foothold for the next plan. */
  foot: { at: Vec2; sec: number } | null = null;
  /** Tanks that are on their way to a gate from which they can help. */
  tanks: string[] = [];
  /** They are only there to keep the enemy busy. */
  busy = false;
  /** What would help right now. */
  want: 'nothing' | 'fire' | 'smoke' = 'nothing';
  leg: number[] = [];
  risk = 0;
  /** Own strength against theirs in the last firefight. */
  edge = 1;
  threats: Threat[] = [];
  /** Do not go further than this index. Used by those who pin and by those who wait behind. */
  haltAt = Infinity;
  /** The commander has decided to go in spite of the danger. */
  forced = false;
  sneaking = false;
  /** Somebody goes in front. */
  led = false;
  /** Machine guns that watch over this group. Nobody crosses a dangerous field before one of them is in place. */
  guns: string[] = [];
  /** Fires at the next hedge before anybody crosses, also when nobody has been seen there. For those who really want to get across. */
  softens = false;
  /** The stop from which that has been done, and since when. */
  private softened = -1;
  softening = -1;
  private firingSince = -1;
  marks: { at: Vec2; cell: number; w: number; id?: string }[] = [];
  /** Who has looked for a place with a view already, and at which stop. */
  private lined = new Map<string, number>();
  /** Shells are on their way to somewhere in front: nobody goes in before they lift. */
  shells = false;
  private since = 0;
  private lead: string[] = [];
  private menAtStart = 0;
  /** Who was there with how many men when this bound began. Teams that are only slow have lost nobody. */
  private roll = new Map<string, number>();
  private trouble = 0;
  private last = 0;
  private dodged = -1e9;
  private dodges = 0;
  private tried = -1e9;
  private rushed = false;
  /** In fog: one squad well ahead of the others, who it is, and where it started. */
  private point = false;
  private front = '';
  private start: Vec2 = { x: 0, y: 0 };
  /** One team goes alone to see whether anybody is there. */
  private probe = false;
  private probes = 0;
  private spots = new Map<string, number>();
  private asked = new Map<string, { cell: number; at: number; stays: boolean }>();
  /** The stop that a spot belongs to. */
  private stopOf = new Map<string, number>();

  constructor(name: string, teams: string[]) {
    this.name = name;
    this.teams = teams;
  }

  private count(us: Unit[]): void {
    this.roll = new Map(us.map((u) => [u.id, u.men]));
    this.menAtStart = us.reduce((a, u) => a + u.men, 0);
  }
  /** Men lost since then. */
  private lost(m: Mind): number {
    // All of them together: when two small teams become one, nobody is lost.
    let n = 0;
    for (const [id, men] of this.roll) n += men - (m.units.get(id)?.men ?? 0);
    return Math.max(0, n);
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
  /** More teams join in the middle of the fight. */
  reinforce(m: Mind, teams: string[]): void {
    this.teams.push(...teams);
    for (const id of teams) this.roll.set(id, m.units.get(id)?.men ?? 0);
    this.menAtStart += teams.reduce((a, id) => a + (m.units.get(id)?.men ?? 0), 0);
    if (this.phase === 'stuck' || this.phase === 'closed') this.enter(m, 'stuck');
  }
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
    this.softened = this.softening = -1;
  }

  private enter(m: Mind, phase: Mover['phase']): void {
    if (phase !== this.phase) this.softening = -1;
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
    // Nobody waits for a team that is far behind. It catches up by itself. Those who are ahead on the way are not behind.
    const stop = m.t.centre(c.way[this.at]!);
    const goal = this.next > this.at && (this.phase === 'lead' || this.phase === 'trail') ? m.t.centre(c.way[Math.min(this.next, c.way.length - 1)]!) : stop;
    let us = all.filter((u) => dist(u.at, stop) < 125 || dist(u.at, goal) < dist(stop, goal) + 30);
    if (us.length === 0) us = all;
    const late = all.filter((u) => !us.includes(u));
    if (late.length > 0 && this.phase !== 'stuck' && this.phase !== 'closed' && this.phase !== 'flank') this.settle(m, late, this.at, 'move');
    // The first shells only measure. Whoever is still there when the rest come has himself to blame. But men who run to and fro
    // in the same field are hit as well, and out of breath: after the first time they go on, out of the beaten ground.
    const shelled = us.some((u) => m.beliefs.shelling(u.at, 20) > 0.25);
    if (shelled && seconds(m) - this.dodged > 45 && this.dodges < 2 && this.phase !== 'lead' && this.phase !== 'trail' && this.phase !== 'flank') {
      this.dodged = seconds(m);
      this.dodges++;
      this.spots.clear();
      if (this.phase === 'arrived' || this.phase === 'closed' || this.phase === 'stuck') this.settle(m, us.filter((u) => u.pinned < 0.75), this.at, 'fast');
      else this.enter(m, 'gather');
    }
    switch (this.phase) {
      case 'gather': {
        this.settle(m, us, this.at, seconds(m) - this.dodged < 25 ? 'fast' : 'move');
        const calm = !shelled && this.quiet(m);
        const ready = us.filter((u) => m.desk.there(u, calm ? 18 : 9)).length;
        if (ready >= us.length * (calm ? 0.5 : 0.7) || this.waited(m) > (shelled ? 14 : 90)) this.enter(m, 'look');
        return;
      }
      case 'look': return this.look(m, us, c);
      case 'lead':
      case 'trail': return this.bound(m, us, dt);
      case 'stuck': return this.pinnedDown(m, us);
      case 'flank': return this.around(m, us);
      case 'arrived':
      case 'closed': return;
    }
  }

  /**
   * Fire first, then cross. Everybody who sees the next hedge shoots at it for a minute, with the mortars, and only then somebody gets up.
   * Measured by the Battle session: straight over the field nobody arrives, after eighty seconds of fire from two teams every second squad does.
   */
  private soften(m: Mind, us: Unit[]): boolean {
    if (!this.softens || m.silent || this.softened === this.at || us.length < 2) return false;
    if (this.softening < 0) {
      // Good hiding places are enough. The hedge where nobody was suspected has cost more men than any other.
      this.marks = this.marksOn(m);
      if (this.marks.length === 0 || (this.risk < 0.5 && this.lurking(m) < 0.8 && !this.marks[0]!.id)) return false;
      this.softening = seconds(m);
      this.firingSince = -1;
      this.lined.clear();
    }
    const now = seconds(m);
    const waited = now - this.softening;
    // A place with a view first. As soon as two teams have one they begin, and the others join in: counted in 24 battles, a company lined up for 150 seconds and fired for 41.
    const guns = this.guns.map((id) => m.units.get(id)).filter((u): u is Unit => !!u && u.men > 1 && !u.broken && dist(u.at, m.t.centre(this.course!.way[this.at]!)) < 260);
    const set = [...us, ...guns].filter((u) => !u.moving && this.sees(m, u));
    if (waited < 45) this.line(m, us);
    // Nobody is on the way to a better place any more: it will not get better by waiting.
    const still = waited > 8 && ![...us, ...guns].some((u) => u.moving);
    if (this.firingSince < 0 && (this.tanks.length === 0 || waited > 80) && (still || set.length >= Math.max(2, (us.length + guns.length) * 0.6) || (set.length >= 2 && waited > 25) || waited > 70 * (1 - 0.6 * m.hurry))) this.firingSince = now;
    if (this.firingSince < 0 || (set.length > 0 && now - this.firingSince < 60 * (1 - 0.6 * m.hurry))) {
      this.want = this.firingSince < 0 ? 'nothing' : 'fire';
      return true;
    }
    this.softened = this.at;
    this.softening = -1;
    return false;
  }
  /** Does this team see one of the places that are to be shot at? */
  sees(m: Mind, u: Unit): boolean {
    const v = m.t.viewAt(u.at);
    return this.marks.some((x) => v[x.cell]! > 60);
  }
  /** Where somebody would lie who waits for us on the next stretch: those we know, then the best places in the hedges that look at it. */
  private marksOn(m: Mind): { at: Vec2; cell: number; w: number; id?: string }[] {
    const c = this.course!;
    const open = this.leg.filter((x, k) => k % 2 === 0 && m.t.cover[x]! < 0.5);
    const own = [...m.units.values()].filter((u) => u.men > 0).map((u) => u.at);
    // Not where our own men lie, and not behind them.
    const apart = (at: Vec2): boolean => own.every((p) => dist(p, at) > 38);
    const mid = this.leg[this.leg.length >> 1]!;
    const front = c.ahead[c.way[this.at]!]! - 6;
    const share = (cell: number): number => {
      const v = m.t.viewFrom(cell);
      return open.filter((x) => v[x]! > 70).length / open.length;
    };
    const all: { at: Vec2; cell: number; w: number; id?: string }[] = [];
    for (const x of this.threats) if (x.track && x.track.sure > 0.35 && x.kind !== 'tank') all.push({ at: x.at, cell: x.cell, w: 1.5 + x.weight, id: x.track.id });
    // Whoever can hit us where we lie comes before everybody else, whether he looks at the next field or not.
    const us = this.units(m);
    for (const x of m.beliefs.tracks) {
      if (x.beaten || x.sure < 0.35 || x.loose > 25 || x.guess === 'tank' || x.guess === 'mortar' || all.some((q) => q.id === x.id)) continue;
      const cell = m.t.index(x.at);
      const v = m.t.viewOf(x.at);
      const hit = us.filter((u) => v[m.t.index(u.at)]! > 60 && dist(u.at, x.at) < 260);
      if (hit.length > 0) all.push({ at: x.at, cell, w: 1.4 + 0.3 * hit.length + Math.max(...hit.map((u) => u.pinned)), id: x.id });
    }
    if (open.length === 0) return all.sort((a, b) => b.w - a.w).slice(0, 5);
    const maybe = m.beliefs.suspects(20, 0.04);
    for (const s of m.ground.sites) {
      if (s.score < 0.25 || m.t.gap(s.cell, mid) > 180 || c.ahead[s.cell]! > front || !apart(s.at)) continue;
      const near = maybe.reduce((a, q) => a + (dist(q.at, s.at) < 25 ? q.p : 0), 0);
      const w = (0.4 * s.score + Math.min(1, near)) * share(s.cell);
      if (w > 0.16) all.push({ at: s.at, cell: s.cell, w });
    }
    for (const q of maybe) {
      const cell = m.t.index(q.at);
      if (c.ahead[cell]! > front || m.t.gap(cell, mid) > 180 || !apart(q.at)) continue;
      const w = Math.min(1, q.p) * share(cell);
      if (w > 0.08) all.push({ at: q.at, cell, w });
    }
    const out: typeof all = [];
    for (const x of all.sort((a, b) => b.w - a.w || a.cell - b.cell)) if (out.length < 5 && out.every((o) => dist(o.at, x.at) > 16)) out.push(x);
    return out;
  }
  /** Whoever cannot see any of these places from where he lies looks for a better one behind the same hedge. Once at every stop. */
  private line(m: Mind, us: Unit[]): void {
    const stop = m.t.centre(this.course!.way[this.at]!);
    const views = this.marks.map((x) => ({ w: x.w, v: m.t.viewFrom(x.cell) }));
    const taken = us.map((u) => u.at);
    for (const u of us) {
      if (u.moving || u.pinned > 0.5 || this.lined.get(u.id) === this.at || this.sees(m, u)) continue;
      this.lined.set(u.id, this.at);
      const cell = pickSpots(m.t, stop, 48, 1, (i, d) => {
        if (m.t.cover[i]! < 0.35) return -Infinity;
        let s = 0;
        for (const x of views) if (x.v[i]! > 80) s += x.w;
        return s === 0 ? -Infinity : m.t.cover[i]! + 0.3 * m.t.hide[i]! + Math.min(1.2, s) * 0.5 - d * 0.008 - m.beliefs.known[i]! * 0.7 - m.beliefs.killingAt(i) * 0.5 - m.t.gap(i, m.t.index(u.at)) * 0.004;
      }, 12, taken.filter((p) => p !== u.at))[0];
      if (cell === undefined || !dares(m, u, cell)) continue;
      taken.push(m.t.centre(cell));
      m.desk.go(u, cell, 'move', carefully(m), headingTo(m.t.centre(cell), this.marks[0]!.at));
    }
  }
  /** Places to shoot at while the others get ready and while they cross. */
  get firing(): { at: Vec2; cell: number; w: number; id?: string }[] {
    return (this.softening >= 0 && this.firingSince >= 0) || (this.softened === this.at && (this.phase === 'lead' || this.phase === 'trail')) ? this.marks : [];
  }

  /** How many good hiding places for a post look at the open part of the next stretch. */
  private lurking(m: Mind): number {
    const open = this.leg.filter((c, k) => k % 3 === 0 && m.t.cover[c]! < 0.5);
    if (open.length < 2) return 0;
    const own = this.units(m);
    let sum = 0;
    for (const s of m.ground.sites) {
      if (s.score < 0.35 || m.t.gap(s.cell, this.leg[this.leg.length >> 1]!) > 170 || own.some((u) => dist(u.at, s.at) < 30)) continue;
      const v = m.t.viewFrom(s.cell);
      sum += s.score * (open.filter((c) => v[c]! > 80).length / open.length);
    }
    return sum;
  }

  /** Is there a machine gun in place that sees the next stretch? Without any guns there is nothing to wait for. */
  private watched(m: Mind): boolean {
    const here = this.where(m);
    const guns = this.guns.map((id) => m.units.get(id)).filter((u): u is Unit => !!u && u.men > 1 && !u.broken && !!here && dist(u.at, here) < 260);
    if (guns.length === 0) return true;
    const goals = [this.leg[this.leg.length >> 1]!, this.leg[this.leg.length - 1]!, ...this.threats.slice(0, 2).map((x) => x.cell)];
    return guns.some((u) => !u.moving && goals.some((c) => m.t.viewAt(u.at)[c]! > 70));
  }

  /** Nobody of them known anywhere near. */
  quiet(m: Mind): boolean {
    const here = this.where(m);
    return !!here && !m.beliefs.tracks.some((x) => !x.beaten && x.sure > 0.35 && dist(x.at, here) < 240);
  }

  /** Everyone is at the last cover. Choose the next one and decide whether the way there is good enough. */
  private look(m: Mind, us: Unit[], c: Course): void {
    if (this.at >= c.way.length - 3) return this.enter(m, 'arrived');
    // Those who shoot first are in place already when it comes to going around him.
    const ready = !this.softens || m.silent || this.softened === this.at;
    if (ready && this.clearTheWay(m, us, c)) return;
    this.next = this.nextStop(m, c);
    if (m.silent && this.nightRush(m, us, c)) return;
    // Those who follow close up as far as they may, instead of waiting for a whole stride of room.
    if (this.next > this.haltAt && this.haltAt - this.at >= 7) this.next = this.haltAt;
    if (this.at >= this.haltAt || this.next > this.haltAt) {
      this.want = 'nothing';
      return;
    }
    this.leg = c.way.slice(this.at, this.next + 1);
    this.risk = legRisk(m, this.leg);
    this.threats = threatsTo(m, this.leg);
    // Staying under shells is a danger of its own.
    const shelled = us.some((u) => m.beliefs.shelling(u.at, 30) > 0.25);
    // Whoever only has to keep the enemy busy does not run over dangerous ground for it.
    const limit = LIMIT * m.style.risk * (1 + 0.7 * m.hurry) * (shelled ? 1.6 : 1) * (this.busy ? 0.4 : 1);
    const patience = m.style.patience * (1 - 0.6 * m.hurry);
    const shaken = us.filter((u) => u.pinned > 0.4 || u.shaken).length;
    if (shaken > us.length / 2 && this.waited(m) < patience) return;
    if (this.risk > 1 && this.waited(m) < 40 && !this.watched(m)) {
      this.want = 'nothing';
      return;
    }
    if (this.soften(m, us)) return;
    if (!ready && this.softened === this.at && this.clearTheWay(m, us, c)) return;
    if (this.risk <= limit) return this.go(m, us, c, false);
    // Too dangerous at a walk. Running behind smoke or covering fire may do.
    const dash = legRisk(m, this.leg, 2.4);
    const helped = this.waited(m) > 12 || this.leg.length * CELL < 25 || dash < limit * 0.6;
    if (dash <= limit * (this.forced ? 2.2 : 1) && helped) return this.go(m, us, c, true);
    if (this.besiege(m, us) || this.tryFlank(m, us)) return;
    this.want = dash > limit * 1.6 ? 'smoke' : 'fire';
    // Nobody has been seen, there are only bad feelings about that hedge. A whole company does not wait for a feeling: one team goes and looks.
    if (this.waited(m) > patience * 0.5 && us.length >= 3 && this.probes < 4 && !this.threats.some((x) => x.track && x.weight > 0.06)) return this.go(m, us, c, true, true);
    if (this.waited(m) > patience * 2) this.enter(m, 'closed');
  }

  /**
   * A night attack is decided in one minute. The last quiet place is where everybody comes together, and from there they all go
   * in at once: who comes one after the other wakes them one after the other.
   */
  private nightRush(m: Mind, us: Unit[], c: Course): boolean {
    const here = m.t.centre(c.way[this.at]!);
    const goal = m.t.centre(c.way[c.way.length - 1]!);
    // Not further than from where a sentry would hear them: known posts, and those we reckon with.
    const then = m.t.centre(c.way[this.next]!);
    const near = m.beliefs.tracks.some((x) => !x.beaten && x.sure > 0.4 && dist(x.at, here) < 95)
      || (dist(here, goal) < 230 && m.beliefs.suspects(12, 0.18).some((x) => dist(x.at, then) < 62));
    if (dist(here, goal) > 125 && !near) return false;
    const all = this.units(m);
    const close = all.filter((u) => dist(u.at, here) < 45).length;
    if (close < all.length * 0.9 && this.waited(m) < 75) return true;
    this.charge(m);
    return true;
  }

  /** The alarm is up. Some go straight at the nearest post, the others shoot. */
  strike(m: Mind): void {
    const here = this.where(m);
    const us = this.units(m).filter((u) => u.pinned < 0.75);
    const post = here && m.beliefs.tracks.filter((x) => !x.beaten && x.sure > 0.35 && x.guess !== 'tank' && dist(x.at, here) < 120).sort((a, b) => dist(a.at, here) - dist(b.at, here))[0];
    if (!here || !post || us.length < 2) return;
    this.flank = Flank.plan(m, us, here, post, undefined, true);
    if (!this.flank) return;
    this.count(us);
    this.enter(m, 'flank');
  }
  /** Everybody at once, straight to the goal. */
  private charge(m: Mind): void {
    const c = this.course;
    const us = this.units(m).filter((u) => u.pinned < 0.75);
    if (!c || us.length === 0) return;
    this.flank = null;
    this.spots.clear();
    this.next = c.way.length - 1;
    this.leg = c.way.slice(this.at, this.next + 1);
    this.lead = us.map((u) => u.id);
    this.count(us);
    this.trouble = 0;
    this.probe = false;
    m.notes.push('All together now');
    this.enter(m, 'lead');
    this.settle(m, us, this.next, 'assault');
  }

  private go(m: Mind, us: Unit[], c: Course, run: boolean, probe = false): void {
    // The platoon leader follows, he does not go first.
    const fit = (u: Unit) => u.strength - u.pinned - 0.4 * u.tired - (u.kind === 'platoonHq' ? 1 : 0) + (u.kind === 'scout' ? 0.4 : 0) - (probe && u.kind === 'machineGun' ? 1 : 0)
      // Once a mine has been found the engineers go first.
      + (u.kind === 'engineer' && m.beliefs.mined ? 0.8 : 0);
    const order = [...us].sort((a, b) => fit(b) - fit(a) || a.id.localeCompare(b.id));
    // Where a post might look across the field one half goes and the other watches, even when nobody has been seen: a quiet hedge has killed more men than a noisy one.
    const calm = this.risk < 0.4 + 3 * m.hurry && !run && this.lurking(m) < 0.8;
    // Where nobody seems to be, one squad walks in front and the others follow forty metres behind. Four stretches of five begin without any enemy known, and a third of all losses fell there, on
    // whole platoons that walked over a quiet field side by side. In fog the same, because nobody sees the enemy before he fires. Where the hedge had to be shot at first, one squad crosses and everybody else goes on firing.
    this.point = !probe && !m.silent && (calm || m.t.sight < 160) && us.length > 2;
    const first = probe || this.point || (this.softened === this.at && us.length < 6) ? 1 : Math.ceil(us.length / 2);
    this.lead = ((calm && !this.point) || us.length === 1 ? order : order.slice(0, first)).map((u) => u.id);
    this.front = this.lead[0]!;
    this.start = { ...order[0]!.at };
    this.probe = probe;
    if (probe) {
      this.probes++;
      m.notes.push('One team goes to see whether anybody is there');
    }
    this.count(us);
    this.trouble = 0;
    this.rushed = false;
    this.enter(m, 'lead');
    this.settle(m, order.filter((u) => this.lead.includes(u.id)), this.next, this.pace(m, c, run, us));
  }

  private pace(m: Mind, c: Course, run: boolean, us: Unit[]): OrderKind {
    const end = m.t.centre(c.way[c.way.length - 1]!);
    const close = m.beliefs.tracks.some((x) => !x.beaten && x.sure > 0.4 && dist(x.at, end) < 45);
    if (this.next >= c.way.length - 3 && close) return 'assault';
    // Nobody runs further than a field. After that they are slower than men who walk, and cannot shoot.
    const spent = this.leg.length * CELL > 95 || us.reduce((a, u) => a + u.tired, 0) / Math.max(1, us.length) > 0.6;
    if (run) return spent ? 'advance' : 'fast';
    // In the dark they walk while nobody can hear them, and creep where somebody might.
    if (m.silent) return m.ground.toGoal.cost[c.way[this.next]!]! < 190 || m.beliefs.guess[c.way[this.next]!]! > 0.1 ? 'sneak' : 'move';
    if (this.sneaking) return m.beliefs.guess[c.way[this.next]!]! > 0.15 ? 'sneak' : 'move';
    // Past a gate or over a road at a run. Over a wide field in turns, one half firing.
    const seen = this.leg.filter((i) => m.beliefs.known[i]! > 0.12 && m.t.cover[i]! < 0.5).length * CELL;
    return seen === 0 ? 'move' : seen <= 32 && !spent ? 'fast' : 'advance';
  }

  private bound(m: Mind, us: Unit[], dt: number): void {
    const c = this.course!;
    const sent = this.units(m).filter((u) => this.lead.includes(u.id));
    const close = us.filter((u) => this.lead.includes(u.id));
    const moving = close.length > 0 ? close : sent;
    const pinned = moving.reduce((a, u) => a + u.pinned, 0) / Math.max(1, moving.length);
    if (pinned > 0.5) this.trouble += dt * (pinned > 0.75 ? 1.6 : 1);
    else this.trouble = Math.max(0, this.trouble - dt);
    const lost = this.lost(m);
    let pace = m.desk.job(moving[0]?.id ?? '')?.kind ?? 'move';
    // Discovered while they were still creeping: up, and at them.
    if (pace === 'sneak' && !m.silent && !this.sneaking) pace = 'assault';
    // On quiet ground nobody waits for the last man: the front goes on, the others follow.
    const calm = this.risk < 1.2 && pinned < 0.1 && this.quiet(m);
    // The column does not stop at every hedge: when the others come up behind their point it goes on already.
    const there = moving.filter((u) => m.desk.there(u, calm && this.point && this.phase === 'trail' ? 42 : calm ? 20 : 12)).length;
    if (moving.length === 0 || lost >= (this.probe ? 2 : Math.max(2, this.menAtStart * 0.22)) || this.trouble > 14) {
      if (there < moving.length * 0.7) {
        // Shells, but nobody who shoots at them directly: lying down there is the worst they can do. Run on, once.
        const shelled = moving.some((u) => m.beliefs.shelling(u.at, 25) > 0.2);
        if (shelled && !this.rushed && !threatsTo(m, moving.map((u) => m.t.index(u.at))).some((x) => x.track && x.weight > 0.1)) {
          this.rushed = true;
          this.trouble = 0;
          this.count(us);
          this.settle(m, moving, this.next, 'fast');
          return;
        }
        return this.goToGround(m, moving, lost);
      }
    }
    // Nobody runs any more, somebody shoots at them from close by, and they are not there: this bound is over, whatever the clock says.
    const met = !calm && this.waited(m) > 20 && moving.every((u) => !u.moving) && moving.some((u) => u.pinned > 0.3)
      && m.beliefs.tracks.some((x) => !x.beaten && x.sure > 0.6 && moving.some((u) => dist(u.at, x.at) < 110));
    if (met) {
      this.count(us);
      return this.enter(m, 'stuck');
    }
    if (this.point && this.ahead(m)) {
      // The point has run into somebody. The others are still out of his sight: down, all of them, and then deal with him.
      m.notes.push('The scouts found something');
      for (const u of us) if (u.moving) m.desk.hold(u, headingTo(u.at, m.t.centre(c.way[this.next]!)), undefined, 'hold', true);
      this.count(us);
      return this.enter(m, 'stuck');
    }
    // Where contact is possible but nobody expects it, the others follow at forty metres. They only stay and watch until the front is over when a hedge had to be shot at, or somebody is known to be near.
    const front = moving[0];
    const travel = calm && !this.probe && !m.silent && this.softened !== this.at && !!front && !m.beliefs.tracks.some((x) => !x.beaten && x.sure > 0.35 && x.guess !== 'mortar' && dist(x.at, front.at) < 230);
    const rest = us.filter((u) => !this.lead.includes(u.id));
    const behind = m.t.sight < 160 ? 48 : 36;
    const gap = this.phase === 'lead' && front && rest.length > 0 && (this.point || travel) && (dist(front.at, this.start) > behind || (this.point && rest.every((u) => dist(u.at, front.at) > behind)));
    if (!gap && there < moving.length * (calm ? 0.45 : 0.75) && this.waited(m) < 60 + this.leg.length * CELL * 2.2) {
      this.settle(m, moving, this.next, pace === 'hold' ? 'move' : pace);
      return;
    }
    if (this.phase === 'lead' && us.some((u) => !this.lead.includes(u.id))) {
      this.lead = us.filter((u) => !this.lead.includes(u.id)).map((u) => u.id);
      this.trouble = 0;
      this.enter(m, 'trail');
      this.settle(m, us.filter((u) => this.lead.includes(u.id)), this.next, this.pace(m, c, pace === 'fast' && !this.probe, us));
      this.probe = false;
      return;
    }
    this.at = this.next;
    this.dodges = 0;
    this.forced = false;
    this.enter(m, 'look');
  }

  /** Has the squad in front met the enemy? */
  private ahead(m: Mind): boolean {
    const u = m.units.get(this.front);
    return !!u && (u.pinned > 0.4 || u.men < (this.roll.get(u.id) ?? u.men)) && m.beliefs.shelling(u.at, 20) < 0.2;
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
    this.softened = -1;
    this.want = 'smoke';
  }

  /**
   * Held up. Not every burst of fire closes a way: with the stronger guns on our side the enemy is beaten down first, and
   * then it goes on. Only when they are the stronger ones, or it takes too long, somebody must find another way.
   */
  private pinnedDown(m: Mind, us: Unit[]): void {
    this.threats = threatsTo(m, us.map((u) => m.t.index(u.at)));
    this.want = 'fire';
    if (this.waited(m) < 12) return;
    if (this.besiege(m, us) || this.tryFlank(m, us)) return;
    if (this.waited(m) < 18) return;
    const calm = us.filter((u) => u.pinned < 0.35).length >= us.length * 0.6;
    this.edge = this.balance(m, us);
    if (this.lost(m) > this.menAtStart * 0.4 || (this.edge < 0.9 && this.waited(m) > 30)) return this.enter(m, 'closed');
    const quiet = this.threats.reduce((a, x) => a + (x.track ? x.weight : 0), 0) < 0.12;
    if (calm && (quiet || this.edge > 1.8)) return this.enter(m, 'look');
    if (this.waited(m) > m.style.patience * 2.6 * (1 - 0.4 * m.hurry)) this.enter(m, calm ? 'look' : 'closed');
  }
  /**
   * A known post close by, or beside the goal, is not left alone when we are clearly stronger. It would shoot into the back
   * of everyone who comes after.
   */
  private clearTheWay(m: Mind, us: Unit[], c: Course): boolean {
    const here = this.where(m);
    if (!here || this.shells || us.length < 3 || this.flanks >= 5 || seconds(m) - this.tried < 9) return false;
    const goal = m.t.centre(c.way[c.way.length - 1]!);
    const last = c.way.length - this.at < 38;
    const posts = m.beliefs.tracks.filter((x) => !x.beaten && x.sure > 0.45 && x.loose < 25 && x.guess !== 'tank' && x.guess !== 'mortar' && (dist(x.at, here) < 105 || (last && dist(x.at, goal) < 75)));
    if (posts.length === 0) return false;
    this.threats = posts.map((x) => ({ at: x.at, cell: m.t.index(x.at), weight: 0.5, track: x, kind: x.guess }));
    return this.balance(m, us) > 1.5 && this.tryFlank(m, us, true);
  }

  /**
   * A post that bars the way, known, close, and weaker than all who are near it: from now on nobody thinks of the way any more, only of him.
   * Only that one. Whoever stops for everybody he sees beside his way fights for half an hour in the first field, and never gets to the village.
   */
  private besiege(m: Mind, own: Unit[]): boolean {
    if (!this.softens || m.silent || this.shells || this.flanks >= 9 || seconds(m) < this.again) return false;
    const now = m.view.tick;
    const near = m.beliefs.tracks.filter((x) => !x.beaten && x.sure > 0.55 && x.level !== 'sound' && x.loose < 15 && x.strength > 0.2 && x.guess !== 'tank' && x.guess !== 'mortar' && x.guess !== 'gun' && this.threats.some((q) => q.track === x && q.weight > 0.05))
      .map((x) => ({ x, d: Math.min(...own.map((u) => dist(u.at, x.at))) })).filter((q) => q.d < 130 || (q.x.hot !== undefined && now - q.x.hot < 900 && q.d < 190))
      .sort((p, q) => p.d - (p.x.hot ? 30 : 0) - q.d + (q.x.hot ? 30 : 0));
    for (const { x } of near.slice(0, 3)) {
      const all = [...m.units.values()].filter((u) => own.includes(u) || dist(u.at, x.at) < 200);
      const siege = Siege.begin(m, all, x);
      if (!siege) continue;
      this.flank = siege;
      this.flanks++;
      this.count(own);
      this.enter(m, 'flank');
      this.want = 'nothing';
      siege.think(m);
      return true;
    }
    this.again = seconds(m) + 6;
    return false;
  }

  /** Somebody known bars the way: take him out instead of waiting for him to go away. */
  private tryFlank(m: Mind, us: Unit[], now = false): boolean {
    if (this.shells || this.flanks >= 5 || (!now && this.waited(m) < 6) || seconds(m) - this.tried < 9 || !this.threats.some((x) => x.track && x.weight > 0.05)) return false;
    this.tried = seconds(m);
    const here = this.where(m);
    // Machine guns and others close by help to hold the post down.
    const near = [...m.units.values()].filter((u) => !us.includes(u) && here && dist(u.at, here) < 130 && !u.moving && u.kind === 'machineGun' && u.men > 0 && !u.broken);
    if (!here || this.balance(m, us) < 0.85) return false;
    this.flank = Flank.plan(m, [...us, ...near], here);
    if (!this.flank) return false;
    if (this.softened === this.at) this.flank.hot(m);
    this.flanks++;
    this.count(us);
    this.enter(m, 'flank');
    this.want = 'nothing';
    return true;
  }
  private around(m: Mind, us: Unit[]): void {
    const f = this.flank;
    if (!f) return this.enter(m, 'look');
    f.think(m);
    if (f.phase !== 'won' && f.phase !== 'lost') return;
    this.flank = null;
    this.spots.clear();
    if (f.phase === 'won') {
      m.notes.push('The post is taken');
      // Go on from where they stand now. A post that has been stormed is the best place to go on from, and nobody calls the squads back who have taken it.
      const inside = f instanceof Siege && us.some((u) => dist(u.at, f.at) < 28);
      if (inside) this.foot = { at: { ...f.at }, sec: seconds(m) };
      const here = inside ? f.at : this.where(m);
      if (here && this.course) this.at = Math.max(this.at, this.course.way.reduce((a, c, k) => (dist(m.t.centre(c), here) < dist(m.t.centre(this.course!.way[a]!), here) ? k : a), 0));
      return this.enter(m, 'gather');
    }
    // The same thing again half a minute later would end the same way.
    this.tried = seconds(m) + 40;
    this.again = seconds(m) + 45;
    this.enter(m, this.lost(m) > this.menAtStart * 0.4 ? 'closed' : 'stuck');
  }

  /** Own guns that can fight here, compared with the enemies who fire at this group. Above 1 we are the stronger side. */
  balance(m: Mind, us: Unit[]): number {
    const here = this.where(m);
    if (!here) return 0;
    let own = 0;
    for (const u of m.units.values()) if (!u.broken && u.men > 0 && dist(u.at, here) < 170) own += WORTH[u.kind] * u.strength * (1 - 0.8 * u.pinned) * (us.includes(u) ? 1 : 0.6);
    let foe = 0;
    for (const x of this.threats) if (x.track) foe += (x.track.guess === 'machineGun' ? 1.6 : x.track.guess === 'tank' ? 3 : 1) * x.track.strength * x.track.sure * (1 - 0.8 * x.track.pinned) * (dist(x.at, here) < 260 ? 1.25 : 0.6);
    return own / Math.max(0.6, foe);
  }

  /** Spread the teams out in the cover around a point of the way. */
  private settle(m: Mind, us: Unit[], index: number, pace: OrderKind): void {
    const c = this.course!;
    const stop = c.way[index]!;
    const ahead = m.t.centre(c.way[Math.min(c.way.length - 1, index + 12)]!);
    const p = m.t.centre(stop);
    const facing = headingTo(p, dist(p, ahead) > 4 ? ahead : m.t.centre(c.way[c.way.length - 1]!));
    const missing = us.filter((u) => {
      const s = this.spots.get(u.id);
      // A place at the last stop is no place at this one, however near it is. Otherwise the plan walks on and the men stay behind.
      return s === undefined || this.stopOf.get(u.id) !== index || dist(m.t.centre(s), p) > 75;
    });
    for (const u of missing) this.stopOf.set(u.id, index);
    if (missing.length > 0) {
      const base = c.ahead[stop]!;
      const taken = [...this.spots].filter(([id, s]) => !missing.some((u) => u.id === id) && dist(m.t.centre(s), p) < 75).map(([, s]) => m.t.centre(s));
      const found = pickSpots(m.t, p, 48 + (seconds(m) - this.dodged < 30 ? 25 : 0), missing.length, (i, d) => {
        const front = base - c.ahead[i]!;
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
    for (const u of us) {
      // Under aimed fire behind a bank: stay there and shoot back. A better hedge is not worth a run across the open.
      if (this.phase === 'gather' && u.pinned > 0.4 && !u.moving && m.t.cover[m.t.index(u.at)]! > 0.5 && dist(u.at, m.t.centre(this.spots.get(u.id)!)) > 15) {
        m.desk.hold(u, facing);
        continue;
      }
      // Nor is a tidier line.
      if (this.phase === 'gather' && !u.moving && this.stays(m, u, this.spots.get(u.id)!)) {
        m.desk.hold(u, facing);
        continue;
      }
      // A few steps beside the place they were given is good enough.
      const off = dist(u.at, m.t.centre(this.spots.get(u.id)!));
      if (!u.moving && m.desk.job(u.id)?.to === null && off < 15) continue;
      // Between two bounds nobody gets up for twenty metres when he lies well already. It looks nervous, and it shows them where we are.
      if (!u.moving && this.phase !== 'lead' && this.phase !== 'trail' && off < 24 && m.t.cover[m.t.index(u.at)]! > 0.45) continue;
      m.desk.go(u, this.spots.get(u.id)!, pace, carefully(m), facing);
    }
  }

  /** Too dangerous to go there now. Asked again after some seconds. */
  private stays(m: Mind, u: Unit, cell: number): boolean {
    const old = this.asked.get(u.id);
    if (old && old.cell === cell && seconds(m) - old.at < 6) return old.stays;
    const stays = !dares(m, u, cell);
    this.asked.set(u.id, { cell, at: seconds(m), stays });
    return stays;
  }

  /** The next good cover along the way, 20 to 90 metres on. If there is none, further. */
  private nextStop(m: Mind, c: Course): number {
    const last = c.way.length - 1;
    if (last - this.at <= 12) return last;
    let best = -1;
    let top = -Infinity;
    let shelter = 0;
    // Where nobody can see them yet they take longer strides.
    let quiet = 0;
    while (quiet < 42 && this.at + quiet < last && m.beliefs.known[c.way[this.at + quiet]!]! + m.beliefs.guess[c.way[this.at + quiet]!]! < 0.05) quiet++;
    // Behind scouts who are still on their feet a whole field at a time.
    const stride = clamp(quiet, 14, this.led ? 40 : 26);
    for (let k = this.at + 5; k <= Math.min(last, this.at + 52); k++) {
      const q = this.shelter(m, c.way[k]!);
      const ahead = k - this.at;
      shelter = Math.max(shelter, q);
      const v = q + Math.min(ahead, stride) * 0.035 - Math.max(0, ahead - stride - 2) * 0.05;
      if (v > top) {
        top = v;
        best = k;
      }
      if (ahead >= stride + 9 && top > 0.75) break;
    }
    // A bare slope has no good places to stop. Every halt on it is one more salvo, so they cross it in one go.
    if (shelter < 0.3) return Math.min(last, this.at + 50);
    return last - best < 6 ? last : best;
  }
  /** Good cover, or simply out of everybody's sight. Who only waits has no business in a hedge that somebody watches. */
  private refuge(m: Mind, i: number): number {
    const seen = m.beliefs.known[i]! + m.beliefs.guess[i]! * 0.6;
    return Math.max(m.t.cover[i]! + 0.35 * m.t.hide[i]!, seen < 0.04 ? 0.7 : 0) - clamp(m.beliefs.danger(i) + 0.95 * m.beliefs.known[i]!, 0, 1.4) - 0.4 * m.ground.watched[i]!;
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
