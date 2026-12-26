import type { BattleMap, LineFeature, Tree } from '../../src/shared/index.ts';
import { SURFACES, createRng } from '../../src/shared/index.ts';

/** Small practice ground for tests: a lane, two hedges, one farmhouse, a low rise. Not a real map. */
export function build(): BattleMap {
  const width = 200;
  const height = 200;
  const cell = 4;
  const cols = width / cell + 1;
  const rows = height / cell + 1;
  const h = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cell;
      const y = r * cell;
      h[r * cols + c] = 5 * Math.exp(-((x - 130) ** 2 + (y - 140) ** 2) / 2600) + Math.sin(x / 31) * 0.4;
    }
  }
  const code = (name: (typeof SURFACES)[number]) => SURFACES.indexOf(name);
  const surface = new Uint8Array(width * height).fill(code('grass'));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (Math.abs(x - 100) < 3) surface[y * width + x] = code('dirtRoad');
      else if (x > 110 && y < 90) surface[y * width + x] = code('wheat');
    }
  }
  const hedge = (id: string, y: number): LineFeature => ({
    id, kind: 'bocage', width: 3, height: 3,
    points: [{ x: 5, y }, { x: 95, y }],
    gaps: [{ from: 40, to: 45, kind: 'gate' }],
  });
  const rng = createRng(7);
  const trees: Tree[] = Array.from({ length: 30 }, () => ({
    at: { x: rng.range(110, 195), y: rng.range(100, 195) },
    kind: 'apple' as const, crown: rng.range(2, 3.2), height: rng.range(4, 6),
  }));
  return {
    id: 'testfield', name: 'Practice ground', width, height, seed: 7, season: 'summer',
    ground: { cell, cols, rows, h }, surface,
    lines: [hedge('h1', 70), hedge('h2', 130)],
    buildings: [{
      id: 'b1', kind: 'farmhouse', storeys: 2, storeyHeight: 2.8, walls: 'stone', roof: 'slate', damage: 0,
      outline: [{ x: 60, y: 140 }, { x: 74, y: 140 }, { x: 74, y: 149 }, { x: 60, y: 149 }],
      openings: [
        { edge: 0, at: 7, width: 1.1, storey: 0, kind: 'door' },
        { edge: 0, at: 3, width: 1, storey: 0, kind: 'window' },
        { edge: 0, at: 11, width: 1, storey: 1, kind: 'window' },
      ],
      innerWalls: [{ a: { x: 67, y: 140 }, b: { x: 67, y: 149 }, doorAt: 4 }],
    }],
    trees, props: [],
    places: [{ id: 'farm', name: 'The farm', at: { x: 67, y: 136 }, radius: 14, value: 3 }],
    zones: [
      { role: 'attacker', name: 'south', outline: [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 40 }, { x: 0, y: 40 }] },
      { role: 'defender', name: 'north', outline: [{ x: 0, y: 125 }, { x: 200, y: 125 }, { x: 200, y: 200 }, { x: 0, y: 200 }] },
    ],
    views: [
      { name: 'far', at: { x: 100, y: 100 }, width: 260 },
      { name: 'normal', at: { x: 80, y: 120 }, width: 140 },
      { name: 'close', at: { x: 67, y: 138 }, width: 60 },
    ],
  };
}
