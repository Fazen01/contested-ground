import type { Rng, Vec2 } from '../shared/index.ts';
import { dist, headingTo } from '../shared/index.ts';
import type { Track } from './beliefs.ts';
import { Flank } from './flank.ts';
import type { Unit } from './forces.ts';
import { WORTH, isRear } from './forces.ts';
import type { Post } from './layout.ts';
import { layOut } from './layout.ts';
import type { Mind } from './mind.ts';
import { CALM, carefully, legRisk, pickSpots, seconds, threatsTo } from './mind.ts';
import { route } from './paths.ts';
import { centre } from './sites.ts';
import { Support, bombs } from './support.ts';

/** Defence: warn early, hold fire until it hurts, move guns that were found, hit back before the enemy has settled. */
export class Defence {
  posts: Post[] = [];
  plan = 'Setting up';
  /** Main line has opened fire. */
  open = false;
  /** The counter-attack: the line holds them down, the reserve comes in from the side. */
  strike: Flank | null = null;
  private readonly support = new Support();
  private firstFire = new Map<string, number>();
  private lastMove = new Map<string, number>();
  private lastLook = 0;
  private lastStrike = -1e9;
  /** When aircraft were called for the last time. */
  private called = -1e9;
  private opened = 0;
  private quietSince = 0;
  /** A team that has gone out to look, and where it belongs. */
  private away: { id: string; until: number; home: Pick<Post, 'cell' | 'at' | 'facing' | 'duty' | 'openFireAt'> } | null = null;
  private nextLook: number;
  private readonly lookedAt: Vec2[] = [];
  private readonly rng: Rng;

  constructor(m: Mind) {
    this.rng = m.rng.fork('defence');
    this.nextLook = this.rng.range(200, 480);
    const teams = [...m.units.values()].filter((u) => u.men > 0).map((u) => ({ id: u.id, kind: u.kind, at: u.at }));
    this.posts = layOut(m.t, m.ground, teams, m.style, m.rng.fork('posts'));
  }
  /** Teams that already stand somewhere sensible keep their place: the placement before the battle decided it. */
  adopt(m: Mind): void {
    for (const p of this.posts) {
      const u = m.units.get(p.id);
      if (!u) continue;
      const i = m.t.index(u.at);
      const near = m.ground.sites.find((s) => dist(s.at, u.at) < 14);
      if (dist(u.at, p.at) > 12 && (m.t.cover[i]! > 0.55 || near) && m.view.tick < 50) {
        p.cell = i;
        p.at = { ...u.at };
        if (near) p.facing = near.facing;
      }
    }
  }

  think(m: Mind): void {
    const now = seconds(m);
    this.join(m);
    const near = m.beliefs.tracks.filter((x) => !x.beaten && x.sure > 0.35);
    if (near.length > 0) this.quietSince = now;
    this.patrol(m, near);
    // At night most of them sleep. An order would only wake them and make them tired.
    if (m.t.sight < 160 && !this.open && near.length === 0 && [...m.units.values()].every((u) => u.pinned < 0.1)) {
      if (now < 5) for (const p of this.posts) {
        const u = m.units.get(p.id);
        if (u) [p.cell, p.at] = [m.t.index(u.at), { ...u.at }];
      }
      return;
    }
    if (this.strike) this.runStrike(m);
    if (now - this.lastLook < 2) return;
    this.lastLook = now;
    for (const p of this.posts) {
      const u = m.units.get(p.id);
      if (!u || u.men === 0 || u.broken || this.strike?.flankers.includes(u.id) || this.strike?.fixers.includes(u.id)) continue;
      if (u.kind === 'antiTank' && this.support.hunt(m, u)) continue;
      if (u.kind === 'vehicle' && this.armour(m, p, u, near)) continue;
      if (this.away?.id === p.id) continue;
      if (p.duty === 'outpost') this.outpost(m, p, u, near);
      else if (p.duty === 'line') this.line(m, p, u, near);
      else this.stand(m, p, u);
    }
    this.reserve(m, near);
    this.guns(m, near);
    const spare = this.posts.filter((p) => p.duty === 'reserve').length;
    this.plan = this.strike ? 'Hitting back' : this.open ? 'Main line in action' : near.length > 0 ? 'Letting them come' : 'Waiting and watching';
    this.plan += `; ${this.posts.filter((p) => p.duty === 'outpost').length} outposts, ${spare} in reserve`;
  }

  private join(m: Mind): void {
    for (const u of m.units.values()) {
      if (u.men === 0 || this.posts.some((p) => p.id === u.id)) continue;
      // Reinforcements form a new reserve behind the goal.
      const goal = m.ground.places[0]!.at;
      const cell = pickSpots(m.t, goal, 60, 1, (i, d) => m.t.cover[i]! - d * 0.004, 14, this.posts.map((p) => p.at))[0] ?? m.t.index(goal);
      this.posts.push({ id: u.id, kind: u.kind, duty: isRear(u.kind) ? 'rear' : 'reserve', cell, at: m.t.centre(cell), facing: m.ground.axis + Math.PI, openFireAt: m.style.openFire });
    }
  }

  private walk(m: Mind, u: Unit, cell: number, pace: 'move' | 'fast' | 'fallBack' | 'advance', facing: number, openFireAt?: number): void {
    m.desk.go(u, cell, pace, carefully(m), facing, openFireAt);
  }
  /** Told three times and still not there: then their place is where they are. Asking for ever only makes them get up again and again. */
  private accept(m: Mind, p: Post, u: Unit): void {
    if (u.moving || !m.desk.stuck(u)) return;
    p.cell = m.t.index(u.at);
    p.at = { ...u.at };
  }
  /** Once they lie there, a few metres more or less are no reason to get up again. */
  private slack(m: Mind, u: Unit): number {
    return m.desk.job(u.id)?.to === null && !u.moving ? 26 : 14;
  }
  private stand(m: Mind, p: Post, u: Unit): void {
    this.accept(m, p, u);
    if (dist(u.at, p.at) > this.slack(m, u) && !m.desk.stuck(u)) this.walk(m, u, p.cell, 'move', p.facing, p.openFireAt);
    else if (!u.moving && !(m.desk.firing(u))) m.desk.hold(u, p.facing, seconds(m) < CALM ? Math.min(40, p.openFireAt) : p.openFireAt, 'ambush');
  }

  /**
   * It has been quiet for too long. Somebody goes and looks where nobody can see from here, waits there for a while without a sound,
   * and comes back. Otherwise a whole company can walk through the next street unseen.
   */
  private patrol(m: Mind, near: Track[]): void {
    const now = seconds(m);
    if (this.away) {
      const a = this.away;
      const p = this.posts.find((q) => q.id === a.id);
      const u = m.units.get(a.id);
      const met = !!u && (u.pinned > 0.3 || u.strength < 0.9 || near.some((x) => dist(x.at, u.at) < 150 && m.t.sees(u.at, x.at) > 0.2));
      if (!p || !u || u.men === 0 || p.at === a.home.at || p.duty !== 'outpost') this.away = null;
      else if (met || now > a.until) {
        Object.assign(p, a.home);
        this.away = null;
        this.nextLook = now + this.rng.range(240, 540);
        m.notes.push(met ? 'The patrol has met somebody and comes back' : 'The patrol comes back, nothing seen');
        this.walk(m, u, p.cell, met ? 'fallBack' : 'move', p.facing, p.openFireAt);
      } else this.stand(m, p, u);
      return;
    }
    if (now < this.nextLook || this.open || this.strike || near.length > 0) return;
    this.nextLook = now + 120;
    const cost = m.ground.toGoal.cost;
    const free = this.posts.filter((p) => p.duty !== 'rear' && !p.trap && p.kind !== 'machineGun' && p.kind !== 'vehicle' && p.kind !== 'gun' && p.kind !== 'antiTank' && p.kind !== 'platoonHq');
    const spare = this.posts.filter((p) => p.duty === 'reserve').length;
    const rank = (p: Post) => (p.kind === 'scout' ? 3 : 0) + (p.duty === 'outpost' ? 1 : p.duty === 'reserve' ? (spare > 1 ? 2 : 0.5) : 0);
    // Nobody is taken from a thin line for this.
    const thin = free.filter((q) => q.duty === 'line').length < 5;
    const p = free.filter((q) => (q.duty !== 'line' || !thin || q.kind === 'scout') && (m.units.get(q.id)?.men ?? 0) >= 3 && !m.units.get(q.id)!.moving).sort((a, b) => rank(b) - rank(a) || a.id.localeCompare(b.id))[0];
    if (!p || free.length < 3) return;
    const u = m.units.get(p.id)!;
    const watched = new Set(this.posts.flatMap((q) => m.ground.sites.find((s) => dist(s.at, q.at) < 20)?.covers.map((c) => c.cell) ?? []));
    const line = this.posts.filter((q) => q.duty === 'line').reduce((a, q) => Math.max(a, cost[q.cell]!), 40);
    const to = m.ground.sites.filter((s) => s.depth > line + 15 && s.depth < line + 230 && m.ground.fromStart.cost[s.cell]! > 70 && !this.lookedAt.some((q) => dist(q, s.at) < 60))
      .map((s) => ({ s, v: s.covers.reduce((a, c) => a + (watched.has(c.cell) ? 0 : c.w), 0) * (0.3 + s.cover) * this.rng.range(0.7, 1.3) - m.t.gap(s.cell, p.cell) * 0.002 }))
      .sort((a, b) => b.v - a.v).slice(0, 5).find((x) => this.safeWay(m, u, x.s.cell));
    if (!to) return;
    this.lookedAt.push(to.s.at);
    this.away = { id: p.id, until: now + dist(u.at, to.s.at) * 1.7 + this.rng.range(90, 200), home: { cell: p.cell, at: p.at, facing: p.facing, duty: p.duty, openFireAt: p.openFireAt } };
    Object.assign(p, { cell: to.s.cell, at: to.s.at, facing: to.s.facing, duty: 'outpost', openFireAt: 35 });
    m.notes.push(`Too quiet. A patrol goes to ${Math.round(to.s.at.x)}, ${Math.round(to.s.at.y)}`);
    this.stand(m, p, u);
  }

  /** Watch, fire a little, and be gone before the enemy has them. */
  private outpost(m: Mind, p: Post, u: Unit, near: Track[]): void {
    const now = seconds(m);
    const close = near.filter((x) => dist(x.at, u.at) < 130);
    const press = close.reduce((a, x) => a + (dist(x.at, u.at) < 80 ? 1 : 0.5) * x.sure, 0);
    const hurt = u.strength < 0.85 || u.pinned > 0.45;
    if ((press >= 1.5 || hurt) && u.pinned < 0.8 && now - (this.lastMove.get(u.id) ?? -1e9) > 60) {
      const was = p.cell;
      this.leave(m, p, u, 'The outpost has done its work');
      if (p.cell !== was) p.duty = 'line';
      return;
    }
    this.stand(m, p, u);
  }

  /** Back to a new post, by the way that costs least. Where every way leads through their fire, a hole in the ground is the better place. */
  private leave(m: Mind, p: Post, u: Unit, why: string): void {
    const spots = pickSpots(m.t, m.ground.places[0]!.at, 70, 4, (i, d) => m.t.cover[i]! - d * 0.004 - m.beliefs.known[i]! * 0.5, 22, this.posts.map((q) => q.at));
    const price = carefully(m);
    let cell: number | undefined;
    let least = 4.5 * m.style.risk;
    for (const c of p.second === undefined ? spots : [p.second, ...spots]) {
      const way = route(m.t, m.t.index(u.at), c, price);
      if (!way) continue;
      const bad = legRisk(m, way, 1.6) + way.length * 0.012 + (c === p.second ? 0 : 0.5);
      if (bad < least) [least, cell] = [bad, c];
    }
    if (cell === undefined) {
      this.lastMove.set(u.id, seconds(m) - 35);
      return;
    }
    const site = m.ground.sites.find((s) => s.cell === cell);
    p.cell = cell;
    p.at = m.t.centre(cell);
    p.facing = site?.facing ?? p.facing;
    delete p.second;
    this.lastMove.set(u.id, seconds(m));
    m.notes.push(why);
    this.walk(m, u, cell, 'fallBack', p.facing);
  }

  /**
   * The main line. Men who lie in good holes with a view know best themselves whom to shoot at, and every step out of the hole costs more
   * than any better place is worth. Measured in 24 battles each: with orders for every little thing the attackers won 12 to 14, with
   * these few 5 or 6. So there are only two orders left: hold your fire until they are close, and get out of there when shells find an open hedge.
   */
  private line(m: Mind, p: Post, u: Unit, near: Track[]): void {
    const now = seconds(m);
    // Two or three men alone are scouts. Shooting them tells the main body where we are. Let them pass, unless they step on us.
    const range = Math.min(p.openFireAt, this.quietly(near) ? 32 : now < CALM ? 40 : Infinity);
    // Fire at a hedge is no reason to answer: often they only want to know whether anybody is there. But who is hit and sees them coming fires.
    const aimed = u.pinned > 0.35 && near.some((x) => dist(x.at, u.at) < p.openFireAt * 1.5 && m.t.sees(u.at, x.at) > 0.2);
    if (aimed || u.strength < 0.7 || near.some((x) => dist(x.at, u.at) < range && m.t.sees(u.at, x.at) > 0.2)) {
      if (!this.open) this.opened = now;
      this.open = true;
      if (!this.firstFire.has(u.id)) this.firstFire.set(u.id, now);
    }
    // When the shooting has begun everybody shoots at whatever he can hit. Who may not answer somebody at two hundred metres is a target.
    if (!this.open && !this.firstFire.has(u.id)) m.desk.hold(u, p.facing, range, 'ambush');
    else if (m.desk.job(u.id)?.kind === 'ambush') m.desk.hold(u, p.facing);
    // Foxholes protect, a bare hedge does not. And a gun that has fired for a while is known: it moves, but only while nobody looks.
    const shelled = m.beliefs.shelling(u.at, 25) > 0.25;
    const deep = (u.view.dugIn ?? 0) >= 0.4;
    const known = u.kind === 'machineGun' && now - (this.firstFire.get(u.id) ?? now) > 50 && (!deep || shelled) && u.pinned < 0.25 && near.every((x) => m.t.sees(x.at, u.at) < 0.15);
    if ((known || (shelled && !deep && u.pinned < 0.7 && near.every((x) => dist(x.at, u.at) > 60))) && now - (this.lastMove.get(u.id) ?? -1e9) > (known ? 120 : 75)) this.changePlace(m, p, u);
  }

  /** Only a patrol in sight, and the line has not shown itself yet. */
  private quietly(near: Track[]): boolean {
    if (this.open || this.firstFire.size > 0) return false;
    const close = near.filter((x) => x.sure > 0.5);
    return close.length > 0 && close.length <= 2 && close.every((x) => x.men > 0 && x.men <= 3 && x.guess !== 'tank' && x.guess !== 'vehicle');
  }

  /** Can this team get there without running through the enemy's fire? */
  private safeWay(m: Mind, u: Unit, cell: number, most = 5): boolean {
    const way = route(m.t, m.t.index(u.at), cell, carefully(m));
    return !!way && legRisk(m, way) < most * m.style.risk;
  }

  /** Own tanks wait hidden, then help where the line is pressed, or where the counter-attack goes. */
  private armour(m: Mind, p: Post, u: Unit, near: Track[]): boolean {
    if (p.trap) {
      // Quiet until somebody drives in front of the gun. A few shots, then away before the others have found it.
      const now = seconds(m);
      const seen = near.some((x) => dist(x.at, u.at) < p.openFireAt && m.t.sees(u.at, x.at) > 0.2);
      if (seen && !this.firstFire.has(u.id)) this.firstFire.set(u.id, now);
      const sprung = now - (this.firstFire.get(u.id) ?? now) > 40;
      if (sprung || u.pinned > 0.5 || near.some((x) => x.guess !== 'tank' && dist(x.at, u.at) < 50) || (this.open && now - this.opened > 240)) {
        delete p.trap;
        if (sprung) m.notes.push('The trap is sprung, the tank changes position');
      } else {
        this.stand(m, p, u);
        return true;
      }
    }
    if (!this.open && !this.strike) return false;
    const targets = this.strike ? [{ at: this.strike.at, cell: m.t.index(this.strike.at), w: 1.5 }] : [];
    for (const x of near) if (x.loose < 35) targets.push({ at: x.at, cell: m.t.index(x.at), w: x.guess === 'tank' ? 1.1 : 0.7 });
    if (targets.length === 0) return false;
    const line = Math.max(40, ...this.posts.filter((q) => q.duty === 'line').map((q) => m.ground.toGoal.cost[q.cell]!));
    this.support.place(m, u, targets.sort((a, b) => b.w - a.w), (i) => m.ground.toGoal.cost[i]! < line + 5, null, 200);
    if (u.moving) return true;
    p.cell = m.t.index(u.at);
    p.at = { ...u.at };
    return this.support.shootAt(m, [u], near.filter((x) => x.loose < 35).map((x) => ({ id: x.id, at: x.at, cell: m.t.index(x.at), w: 1, sure: true }))) > 0;
  }

  private changePlace(m: Mind, p: Post, u: Unit): boolean {
    const others = this.posts.filter((q) => q !== p).map((q) => q.at);
    const now = m.ground.sites.find((s) => dist(s.at, p.at) < 14);
    const s = m.ground.sites.filter((x) => {
      const d = dist(x.at, p.at);
      return d > 25 && d < 95 && x.score > (now?.score ?? 0.5) * 0.6 && !others.some((o) => dist(o, x.at) < 16) && m.beliefs.known[x.cell]! < 0.5;
    }).sort((a, b) => b.score - a.score)[0];
    if (!s || !this.safeWay(m, u, s.cell, 1.8)) {
      this.lastMove.set(u.id, seconds(m) - 80);
      return false;
    }
    p.cell = s.cell;
    p.at = s.at;
    p.facing = s.facing;
    this.firstFire.delete(u.id);
    this.lastMove.set(u.id, seconds(m));
    m.notes.push(`${u.kind === 'machineGun' ? 'Machine gun' : 'A team'} changes position`);
    this.walk(m, u, s.cell, 'move', s.facing);
    return true;
  }

  /** Hit back at once where the enemy has just come in, if there is a chance. Otherwise close the hole. */
  private reserve(m: Mind, near: Track[]): void {
    const now = seconds(m);
    if (this.strike || now - this.lastStrike < 50) return;
    const back = this.posts.filter((p) => p.duty === 'reserve').map((p) => m.units.get(p.id)).filter((u): u is Unit => !!u && u.men > 0 && !u.broken && u.strength > 0.4 && u.pinned < 0.5);
    if (back.length === 0) return;
    const cost = m.ground.toGoal.cost;
    const held = this.posts.filter((p) => p.duty === 'line' && (m.units.get(p.id)?.men ?? 0) > 0 && !m.units.get(p.id)!.broken);
    const depth = held.length > 0 ? held.reduce((a, p) => a + cost[p.cell]!, 0) / held.length : 60;
    const lost = this.posts.filter((p) => p.duty === 'line' && ((m.units.get(p.id)?.men ?? 0) === 0 || m.units.get(p.id)!.broken));
    const inside = near.filter((x) => cost[m.t.index(x.at)]! < Math.max(35, depth - 12) || lost.some((p) => dist(p.at, x.at) < 40));
    if (inside.length === 0) return;
    const spot = inside.sort((a, b) => cost[m.t.index(a.at)]! - cost[m.t.index(b.at)]!)[0]!;
    const against = m.beliefs.tracks.filter((x) => !x.beaten && dist(x.at, spot.at) < 60).reduce((a, x) => a + x.sure * (0.3 + 0.7 * x.strength) * (1 - 0.5 * x.pinned), 0);
    const ours = back.reduce((a, u) => a + WORTH[u.kind] * u.strength, 0);
    const settled = (m.view.tick - spot.firstTick) / 10;
    const odds = ours / Math.max(0.5, against) + (settled < 60 ? 0.3 : 0);
    this.lastStrike = now;
    // Whoever of the line sees them shoots from where he is. The reserve goes in.
    const line = held.map((p) => m.units.get(p.id)!).filter((u) => !u.moving && u.pinned < 0.6 && dist(u.at, spot.at) < 160 && m.t.sees(u.at, spot.at) > 0.25);
    const from = centre(back.map((u) => u.at));
    this.strike = odds > 1.35 - 0.7 * m.style.counter ? Flank.plan(m, [...back, ...line], from, spot, new Set(line.map((u) => u.id))) : null;
    if (this.strike) m.notes.push(`Counter-attack with ${this.strike.flankers.length} teams, ${this.strike.fixers.length} shoot`);
    else {
      // Too many of them. Stand between them and the goal.
      const goal = m.ground.places[0]!.at;
      const mid = { x: (spot.at.x + goal.x * 2) / 3, y: (spot.at.y + goal.y * 2) / 3 };
      const cells = pickSpots(m.t, mid, 55, back.length, (i, d) => m.t.cover[i]! + 0.3 * m.t.hide[i]! - d * 0.008 - m.beliefs.known[i]! * 0.5, 14, held.map((p) => p.at));
      back.forEach((u, k) => {
        const p = this.posts.find((q) => q.id === u.id)!;
        const cell = cells[k];
        if (cell === undefined) return;
        p.duty = 'line';
        p.cell = cell;
        p.at = m.t.centre(cell);
        p.facing = headingTo(p.at, spot.at);
        this.lastMove.set(u.id, now);
      });
      m.notes.push('Reserve closes the hole');
    }
  }

  private runStrike(m: Mind): void {
    const s = this.strike!;
    s.think(m);
    if (s.phase !== 'won' && s.phase !== 'lost') return;
    const us = s.flankers.concat(s.fixers).filter((id) => this.posts.some((p) => p.id === id && p.duty === 'reserve')).map((id) => m.units.get(id)).filter((u): u is Unit => !!u && u.men > 0 && !u.broken);
    this.endStrike(m, us, s.phase === 'won' ? 'Ground taken back' : 'Counter-attack stopped');
  }
  private endStrike(m: Mind, us: Unit[], why: string): void {
    const s = this.strike!;
    m.notes.push(why);
    const taken = this.posts.filter((p) => !us.some((u) => u.id === p.id)).map((p) => p.at);
    const cells = pickSpots(m.t, why === 'Ground taken back' ? s.at : centre(us.map((u) => u.at)), 45, us.length, (i, d) => m.t.cover[i]! + 0.3 * m.t.hide[i]! - d * 0.01 - m.beliefs.known[i]! * 0.6, 14, taken);
    us.forEach((u, k) => {
      const p = this.posts.find((q) => q.id === u.id)!;
      const cell = cells[k];
      if (cell === undefined) return;
      p.duty = 'line';
      p.cell = cell;
      p.at = m.t.centre(cell);
      p.facing = m.ground.axis + Math.PI;
    });
    this.lastStrike = seconds(m);
    this.strike = null;
  }

  private guns(m: Mind, near: Track[]): void {
    const targets = near.filter((x) => x.loose < 30).map((x) => ({ id: x.id, at: x.at, cell: m.t.index(x.at), w: (0.3 + 0.7 / (1 + m.ground.toGoal.cost[m.t.index(x.at)]! / 60)) * (this.strike && dist(this.strike.at, x.at) < 40 ? 1.8 : 1), sure: true }));
    const threats = threatsTo(m, this.posts.filter((p) => p.duty === 'line').map((p) => p.cell)).filter((x) => x.track);
    this.support.mortars(m, threats, (u, cell) => {
      const p = this.posts.find((q) => q.id === u.id);
      if (p) [p.cell, p.at] = [cell, m.t.centre(cell)];
    });
    this.support.barrage(m, targets.map((x) => ({ at: x.at, w: x.w * (m.beliefs.tracks.filter((o) => dist(o.at, x.at) < 45).length > 1 ? 1.3 : 0.7) })));
    const air = m.silent ? null : bombs(m);
    if (air && seconds(m) - this.called > 60) {
      this.called = seconds(m);
      m.beliefs.ownFire.push({ at: air.at, tick: m.view.tick + 10 * air.seconds, radius: 120 });
      m.desk.say({ type: 'support', asset: air.asset, at: air.at, spotter: air.spotter.id, radius: 30 });
      m.notes.push(`Called airStrike on ${Math.round(air.at.x)}, ${Math.round(air.at.y)}`);
    }
    this.support.flares(m, near.map((x) => x.at));
    if (this.open && near.length === 0 && seconds(m) - this.quietSince > 60) {
      this.open = false;
      this.firstFire.clear();
    }
  }
}
