import type { Vec2 } from '../shared/index.ts';
import { dist, headingTo } from '../shared/index.ts';
import type { Unit } from './forces.ts';
import type { Mind } from './mind.ts';
import { byWay, drivable, pickSpots, seconds } from './mind.ts';
import type { Mover } from './mover.ts';
import { TANK } from './terrain.ts';
import type { Reach } from './wheels.ts';

/** Something a tank should shoot at. */
export interface Prey { at: Vec2; cell: number; w: number; id?: string }

/**
 * Tanks in an attack, one field at a time, as the Americans learned it in July 1944: while the riflemen get ready behind a hedge, the tank comes up
 * to a gate beside them, shoots at the hedge on the other side, goes on shooting while they cross, and follows when they are over.
 * It never leads, and it never stands anywhere without infantry. A tank that looks for a better place every minute has never fired.
 */
export class Escort {
  /** Where each of them stands or goes to, and for which stop of the infantry. */
  private posts = new Map<string, { stop: number; marks: number; cell: number; sec: number; tries: number }>();
  /** Places a driver could not reach. */
  private shut = new Map<string, Vec2[]>();

  /** On the way to a place from which it can help: worth waiting for. */
  coming(m: Mind, u: Unit): boolean {
    const p = this.posts.get(u.id);
    return !!p && u.moving && p.cell >= 0 && seconds(m) - p.sec < 75;
  }

  think(m: Mind, u: Unit, main: Mover, prey: Prey[], taken: Map<string, number>): void {
    const c = main.course;
    const state = u.view.vehicle?.state;
    if (!c || !state) return;
    const now = seconds(m);
    const { t, beliefs: b } = m;
    const here = t.index(u.at);
    const list = prey.filter((x) => dist(x.at, u.at) < 420).slice(0, 8).map((x) => ({ ...x, v: t.viewFrom(x.cell, 1.1, TANK) }));
    const post = this.posts.get(u.id);
    const marks = main.firing.length > 0 || main.softening >= 0 ? 1 : 0;
    const fresh = !post || post.stop !== main.at || post.marks < marks || now - post.sec > 100;
    const sees = (i: number): number => {
      let s = 0;
      for (const x of list) {
        const d = dist(t.centre(i), x.at);
        s += x.w * (x.v[i]! / 255) * (d < 35 ? 0.15 : d < 280 ? 1 : 0.6);
      }
      return Math.min(s, 2.2);
    };
    const now0 = sees(here);
    // As long as it hits something from where it stands, it stays there. Only when the others are a field further on it follows.
    // When they have one post under fire, the tank belongs to those who lie nearest to it, not to a point on the way.
    const stop = this.anchor(m, main) ?? t.centre(c.way[Math.min(main.at, c.way.length - 1)]!);
    const useful = now0 > 0.35 && dist(u.at, stop) < 170;
    if (!u.moving && state !== 'immobilised' && fresh && !useful && now - (post?.sec ?? -1e9) > 20) {
      const closed = this.shut.get(u.id) ?? [];
      if (post && post.cell >= 0 && dist(u.at, t.centre(post.cell)) > 15 && !closed.some((p) => dist(p, t.centre(post.cell)) < 5)) this.shut.set(u.id, [...closed, t.centre(post.cell)].slice(-8));
      const { cell, reach } = this.place(m, u, main, sees, stop);
      this.posts.set(u.id, { stop: main.at, marks, cell: cell ?? -1, sec: now, tries: 0 });
      if (cell !== undefined && t.gap(cell, here) > 9) {
        const aim = list.reduce<(typeof list)[number] | null>((a, x) => (!a || x.w * x.v[cell]! > a.w * a.v[cell]! ? x : a), null);
        m.desk.go(u, cell, 'move', () => 1, headingTo(t.centre(cell), aim?.at ?? m.ground.places[0]!.at), undefined, false, byWay(m, u, reach, cell));
        return;
      }
    }
    if (u.moving && !(m.desk.job(u.id)?.kind === 'fire')) return;
    // The best target that nobody else shoots at yet.
    let best: (typeof list)[number] | null = null;
    let top = 0.12;
    for (const x of list) {
      const d = dist(u.at, x.at);
      const v = (x.v[here]! / 255) * x.w * (d < 25 ? 0.4 : 1) / (1 + 0.6 * (taken.get(key(x)) ?? 0)) * (m.desk.job(u.id)?.aim && dist(m.desk.job(u.id)!.aim!, x.at) < 12 ? 1.4 : 1);
      if (v > top) [top, best] = [v, x];
    }
    if (best) {
      taken.set(key(best), (taken.get(key(best)) ?? 0) + 1);
      m.desk.fire(u, best.at, 'fire', best.id);
    } else if (m.desk.firing(u)) m.desk.hold(u, headingTo(u.at, list[0]?.at ?? m.ground.places[0]!.at));
    b.ownFire = b.ownFire.filter((f) => f.tick > m.view.tick - 1500);
    if (best) b.ownFire.push({ at: { ...best.at }, tick: m.view.tick, radius: 22 });
  }

  private anchor(m: Mind, main: Mover): Vec2 | null {
    const f = main.flank;
    if (!f) return null;
    const near = f.fixers.map((id) => m.units.get(id)).filter((u): u is Unit => !!u && u.men > 0 && !u.broken && !u.moving && u.kind !== 'vehicle').sort((x, y) => dist(x.at, f.at) - dist(y.at, f.at));
    return near[0] ? near[0].at : null;
  }

  /** A place level with the infantry or behind it, that sees the hedge in question, and where nobody can creep up. */
  private place(m: Mind, u: Unit, main: Mover, sees: (i: number) => number, stop: Vec2): { cell: number | undefined; reach: Reach } {
    const { t, beliefs: b } = m;
    const c = main.course!;
    const front = c.ahead[c.way[Math.min(main.at, c.way.length - 1)]!]!;
    // Ground that the infantry has searched. Not one step further than somebody who lies there already.
    const posted = [...m.units.values()].filter((o) => o.men > 1 && !o.broken && !o.moving && (o.kind === 'rifle' || o.kind === 'engineer' || o.kind === 'machineGun' || o.kind === 'scout')).map((o) => ({ at: o.at, ahead: c.ahead[t.index(o.at)]! }));
    const safe = (i: number): boolean => c.ahead[i]! > front - 7 || posted.some((o) => c.ahead[i]! > o.ahead - 5 && dist(o.at, t.centre(i)) < 45);
    const reach = drivable(m, u, 240, safe);
    const closed = this.shut.get(u.id) ?? [];
    const friends = [...m.units.values()].filter((o) => o.men > 0 && !o.broken && o.kind !== 'vehicle' && o.kind !== 'mortar').map((o) => o.at);
    const doubts = b.suspects(16, 0.12);
    const guns = b.tracks.filter((x) => !x.beaten && x.sure > 0.3 && (x.guess === 'gun' || x.guess === 'tank')).map((x) => ({ x, v: t.viewAt(x.at, 1.6, TANK) }));
    const others = [...m.units.values()].filter((o) => o.id !== u.id && o.kind === 'vehicle' && o.men > 0).map((o) => m.desk.job(o.id)?.to ?? o.at);
    const worth = (i: number): number => {
      const cost = reach.cost[i]!;
      const p = t.centre(i);
      if (!Number.isFinite(cost) || !safe(i) || closed.some((q) => dist(p, q) < 14)) return -Infinity;
      let bad = friends.some((f) => dist(f, p) < 55) ? 0 : 1.1;
      for (const s of doubts) if (dist(s.at, p) < 60) bad += s.p * 0.8;
      for (const tr of b.tracks) if (!tr.beaten && tr.sure > 0.3 && tr.guess !== 'machineGun' && dist(tr.at, p) < 60) bad += 0.7;
      for (const g of guns) bad += (g.v[i]! / 255) * 1.2 * g.x.sure;
      return 1.5 * sees(i) - bad - cost * 0.005 + t.hide[i]! * 0.1 - dist(p, stop) * 0.002;
    };
    const best = pickSpots(t, stop, 135, 1, worth, 16, others)[0];
    if (best !== undefined && worth(best) > 0.25) return { cell: best, reach };
    // Nothing to shoot at from anywhere: it comes along behind the others, out of sight.
    const cell = pickSpots(t, stop, 110, 1, (i, d) => (!Number.isFinite(reach.cost[i]!) || !safe(i) || closed.some((q) => dist(t.centre(i), q) < 14) ? -Infinity
      : t.hide[i]! * 0.3 - b.known[i]! - d * 0.012 - reach.cost[i]! * 0.004 - (d < 14 ? 0.3 : 0)), 16, others)[0];
    return { cell, reach };
  }
}
const key = (x: Prey): string => x.id ?? `${Math.round(x.at.x / 10)}:${Math.round(x.at.y / 10)}`;
