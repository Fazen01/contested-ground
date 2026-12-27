import type { Order, OrderKind, SideView, TeamOrder, Vec2 } from '../shared/index.ts';
import { dist, headingTo } from '../shared/index.ts';
import type { Unit } from './forces.ts';
import { route, wayPoints } from './paths.ts';
import type { Terrain } from './terrain.ts';

interface Job { key: string; kind: OrderKind; to: Vec2 | null; aim?: Vec2; tick: number; tries: number; then?: { facing: number; openFireAt?: number } }

const URGENT: Partial<Record<OrderKind, number>> = { sneak: 0, move: 1, advance: 2, fast: 3, fallBack: 3, assault: 4 };

/** Writes the orders. Never gives the same order twice, and notices when a team did not carry it out. */
export class Desk {
  orders: Order[] = [];
  tick = 0;
  /** Teams that threw or fired smoke without any smoke appearing. */
  readonly noSmoke = new Set<string>();
  private jobs = new Map<string, Job>();
  private deaf = new Map<string, { n: number; until: number }>();
  private readonly t: Terrain;

  constructor(t: Terrain) {
    this.t = t;
  }
  /** Start of a round of orders. Teams that have arrived turn towards the enemy and settle in. */
  open(view: SideView, units: Iterable<Unit>): void {
    this.tick = view.tick;
    this.orders = [];
    for (const u of units) {
      const j = this.jobs.get(u.id);
      if (!j?.then || !j.to || u.moving || this.tick - j.tick < 10 || dist(u.at, j.to) > 9) continue;
      this.send(u, { order: 'hold', ...j.then });
      delete j.then;
    }
  }
  job(id: string): Job | undefined {
    return this.jobs.get(id);
  }
  forget(id: string): void {
    this.jobs.delete(id);
  }

  private send(u: Unit, order: Omit<TeamOrder, 'type' | 'teams'>): void {
    this.orders.push({ type: 'team', teams: [u.id], ...order });
  }
  private note(u: Unit, key: string, kind: OrderKind, to: Vec2 | null): void {
    const old = this.jobs.get(u.id);
    this.jobs.set(u.id, { key, kind, to, tick: this.tick, tries: old?.key === key ? old.tries + 1 : 0 });
  }

  /** Is the team where it was last sent? */
  there(u: Unit, within = 9): boolean {
    const j = this.jobs.get(u.id);
    return !j?.to || dist(u.at, j.to) < within;
  }
  /** Sent somewhere, but it does not get there. */
  stuck(u: Unit): boolean {
    const j = this.jobs.get(u.id);
    return !!j?.to && j.tries >= 3 && !this.there(u, 12);
  }

  /** Move to a cell along the cheapest way. Returns false if there is none. */
  go(u: Unit, cell: number, pace: OrderKind, price: (i: number) => number, facing?: number, openFireAt?: number, now = false): boolean {
    if (this.blowing(u)) return true;
    const to = this.t.centre(cell);
    const key = `go:${cell}`;
    const j = this.jobs.get(u.id);
    if (j?.key === key) {
      if (dist(u.at, to) < 7) return true;
      const age = this.tick - j.tick;
      if (u.moving || age < 60) {
        // Same goal, other pace: only a more urgent one is worth a new order.
        if (URGENT[pace]! <= URGENT[j.kind]! || (age < 80 && !now)) return true;
      } else if (age < 60 * (1 + j.tries)) return true;
    }
    let path: Vec2[] = [to];
    // Drivers find their own way through the gates, they know best how wide their tank is.
    if (u.kind !== 'vehicle') {
      const cells = route(this.t, this.t.index(u.at), cell, price);
      if (!cells) return false;
      path = wayPoints(this.t, cells);
      path.shift();
      if (path.length === 0) path.push(to);
    }
    this.note(u, key, pace, to);
    this.send(u, { order: pace, path });
    const last = path[path.length - 1]!;
    const before = path.length > 1 ? path[path.length - 2]! : u.at;
    this.jobs.get(u.id)!.then = { facing: facing ?? headingTo(before, last), ...(openFireAt === undefined ? {} : { openFireAt }) };
    return true;
  }

  /** Caught in the open on the march: get through it at a run, by the best way as things look now. */
  hurry(u: Unit, price: (i: number) => number): void {
    const j = this.jobs.get(u.id);
    if (!j?.to || (j.kind !== 'move' && j.kind !== 'advance')) return;
    this.go(u, this.t.index(j.to), 'fast', price, j.then?.facing, j.then?.openFireAt, true);
  }

  /** Fire on a spot, seen or only suspected. With the id of a contact, the fire follows it. */
  fire(u: Unit, at: Vec2, kind: 'fire' | 'smoke' = 'fire', contact?: string): void {
    if (this.blowing(u)) return;
    const j = this.jobs.get(u.id);
    const same = j?.kind === kind && j.aim !== undefined && dist(j.aim, at) < (u.kind === 'mortar' ? 25 : 10);
    // A mortar needs a minute to find the range. Changing the target all the time means never hitting anything.
    if (u.kind === 'mortar' && kind === 'fire' && j?.kind === 'fire' && u.view.order === 'fire' && this.tick - j.tick < 1200) return;
    if (same && this.tick - j.tick < (kind === 'smoke' ? 250 : u.view.order === kind ? 600 : 80)) return;
    // Told twice and still not firing: they cannot, whatever the reason is. Leave them alone for a while.
    if (kind === 'fire') {
      const dead = this.deaf.get(u.id) ?? { n: 0, until: 0 };
      if (this.tick < dead.until) return;
      if (j?.kind === 'fire' && u.view.order !== 'fire' && this.tick - j.tick < 200) dead.n++;
      else dead.n = 0;
      if (dead.n >= 2) dead.until = this.tick + 900;
      this.deaf.set(u.id, dead);
    }
    this.jobs.set(u.id, { key: `${kind}:${Math.round(at.x)}:${Math.round(at.y)}`, kind, to: null, aim: { ...at }, tick: this.tick, tries: 0 });
    this.send(u, { order: kind, path: [{ ...at }], ...(contact ? { targetTeam: contact } : {}) });
  }
  /** Lay a charge at a hedge bank or a wall. */
  blow(u: Unit, at: Vec2): void {
    this.note(u, `blow:${Math.round(at.x)}:${Math.round(at.y)}`, 'assault', null);
    this.send(u, { order: 'assault', path: [{ ...at }] });
  }
  /** Busy with a charge: leave them to it. */
  blowing(u: Unit): boolean {
    const j = this.jobs.get(u.id);
    return !!j && j.key.startsWith('blow') && this.tick - j.tick < 450;
  }
  firing(u: Unit): boolean {
    return this.jobs.get(u.id)?.kind === 'fire';
  }

  hold(u: Unit, facing: number, openFireAt?: number, kind: 'hold' | 'ambush' = 'hold'): void {
    if (this.blowing(u)) return;
    const key = `${kind}:${Math.round(facing * 4)}:${openFireAt === undefined ? '' : Math.round(openFireAt / 20)}`;
    if (this.jobs.get(u.id)?.key === key) return;
    this.note(u, key, kind, null);
    this.send(u, { order: kind, facing, ...(openFireAt === undefined ? {} : { openFireAt }) });
  }
  say(order: Order): void {
    this.orders.push(order);
  }
}
