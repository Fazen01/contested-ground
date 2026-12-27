/**
 * Quick drawing of a map without a browser, for designing. Usage:
 *   node maps/tools/preview.ts <map> <file.png> [x y width] [--plan] [--seen <post>;<post>] [--man 1]
 * --plan draws zones, places, ways to attack and field numbers. --seen darkens the places where nobody of
 * --man metres can be seen from these posts by the real battle rules. A post is x,y,height of the eyes, or the id of a house.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { mapgen } from '../../src/mapgen/index.ts';
import { inside, length, noise2, pointAt } from '../../src/mapgen/geometry.ts';
import { heightAt } from '../../src/mapgen/ground.ts';
import { openEyes } from './eyes.ts';
import type { Vec2 } from '../../src/shared/index.ts';
import { png } from './png.ts';

const words = process.argv.slice(2);
const flags = words.filter((w) => w.startsWith('--'));
const seenAt = words.includes('--seen') ? words[words.indexOf('--seen') + 1] : undefined;
const plain = words.filter((w, i) => !w.startsWith('--') && !['--seen', '--man'].includes(words[i - 1] ?? ''));
const [id = 'hill192', file = `shots/${id}.png`] = plain;
const map = await mapgen.loadMap(id);
const [cx, cy, wide] = plain.length > 4 ? plain.slice(2, 5).map(Number) as [number, number, number] : [map.width / 2, map.height / 2, Math.max(map.width, map.height) + 10];
const N = 1300;
const s = N / wide;
const rgb = new Uint8Array(N * N * 3);
const px = (p: Vec2): [number, number] => [(p.x - cx) * s + N / 2, N / 2 - (p.y - cy) * s];
const COLOURS = [
  0x74853f, 0x8d9148, 0x9a8259, 0x8a867c, 0x8f7a52, 0x7c6242, 0xc9ad5c, 0x6c7f3c, 0x4b5530, 0x6d5a3e, 0x54706a, 0x35525a, 0x9a9384, 0x9c9178,
  0xb7a477, 0xdfe5ea, 0xe9eef2, 0xb5cad3, 0x5f7a38, 0x5b6a3c, 0xb5a565, 0x647f35, 0xc2b183,
];
const put = (x: number, y: number, c: number, a = 1): void => {
  const X = Math.floor(x);
  const Y = Math.floor(y);
  if (X < 0 || Y < 0 || X >= N || Y >= N) return;
  const i = (Y * N + X) * 3;
  rgb[i] = rgb[i]! * (1 - a) + (c >> 16) * a;
  rgb[i + 1] = rgb[i + 1]! * (1 - a) + ((c >> 8) & 255) * a;
  rgb[i + 2] = rgb[i + 2]! * (1 - a) + (c & 255) * a;
};
const disc = (p: Vec2, r: number, c: number, a = 1, rough = 0): void => {
  const [X, Y] = px(p);
  const R = Math.max(0.6, r * s);
  for (let y = -R - 1; y <= R + 1; y++) for (let x = -R - 1; x <= R + 1; x++) {
    const d = Math.hypot(x, y) / R;
    if (d < 1 - rough * (0.5 + 0.5 * noise2((X + x) / 3, (Y + y) / 3, 5))) put(X + x, Y + y, c, a);
  }
};
const stroke = (line: readonly Vec2[], r: number, c: number, a = 1): void => {
  for (let d = 0, total = length(line); d <= total; d += Math.max(0.25, 0.7 / s)) disc(pointAt(line, d).at, r, c, a);
};
for (let Y = 0; Y < N; Y++) {
  for (let X = 0; X < N; X++) {
    const x = (X - N / 2) / s + cx;
    const y = (N / 2 - Y) / s + cy;
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
    const v = map.surface[Math.floor(y) * map.width + Math.floor(x)]!;
    const slope = (heightAt(map.ground, x + 2, y) - heightAt(map.ground, x - 2, y)) * 0.7 - (heightAt(map.ground, x, y + 2) - heightAt(map.ground, x, y - 2)) * 0.7;
    const light = 0.9 + Math.max(-0.55, Math.min(0.45, slope * 0.45)) + 0.07 * noise2(x / 2.3, y / 2.3, 9) + 0.07 * noise2(x / 21, y / 21, 8);
    const c = COLOURS[v] ?? 0xff00ff;
    const i = (Y * N + X) * 3;
    rgb[i] = Math.min(255, (c >> 16) * light);
    rgb[i + 1] = Math.min(255, ((c >> 8) & 255) * light);
    rgb[i + 2] = Math.min(255, (c & 255) * light);
  }
}
for (const c of map.before?.craters ?? []) {
  disc(c.at, c.radius * 1.5, 0xb09a72, 0.55, 0.5);
  disc(c.at, c.radius * 0.8, 0x4b3d2a, 0.75);
}
const shadow = (p: Vec2, h: number): Vec2 => ({ x: p.x + h * 0.7, y: p.y + h * 0.45 });
const parts = (points: readonly Vec2[], gaps: { from: number; to: number }[], visit: (at: Vec2) => void): void => {
  for (let d = 0, total = length(points); d <= total; d += Math.max(0.3, 1 / s)) if (!gaps.some((g) => d > g.from && d < g.to)) visit(pointAt(points, d).at);
};
for (const l of map.lines) {
  if (l.kind === 'sunkenLane') stroke(l.points, l.width / 2, 0x3a3020, 0.12 * Math.min(1, l.height));
  if (l.kind === 'trench' || l.kind === 'ditch') stroke(l.points, l.width / 2, 0x2f2617, 0.5);
  if (['bocage', 'hedge', 'stoneWall'].includes(l.kind)) parts(l.points, l.gaps, (at) => disc(shadow(at, l.height), l.width / 2, 0x10140a, 0.12));
}
for (const t of map.trees) if (t.kind !== 'stump') disc(shadow(t.at, t.height * 0.6), t.crown, 0x10140a, t.kind === 'deadTree' ? 0.12 : 0.35);
for (const l of map.lines) {
  const c = { bocage: 0x46592a, hedge: 0x566b32, stoneWall: 0xa9a292, fence: 0x8a7350, wire: 0x55504a, railway: 0x333333, stream: 0x4a7f86 }[l.kind as string];
  if (c !== undefined) parts(l.points, l.gaps, (at) => disc(at, l.width / 2, c, 1, GREENISH(l.kind) ? 0.6 : 0));
}
function GREENISH(k: string): boolean { return k === 'bocage' || k === 'hedge'; }
for (const b of map.buildings) {
  const xs = b.outline.map((p) => p.x);
  const ys = b.outline.map((p) => p.y);
  for (const dark of [true, false]) {
    for (let y = Math.min(...ys); y < Math.max(...ys); y += 0.5 / s) for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.5 / s) {
      if (!inside(b.outline, { x, y })) continue;
      const p = dark ? shadow({ x, y }, b.storeys * b.storeyHeight * (1 - b.damage)) : { x, y };
      const [X, Y] = px(p);
      const side = (x - b.outline[3]!.x) * (b.outline[0]!.x - b.outline[3]!.x) + (y - b.outline[3]!.y) * (b.outline[0]!.y - b.outline[3]!.y);
      const half = side / ((b.outline[0]!.x - b.outline[3]!.x) ** 2 + (b.outline[0]!.y - b.outline[3]!.y) ** 2) > 0.5;
      put(X, Y, dark ? 0x10140a : b.roof === 'none' ? 0xb0a894 : b.roof === 'thatch' ? (half ? 0xa58f5e : 0x7d6b45) : b.roof === 'tile' ? (half ? 0xa0654a : 0x7a4b38) : half ? 0x7d858c : 0x585f66, dark ? 0.25 : 1);
    }
  }
}
for (const t of map.trees) {
  const c = { oak: 0x55692f, elm: 0x4d6130, apple: 0x6f8240, poplar: 0x5f7436, pine: 0x36492c, birch: 0x728545, willow: 0x77884e, bush: 0x5a6b35, stump: 0x6b5840, deadTree: 0x857762 }[t.kind];
  disc(t.at, t.crown, c, t.kind === 'deadTree' ? 0.45 : 0.95, 0.5);
  if (t.kind !== 'deadTree') disc({ x: t.at.x - t.crown * 0.25, y: t.at.y - t.crown * 0.2 }, t.crown * 0.55, c + 0x141408, 0.7, 0.6);
}
for (const p of map.props) disc(p.at, p.solid?.radius ?? 0.6, 0xd8c8a0, 1);
if (seenAt) {
  const man = words.includes('--man') ? Number(words[words.indexOf('--man') + 1]) : 1;
  const real = await openEyes(id);
  const looking = seenAt.split(';').flatMap((post) => real.from(post));
  // Squares of four pixels: with many windows this takes a while.
  for (let Y = 0; Y < N; Y += 4) for (let X = 0; X < N; X += 4) {
    const at = { x: (X + 2 - N / 2) / s + cx, y: (N / 2 - Y - 2) / s + cy };
    if (at.x < 1 || at.y < 1 || at.x >= map.width - 1 || at.y >= map.height - 1) continue;
    if (!looking.some((e) => real.sees(e, at, man))) for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) put(X + a, Y + b, 0x101830, 0.6);
  }
  for (const e of looking) disc(e, 2, 0xff2020);
}
if (flags.includes('--plan')) {
  for (const z of map.zones) stroke([...z.outline, z.outline[0]!], 0.8, z.role === 'attacker' ? 0x3060ff : 0xff4030, 0.8);
  for (const p of map.places) stroke(Array.from({ length: 25 }, (_, i) => ({ x: p.at.x + Math.cos(i / 24 * 6.2832) * p.radius, y: p.at.y + Math.sin(i / 24 * 6.2832) * p.radius })), 0.5 * p.value, 0xffe040, 0.9);
}
for (let v = 0; v <= Math.max(map.width, map.height); v += 100) {
  for (let k = 0; k < 8; k++) {
    const [X] = px({ x: v, y: 0 });
    const [, Y] = px({ x: 0, y: v });
    if (v <= map.width) put(X, k, 0xffffff);
    if (v <= map.height) put(k, Y, 0xffffff);
  }
}
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, png(N, N, rgb));
console.log('saved', file, map.lines.length, 'lines', map.trees.length, 'trees', map.buildings.length, 'buildings', (map.before?.craters.length ?? 0), 'craters');
