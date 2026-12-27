import type { Vec2 } from '../shared/index.ts';
import { dist } from '../shared/index.ts';
import type { Unit } from './forces.ts';
import type { Mind } from './mind.ts';
import { seconds, threatsTo } from './mind.ts';
import type { Mover } from './mover.ts';
import { QUIET, bombs, spot } from './support.ts';

/** Seconds from the call until the last shell: ranging takes two times 23 seconds, then the battery fires. */
const RANGING = 46;
const EFFECT = 48;

/**
 * Artillery before an attack. The shells must fall on those who command the way ahead, and they must stop just when the main
 * body stands at its last cover, no sooner. Until then everybody keeps clear of the place.
 */
export class FirePlan {
  private at: Vec2 | null = null;
  private lifts = 0;
  private safe = 120;
  private looked = -1e9;
  /** Fired by the map before anybody has met the enemy. Then nobody waits for the end of it. */
  private early = false;
  /** How many missions have been fired that way. */
  private prepared = 0;
  /** Places that nobody could direct shells at. */
  private blind: Vec2[] = [];
  private from = 0;
  private called: { asset: string; missions: number; at: number } | null = null;

  get active(): boolean {
    return this.at !== null;
  }
  /** The last point of a group's way that stays clear of the shells. */
  limit(m: Mind, g: Mover): number {
    if (!this.at || !g.course) return Infinity;
    const way = g.course.way;
    for (let k = g.at; k < way.length; k++) if (dist(m.t.centre(way[k]!), this.at) < this.safe) return Math.max(g.at, k - 1);
    return Infinity;
  }

  think(m: Mind, main: Mover): void {
    const now = seconds(m);
    if (this.at) {
      // Refused: the battery is still standing there with all its shells.
      const c = this.called;
      if (c && now - c.at > 3 && now - c.at < 12 && m.view.support.some((s) => s.asset.id === c.asset && s.state === 'ready' && s.asset.missions === c.missions)) {
        this.blind.push(this.at);
        this.at = null;
        this.looked = now + 25;
        if (this.early) this.prepared--;
        this.early = false;
        return;
      }
      if (now < this.lifts) return;
      m.beliefs.soften(this.at, 50);
      this.at = null;
      // They still have their heads down. Now or never.
      if (!this.early) main.forced = true;
      this.early = false;
      m.notes.push('The shells lift');
      return;
    }
    const c = main.course;
    if (!c || now < QUIET || now - this.looked < 8 || main.phase === 'flank' || main.phase === 'arrived') return;
    this.looked = now;
    if (this.prepared < 2 && this.prepare(m, main, now)) return;
    if (this.aircraft(m, now)) return;
    const ready = m.view.support.find((s) => s.state === 'ready' && s.asset.missions > 0 && (s.asset.kind === 'howitzerBattery' || s.asset.kind === 'mortarBattery'));
    if (!ready) return;
    const { way, ahead } = c;
    const here = way[Math.min(main.at, way.length - 1)]!;
    const stretch = way.slice(main.at + 6, main.at + 80);
    if (stretch.length < 6) return;
    const safe = ready.asset.kind === 'howitzerBattery' ? 104 : 75;
    const own = [...m.units.values()].filter((u) => u.men > 0);
    const eyes = own.filter((u) => !u.broken && u.pinned < 0.6 && u.kind !== 'mortar' && u.kind !== 'vehicle');
    const threats = threatsTo(m, stretch);
    const last = way.length - main.at < 85;
    let best: { at: Vec2; spotter: Unit; v: number; takes: number } | null = null;
    for (const x of threats.slice(0, 12)) {
      if (this.blind.some((q) => dist(q, x.at) < 25)) continue;
      if (own.some((u) => dist(u.at, x.at) < safe - (m.t.cover[m.t.index(u.at)]! > 0.6 ? 8 : -6))) continue;
      const spotter = [...eyes].sort((a, b) => spot(m, b, x.at) - spot(m, a, x.at) || a.id.localeCompare(b.id))[0];
      const sees = spotter ? spot(m, spotter, x.at) : 0;
      const officer = sees > 0.3 ? spotter! : eyes.find((u) => u.kind === 'platoonHq' || u.kind === 'companyHq');
      if (!officer) continue;
      const led = officer.kind === 'platoonHq' || officer.kind === 'companyHq';
      const takes = ready.asset.delaySeconds * (led ? 1 : 1.5) + (sees > 0.3 ? RANGING : 0) + EFFECT;
      let k = main.at;
      while (k < way.length && dist(m.t.centre(way[k]!), x.at) > safe) k++;
      if (main.phase !== 'look' && main.phase !== 'gather' && main.next >= k) continue;
      const eta = k < way.length ? (ahead[here]! - ahead[way[k]!]!) * 1.5 : 60;
      // Too early, and they have forgotten the shells before anybody comes. Too late, and a company waits for minutes in the open:
      // measured, that costs more than the shells are worth.
      if (eta > takes + 60 || eta < takes - 45) continue;
      const w = threats.reduce((a, y) => a + Math.max(0, 1 - dist(y.at, x.at) / 60) * y.weight * (y.track ? 1.5 : 0.8), 0);
      // By the map they fall anywhere within eighty metres. Waiting for them costs time as well.
      const v = w * (sees > 0.3 ? 1 : 0.5) - (Math.max(0, takes - eta) / 200) * 0.06;
      if (!best || v > best.v) best = { at: x.at, spotter: officer, v, takes };
    }
    if (!best || best.v < (last ? 0.07 : 0.14)) return;
    this.at = { ...best.at };
    this.safe = safe;
    this.lifts = now + best.takes;
    this.called = { asset: ready.asset.id, missions: ready.asset.missions, at: now };
    m.beliefs.ownFire.push({ at: { ...best.at }, tick: m.view.tick + 900, radius: 150 });
    m.desk.say({ type: 'support', asset: ready.asset.id, at: { ...best.at }, spotter: best.spotter.id, radius: 38 });
    m.notes.push(`Shells on ${Math.round(best.at.x)}, ${Math.round(best.at.y)} before the attack`);
  }

  /** Bombs on a post that somebody has in sight. Until they have fallen nobody goes near it. */
  private aircraft(m: Mind, now: number): boolean {
    const b = bombs(m);
    if (!b || this.blind.some((q) => dist(q, b.at) < 25)) return false;
    this.at = b.at;
    this.safe = 135;
    this.lifts = now + b.seconds;
    this.called = { asset: b.asset, missions: b.missions, at: now };
    m.beliefs.ownFire.push({ at: b.at, tick: m.view.tick + 10 * b.seconds, radius: 120 });
    m.desk.say({ type: 'support', asset: b.asset, at: b.at, spotter: b.spotter.id, radius: 30 });
    m.notes.push(`Called airStrike on ${Math.round(b.at.x)}, ${Math.round(b.at.y)}`);
    return true;
  }

  /**
   * In hedge country the enemy is only met when he is too close for shells. So the first ones fall before that, by the map: on the
   * place along the way where most of them should be. They hit few men, but these are missing later.
   */
  private prepare(m: Mind, main: Mover, now: number): boolean {
    const assets = m.view.support.filter((s) => s.state === 'ready' && s.asset.missions > 0 && (s.asset.kind === 'howitzerBattery' || s.asset.kind === 'mortarBattery'));
    this.from ||= m.rng.fork('preparation').range(QUIET + 5, 260);
    const { way } = main.course!;
    // The last mission is kept for what the company really meets. But halfway there it is time for it: later their own men are too close.
    if (now < this.from || (assets.reduce((a, s) => a + s.asset.missions, 0) < 2 && (main.at < way.length * 0.35 || now < this.from + 200)) || assets.length === 0) return false;
    const gun = assets.find((s) => s.asset.kind === 'howitzerBattery') ?? assets[0]!;
    const safe = gun.asset.kind === 'howitzerBattery' ? 104 : 75;
    const own = [...m.units.values()].filter((u) => u.men > 0);
    const eyes = own.filter((u) => !u.broken && u.pinned < 0.6 && (u.kind === 'platoonHq' || u.kind === 'companyHq'));
    if (eyes.length === 0) return false;
    const doubts = [...m.beliefs.suspects(40, 0.06).map((x) => ({ at: x.at, p: x.p })),
      ...m.beliefs.tracks.filter((x) => !x.beaten && x.guess !== 'tank' && x.loose < 40).map((x) => ({ at: x.at, p: 1.4 * x.sure }))];
    let best: { at: Vec2; v: number; spotter: Unit; sees: number } | null = null;
    for (const x of doubts) {
      // By the map they fall anywhere within eighty metres.
      if (own.some((u) => dist(u.at, x.at) < safe + 50) || this.blind.some((q) => dist(q, x.at) < 25)) continue;
      const near = Math.min(...way.slice(main.at).map((c) => dist(m.t.centre(c), x.at)));
      const spotter = [...eyes].sort((a, b) => spot(m, b, x.at) - spot(m, a, x.at) || a.id.localeCompare(b.id))[0]!;
      const sees = spot(m, spotter, x.at);
      const v = doubts.reduce((a, y) => a + y.p * Math.max(0, 1 - dist(y.at, x.at) / 65), 0) * (near < 100 ? 1 : 0.4) * (sees > 0.3 ? 1.4 : 1);
      if (!best || v > best.v) best = { at: x.at, v, spotter, sees };
    }
    if (!best || best.v < 0.8) return false;
    this.prepared++;
    this.early = true;
    this.at = { ...best.at };
    this.safe = safe + (best.sees > 0.3 ? 0 : 40);
    this.lifts = now + gun.asset.delaySeconds + (best.sees > 0.3 ? RANGING : 0) + EFFECT;
    this.called = { asset: gun.asset.id, missions: gun.asset.missions, at: now };
    m.beliefs.ownFire.push({ at: { ...best.at }, tick: m.view.tick + 900, radius: 170 });
    m.desk.say({ type: 'support', asset: gun.asset.id, at: { ...best.at }, spotter: best.spotter.id, radius: 38 });
    m.notes.push(`Preparatory fire on ${Math.round(best.at.x)}, ${Math.round(best.at.y)}`);
    return true;
  }
}
