import type { CampaignDef, CampaignState, Region, Side, Vec2 } from '../../shared/index.ts';
import { clamp, createRng } from '../../shared/index.ts';
import type { WayOut } from './ground.ts';

/**
 * The area map: a staff map 1:50 000 of the real ground, printed once, with room for pencils on top.
 * The ground comes from public/area/<id>.json. 1000 units across, y = north.
 */
interface AreaData {
  /** The south-west corner, and how many kilometres the 1000 units are. */
  frame: { south: number; west: number; km: number };
  /** Snow: white paper, bare woods. */
  cold?: boolean;
  heights: { n: number; less: number; data: string };
  river: number[][];
  water: number[][][];
  roads: number[][][];
  rail: number[][];
  woods: number[][];
  towns: [x: number, y: number, name: string, rank: 0 | 1 | 2 | 3][];
}
/** Which ground belongs to a campaign. Without one, only paper and grid are drawn. */
const fileFor = (def: CampaignDef): string | null => (def.id === 'firstfive' || def.id === 'saintlo' ? 'saint-lo' : /korsun|pocket|breakout/i.test(`${def.id} ${def.name}`) ? 'korsun' : null);

export async function loadArea(def: CampaignDef): Promise<AreaData | null> {
  const f = fileFor(def);
  if (!f) return null;
  const r = await fetch(`./area/${f}.json`);
  return r.ok ? ((await r.json()) as AreaData) : null;
}
/** Lines are kept as steps of a quarter unit. */
function points(flat: number[]): Vec2[] {
  const out: Vec2[] = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i < flat.length; i += 2) { x += flat[i]!; y += flat[i + 1]!; out.push({ x: x / 4, y: y / 4 }); }
  return out;
}

const INK = '#2b2f29';
const PAPER = [231, 230, 215] as const;
const SNOW = [236, 238, 234] as const;

export function drawArea(def: CampaignDef, area: AreaData | null, size: number, rem: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const u = size / 1000;
  const X = (x: number) => x * u;
  const Y = (y: number) => (1000 - y) * u;
  const path = (p: Vec2[], close = false) => {
    ctx.beginPath();
    p.forEach((q, i) => (i ? ctx.lineTo(X(q.x), Y(q.y)) : ctx.moveTo(X(q.x), Y(q.y))));
    if (close) ctx.closePath();
  };
  const km = area?.frame.km ?? 17.5;
  ctx.fillStyle = `rgb(${PAPER.join(' ')})`;
  ctx.fillRect(0, 0, size, size);
  if (area) {
    relief(ctx, area, size);
    ctx.lineJoin = ctx.lineCap = 'round';
    // Woods
    ctx.fillStyle = area.cold ? 'rgb(176 168 146 / .62)' : 'rgb(158 184 124 / .62)';
    ctx.strokeStyle = area.cold ? 'rgb(112 102 82 / .7)' : 'rgb(96 124 70 / .7)';
    ctx.lineWidth = 0.7 * u;
    for (const w of area.woods) { path(points(w), true); ctx.fill(); ctx.stroke(); }
  }
  // Grid of one kilometre
  ctx.strokeStyle = 'rgb(66 74 122 / .26)';
  ctx.lineWidth = Math.max(0.8, 0.7 * u);
  ctx.beginPath();
  for (let k = 1; k < km; k++) { const p = Math.round((k / km) * size) + 0.5; ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.moveTo(0, size - p); ctx.lineTo(size, size - p); }
  ctx.stroke();
  if (area) {
    ctx.strokeStyle = '#5c93ab';
    area.water.forEach((group, k) => { ctx.lineWidth = [2.6, 1.7, 0.75][k]! * u; ctx.globalAlpha = [1, 1, 0.75][k]!; for (const l of group) { path(points(l)); ctx.stroke(); } });
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#9cc4d0';
    ctx.lineWidth = 0.8 * u;
    for (const r of area.river) { path(points(r), true); ctx.fill(); ctx.stroke(); }
    // Roads: small ones first, main roads with a dark edge and a red filling
    ctx.strokeStyle = 'rgb(108 92 72 / .62)';
    ctx.lineWidth = 0.8 * u;
    for (const l of area.roads[2] ?? []) { path(points(l)); ctx.stroke(); }
    const cased = (group: number[][], wide: number, fill: string) => {
      const all = group.map(points);
      ctx.strokeStyle = INK; ctx.lineWidth = wide * u;
      for (const l of all) { path(l); ctx.stroke(); }
      ctx.strokeStyle = fill; ctx.lineWidth = (wide - 1.15) * u;
      for (const l of all) { path(l); ctx.stroke(); }
    };
    cased(area.roads[1] ?? [], 2.3, '#f5edcf');
    cased(area.roads[0] ?? [], 3.3, '#cf7450');
    for (const l of area.rail) {
      const p = points(l);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.5 * u; path(p); ctx.stroke();
      ctx.lineWidth = 0.9 * u;
      let carry = 0;
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1]!; const b = p[i]!;
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        for (let s = 7 - carry; s < len; s += 7) {
          const x = a.x + ((b.x - a.x) * s) / len; const y = a.y + ((b.y - a.y) * s) / len;
          const nx = (-(b.y - a.y) / len) * 2.5; const ny = ((b.x - a.x) / len) * 2.5;
          ctx.beginPath(); ctx.moveTo(X(x - nx), Y(y - ny)); ctx.lineTo(X(x + nx), Y(y + ny)); ctx.stroke();
        }
        carry = (carry + len) % 7;
      }
    }
    towns(ctx, def, area, u, rem);
  }
  return canvas;
}

function relief(ctx: CanvasRenderingContext2D, area: AreaData, size: number): void {
  const { n, less, data } = area.heights;
  const raw = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  // Satellite heights are rough. A soft blur makes the lines look drawn.
  let h = Float32Array.from(raw, (v) => v - less);
  for (let pass = 0; pass < 2; pass++) {
    const b = new Float32Array(h.length);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let s = 0; let w = 0;
      for (let yy = Math.max(0, y - 1); yy <= Math.min(n - 1, y + 1); yy++) for (let xx = Math.max(0, x - 1); xx <= Math.min(n - 1, x + 1); xx++) { const k = xx === x && yy === y ? 2 : 1; s += h[yy * n + xx]! * k; w += k; }
      b[y * n + x] = s / w;
    }
    h = b;
  }
  const spline = (t: number): [number, number, number, number] => { const a = 1 - t; const k0 = (a * a * a) / 6; const k1 = (3 * t * t * t - 6 * t * t + 4) / 6; const k2 = (3 * a * a * a - 6 * a * a + 4) / 6; return [k0, k1, k2, 1 - k0 - k1 - k2]; };
  const wide = new Float32Array(size * n);
  for (let x = 0; x < size; x++) {
    const g = (x / size) * (n - 1); const c = Math.floor(g); const k = spline(g - c);
    for (let r = 0; r < n; r++) { let s = 0; for (let j = 0; j < 4; j++) s += h[r * n + clamp(c - 1 + j, 0, n - 1)]! * k[j]!; wide[r * size + x] = s; }
  }
  const z = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const g = (1 - y / size) * (n - 1); const c = Math.floor(g); const k = spline(g - c);
    for (let x = 0; x < size; x++) { let s = 0; for (let j = 0; j < 4; j++) s += wide[clamp(c - 1 + j, 0, n - 1) * size + x]! * k[j]!; z[y * size + x] = s; }
  }
  const paper = area.cold ? SNOW : PAPER;
  const image = ctx.createImageData(size, size);
  const px = image.data;
  const grain = createRng(3);
  const per = size / 1000;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const dx = z[x < size - 1 ? i + 1 : i]! - z[x > 0 ? i - 1 : i]!;
      const dy = z[y < size - 1 ? i + size : i]! - z[y > 0 ? i - size : i]!;
      const light = clamp((dx + dy) * -0.55 * per, -1, 1);
      const shade = light < 0 ? -light * 0.42 : -light * 0.1;
      const slope = Math.hypot(dx, dy) / 2;
      const v = z[i]! / 10;
      const line = Math.round(v);
      let ink = 0;
      if (slope > 0.02 && line > 0) {
        const strong = line % 5 === 0;
        ink = clamp((strong ? 1.1 : 0.62) * Math.max(1, per) - (Math.abs(v - line) * 10) / slope + 0.4, 0, 1) * (strong ? 0.72 : 0.42) * clamp(slope / 0.05, 0, 1);
      }
      const low = clamp((14 - z[i]!) / 12, 0, 1) * 0.35;
      const noise = (grain.next() - 0.5) * 5;
      const mix = (paper: number, dark: number, meadow: number, brown: number) => { const a = paper + (meadow - paper) * low; const b = a + (dark - a) * shade; return b + (brown - b) * ink + noise; };
      px[i * 4] = mix(paper[0], 120, 206, 160);
      px[i * 4 + 1] = mix(paper[1], 126, 218, 112);
      px[i * 4 + 2] = mix(paper[2], 132, 196, 70);
      px[i * 4 + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}

interface Box { x: number; y: number; w: number; h: number }
function towns(ctx: CanvasRenderingContext2D, def: CampaignDef, area: AreaData, u: number, rem: number): void {
  const rng = createRng(9);
  const X = (x: number) => x * u;
  const Y = (y: number) => (1000 - y) * u;
  const block = (x: number, y: number, w: number, hgt: number, turn: number) => { ctx.save(); ctx.translate(X(x), Y(y)); ctx.rotate(turn); ctx.fillRect((-w / 2) * u, (-hgt / 2) * u, w * u, hgt * u); ctx.restore(); };
  ctx.fillStyle = INK;
  for (const [x, y, , rank] of area.towns) {
    const n = [1 + rng.int(0, 1), 4, 9, 64][rank]!;
    const reach = [1.5, 4, 6.5, 21][rank]!;
    const turn = rng.range(0, 1.5);
    for (let i = 0; i < n; i++) {
      const a = rng.range(0, Math.PI * 2);
      const d = Math.sqrt(rng.next()) * reach;
      block(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, rng.range(1.6, rank > 1 ? 4 : 2.4), rng.range(1.2, 2.2), turn + (rng.chance(0.5) ? Math.PI / 2 : 0) + rng.range(-0.15, 0.15));
    }
  }
  // Names, the important ones first, none on top of another.
  // A town that is only supply in this campaign keeps the name every map gives it.
  const big = area.towns.filter((t) => t[3] === 3).map((t) => t[2]);
  const used: Box[] = def.regions.filter((r) => !(r.base && big.some((n) => r.name.startsWith(n)))).map((r) => ({ x: X(r.centre.x) - rem * 3, y: Y(r.centre.y) - rem * 1.6, w: rem * 6, h: rem * 1.5 }));
  // Where `drawNames` will write the names of the places one fights for.
  for (const r of def.regions) {
    if (r.base) continue;
    const half = nameWidth(ctx, r, rem) / 2 + 6;
    used.push({ x: clamp(X(r.centre.x), half, 1000 * u - half) - half, y: Y(r.centre.y) - rem * 0.75, w: half * 2, h: rem * 1.5 });
  }
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  // The regions get their own, larger names.
  const spoken = new Set(def.regions.filter((r) => !r.base).map((r) => r.name));
  for (const [x, y, name, rank] of [...area.towns].sort((a, b) => b[3] - a[3])) {
    if (!rank || [...spoken].some((n) => n.startsWith(name))) continue;
    const size = [0, 0.8, 0.98, 2][rank]! * rem;
    ctx.font = `${rank === 1 ? 'italic ' : ''}${size}px 'Old Standard', serif`;
    const w = ctx.measureText(name).width;
    const at = [{ x: X(x) + rem * 0.7, y: Y(y) - rem * 0.55 }, { x: X(x) + rem * 0.7, y: Y(y) + rem * 0.65 }, { x: X(x) - w - rem * 0.7, y: Y(y) - rem * 0.55 }, { x: X(x) - w - rem * 0.7, y: Y(y) + rem * 0.65 }]
      .find((p) => p.x > 4 && p.x + w < 1000 * u - 4 && p.y > size * 0.7 && p.y < 1000 * u - size * 0.7 && !used.some((q) => p.x < q.x + q.w && p.x + w > q.x && p.y - size / 2 < q.y + q.h && p.y + size / 2 > q.y));
    if (!at) continue;
    used.push({ x: at.x, y: at.y - size / 2, w, h: size });
    ctx.strokeStyle = 'rgb(233 232 218 / .85)';
    ctx.lineWidth = size * 0.26;
    ctx.strokeText(name, at.x, at.y);
    ctx.fillStyle = INK;
    ctx.fillText(name, at.x, at.y);
  }
}

// ---------------------------------------------------------------- who holds what

const CELLS = 200;
/** Which region each small square belongs to, -1 = outside. Works with any outlines, also when neighbours do not share corners. */
export function regionGrid(def: CampaignDef): Int16Array {
  const grid = new Int16Array(CELLS * CELLS).fill(-1);
  const inside = (o: Vec2[], x: number, y: number) => o.reduce((yes, a, i) => { const b = o[(i + 1) % o.length]!; return a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x ? !yes : yes; }, false);
  for (let r = 0; r < CELLS; r++) for (let c = 0; c < CELLS; c++) {
    const x = ((c + 0.5) / CELLS) * 1000; const y = ((r + 0.5) / CELLS) * 1000;
    grid[r * CELLS + c] = def.regions.findIndex((g) => inside(g.outline, x, y));
  }
  return grid;
}
export const regionAt = (grid: Int16Array, p: Vec2): number => (p.x < 0 || p.y < 0 || p.x >= 1000 || p.y >= 1000 ? -1 : grid[Math.floor((p.y / 1000) * CELLS) * CELLS + Math.floor((p.x / 1000) * CELLS)]!);

/** The front: smooth lines between ground held by different sides. Each piece has the allied side on its left. */
export function frontLines(def: CampaignDef, grid: Int16Array, holders: Record<string, Side | 'none'>): Vec2[][] {
  const N = CELLS;
  // A soft field: 1 = allied, 0 = axis. Small holes between outlines are filled from their neighbours.
  let f = new Float32Array(N * N).fill(-1);
  for (let i = 0; i < f.length; i++) { const g = grid[i]!; const by = g >= 0 ? holders[def.regions[g]!.id] : undefined; if (by && by !== 'none') f[i] = by === 'allied' ? 1 : 0; }
  const known = Float32Array.from(f);
  for (let pass = 0; pass < 7; pass++) {
    const b = new Float32Array(f.length).fill(-1);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let s = 0; let n = 0;
      for (let yy = Math.max(0, y - 1); yy <= Math.min(N - 1, y + 1); yy++) for (let xx = Math.max(0, x - 1); xx <= Math.min(N - 1, x + 1); xx++) { const v = f[yy * N + xx]!; if (v >= 0) { s += v; n++; } }
      if (n) b[y * N + x] = s / n;
    }
    f = b;
  }
  const near = (x: number, y: number) => { for (let yy = Math.max(0, y - 3); yy <= Math.min(N - 1, y + 3); yy++) for (let xx = Math.max(0, x - 3); xx <= Math.min(N - 1, x + 3); xx++) if (known[yy * N + xx]! >= 0) return true; return false; };
  // Marching squares at one half.
  const ends = new Map<string, { to: string; a: Vec2; b: Vec2 }>();
  type Cut = Vec2 & { key: string };
  for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) {
    const v = [f[y * N + x]!, f[y * N + x + 1]!, f[(y + 1) * N + x + 1]!, f[(y + 1) * N + x]!];
    if (v.some((q) => q < 0) || !near(x, y)) continue;
    const code = v.reduce((s, q, i) => s | (q > 0.5 ? 1 << i : 0), 0);
    if (code === 0 || code === 15) continue;
    const corner = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]] as const;
    // Named after the grid edge it lies on, so that the next square finds it again.
    const cut = (i: number): Cut => { const j = (i + 1) % 4; const t = (0.5 - v[i]!) / (v[j]! - v[i]!); const [p, q] = [corner[i]!, corner[j]!]; return { x: p[0] + (q[0] - p[0]) * t, y: p[1] + (q[1] - p[1]) * t, key: `${p[0] + q[0]},${p[1] + q[1]}` }; };
    const sides = [0, 1, 2, 3].filter((i) => (v[i]! > 0.5) !== (v[(i + 1) % 4]! > 0.5));
    for (let s = 0; s + 1 < sides.length; s += 2) {
      let a = cut(sides[s]!); let b = cut(sides[s + 1]!);
      // Turn it so that allied ground lies on the left.
      const up = { x: v[1]! + v[2]! - v[0]! - v[3]!, y: v[2]! + v[3]! - v[0]! - v[1]! };
      if (-(b.y - a.y) * up.x + (b.x - a.x) * up.y < 0) [a, b] = [b, a];
      ends.set(a.key, { to: b.key, a, b });
    }
  }
  const lines: Vec2[][] = [];
  const starts = new Set([...ends.values()].map((e) => e.to));
  const scale = (p: Vec2): Vec2 => ({ x: ((p.x + 0.5) / N) * 1000, y: ((p.y + 0.5) / N) * 1000 });
  for (const first of [...[...ends.keys()].filter((k) => !starts.has(k)), ...ends.keys()]) {
    let at = ends.get(first);
    if (!at) continue;
    const line = [scale(at.a)];
    let k = first;
    while (at) { ends.delete(k); line.push(scale(at.b)); k = at.to; at = ends.get(k); }
    if (line.length > 8) lines.push(line);
  }
  return lines;
}

// ---------------------------------------------------------------- pencils on top of the sheet

export const BLUE = '#2a5ea8';
export const RED = '#b23a29';
export function pencil(ctx: CanvasRenderingContext2D, pts: Vec2[], colour: string, width: number, alpha = 0.75): void {
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = colour;
  for (const [w, a] of [[width, alpha * 0.75], [width * 0.5, alpha * 0.6]] as const) {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.lineWidth = w;
    ctx.globalAlpha = a;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
/** The way out of a pocket: one broad yellow line from place to place, dashed where a place is missing, and barred there in the colour of whoever holds it. */
export function drawWayOut(ctx: CanvasRenderingContext2D, def: CampaignDef, way: WayOut, held: (id: string) => boolean, at: (p: Vec2) => Vec2, rem: number, signs: Vec2[] = []): void {
  const spots = way.places.map((id) => ({ id, p: at(def.regions.find((r) => r.id === id)!.centre), cut: way.cut.includes(id) }));
  ctx.lineCap = 'round';
  for (let i = 1; i < spots.length; i++) {
    const [a, b] = [spots[i - 1]!, spots[i]!];
    const open = !a.cut && !b.cut;
    ctx.setLineDash(open ? [] : [3, 15]);
    for (const [w, alpha] of [[11, 0.42], [6, 0.5]] as const) {
      ctx.strokeStyle = '#d9a514';
      ctx.globalAlpha = alpha * (open ? 1 : 0.85);
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y); ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  // It begins and ends at a place that is no village and has no name on the sheet.
  ctx.font = `italic ${rem * 1.15}px 'Old Standard', serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgb(233 232 218 / .92)';
  ctx.lineWidth = rem * 0.3;
  ctx.fillStyle = INK;
  const right = at({ x: 1000, y: 0 }).x;
  for (const id of [way.places[0], way.places.at(-1)]) {
    const end = def.regions.find((r) => r.id === id);
    if (!end?.base || !/^The /.test(end.name)) continue;
    // Above the signs that stand there (`groupSpots`), also at the lower edge of the sheet.
    const p = at({ x: end.centre.x, y: Math.max(end.centre.y, 82) });
    const half = ctx.measureText(end.name).width / 2 + 8;
    const x = clamp(p.x, half, right - half);
    // Somebody may stand next door, with his bars and his name below the sign. Then the name goes further down, or further up.
    const free = (dy: number) => signs.every((s) => Math.abs(s.x - x) > half + rem * 1.1 || p.y + dy + rem * 0.5 < s.y - rem * 0.8 || p.y + dy - rem * 0.5 > s.y + rem * 2.5);
    const y = p.y + ([-1.1, 0.2, 1.4, -2.3].map((k) => k * rem).find((dy) => p.y + dy < right - rem && free(dy)) ?? -1.1 * rem);
    ctx.strokeText(end.name, x, y);
    ctx.fillText(end.name, x, y);
  }
  spots.forEach((s, i) => {
    if (!s.cut) return;
    const [a, b] = [spots[i - 1]?.p ?? s.p, spots[i + 1]?.p ?? s.p];
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const n = { x: -(b.y - a.y) / d, y: (b.x - a.x) / d };
    pencil(ctx, [{ x: s.p.x - n.x * 27, y: s.p.y - n.y * 27 }, { x: s.p.x + n.x * 27, y: s.p.y + n.y * 27 }], held(s.id) ? BLUE : RED, 7, 0.95);
  });
}
/** The front, two pencils side by side. The allied side lies on the left of every line, and blue is always our own side. */
export function drawFront(ctx: CanvasRenderingContext2D, lines: Vec2[][], me: Side, alpha: number): void {
  if (alpha < 0.02) return;
  const own = me === 'allied' ? 3.4 : -3.4;
  for (const pts of lines) {
    const off = (d: number) => pts.map((p, i) => { const a = pts[Math.max(0, i - 2)]!; const b = pts[Math.min(pts.length - 1, i + 2)]!; const n = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: p.x + ((b.y - a.y) / n) * d, y: p.y - ((b.x - a.x) / n) * d }; });
    pencil(ctx, off(own), BLUE, 5.5, 0.95 * alpha);
    pencil(ctx, off(-own), RED, 5.5, 0.95 * alpha);
  }
}
/** Every region with a thin dashed line, and a breath of colour for who holds it. */
export function drawRegions(ctx: CanvasRenderingContext2D, def: CampaignDef, holders: Record<string, Side | 'none'>, me: Side, at: (p: Vec2) => Vec2): void {
  for (const r of def.regions) {
    ctx.beginPath();
    r.outline.forEach((p, i) => { const q = at(p); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
    ctx.closePath();
    const by = holders[r.id];
    ctx.fillStyle = by === me ? 'rgb(42 94 168 / .1)' : by && by !== 'none' ? 'rgb(178 58 41 / .08)' : 'transparent';
    ctx.fill();
    ctx.setLineDash([5, 6]);
    ctx.strokeStyle = 'rgb(32 38 31 / .38)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);
  }
}
const nameFont = (r: Region, rem: number): string => `${r.value === 3 ? 700 : 400} ${rem * (1 + r.value * 0.13)}px 'Old Standard', serif`;
export function nameWidth(ctx: CanvasRenderingContext2D, r: Region, rem: number): number {
  ctx.font = nameFont(r, rem);
  return ctx.measureText(r.name).width;
}
/** Region names, larger than the printed ones, in ink. Tells where they stand. The goals are underlined twice with the yellow pencil: this is what it is about. */
export function drawNames(ctx: CanvasRenderingContext2D, def: CampaignDef, goals: string[], at: (p: Vec2) => Vec2, rem: number): Box[] {
  const taken: Box[] = [];
  const right = at({ x: 1000, y: 0 }).x;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const r of def.regions) {
    if (r.base) continue;
    const p = at(r.centre);
    const half = nameWidth(ctx, r, rem) / 2 + 6;
    const x = clamp(p.x, half, right - half);
    ctx.strokeStyle = 'rgb(233 232 218 / .92)';
    ctx.lineWidth = rem * 0.34;
    ctx.lineJoin = 'round';
    ctx.strokeText(r.name, x, p.y);
    ctx.fillStyle = '#20261f';
    ctx.fillText(r.name, x, p.y);
    taken.push({ x: x - half, y: p.y - rem * 0.7, w: half * 2, h: rem * 1.4 });
    if (!goals.includes(r.id)) continue;
    const w = half - 4;
    for (const [d, a] of [[0.82, 0.95], [1.02, 0.6]] as const) { ctx.beginPath(); ctx.moveTo(x - w, p.y + rem * d); ctx.quadraticCurveTo(x, p.y + rem * (d - 0.1), x + w, p.y + rem * (d + 0.03)); ctx.strokeStyle = `rgb(222 172 40 / ${a})`; ctx.lineWidth = 3.4; ctx.stroke(); }
  }
  return taken;
}
/** Signs grow with the letters, but two beside each other must fit on the map. `size` = its width. */
export const markerRem = (rem: number, size: number): number => Math.min(rem, size / 64);
/** A battlegroup: a blue box for our own, a red diamond for the enemy, with the short name on the side away from its neighbours. `taken` = where names of places stand. */
export function drawMarker(ctx: CanvasRenderingContext2D, p: Vec2, o: { mine: boolean; chosen?: boolean; name: string; rem: number; alpha?: number; bars?: boolean; taken?: Box[] }): void {
  const { mine, chosen, rem } = o;
  const w = rem * 2.3;
  const hgt = rem * 1.5;
  ctx.globalAlpha = o.alpha ?? 1;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.shadowColor = 'rgb(0 0 0 / .4)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = chosen ? '#f3f1e0' : mine ? BLUE : RED;
  if (mine) ctx.fillRect(-w / 2, -hgt / 2, w, hgt);
  else { ctx.beginPath(); ctx.moveTo(0, -hgt * 0.78); ctx.lineTo(w * 0.62, 0); ctx.lineTo(0, hgt * 0.78); ctx.lineTo(-w * 0.62, 0); ctx.closePath(); ctx.fill(); }
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = chosen ? '#c98f00' : '#f3f1e0';
  ctx.lineWidth = chosen ? 3 : 1.4;
  if (mine) ctx.strokeRect(-w / 2, -hgt / 2, w, hgt); else ctx.stroke();
  ctx.strokeStyle = chosen ? '#20261f' : '#fff';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  const [cx, cy] = mine ? [w / 2, hgt / 2] : [w * 0.2, hgt * 0.26];
  ctx.moveTo(-cx, -cy); ctx.lineTo(cx, cy); ctx.moveTo(cx, -cy); ctx.lineTo(-cx, cy);
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = o.alpha ?? 1;
  ctx.font = `650 ${rem * 0.78}px Overpass, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgb(233 232 218 / .92)';
  ctx.lineWidth = rem * 0.26;
  // The region's name stands above our markers and below theirs, so the short name goes to the other side.
  const label = mine ? p.y + hgt / 2 + (o.bars ? 15 : 4) + rem * 0.72 : p.y - hgt * 0.78 - 5;
  // Unless a neighbour's name is there already: then it goes beside the sign.
  const half = ctx.measureText(o.name).width / 2;
  const spots = [[p.x, label], [p.x + w * 0.62 + half + 4, p.y + rem * 0.28], [p.x - w * 0.62 - half - 4, p.y + rem * 0.28]] as const;
  const [x, y] = spots.find(([a, b]) => !o.taken?.some((t) => a + half > t.x && a - half < t.x + t.w && b > t.y && b - rem * 0.7 < t.y + t.h)) ?? spots[0];
  ctx.strokeText(o.name, x, y);
  ctx.fillStyle = mine ? '#1d4a86' : '#8f2a1c';
  ctx.fillText(o.name, x, y);
  ctx.globalAlpha = 1;
}
/** Where the markers of a phase stand: several in one region beside each other, the enemy below our own, and only enemies we know of. */
export function groupSpots(def: CampaignDef, state: CampaignState): Map<string, Vec2> {
  const me = state.player;
  const out = new Map<string, Vec2>();
  for (const r of def.regions) for (const mine of [true, false]) {
    const here = state.groups.filter((g) => g.region === r.id && (g.side === me) === mine && (mine || state.intel[me].some((i) => i.group === g.id && i.region === r.id)));
    // The whole row stays on the sheet, with the names below it.
    const half = ((here.length - 1) / 2) * 46;
    const x = clamp(r.centre.x, half + 28, 972 - half);
    const y = clamp(r.centre.y + (mine ? -34 : 34), 48, 960);
    here.forEach((g, i) => out.set(g.id, { x: x - half + i * 46, y }));
  }
  return out;
}
