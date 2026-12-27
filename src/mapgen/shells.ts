import type { LineFeature, MapScars, Vec2 } from '../shared/index.ts';
import { bounds, nearest } from './geometry.ts';

type Crater = MapScars['craters'][number];
type Standing = Pick<LineFeature, 'id' | 'kind' | 'points' | 'width' | 'gaps'>;

const STANDS: LineFeature['kind'][] = ['bocage', 'hedge', 'stoneWall', 'fence'];
/** From this radius on a shell takes the bank with it. */
const BIG = 2.1;

/** The hedge, bank, wall or fence that would still stand over this hole, and how far the hole has to move to lie beside it. */
export function under(c: Crater, lines: readonly Standing[], boxes?: readonly ReturnType<typeof bounds>[]): { line: Standing; along: number; off: number; from: Vec2 } | null {
  for (const [i, line] of lines.entries()) {
    if (!STANDS.includes(line.kind)) continue;
    const need = 0.8 * c.radius + line.width / 2;
    const box = boxes?.[i] ?? bounds(line.points);
    if (c.at.x < box.x0 - need || c.at.x > box.x1 + need || c.at.y < box.y0 - need || c.at.y > box.y1 + need) continue;
    const near = nearest(line.points, c.at);
    if (near.d < need && !line.gaps.some((g) => near.along > g.from - 0.3 && near.along < g.to + 0.3)) return { line, along: near.along, off: need - near.d, from: near.at };
  }
  return null;
}

/**
 * No hedge stands over a hole. Most craters lie beside the bank: a shell that comes in at a slant bursts in front of it or behind it. Where the shelling was worst a few big ones have really
 * torn it open, and there is a gap in it, for the rules as well as for the eye. Only a few, because each is a new way in.
 */
export function besideHedges(craters: readonly Crater[], lines: readonly Standing[], worst: (p: Vec2) => number, free: (c: Crater) => boolean): { craters: Crater[]; gaps: MapScars['gaps'] } {
  const boxes = lines.map((l) => bounds(l.points));
  const big = craters.flatMap((c) => {
    const hit = c.radius >= BIG ? under(c, lines, boxes) : null;
    return hit && ['bocage', 'hedge'].includes(hit.line.kind) ? [{ c, hit }] : [];
  }).sort((a, b) => worst(b.c.at) * b.c.radius - worst(a.c.at) * a.c.radius);
  const torn = new Map<Crater, MapScars['gaps'][number]>();
  for (const { c, hit } of big) {
    if (torn.size >= Math.min(4, Math.ceil(big.length / 3))) break;
    if ([...torn.keys()].some((o) => Math.hypot(o.at.x - c.at.x, o.at.y - c.at.y) < 60)) continue;
    // Not where two banks meet: the other one would still stand.
    if (under(c, lines.filter((l) => l !== hit.line))) continue;
    const half = c.radius * 0.85;
    torn.set(c, { lineId: hit.line.id, from: +(hit.along - half).toFixed(1), to: +(hit.along + half).toFixed(1) });
  }
  const out: Crater[] = [];
  for (const c of craters) {
    if (torn.has(c)) {
      out.push(c);
      continue;
    }
    let now = c;
    let hit = under(now, lines, boxes);
    for (let tries = 0; hit && tries < 4; tries++) {
      const d = Math.hypot(now.at.x - hit.from.x, now.at.y - hit.from.y);
      // Right on the line it goes to the side its own place says, always the same one.
      const [nx, ny] = d > 0.05 ? [(now.at.x - hit.from.x) / d, (now.at.y - hit.from.y) / d] : [Math.sin(c.at.x * 7), Math.cos(c.at.x * 7)];
      now = { ...now, at: { x: +(now.at.x + nx * (hit.off + 0.45)).toFixed(1), y: +(now.at.y + ny * (hit.off + 0.45)).toFixed(1) } };
      hit = under(now, lines, boxes);
    }
    if (!hit && (now === c || free(now))) out.push(now);
  }
  return { craters: out, gaps: [...torn.values()] };
}
