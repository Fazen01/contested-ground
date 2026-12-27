import type { BattleMap, Building, Rng } from '../../shared/index.ts';
import type { Shape } from './shape.ts';
import type { Rect, Site } from './plan.ts';
import { survey } from './plan.ts';
import { furnish } from './rooms.ts';
import { buildRoofs, tower } from './roofs.ts';
import { buildFloors, buildHeap, holds } from './ruins.ts';
import { buildPartitions, buildWalls } from './walls.ts';

export type { Rect };
export { cutAbove } from './walls.ts';

/**
 * Builds one house into the shape, with the damage it has now: walls that crumble stone by stone, floors on their joists, the frame of the roof under
 * what is left of its slates, and the heap around it. Returns the height of its highest point above its floor.
 * bits: a second shape for small things that nobody sees from far away.
 */
export function buildHouse(shape: Shape, map: BattleMap, b: Building, rng: Rng, bits: Shape): { top: number; flues: Site['flues'] } {
  const site = survey(shape, bits, map, b, rng);
  shape.base = bits.base = site.floor;
  buildWalls(site);
  buildFloors(site);
  buildPartitions(site);
  if (b.damage < 0.75 && !b.burnt) furnish(bits, b, site.rects, site.angle, site.world, site.thick, rng.fork('rooms'), (x, y, k) => holds(site, x, y, k));
  let top = buildRoofs(site);
  if (b.kind === 'church' && b.storeys === 1 && b.damage < 0.95 && !map.buildings.some((o) => o.id !== b.id && o.kind === 'church' && o.storeys > 1 && near(o, b) < 3)) top = Math.max(top, tower(site));
  buildHeap(site);
  return { top: top + 0.5, flues: site.flues };
}

/** Metres between the corners of one house and the outline of another, roughly. */
function near(a: Building, b: Building): number {
  let best = 1e9;
  for (const p of a.outline) b.outline.forEach((q, i) => {
    const r = b.outline[(i + 1) % b.outline.length]!;
    const [dx, dy] = [r.x - q.x, r.y - q.y];
    const t = Math.min(1, Math.max(0, ((p.x - q.x) * dx + (p.y - q.y) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(q.x + dx * t - p.x, q.y + dy * t - p.y));
  });
  return best;
}
