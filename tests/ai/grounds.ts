import type { BattleMap, Building, LineFeature, LineKind, Surface, Vec2 } from '../../src/shared/index.ts';
import { SURFACES, createRng } from '../../src/shared/index.ts';

/** Small made-up grounds with one clear idea each, for asking the commander questions that have a right answer. */
export interface GroundPlan {
  id: string;
  width?: number;
  height?: number;
  hill?: { at: Vec2; height: number; spread: number }[];
  lines?: [LineKind, Vec2[], LineFeature['gaps']?, number?][];
  fields?: [Surface, number, number, number, number][];
  houses?: [number, number, number, number, number?][];
  places: [string, number, number, (1 | 2 | 3)?][];
  attacker?: [number, number, number, number];
  defender?: [number, number, number, number];
}

const HEIGHT: Record<LineKind, number> = {
  bocage: 3.2, hedge: 2, stoneWall: 1.3, fence: 1.1, wire: 1, ditch: 1.2, sunkenLane: 1.8, stream: 1, trench: 1.6, railway: 1,
};
const box = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];

export function ground(plan: GroundPlan): BattleMap {
  const width = plan.width ?? 400;
  const height = plan.height ?? 400;
  const cell = 5;
  const cols = width / cell + 1;
  const rows = height / cell + 1;
  const h = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      for (const k of plan.hill ?? []) {
        h[r * cols + c] = h[r * cols + c]! + k.height * Math.exp(-((c * cell - k.at.x) ** 2 + (r * cell - k.at.y) ** 2) / (2 * k.spread ** 2));
      }
    }
  }
  const surface = new Uint8Array(width * height);
  for (const [kind, x0, y0, x1, y1] of plan.fields ?? []) {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) surface[y * width + x] = SURFACES.indexOf(kind);
  }
  const buildings: Building[] = (plan.houses ?? []).map(([x, y, w, d, storeys = 2], i) => ({
    id: `b${i + 1}`, kind: 'farmhouse', storeys, storeyHeight: 2.8, walls: 'stone', roof: 'slate', damage: 0, innerWalls: [],
    outline: box(x, y, x + w, y + d),
    openings: [0, 1, 2, 3].flatMap((edge) => [
      { edge, at: 3, width: 1, storey: 0, kind: edge === 0 ? 'door' as const : 'window' as const },
      { edge, at: 5, width: 1, storey: storeys - 1, kind: 'window' as const },
    ]),
  }));
  const [ax0, ay0, ax1, ay1] = plan.attacker ?? [0, 0, width, 50];
  const [dx0, dy0, dx1, dy1] = plan.defender ?? [0, height / 2, width, height];
  return {
    id: plan.id, name: plan.id, width, height, seed: 1, season: 'summer', ground: { cell, cols, rows, h }, surface,
    lines: (plan.lines ?? []).map(([kind, points, gaps = [], w], i) => ({ id: `l${i + 1}`, kind, points, width: w ?? 3, height: HEIGHT[kind], gaps })),
    buildings, trees: [], props: [],
    places: plan.places.map(([id, x, y, value = 3]) => ({ id, name: id, at: { x, y }, radius: 25, value })),
    zones: [
      { role: 'attacker', name: 'start', outline: box(ax0, ay0, ax1, ay1) },
      { role: 'defender', name: 'defence', outline: box(dx0, dy0, dx1, dy1) },
    ],
    views: ['far', 'normal', 'close'].map((name) => ({ name, at: { x: width / 2, y: height / 2 }, width })),
  };
}

const row = (kind: LineKind, y: number, x0: number, x1: number, gaps: number[] = []): [LineKind, Vec2[], LineFeature['gaps']] =>
  [kind, [{ x: x0, y }, { x: x1, y }], gaps.map((x) => ({ from: x - x0 - 2.5, to: x - x0 + 2.5, kind: 'gate' as const }))];
const col = (kind: LineKind, x: number, y0: number, y1: number, gaps: number[] = []): [LineKind, Vec2[], LineFeature['gaps']] =>
  [kind, [{ x, y: y0 }, { x, y: y1 }], gaps.map((y) => ({ from: y - y0 - 2.5, to: y - y0 + 2.5, kind: 'gate' as const }))];

/** An open field in front of the farm. On the left a sunken lane leads almost to it. */
export const laneGround = (): BattleMap => ground({
  id: 'lane',
  lines: [
    row('bocage', 60, 0, 400, [50, 200, 340]),
    ['sunkenLane', [{ x: 50, y: 40 }, { x: 48, y: 150 }, { x: 60, y: 260 }, { x: 110, y: 310 }, { x: 170, y: 322 }], [], 6],
    row('hedge', 300, 180, 400, [210]),
  ],
  houses: [[195, 312, 14, 9]],
  places: [['farm', 200, 318]],
});

/** Open ground from edge to edge with one hedge half way. No covered way in: smoke or fire is needed. */
export const openGround = (): BattleMap => ground({
  id: 'open',
  lines: [row('bocage', 60, 0, 400, [100, 300]), row('bocage', 180, 0, 400, [120, 280]), row('bocage', 300, 0, 400, [200])],
  houses: [[195, 312, 14, 9]],
  places: [['farm', 200, 318]],
});

/** Norman fields: a net of hedge banks with gates, a farm in the middle of the far side. */
export const bocageGround = (): BattleMap => ground({
  id: 'bocage', width: 500, height: 500,
  lines: [
    row('bocage', 70, 0, 500, [60, 250, 420]), row('bocage', 150, 0, 500, [120, 330]), row('bocage', 235, 0, 500, [40, 210, 440]),
    row('bocage', 320, 0, 500, [150, 300]), row('bocage', 400, 0, 500, [90, 250, 380]),
    col('bocage', 95, 70, 150, [110]), col('bocage', 210, 70, 150), col('bocage', 370, 70, 150, [100]),
    col('bocage', 70, 150, 235), col('bocage', 170, 150, 235, [190]), col('bocage', 290, 150, 235), col('bocage', 400, 150, 235, [200]),
    col('bocage', 120, 235, 320, [280]), col('bocage', 250, 235, 320), col('bocage', 360, 235, 320, [260]),
    col('bocage', 80, 320, 400), col('bocage', 200, 320, 400, [360]), col('bocage', 330, 320, 400),
    ['sunkenLane', [{ x: 480, y: 30 }, { x: 470, y: 180 }, { x: 460, y: 330 }, { x: 400, y: 430 }], [], 5],
  ],
  fields: [['wheat', 100, 72, 205, 148], ['orchardFloor', 255, 237, 355, 318]],
  houses: [[240, 415, 16, 9], [265, 430, 9, 14, 1], [225, 432, 10, 8, 1]],
  places: [['farm', 250, 425], ['orchard', 305, 278, 1]],
  attacker: [0, 0, 500, 60], defender: [0, 220, 500, 500],
});

/** A bare ridge: whoever sits on the crest is seen from everywhere, behind it he is safe. */
export const ridgeGround = (): BattleMap => ground({
  id: 'ridge',
  hill: [{ at: { x: 60, y: 240 }, height: 14, spread: 55 }, { at: { x: 160, y: 240 }, height: 14, spread: 55 },
    { at: { x: 260, y: 240 }, height: 14, spread: 55 }, { at: { x: 360, y: 240 }, height: 14, spread: 55 }],
  lines: [row('hedge', 60, 0, 400, [200]), row('ditch', 232, 40, 360), row('hedge', 300, 40, 360, [200])],
  houses: [[195, 330, 14, 9]],
  places: [['crossroads', 200, 335]],
});

/**
 * A net of hedge banks with gates and a farm at the far end, another one for every seed. For measuring: a battle of half companies here takes a tenth of the time of one
 * on a real map, and nobody can get used to it.
 */
export function hedgeNet(seed: number): BattleMap {
  const rng = createRng(seed * 7919);
  const [W, H] = [420, 440];
  const rows = [55];
  while (rows[rows.length - 1]! < 350) rows.push(rows[rows.length - 1]! + Math.round(rng.range(62, 98)));
  const gate = (from: number, to: number): LineFeature['gaps'][number] => {
    const at = rng.range(from + 12, to - 12);
    return { from: at - 2.5, to: at + 2.5, kind: 'gate' };
  };
  const lines: NonNullable<GroundPlan['lines']> = rows.map((y) => [rng.chance(0.8) ? 'bocage' : 'hedge', [{ x: 0, y }, { x: W, y }], [gate(0, W / 3), gate(W / 3, (2 * W) / 3), gate((2 * W) / 3, W)]]);
  for (let k = 0; k + 1 < rows.length; k++) {
    const [y0, y1] = [rows[k]!, rows[k + 1]!];
    for (let x = rng.range(50, 110); x < W - 30; x += rng.range(75, 135)) lines.push([rng.chance(0.75) ? 'bocage' : 'hedge', [{ x, y: y0 }, { x, y: y1 }], rng.chance(0.6) ? [gate(0, y1 - y0)] : []]);
  }
  if (rng.chance(0.5)) {
    const x = rng.range(30, W - 30);
    lines.push(['sunkenLane', [{ x, y: 30 }, { x: x + rng.range(-20, 20), y: 200 }, { x: x + rng.range(-30, 30), y: 380 }], [], 5]);
  }
  const farm = Math.round(rng.range(150, 270));
  return ground({
    id: `net${seed}`, width: W, height: H, lines, houses: [[farm - 14, 385, 14, 9], [farm + 10, 395, 9, 12, 1]], places: [['farm', farm, 392]], attacker: [0, 0, W, 45], defender: [0, rows[2]! + 8, W, H],
    fields: rng.chance(0.5) ? [['wheat', 40, rows[1]! + 2, 160, rows[2]! - 2], ['orchardFloor', 220, rows[2]! + 2, 340, rows[3]! - 2]] : [['orchardFloor', 60, rows[2]! + 2, 200, rows[3]! - 2]],
  });
}
