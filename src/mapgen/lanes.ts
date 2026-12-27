import type { LineFeature, Vec2 } from '../shared/index.ts';
import { dist, length, nearest, pointAt, slice } from './geometry.ts';

/**
 * Sunken lanes, worn deep by centuries of carts. A lane is one line whose depth changes along it: it rises to the level of the next road at its
 * ends, and roads that meet it in the middle go down to it on a ramp of their own, so that everything with wheels or tracks can drive in and out.
 */
export interface LaneRoad { id: string; line: Vec2[]; width: number; sunken: number; vehicles: boolean }

const RAMP = 12;
/** Where the ground starts to fall towards the lane, measured from its edge. The battle rules let the sides fall over about one metre. */
const LIP = 0.7;

/** Metres between the upper edges. The floor is about a metre narrower on each side, and a Panther is 3.3 m wide. */
export function laneWidth(r: { width: number; sunken: number; vehicles: boolean }): number {
  return r.sunken > 0 ? Math.max(r.width + 1, r.vehicles ? 7.4 : 0) : r.width;
}

export function sunkenLines(roads: LaneRoad[], inMap: (p: Vec2, margin: number) => boolean): LineFeature[] {
  const out: LineFeature[] = [];
  const short = (total: number): number => Math.min(RAMP, total / 3);
  /** How deep a lane is at a place along it, without its neighbours. */
  const deep = (r: LaneRoad, along: number): number => {
    const total = length(r.line);
    const ramp = short(total);
    const from = inMap(r.line[0]!, 3) ? Math.min(1, along / ramp) : 1;
    const to = inMap(r.line.at(-1)!, 3) ? Math.min(1, (total - along) / ramp) : 1;
    return r.sunken * Math.max(0, Math.min(from, to));
  };
  const lanes = roads.filter((r) => r.sunken > 0);
  /** Where another lane is met: the place along the road, and how far from there the edge of that lane is. */
  const meetings = (r: LaneRoad, others: LaneRoad[]): { at: number; edge: number; depth: number }[] => {
    const found: { at: number; edge: number; depth: number }[] = [];
    const total = length(r.line);
    for (const b of others) {
      if (b === r) continue;
      let before = 1e9;
      let taken = -1e9;
      for (let s = 0; s <= total + 0.49; s += 0.5) {
        const at = Math.min(s, total);
        const p = pointAt(r.line, at);
        const n = nearest(b.line, p.at);
        const last = at >= total;
        // The closest point: from here on the way leads away again, or the road ends.
        const next = last ? 1e9 : nearest(b.line, pointAt(r.line, Math.min(total, at + 0.5)).at).d;
        if (n.d < 1.6 && n.d <= before && n.d <= next && at - taken > 10) {
          const depth = deep(b, n.along);
          if (depth > 0.35) {
            const way = pointAt(b.line, n.along).dir;
            const slant = Math.max(0.5, Math.abs(way.x * p.dir.y - way.y * p.dir.x));
            found.push({ at, edge: (laneWidth(b) / 2 - LIP) / slant, depth });
            taken = at;
          }
        }
        before = n.d;
      }
    }
    return found.sort((a, b) => a.at - b.at);
  };
  const put = (id: string, r: LaneRoad, wide: number, stops: [number, number][], height: number): void => {
    const total = length(r.line);
    const inside = stops.filter(([at]) => at >= -0.01 && at <= total + 0.01).sort((a, b) => a[0] - b[0]);
    if (inside.length < 2 || inside.at(-1)![0] - inside[0]![0] < 2) return;
    const depthAt = (at: number): number => {
      const k = Math.max(1, inside.findIndex(([s]) => s >= at));
      const [a, b] = [inside[k - 1]!, inside[k]!];
      return a[1] + ((b[1] - a[1]) * (at - a[0])) / (b[0] - a[0] || 1);
    };
    // The points of the road, and a point wherever the slope changes.
    const points: Vec2[] = [];
    const heights: number[] = [];
    const start = inside[0]![0];
    for (let k = 1; k < inside.length; k++) {
      if (inside[k]![0] - inside[k - 1]![0] < 0.05) continue;
      const piece = slice(r.line, inside[k - 1]![0], inside[k]![0]);
      if (points.length) piece.shift();
      points.push(...piece);
    }
    let along = start;
    points.forEach((p, i) => {
      if (i) along += dist(points[i - 1]!, p);
      heights.push(+depthAt(Math.min(along, inside.at(-1)![0])).toFixed(2));
    });
    out.push({ id, kind: 'sunkenLane', points, heights, width: +wide.toFixed(2), height: +height.toFixed(2), gaps: [] });
  };

  // Where lanes overlap, the deeper one counts, so a lane can simply run on to the middle of the one it meets.
  for (const r of lanes) {
    const total = length(r.line);
    const ramp = short(total);
    const met = meetings(r, lanes);
    const first = met.find((m) => m.at < 3);
    const last = met.find((m) => m.at > total - 3);
    const ease = (m: { edge: number; depth: number }): number => m.edge + 1 + Math.abs(m.depth - r.sunken) * 7;
    const stops: [number, number][] = [];
    if (first) stops.push([0, first.depth], [first.edge, first.depth], [Math.min(total / 2, ease(first)), r.sunken]);
    else stops.push(...((inMap(r.line[0]!, 3) ? [[0, 0], [ramp, r.sunken]] : [[0, r.sunken]]) as [number, number][]));
    if (last) stops.push([Math.max(total / 2, total - ease(last)), r.sunken], [total - last.edge, last.depth], [total, last.depth]);
    else stops.push(...((inMap(r.line.at(-1)!, 3) ? [[total - ramp, r.sunken], [total, 0]] : [[total, r.sunken]]) as [number, number][]));
    put(`${r.id}-lane`, r, laneWidth(r), stops, r.sunken);
  }
  // Level roads that meet a lane go down to it.
  for (const r of roads) {
    if (r.sunken > 0) continue;
    const total = length(r.line);
    meetings(r, lanes).forEach((m, k) => {
      const wide = r.vehicles ? Math.max(5.8, r.width + 1.6) : r.width + 1;
      const far = m.edge + 0.6 + m.depth * 7;
      if (total - m.at > 3) put(`${r.id}-ramp${k + 1}a`, r, wide, [[m.at, m.depth], [m.at + m.edge + 0.6, m.depth], [Math.min(total, m.at + far), 0]], m.depth / 2);
      if (m.at > 3) put(`${r.id}-ramp${k + 1}b`, r, wide, [[Math.max(0, m.at - far), 0], [m.at - m.edge - 0.6, m.depth], [m.at, m.depth]], m.depth / 2);
    });
  }
  return out;
}
