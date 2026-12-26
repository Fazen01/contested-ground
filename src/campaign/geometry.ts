import type { Vec2 } from '../shared/index.ts';

/**
 * Outlines for the regions: every spot belongs to the nearest centre, inside the ground that is fought over. Border lines are bent a
 * little, the same way for both neighbours, so that they look drawn along hedges and brooks and still leave no holes.
 */
export function outlines(centres: Vec2[], ground: Vec2[]): Vec2[][] {
  return centres.map((c, i) => {
    let cell = ground;
    centres.forEach((o, j) => {
      if (i !== j) cell = clip(cell, c, o);
    });
    return cell.flatMap((p, k) => bend(p, cell[(k + 1) % cell.length]!));
  });
}

/** Keeps the part of a shape that is nearer to a than to b. */
function clip(shape: Vec2[], a: Vec2, b: Vec2): Vec2[] {
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const side = (p: Vec2) => (p.x - mid.x) * (b.x - a.x) + (p.y - mid.y) * (b.y - a.y);
  const out: Vec2[] = [];
  shape.forEach((p, k) => {
    const q = shape[(k + 1) % shape.length]!;
    const sp = side(p);
    const sq = side(q);
    if (sp <= 0) out.push(p);
    if (sp < 0 !== sq < 0 && sp !== sq) {
      const f = sp / (sp - sq);
      out.push({ x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f });
    }
  });
  return out;
}

/** The start of an edge and a few points along it, moved sideways. The result does not depend on the direction of the edge. */
function bend(p: Vec2, q: Vec2): Vec2[] {
  const len = Math.hypot(q.x - p.x, q.y - p.y);
  const n = Math.floor(len / 28);
  const flip = p.x > q.x || (p.x === q.x && p.y > q.y);
  const a = flip ? q : p;
  const b = flip ? p : q;
  const seed = Math.round(a.x) * 73 + Math.round(a.y) * 179 + Math.round(b.x) * 283 + Math.round(b.y) * 419;
  const points: Vec2[] = [];
  for (let k = 1; k < n; k++) {
    const f = k / n;
    const w = Math.sin(seed * 0.7 + k * 2.1) * 5 + Math.sin(seed * 1.3 + k * 0.9) * 7;
    const fade = Math.min(1, f * 4, (1 - f) * 4);
    points.push({ x: a.x + (b.x - a.x) * f - ((b.y - a.y) / len) * w * fade, y: a.y + (b.y - a.y) * f + ((b.x - a.x) / len) * w * fade });
  }
  if (flip) points.reverse();
  return [p, ...points].map((s) => ({ x: Math.round(s.x * 10) / 10, y: Math.round(s.y * 10) / 10 }));
}
