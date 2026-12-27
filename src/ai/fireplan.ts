import type { Vec2 } from '../shared/index.ts';
import { dist } from '../shared/index.ts';
import type { Unit } from './forces.ts';
import type { Mind } from './mind.ts';
import { seconds, threatsTo } from './mind.ts';
import type { Mover } from './mover.ts';
import { QUIET, spot } from './support.ts';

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
        this.at = null;
        this.looked = now + 25;
        return;
      }
      if (now < this.lifts) return;
      // They still have their heads down. Now or never.
      m.beliefs.soften(this.at, 50);
      this.at = null;
      main.forced = true;
      m.notes.push('The shells lift');
      return;
    }
    const c = main.course;
    if (!c || now < QUIET || now - this.looked < 8 || main.phase === 'flank' || main.phase === 'arrived') return;
    this.looked = now;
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
}
