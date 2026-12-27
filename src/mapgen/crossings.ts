import type { LineKind, Vec2 } from '../shared/index.ts';
import { dist } from './geometry.ts';

interface Barrier { kind: LineKind; points: Vec2[]; gaps: { from: number; to: number }[] }

/** Men look for the next opening within a few steps, so a described path need not hit it exactly. */
const NEARBY = 18;

/** Where a path meets a hedge bank or wall with no opening nearby. */
export function crossings<T extends Barrier>(lines: readonly T[], path: readonly Vec2[]): { line: T; along: number }[] {
  const out: { line: T; along: number }[] = [];
  for (const line of lines) {
    if (line.kind !== 'bocage' && line.kind !== 'stoneWall') continue;
    let done = 0;
    for (let i = 1; i < line.points.length; i++) {
      const a = line.points[i - 1]!;
      const b = line.points[i]!;
      const len = dist(a, b);
      for (let k = 1; k < path.length; k++) {
        const c = path[k - 1]!;
        const d = path[k]!;
        const den = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
        if (Math.abs(den) < 1e-9) continue;
        const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / den;
        const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / den;
        if (t < 0 || t >= 1 || u < 0 || u >= 1) continue;
        const along = done + t * len;
        if (along > 4 && !line.gaps.some((g) => along > g.from - NEARBY && along < g.to + NEARBY)) out.push({ line, along });
      }
      done += len;
    }
  }
  return out;
}
