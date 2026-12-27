import type { Rng } from '../../shared/index.ts';
import { clamp } from '../../shared/index.ts';
import { groundHeight } from '../core/height.ts';
import { hash01, noise01 } from '../core/noise.ts';
import type { P, Shape } from './shape.ts';
import { STUFF } from './shape.ts';
import type { Site } from './plan.ts';

const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Is there still a floor at this place in the frame of the house? Along the walls it holds longest. */
export function holds(site: Site, x: number, y: number, storey: number): boolean {
  if (storey === 0 || site.d < 0.16) return true;
  if (site.d > 0.93 || site.burnt) return false;
  const s = Math.round(site.luck * 9999);
  const inset = site.thick * 0.5;
  const rim = site.rects.reduce((m, r) => Math.max(m, Math.min(x - r.x0, r.x1 - x, y - r.y0, r.y1 - y) - inset), -9);
  return noise01(x * 0.42 + s, y * 0.42 + storey * 9, 51) * 0.75 + noise01(x * 1.4 + s, y * 1.4, 52) * 0.25 + Math.exp(-Math.max(rim, 0) / 0.8) * 0.22 > smooth(0.16, 0.86, site.d) * 1.12;
}

/** Floors. Whole ones are a single sheet of boards. Broken ones hang on their joists along the walls. */
export function buildFloors(site: Site): void {
  const { shape, b, d, rects, world, thick, H, luck } = site;
  const plain = b.kind === 'barn' || b.kind === 'shed' || b.kind === 'church' || b.kind === 'factory' ? STUFF.flags : STUFF.planks;
  const s = Math.round(luck * 9999);
  shape.inside = 1;
  for (let k = 0; k < b.storeys; k++) {
    const h = k === 0 ? 0.03 : k * H;
    for (const r of rects) {
      const inset = thick * 0.5;
      const [x0, x1, y0, y1] = [r.x0 + inset, r.x1 - inset, r.y0 + inset, r.y1 - inset];
      if (k === 0 || d < 0.16) {
        shape.quad(world(x0, h, y0), world(x1, h, y0), world(x1, h, y1), world(x0, h, y1), k === 0 ? plain : STUFF.planks, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
        continue;
      }
      if (d > 0.93 || site.burnt) continue;
      const loss = smooth(0.16, 0.86, d);
      const alongX = x1 - x0 >= y1 - y0;
      const [l0, l1, w0, w1] = alongX ? [x0, x1, y0, y1] : [y0, y1, x0, x1];
      const p = (l: number, hh: number, w: number): P => (alongX ? world(l, hh, w) : world(w, hh, l));
      const whole = (l: number, w: number) => (alongX ? holds(site, l, w, k) : holds(site, w, l, k));
      // Joists span the short way, from wall to wall.
      const n = Math.max(2, Math.round((l1 - l0) / 0.72));
      for (let j = 0; j <= n; j++) {
        const l = l0 + ((l1 - l0) * j) / n;
        for (const side of [0, 1]) {
          // From each wall as far as it holds.
          let reach = 0;
          const half = (w1 - w0) / 2;
          while (reach < half && (whole(l, side ? w1 - reach : w0 + reach) || reach < 0.5 && hash01(j, s + side + k, 53) > loss * 0.8)) reach += 0.35;
          reach = Math.min(half, reach + 0.7 * hash01(j, s + side * 5 + k, 54));
          if (reach < 0.25) continue;
          const [from, to] = side ? [w1, w1 - reach] : [w0, w0 + reach];
          const droop = reach < half - 0.1 ? reach * 0.16 * hash01(j, s + side + 9, 55) : 0;
          shape.beam(p(l, h - 0.1, from), p(l, h - 0.1 - droop, to), 0.045, STUFF.wood, 1.7);
        }
      }
      // Boards, in pieces of about a metre.
      const [nl, nw] = [Math.ceil((l1 - l0) / 0.72), Math.ceil((w1 - w0) / 0.36)];
      for (let j = 0; j < nw; j++) {
        const [a, z] = [w0 + ((w1 - w0) * j) / nw, w0 + ((w1 - w0) * (j + 1)) / nw - 0.012];
        let from = -1;
        for (let q = 0; q <= nl; q++) {
          const ok = q < nl && whole(l0 + ((l1 - l0) * (q + 0.5)) / nl, (a + z) / 2);
          if (ok && from < 0) from = q;
          if (!ok && from >= 0) {
            const u0 = l0 + ((l1 - l0) * from) / nl - (from ? 0.3 * hash01(j, from + s, 56) : 0);
            const u1 = l0 + ((l1 - l0) * q) / nl + (q < nl ? 0.35 * hash01(j, q + s, 57) : 0);
            const c: [P, P, P, P] = [p(u0, h, a), p(u1, h, a), p(u1, h, z), p(u0, h, z)];
            if (alongX) shape.quad(...c, STUFF.planks, [[a, u0], [a, u1], [z, u1], [z, u0]]);
            else shape.quad(c[3], c[2], c[1], c[0], STUFF.planks, [[z, u0], [z, u1], [a, u1], [a, u0]]);
            from = -1;
          }
        }
      }
    }
  }
  shape.inside = 0;
}

/** A rough stone: a box whose corners have been knocked about. */
export function rock(shape: Shape, x: number, y: number, z: number, r: [number, number, number], rng: Pick<Rng, 'range'>, stuff: number, tilt = 0.5): void {
  const [turn, a, b] = [rng.range(0, Math.PI * 2), rng.range(-tilt, tilt), rng.range(-tilt, tilt)];
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = (i: number, j: number, k: number): P => {
    const [u, v, w] = [i * r[0] * rng.range(0.66, 1.1), j * r[1] * rng.range(0.72, 1.1), k * r[2] * rng.range(0.66, 1.1)];
    const h = v + u * a + w * b;
    return [x + u * c - w * s, y + h, z + u * s + w * c];
  };
  const [e, f, g, h] = [at(-1, -1, 1), at(1, -1, 1), at(1, -1, -1), at(-1, -1, -1)];
  const [i, j, k, l] = [at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1), at(-1, 1, -1)];
  shape.quad(e, f, j, i, stuff);
  shape.quad(f, g, k, j, stuff);
  shape.quad(g, h, l, k, stuff);
  shape.quad(h, e, i, l, stuff);
  shape.quad(i, j, k, l, stuff);
}

/**
 * What lies around and inside when it has fallen: a heap that is highest along the walls, runs out into single stones, and carries beams, lumps of wall
 * that came down whole, and pieces of roof.
 */
export function buildHeap(site: Site): void {
  const { shape, bits, map, b, rng, d, rects, angle, luck, at } = site;
  // A house that has burnt out keeps its walls: ash, tiles and stones lie inside, little outside.
  const much = site.burnt ? 0.42 : smooth(0.12, 0.95, d);
  if (much <= 0.02) return;
  const own = rng.fork('heap');
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const far = 1.2 + 2.6 * much;
  const xs = b.outline.map((p) => p.x);
  const ys = b.outline.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs) - far, Math.max(...xs) + far, Math.min(...ys) - far, Math.max(...ys) + far];
  const cols = Math.min(36, Math.ceil((x1 - x0) / 0.95));
  const rows = Math.min(36, Math.ceil((y1 - y0) / 0.95));
  const tall = (b.storeys > 1 ? 1.25 : 0.85) * (0.25 + 0.75 * much);
  const seed = luck * 40;
  /** Metres from the walls: outside positive, inside negative. */
  const out = (x: number, y: number): number => rects.reduce((m, r) => {
    const lx = x * c + y * s;
    const ly = -x * s + y * c;
    const o = Math.hypot(Math.max(r.x0 - lx, 0, lx - r.x1), Math.max(r.y0 - ly, 0, ly - r.y1));
    const deep = Math.min(lx - r.x0, r.x1 - lx, ly - r.y0, r.y1 - ly);
    return Math.min(m, o > 0 ? o : -deep);
  }, 99);
  /** Height of the heap above the ground: walls fall along their own line and outwards, the middle stays lower, and the edge runs out unevenly. */
  const pile = (x: number, y: number): number => {
    const o = out(x, y);
    const broad = noise01(x * 0.27 + seed, y * 0.27, 7);
    const edge = o + (broad - 0.5) * 3.4 * much + (noise01(x * 0.9, y * 0.9, 8) - 0.5) * 1.2;
    const k = clamp(1 - edge / (far * 0.8), 0, 1);
    const line = Math.exp(-(((o + 0.35) / 0.9) ** 2));
    const inner = o < 0 ? 0.35 + 0.65 * smooth(0.35, 0.9, d) : 1;
    const h = 0.07 + (noise01(x * 0.42 + seed, y * 0.42, 5) ** 1.5 * 1.0 * inner + noise01(x * 1.6, y * 1.6, 6) * 0.22 + line * (0.18 + broad * 0.8)) * tall;
    // In a house that still stands, rooms are mostly clear: what came down lies along the walls and under the holes.
    const clear = o < 0 && !site.burnt ? (1 - smooth(0.4, 0.85, d)) * smooth(0.1, 1.4, -o) * (0.08 + 0.5 * noise01(x * 0.6 + seed, y * 0.6, 9)) : 0;
    return h * k ** 0.7 - (1 - Math.min(1, k * 6)) * 0.4 - clear;
  };
  // Inside it lies on the level floor, outside on the ground as it slopes. The step between the two is hidden in the wall.
  const floor = at(b.outline[0]!.x, 0, b.outline[0]!.y)[1];
  const under = (x: number, y: number): number => {
    const ground = groundHeight(map, x, y);
    return ground + (floor - ground) * smooth(0, 0.6, -out(x, y));
  };
  const heap: P[][] = [];
  const high: number[][] = [];
  for (let j = 0; j <= rows; j++) {
    const row: P[] = [];
    const hs: number[] = [];
    for (let i = 0; i <= cols; i++) {
      const [x, y] = [x0 + ((x1 - x0) * i) / cols, y0 + ((y1 - y0) * j) / rows];
      const h = pile(x, y);
      hs.push(h);
      row.push([x, under(x, y) + h, -y]);
    }
    heap.push(row);
    high.push(hs);
  }
  // Without the parts that lie below the ground all around: nobody sees them, but the card would work on them.
  shape.sheet(heap, STUFF.rubble, (r, q) => [high[r]![q]!, 0], (r, q) => Math.max(high[r]![q]!, high[r]![q + 1]!, high[r + 1]![q]!, high[r + 1]![q + 1]!) < -0.05);
  const surface = (x: number, y: number) => under(x, y) + Math.max(0, pile(x, y));
  const area = rects.reduce((n, r) => n + (r.x1 - r.x0) * (r.y1 - r.y0), 0);
  const spot = (reach: number): { x: number; y: number; h: number } | null => {
    const r = rects[Math.floor(own.next() * rects.length)]!;
    // More along the walls than in the middle of the rooms.
    const [lx, ly] = [own.range(r.x0 - reach, r.x1 + reach), own.range(r.y0 - reach, r.y1 + reach)];
    const x = lx * c - ly * s;
    const y = lx * s + ly * c;
    const h = pile(x, y);
    const o = out(x, y);
    return (h > 0.03 || o < reach * 0.7) && own.next() < 0.3 + 0.7 * Math.exp(-(((o - 0.3) / 1.3) ** 2)) ? { x, y, h: under(x, y) + Math.max(0, h) } : null;
  };
  // Stones, from fist to field stone, each half sunk into what lies below it.
  const stony = b.walls === 'stone' || b.walls === 'brick' || b.walls === 'concrete';
  const stones = Math.min(200, Math.round((14 + area * 1.15) * much * (stony ? 1 : 0.35)));
  for (let k = 0; k < stones; k++) {
    const o = spot(1.6 + far * 0.4);
    if (!o) continue;
    const r = 0.09 + 0.30 * own.next() ** 2.6;
    bits.hue = own.range(0, 0.44);
    rock(bits, o.x, o.h + r * 0.15, -o.y, [r * own.range(0.8, 1.35), r * own.range(0.5, 0.8), r], own, STUFF.block);
  }
  // Lumps of wall that came down in one piece: dressed on one side, plastered on the other, core at the edges.
  if (d > 0.35 && stony) for (let k = 0; k < Math.min(9, 1 + (area / 22) * much); k++) {
    const o = spot(1.4);
    if (!o) continue;
    const [w, l] = [own.range(0.4, 1.0), own.range(0.35, 0.75)];
    slab(bits, o.x, o.h + 0.12, o.y, w, l, site.thick * 0.8, own, own.chance(0.6) ? site.wall : STUFF.plaster, STUFF.core);
  }
  // Beams: long ones from floors and roof trusses, thin ones from rafters, lying over each other in the places where a floor came down.
  const nests = Array.from({ length: Math.max(1, Math.round(area / 45)) }, () => spot(0.2)).filter((v) => v !== null);
  const beams = site.burnt ? 2 : Math.round(Math.min(34, 3 + area / 5) * much);
  for (let k = 0; k < beams; k++) {
    const nest = nests.length && own.chance(0.72) ? nests[Math.floor(own.next() * nests.length)]! : spot(1.0);
    if (!nest) continue;
    const big = own.next();
    const l = big > 0.75 ? own.range(2.4, 4.6) : own.range(0.7, 2.6);
    const r = big > 0.75 ? own.range(0.075, 0.105) : own.range(0.028, 0.05);
    const a = own.range(0, Math.PI * 2);
    const [x, y] = [nest.x + own.range(-1.1, 1.1), nest.y + own.range(-1.1, 1.1)];
    const [ex, ey] = [x + Math.cos(a) * l, y + Math.sin(a) * l];
    // Lies on whatever is highest along it, so that no beam floats and none is swallowed.
    let [p, q] = [surface(x, y), surface(ex, ey)];
    for (const t of [0.25, 0.5, 0.75]) {
      const need = surface(x + (ex - x) * t, y + (ey - y) * t) - (p + (q - p) * t);
      if (need > 0) { if (t < 0.5) p += need / (1 - t); else q += need / t; }
    }
    const lift = r * 0.7 + own.next() ** 2 * 0.22;
    bits.bar([x, p + lift, -y], [ex, q + r * 0.7, -ey], r, STUFF.fallen, own.range(0.8, 1.4));
  }
  // Pieces of roof that slid down with their slates on.
  if (b.roof !== 'none' && b.roof !== 'thatch' && d > 0.45 && !site.burnt) for (let k = 0; k < 1 + Math.floor(area / 60); k++) {
    const o = spot(1.2);
    if (!o) continue;
    const [w, l, a] = [own.range(0.7, 1.7), own.range(0.6, 1.3), own.range(0, Math.PI * 2)];
    const [ca, sa] = [Math.cos(a), Math.sin(a)];
    const corner = (i: number, j: number): P => { const [x, y] = [o.x + i * w * ca - j * l * sa, o.y + i * w * sa + j * l * ca]; return [x, surface(x, y) + 0.14 + (j + 1) * 0.12, -y]; };
    const q: [P, P, P, P] = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
    shape.quad(...q, site.stuff, [[0, 0], [w * 2, 0], [w * 2, l * 2], [0, l * 2]]);
    for (const j of [-0.6, 0.1, 0.8]) bits.bar(corner(-1.08, j).map((v, n) => (n === 1 ? v - 0.06 : v)) as P, corner(1.12, j).map((v, n) => (n === 1 ? v - 0.06 : v)) as P, 0.035, STUFF.fallen);
  }
  void at;
}

/** A thick flat piece, tilted, with different faces. */
function slab(shape: Shape, x: number, h: number, y: number, w: number, l: number, thick: number, rng: Rng, face: number, edge: number): void {
  const [a, tx, ty] = [rng.range(0, Math.PI * 2), rng.range(-0.45, 0.45), rng.range(-0.45, 0.45)];
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const rim = Array.from({ length: 7 }, (_, k) => { const t = (k / 7) * Math.PI * 2; const r = rng.range(0.72, 1.12); return [Math.cos(t) * w * r, Math.sin(t) * l * r] as const; });
  const at = (u: number, v: number, up: number): P => [x + u * c - v * s, h + u * tx + v * ty + up, -(y + u * s + v * c)];
  rim.forEach(([u, v], k) => {
    const [u1, v1] = rim[(k + 1) % rim.length]!;
    shape.tri(at(0, 0, thick * 0.5), at(u, v, thick * 0.5), at(u1, v1, thick * 0.5), face, [[0, 0], [u, v], [u1, v1]]);
    shape.quad(at(u, v, -thick * 0.5), at(u1, v1, -thick * 0.5), at(u1, v1, thick * 0.5), at(u, v, thick * 0.5), edge);
  });
}
