import type { Vec2 } from '../../shared/index.ts';

/** A team on the march is about this long, first man to last. */
const COLUMN = 90;

/**
 * The way that is still ahead of a team. The rules tell it from the last man on, and drawn like that the line would first run backwards from the sign and then turn round.
 * It starts at the point nearest to where the team stands now, but only as far along as a column is long: a way that comes back past the same place later must keep its loop.
 */
export function wayAhead(at: Vec2, path: Vec2[]): Vec2[] {
  let best = Infinity;
  let from = 0;
  let gone = 0;
  for (let i = 0; i + 1 < path.length && gone < COLUMN; i++) {
    const [a, b] = [path[i]!, path[i + 1]!];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const long = Math.hypot(dx, dy);
    const k = long ? Math.max(0, Math.min(1, ((at.x - a.x) * dx + (at.y - a.y) * dy) / (long * long))) : 0;
    const off = Math.hypot(at.x - a.x - dx * k, at.y - a.y - dy * k);
    if (off <= best) { best = off; from = i + (k > 0 ? 1 : 0); }
    gone += long;
  }
  return path.slice(from);
}
