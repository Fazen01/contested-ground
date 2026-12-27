import { dist, headingTo } from '../shared/index.ts';
import type { Unit } from './forces.ts';
import type { Mind } from './mind.ts';
import { byWay, drivable, pickSpots, seconds } from './mind.ts';
import type { Mover } from './mover.ts';

/** Vehicles that men can ride on. */
const CARRIERS = /t34|sdkfz251|halftrack/i;

/**
 * Submachine gunners on tanks, the Soviet way to break in: they wait at the back until the riflemen on foot are close, then drive
 * to the last covered place in one go, jump off and storm together with the others. On the way they are helpless, so the way must
 * be one that nobody is known to watch. Men in half-tracks do the same.
 */
export class Ride {
  readonly pairs: { tank: string; team: string; drop: number }[];
  phase: 'wait' | 'mount' | 'ready' | 'go' | 'done' = 'wait';
  private since: number;

  private constructor(m: Mind, pairs: Ride['pairs']) {
    this.pairs = pairs;
    this.since = seconds(m);
  }
  get teams(): string[] {
    return this.pairs.map((p) => p.team);
  }
  get tanks(): string[] {
    return this.pairs.map((p) => p.tank);
  }

  static plan(m: Mind, all: Unit[]): Ride | null {
    const { t, beliefs: b } = m;
    const goal = m.ground.places[0]!.at;
    const tanks = all.filter((u) => u.kind === 'vehicle' && CARRIERS.test(u.view.vehicle?.type ?? '') && u.view.vehicle?.state === 'ok');
    // Germans and Americans rode in half-tracks. On the back of a tank into a fight was a habit of the Red Army.
    const squads = all.filter((u) => u.kind === 'rifle' && u.men >= 3 && u.men <= 10);
    const pairs: Ride['pairs'] = [];
    const taken: { x: number; y: number }[] = [];
    for (const tank of tanks.sort((x, y) => x.id.localeCompare(y.id))) {
      const team = squads.filter((u) => !pairs.some((p) => p.team === u.id) && dist(u.at, tank.at) < 160)
        .sort((x, y) => dash(y) - dash(x) || dist(x.at, tank.at) - dist(y.at, tank.at) || x.id.localeCompare(y.id))[0];
      if (!team || dist(tank.at, goal) < 260) continue;
      // Around everything that might shoot: on the back of a tank there is no cover, and a half-track keeps out bullets and nothing else.
      const open = /t34/i.test(tank.view.vehicle!.type);
      const hot = (i: number) => b.known[i]! + b.guess[i]! * 0.8;
      const reach = t.wheels(tank.view.vehicle!.type).reach([t.index(tank.at)], (i) => 1 + 5 * hot(i));
      const drop = pickSpots(t, goal, open ? 175 : 260, 1, (i, d) => (d < (open ? 70 : 120) || !Number.isFinite(reach.cost[i]!) ? -Infinity
        : t.hide[i]! * 0.3 - hot(i) * 1.8 - m.ground.watched[i]! * 0.5 - Math.abs(d - (open ? 110 : 170)) * 0.005 - reach.cost[i]! * 0.005), 16, taken)[0];
      if (drop === undefined) continue;
      const way = reach.way(drop);
      // The Red Army went in when somebody might be there. Half-tracks stop where somebody might be.
      if (way.filter((c) => (open ? b.known[c]! > 0.25 : hot(c) > 0.35)).length > 5) continue;
      taken.push(t.centre(drop));
      pairs.push({ tank: tank.id, team: team.id, drop });
    }
    // Riflemen on foot must still be the greater part.
    if (pairs.length === 0 || squads.length - pairs.length < 3) return null;
    return new Ride(m, pairs);
  }

  private next(m: Mind, phase: Ride['phase']): void {
    this.phase = phase;
    this.since = seconds(m);
  }

  think(m: Mind, main: Mover): void {
    const waited = seconds(m) - this.since;
    const live = this.pairs.filter((p) => (m.units.get(p.tank)?.men ?? 0) > 0 && (m.units.get(p.team)?.men ?? 0) > 0 && m.units.get(p.tank)!.view.vehicle?.state === 'ok');
    const on = live.filter((p) => m.units.get(p.team)!.view.rides === p.tank);
    const c = main.course;
    const here = main.where(m);
    if (live.length === 0 || !c || !here) return this.next(m, 'done');
    const goal = m.ground.places[0]!.at;
    if (this.phase === 'wait') {
      if (main.at > c.way.length * 0.25 || dist(here, goal) < 330 || main.phase === 'stuck' || main.phase === 'flank') {
        m.notes.push('Mount up');
        this.next(m, 'mount');
      }
      return;
    }
    // The first shot of his own gun throws everybody off his back.
    if (this.phase === 'mount' || this.phase === 'ready') for (const p of live) m.desk.hold(m.units.get(p.tank)!, headingTo(m.units.get(p.tank)!.at, goal), 90, 'ambush');
    if (this.phase === 'mount') {
      for (const p of live) if (!on.includes(p)) m.desk.mount(m.units.get(p.team)!, p.tank);
      if (on.length === live.length || (waited > 70 && on.length > 0)) this.next(m, 'ready');
      else if (waited > 110) this.next(m, 'done');
      return;
    }
    if (this.phase === 'ready') {
      if (on.length === 0) return this.next(m, 'done');
      // Engines wake everybody. In the dark they start when the first shot has fallen, and then nothing is quicker.
      if (m.silent) return;
      if (dist(here, goal) < 210 || main.phase === 'stuck' || main.phase === 'flank' || main.phase === 'closed' || m.hurry > 0.6) {
        m.notes.push('The riders go in');
        this.next(m, 'go');
      }
      return;
    }
    if (on.length === 0 || waited > 240) return this.next(m, 'done');
    for (const p of on) {
      const tank = m.units.get(p.tank)!;
      const to = m.t.centre(p.drop);
      if (dist(tank.at, to) < 14 || (waited > 25 && !tank.moving && dist(tank.at, to) < 60)) {
        // Off, and down.
        m.desk.hold(m.units.get(p.team)!, headingTo(tank.at, goal), undefined, 'hold', true);
        continue;
      }
      const reach = drivable(m, tank);
      if (Number.isFinite(reach.cost[p.drop]!)) m.desk.go(tank, p.drop, 'fast', () => 1, headingTo(to, goal), undefined, false, byWay(m, tank, reach, p.drop));
    }
  }
}

/** Submachine guns belong in front. */
const dash = (u: Unit): number => (/smg|pzgrenadier/i.test(u.view.template) ? 1 : 0);
