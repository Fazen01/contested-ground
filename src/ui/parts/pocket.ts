import type { BattleMap, LineFeature, MapScars, SideView, Surface, Vec2 } from '../../shared/index.ts';
import { SURFACES, clamp } from '../../shared/index.ts';
import { paintAircraft, walkLine } from './sheet.ts';
import type { SheetView } from './sheet.ts';

/**
 * The small map in the corner of a battle. It is read in one second, so it says only what a glance can hold: where it is wooded, wet, built up, and where
 * the roads go. Hedges are a breath of green, and there are no contours, no grid, no names.
 */
type Rgb = readonly [number, number, number];
interface Tones { ground: Rgb; of: Partial<Record<Surface, Rgb>>; hedge: string; wood: Rgb; water: string; road: string; casing: string; house: string }
const SUMMER: Tones = {
  ground: [201, 209, 168], wood: [118, 146, 92], hedge: 'rgb(74 99 52 / .5)', water: '#5f9dbd', road: '#fdf8e8', casing: 'rgb(92 84 62 / .75)', house: '#33362f',
  of: {
    wheat: [226, 211, 150], stubble: [222, 210, 160], ploughed: [208, 190, 152], tallGrass: [191, 203, 150], crops: [194, 206, 146], garden: [190, 202, 148], orchardFloor: [176, 194, 132],
    marsh: [170, 190, 164], mud: [190, 182, 152], courtyard: [220, 212, 188], rubble: [206, 198, 180], reeds: [152, 168, 116],
  },
};
const WINTER: Tones = {
  ground: [231, 234, 232], wood: [150, 146, 130], hedge: 'rgb(96 88 72 / .45)', water: '#7fb0c6', road: '#a8987c', casing: 'rgb(84 74 58 / .7)', house: '#33332f',
  of: {
    wheat: [226, 222, 206], stubble: [225, 221, 205], ploughed: [214, 208, 196], tallGrass: [223, 222, 210], crops: [224, 223, 212], garden: [221, 219, 207], orchardFloor: [212, 209, 197],
    marsh: [198, 208, 208], mud: [202, 194, 178], courtyard: [217, 213, 203], rubble: [206, 201, 190], ice: [178, 204, 216], reeds: [194, 174, 130],
  },
};
/** Drawn larger and made smaller again, so that thin things stay soft instead of breaking up. */
const FINE = 3;

const kept = new Map<string, HTMLCanvasElement>();
export function drawPocket(map: BattleMap, ppm: number, scars?: MapScars): HTMLCanvasElement {
  const key = `${map.id} ${map.name} ${ppm.toFixed(3)} ${scars?.buildings.length ?? 0} ${scars?.gaps.length ?? 0}`;
  const old = kept.get(key);
  if (old) return old;
  const tone = map.season === 'winter' || map.season === 'thaw' ? WINTER : SUMMER;
  const k = ppm * FINE;
  const big = canvasOf(map.width * k, map.height * k);
  const ctx = big.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(floor(map, tone), 0, 0, big.width, big.height);
  const X = (p: Vec2) => p.x * k;
  const Y = (p: Vec2) => (map.height - p.y) * k;
  ctx.lineCap = ctx.lineJoin = 'round';
  /** Widths are given in pixels of the finished map, but never thinner than the real thing. */
  const width = (metres: number, least: number) => Math.max(metres * k, least * FINE);
  const trace = (l: LineFeature, whole = false) => {
    ctx.beginPath();
    let open = false;
    walkLine(l, 1.2, (p, _d, _a, gap) => { if (gap && !whole) open = false; else if (open) ctx.lineTo(X(p), Y(p)); else { ctx.moveTo(X(p), Y(p)); open = true; } });
  };
  for (const l of map.lines) if (l.kind === 'bocage' || l.kind === 'hedge') { trace(l); ctx.strokeStyle = tone.hedge; ctx.lineWidth = width(l.width * 0.6, l.kind === 'bocage' ? 1.15 : 0.8); ctx.stroke(); }
  for (const l of map.lines) if (l.kind === 'stream') { trace(l, true); ctx.strokeStyle = tone.water; ctx.lineWidth = width(l.width, 1.5); ctx.stroke(); }
  // All edges first and then all fills, so that roads flow into each other where they meet.
  const roads = map.roads ?? [];
  const least = (r: { width: number }) => (r.width > 5 ? 2.5 : r.width > 3.4 ? 1.9 : 1.2);
  const run = (points: Vec2[]) => { ctx.beginPath(); points.forEach((p, i) => (i ? ctx.lineTo(X(p), Y(p)) : ctx.moveTo(X(p), Y(p)))); };
  for (const r of roads) if (r.width > 2.6) { run(r.points); ctx.strokeStyle = tone.casing; ctx.lineWidth = width(r.width, least(r)) + 1.1 * FINE; ctx.stroke(); }
  for (const r of roads) { run(r.points); ctx.strokeStyle = tone.road; ctx.globalAlpha = r.width > 2.6 ? 1 : 0.7; ctx.lineWidth = width(r.width, least(r)); ctx.stroke(); }
  ctx.globalAlpha = 1;
  for (const l of map.lines) if (l.kind === 'railway') {
    trace(l, true);
    ctx.strokeStyle = tone.house; ctx.lineWidth = 1.9 * FINE; ctx.stroke();
    ctx.setLineDash([4 * FINE, 4 * FINE]); ctx.lineCap = 'butt'; ctx.strokeStyle = tone.road; ctx.lineWidth = 0.9 * FINE; ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'round';
  }
  paintAircraft(map, ctx, ppm * FINE, tone.house, tone.house);
  // Houses a little larger than they are. A village must be seen as a village.
  for (const b of map.buildings) {
    const ruin = b.kind === 'ruin' || Math.max(b.damage, scars?.buildings.find((s) => s.id === b.id)?.damage ?? 0) > 0.6;
    ctx.beginPath();
    b.outline.forEach((p, i) => (i ? ctx.lineTo(X(p), Y(p)) : ctx.moveTo(X(p), Y(p))));
    ctx.closePath();
    ctx.globalAlpha = ruin ? 0.55 : 1;
    ctx.fillStyle = ctx.strokeStyle = tone.house;
    ctx.lineWidth = 1.1 * FINE;
    ctx.stroke();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const out = canvasOf(map.width * ppm, map.height * ppm);
  const small = out.getContext('2d')!;
  small.imageSmoothingQuality = 'high';
  small.drawImage(big, 0, 0, out.width, out.height);
  kept.set(key, out);
  if (kept.size > 4) kept.delete(kept.keys().next().value!);
  return out;
}
function canvasOf(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}
/** One pixel for each metre: what grows there, with the light of a low sun from the north-west, so that a hill is seen as a hill. */
function floor(map: BattleMap, tone: Tones): HTMLCanvasElement {
  const c = canvasOf(map.width, map.height);
  const ctx = c.getContext('2d')!;
  const image = ctx.createImageData(map.width, map.height);
  const wet = SURFACES.flatMap((s, i) => (s === 'deepWater' || s === 'shallowWater' ? [i] : []));
  const wood = SURFACES.indexOf('forestFloor');
  const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as unknown as Rgb;
  // Most maps say where their roads go. The others show the worn ground itself.
  const worn = map.roads?.length ? tone.ground : hex(tone.road);
  const table = SURFACES.map((s) => tone.of[s] ?? (s === 'dirtRoad' || s === 'pavedRoad' || s === 'track' ? worn : tone.ground));
  const water = hex(tone.water);
  const { cell, cols, rows, h } = map.ground;
  const up = (x: number, y: number) => h[clamp(Math.round(y / cell), 0, rows - 1) * cols + clamp(Math.round(x / cell), 0, cols - 1)]!;
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    const s = map.surface[y * map.width + x]!;
    const rgb = wet.includes(s) ? water : s === wood ? tone.wood : table[s]!;
    const slope = (up(x + 9, y - 9) - up(x - 9, y + 9)) / 25;
    const light = wet.includes(s) ? 1 : 1 + clamp(-slope * 1.1, -0.2, 0.1);
    const i = ((map.height - 1 - y) * map.width + x) * 4;
    for (let n = 0; n < 3; n++) image.data[i + n] = rgb[n]! * light;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return c;
}

const PEN = { own: '#1f5fb8', foe: '#c4301d', pick: '#e8b92f', chalk: '#fffdf0', none: '#6d7263', ink: '#1c211c' };
export interface PocketState {
  map: BattleMap;
  view: SideView;
  selected: Set<string>;
  /** What the screen shows of the ground. */
  seen: { x0: number; x1: number; y0: number; y1: number };
  /** Where own men may be placed before the battle. */
  zones: Vec2[][];
}
/** What changes: the part of the ground on the screen, the places and who holds them, enemies (full = seen, hollow = a guess) and our teams on top. */
export function paintPocket(ctx: CanvasRenderingContext2D, sheet: SheetView, s: PocketState): void {
  const { map, view } = s;
  const wide = sheet.el.clientWidth;
  const high = sheet.el.clientHeight;
  /** Larger signs on the larger map, but not as much larger as the map. */
  const k = Math.max(0.8, Math.sqrt(wide / 289));
  const large = wide > 420;
  // The ground on the screen is bright, the rest lies in a little shade.
  const a = sheet.to({ x: clamp(s.seen.x0, 0, map.width), y: clamp(s.seen.y1, 0, map.height) });
  const b = sheet.to({ x: clamp(s.seen.x1, 0, map.width), y: clamp(s.seen.y0, 0, map.height) });
  const frame = [a.x + 1, a.y + 1, b.x - a.x - 2, b.y - a.y - 2] as const;
  ctx.fillStyle = 'rgb(16 22 18 / .2)';
  ctx.beginPath();
  ctx.rect(0, 0, wide, high);
  ctx.rect(...frame);
  ctx.fill('evenodd');
  for (const z of s.zones) {
    ctx.beginPath();
    z.forEach((q, i) => { const p = sheet.to(q); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
    ctx.closePath();
    ctx.fillStyle = 'rgb(31 95 184 / .16)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = PEN.own;
    ctx.stroke();
  }
  ctx.lineWidth = 3.6;
  ctx.strokeStyle = 'rgb(16 22 18 / .75)';
  ctx.strokeRect(...frame);
  ctx.lineWidth = 1.7;
  ctx.strokeStyle = PEN.chalk;
  ctx.strokeRect(...frame);
  for (const p of map.places) {
    const by = view.places.find((q) => q.id === p.id)?.holder ?? 'none';
    const colour = by === view.side ? PEN.own : by === 'none' ? PEN.none : by === 'disputed' ? PEN.pick : PEN.foe;
    const q = sheet.to(p.at);
    const r = (p.value === 3 ? 6.6 : 4.5) * k;
    ctx.beginPath();
    ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
    ctx.fillStyle = PEN.chalk;
    ctx.fill();
    ctx.lineWidth = 2.5 * k;
    ctx.strokeStyle = colour;
    ctx.stroke();
    // The one that decides the battle has a point in the middle.
    if (p.value === 3) { ctx.beginPath(); ctx.arc(q.x, q.y, 2.5 * k, 0, Math.PI * 2); ctx.fillStyle = colour; ctx.fill(); }
  }
  if (large) names(ctx, sheet, map, wide, high);
  for (const c of view.contacts) {
    const p = sheet.to(c.at);
    const size = (c.guess === 'tank' || c.guess === 'gun' ? 6.4 : 5.2) * k;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - size); ctx.lineTo(p.x + size, p.y); ctx.lineTo(p.x, p.y + size); ctx.lineTo(p.x - size, p.y);
    ctx.closePath();
    ctx.lineWidth = 3.8 * k;
    ctx.strokeStyle = PEN.chalk;
    ctx.stroke();
    ctx.fillStyle = c.level === 'seen' || c.level === 'identified' ? PEN.foe : 'rgb(255 253 240 / .92)';
    ctx.fill();
    ctx.lineWidth = 1.7 * k;
    ctx.strokeStyle = PEN.foe;
    ctx.stroke();
  }
  // The chosen ones last, on top of their neighbours.
  const alive = view.own.filter((t) => t.vehicle || t.soldiers.some((m) => m.health === 'fit' || m.health === 'wounded'));
  for (const pass of [false, true]) for (const t of alive) {
    if (s.selected.has(t.id) !== pass) continue;
    const p = sheet.to(t.at);
    const [w, h] = pass ? [13 * k, 9.4 * k] : [10.6 * k, 7.6 * k];
    ctx.fillStyle = pass ? PEN.ink : PEN.chalk;
    ctx.fillRect(p.x - w / 2 - 1.4, p.y - h / 2 - 1.4, w + 2.8, h + 2.8);
    ctx.fillStyle = pass ? PEN.pick : PEN.own;
    ctx.fillRect(p.x - w / 2, p.y - h / 2, w, h);
  }
}
/** Only on the large map, where there is room for them. */
function names(ctx: CanvasRenderingContext2D, sheet: SheetView, map: BattleMap, wide: number, high: number): void {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const used: { x: number; y: number; w: number }[] = [];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const p of [...map.places].sort((m, n) => n.value - m.value)) {
    const size = rem * (0.95 + p.value * 0.1);
    ctx.font = `${size}px 'Old Standard', Georgia, serif`;
    const w = ctx.measureText(p.name).width;
    const at = sheet.to(p.at);
    const x = clamp(at.x, w / 2 + 5, wide - w / 2 - 5);
    const y = [at.y - size * 1.35, at.y + size * 1.4].find((v) => v > size && v < high - size && !used.some((u) => Math.abs(u.y - v) < size * 1.1 && Math.abs(u.x - x) < (u.w + w) / 2 + 6));
    if (y === undefined) continue;
    used.push({ x, y, w });
    ctx.strokeStyle = 'rgb(255 253 240 / .9)';
    ctx.lineWidth = size * 0.3;
    ctx.strokeText(p.name, x, y);
    ctx.fillStyle = PEN.ink;
    ctx.fillText(p.name, x, y);
  }
}
