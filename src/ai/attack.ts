import type { Place, Vec2 } from '../shared/index.ts';
import { dist, headingTo } from '../shared/index.ts';
import type { Unit } from './forces.ts';
import { WORTH, isInfantry, isRear } from './forces.ts';
import type { Mind } from './mind.ts';
import { carefully, legRisk, pickSpots, seconds, threatsTo } from './mind.ts';
import type { Course } from './mover.ts';
import { Mover } from './mover.ts';
import { spread, trace } from './paths.ts';
import { open } from './sites.ts';
import { Support } from './support.ts';
import type { Interest } from './support.ts';
import { CELL } from './terrain.ts';

/** Works out several ways to the goal, one per call, so that the game never stutters while the commander thinks. */
class Planner {
  readonly goal: Place;
  readonly why: string;
  private readonly from: Vec2;
  private readonly count: number;
  private readonly used: Float32Array;
  private readonly found: Course[] = [];

  constructor(m: Mind, goal: Place, from: Vec2, why: string, count = 6) {
    this.goal = goal;
    this.from = from;
    this.why = why;
    this.count = count;
    this.used = new Float32Array(m.t.size);
  }
  /** Returns the courses when all are done. */
  step(m: Mind): Course[] | null {
    const { t, beliefs: b } = m;
    const n = this.found.length;
    const price = carefully(m, 0.6 + 0.3 * (n % 3));
    const field = spread(t, [open(t, this.goal.at)], (i) => price(i) * (1 + this.used[i]!));
    const back = trace(field, open(t, this.from));
    if (!back) return this.found.length > 0 ? this.rank(m) : [];
    const way = back.reverse();
    way.forEach((c, k) => {
      if (k % 3 !== 0 || k * CELL < 35 || (way.length - k) * CELL < 45) return;
      t.around(t.centre(c), 52, (i, d) => {
        this.used[i] = Math.max(this.used[i]!, 1.8 * (1 - d / 70));
      });
    });
    let time = 0;
    for (const c of way) time += CELL * Math.min(8, t.walk[c]!);
    const risk = legRisk(m, way, 1.4);
    let enemies = 0;
    const seen = new Set<number>();
    for (let k = 0; k < way.length - 8; k += 4) {
      t.around(t.centre(way[k]!), 40, (i) => {
        const s = b.square(t.centre(i));
        if (!seen.has(s)) {
          seen.add(s);
          enemies += b.unseen[s]!;
        }
      });
    }
    for (const tr of b.tracks) if (!tr.beaten && way.some((c) => dist(t.centre(c), tr.at) < 45)) enemies += tr.sure;
    this.found.push({ id: n, way, field, risk, time, enemies, score: 0, words: '' });
    return this.found.length >= this.count ? this.rank(m) : null;
  }
  private rank(m: Mind): Course[] {
    for (const c of this.found) {
      c.score = -c.risk / (9 * m.style.risk) - c.time / 420 - c.enemies * 0.35 + m.rng.range(-1, 1) * m.style.whim * 1.2;
      const mid = m.t.centre(c.way[c.way.length >> 1]!);
      const line = headingTo(this.from, this.goal.at);
      const off = (mid.x - this.from.x) * Math.cos(line) - (mid.y - this.from.y) * Math.sin(line);
      c.words = `${off < -35 ? 'left' : off > 35 ? 'right' : 'centre'}, danger ${c.risk.toFixed(0)}, ${Math.round(c.time / 60)} min`;
    }
    return this.found.sort((a, b) => b.score - a.score);
  }
}

/** Attack: look first, pin in front, go around with the main body, keep a reserve, stop what fails. */
export class Attack {
  stage: 'plan' | 'scout' | 'advance' | 'hold' | 'done' = 'plan';
  main = new Mover('Main body', []);
  pin = new Mover('Pinning group', []);
  reserve = new Mover('Reserve', []);
  scouts = new Mover('Scouts', []);
  /** Machine guns, tanks, snipers. */
  base: string[] = [];
  goal: Place;
  failures = 0;
  plan = 'Looking at the map';
  private planner: Planner | null = null;
  private stageSince = 0;
  private readonly support = new Support();
  private known = new Set<string>();
  private lastFire = 0;
  private lastPlan = 0;
  private held = 0;
  private grouped = false;

  constructor(m: Mind) {
    this.goal = m.ground.places[0]!;
  }

  private group(m: Mind): void {
    const all = [...m.units.values()].filter((u) => u.men > 0 && !u.broken);
    const foot = all.filter((u) => isInfantry(u.kind) || u.kind === 'platoonHq');
    const rifles = foot.filter((u) => u.kind !== 'scout' && u.kind !== 'platoonHq');
    const heads = foot.filter((u) => u.kind === 'platoonHq');
    let scouts = foot.filter((u) => u.kind === 'scout');
    if (scouts.length === 0 && rifles.length >= 4) scouts = [rifles.shift()!];
    // Teams that stand next to each other fight together.
    const mid = this.goal.at;
    const line = headingTo(all[0]?.at ?? mid, mid);
    const side = (u: Unit) => u.at.x * Math.cos(line) - u.at.y * Math.sin(line);
    rifles.sort((a, b) => side(a) - side(b) || a.id.localeCompare(b.id));
    const n = rifles.length;
    const back = n >= 4 ? Math.max(1, Math.round(n * m.style.reserve)) : 0;
    const hold = n - back >= 4 ? Math.max(1, Math.round(n * 0.25)) : 0;
    if (m.rng.chance(0.5)) rifles.reverse();
    this.pin.teams = rifles.slice(0, hold).map((u) => u.id);
    this.reserve.teams = rifles.slice(hold, hold + back).map((u) => u.id);
    this.main.teams = rifles.slice(hold + back).map((u) => u.id);
    if (heads[0]) this.main.teams.push(heads[0].id);
    if (heads[1]) (back > 0 ? this.reserve : this.main).teams.push(heads[1].id);
    for (const h of heads.slice(2)) this.pin.teams.push(h.id);
    this.scouts.teams = scouts.map((u) => u.id);
    this.scouts.sneaking = true;
    this.base = all.filter((u) => !foot.includes(u) && !isRear(u.kind)).map((u) => u.id);
    this.grouped = true;
  }

  private to(m: Mind, stage: Attack['stage']): void {
    this.stage = stage;
    this.stageSince = seconds(m);
  }

  think(m: Mind): void {
    if (!this.grouped) this.group(m);
    // Reinforcements join the reserve.
    for (const u of m.units.values()) {
      const all = [this.main, this.pin, this.reserve, this.scouts].flatMap((g) => g.teams).concat(this.base);
      if (all.includes(u.id) || u.men === 0 || isRear(u.kind)) continue;
      if (isInfantry(u.kind) || u.kind === 'platoonHq') this.reserve.teams.push(u.id);
      else this.base.push(u.id);
    }
    if (this.planner) {
      const done = this.planner.step(m);
      if (!done) return this.keepFiring(m);
      this.decide(m, done);
      this.planner = null;
      this.lastPlan = seconds(m);
    } else if (this.stage === 'plan') {
      this.replan(m, 'First plan');
      return;
    }
    if (this.stage === 'scout') this.scouting(m);
    if (this.stage === 'advance') this.advance(m);
    if (this.stage === 'hold') this.consolidate(m);
    this.keepFiring(m);
  }

  private replan(m: Mind, why: string): void {
    const at = this.main.where(m) ?? this.reserve.where(m) ?? m.units.values().next().value!.at;
    this.planner = new Planner(m, this.goal, at, why);
    m.notes.push(why);
  }

  private decide(m: Mind, courses: Course[]): void {
    const best = courses[0];
    if (!best) return;
    this.main.follow(m, best);
    // The pinning group shows itself on another way, best where the enemy expects the attack.
    const mid = (c: Course) => m.t.centre(c.way[c.way.length >> 1]!);
    const second = courses.slice(1).filter((c) => dist(mid(c), mid(best)) > 45).sort((a, b) => a.time - b.time)[0] ?? courses[1] ?? best;
    if (this.pin.teams.length > 0) {
      this.followOwn(m, this.pin, second);
      // After a failure they stay in contact where they are instead of marching around.
      if (this.failures > 0) this.pin.haltAt = this.pin.at;
    }
    this.scouts.follow(m, best);
    this.reserve.follow(m, best);
    this.plan = `Main body ${best.words}${this.pin.teams.length > 0 ? `; pin ${second.words.split(',')[0]}` : ''}`;
    for (const tr of m.beliefs.tracks) this.known.add(tr.id);
    if (this.stage === 'plan') this.to(m, 'scout');
    else if (this.stage !== 'scout') this.to(m, 'advance');
  }
  /** The same course, but starting from where this group stands. */
  private followOwn(m: Mind, g: Mover, c: Course): void {
    const here = g.where(m);
    if (!here) return;
    const own = trace(c.field, open(m.t, here));
    g.follow(m, own ? { ...c, way: own.reverse() } : c);
  }

  private scouting(m: Mind): void {
    const s = this.scouts;
    const passed = seconds(m) - this.stageSince;
    const news = m.beliefs.tracks.filter((x) => !this.known.has(x.id) && x.sure > 0.5).length;
    const out = s.units(m).length === 0;
    if (!out) {
      s.think(m);
      if (s.phase === 'closed') s.haltAt = s.at;
    }
    if (news > 0 && passed > 15) {
      // The scouts have done their work: think again with what they found, before the main body is committed.
      this.to(m, 'advance');
      return this.replan(m, 'The scouts found something');
    }
    if (out || passed > m.style.scouting || s.at > s.course!.way.length * 0.6) this.to(m, 'advance');
    // The pinning group and the guns use the time to get into position.
    this.hold(m, this.pin);
  }

  /** Forward to the last cover before it gets hot, then stay there and shoot. */
  private hold(m: Mind, g: Mover): void {
    if (g.units(m).length === 0 || !g.course) return;
    if (g.phase === 'look' && g.want !== 'nothing') g.haltAt = g.at;
    if (g.phase === 'closed' || g.phase === 'stuck') g.haltAt = g.at;
    g.think(m);
  }

  private advance(m: Mind): void {
    const { main, reserve, pin, scouts } = this;
    const now = seconds(m);
    this.hold(m, pin);
    if (scouts.units(m).length > 0 && scouts.course) {
      // Scouts stay ahead of the main body, never far behind it and never alone at the goal.
      scouts.haltAt = Math.min(scouts.course.way.length - 14, main.at + 40);
      if (scouts.phase !== 'closed' && scouts.phase !== 'stuck') scouts.think(m);
    }
    if (reserve.course && reserve.units(m).length > 0) {
      reserve.haltAt = Math.max(0, main.at - 18);
      if (reserve.phase === 'closed') reserve.follow(m, reserve.course);
      reserve.think(m);
    }
    const alive = main.units(m).length;
    if (alive > 0) main.think(m);
    if (main.phase === 'arrived') return this.to(m, 'hold');
    if (alive === 0 || main.phase === 'closed' || (main.phase === 'stuck' && main.waited(m) > 30)) return this.failed(m);
    // Something new in the way, found before the run: is there a better way now?
    const fresh = m.beliefs.tracks.filter((x) => !this.known.has(x.id) && x.sure > 0.6);
    if (fresh.length > 0 && main.free && now - this.lastPlan > 40 && !this.planner) {
      for (const x of fresh) this.known.add(x.id);
      const rest = main.course!.way.slice(main.at);
      if (threatsTo(m, rest).some((x) => x.track && fresh.includes(x.track) && x.weight > 0.12)) this.replan(m, 'New enemy on the way');
    }
  }

  private failed(m: Mind): void {
    const { main, reserve, pin, scouts } = this;
    this.failures++;
    if (main.leg.length > 0 && main.phase !== 'closed') m.beliefs.markKilling(m.t.centre(main.leg[main.leg.length >> 1]!), 0.8);
    m.notes.push(`Attack stopped, number ${this.failures}`);
    if (this.failures > 3) {
      this.plan = 'No way through. Holding what we have';
      this.to(m, 'done');
      return;
    }
    // Those who are stuck keep the enemy busy. Fresh teams that stand together try somewhere else.
    const all = [main, reserve, pin, scouts].flatMap((g) => g.units(m));
    const fresh = all.filter((u) => u.pinned < 0.35 && !u.shaken && u.strength > 0.5);
    const waiting = reserve.units(m).filter((u) => fresh.includes(u));
    const seed = waiting[0] ?? fresh.sort((a, b) => this.company(fresh, b) - this.company(fresh, a) || a.id.localeCompare(b.id))[0];
    if (seed && fresh.length >= 2) {
      const next = fresh.filter((u) => dist(u.at, seed.at) < 130).sort((a, b) => dist(a.at, seed.at) - dist(b.at, seed.at));
      const spare = next.length >= 5 ? next.splice(next.length - 1) : [];
      this.main = new Mover('Main body', next.map((u) => u.id));
      this.reserve = new Mover('Reserve', spare.map((u) => u.id));
      this.pin = new Mover('Pinning group', all.filter((u) => !next.includes(u) && !spare.includes(u)).map((u) => u.id));
      this.scouts = new Mover('Scouts', []);
    }
    this.to(m, 'advance');
    this.replan(m, 'Trying another way');
  }
  private company(all: Unit[], u: Unit): number {
    return all.filter((o) => dist(o.at, u.at) < 130).length;
  }

  /** The goal is ours. Get into cover around it before they hit back, and bring up the rest. */
  private consolidate(m: Mind): void {
    const now = seconds(m);
    if (now - this.held < 30) return;
    this.held = now;
    const all = [this.main, this.pin, this.reserve, this.scouts].flatMap((g) => g.units(m));
    const next = m.ground.places.find((p) => p.value === this.goal.value && p.id !== this.goal.id
      && m.view.places.find((x) => x.id === p.id)?.holder !== m.view.side && m.beliefs.enemyNear(p.at, 60) > 0.4);
    if (next && now - this.stageSince > 60) {
      this.goal = next;
      this.main.teams = all.map((u) => u.id);
      this.pin.teams = [];
      this.reserve.teams = [];
      this.to(m, 'advance');
      return this.replan(m, `Next: ${next.name}`);
    }
    const danger = m.beliefs.weight() ?? { x: this.goal.at.x * 2 - this.main.leg.length, y: this.goal.at.y + 200 };
    const spots = pickSpots(m.t, this.goal.at, this.goal.radius + 20, all.length, (i, d) =>
      m.t.cover[i]! + 0.3 * m.t.hide[i]! - d * 0.008 - Math.min(1, m.beliefs.known[i]!) * 0.3, 15);
    const left = [...all];
    for (const cell of spots) {
      left.sort((a, b) => dist(a.at, m.t.centre(cell)) - dist(b.at, m.t.centre(cell)));
      const u = left.shift();
      if (u) m.desk.go(u, cell, dist(u.at, m.t.centre(cell)) > 60 ? 'move' : 'advance', carefully(m), headingTo(m.t.centre(cell), danger));
    }
    this.plan = `Holding ${this.goal.name}`;
  }

  /** Everything that shoots: machine guns and tanks find positions, targets are shared out, smoke is laid. */
  private keepFiring(m: Mind): void {
    const now = seconds(m);
    if (now - this.lastFire < 3) return;
    this.lastFire = now;
    const main = this.main;
    const course = main.course;
    if (!course) return;
    const ahead = course.way.slice(main.at, main.at + 45);
    const threats = threatsTo(m, main.leg.length > 0 && main.phase !== 'look' ? [...main.leg, ...ahead] : ahead);
    const crossing = main.phase === 'lead' || main.phase === 'trail' || main.phase === 'stuck' || main.want !== 'nothing';
    const interests: Interest[] = threats.map((x) => ({ at: x.at, cell: x.cell, w: x.track ? 1 : 0.5 }));
    for (const s of m.beliefs.suspects(6, 0.15)) interests.push({ at: s.at, cell: m.t.index(s.at), w: 0.25 });
    interests.push({ at: this.goal.at, cell: m.t.index(this.goal.at), w: 0.3 });
    interests.sort((a, b) => b.w - a.w);
    const front = course.field.cost[course.way[main.at]!]!;
    for (const id of this.base) {
      const u = m.units.get(id);
      if (!u || u.men === 0 || u.broken) continue;
      // Guns and tanks stay level with the infantry or behind it.
      if (!u.moving && !(m.desk.firing(u) && crossing)) this.support.place(m, u, interests, (i) => course.field.cost[i]! > front - (u.kind === 'vehicle' ? 5 : 20));
    }
    const targets = threats.map((x) => ({ at: x.at, cell: x.cell, w: x.weight + (x.track ? 0.3 : 0), sure: !!x.track }));
    for (const tr of m.beliefs.tracks) {
      if (!tr.beaten && tr.sure > 0.5 && tr.loose < 25 && !threats.some((x) => x.track === tr)) targets.push({ at: tr.at, cell: m.t.index(tr.at), w: 0.25, sure: true });
    }
    const shooters = [...this.base.map((id) => m.units.get(id)), ...this.pin.units(m), ...this.scouts.units(m), ...main.units(m)]
      .filter((u): u is Unit => !!u && u.men > 0 && !u.broken);
    // Fire at mere suspicions only pays while someone is about to cross.
    this.support.shootAt(m, shooters, crossing ? targets : targets.filter((x) => x.sure), crossing);
    this.support.mortars(m, crossing ? threats : threats.filter((x) => x.track));
    this.support.barrage(m, targets.map((x) => ({ at: x.at, w: x.w })));
    const needy = main.want !== 'nothing' ? main : null;
    if (needy && (needy.want === 'smoke' || needy.waited(m) > 25)) this.support.smoke(m, needy.leg, needy.threats, needy.units(m));
  }

  worth(m: Mind): number {
    let s = 0;
    for (const u of m.units.values()) s += u.broken ? 0 : WORTH[u.kind] * u.strength;
    return s;
  }
}
