import type { BattleMap, Building, LineFeature, Prop, Surface, Tree, Vec2 } from '../../src/shared/index.ts';
import { SURFACES } from '../../src/shared/index.ts';

/** Small made-to-measure grounds for tests. */
export interface Ground {
  width?: number;
  height?: number;
  hill?: (x: number, y: number) => number;
  surface?: (x: number, y: number) => Surface;
  lines?: LineFeature[];
  buildings?: Building[];
  trees?: Tree[];
  props?: Prop[];
}

export function field(g: Ground = {}): BattleMap {
  const width = g.width ?? 300;
  const height = g.height ?? 300;
  const cell = 4;
  const cols = Math.ceil(width / cell) + 1;
  const rows = Math.ceil(height / cell) + 1;
  const h = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) h[r * cols + c] = g.hill?.(c * cell, r * cell) ?? 0;
  const surface = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) surface[y * width + x] = SURFACES.indexOf(g.surface?.(x, y) ?? 'grass');
  return {
    id: 'test', name: 'Test', width, height, seed: 1, season: 'summer', ground: { cell, cols, rows, h }, surface,
    lines: g.lines ?? [], buildings: g.buildings ?? [], trees: g.trees ?? [], props: g.props ?? [],
    places: [{ id: 'goal', name: 'Goal', at: { x: width / 2, y: height - 40 }, radius: 20, value: 3 }],
    zones: [
      { role: 'attacker', name: 'south', outline: box(0, 0, width, height * 0.3) },
      { role: 'defender', name: 'north', outline: box(0, height * 0.6, width, height) },
    ],
    views: [],
  };
}

export const box = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];

export const line = (id: string, kind: LineFeature['kind'], points: Vec2[], width: number, height: number, gaps: LineFeature['gaps'] = []): LineFeature =>
  ({ id, kind, points, width, height, gaps });

export const bocage = (id: string, y: number, x0 = 0, x1 = 300, gaps: LineFeature['gaps'] = []): LineFeature =>
  line(id, 'bocage', [{ x: x0, y }, { x: x1, y }], 3, 3, gaps);

/** A stone house, 10 by 8 m, two storeys, a door to the south and windows on every side. */
export function house(id: string, x: number, y: number): Building {
  const w = 10;
  const d = 8;
  const openings: Building['openings'] = [{ edge: 0, at: 5, width: 1.1, storey: 0, kind: 'door' }];
  for (const storey of [0, 1]) {
    for (const edge of [0, 2]) for (const at of [2, 8]) openings.push({ edge, at, width: 1, storey, kind: 'window' });
    for (const edge of [1, 3]) openings.push({ edge, at: 4, width: 1, storey, kind: 'window' });
  }
  return { id, kind: 'farmhouse', outline: box(x, y, x + w, y + d), storeys: 2, storeyHeight: 2.8, walls: 'stone', roof: 'slate', openings, innerWalls: [], damage: 0 };
}
