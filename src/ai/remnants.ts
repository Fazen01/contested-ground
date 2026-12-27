import { dist } from '../shared/index.ts';
import type { Unit } from './forces.ts';
import type { Mind } from './mind.ts';
import { carefully, legRisk } from './mind.ts';
import { route } from './paths.ts';

/** Riflemen, engineers and scouts can fight in one team. Crews stay with their weapon. */
const FOOT = ['rifle', 'engineer', 'scout'];

/**
 * Three men here and four there are two targets and no squad. In the first quiet minute they become one: nobody covers when somebody moves otherwise, and after the next shell
 * a single man is left over. Whoever is busy, under fire, or would have to cross the view of a known enemy stays where he is.
 */
export class Remnants {
  private asked = -1e9;

  think(m: Mind, busy: string[]): void {
    const { desk, beliefs: b, t } = m;
    if (m.view.tick - this.asked < 80 || m.silent) return;
    this.asked = m.view.tick;
    const calm = (u: Unit) => FOOT.includes(u.kind) && u.men > 0 && !u.broken && !u.moving && u.pinned < 0.15 && !u.view.joined && !desk.bold.has(u.id) && !desk.away(u) && !busy.includes(u.id) && !desk.firing(u);
    const all = [...m.units.values()].filter(calm);
    const small = all.filter((u) => u.men <= 4 && u.strength < 0.7).sort((x, y) => x.men - y.men || x.id.localeCompare(y.id));
    for (const u of small) {
      if (b.tracks.some((x) => !x.beaten && x.sure > 0.4 && dist(x.at, u.at) < 130 && t.viewOf(x.at)[t.index(u.at)]! > 60)) continue;
      // Ten men are the most that one sergeant can lead, and a squad that is whole gains nothing.
      const host = all.filter((o) => o !== u && o.men <= 6 && o.men + u.men <= 9 && dist(o.at, u.at) < 75).sort((x, y) => dist(x.at, u.at) - dist(y.at, u.at) || x.id.localeCompare(y.id))[0];
      if (!host) continue;
      const way = route(t, t.index(u.at), t.index(host.at), carefully(m));
      if (!way || way.length * 4 > 110 || legRisk(m, way, 1) > 0.6) continue;
      desk.join(u, host);
      return;
    }
  }
}
