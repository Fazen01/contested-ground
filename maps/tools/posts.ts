/**
 * Where would you put the machine gun? Finds the spots that see most of an area. Usage:
 *   node maps/tools/posts.ts <map> <x,y,radius of the area> [x0,y0,x1,y1 where to search] [--eye 1.2]
 */
import { mapgen } from '../../src/mapgen/index.ts';
import { createSight } from '../../src/mapgen/sight.ts';

const words = process.argv.slice(2);
const eye = Number(words[words.indexOf('--eye') + 1] ?? 1.2) || 1.2;
const [id = 'hill192', area = '', box] = words.filter((w, i) => !w.startsWith('--') && words[i - 1] !== '--eye');
const map = await mapgen.loadMap(id);
const sight = createSight(map);
const [cx, cy, r] = area.split(',').map(Number) as [number, number, number];
const [x0, y0, x1, y1] = (box ?? `4,4,${map.width - 4},${map.height - 4}`).split(',').map(Number) as [number, number, number, number];
const targets: { x: number; y: number }[] = [];
for (let y = cy - r; y <= cy + r; y += 9) for (let x = cx - r; x <= cx + r; x += 9) {
  if (Math.hypot(x - cx, y - cy) <= r && x > 0 && y > 0 && x < map.width && y < map.height && sight.top[Math.floor(y) * map.width + Math.floor(x)]! < 1) targets.push({ x, y });
}
const found: { x: number; y: number; share: number; metres: number }[] = [];
for (let y = y0; y <= y1; y += 7) for (let x = x0; x <= x1; x += 7) {
  if (sight.top[Math.floor(y) * map.width + Math.floor(x)]! > 0.5) continue;
  const share = targets.filter((t) => sight.clear({ x, y }, eye, t, 1)).length / targets.length;
  found.push({ x: Math.round(x), y: Math.round(y), share, metres: Math.round(Math.hypot(x - cx, y - cy)) });
}
found.sort((a, b) => b.share - a.share);
const kept: typeof found = [];
for (const f of found) if (kept.length < 10 && !kept.some((k) => Math.hypot(k.x - f.x, k.y - f.y) < 30)) kept.push(f);
console.log(`${id}: posts that see most of the ${Math.round(r)} m around (${cx}, ${cy}), eyes at ${eye} m`);
for (const k of kept) console.log(`  (${k.x}, ${k.y})  ${Math.round(k.share * 100)}%  from ${k.metres} m`);
