/**
 * What the real battle rules let an eye see of men along a way: standing, kneeling, lying. Usage:
 *   node maps/tools/real.ts <map> "x,y,height of the eyes;<id of a house>" <way> [<way>...]
 * A way is the id of a hedge, wall or stream, or points written as "318,340>318,240".
 */
import { openEyes } from './eyes.ts';

const [id = 'hill192', eyes = '', ...ways] = process.argv.slice(2);
const { map, from, sees } = await openEyes(id);

const inMap = (p: { x: number; y: number }): boolean => p.x >= 0 && p.y >= 0 && p.x < map.width && p.y < map.height;
for (const way of ways) {
  const points = way.includes(',')
    ? way.split('>').map((p) => ({ x: Number(p.split(',')[0]), y: Number(p.split(',')[1]) }))
    : map.lines.filter((l) => l.id === way || l.id.startsWith(`${way}.`)).flatMap((l) => l.points);
  const men: { x: number; y: number }[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 5));
    for (let k = 0; k < n; k++) men.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  const seen = men.filter(inMap);
  for (const post of eyes.split(';')) {
    const looking = from(post);
    const share = (height: number): string => `${Math.round((100 * seen.filter((p) => looking.some((e) => sees(e, p, height))).length) / seen.length)}%`;
    console.log(`${way.padEnd(28)} from ${post}`.padEnd(56), `standing ${share(1.6)}  kneeling ${share(1)}  lying ${share(0.3)}`);
  }
}
