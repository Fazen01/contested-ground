import type { Vec2 } from '../shared/index.ts';
import { clamp, dist, headingTo } from '../shared/index.ts';
import type { Track } from './beliefs.ts';
import type { Unit } from './forces.ts';
import { firepower, isRear } from './forces.ts';
import type { Mind, Threat } from './mind.ts';
import type { Mover } from './mover.ts';
import { byWay, carefully, dares, drivable, minutes, pickSpots, seconds, smokePoints, threatsTo } from './mind.ts';
import { spread } from './paths.ts';

/** Seconds without shells at the start of a battle: that time belongs to the plans, on both sides. */
export const QUIET = 120;

/** Something worth seeing and shooting at from the base of fire. */
export interface Interest { at: Vec2; cell: number; w: number }

/** Machine guns, tanks, mortars and guns behind the front: who shoots at what, and from where. */
export class Support {
  private moved = new Map<string, number>();
  /** Places a driver could not reach. */
  private noWay = new Map<string, Vec2[]>();
  private asked = new Map<string, number>();
  /** The place a machine gun has taken for this stop of the group it goes with. */
  private gunAt = new Map<string, { group: Mover; at: number; sec: number; marked: boolean }>();
  /** When the tubes speak for the first time. Nobody should be able to set his watch by it. */
  private first: { at: number; patient: boolean } | null = null;
  private smokeAt: { at: Vec2; sec: number; by: string }[] = [];

  /**
   * Finds a firing position for a machine gun or a tank: it sees what matters, has cover, and can be reached unseen.
   * They only move when it is clearly better, because a gun on the move does not shoot.
   */
  place(m: Mind, u: Unit, interests: Interest[], limit: (cell: number) => boolean, follow: Vec2 | null, radius = 150): void {
    const { t, beliefs: b, desk } = m;
    if (seconds(m) - (this.moved.get(u.id) ?? -1e9) < 60) return;
    const tank = u.kind === 'vehicle';
    if (u.view.vehicle?.state === 'immobilised') return;
    // Sent somewhere and still where it was: the driver says there is no way. Do not ask him the same thing every minute.
    const closed = this.noWay.get(u.id) ?? [];
    const sent = tank ? desk.job(u.id) : undefined;
    if (sent?.to && !u.moving && m.view.tick - sent.tick > 80 && dist(u.at, sent.to) > 15 && !closed.some((p) => dist(p, sent.to!) < 5)) {
      closed.push({ ...sent.to });
      this.noWay.set(u.id, closed.slice(-8));
    }
    // A tank alone near unsearched hedges is a dead tank. It stays where own infantry can watch its sides.
    const friends = tank ? [...m.units.values()].filter((o) => o.men > 0 && !o.broken && (o.kind === 'rifle' || o.kind === 'engineer' || o.kind === 'scout' || o.kind === 'platoonHq')).map((o) => o.at) : [];
    const doubts = tank ? b.suspects(16, 0.12) : [];
    const exposed = (p: Vec2): number => {
      let bad = friends.some((f) => dist(f, p) < 60) ? 0 : 1.2;
      for (const s of doubts) if (dist(s.at, p) < 75) bad += s.p * 0.9;
      for (const tr of b.tracks) if (!tr.beaten && tr.sure > 0.3 && tr.guess !== 'machineGun' && dist(tr.at, p) < 70) bad += 0.8;
      return bad;
    };
    // A gun that shows itself alone draws all the fire. When others already shoot, it is one of many.
    const alone = ![...m.units.values()].some((o) => o.id !== u.id && o.men > 0 && o.view.order === 'fire' && o.pinned < 0.5);
    const views = interests.slice(0, 8).map((x) => ({ ...x, v: t.viewFrom(x.cell) }));
    const worth = (i: number): number => {
      const p = t.centre(i);
      let s = 0;
      for (const x of views) {
        const d = dist(p, x.at);
        if (d < 35) s -= x.w * 0.6;
        s += x.w * (x.v[i]! / 255) * firepower(tank ? 'tank' : 'machineGun', d) * (d < 60 ? 0.5 : 1);
      }
      return Math.min(s, 2.5) + (tank ? 0 : t.cover[i]! * 0.9 + t.hide[i]! * 0.3) - b.killingAt(i) * 0.6 - Math.min(1, b.known[i]!) * (tank ? 0 : alone ? 0.8 : 0.25) - (tank ? exposed(p) : 0);
    };
    const now = worth(t.index(u.at));
    const price = carefully(m, 0.7);
    const roll = tank ? drivable(m, u, 500, limit) : null;
    const reach = roll ?? spread(t, [t.index(u.at)], price, 260);
    const via = (cell: number): Vec2[] => (roll ? byWay(m, u, roll, cell) : []);
    const taken = [...m.units.values()].filter((o) => o.id !== u.id).map((o) => desk.job(o.id)?.to ?? o.at);
    const best = pickSpots(t, u.at, radius, 1, (i) => {
      const c = reach.cost[i]!;
      if (c > 260 || !limit(i) || (closed.length > 0 && closed.some((p) => dist(p, t.centre(i)) < 22))) return -Infinity;
      // Not back to where they came from: the attack goes forward, and the gun with it.
      const back = follow ? Math.max(0, dist(t.centre(i), follow) - Math.max(50, dist(u.at, follow))) : 0;
      return worth(i) - c * 0.0035 - back * 0.012;
    }, 13, taken)[0];
    this.moved.set(u.id, seconds(m));
    if (best === undefined || worth(best) - reach.cost[best]! * 0.0035 < now + 0.35) {
      // Nothing to shoot at from anywhere near: come along behind the main body instead of being left behind.
      if (now > 1.6 || !follow || dist(follow, u.at) < 60) return;
      const beside = (r: number) => pickSpots(t, follow, r, 1, (i, d) => (tank ? (Number.isFinite(reach.cost[i]!) && !closed.some((p) => dist(p, t.centre(i)) < 22) ? t.hide[i]! - d * 0.02 : -Infinity) : t.cover[i]! + t.hide[i]! * 0.3)
        - b.known[i]! - (limit(i) ? 0 : 0.6) - t.gap(i, t.index(u.at)) * 0.002, 13, taken)[0];
      // A tank that finds no gate to them comes as near as it can.
      const cell = beside(45) ?? (tank ? beside(130) : undefined);
      if (cell !== undefined && (!tank || dist(t.centre(cell), follow) < dist(u.at, follow) - 15)) desk.go(u, cell, 'move', carefully(m), headingTo(t.centre(cell), interests[0]?.at ?? m.ground.places[0]!.at), undefined, false, via(cell));
      return;
    }
    const aim = views.reduce((a, x) => (x.w * x.v[best]! > a.w * a.v[best]! ? x : a));
    this.moved.set(u.id, seconds(m) + 60);
    desk.go(u, best, 'move', price, headingTo(t.centre(best), aim.at), undefined, false, via(best));
  }

  /**
   * Machine guns with a group that goes from hedge to hedge: they stand and watch while the riflemen cross, and come up when the
   * others lie in the next hedge. In country where nobody sees further than one field that is the whole art of the base of fire.
   */
  cover(m: Mind, u: Unit, g: Mover): void {
    const c = g.course;
    if (!c || u.moving || u.pinned > 0.6) return;
    const marked = g.phase === 'look' && g.softening >= 0;
    if (marked && g.sees(m, u)) return;
    // One place for every stop of the others. A gun that always looks for a better one never fires.
    const done = this.gunAt.get(u.id);
    if (done && done.group === g && done.at === g.at && done.marked === marked && seconds(m) - done.sec < 150) return;
    const { t, beliefs: b } = m;
    const { way } = c;
    const crossing = g.phase === 'lead' || g.phase === 'trail' || g.phase === 'flank' || g.phase === 'stuck';
    const stop = t.centre(way[Math.min(g.at, way.length - 1)]!);
    const next = crossing && g.next > g.at ? g.next : Math.min(way.length - 1, g.at + 18);
    // What they are there for: whoever can shoot at the next stretch, and the hedge in front.
    const goals: { cell: number; at: Vec2; w: number }[] = [next, Math.min(way.length - 1, next + 7), Math.floor((g.at + next) / 2)].map((k) => ({ cell: way[k]!, at: t.centre(way[k]!), w: 0.3 }));
    if (marked) for (const x of g.marks) goals.push({ cell: x.cell, at: x.at, w: 0.6 + x.w });
    else for (const x of threatsTo(m, way.slice(g.at, next + 12)).slice(0, 5)) goals.push({ cell: x.cell, at: x.at, w: x.track ? 1 : 0.4 });
    const views = goals.map((x) => ({ ...x, v: t.viewFrom(x.cell) }));
    const all = goals.reduce((a, x) => a + x.w, 0);
    const sees = (i: number): number => {
      let sum = 0;
      for (const x of views) {
        const d = dist(t.centre(i), x.at);
        sum += x.w * (x.v[i]! / 255) * (d < 25 ? 0.3 : d < 320 ? 1 : 0.5);
      }
      return sum / all;
    };
    const far = dist(u.at, stop);
    const here = sees(t.index(u.at));
    // Set up and useful: that is where they stay, whatever else would be a little better.
    if (!marked && here > 0.28 && far < 190) return;
    if (crossing && far < 110 && here > 0.08) return;
    if (!marked && seconds(m) - (this.moved.get(u.id) ?? -1e9) < 25) return;
    this.moved.set(u.id, seconds(m));
    this.gunAt.set(u.id, { group: g, at: g.at, sec: seconds(m), marked });
    const alone = ![...m.units.values()].some((o) => o.id !== u.id && o.men > 0 && o.view.order === 'fire' && o.pinned < 0.5);
    const taken = [...m.units.values()].filter((o) => o.id !== u.id).map((o) => m.desk.job(o.id)?.to ?? o.at);
    const cell = pickSpots(t, stop, 58, 1, (i, d) => {
      if (t.cover[i]! + t.hide[i]! < 0.6) return -Infinity;
      const level = c.ahead[way[Math.min(g.at, way.length - 1)]!]! - c.ahead[i]!;
      return t.cover[i]! * 0.7 + t.hide[i]! * 0.3 + 1.6 * sees(i) - Math.min(1, b.known[i]!) * (alone ? 0.7 : 0.25) - b.killingAt(i) * 0.6 - d * 0.004 - t.gap(i, t.index(u.at)) * 0.0015 - (level > 8 ? (level - 8) * 0.04 : 0);
    }, 11, taken)[0];
    if (cell === undefined || t.gap(cell, t.index(u.at)) < 10 || (far < 80 && sees(cell) < here + 0.1) || !dares(m, u, cell)) return;
    m.desk.go(u, cell, (far > 70 && u.tired < 0.4 && b.danger(t.index(u.at)) > 0.2) || (far > 100 && u.tired < 0.35) ? 'fast' : 'move', carefully(m, 0.7), headingTo(t.centre(cell), t.centre(way[next]!)));
  }

  /**
   * Tanks behind a bank without a gate are of no use. Engineers blow a hole where the main body has gone through, as long
   * as nobody shoots at that place.
   */
  breach(m: Mind, way: number[], tanks: Unit[]): void {
    const now = seconds(m);
    if (now - (this.asked.get('breach') ?? -1e9) < 25) return;
    this.asked.set('breach', now);
    const tank = tanks.find((u) => u.men > 0 && u.view.vehicle?.state === 'ok' && !/dozer/i.test(u.view.vehicle.type));
    const crew = [...m.units.values()].filter((u) => u.kind === 'engineer' && u.men > 1 && !u.broken && u.pinned < 0.3 && !u.moving);
    const stop = way[way.length - 1];
    if (!tank || crew.length === 0 || stop === undefined) return;
    const reach = drivable(m, tank);
    let near = Infinity;
    m.t.around(m.t.centre(stop), 45, (i) => (near = Math.min(near, reach.cost[i]!)));
    if (Number.isFinite(near)) return;
    // The first bank on the way that the tank cannot pass.
    const wall = way.find((c, k) => k > 0 && !Number.isFinite(reach.cost[c]!) && m.t.line[c] && m.t.building[c]! < 0 && way.slice(Math.max(0, k - 8), k).some((q) => Number.isFinite(reach.cost[q]!)));
    if (wall === undefined || m.beliefs.known[wall]! > 0.15 || m.beliefs.shelling(m.t.centre(wall)) > 0.2) return;
    const at = m.t.centre(wall);
    const u = crew.sort((a, b) => dist(a.at, at) - dist(b.at, at))[0]!;
    if (dist(u.at, at) > 130) return;
    m.notes.push('Engineers open the bank for the tanks');
    m.desk.blow(u, at);
    this.asked.set('breach', now + 60);
  }

  /** Men with rockets against a known tank: from cover, from the side, from close by. Returns true while they are on it. */
  hunt(m: Mind, u: Unit): boolean {
    const now = seconds(m);
    const prey = m.beliefs.tracks.filter((x) => x.guess === 'tank' && !x.beaten && x.sure > 0.3 && dist(x.at, u.at) < 260).sort((a, b) => dist(a.at, u.at) - dist(b.at, u.at))[0];
    if (!prey || u.pinned > 0.6 || u.ammo < 0.1) return false;
    const d = dist(prey.at, u.at);
    const v = m.t.viewFrom(m.t.index(prey.at));
    if (d < 140) this.knock(m, u, prey, v);
    if (d < 110 && v[m.t.index(u.at)]! > 60 && !u.moving) {
      m.desk.fire(u, prey.at, 'fire', prey.id);
      return true;
    }
    if (now - (this.moved.get(u.id) ?? -1e9) < 40) return u.moving;
    this.moved.set(u.id, now);
    const spot = pickSpots(m.t, prey.at, 105, 1, (i, r) => {
      if (r < 35 || v[i]! < 60 || m.t.cover[i]! < 0.3) return -Infinity;
      const p = m.t.centre(i);
      const side = prey.heading === undefined ? 0 : Math.abs(Math.sin(headingTo(prey.at, p) - prey.heading));
      return m.t.cover[i]! + m.t.hide[i]! * 0.5 + side * 0.6 - m.beliefs.known[i]! * 0.3 - dist(p, u.at) * 0.007;
    })[0];
    if (spot === undefined || dist(m.t.centre(spot), u.at) > 230) return false;
    m.notes.push('Rockets against a tank');
    m.desk.go(u, spot, 'sneak', carefully(m), headingTo(m.t.centre(spot), prey.at));
    return true;
  }

  /** Bullets on the armour hurt nobody inside, but the crew shuts its hatches, and then it hardly sees who comes from the side. One team, best a machine gun, from another place than the men with the rockets. */
  private knock(m: Mind, hunter: Unit, prey: Track, v: Uint8Array): void {
    const line = headingTo(prey.at, hunter.at);
    const able = [...m.units.values()].filter((u) => (u.kind === 'machineGun' || u.kind === 'rifle') && u.men > 1 && !u.broken && !u.moving && u.pinned < 0.4 && u.ammo > 0.3 && m.desk.job(u.id)?.kind !== 'ambush'
      && dist(u.at, prey.at) > 60 && dist(u.at, prey.at) < 230 && v[m.t.index(u.at)]! > 60 && m.t.cover[m.t.index(u.at)]! > 0.45);
    if (able.some((u) => m.desk.firing(u) && dist(m.desk.job(u.id)?.aim ?? u.at, prey.at) < 15)) return;
    const worth = (u: Unit) => (u.kind === 'machineGun' ? 0.6 : 0) - Math.cos(headingTo(prey.at, u.at) - line) - (m.desk.firing(u) ? 0.5 : 0);
    const best = able.sort((a, b) => worth(b) - worth(a) || a.id.localeCompare(b.id))[0];
    if (best) m.desk.fire(best, prey.at, 'fire', prey.id);
  }

  /** Divides the targets among everyone who stands still and can see them. */
  shootAt(m: Mind, shooters: Unit[], targets: { at: Vec2; cell: number; w: number; sure: boolean; id?: string }[], bold = false): number {
    const load = targets.map(() => 0);
    let firing = 0;
    const ready = shooters.filter((u) => !u.moving && u.pinned < 0.7 && !isRear(u.kind));
    // Nobody starts a fight that he cannot win: an enemy who has not fired is left in peace until enough guns see him.
    const fair = targets.map((x) => {
      if (bold || !x.sure) return true;
      const foe = m.beliefs.tracks.find((q) => q.id === x.id);
      if (!foe || foe.pinned > 0.25) return true;
      let own = 0;
      for (const u of ready) own += (m.t.viewFrom(m.t.index(u.at))[x.cell]! / 255) * firepower(u.kind, dist(u.at, x.at)) * u.strength * (1 - u.pinned);
      const near = Math.min(400, ...ready.map((u) => dist(u.at, x.at)));
      return own > 1.25 * firepower(foe.guess, near) * foe.strength;
    });
    for (const u of shooters) {
      if (u.moving || u.pinned > 0.7 || isRear(u.kind) || (m.desk.job(u.id)?.to && !m.desk.there(u, 14))) continue;
      const v = m.t.viewFrom(m.t.index(u.at));
      let best = -1;
      let top = 0.04;
      targets.forEach((x, k) => {
        const d = dist(u.at, x.at);
        if (!x.sure && (u.ammo < (bold ? 0.3 : 0.45) || d > 380)) return;
        if (!fair[k] && u.pinned < 0.12) return;
        const aim = m.desk.firing(u) ? m.desk.job(u.id)?.aim : undefined;
        const s = ((x.w * (v[x.cell]! / 255) * firepower(u.kind, d)) / (1 + load[k]!)) * (aim && dist(aim, x.at) < 12 ? 1.5 : 1);
        if (s > top) {
          top = s;
          best = k;
        }
      });
      if (best >= 0) {
        load[best] = load[best]! + firepower(u.kind, dist(u.at, targets[best]!.at));
        m.desk.fire(u, targets[best]!.at, 'fire', targets[best]!.id);
        firing++;
      } else if (m.desk.firing(u)) m.desk.hold(u, headingTo(u.at, targets[0]?.at ?? m.ground.places[0]!.at));
    }
    return firing;
  }

  /** Is it time for shells? */
  mayFire(m: Mind): boolean {
    const now = seconds(m);
    if (now < QUIET) return false;
    if (!this.first) {
      const rng = m.rng.fork('first shell');
      const waits = m.beliefs.defending;
      this.first = { at: rng.range(QUIET, waits ? 480 : 210), patient: waits && rng.chance(0.3) };
    }
    if (now >= this.first.at && !this.first.patient) return true;
    // The fight has begun without them. Or, for those who are not saving it all for the attack: men stand close together in plain sight.
    const fight = [...m.units.values()].some((u) => u.pinned > 0.25 || u.view.order === 'fire' || u.strength < 0.85);
    const seen = m.beliefs.tracks.filter((x) => !x.beaten && x.sure > 0.8 && x.loose < 20 && m.view.tick - x.firstTick > 300);
    const crowd = !this.first.patient && now > (QUIET + this.first.at) / 2 && seen.some((x) => seen.filter((o) => dist(o.at, x.at) < 35).length > 2);
    if (!fight && !crowd) return false;
    this.first = { at: 0, patient: false };
    return true;
  }

  /** Mortars: known machine guns and guns first, then where the enemy has stayed too long, then suspicion. */
  mortars(m: Mind, threats: Threat[], moved?: (u: Unit, cell: number) => void, focus?: { at: Vec2; id?: string }): void {
    this.displace(m, moved);
    const tubes = [...m.units.values()].filter((u) => u.kind === 'mortar' && u.men > 0 && !u.broken && !u.moving);
    if (tubes.length === 0) return;
    const now = seconds(m);
    if (!this.mayFire(m)) return;
    const own = [...m.units.values()].filter((u) => u.men > 0);
    const clear = (p: Vec2) => own.every((u) => dist(u.at, p) > 45);
    const goals: { at: Vec2; w: number; id?: string }[] = [];
    for (const tr of m.beliefs.tracks) {
      // Noise in a hedge is not a target. Somebody must have seen men or a muzzle flash.
      if (tr.beaten || tr.sure < 0.4 || tr.level === 'sound' || tr.loose > (tr.level === 'suspected' ? 16 : 30) || !clear(tr.at)) continue;
      const stayed = clamp((m.view.tick - tr.firstTick) / 1200, 0, 1);
      goals.push({ at: tr.at, id: tr.id, w: worthShelling(tr) * (0.5 + 0.5 * stayed) * tr.sure });
    }
    for (const th of threats) if (!th.track && clear(th.at)) goals.push({ at: th.at, w: th.weight * m.style.shelling });
    goals.sort((a, b) => b.w - a.w);
    for (const u of tubes) {
      if (focus && own.every((o) => dist(o.at, focus.at) > 34) && u.ammo > 0.05) {
        // Everything on the one post that somebody is waiting to storm.
        const aim = m.desk.job(u.id)?.aim;
        if (!aim || dist(aim, focus.at) > 20) m.desk.forget(u.id);
        m.desk.fire(u, focus.at, 'fire', focus.id);
        m.beliefs.ownFire.push({ at: { ...focus.at }, tick: m.view.tick, radius: 70 });
        continue;
      }
      if (this.smokeAt.some((s) => s.by === u.id && now - s.sec < 25)) continue;
      const g = goals.shift();
      if (g && u.ammo > (g.w > 0.5 ? 0.1 : 0.35) && g.w > 0.12) {
        m.desk.fire(u, g.at, 'fire', g.id);
        if (m.desk.job(u.id)?.aim) m.beliefs.ownFire.push({ at: { ...m.desk.job(u.id)!.aim! }, tick: m.view.tick, radius: 70 });
      } else if (m.desk.firing(u)) m.desk.hold(u, 0);
    }
  }

  /** The others have heard where the mortar stands. Pack up and go on from behind another hedge. */
  private displace(m: Mind, moved?: (u: Unit, cell: number) => void): void {
    const now = seconds(m);
    for (const u of m.units.values()) {
      if (u.kind !== 'mortar' || u.men === 0 || u.broken || u.moving || u.pinned > 0.7 || now - (this.moved.get(u.id) ?? -1e9) < 120 || m.beliefs.shelling(u.at, 20) < 0.3) continue;
      const others = [...m.units.values()].filter((o) => o !== u && o.men > 0).map((o) => o.at);
      const cell = pickSpots(m.t, u.at, 120, 1, (i, d) => (d < 60 ? -Infinity : 0.5 * m.t.cover[i]! + 0.4 * m.t.hide[i]! - 2 * m.beliefs.known[i]! - m.beliefs.guess[i]! - m.beliefs.shelling(m.t.centre(i)) - d * 0.004), 22, others)[0];
      this.moved.set(u.id, now);
      if (cell === undefined) continue;
      m.desk.go(u, cell, 'move', carefully(m), headingTo(m.t.centre(cell), m.ground.places[0]!.at));
      moved?.(u, cell);
      m.notes.push('A mortar changes position');
    }
  }

  /** Smoke between the threats and the stretch that must be crossed. Returns true while smoke stands or is coming. */
  smoke(m: Mind, leg: number[], threats: Threat[], near: Unit[]): boolean {
    const now = seconds(m);
    this.smokeAt = this.smokeAt.filter((s) => now - s.sec < 100);
    for (const s of this.smokeAt) {
      if (now - s.sec > 22 && now - s.sec < 24 && !m.view.smoke.some((c) => dist(c.at, s.at) < c.radius + 25)) m.desk.noSmoke.add(s.by);
    }
    const mid = leg[leg.length >> 1];
    if (mid === undefined || threats.length === 0) return false;
    const here = this.smokeAt.filter((s) => dist(s.at, m.t.centre(mid)) < 140);
    if (here.length > 0 && now - here[here.length - 1]!.sec < 45) return true;
    if (now - (this.asked.get('smoke') ?? -1e9) < 6) return here.length > 0;
    this.asked.set('smoke', now);
    const off = m.view.support.find((s) => s.asset.kind === 'smokeBarrage' && s.state === 'ready' && s.asset.missions > 0);
    if (off) {
      const at = smokePoints(m, leg, threats, 1)[0];
      // Somebody who sees the place, or an officer with a map.
      const eyes = at ? [...m.units.values()].filter((u) => u.men > 0 && !u.broken && u.kind !== 'mortar' && u.kind !== 'vehicle').sort((a, b) => spot(m, b, at) - spot(m, a, at) || a.id.localeCompare(b.id)) : [];
      const spotter = at && eyes[0] && spot(m, eyes[0], at) > 0.3 ? eyes[0] : eyes.find((u) => u.kind === 'platoonHq' || u.kind === 'companyHq');
      if (at && spotter) {
        m.desk.say({ type: 'support', asset: off.asset.id, at, spotter: spotter.id, radius: 30 });
        m.beliefs.ownFire.push({ at: { ...at }, tick: m.view.tick + 600, radius: 140 });
        this.smokeAt.push({ at, sec: now, by: off.asset.id });
        return true;
      }
    }
    const tubes = [...m.units.values()].filter((u) => u.kind === 'mortar' && u.men > 0 && !u.broken && !u.moving && u.ammo > 0.05 && !m.desk.noSmoke.has(u.id));
    let done = false;
    if (tubes.length > 0) {
      const points = smokePoints(m, leg, threats, tubes.length);
      points.forEach((at, k) => {
        const u = tubes[k]!;
        m.desk.fire(u, at, 'smoke');
        this.smokeAt.push({ at, sec: now, by: u.id });
        m.beliefs.ownFire.push({ at: { ...at }, tick: m.view.tick, radius: 70 });
        done = true;
      });
    }
    if (done) return true;
    let left = 2;
    for (const u of near) {
      if (left === 0 || u.moving || u.pinned > 0.7 || m.desk.noSmoke.has(u.id) || u.kind === 'machineGun' || u.kind === 'vehicle') continue;
      const at = smokePoints(m, leg, threats, 1, { at: u.at, reach: 33 })[0];
      if (!at || dist(at, u.at) < 8 || this.smokeAt.some((s) => dist(s.at, at) < 10)) continue;
      m.desk.fire(u, at, 'smoke');
      this.smokeAt.push({ at, sec: now, by: u.id });
        m.beliefs.ownFire.push({ at: { ...at }, tick: m.view.tick, radius: 70 });
      left--;
      done = true;
    }
    return done || here.length > 0;
  }

  /** Smoke on one post, so that he cannot see who comes. Returns true when somebody has the order. */
  blind(m: Mind, at: Vec2): boolean {
    const now = seconds(m);
    if (now - (this.asked.get('blind') ?? -1e9) < 25 || m.view.smoke.some((c) => c.density > 0.3 && dist(c.at, at) < c.radius)) return false;
    const tubes = [...m.units.values()].filter((u) => u.kind === 'mortar' && u.men > 0 && !u.broken && !u.moving && u.ammo > 0.05 && !m.desk.noSmoke.has(u.id));
    const off = tubes.length === 0 ? m.view.support.find((s) => s.asset.kind === 'smokeBarrage' && s.state === 'ready' && s.asset.missions > 0) : undefined;
    const spotter = [...m.units.values()].filter((u) => u.men > 0 && !u.broken && u.kind !== 'mortar' && u.kind !== 'vehicle').sort((a, b) => dist(a.at, at) - dist(b.at, at))[0];
    if (tubes.length === 0 && (!off || !spotter)) return false;
    this.asked.set('blind', now);
    for (const u of tubes.slice(0, 2)) {
      m.desk.forget(u.id);
      m.desk.fire(u, at, 'smoke');
      this.smokeAt.push({ at, sec: now, by: u.id });
      m.beliefs.ownFire.push({ at: { ...at }, tick: m.view.tick, radius: 70 });
    }
    if (off && spotter) m.desk.say({ type: 'support', asset: off.asset.id, at, spotter: spotter.id, radius: 30 });
    return true;
  }

  /** At night, light over those who come. Over them and not over ourselves: whoever stands in the light is shot at. */
  flares(m: Mind, near: Vec2[]): void {
    const now = seconds(m);
    if (m.t.sight > 160 || near.length === 0 || now - (this.asked.get('flares') ?? -1e9) < 50) return;
    const ready = m.view.support.find((s) => s.state === 'ready' && s.asset.missions > 0 && s.asset.kind === 'flares');
    if (!ready) return;
    const own = [...m.units.values()].filter((u) => u.men > 0 && !u.broken);
    const at = near.find((p) => own.every((u) => dist(u.at, p) > 80) && own.some((u) => dist(u.at, p) < 260) && !(m.view.flares ?? []).some((f) => dist(f.at, p) < f.radius));
    const spotter = own.filter((u) => u.kind !== 'vehicle').sort((a, b) => (at ? dist(a.at, at) - dist(b.at, at) : 0) || a.id.localeCompare(b.id))[0];
    if (!at || !spotter) return;
    this.asked.set('flares', now);
    m.desk.say({ type: 'support', asset: ready.asset.id, at: { ...at }, spotter: spotter.id, radius: 30 });
    m.notes.push('Light over the field');
  }

  /**
   * Shells from outside the map. There are only one or two missions, so they go where they decide something: on several enemies
   * close together, on a machine gun in the way. As time passes a good guess will do, because shells that were never fired
   * have helped nobody.
   */
  barrage(m: Mind, goals: { at: Vec2; w: number }[]): void {
    const now = seconds(m);
    if (!this.mayFire(m) || now - (this.asked.get('barrage') ?? -1e9) < 60) return;
    const ready = m.view.support.find((s) => s.state === 'ready' && s.asset.missions > 0 && s.asset.kind !== 'flares' && s.asset.kind !== 'smokeBarrage' && s.asset.kind !== 'airStrike');
    if (!ready) return;
    const own = [...m.units.values()].filter((u) => u.men > 0);
    const safe = ready.asset.kind === 'mortarBattery' ? 90 : 130;
    // A mortar gives itself away by its sound.
    const known = m.beliefs.tracks.filter((x) => !x.beaten && x.sure > 0.35 && (x.level !== 'sound' || (x.guess === 'mortar' && x.loose < 50)));
    const crowd = (at: Vec2): number => known.reduce((a, x) => a + Math.max(0, 1 - dist(x.at, at) / 60) * worthShelling(x) * x.sure * x.strength, 0);
    const list = [...goals.map((g) => ({ at: g.at, w: Math.max(g.w * 0.8, crowd(g.at)) })), ...known.map((x) => ({ at: x.at, w: crowd(x.at) }))];
    const least = 0.95 - 0.7 * Math.min(1, (now / 60 / m.setup.minutes) * 1.6) - 0.2 * m.style.shelling;
    const goal = list.filter((g) => g.w > least && own.every((u) => dist(u.at, g.at) > safe)).sort((a, b) => b.w - a.w || a.at.x - b.at.x)[0];
    if (!goal) return;
    const eyes = own.filter((u) => !u.broken && u.pinned < 0.6 && u.kind !== 'mortar' && u.kind !== 'vehicle').sort((a, b) => spot(m, b, goal.at) - spot(m, a, goal.at) || a.id.localeCompare(b.id));
    let spotter = eyes[0];
    if (!spotter || spot(m, spotter, goal.at) < 0.3) {
      // Nobody sees it. The commander can still call them by the map, but then they may fall a good way off.
      spotter = eyes.find((u) => u.kind === 'companyHq' || u.kind === 'platoonHq');
      if (!spotter || goal.w < 0.6 || own.some((u) => dist(u.at, goal.at) < safe + 60)) return;
    }
    this.asked.set('barrage', now);
    m.beliefs.ownFire.push({ at: { ...goal.at }, tick: m.view.tick + 600, radius: 140 });
    m.desk.say({ type: 'support', asset: ready.asset.id, at: { ...goal.at }, spotter: spotter.id, radius: 35 });
    m.notes.push(`Called ${ready.asset.kind} on ${Math.round(goal.at.x)}, ${Math.round(goal.at.y)}`);
  }
}

/**
 * Aircraft come once, and they drop two bombs within twenty metres of the place. That is wasted on a hedge where somebody might be. It is right for a tank, a gun or a nest of
 * several posts that somebody of ours has in sight, with none of ours within a hundred and forty metres.
 */
export function bombs(m: Mind): { asset: string; missions: number; at: Vec2; spotter: Unit; seconds: number } | null {
  const ready = m.view.support.find((s) => s.asset.kind === 'airStrike' && s.state === 'ready' && s.asset.missions > 0);
  if (!ready || seconds(m) < QUIET || m.view.weather === 'rain' || m.view.weather === 'snow' || (m.view.mist ?? 0) > 0.3) return null;
  const own = [...m.units.values()].filter((u) => u.men > 0);
  const known = m.beliefs.tracks.filter((x) => !x.beaten && x.sure > 0.6 && x.level !== 'sound' && x.loose < 14 && x.strength > 0.3);
  const worth = (x: Track): number => (x.guess === 'tank' ? 2.4 : x.guess === 'gun' ? 2 : x.guess === 'machineGun' ? 1.4 : 1) * x.sure * (0.5 + 0.5 * x.strength);
  let top: { at: Vec2; w: number; spotter: Unit } | null = null;
  for (const x of known) {
    if (own.some((u) => dist(u.at, x.at) < 140)) continue;
    const w = known.reduce((a, y) => a + worth(y) * Math.max(0, 1 - dist(x.at, y.at) / 45), 0);
    if (top && w <= top.w) continue;
    const eyes = own.filter((u) => !u.broken && u.pinned < 0.6 && u.kind !== 'mortar' && u.kind !== 'vehicle').sort((a, b) => spot(m, b, x.at) - spot(m, a, x.at) || a.id.localeCompare(b.id))[0];
    if (eyes && spot(m, eyes, x.at) > 0.3) top = { at: { ...x.at }, w, spotter: eyes };
  }
  // Early in the battle something better may still turn up. Towards the end one machine gun will do.
  if (!top || top.w < 2.2 - 1.2 * Math.min(1, (minutes(m) / m.setup.minutes) * 1.5)) return null;
  const led = top.spotter.kind === 'companyHq' || top.spotter.kind === 'platoonHq';
  return { asset: ready.asset.id, missions: ready.asset.missions, at: top.at, spotter: top.spotter, seconds: ready.asset.delaySeconds * (led ? 1 : 1.5) + 8 };
}

export const spot = (m: Mind, u: Unit, at: Vec2): number => (dist(u.at, at) < 450 ? m.t.sees(u.at, at) : 0) * (u.kind === 'companyHq' || u.kind === 'platoonHq' ? 1.4 : 1);

export function worthShelling(tr: Track): number {
  return { machineGun: 1, gun: 1.1, mortar: 1, tank: 0.35, vehicle: 0.4, infantry: 0.65, unknown: 0.4 }[tr.guess];
}

