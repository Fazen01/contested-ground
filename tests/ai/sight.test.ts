import { describe, expect, it } from 'vitest';
import { Terrain } from '../../src/ai/terrain.ts';
import { mapgen } from '../../src/mapgen/index.ts';
import type { BattleMap, Vec2 } from '../../src/shared/index.ts';
import { createRng } from '../../src/shared/index.ts';
import { quickSetup, sim } from '../../src/sim/index.ts';
import { ground } from './grounds.ts';

/** Men who lie behind the hedges and banks of a map, on one side or the other. */
function behindHedges(map: BattleMap, count: number, seed: number): Vec2[] {
  const rng = createRng(seed);
  const pieces = map.lines.filter((l) => l.kind === 'bocage' || l.kind === 'hedge').flatMap((l) => l.points.slice(1).map((b, k) => ({ a: l.points[k]!, b, len: Math.hypot(b.x - l.points[k]!.x, b.y - l.points[k]!.y) })));
  const longest = Math.max(...pieces.map((q) => q.len));
  const out: Vec2[] = [];
  while (out.length < count) {
    const { a, b, len } = rng.pick(pieces);
    if (len < 6 || !rng.chance(len / longest)) continue;
    const f = rng.range(0.1, 0.9);
    const s = rng.chance(0.5) ? 1.1 : -1.1;
    const p = { x: a.x + (b.x - a.x) * f - ((b.y - a.y) / len) * s, y: a.y + (b.y - a.y) * f + ((b.x - a.x) / len) * s };
    if (p.x > 8 && p.y > 8 && p.x < map.width - 8 && p.y < map.height - 8) out.push(p);
  }
  return out;
}

describe('what the commander thinks a man can see', () => {
  it('is mostly what the battle rules say', async () => {
    // Everything he plans hangs on this. For a day he had it wrong: whoever lay behind a bank was blind along it for him, and his men walked past machine guns there, "danger 0".
    for (const id of ['hill192', 'cavigny']) {
      const map = await mapgen.loadMap(id);
      const battle = sim.createBattle(quickSetup(map, 1, 2));
      const t = new Terrain(map);
      const rng = createRng(7);
      let real = 0;
      let known = 0;
      let thought = 0;
      let both = 0;
      for (const from of behindHedges(map, 2500, 3)) {
        const turn = rng.range(0, 2 * Math.PI);
        const d = rng.range(25, 150);
        const to = { x: from.x + Math.sin(turn) * d, y: from.y + Math.cos(turn) * d };
        if (to.x < 4 || to.y < 4 || to.x > map.width - 4 || to.y > map.height - 4 || t.building[t.index(to)]! >= 0) continue;
        const sees = battle.sight(from, 1.55, to).clear > 0.15;
        const thinks = t.sees(from, to) > 0.2;
        if (sees) real++;
        if (sees && thinks) known++;
        if (thinks) thought++;
        if (sees && thinks) both++;
      }
      expect(real, id).toBeGreaterThan(80);
      expect(known / real, `${id}: lines of sight that he knows of`).toBeGreaterThan(0.72);
      expect(both / thought, `${id}: how often he is right when he thinks that somebody can be seen`).toBeGreaterThan(0.45);
    }
  }, 60_000);
  it('depends on the side of the hedge', () => {
    const t = new Terrain(ground({ id: 'side', lines: [['bocage', [{ x: 0, y: 200 }, { x: 400, y: 200 }], [{ from: 300, to: 305, kind: 'gate' }]]], places: [['farm', 200, 380]] }));
    const man = { x: 200, y: 201.2 };
    // His own field, all of it, and along the hedge.
    for (const p of [{ x: 200, y: 260 }, { x: 260, y: 203 }, { x: 120, y: 206 }, { x: 280, y: 201.2 }]) expect(t.sees(man, p), `${p.x},${p.y}`).toBeGreaterThan(0.8);
    // Over the bank into the next field, but not to the foot of the bank further along.
    expect(t.sees(man, { x: 205, y: 140 })).toBeGreaterThan(0.4);
    expect(t.sees(man, { x: 260, y: 196 })).toBeLessThan(0.1);
    // Two hedges are too much for anybody.
    expect(t.sees({ x: 200, y: 260 }, { x: 205, y: 140 })).toBeLessThan(0.1);
    expect(t.sees({ x: 302, y: 240 }, { x: 302, y: 160 })).toBeGreaterThan(0.8);
  });
});
