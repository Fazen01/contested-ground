import type { Order, OrderKind, SideView, TeamOrder, Vec2 } from '../shared/index.ts';
import { dist, headingTo } from '../shared/index.ts';
import type { Unit } from './forces.ts';
import { route, wayPoints } from './paths.ts';
import type { Terrain } from './terrain.ts';

interface Job { key: string; kind: OrderKind; to: Vec2 | null; aim?: Vec2; tick: number; tries: number; facing?: number; openFireAt?: number | undefined; then?: { facing: number; openFireAt?: number } }

const URGENT: Partial<Record<OrderKind, number>> = { sneak: 0, move: 1, advance: 2, fast: 3, fallBack: 3, assault: 4 };

/** Writes the orders. Never gives the same order twice, and notices when a team did not carry it out. */
export class Desk {
  orders: Order[] = [];
  tick = 0;
  /** Teams that threw or fired smoke without any smoke appearing. */
  readonly noSmoke = new Set<string>();
  private jobs = new Map<string, Job>();
  /** The cells of the ways that are being walked, so that a platoon does not become one long clump. */
  private ways = new Map<string, { cells: number[]; from: Vec2; tick: number }>();
  private queue = new Map<string, number>();
  private readonly units = new Map<string, Unit>();
  /** May this team go this way now? Asked before anybody gets up for a march. The answer is who bars the way, or null. */
  gate: ((u: Unit, cells: number[]) => string | null) | null = null;
  /** Teams for whom that does not count: they go around a post or storm it, while others keep it down. */
  readonly bold = new Set<string>();
  /** Who has been told to wait, and since when. */
  private held = new Map<string, { since: number; cell: number; again: number; by: string }>();
  /** Teams on their way out of shellfire, and until when nobody calls them back. */
  private out = new Map<string, number>();
  private deaf = new Map<string, { n: number; until: number }>();
  private readonly t: Terrain;

  constructor(t: Terrain) {
    this.t = t;
  }
  /** Start of a round of orders. Teams that have arrived turn towards the enemy and settle in. */
  open(view: SideView, units: Iterable<Unit>): void {
    this.tick = view.tick;
    this.orders = [];
    this.bold.clear();
    this.units.clear();
    for (const u of units) {
      this.units.set(u.id, u);
      if (!u.moving && this.tick - (this.ways.get(u.id)?.tick ?? 0) > 60) this.ways.delete(u.id);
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
    return !this.queue.has(u.id) && !this.away(u) && (!j?.to || dist(u.at, j.to) < within);
  }
  /** Sent somewhere, but it does not get there. */
  stuck(u: Unit): boolean {
    const j = this.jobs.get(u.id);
    return !!j?.to && j.tries >= 3 && !this.there(u, 12);
  }

  /** Move to a cell along the cheapest way. Returns false if there is none. */
  go(u: Unit, cell: number, pace: OrderKind, price: (i: number) => number, facing?: number, openFireAt?: number, now = false, via: Vec2[] = []): boolean {
    if (this.blowing(u) || (!now && this.away(u) && pace !== 'assault' && pace !== 'fallBack')) return true;
    const to = this.t.centre(cell);
    const key = `go:${cell}`;
    const j = this.jobs.get(u.id);
    if (j?.key === key) {
      if (dist(u.at, to) < 8) return true;
      const age = this.tick - j.tick;
      if (u.moving || age < 60) {
        // Same goal, other pace: only a more urgent one is worth a new order.
        if (URGENT[pace]! <= URGENT[j.kind]! || (age < 80 && !now)) return true;
      } else if (age < 60 * (1 + j.tries)) return true;
    }
    // They have been there for a while, and are shooting from it. Whoever is told to run where he lies gets up under fire for nothing.
    if (j && !j.to && !u.moving && dist(u.at, to) < 8 && pace !== 'assault') return true;
    let path: Vec2[] = [...via, to];
    // Drivers find their own way through the gates, they know best how wide their tank is.
    if (u.kind !== 'vehicle') {
      // Told to wait a moment ago. The way is not looked at again every second.
      const wait = this.held.get(u.id);
      if (!now && wait && wait.cell === cell && this.tick < wait.again) return true;
      const cells = route(this.t, this.t.index(u.at), cell, this.apart(u, price));
      if (!cells) return false;
      if ((pace === 'move' || pace === 'advance') && this.inTheWay(u, cells)) return true;
      if (!now && this.gate && pace !== 'assault' && pace !== 'fallBack' && pace !== 'sneak' && !this.bold.has(u.id)) {
        // Two minutes and a half, then somebody has to decide: a company cannot lie there for ever because of one gun.
        const since = wait?.since ?? this.tick;
        const by = this.tick - since < 1500 ? this.gate(u, cells) : null;
        if (by !== null) {
          this.held.set(u.id, { since, cell, again: this.tick + 50, by });
          return true;
        }
        this.held.delete(u.id);
      }
      this.queue.delete(u.id);
      this.ways.set(u.id, { cells, from: { ...u.at }, tick: this.tick });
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

  /** A little dearer where others walk: with two gaps in a hedge they use both, and one shell does not catch two teams. */
  private apart(u: Unit, price: (i: number) => number): (i: number) => number {
    const used = new Set<number>();
    for (const [id, w] of this.ways) {
      if (id === u.id) continue;
      for (const c of w.cells) for (const i of [c, c - 1, c + 1, c - this.t.cols, c + this.t.cols]) used.add(i);
    }
    return used.size === 0 ? price : (i) => price(i) * (used.has(i) ? 1.15 : 1);
  }
  /** On the same way as somebody who has only just left: let him get ahead first. A column goes quicker than a crowd. */
  private inTheWay(u: Unit, cells: number[]): boolean {
    const first = new Set(cells.slice(0, 12));
    const waited = this.tick - (this.queue.get(u.id) ?? this.tick);
    if (waited > 400) return false;
    for (const [id, w] of this.ways) {
      const f = this.units.get(id);
      if (id === u.id || !f || !f.moving && this.tick - w.tick > 60 || f.men === 0 || dist(f.at, u.at) > 17 || dist(w.from, u.at) > 25) continue;
      if (w.cells.slice(0, 12).filter((c) => first.has(c)).length < 5) continue;
      if (!this.queue.has(u.id)) this.queue.set(u.id, this.tick);
      return true;
    }
    return false;
  }

  /** For whom have teams been waiting for so many seconds, and how many of them? */
  barred(least: number): Map<string, number> {
    const out = new Map<string, number>();
    for (const [id, w] of this.held) {
      const u = this.units.get(id);
      if (u && !u.moving && this.tick < w.again + 30 && this.tick - w.since > least * 10) out.set(w.by, (out.get(w.by) ?? 0) + 1);
    }
    return out;
  }
  /** What is left of the way that somebody is walking. */
  rest(u: Unit): number[] {
    const cells = this.ways.get(u.id)?.cells ?? [];
    let at = 0;
    cells.forEach((c, k) => { if (dist(this.t.centre(c), u.at) < dist(this.t.centre(cells[at]!), u.at)) at = k; });
    return cells.slice(at);
  }

  /** Caught in the open on the march: get through it at a run, by the best way as things look now. */
  hurry(u: Unit, price: (i: number) => number): void {
    const j = this.jobs.get(u.id);
    if (!j?.to || (j.kind !== 'move' && j.kind !== 'advance')) return;
    this.go(u, this.t.index(j.to), 'fast', price, j.then?.facing, j.then?.openFireAt, true);
  }

  /** Out of the shells, now, and nobody asks them to come back before it is quiet there. */
  leave(u: Unit, cell: number, price: (i: number) => number, facing: number): void {
    this.go(u, cell, 'fast', price, facing, undefined, true);
    this.out.set(u.id, this.tick + 500);
  }
  /** Straight at them. No way with corners: they climb their hedge side by side and run. */
  charge(u: Unit, at: Vec2): void {
    const j = this.jobs.get(u.id);
    if (j?.kind === 'assault' && j.aim && dist(j.aim, at) < 9 && (u.moving || this.tick - j.tick < 80)) return;
    this.queue.delete(u.id);
    this.ways.delete(u.id);
    this.note(u, `charge:${Math.round(at.x)}:${Math.round(at.y)}`, 'assault', { ...at });
    this.jobs.get(u.id)!.aim = { ...at };
    this.send(u, { order: 'assault', path: [{ ...at }] });
  }

  /** Over to another small team, to become one with it. Nobody gives them anything else to do before they are there. */
  join(u: Unit, host: Unit): void {
    this.queue.delete(u.id);
    this.note(u, `join:${host.id}`, 'move', { ...host.at });
    this.send(u, { order: 'move', targetTeam: host.id });
    for (const x of [u, host]) this.out.set(x.id, this.tick + 700);
  }
  away(u: Unit): boolean {
    return (this.out.get(u.id) ?? -1) > this.tick;
  }

  /** Fire on a spot, seen or only suspected. With the id of a contact, the fire follows it. */
  fire(u: Unit, at: Vec2, kind: 'fire' | 'smoke' = 'fire', contact?: string): void {
    if (this.blowing(u) || (u.moving && this.away(u))) return;
    const j = this.jobs.get(u.id);
    const same = j?.kind === kind && j.aim !== undefined && dist(j.aim, at) < (u.kind === 'mortar' ? 25 : 10);
    // A mortar needs a minute to find the range. Changing the target all the time means never hitting anything.
    if (u.kind === 'mortar' && kind === 'fire' && j?.kind === 'fire' && u.view.order === 'fire' && this.tick - j.tick < 1200) return;
    // Ten seconds on one target at least.
    if (!same && u.kind !== 'mortar' && kind === 'fire' && j?.kind === 'fire' && u.view.order === 'fire' && this.tick - j.tick < 120) return;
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
  /** Climb on. They ride until they get another order, or until somebody shoots. */
  mount(u: Unit, tank: string): void {
    const key = `mount:${tank}`;
    const j = this.jobs.get(u.id);
    if (j?.key === key && this.tick - j.tick < 450) return;
    this.note(u, key, 'move', null);
    this.send(u, { order: 'move', targetTeam: tank });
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

  /**
   * Stay and watch. Men who get a new word every few seconds do nothing well, so small differences are not worth an order, a team
   * that fires keeps firing for a while, and nobody goes back into hiding in the middle of a fight. `now` = cease fire at once.
   */
  hold(u: Unit, facing: number, openFireAt?: number, kind: 'hold' | 'ambush' = 'hold', now = false): void {
    if (this.blowing(u) || (u.moving && this.away(u))) return;
    const j = this.jobs.get(u.id);
    const age = this.tick - (j?.tick ?? -1e9);
    if (j && !now) {
      if (j.kind === 'fire' && age < 200) return;
      if (j.kind === 'hold' && kind === 'ambush' && !j.to && age < 600) return;
      if (j.kind === kind && j.facing !== undefined && Math.cos(j.facing - facing) > 0.88 && Math.abs((j.openFireAt ?? 1000) - (openFireAt ?? 1000)) < 45) return;
      if (j.kind === kind && age < 80) return;
    }
    const key = `${kind}:${Math.round(facing * 4)}:${openFireAt === undefined ? '' : Math.round(openFireAt / 20)}`;
    if (j?.key === key) return;
    this.note(u, key, kind, null);
    Object.assign(this.jobs.get(u.id)!, { facing, openFireAt });
    this.send(u, { order: kind, facing, ...(openFireAt === undefined ? {} : { openFireAt }) });
  }
  say(order: Order): void {
    this.orders.push(order);
  }
}
