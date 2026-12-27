import { clamp } from '../../shared/index.ts';
import { hash01, noise01 } from '../core/noise.ts';
import type { P } from './shape.ts';
import { STUFF } from './shape.ts';
import type { RoofPlan, Site } from './plan.ts';
import { buildWall, stands } from './walls.ts';

const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Height of the roof skin above the floor. f: 0 at the eaves, 1 at the ridge. Where the rafters have given way it hangs through. */
function skinAt(site: Site, r: RoofPlan, l: number, f: number, side: number): number {
  // The skin is made of three flat strips one above the other. What lies below it must follow them.
  const q = f * 3 - Math.floor(f * 3 + 1e-6);
  if (q > 1e-4 && f < 1) return skinAt(site, r, l, Math.floor(f * 3 + 1e-6) / 3, side) * (1 - q) + skinAt(site, r, l, Math.min(1, (Math.floor(f * 3 + 1e-6) + 1) / 3), side) * q;
  const low = site.eaves - r.drop + r.skin;
  const cave = site.d > 0.3 ? smooth(0.5, 0.8, noise01(l * 0.33 + site.luck * 60, side * 2 + 5, 31)) * (site.d - 0.25) * 2.6 : 0;
  const top = r.ridge(l) - cave * 0.8;
  return low + (top - low) * f - (r.dip * (0.6 + 0.8 * noise01(l * 0.5 + 40, side + site.luck * 20, 32)) + cave * 0.5) * Math.sin(Math.PI * f);
}

export function buildRoofs(site: Site): number {
  const { shape, b, d, angle, stuff } = site;
  const own = site.rng.fork('roofs');
  let top = site.eaves;
  site.roofs.forEach((r, i) => {
    const { l0, l1, e0, e1, mid, half, over, hips, joined } = r;
    const put = (a: P, z: P, c: P, e: P, st: number, uv: [number, number][]) => (r.alongX ? shape.quad(a, z, c, e, st, uv) : shape.quad(e, c, z, a, st, [uv[3]!, uv[2]!, uv[1]!, uv[0]!]));
    const reach = half + over;
    const place = (l: number, f: number, side: number, lift = 0): P => r.pt(l, mid + side * reach * (1 - f), skinAt(site, r, l, f, side) + lift);
    const covered = b.roof !== 'none' && d < 0.8 && !site.burnt;
    const rows = b.roof === 'tin' ? 1 : 3;
    if (covered) {
      const steps = Math.max(2, Math.round((e1 - e0) / (d > 0.3 ? 1.1 : 1.7)));
      for (let k = 0; k < steps; k++) {
        const [a, z] = [e0 + ((e1 - e0) * k) / steps, e0 + ((e1 - e0) * (k + 1)) / steps];
        for (const side of [-1, 1]) for (let q = 0; q < rows; q++) {
          const [f0, f1] = [q / rows, (q + 1) / rows];
          // A hipped end leans back: every row is a little shorter than the one below.
          const at = (l: number, f: number) => Math.min(Math.max(l, l0 + (hips[0] ? e0 - l0 + f * (hips[0] + l0 - e0) : e0 - l0)), l1 - (hips[1] ? l1 - e1 + f * (hips[1] + e1 - l1) : l1 - e1));
          const [a0, z0, z1, a1] = [at(a, f0), at(z, f0), at(z, f1), at(a, f1)];
          const far = (side > 0 ? 37.4 : 0) + i * 71.3;
          const uv: [number, number][] = [[a0 + far, f0 * r.slope], [z0 + far, f0 * r.slope], [z1 + far, f1 * r.slope], [a1 + far, f1 * r.slope]];
          if (side < 0) put(place(a0, f0, side), place(z0, f0, side), place(z1, f1, side), place(a1, f1, side), stuff, uv);
          else put(place(z0, f0, side), place(a0, f0, side), place(a1, f1, side), place(z1, f1, side), stuff, [uv[1]!, uv[0]!, uv[3]!, uv[2]!]);
        }
        // The edge above the gutter, with its thickness.
        for (const side of [-1, 1]) {
          const [A, B] = [place(a, 0, side), place(z, 0, side)];
          const [A2, B2]: [P, P] = [[A[0], A[1] - r.skin, A[2]], [B[0], B[1] - r.skin, B[2]]];
          if (side < 0) put(A2, B2, B, A, stuff, [[a, 0], [z, 0], [z, 0.1], [a, 0.1]]);
          else put(B2, A2, A, B, stuff, [[z, 0], [a, 0], [a, 0.1], [z, 0.1]]);
          // Zinc gutters on better houses, bent and half gone when the house was hit.
          if ((b.kind === 'house' || b.kind === 'shop' || b.kind === 'manor' || b.kind === 'factory') && b.roof !== 'thatch' && hash01(k, side + 5, Math.round(site.luck * 9999)) > d * 1.4) {
            const g = (l: number): P => { const o = r.pt(l, mid + side * (reach + 0.07), skinAt(site, r, l, 0, side) - 0.09); return o; };
            shape.bar(g(a), g(z), 0.055, STUFF.iron, 0.7);
          }
        }
      }
      // Leaning ends.
      for (const end of [0, 1] as const) {
        if (joined[end] || !hips[end]) continue;
        const e = end ? e1 : e0;
        const peak = end ? l1 - hips[1] : l0 + hips[0];
        const [A, B, C] = [r.pt(e, mid + reach, site.eaves - r.drop + r.skin), r.pt(e, mid - reach, site.eaves - r.drop + r.skin), r.pt(peak, mid, r.ridge(peak))];
        const uv: [number, number][] = [[0, 0], [reach * 2, 0], [reach, r.slope]];
        if ((end === 1) !== !r.alongX) shape.tri(B, A, C, stuff, [uv[1]!, uv[0]!, uv[2]!]);
        else shape.tri(A, B, C, stuff, uv);
      }
      // Slates hang over the gables a little: the edge shows their thickness.
      for (const end of [0, 1] as const) if (!joined[end] && !hips[end]) for (const side of [-1, 1]) {
        const e = end ? e1 : e0;
        const [A, B] = [place(e, 0, side), place(e, 1, side)];
        const M = place(e, 0.5, side);
        for (const [p, q, f] of [[A, M, 0], [M, B, 0.5]] as const) shape.quad(p, q, [q[0], q[1] - r.skin * 0.8, q[2]], [p[0], p[1] - r.skin * 0.8, p[2]], stuff, [[0, f * r.slope], [0, (f + 0.5) * r.slope], [0.1, (f + 0.5) * r.slope], [0.1, f * r.slope]]);
      }
      if (b.roof !== 'tin') ridgeOf(site, r, put);
      if (b.roof !== 'thatch' && b.roof !== 'tin' && d < 0.35) windowsOf(site, r, i, own);
    }
    if (d > 0.04 && !site.burnt) frame(site, r, i);
    top = Math.max(top, site.eaves + r.rise + r.skin + 0.12);
    r.chimneys.forEach((c, k) => {
      if (!stands(site, r, k)) return;
      const o = r.pt(c.l, mid, 0);
      const turn = angle + (r.alongX ? 0 : Math.PI / 2);
      const from = c.end < 0 ? 0 : site.eaves + r.rise - c.wide * r.pitch - 0.35;
      // Some have lost their upper courses.
      const cut = d > 0.12 && hash01(k + i * 7, Math.round(site.luck * 9999), 33) < d * 1.1;
      const stop = r.ridge(c.l) + (cut ? c.high * 0.35 : c.high);
      const body = b.walls === 'stone' && k % 2 === 0 ? STUFF.stone : STUFF.chimney;
      shape.box(o[0], site.floor + from, o[2], c.deep, stop - from, c.wide, turn, body);
      const across = (q: number, h: number): P => { const v = r.pt(c.l, mid + q, h); return v; };
      if (!cut) {
        // Two courses that jut out, a cap, and clay pots, no two alike.
        shape.box(o[0], site.floor + stop - 0.2, o[2], c.deep + 0.05, 0.09, c.wide + 0.05, turn, body);
        shape.box(o[0], site.floor + stop, o[2], c.deep + 0.08, 0.07, c.wide + 0.08, turn, STUFF.trim);
        for (let p = 0; p < c.pots; p++) {
          const v = across(((p + 0.5) / c.pots - 0.5) * c.wide * 1.75, stop + 0.07);
          const high = own.range(0.18, 0.42);
          shape.box(v[0], v[1], v[2], 0.095, high, 0.095, turn, STUFF.tile);
          shape.box(v[0], v[1] + high, v[2], 0.07, 0.012, 0.07, turn, STUFF.dark);
          if (p === 0) site.flues.push([v[0], v[1] + high, v[2]]);
        }
      } else {
        const v = across(c.wide * 0.4, stop);
        shape.box(v[0], v[1], v[2], c.deep * 0.8, 0.22, c.wide * 0.5, turn, STUFF.core);
        site.flues.push(across(0, stop));
      }
      top = Math.max(top, stop + 0.6);
      // The chimney breast inside, with a hearth on every floor and the flue black with soot.
      if (c.end >= 0) {
        const inward = c.end ? -1 : 1;
        const breast = r.pt(c.l + inward * (site.thick + 0.08 - 0.02), mid, 0);
        shape.inside = 1;
        shape.hue = clamp((site.H - 2) * 0.2, 0, 0.44);
        shape.box(breast[0], site.floor, breast[2], 0.22, Math.min(from, site.eaves + r.rise * 0.55), 0.78, turn, STUFF.plaster);
        shape.hue = 0;
        for (let s = 0; s < b.storeys; s++) {
          const front = (w: number, h: number): P => r.pt(c.l + inward * (site.thick + 0.31), mid + w, s * site.H + h);
          const look = r.pt(1, 0, 0), zero = r.pt(0, 0, 0);
          const way: P = [(look[0] - zero[0]) * inward, 0, (look[2] - zero[2]) * inward];
          facingQuad(site, front(-0.48, 0.05), front(0.48, 0.05), front(0.48, 0.95), front(-0.48, 0.95), way, STUFF.dark);
          const m = r.pt(c.l + inward * (site.thick + 0.34), mid, 0);
          shape.box(m[0], site.floor + s * site.H + 1.0, m[2], 0.14, 0.12, 0.85, turn, STUFF.trim);
        }
        shape.inside = 0;
      }
    });
  });
  return top;
}

function facingQuad(site: Site, a: P, b: P, c: P, d: P, way: P, stuff: number): void {
  const [u, v] = [[c[0] - a[0], c[1] - a[1], c[2] - a[2]], [d[0] - b[0], d[1] - b[1], d[2] - b[2]]] as [P, P];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  if (n[0]! * way[0] + n[1]! * way[1] + n[2]! * way[2] >= 0) site.shape.quad(a, b, c, d, stuff);
  else site.shape.quad(d, c, b, a, stuff);
}

/** Ridge tiles, one by one, or a thick roll of straw. */
function ridgeOf(site: Site, r: RoofPlan, put: (a: P, z: P, c: P, e: P, st: number, uv: [number, number][]) => void): void {
  const { b, d } = site;
  const thatch = b.roof === 'thatch';
  const [r0, r1] = [Math.max(r.e0, r.l0 + r.hips[0]), Math.min(r.e1, r.l1 - r.hips[1])];
  const steps = Math.max(2, Math.round((r1 - r0) / (d > 0.1 ? 0.7 : 1.6)));
  const [w, up] = thatch ? [0.36, 0.17] : [0.15, 0.05];
  for (let k = 0; k < steps; k++) {
    if (d > 0.04 && hash01(k, 7, Math.round(site.luck * 9999)) < d * 1.9 + 0.05) continue;
    const [a, z] = [r0 + ((r1 - r0) * k) / steps, r0 + ((r1 - r0) * (k + 1)) / steps];
    const high = (l: number) => Math.min(skinAt(site, r, l, 1, -1), skinAt(site, r, l, 1, 1));
    for (const side of [-1, 1]) {
      const [A, B, C, E] = [r.pt(a, r.mid + side * w, high(a) - w * r.pitch + up * 0.6), r.pt(z, r.mid + side * w, high(z) - w * r.pitch + up * 0.6), r.pt(z, r.mid, high(z) + up), r.pt(a, r.mid, high(a) + up)];
      const uv: [number, number][] = [[a, 0], [z, 0], [z, w], [a, w]];
      const st = thatch ? STUFF.thatch : STUFF.tile;
      if (side < 0) put(A, B, C, E, st, uv);
      else put(B, A, E, C, st, [uv[1]!, uv[0]!, uv[3]!, uv[2]!]);
    }
  }
}

/** Dormers and skylights. */
function windowsOf(site: Site, r: RoofPlan, i: number, own: { range(a: number, b: number): number; chance(p: number): boolean }): void {
  const { b, shape, eaves, stuff } = site;
  const lived = b.kind === 'house' || b.kind === 'shop' || b.kind === 'manor' || b.kind === 'farmhouse';
  const long = r.l1 - r.l0 - r.hips[0] - r.hips[1];
  if (!lived || r.half < 2.4) return;
  const many = b.kind === 'manor' ? Math.floor(long / 3.1) : own.chance(b.kind === 'farmhouse' ? 0.4 : 0.55) && long > 6 ? Math.floor(long / own.range(3.6, 5.2)) : 0;
  const flip = !r.alongX;
  const { mid: m, half, rise, pt } = r;
  for (let k = 0; k < many; k++) {
    const l = r.l0 + r.hips[0] + (long * (k + 0.5)) / many;
    if (r.chimneys.some((c) => Math.abs(c.l - l) < 1)) continue;
    for (const side of b.kind === 'manor' ? [-1, 1] : [site.luck > 0.5 ? 1 : -1]) {
      const [w0, w1] = [m + side * half * 0.86, m + side * half * 0.34];
      const h0 = eaves + rise * 0.14;
      const h1 = h0 + 1.0;
      const top = h1 + 0.5;
      const q = (a: P, z: P, c: P, d: P, s: number) => (side > 0 !== flip ? shape.quad(z, a, d, c, s) : shape.quad(a, z, c, d, s));
      q(pt(l - 0.5, w0, h0), pt(l + 0.5, w0, h0), pt(l + 0.5, w0, h1), pt(l - 0.5, w0, h1), STUFF.trim);
      q(pt(l - 0.3, w0 + side * 0.01, h0 + 0.15), pt(l + 0.3, w0 + side * 0.01, h0 + 0.15), pt(l + 0.3, w0 + side * 0.01, h1 - 0.08), pt(l - 0.3, w0 + side * 0.01, h1 - 0.08), STUFF.dark);
      const g = [pt(l - 0.5, w0, h1), pt(l + 0.5, w0, h1), pt(l, w0, top - 0.06)] as const;
      if (side > 0 !== flip) shape.tri(g[1], g[0], g[2], STUFF.trim, [[1, 0], [0, 0], [0.5, 0.5]]);
      else shape.tri(g[0], g[1], g[2], STUFF.trim, [[0, 0], [1, 0], [0.5, 0.5]]);
      q(pt(l - 0.66, w0 + side * 0.14, h1 - 0.1), pt(l, w0 + side * 0.14, top), pt(l, w1, top), pt(l - 0.66, w1, h1 - 0.1), stuff);
      q(pt(l, w0 + side * 0.14, top), pt(l + 0.66, w0 + side * 0.14, h1 - 0.1), pt(l + 0.66, w1, h1 - 0.1), pt(l, w1, top), stuff);
    }
  }
  // A pane or two of glass let into the slates.
  if (i === 0 && many === 0 && own.chance(0.6)) {
    const l = r.l0 + r.hips[0] + long * own.range(0.25, 0.75);
    const side = own.chance(0.5) ? 1 : -1;
    const f = own.range(0.4, 0.62);
    const reach = half + r.over;
    const at = (x: number, t: number): P => pt(l + x, m + side * reach * (1 - t), skinAt(site, r, l + x, t, side) + 0.05);
    const s = 0.42 / r.slope;
    for (const [grow, lift, st] of [[0.06, 0, STUFF.iron], [0, 0.015, STUFF.dark]] as const) {
      const c = [at(-0.28 - grow, f - s - grow / r.slope), at(0.28 + grow, f - s - grow / r.slope), at(0.28 + grow, f + s + grow / r.slope), at(-0.28 - grow, f + s + grow / r.slope)].map((p): P => [p[0], p[1] + lift, p[2]]) as [P, P, P, P];
      if ((side < 0) === r.alongX) shape.quad(...c, st);
      else shape.quad(c[3], c[2], c[1], c[0], st);
    }
  }
}

/** The skeleton: ridge beam, purlins, trusses, rafters and battens, as far as they still stand. */
function frame(site: Site, r: RoofPlan, i: number): void {
  const { shape, b, d, luck, eaves } = site;
  const s = Math.round(luck * 9999) + i * 71;
  const thatch = b.roof === 'thatch' ? 0.3 : 0.1;
  const [a, z] = [r.l0 + r.hips[0] + 0.25, r.l1 - r.hips[1] - 0.25];
  const loss = smooth(0.42, 0.98, d);
  const [inner, reach] = [r.half + 0.02, r.half + r.over];
  // How sound the wood is along the ridge: it breaks where the shell went through, not evenly.
  const sound = (l: number) => noise01(l * 0.36 + luck * 80, i * 4 + 1, 34) * 0.75 + noise01(l * 1.3 + luck * 30, i, 35) * 0.25;
  const gone = (l: number) => sound(l) < loss * 1.18 - 0.12;
  const under = (l: number, w: number, side: number): number => {
    const f = clamp(1 - w / reach, 0, 1);
    return skinAt(site, r, l, f, side) - thatch - 0.11;
  };
  const wood = b.kind === 'factory' || b.roof === 'tin' ? 0.75 : 1;
  shape.inside = 2;
  // Trusses.
  const bays = Math.max(1, Math.round((z - a) / 3.4));
  for (let k = 0; k <= bays; k++) {
    const l = a + ((z - a) * k) / bays;
    if (gone(l) && hash01(k, s, 36) > 0.25) continue;
    const h = eaves + 0.02;
    const half = hash01(k, s, 37) < loss * 0.6;
    shape.beam(r.pt(l, r.mid - inner, h), r.pt(l, r.mid + inner * (half ? -0.1 : 1), half ? h - 1.4 : h), 0.1 * wood, STUFF.wood);
    if (half) continue;
    const top = under(l, 0, 1) - 0.1;
    shape.beam(r.pt(l, r.mid, h), r.pt(l, r.mid, top), 0.085 * wood, STUFF.wood);
    for (const side of [-1, 1]) {
      // Follows the roof, which hangs through a little between eaves and ridge.
      const at = (w: number): P => r.pt(l, r.mid + side * w, Math.max(h + 0.04, under(l, w, side) - 0.17));
      for (const [w0, w1] of [[inner, reach * 0.667], [reach * 0.667, reach * 0.333], [reach * 0.333, 0.05]] as const) shape.beam(at(w0), at(w1), 0.09 * wood, STUFF.wood);
      shape.beam(r.pt(l, r.mid + side * 0.05, h + r.rise * 0.18), r.pt(l, r.mid + side * inner * 0.5, h + r.rise * 0.48), 0.065 * wood, STUFF.wood);
    }
  }
  // Ridge and purlins run from truss to truss.
  for (let k = 0; k < bays * 2; k++) {
    const [p, q] = [a + ((z - a) * k) / (bays * 2), a + ((z - a) * (k + 1)) / (bays * 2)];
    if (gone((p + q) / 2)) continue;
    shape.beam(r.pt(p, r.mid, under(p, 0, 1) - 0.09), r.pt(q, r.mid, under(q, 0, 1) - 0.09), 0.08 * wood, STUFF.wood);
    for (const side of [-1, 1]) shape.beam(r.pt(p, r.mid + side * r.half * 0.5, under(p, r.half * 0.5, side) - 0.13), r.pt(q, r.mid + side * r.half * 0.5, under(q, r.half * 0.5, side) - 0.13), 0.075 * wood, STUFF.wood);
  }
  // Rafters, each a little different, many broken off, some slid down.
  const gap = b.roof === 'tin' ? 1.1 : 0.62;
  const count = Math.max(2, Math.round((z - a) / gap));
  for (const side of [-1, 1]) {
    const reachTo: number[] = [];
    for (let k = 0; k <= count; k++) {
      const l = a + ((z - a) * k) / count + (hash01(k, s + side, 38) - 0.5) * 0.12;
      const lost = gone(l);
      const luck1 = hash01(k, s + side * 3, 39);
      if (lost && luck1 < 0.72) { reachTo.push(0); continue; }
      // Broken rafters still stand on the wall and end in splinters.
      const f = lost ? 0.18 + 0.5 * hash01(k, s + side, 40) : luck1 < loss * 0.5 ? 0.55 + 0.4 * luck1 : 1;
      reachTo.push(f);
      const [w0, w1] = [reach - 0.06, reach * (1 - f)];
      const slip = lost ? 0.25 * hash01(k, s, 41) : 0;
      shape.beam(r.pt(l, r.mid + side * w0, under(l, w0, side) - slip), r.pt(l + slip * 0.6, r.mid + side * Math.max(w1, 0.03), under(l, w1, side) - slip * 1.5), 0.042 * wood, STUFF.wood, 1.35);
    }
    // Battens across the rafters. One long strip as far as the rafters carry it.
    if (b.roof === 'thatch' || b.roof === 'tin' || d < 0.06) continue;
    const lines = Math.max(4, Math.round(r.slope / 0.42));
    for (let j = 0; j < lines; j++) {
      const f = (j + 0.4) / lines;
      let from = -1;
      for (let k = 0; k <= count + 1; k++) {
        const carried = k <= count && reachTo[k]! >= f && !(d > 0.12 && noise01(k * 0.31 + s, j * 0.23 + side * 7, 42) < 0.24 + loss * 0.8 && hash01(k, j + s, 43) < 0.85);
        if (carried && from < 0) from = k;
        if (!carried && from >= 0) {
          if (k - 1 > from) {
            const [p, q] = [a + ((z - a) * from) / count - 0.12 * hash01(j, from, 44), a + ((z - a) * (k - 1)) / count + 0.3 * hash01(j, k, 45)];
            const w = reach * (1 - f);
            const v = reach * (1 - f) - 0.045;
            const [hp, hq] = [under(p, w, side) + 0.045, under(q, w, side) + 0.045];
            const c: [P, P, P, P] = [r.pt(p, r.mid + side * w, hp), r.pt(q, r.mid + side * w, hq), r.pt(q, r.mid + side * v, hq + 0.04), r.pt(p, r.mid + side * v, hp + 0.04)];
            if ((side < 0) === r.alongX) shape.quad(...c, STUFF.rail);
            else shape.quad(c[3], c[2], c[1], c[0], STUFF.rail);
          }
          from = -1;
        }
      }
    }
  }
  shape.inside = 0;
}

/** Square tower with the steep saddle roof that is common in the Manche. */
export function tower(site: Site): number {
  const { shape, world, floor, angle, eaves, d, stuff } = site;
  const r = site.rects[0]!;
  const alongX = r.x1 - r.x0 >= r.y1 - r.y0;
  const wide = Math.min(r.x1 - r.x0, r.y1 - r.y0) * 0.62;
  const cx = alongX ? r.x0 + (r.x1 - r.x0) * 0.62 : (r.x0 + r.x1) / 2;
  const cy = alongX ? (r.y0 + r.y1) / 2 : r.y0 + (r.y1 - r.y0) * 0.62;
  const a = wide / 2;
  const o = world(cx, 0, cy);
  const h = eaves + 9;
  if (d > 0.45) {
    // Shot through: hollow, open to the sky, one corner still high, the rest broken off.
    const luck = Math.round(site.luck * 9999);
    const stays = Math.floor(site.luck * 4);
    const stump = eaves + 9 * clamp(1.2 - d * 1.15, 0.1, 0.8);
    const flat = (x: number, y: number) => { const p = world(cx + x, 0, cy + y); return { x: p[0], y: -p[2] }; };
    const corners = [[-a, -a], [a, -a], [a, a], [-a, a]].map(([x, y]) => flat(x!, y!));
    for (let k = 0; k < 4; k++) {
      const near = (u: number) => (k === stays ? u : (k + 1) % 4 === stays ? wide - u : 99);
      const left = (u: number) => stump * (0.72 + 0.5 * noise01(u * 0.5 + k * 9 + luck, 3, 46)) + 0.5 * noise01(u * 1.9 + luck, k, 47) + (h - stump) * 0.85 * Math.exp(-near(u) / 1.4);
      buildWall(site, { p: corners[k]!, q: corners[(k + 1) % 4]!, from: 0, to: -0.7, outside: STUFF.stone, inside: STUFF.stone, holes: [], full: () => h, left, corners: [], foot: eaves * 0.3, cap: true, seed: luck + k * 17, indoor: false });
    }
    shape.box(o[0], floor + eaves * 0.8, o[2], a - 0.2, 0.2, a - 0.2, angle, STUFF.fallen);
    return h;
  }
  shape.box(o[0], floor, o[2], a, h, a, angle, STUFF.stone);
  const rise = wide * 1.05;
  const e = a + 0.25;
  const p = (x: number, y: number, hh: number) => world(cx + x, hh, cy + y);
  shape.quad(p(-a - 0.05, -e, h - 0.2), p(a + 0.05, -e, h - 0.2), p(a + 0.05, 0, h + rise), p(-a - 0.05, 0, h + rise), stuff, [[0, 0], [wide, 0], [wide, wide * 0.7], [0, wide * 0.7]]);
  shape.quad(p(a + 0.05, e, h - 0.2), p(-a - 0.05, e, h - 0.2), p(-a - 0.05, 0, h + rise), p(a + 0.05, 0, h + rise), stuff, [[0, 0], [wide, 0], [wide, wide * 0.7], [0, wide * 0.7]]);
  for (const s of [-1, 1]) {
    const t: [P, P, P] = [p(s * a, -a, h), p(s * a, a, h), p(s * a, 0, h + rise - 0.1)];
    const uv: [number, number][] = [[0, h], [wide, h], [wide / 2, h + rise]];
    if (s > 0) shape.tri(t[0], t[1], t[2], STUFF.stone, uv);
    else shape.tri(t[1], t[0], t[2], STUFF.stone, uv);
    for (const q of [-0.22, 0.22]) {
      const w = 0.32;
      const y = q * wide;
      if (s > 0) shape.quad(p(s * (a + 0.02), y - w, h - 2.6), p(s * (a + 0.02), y + w, h - 2.6), p(s * (a + 0.02), y + w, h - 0.7), p(s * (a + 0.02), y - w, h - 0.7), STUFF.dark);
      else shape.quad(p(s * (a + 0.02), y + w, h - 2.6), p(s * (a + 0.02), y - w, h - 2.6), p(s * (a + 0.02), y - w, h - 0.7), p(s * (a + 0.02), y + w, h - 0.7), STUFF.dark);
    }
  }
  return h + rise + 0.3;
}
