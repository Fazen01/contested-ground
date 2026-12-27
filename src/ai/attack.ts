import type { Place, Vec2 } from '../shared/index.ts';
import { dist, headingTo } from '../shared/index.ts';
import { Escort } from './escort.ts';
import { FirePlan } from './fireplan.ts';
import { Flank } from './flank.ts';
import type { Unit } from './forces.ts';
import { WORTH, isInfantry, isRear } from './forces.ts';
import type { Mind } from './mind.ts';
import { CALM, carefully, minutes, pickSpots, seconds, threatsTo } from './mind.ts';
import type { Course } from './mover.ts';
import { Mover } from './mover.ts';
import { trace } from './paths.ts';
import { Planner, secondCourse } from './planner.ts';
import { Siege } from './siege.ts';
import { Ride } from './ride.ts';
import { visibility } from './light.ts';
import { open, startAreas } from './sites.ts';
import { Support } from './support.ts';
import type { Interest } from './support.ts';
import { CELL } from './terrain.ts';

/** The hours in which most defenders lie beside their weapons and sleep. */
function asleep(m: Mind): boolean {
  const hour = (((m.setup.startHour + m.view.tick / 36000) % 24) + 24) % 24;
  return (hour <= 9 || hour >= 22) && visibility(hour, 'clear', m.setup.map.season) < 200;
}

/** Attack: look first, pin in front, go around with the main body, keep a reserve, stop what fails. */
export class Attack {
  stage: 'plan' | 'scout' | 'advance' | 'hold' | 'done' = 'plan';
  main = new Mover('Main body', []);
  pin = new Mover('Pinning group', []);
  reserve = new Mover('Reserve', []);
  scouts = new Mover('Scouts', []);
  /** Those who start cut off from the others, on another side of the place. */
  sides: Mover[] = [];
  /** Machine guns, tanks, snipers. */
  base: string[] = [];
  goal: Place;
  failures = 0;
  plan = 'Looking at the map';
  private planner: Planner | null = null;
  private stageSince = 0;
  private readonly support = new Support();
  private readonly escort = new Escort();
  /** Teams that help the main body with one post, and where they belong. */
  private readonly lent = new Map<string, Mover>();
  private known = new Set<string>();
  private lastFire = 0;
  private lastPlan = 0;
  private held = 0;
  private grouped = false;
  private pressing = false;
  private loud = false;
  /** When they woke up. */
  private alarm = -1e9;
  /** Where the holding groups met the enemy: no further than that before the others press as well. */
  private stops = new Map<Mover, number>();
  private feinted = false;
  private readonly shells = new FirePlan();
  private mop: Flank | null = null;
  private ride: Ride | null = null;
  private riders: Mover | null = null;
  private mopped = 0;
  private readonly feints: boolean;

  constructor(m: Mind) {
    this.goal = m.ground.places[0]!;
    this.feints = m.style.id !== 'stubborn' && m.rng.fork('feint').chance(m.style.id === 'bold' ? 0.7 : 0.45);
  }

  /** Who does what, by where they stand: nobody marches across the front to take his place. */
  private group(m: Mind, best: Course, second: Course): void {
    const all = [...m.units.values()].filter((u) => u.men > 0 && !u.broken);
    const roles = shareOut(all.map((u) => ({ id: u.id, kind: u.kind, at: u.at })), m, best, second);
    this.main.teams = roles.main;
    this.main.softens = true;
    this.pin.teams = roles.pin;
    this.pin.busy = true;
    this.reserve.teams = roles.reserve;
    this.scouts.teams = roles.scouts;
    this.scouts.sneaking = true;
    this.base = roles.base;
    this.ride = Ride.plan(m, all);
    if (this.ride) {
      const out = [...this.ride.teams, ...this.ride.tanks];
      for (const g of [this.main, this.pin, this.reserve, this.scouts]) g.teams = g.teams.filter((id) => !out.includes(id));
      this.base = this.base.filter((id) => !out.includes(id));
    }
    this.apart(m);
    this.grouped = true;
  }

  /**
   * Men who start on another side of the village are too few to win there. They come up quietly to their last cover, shoot from
   * there, and go in when the main body does.
   */
  private apart(m: Mind): void {
    const areas = startAreas(m.t, 'attacker').map((a) => new Set(a));
    if (areas.length < 2) return;
    const home = (id: string): number => {
      const u = m.units.get(id);
      return u ? areas.findIndex((a) => a.has(m.t.index(u.at))) : -1;
    };
    const votes = areas.map((_, i) => this.main.teams.filter((id) => home(id) === i).length);
    const base = votes.indexOf(Math.max(...votes));
    areas.forEach((_, i) => {
      if (i === base) return;
      const here = [this.main, this.pin, this.reserve, this.scouts].flatMap((g) => g.teams).filter((id) => home(id) === i);
      if (here.length === 0) return;
      for (const g of [this.main, this.pin, this.reserve, this.scouts]) g.teams = g.teams.filter((id) => !here.includes(id));
      this.sides.push(new Mover('The others', here));
    });
  }
  /** Teams on their last way to a post, whom nobody calls back any more. */
  get closing(): string[] {
    return [...this.groups.map((g) => g.flank), this.mop].flatMap((f) => (f && (f.phase === 'around' || f.phase === 'storm') ? f.flankers : []));
  }
  private get groups(): Mover[] {
    return [this.main, this.pin, this.reserve, this.scouts, ...this.sides];
  }

  private to(m: Mind, stage: Attack['stage']): void {
    this.stage = stage;
    this.stageSince = seconds(m);
  }

  /** The first shot of the night, theirs or ours, ends the silence for good. */
  private listen(m: Mind): void {
    if (this.loud) return;
    // Before dawn most of them sleep. In fog or in the first dark of the evening nobody does, and whoever runs at them runs into their guns.
    this.loud = m.t.sight > 160 || !asleep(m) || [...m.units.values()].some((u) => u.pinned > 0.12 || u.strength < 0.999 || u.view.order === 'fire');
    if (this.loud && m.silent) {
      m.notes.push('They are awake now');
      const here = this.main.where(m);
      // They are still looking for their boots. That minute is all a night attack has.
      if (here && this.stage === 'advance' && dist(here, this.goal.at) < 260) {
        const near = this.reserve.units(m).filter((u) => dist(u.at, here) < 90).map((u) => u.id);
        this.reserve.teams = this.reserve.teams.filter((id) => !near.includes(id));
        if (near.length > 0) this.main.reinforce(m, near);
        this.alarm = seconds(m);
      }
    }
    m.silent = !this.loud;
  }

  think(m: Mind): void {
    this.listen(m);
    // Reinforcements join the reserve.
    for (const u of this.grouped ? m.units.values() : []) {
      const all = this.groups.flatMap((g) => g.teams).concat(this.base, this.ride?.teams ?? [], this.ride?.tanks ?? []);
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
    this.riding(m);
    this.keepFiring(m);
  }

  private riding(m: Mind): void {
    const r = this.ride;
    const c = this.main.course;
    if (!r || !c) return;
    r.think(m, this.main);
    if (r.phase !== 'done') return;
    this.ride = null;
    this.base.push(...r.tanks);
    // On their feet, and straight on with the main body.
    this.riders = new Mover('The riders', r.teams);
    this.sides.push(this.riders);
    this.followOwn(m, this.riders, c);
  }

  private replan(m: Mind, why: string): void {
    const here = this.main.where(m) ?? this.reserve.where(m);
    const all = [...m.units.values()].filter((u) => u.men > 0 && !u.broken);
    const foot = all.filter((u) => isInfantry(u.kind));
    // The way begins where most of them stand, not where two teams wait on the other side of the village.
    const areas = startAreas(m.t, 'attacker').map((a) => new Set(a)).map((a) => foot.filter((u) => a.has(m.t.index(u.at))));
    const most = areas.reduce((a, b) => (b.length > a.length ? b : a), foot.length > 0 ? [] : all);
    const taken = this.main.foot && seconds(m) - this.main.foot.sec < 150 ? this.main.foot.at : null;
    this.planner = new Planner(m, this.goal, taken ? [taken] : here ? [here] : (most.length > 0 ? most : foot).map((u) => u.at), why, 6,
      // He lined them up for one plan. Marching across the whole front to start with another one is no plan at all.
      this.stage === 'plan' ? 0.15 : 1);
    m.notes.push(why);
  }

  private decide(m: Mind, courses: Course[]): void {
    const best = courses[0];
    if (!best) return;
    const second = secondCourse(m, courses);
    if (!this.grouped) this.group(m, best, second);
    this.main.follow(m, best);
    if (this.pin.teams.length > 0) {
      this.followOwn(m, this.pin, second);
      // After a failure they stay in contact where they are instead of marching around.
      if (this.failures > 0) this.pin.haltAt = this.pin.at;
    }
    this.scouts.follow(m, best);
    this.reserve.follow(m, best);
    for (const g of this.sides) if (!g.course) this.followOwn(m, g, best);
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
    // Half a field ahead is enough. After that every minute of waiting is lost at the end of the day.
    // And when the shooting has begun, nobody waits for scouts any more.
    const met = this.main.units(m).some((u) => u.pinned > 0.35 || u.strength < 0.85);
    if (out || met || passed > m.style.scouting || (passed > m.style.scouting * 0.35 && s.at >= 12) || s.at > s.course!.way.length * 0.6) this.to(m, 'advance');
    // The pinning group and the guns use the time to get into position.
    this.hold(m, this.pin);
    for (const g of this.sides) this.hold(m, g);
  }

  /** Forward to the last cover before it gets hot, then stay there and shoot. */
  private hold(m: Mind, g: Mover): void {
    if (g.units(m).length === 0 || !g.course) return;
    if (g === this.riders) {
      g.haltAt = Infinity;
      return g.think(m);
    }
    // Not alone in front: until the main body comes up they stay about level with it. Otherwise they fight the whole line by themselves.
    const c = this.main.course;
    if (c && !this.pressing && this.main.units(m).length > 0 && this.failures === 0) {
      const far = c.ahead[c.way[Math.min(this.main.next > this.main.at ? this.main.next : this.main.at, c.way.length - 1)]!]!;
      const way = g.course.way;
      let k = g.at;
      // Those on another side of the village stay hidden until the main body is as close as they are. The pinning group used to go a hundred metres ahead, two squads alone, and lost a quarter of all who fell.
      const least = this.sides.includes(g) ? far - 20 : far - 5;
      while (k < way.length - 1 && g.course.ahead[way[k]!]! > least) k++;
      if (g.next <= g.at || k >= g.next) g.haltAt = Math.max(g.at, k);
      if (this.stops.has(g)) g.haltAt = Math.min(g.haltAt, this.stops.get(g)!);
    }
    if (g.phase === 'look' && g.want !== 'nothing' && !this.pressing) this.stops.set(g, (g.haltAt = g.at));
    if (g.phase === 'closed' || g.phase === 'stuck') this.stops.set(g, (g.haltAt = g.at));
    g.haltAt = Math.min(g.haltAt, this.shells.limit(m, g));
    // One column in the dark is hard enough to keep quiet. The others wait where they are for the first shot.
    if (m.silent) g.haltAt = g.at;
    g.think(m);
  }

  /** Is there enough of the day left for the way that remains, and for the fight at its end? */
  private clock(m: Mind): void {
    const c = this.main.course;
    if (!c) return;
    const here = c.way[Math.min(this.main.at, c.way.length - 1)]!;
    let way = 0;
    for (let k = this.main.at; k < c.way.length; k++) way += (CELL * Math.min(6, m.t.walk[c.way[k]!]!)) / 60;
    const need = way * 1.9 + (m.ground.toGoal.cost[here]! > 40 ? 5 : 2);
    const left = m.setup.minutes - minutes(m);
    m.hurry = Math.max(0, Math.min(1, (need - left) / 7 + 0.15));
    // The fog begins to lift: in three minutes they see everybody who is still in the open. Whoever is close goes now.
    const mist = m.view.mist;
    if (mist !== undefined && mist < 0.97 && mist > 0.25 && dist(m.t.centre(here), this.goal.at) < 230) m.hurry = Math.max(m.hurry, 0.85);
  }

  private advance(m: Mind): void {
    const { main, reserve, pin, scouts } = this;
    const now = seconds(m);
    this.clock(m);
    // Close to the goal everybody presses at the same time, so that the defenders cannot turn all their guns one way.
    const near = main.course !== null && main.at > main.course.way.length * 0.6 && main.course.way.length - main.at < 45;
    if (near && !this.pressing && pin.course && pin.units(m).length > 0 && pin.units(m).every((u) => u.pinned < 0.4)) {
      this.pressing = true;
      this.stops.clear();
      pin.busy = false;
      pin.haltAt = Infinity;
      if (pin.phase === 'closed' || pin.phase === 'stuck') pin.follow(m, pin.course);
      m.notes.push('The pinning group attacks as well');
    }
    if (!near) this.pressing = false;
    if (!m.silent) this.shells.think(m, main);
    main.haltAt = this.shells.limit(m, main);
    for (const g of this.groups) g.shells = this.shells.active;
    this.hold(m, pin);
    for (const g of this.sides) {
      if (this.pressing) g.haltAt = Infinity;
      this.hold(m, g);
    }
    if (scouts.units(m).length > 0 && scouts.course) {
      // Scouts stay ahead of the main body, never far behind it and never alone at the goal.
      scouts.haltAt = Math.min(scouts.course.way.length - 14, main.at + (m.silent ? 12 : 40), this.shells.limit(m, scouts));
      if (scouts.phase !== 'closed' && scouts.phase !== 'stuck') scouts.think(m);
    }
    // Their work is done when the others have come up, or when they are stopped. Two teams that lie beside the fight and do nothing are missed in it.
    const front = main.where(m);
    const back = scouts.where(m);
    if (!m.silent && front && back && scouts.teams.length > 0 && dist(front, back) < 110 && (scouts.phase === 'closed' || scouts.phase === 'stuck' || main.phase === 'stuck' || main.phase === 'flank')) {
      main.reinforce(m, scouts.teams);
      scouts.teams = [];
    }
    if (reserve.course && reserve.units(m).length > 0) {
      // In the dark the reserve goes in with the others.
      reserve.haltAt = Math.min(near || m.silent ? main.at : Math.max(0, main.at - 14), this.shells.limit(m, reserve));
      if (reserve.phase === 'closed') reserve.follow(m, reserve.course);
      reserve.think(m);
    }
    if (now - this.alarm < 40 && main.phase !== 'flank') main.strike(m);
    const alive = main.units(m).length;
    // The main body does not overtake its scouts, but it does not wait for ever either.
    const led = scouts.units(m).length > 0 && scouts.course && (scouts.phase === 'lead' || scouts.phase === 'trail' || scouts.phase === 'look' || scouts.phase === 'gather');
    const wait = led && main.phase === 'look' && scouts.at < main.at + 10 && main.at < scouts.haltAt - 10 && main.waited(m) < 45;
    main.led = !!led && scouts.at > main.at + 6;
    if (alive > 0 && !wait) main.think(m);
    this.converge(m);
    if (this.commit(m, near)) return;
    if (main.phase === 'arrived') return this.to(m, 'hold');
    if (alive === 0 || main.phase === 'closed' || (main.phase === 'stuck' && main.waited(m) > 200)) return this.failed(m);
    // A post beside the way has been taken: the way goes on from there.
    const foot = main.foot;
    if (foot && main.free && !this.planner && now - foot.sec < 60 && this.lastPlan < foot.sec && !main.course!.way.slice(main.at).some((c) => dist(m.t.centre(c), foot.at) < 40)) return this.replan(m, 'Trying another way');
    // Something new in the way, found before the run: is there a better way now?
    const fresh = m.beliefs.tracks.filter((x) => !this.known.has(x.id) && x.sure > 0.6);
    if (fresh.length > 0 && main.free && now - this.lastPlan > 40 && !this.planner) {
      for (const x of fresh) this.known.add(x.id);
      const rest = main.course!.way.slice(main.at);
      if (threatsTo(m, rest).some((x) => x.track && fresh.includes(x.track) && x.weight > 0.12)) this.replan(m, 'New enemy on the way');
    }
  }

  /** The main body has a post in front of it, and everybody near it takes part. Whoever does belongs to the main body from now on. */
  private converge(m: Mind): void {
    const f = this.main.flank;
    if (!(f instanceof Siege)) {
      // He is dead or it did not work: everybody back to his own platoon and his own way.
      for (const [id, g] of this.lent) {
        if (!this.main.teams.includes(id) || g.teams.length === 0 || !this.groups.includes(g)) continue;
        this.main.teams = this.main.teams.filter((x) => x !== id);
        g.reinforce(m, [id]);
      }
      this.lent.clear();
      return;
    }
    for (const g of [this.scouts, this.reserve, this.pin, ...this.sides]) {
      const ids = g.teams.filter((id) => f.fixers.includes(id) || f.flankers.includes(id));
      if (ids.length === 0) continue;
      g.teams = g.teams.filter((id) => !ids.includes(id));
      if (g !== this.reserve) for (const id of ids) this.lent.set(id, g);
      this.main.reinforce(m, ids);
    }
  }

  /**
   * The reserve goes in where the main body is about to win or needs a last push, not where the attack is already dead.
   * Returns true when it has just been sent.
   */
  private commit(m: Mind, near: boolean): boolean {
    const { main, reserve } = this;
    const fresh = reserve.units(m).filter((u) => u.pinned < 0.5);
    const a = main.where(m);
    const b = reserve.where(m);
    if (fresh.length === 0 || !a || !b || dist(a, b) > 170) return false;
    const held = (main.phase === 'stuck' && main.waited(m) > 20 && main.edge > 0.5 && main.edge < 1.8) || (main.phase === 'closed' && main.edge > 0.6);
    if (!held && !(near && main.phase === 'look' && dist(a, b) < 110)) return false;
    main.reinforce(m, reserve.teams);
    reserve.teams = [];
    m.notes.push(near ? 'The reserve joins the last push' : 'The reserve goes in');
    return true;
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
      this.main.softens = true;
      this.reserve = new Mover('Reserve', spare.map((u) => u.id));
      this.pin = new Mover('Pinning group', all.filter((u) => !next.includes(u) && !spare.includes(u)).map((u) => u.id));
      this.pin.busy = true;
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
    // The place is not ours while somebody in it still shoots.
    if (this.mop) {
      this.mop.think(m);
      if (this.mop.phase === 'won' || this.mop.phase === 'lost') this.mop = null;
      return;
    }
    if (now - this.mopped > 12) {
      this.mopped = now;
      const left = m.beliefs.tracks.filter((x) => !x.beaten && x.sure > 0.4 && x.guess !== 'tank' && dist(x.at, this.goal.at) < this.goal.radius + 65);
      const men = this.groups.flatMap((g) => g.units(m)).filter((u) => dist(u.at, this.goal.at) < 170);
      if (left.length > 0 && men.length >= 3 && (this.mop = Flank.plan(m, men, this.goal.at))) return;
    }
    if (now - this.held < 30) return;
    this.held = now;
    const all = this.groups.flatMap((g) => g.units(m));
    const next = m.ground.places.find((p) => p.value === this.goal.value && p.id !== this.goal.id
      && m.view.places.find((x) => x.id === p.id)?.holder !== m.view.side && m.beliefs.enemyNear(p.at, 60) > 0.4);
    if (next && now - this.stageSince > 60) {
      this.goal = next;
      this.main.teams = all.map((u) => u.id);
      this.sides = [];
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
    // Where both sides begin in sight of each other nobody opens up in the first moments. Whoever plays against him must be able to look around first.
    if (now < CALM && ![...m.units.values()].some((u) => u.pinned > 0.12 || u.strength < 0.999)) {
      if (now < 3) for (const u of m.units.values()) if (u.kind !== 'mortar' && u.men > 0) m.desk.hold(u, headingTo(u.at, this.goal.at), 45);
      return;
    }
    this.lastFire = now;
    const main = this.main;
    const course = main.course;
    if (!course) return;
    const ahead = course.way.slice(main.at, main.at + 45);
    const threats = threatsTo(m, main.leg.length > 0 && main.phase !== 'look' ? [...main.leg, ...ahead] : ahead);
    // Whoever is busy with one post gets no other targets.
    const busy = new Set([...this.groups.map((g) => g.flank), this.mop].flatMap((f) => (f ? [...f.fixers, ...f.flankers] : [])));
    const crossing = main.phase === 'lead' || main.phase === 'trail' || main.phase === 'stuck' || main.want !== 'nothing';
    const interests: Interest[] = threats.map((x) => ({ at: x.at, cell: x.cell, w: x.track ? 1 : 0.5 }));
    for (const s of m.beliefs.suspects(6, 0.15)) interests.push({ at: s.at, cell: m.t.index(s.at), w: 0.25 });
    interests.push({ at: this.goal.at, cell: m.t.index(this.goal.at), w: 0.3 });
    interests.sort((a, b) => b.w - a.w);
    const front = course.ahead[course.way[main.at]!]!;
    // One machine gun with those who pin, the others with the main body.
    const guns = this.base.filter((id) => m.units.get(id)?.kind === 'machineGun' && m.units.get(id)!.men > 0);
    const pinned = this.pin.units(m).length > 0 && this.pin.course !== null && guns.length > 1 ? 1 : 0;
    this.pin.guns = guns.slice(guns.length - pinned);
    main.guns = guns.slice(0, guns.length - pinned);
    for (const id of this.base) {
      const u = m.units.get(id);
      if (!u || u.men === 0 || u.broken || busy.has(id)) continue;
      // An engine wakes everybody within a hundred and sixty metres.
      if (m.silent && u.kind === 'vehicle') continue;
      if (u.kind === 'antiTank' && this.support.hunt(m, u)) continue;
      if (u.kind === 'vehicle' && this.stage !== 'hold') continue;
      const company = this.stage === 'advance' ? this.groups.find((g) => g.guns.includes(id) && g.units(m).length > 0) : undefined;
      if (company) {
        this.support.cover(m, u, company);
        continue;
      }
      // Guns and tanks stay level with the infantry or behind it.
      if (!u.moving && !(m.desk.firing(u) && crossing)) this.support.place(m, u, interests, (i) => course.ahead[i]! > front - (u.kind === 'vehicle' ? 5 : 20), this.stage === 'scout' ? null : main.where(m));
    }
    const tanks = this.base.map((id) => m.units.get(id)).filter((u): u is Unit => u?.kind === 'vehicle');
    if (tanks.length > 0 && this.stage === 'advance') this.support.breach(m, course.way.slice(0, main.at + 1), tanks);
    main.tanks = tanks.filter((u) => this.escort.coming(m, u)).map((u) => u.id);
    if (m.silent) return;
    // Our own men may have got there in the meantime.
    const men = [...m.units.values()].filter((u) => u.men > 0);
    const marks = main.firing.filter((x) => x.id || men.every((u) => dist(u.at, x.at) > 32));
    const targets: { at: Vec2; cell: number; w: number; sure: boolean; id?: string }[] = threats.map((x) => ({ at: x.at, cell: x.cell, w: x.weight + (x.track ? 0.3 : 0), sure: !!x.track, ...(x.track ? { id: x.track.id } : {}) }));
    for (const tr of m.beliefs.tracks) {
      if (!tr.beaten && tr.sure > 0.5 && tr.loose < 25 && !threats.some((x) => x.track === tr)) targets.push({ at: tr.at, cell: m.t.index(tr.at), w: 0.25, sure: true, id: tr.id });
    }
    // The hedge that is being softened: spread over all the places in it, and more important than what is only suspected elsewhere.
    for (const x of marks) if (!x.id || !targets.some((q) => q.id === x.id)) targets.push({ at: x.at, cell: x.cell, w: Math.max(0.6, x.w), sure: false, ...(x.id ? { id: x.id } : {}) });
    if (this.stage !== 'hold') {
      const prey = targets.filter((x) => x.sure).map((x) => ({ at: x.at, cell: x.cell, w: 0.5 + x.w, ...(x.id ? { id: x.id } : {}) }));
      for (const x of marks) if (!prey.some((q) => dist(q.at, x.at) < 14)) prey.push({ at: x.at, cell: x.cell, w: Math.max(0.6, x.w), ...(x.id ? { id: x.id } : {}) });
      for (const x of main.marks) if (main.softening >= 0 && !prey.some((q) => dist(q.at, x.at) < 14)) prey.push({ at: x.at, cell: x.cell, w: Math.max(0.6, x.w) });
      for (const x of interests) if (x.w < 1 && !prey.some((q) => dist(q.at, x.at) < 25)) prey.push({ at: x.at, cell: x.cell, w: x.w * 0.35 });
      const taken = new Map<string, number>();
      for (const u of tanks) if (u.men > 0 && !u.broken) this.escort.think(m, u, main, prey.sort((a, b) => b.w - a.w), taken);
    }
    const shooters = [...this.base.filter((id) => this.stage === 'hold' || m.units.get(id)?.kind !== 'vehicle').map((id) => m.units.get(id)), ...this.pin.units(m), ...this.scouts.units(m), ...main.units(m), ...this.sides.flatMap((g) => g.units(m))]
      .filter((u): u is Unit => !!u && u.men > 0 && !u.broken && !busy.has(u.id));
    // Fire at mere suspicions only pays while someone is about to cross.
    this.support.shootAt(m, shooters, crossing ? targets : targets.filter((x) => x.sure), crossing);
    // Two minutes of mortar on one post do more than an hour of rifles. The post that is about to be stormed comes first.
    const focus = [main, this.pin, ...this.sides].map((g) => g.flank).find((f) => f && f.wantsShells);
    const mark = main.phase === 'look' && main.softening >= 0 ? main.marks[0] : undefined;
    this.support.mortars(m, crossing ? threats : threats.filter((x) => x.track), undefined, focus ? { at: focus.at, id: focus.target } : mark ? { at: mark.at, ...(mark.id ? { id: mark.id } : {}) } : undefined);
    // The last mission belongs to the fire plan, until the day is nearly over.
    const missions = m.view.support.reduce((n, a) => n + (a.asset.kind === 'howitzerBattery' || a.asset.kind === 'mortarBattery' ? a.asset.missions : 0), 0);
    if (!this.shells.active && (missions > 1 || minutes(m) > m.setup.minutes * 0.7)) this.support.barrage(m, targets.map((x) => ({ at: x.at, w: x.w })));
    // An attacker lives from the dark. Light only over those who already shoot at him.
    if (main.phase === 'stuck' || main.phase === 'flank') this.support.flares(m, threats.filter((x) => x.track).map((x) => x.at));
    // Smoke where nobody comes makes them look the wrong way. Only worth it while the main body has not been seen.
    if (!this.feinted && this.feints && this.stage === 'advance' && main.at > course.way.length * 0.35 && this.pin.course && this.pin.units(m).length > 0) {
      this.feinted = true;
      const leg = this.pin.course.way.slice(this.pin.at, this.pin.at + 22);
      const eyes = threatsTo(m, leg);
      if (main.risk < 3 && eyes.length > 0 && this.support.smoke(m, leg, eyes, this.pin.units(m))) m.notes.push('Smoke in front of the pinning group, to draw their eyes');
    }
    const needy = main.want !== 'nothing' ? main : null;
    if (needy && (needy.want === 'smoke' || needy.waited(m) > 25)) this.support.smoke(m, needy.leg, needy.threats, needy.units(m));
  }

  worth(m: Mind): number {
    let s = 0;
    for (const u of m.units.values()) s += u.broken ? 0 : WORTH[u.kind] * u.strength;
    return s;
  }
}

export interface Roles { main: string[]; pin: string[]; reserve: string[]; scouts: string[]; base: string[]; rear: string[] }
/** Divides a company for an attack. Used for the placement before the battle and again when it starts. */
export function shareOut(teams: { id: string; kind: Unit['kind']; at?: Vec2 }[], m: Mind, best: Course, second: Course): Roles {
  const rifles = teams.filter((u) => u.kind === 'rifle' || u.kind === 'engineer');
  const heads = teams.filter((u) => u.kind === 'platoonHq');
  const scouts = teams.filter((u) => u.kind === 'scout');
  const off = (u: { at?: Vec2 }, c: Course): number => {
    const at = u.at;
    return at ? Math.min(...c.way.slice(0, 24).map((x, k) => dist(m.t.centre(x), at) + k * 2)) : 0;
  };
  rifles.sort((a, b) => off(a, best) - off(b, best) || a.id.localeCompare(b.id));
  if (scouts.length === 0 && rifles.length >= 4) scouts.push(rifles.shift()!);
  const n = rifles.length;
  const back = n >= 4 ? Math.max(1, Math.round(n * m.style.reserve)) : 0;
  const hold = n - back >= 4 ? Math.max(1, Math.round(n * m.style.pinning)) : 0;
  const pin = [...rifles].sort((a, b) => off(a, second) - off(a, best) - (off(b, second) - off(b, best)) || b.id.localeCompare(a.id)).slice(0, hold);
  const rest = rifles.filter((u) => !pin.includes(u));
  const reserve = back > 0 ? rest.splice(rest.length - back) : [];
  const ids = (l: { id: string }[]) => l.map((u) => u.id);
  const foot = [...rifles, ...heads, ...scouts];
  const rear = teams.filter((u) => isRear(u.kind));
  return {
    main: [...ids(rest), ...ids(heads.slice(0, 1))], pin: [...ids(pin), ...ids(heads.slice(2))],
    reserve: [...ids(reserve), ...ids(heads.slice(1, 2))], scouts: ids(scouts), rear: ids(rear),
    base: ids(teams.filter((u) => !foot.includes(u) && !rear.includes(u))),
  };
}
