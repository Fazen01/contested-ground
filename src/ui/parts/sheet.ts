import type { BattleMap, LineFeature, MapScars, Surface, Vec2 } from '../../shared/index.ts';
import { SURFACES, clamp, createRng } from '../../shared/index.ts';

/**
 * Draws any battle map as a printed map sheet of the 1940s: contours, hedges, roads with edges, black houses, a thin grid.
 * Used by the briefing, the army screen, the placement and the result, so the player always recognises the ground.
 */
const INK = '#2b2f29';
/** What is green in summer is bare and brown in winter, on the printed sheet as on the ground. */
const GROWTH = {
  summer: { bank: ['#6b8748', '#8ba367'], bush: ['#8aa565', '#a3b981'], edge: 'rgb(66 84 46 / .9)', shade: 'rgb(62 82 44 / .55)', apple: '#b7c990', low: '#a9bd84', tree: '#93ae6d', rim: 'rgb(66 88 44 / .8)' },
  winter: { bank: ['#8b8471', '#a39c89'], bush: ['#a49c88', '#b7b09d'], edge: 'rgb(84 76 62 / .85)', shade: 'rgb(84 76 62 / .5)', apple: '#cdc8b8', low: '#c2bcaa', tree: '#b4ad9a', rim: 'rgb(92 84 70 / .8)' },
} as const;
const growth = (season: string) => GROWTH[season === 'winter' || season === 'thaw' ? 'winter' : 'summer'];
const NAME = "'Old Standard', Georgia, serif";
type Rgb = [number, number, number];
const PAPER: Rgb = [229, 228, 212];

/** Surfaces that share one look. Roads are drawn last so that they lie on top. */
/** `cold` = the fill on a winter map, `coldEdge` its line. */
const GROUPS: { of: Surface[]; fill: Rgb; cold?: Rgb; coldEdge?: Rgb; alpha: number; edge?: Rgb; edgeWidth?: number; hatch?: { rgb: Rgb; every: number; angle: number; alpha: number } }[] = [
  { of: ['tallGrass', 'crops', 'garden'], fill: [205, 214, 172], cold: [219, 212, 190], alpha: 0.42 },
  { of: ['wheat', 'stubble'], fill: [229, 214, 158], alpha: 0.62, hatch: { rgb: [178, 148, 78], every: 5, angle: 0.5, alpha: 0.34 } },
  { of: ['ploughed'], fill: [214, 199, 172], alpha: 0.6, hatch: { rgb: [140, 108, 76], every: 4.2, angle: -0.35, alpha: 0.36 } },
  { of: ['orchardFloor'], fill: [207, 217, 176], cold: [222, 218, 204], alpha: 0.6 },
  { of: ['forestFloor'], fill: [176, 197, 147], cold: [208, 203, 188], coldEdge: [128, 118, 98], alpha: 0.92, edge: [104, 132, 76], edgeWidth: 0.8 },
  { of: ['marsh', 'mud'], fill: [201, 212, 196], cold: [206, 200, 184], alpha: 0.6, hatch: { rgb: [92, 134, 148], every: 6.5, angle: 0, alpha: 0.42 } },
  { of: ['reeds'], fill: [194, 204, 152], cold: [208, 190, 146], alpha: 0.85, edge: [112, 124, 72], coldEdge: [136, 114, 72], edgeWidth: 0.6, hatch: { rgb: [96, 98, 56], every: 3.6, angle: Math.PI / 2, alpha: 0.4 } },
  { of: ['snow', 'deepSnow', 'ice', 'sand'], fill: [240, 242, 240], alpha: 0.7 },
  { of: ['shallowWater', 'deepWater'], fill: [158, 196, 206], alpha: 1, edge: [56, 104, 128], edgeWidth: 1.1 },
  { of: ['courtyard', 'rubble'], fill: [212, 206, 186], alpha: 0.85, edge: [120, 114, 98], edgeWidth: 0.6 },
  { of: ['track'], fill: [238, 232, 212], alpha: 0.9, edge: [132, 108, 78], edgeWidth: 0.7 },
  { of: ['dirtRoad'], fill: [247, 243, 226], alpha: 1, edge: [74, 62, 48], edgeWidth: 1.15 },
  { of: ['pavedRoad'], fill: [205, 128, 92], alpha: 1, edge: [70, 48, 38], edgeWidth: 1.3 },
];

/** Smooth cubic upsampling of the height grid to one value per pixel, north at the top. */
function heights(map: BattleMap, w: number, hgt: number, ppm: number): Float32Array {
  const { cell, cols, rows, h } = map.ground;
  const spline = (t: number): Rgb & { 3?: number } => {
    const a = 1 - t;
    return [(a * a * a) / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (3 * a * a * a - 6 * a * a + 4) / 6] as Rgb;
  };
  const wide = new Float32Array(w * rows);
  for (let x = 0; x < w; x++) {
    const g = (x + 0.5) / ppm / cell;
    const c = Math.floor(g);
    const [k0, k1, k2] = spline(g - c);
    const k3 = 1 - k0 - k1 - k2;
    const at = [c - 1, c, c + 1, c + 2].map((v) => clamp(v, 0, cols - 1));
    for (let r = 0; r < rows; r++) {
      const o = r * cols;
      wide[r * w + x] = h[o + at[0]!]! * k0 + h[o + at[1]!]! * k1 + h[o + at[2]!]! * k2 + h[o + at[3]!]! * k3;
    }
  }
  const out = new Float32Array(w * hgt);
  for (let y = 0; y < hgt; y++) {
    const g = (map.height - (y + 0.5) / ppm) / cell;
    const r = Math.floor(g);
    const [k0, k1, k2] = spline(g - r);
    const k3 = 1 - k0 - k1 - k2;
    const [a, b, c, d] = [r - 1, r, r + 1, r + 2].map((v) => clamp(v, 0, rows - 1) * w) as [number, number, number, number];
    for (let x = 0; x < w; x++) out[y * w + x] = wide[a + x]! * k0 + wide[b + x]! * k1 + wide[c + x]! * k2 + wide[d + x]! * k3;
  }
  return out;
}

/** Contour step in metres that gives a readable number of lines. */
export function contourStep(map: BattleMap): number {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of map.ground.h) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return [1, 2, 2.5, 5, 10].find((s) => (hi - lo) / s < 18) ?? 20;
}

function paintGround(map: BattleMap, ctx: CanvasRenderingContext2D, w: number, hgt: number, ppm: number): { h: Float32Array; step: number } {
  const image = ctx.createImageData(w, hgt);
  const px = image.data;
  const h = heights(map, w, hgt, ppm);
  const step = contourStep(map);
  const rgb = new Float32Array(w * hgt * 3);
  // Paper and relief: light from the north-west, shadows in a cool grey.
  for (let y = 0; y < hgt; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const dx = (h[x < w - 1 ? i + 1 : i]! - h[x > 0 ? i - 1 : i]!) * ppm * 0.5;
      const dy = (h[y < hgt - 1 ? i + w : i]! - h[y > 0 ? i - w : i]!) * ppm * 0.5;
      const light = clamp((dx + dy) * -1.5, -1, 1);
      const k = light < 0 ? -light * 0.34 : -light * 0.05;
      rgb[i * 3] = PAPER[0] + (128 - PAPER[0]) * k;
      rgb[i * 3 + 1] = PAPER[1] + (134 - PAPER[1]) * k;
      rgb[i * 3 + 2] = PAPER[2] + (138 - PAPER[2]) * k;
    }
  }
  // Surfaces, each as a soft mask with a clean edge.
  const present = new Set(map.surface);
  const mw = map.width;
  const mh = map.height;
  const cold = map.season === 'winter' || map.season === 'thaw';
  for (const group of GROUPS) {
    const fill = cold ? group.cold ?? group.fill : group.fill;
    const edge = cold ? group.coldEdge ?? group.edge : group.edge;
    const codes = new Set(group.of.map((s) => SURFACES.indexOf(s)).filter((c) => present.has(c)));
    if (!codes.size) continue;
    const mask = new Float32Array(mw * mh);
    for (let i = 0; i < mask.length; i++) mask[i] = codes.has(map.surface[i]!) ? 1 : 0;
    const soft = new Float32Array(mw * mh);
    for (let y = 0; y < mh; y++) {
      for (let x = 0; x < mw; x++) {
        let sum = 0;
        let n = 0;
        for (let yy = Math.max(0, y - 1); yy <= Math.min(mh - 1, y + 1); yy++) {
          for (let xx = Math.max(0, x - 1); xx <= Math.min(mw - 1, x + 1); xx++) {
            sum += mask[yy * mw + xx]!;
            n++;
          }
        }
        soft[y * mw + x] = sum / n;
      }
    }
    const half = (group.edgeWidth ?? 0) * clamp(ppm / 1.6, 0.8, 1.7);
    const cos = group.hatch ? Math.cos(group.hatch.angle) : 0;
    const sin = group.hatch ? Math.sin(group.hatch.angle) : 0;
    for (let y = 0; y < hgt; y++) {
      const gy = clamp(mh - (y + 0.5) / ppm - 0.5, 0, mh - 1.001);
      const r = Math.floor(gy);
      const fy = gy - r;
      for (let x = 0; x < w; x++) {
        const gx = clamp((x + 0.5) / ppm - 0.5, 0, mw - 1.001);
        const c = Math.floor(gx);
        const fx = gx - c;
        const o = r * mw + c;
        const v = (soft[o]! * (1 - fx) + soft[o + 1]! * fx) * (1 - fy) + (soft[o + mw]! * (1 - fx) + soft[o + mw + 1]! * fx) * fy;
        if (v < 0.12) continue;
        const inside = (v - 0.5) * 3 * ppm;
        const i = (y * w + x) * 3;
        let cover = clamp(inside + 0.5, 0, 1) * group.alpha;
        let [cr, cg, cb] = fill;
        if (cover > 0 && group.hatch) {
          const wave = Math.abs(((((x * sin + y * cos) / ppm / group.hatch.every) % 1) + 1) % 1 - 0.5) * group.hatch.every * ppm;
          const line = clamp(1.05 - wave, 0, 1) * group.hatch.alpha;
          cr += (group.hatch.rgb[0] - cr) * line;
          cg += (group.hatch.rgb[1] - cg) * line;
          cb += (group.hatch.rgb[2] - cb) * line;
        }
        rgb[i] = rgb[i]! + (cr - rgb[i]!) * cover;
        rgb[i + 1] = rgb[i + 1]! + (cg - rgb[i + 1]!) * cover;
        rgb[i + 2] = rgb[i + 2]! + (cb - rgb[i + 2]!) * cover;
        if (edge) {
          cover = clamp(half - Math.abs(inside) + 0.35, 0, 1);
          rgb[i] = rgb[i]! + (edge[0] - rgb[i]!) * cover;
          rgb[i + 1] = rgb[i + 1]! + (edge[1] - rgb[i + 1]!) * cover;
          rgb[i + 2] = rgb[i + 2]! + (edge[2] - rgb[i + 2]!) * cover;
        }
      }
    }
  }
  // Contours in brown, every fifth one stronger.
  const grain = createRng(map.seed + 11);
  for (let y = 0; y < hgt; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const gx = h[x < w - 1 ? i + 1 : i]! - h[x > 0 ? i - 1 : i]!;
      const gy = h[y < hgt - 1 ? i + w : i]! - h[y > 0 ? i - w : i]!;
      const slope = Math.hypot(gx, gy) / 2;
      let ink = 0;
      if (slope > 0.0012) {
        const v = h[i]! / step;
        const n = Math.round(v);
        const away = (Math.abs(v - n) * step) / slope;
        const strong = n % 5 === 0;
        ink = clamp((strong ? 1.15 : 0.72) * clamp(ppm / 2, 1, 1.5) - away + 0.4, 0, 1) * (strong ? 0.8 : 0.5) * clamp(slope / 0.004, 0, 1);
      }
      const noise = (grain.next() - 0.5) * 5;
      px[i * 4] = rgb[i * 3]! + (158 - rgb[i * 3]!) * ink + noise;
      px[i * 4 + 1] = rgb[i * 3 + 1]! + (112 - rgb[i * 3 + 1]!) * ink + noise;
      px[i * 4 + 2] = rgb[i * 3 + 2]! + (70 - rgb[i * 3 + 2]!) * ink + noise;
      px[i * 4 + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return { h, step };
}

/** Walks along a line and calls back at even steps, leaving out its gaps. */
export function walkLine(line: Pick<LineFeature, 'points' | 'gaps'>, every: number, visit: (at: Vec2, dir: Vec2, along: number, gap: LineFeature['gaps'][number] | undefined) => void): void {
  let along = 0;
  let next = every / 2;
  for (let i = 0; i + 1 < line.points.length; i++) {
    const a = line.points[i]!;
    const b = line.points[i + 1]!;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length < 1e-6) continue;
    const dir = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
    while (next <= along + length) {
      const s = next - along;
      const here = next;
      visit({ x: a.x + dir.x * s, y: a.y + dir.y * s }, dir, here, line.gaps.find((g) => here >= g.from && here <= g.to));
      next += every;
    }
    along += length;
  }
}

function paintLines(map: BattleMap, ctx: CanvasRenderingContext2D, ppm: number, scars?: MapScars): void {
  const X = (p: Vec2) => p.x * ppm;
  const Y = (p: Vec2) => (map.height - p.y) * ppm;
  const rng = createRng(map.seed + 5);
  const dot = (p: Vec2, r: number) => { ctx.beginPath(); ctx.arc(X(p), Y(p), r, 0, Math.PI * 2); };
  const broken = (l: LineFeature): LineFeature => {
    const more = scars?.gaps.filter((g) => g.lineId === l.id) ?? [];
    return more.length ? { ...l, gaps: [...l.gaps, ...more.map((g) => ({ from: g.from, to: g.to, kind: 'hole' as const }))] } : l;
  };
  const strokeParts = (l: LineFeature) => {
    ctx.beginPath();
    let open = false;
    walkLine(l, 0.8, (p, _d, _a, gap) => {
      if (gap) open = false;
      else if (open) ctx.lineTo(X(p), Y(p));
      else { ctx.moveTo(X(p), Y(p)); open = true; }
    });
    ctx.stroke();
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const raw of map.lines) {
    const l = broken(raw);
    const thin = Math.max(1, ppm * 0.45);
    if (l.kind === 'bocage' || l.kind === 'hedge') {
      const wide = Math.max(l.kind === 'bocage' ? 1.7 : 1.1, l.width * ppm * (l.kind === 'bocage' ? 0.85 : 0.7));
      if (ppm < 1.05) {
        // Too small for bushes: one clean line.
        ctx.strokeStyle = growth(map.season).bank[l.kind === 'bocage' ? 0 : 1];
        ctx.lineWidth = wide;
        strokeParts(l);
        continue;
      }
      const tufts: { p: Vec2; r: number }[] = [];
      walkLine(l, Math.max(1.2, wide / ppm / 1.9), (p, d, _a, gap) => {
        if (gap) return;
        const side = rng.range(-0.16, 0.16) * wide / ppm;
        tufts.push({ p: { x: p.x - d.y * side, y: p.y + d.x * side }, r: wide * rng.range(0.42, 0.66) });
      });
      ctx.fillStyle = growth(map.season).edge;
      for (const t of tufts) { dot(t.p, t.r + Math.max(0.55, ppm * 0.28)); ctx.fill(); }
      ctx.fillStyle = growth(map.season).bush[l.kind === 'bocage' ? 0 : 1];
      for (const t of tufts) { dot(t.p, t.r); ctx.fill(); }
      if (l.kind === 'bocage' && ppm > 1.2) {
        ctx.fillStyle = growth(map.season).shade;
        tufts.forEach((t, i) => { if (i % 2) { dot(t.p, t.r * 0.32); ctx.fill(); } });
      }
    } else if (l.kind === 'stoneWall' || l.kind === 'fence' || l.kind === 'wire' || l.kind === 'trench') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = l.kind === 'stoneWall' ? thin * 1.5 : l.kind === 'trench' ? thin * 2 : thin * 0.8;
      if (l.kind === 'fence') ctx.setLineDash([4 * thin, 3 * thin]);
      strokeParts(l);
      ctx.setLineDash([]);
      if (l.kind === 'wire' || l.kind === 'trench') {
        walkLine(l, 4, (p, d, _a, gap) => {
          if (gap) return;
          ctx.beginPath();
          ctx.moveTo(X(p) - d.y * 2.4 * thin, Y(p) - d.x * 2.4 * thin);
          ctx.lineTo(X(p) + d.y * 2.4 * thin, Y(p) + d.x * 2.4 * thin);
          ctx.stroke();
        });
      }
    } else if (l.kind === 'stream' || l.kind === 'ditch') {
      ctx.strokeStyle = '#4f87a0';
      ctx.lineWidth = l.kind === 'stream' ? Math.max(1.4, l.width * ppm * 0.6) : thin;
      if (l.kind === 'ditch') ctx.setLineDash([3 * thin, 2.4 * thin]);
      strokeParts(l);
      ctx.setLineDash([]);
    } else if (l.kind === 'railway') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = thin * 1.2;
      strokeParts(l);
      walkLine(l, 5, (p, d) => {
        ctx.beginPath();
        ctx.moveTo(X(p) - d.y * 2.8 * thin, Y(p) - d.x * 2.8 * thin);
        ctx.lineTo(X(p) + d.y * 2.8 * thin, Y(p) + d.x * 2.8 * thin);
        ctx.stroke();
      });
    } else {
      // Sunken lane: short strokes pointing down into it from both sides.
      ctx.strokeStyle = 'rgb(140 104 66 / .8)';
      ctx.lineWidth = thin * 0.8;
      const half = l.width / 2;
      walkLine(l, 2.6, (p, d) => {
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo((p.x - d.y * half * s) * ppm, (map.height - (p.y + d.x * half * s)) * ppm);
          ctx.lineTo((p.x - d.y * (half + 1.5) * s) * ppm, (map.height - (p.y + d.x * (half + 1.5) * s)) * ppm);
          ctx.stroke();
        }
      });
    }
  }
}

/** Half a transport aircraft from above, from the nose along the right side to the tail. Metres, forwards is up. True size: 19 m long, 29 m across. */
const AIRCRAFT = [[0, 9.4], [0.9, 8.4], [1, 3.9], [14.4, 1.4], [14.6, -0.6], [1, -1.9], [0.7, -6.6], [4.9, -7.3], [4.9, -8.8], [0.6, -8.8], [0, -9.4]] as const;
/** The wrecked aircraft of an airfield. A surveyor would draw them, and men look for them, because there is nothing else to lie behind. */
export function paintAircraft(map: BattleMap, ctx: CanvasRenderingContext2D, ppm: number, fill: string, line: string): void {
  for (const p of map.props) {
    if (p.kind !== 'ju52' && p.kind !== 'ju52Burnt') continue;
    const [sin, cos] = [Math.sin(p.heading), Math.cos(p.heading)];
    ctx.beginPath();
    for (const [i, [x, y]] of [...AIRCRAFT, ...AIRCRAFT.map(([a, b]) => [-a, b] as const).reverse()].entries()) {
      const [px, py] = [(p.at.x + x * cos + y * sin) * ppm, (map.height - (p.at.y - x * sin + y * cos)) * ppm];
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath();
    // Of a burnt one only the shape is left.
    ctx.fillStyle = fill;
    if (p.kind === 'ju52') ctx.fill();
    ctx.strokeStyle = line;
    ctx.lineWidth = Math.max(0.9, ppm * 0.45);
    if (p.kind !== 'ju52') ctx.setLineDash([2.6 * ctx.lineWidth, 1.8 * ctx.lineWidth]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function paintThings(map: BattleMap, ctx: CanvasRenderingContext2D, ppm: number, scars?: MapScars): void {
  const X = (x: number) => x * ppm;
  const Y = (y: number) => (map.height - y) * ppm;
  for (const c of scars?.craters ?? []) {
    ctx.beginPath();
    ctx.arc(X(c.at.x), Y(c.at.y), Math.max(1.6, c.radius * ppm), 0, Math.PI * 2);
    ctx.fillStyle = 'rgb(120 98 70 / .28)';
    ctx.fill();
    ctx.strokeStyle = 'rgb(92 70 48 / .75)';
    ctx.lineWidth = Math.max(0.7, ppm * 0.3);
    ctx.stroke();
  }
  for (const t of map.trees) {
    const r = Math.max(1.3, t.crown * ppm * 0.82);
    if (t.kind === 'stump' || t.kind === 'deadTree' || (ppm < 1.05 && (t.kind === 'apple' || t.kind === 'bush'))) continue;
    ctx.beginPath();
    ctx.arc(X(t.at.x), Y(t.at.y), r, 0, Math.PI * 2);
    ctx.fillStyle = t.kind === 'apple' ? growth(map.season).apple : t.kind === 'bush' ? growth(map.season).low : growth(map.season).tree;
    ctx.fill();
    ctx.strokeStyle = growth(map.season).rim;
    ctx.lineWidth = Math.max(0.6, ppm * 0.3);
    ctx.stroke();
    if (r > 3) {
      ctx.beginPath();
      ctx.arc(X(t.at.x), Y(t.at.y), r * 0.62, 0.1, 1.6);
      ctx.stroke();
    }
  }
  paintAircraft(map, ctx, ppm, '#55564b', INK);
  for (const b of map.buildings) {
    const damage = Math.max(b.damage, scars?.buildings.find((s) => s.id === b.id)?.damage ?? 0);
    ctx.beginPath();
    b.outline.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Y(p.y)) : ctx.moveTo(X(p.x), Y(p.y))));
    ctx.closePath();
    const hollow = b.kind === 'ruin' || damage > 0.6;
    ctx.fillStyle = hollow ? 'rgb(214 206 186 / .9)' : b.kind === 'shed' || b.kind === 'barn' ? '#55564b' : INK;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(0.9, ppm * 0.45);
    if (hollow) ctx.setLineDash([3 * ctx.lineWidth, 2.2 * ctx.lineWidth]);
    ctx.stroke();
    ctx.setLineDash([]);
    if (b.kind === 'church') {
      const cx = X(b.outline.reduce((s, p) => s + p.x, 0) / b.outline.length);
      const cy = Y(b.outline.reduce((s, p) => s + p.y, 0) / b.outline.length);
      ctx.strokeStyle = '#efeee0';
      ctx.lineWidth = Math.max(1.2, ppm * 0.7);
      ctx.beginPath();
      ctx.moveTo(cx, cy - 3 * ppm); ctx.lineTo(cx, cy + 3 * ppm);
      ctx.moveTo(cx - 2 * ppm, cy - ppm); ctx.lineTo(cx + 2 * ppm, cy - ppm);
      ctx.stroke();
    }
  }
}

/** Where the names of a finished sheet stand, so that a pencil can go around them. The middle, in pixels of the sheet. */
interface Lettered { x: number; y: number; w: number; h: number; at: Vec2 }
const lettered = new WeakMap<HTMLCanvasElement, Lettered[]>();
function paintLettering(map: BattleMap, ctx: CanvasRenderingContext2D, w: number, hgt: number, ppm: number, ground: { h: Float32Array; step: number }, letter: number, names: boolean): void {
  const halo = (text: string, x: number, y: number, width: number) => {
    ctx.strokeStyle = 'rgb(232 231 217 / .88)';
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
  };
  // Heights on the strong contours, written along the slope as on a real sheet.
  const taken: Vec2[] = map.places.map((p) => ({ x: p.at.x * ppm, y: (map.height - p.at.y) * ppm }));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `italic ${letter * 0.78}px ${NAME}`;
  const { h, step } = ground;
  for (let y = 40; y < hgt - 40; y += 6) {
    for (let x = 40; x < w - 40; x += 6) {
      const i = y * w + x;
      const n = Math.round(h[i]! / step);
      if (n % 5 !== 0 || Math.abs(h[i]! / step - n) > 0.05) continue;
      const gx = h[i + 1]! - h[i - 1]!;
      const gy = h[i + w]! - h[i - w]!;
      if (Math.hypot(gx, gy) < 0.01 || taken.some((t) => Math.hypot(t.x - x, t.y - y) < letter * 13)) continue;
      taken.push({ x, y });
      let turn = Math.atan2(gy, gx) + Math.PI / 2;
      if (turn > Math.PI / 2) turn -= Math.PI;
      if (turn < -Math.PI / 2) turn += Math.PI;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(turn);
      ctx.fillStyle = '#94643a';
      halo(String(Math.round(n * step)), 0, 0, letter * 0.32);
      ctx.restore();
    }
  }
  if (!names) return;
  // The important names first, each in the nearest free spot around its place.
  const used: Lettered[] = [];
  for (const p of [...map.places].sort((a, b) => b.value - a.value)) {
    const size = letter * (1.02 + p.value * 0.14);
    ctx.font = `${p.value >= 2 ? '' : 'italic '}${size}px ${NAME}`;
    ctx.fillStyle = INK;
    const wide = ctx.measureText(p.name).width + letter * 0.5;
    const spots = [[0, 0], [0, -1.15], [0, 1.15], [0, -2.2], [0, 2.2], [0.62, -0.6], [-0.62, 0.6], [0.62, 0.6], [-0.62, -0.6], [0, -3.3], [0, 3.3]].map(([sx, sy]) => ({
      x: clamp(p.at.x * ppm + sx! * wide, wide / 2 + 3, w - wide / 2 - 3), y: clamp((map.height - p.at.y) * ppm + sy! * size, size, hgt - size) }));
    const free = spots.find((q) => !used.some((u) => Math.abs(q.x - u.x) < (wide + u.w) / 2 && Math.abs(q.y - u.y) < (size + u.h) / 2)) ?? spots[0]!;
    used.push({ x: free.x, y: free.y, w: wide, h: size, at: p.at });
    halo(p.name, free.x, free.y, letter * 0.36);
  }
  lettered.set(ctx.canvas, used);
}

export interface SheetOptions { ppm: number; scars?: MapScars | undefined; names?: boolean; grid?: boolean; letter?: number }
const cache = new Map<string, HTMLCanvasElement>();

/** The finished sheet. Drawing takes a few tenths of a second, so the last few are kept. */
export function drawSheet(map: BattleMap, o: SheetOptions): HTMLCanvasElement {
  const names = o.names ?? true;
  const letter = o.letter ?? 16;
  const key = [map.id, map.name, o.ppm.toFixed(3), names, letter, o.grid ?? true, o.scars ? `${o.scars.craters.length}/${o.scars.gaps.length}/${o.scars.buildings.length}` : ''].join('|');
  const old = cache.get(key);
  if (old) return old;
  const canvas = document.createElement('canvas');
  const w = (canvas.width = Math.max(1, Math.round(map.width * o.ppm)));
  const hgt = (canvas.height = Math.max(1, Math.round(map.height * o.ppm)));
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const ground = paintGround(map, ctx, w, hgt, o.ppm);
  if (o.grid ?? true) {
    ctx.strokeStyle = 'rgb(66 74 122 / .3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 100; x < map.width; x += 100) { ctx.moveTo(Math.round(x * o.ppm) + 0.5, 0); ctx.lineTo(Math.round(x * o.ppm) + 0.5, hgt); }
    for (let y = 100; y < map.height; y += 100) { ctx.moveTo(0, Math.round((map.height - y) * o.ppm) + 0.5); ctx.lineTo(w, Math.round((map.height - y) * o.ppm) + 0.5); }
    ctx.stroke();
  }
  paintLines(map, ctx, o.ppm, o.scars);
  paintThings(map, ctx, o.ppm, o.scars);
  paintLettering(map, ctx, w, hgt, o.ppm, ground, letter, names);
  cache.set(key, canvas);
  if (cache.size > 6) cache.delete(cache.keys().next().value!);
  return canvas;
}

/**
 * A map sheet on the page that fills its box, keeps the map's proportions and has a clear layer on top for pencil marks.
 * Metres to pixels through `to`, back through `from`.
 */
export class SheetView {
  readonly el = document.createElement('canvas');
  scale = 1;
  private map: BattleMap;
  private scars: MapScars | undefined;
  private base: HTMLCanvasElement | null = null;
  private off = { x: 0, y: 0 };
  private dpr = 1;
  private watch: ResizeObserver;
  /** Draws the marks. Units are CSS pixels. */
  marks: ((ctx: CanvasRenderingContext2D, view: SheetView) => void) | null = null;
  /** Fill the whole box and cut the edges, instead of showing the full map. */
  private cover: boolean;
  private paint: ((map: BattleMap, ppm: number, scars: MapScars | undefined, letter: number) => HTMLCanvasElement) | undefined;
  private names: boolean;

  constructor(map: BattleMap, o: { scars?: MapScars | undefined; cover?: boolean; names?: boolean; paint?: SheetView['paint'] } = {}) {
    this.map = map;
    this.scars = o.scars;
    this.cover = o.cover ?? false;
    this.paint = o.paint;
    this.names = o.names ?? true;
    this.el.className = 'sheet';
    this.watch = new ResizeObserver(() => this.layout());
    this.watch.observe(this.el);
  }
  private layout(): void {
    const w = this.el.clientWidth;
    const h = this.el.clientHeight;
    if (!w || !h) return;
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.el.width = Math.round(w * this.dpr);
    this.el.height = Math.round(h * this.dpr);
    const fit = this.cover ? Math.max : Math.min;
    this.scale = fit(w / this.map.width, h / this.map.height);
    this.off = { x: (w - this.map.width * this.scale) / 2, y: (h - this.map.height * this.scale) / 2 };
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const letter = Math.round(rem * this.dpr * clamp(w / 640, 0.8, 1.1));
    this.base = this.paint?.(this.map, this.scale * this.dpr, this.scars, letter) ?? drawSheet(this.map, { ppm: this.scale * this.dpr, scars: this.scars, names: this.names, letter });
    this.draw();
  }
  draw(): void {
    if (!this.base) return;
    const ctx = this.el.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.el.width, this.el.height);
    ctx.drawImage(this.base, Math.round(this.off.x * this.dpr), Math.round(this.off.y * this.dpr));
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.marks?.(ctx, this);
  }
  to(p: Vec2): Vec2 {
    return { x: this.off.x + p.x * this.scale, y: this.off.y + (this.map.height - p.y) * this.scale };
  }
  /** The name of the place there: its middle and its size on the page. */
  nameAt(place: Vec2): { x: number; y: number; w: number; h: number } | null {
    const n = this.base && lettered.get(this.base)?.find((q) => Math.hypot(q.at.x - place.x, q.at.y - place.y) < 1);
    return n ? { x: this.off.x + n.x / this.dpr, y: this.off.y + n.y / this.dpr, w: n.w / this.dpr, h: n.h / this.dpr } : null;
  }
  from(e: { offsetX: number; offsetY: number }): Vec2 {
    return { x: (e.offsetX - this.off.x) / this.scale, y: this.map.height - (e.offsetY - this.off.y) / this.scale };
  }
  dispose(): void {
    this.watch.disconnect();
  }
}
