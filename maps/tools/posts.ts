/**
 * Where would you put the machine gun? Finds the spots that see most of an area or of a way, by the real battle rules. Usage:
 *   node maps/tools/posts.ts <map> <x,y,radius of the area | "x,y>x,y>x,y"> [x0,y0,x1,y1 where to search] [--eye 1.4] [--man 1] [--houses]
 * --man is the height of what is looked for: 1.6 standing, 1 on his knees, 0.3 lying. --houses compares the houses in the box instead of points on the ground.
 */
import { length, pointAt, vecs } from '../../src/mapgen/geometry.ts';
import type { P } from '../../src/mapgen/geometry.ts';
import { openEyes } from './eyes.ts';

const args = process.argv.slice(2);
const option = (name: string, or: number): number => (args.includes(`--${name}`) ? Number(args[args.indexOf(`--${name}`) + 1]) : or);
const [id = 'hill192', area = '', box] = args.filter((w, i) => !w.startsWith('--') && !['--eye', '--man'].includes(args[i - 1] ?? ''));
const [eye, man] = [option('eye', 1.4), option('man', 1)];
const { map, world, from, sees } = await openEyes(id);
const targets: { x: number; y: number }[] = [];
if (area.includes('>')) {
  const line = vecs(area.split('>').map((p): P => { const [x = 0, y = 0] = p.split(',').map(Number); return [x, y]; }));
  for (let s = 0; s <= length(line); s += 5) targets.push(pointAt(line, s).at);
} else {
  const [cx, cy, r] = area.split(',').map(Number) as [number, number, number];
  for (let y = cy - r; y <= cy + r; y += 8) for (let x = cx - r; x <= cx + r; x += 8) if (Math.hypot(x - cx, y - cy) <= r && x > 1 && y > 1 && x < map.width - 1 && y < map.height - 1 && world.houseAt(x, y) < 0) targets.push({ x, y });
}
const middle = { x: targets.reduce((a, t) => a + t.x, 0) / targets.length, y: targets.reduce((a, t) => a + t.y, 0) / targets.length };
const [x0, y0, x1, y1] = (box ?? `4,4,${map.width - 4},${map.height - 4}`).split(',').map(Number) as [number, number, number, number];
const found: { x: number; y: number; share: number; name: string }[] = [];
const judge = (x: number, y: number, name: string, post: string): void => {
  const eyes = from(post);
  found.push({ x: Math.round(x), y: Math.round(y), name, share: targets.filter((t) => eyes.some((e) => sees(e, t, man))).length / targets.length });
};
if (args.includes('--houses')) {
  for (const b of map.buildings) {
    const [x, y] = [b.outline.reduce((a, p) => a + p.x, 0) / b.outline.length, b.outline.reduce((a, p) => a + p.y, 0) / b.outline.length];
    if (x > x0 && y > y0 && x < x1 && y < y1) judge(x, y, b.id, b.id);
  }
} else {
  const step = Math.max(3, Math.sqrt(((x1 - x0) * (y1 - y0)) / 6000));
  for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) if (world.houseAt(x, y) < 0) judge(x, y, '', `${x},${y},${eye}`);
}
found.sort((a, b) => b.share - a.share);
const kept: typeof found = [];
for (const f of found) if (kept.length < 10 && !kept.some((k) => Math.hypot(k.x - f.x, k.y - f.y) < (f.name ? 1 : 24))) kept.push(f);
console.log(`${id}: posts that see most of ${area}, eyes at ${args.includes('--houses') ? 'the windows' : `${eye} m`}, men ${man} m tall`);
for (const k of kept) console.log(`  (${k.x}, ${k.y})  ${`${Math.round(k.share * 100)}%`.padStart(4)}  from ${Math.round(Math.hypot(k.x - middle.x, k.y - middle.y))} m  ${k.name}`);
