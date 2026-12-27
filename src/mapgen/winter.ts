import type { Building, LineKind, Surface, Vec2 } from '../shared/index.ts';
import { clamp } from '../shared/index.ts';
import { layers, length, nearest, noise2, pointAt } from './geometry.ts';

export interface SnowPlan {
  /** 0 = the last patches in the shade, 0.5 = half the fields are bare, 1 = everything white. */
  cover: number;
  /** Where the wind came from, in degrees from north. Snow lies deep behind everything that stopped it, and thin on open heights. */
  wind: number;
  /** Ponds carry ice. */
  frozen?: boolean;
  /** For `season: 'thaw'`: how wet the bare ground is. 0.5 = mud in the hollows, 1 = mud nearly everywhere and water in every dip. Dead grass stands on what is left. */
  wet?: number;
  /** Where many men, horses and wheels went: snow trodden down to the earth, in streaks along the way. `much` 1 = an army, 0.4 = a company. */
  trampled?: { line: [x: number, y: number][]; width: number; much?: number }[];
}

/** Lays snow over a finished map: thin where the wind sweeps, deep behind fences, houses and in hollows. Roads and streams stay as they are. */
export function snowfall(
  m: { width: number; height: number; surface: Uint8Array; seed: number; code: Record<Surface, number>; lines: { kind: LineKind; points: Vec2[]; width: number; height: number; gaps: { from: number; to: number }[] }[]; buildings: Building[]; ground(x: number, y: number): number; keep(i: number): boolean },
  snow: SnowPlan,
): void {
  const { width: W, height: H, surface, code, seed } = m;
  const away = (snow.wind * Math.PI) / 180;
  // The wind comes from there and blows on.
  const [wx, wy] = [-Math.sin(away), -Math.cos(away)];
  const lee = new Float32Array(W * H);
  const drift = (p: Vec2, reach: number, most: number): void => {
    for (let d = 0; d <= reach; d += 0.7) {
      const x = Math.floor(p.x + wx * d);
      const y = Math.floor(p.y + wy * d);
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const i = y * W + x;
      lee[i] = Math.max(lee[i]!, most * (1 - d / reach));
    }
  };
  for (const l of m.lines) {
    if (l.kind === 'wire' || l.kind === 'stream' || l.kind === 'railway') continue;
    const sunk = l.kind === 'ditch' || l.kind === 'trench' || l.kind === 'sunkenLane';
    for (let s = 0, total = length(l.points); s <= total; s += 0.6) {
      if (l.gaps.some((g) => s > g.from && s < g.to)) continue;
      const { at } = pointAt(l.points, s);
      const ragged = 0.75 + 0.5 * noise2(s / 6, l.points[0]!.x, seed + 311);
      drift(at, sunk ? 1.6 : (1.2 + 2.1 * l.height) * ragged, l.kind === 'fence' ? 0.55 : 0.8);
    }
  }
  for (const b of m.buildings) {
    const reach = 2 + b.storeys * b.storeyHeight * 0.9 * (1 - b.damage * 0.6);
    b.outline.forEach((p, k) => {
      const q = b.outline[(k + 1) % b.outline.length]!;
      const len = Math.hypot(q.x - p.x, q.y - p.y);
      for (let s = 0; s <= len; s += 0.6) drift({ x: p.x + ((q.x - p.x) * s) / len, y: p.y + ((q.y - p.y) * s) / len }, reach, 0.6);
    });
  }
  const trod = new Float32Array(W * H);
  for (const [n, t] of (snow.trampled ?? []).entries()) {
    const line = t.line.map(([x, y]) => ({ x, y }));
    const total = length(line);
    const [xs, ys] = [line.map((p) => p.x), line.map((p) => p.y)];
    for (let y = Math.max(0, Math.floor(Math.min(...ys) - t.width)); y < Math.min(H, Math.max(...ys) + t.width); y++) {
      for (let x = Math.max(0, Math.floor(Math.min(...xs) - t.width)); x < Math.min(W, Math.max(...xs) + t.width); x++) {
        const near = nearest(line, { x: x + 0.5, y: y + 0.5 });
        const reach = near.d / (t.width * (0.36 + 0.3 * noise2(near.along / 23, n * 9.1, seed + 321)));
        if (reach >= 1) continue;
        // Everybody goes where somebody went before, but not all in one line.
        const streaks = 0.62 + 1.25 * noise2(near.along / 26, (near.d * Math.sign(x + 0.5 - near.at.x + (y + 0.5 - near.at.y) * 1.7) + n * 40) / 1.35, seed + 322) + 0.45 * noise2(x / 2.1, y / 2.1, seed + 323);
        const ends = clamp(Math.min(near.along, total - near.along) / 12 + 0.4, 0, 1);
        const i = y * W + x;
        trod[i] = Math.max(trod[i]!, (t.much ?? 1) * streaks * ends * (1.05 - reach));
      }
    }
  }
  const open = new Set([code.grass, code.tallGrass, code.stubble, code.orchardFloor, code.crops, code.wheat, code.ploughed]);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (m.keep(i)) continue;
      const s = surface[i]!;
      // Hollows fill up, brows are swept clean: the height compared with the ground around.
      const bowl = clamp(((m.ground(x - 9, y) + m.ground(x + 9, y) + m.ground(x, y - 9) + m.ground(x, y + 9)) / 4 - m.ground(x, y)) * 0.9, -0.35, 0.45);
      // Long tongues in the direction of the wind, frayed at the edges.
      const [along, across] = [x * wx + y * wy, x * wy - y * wx];
      const uneven = 0.5 * layers(along / 34, across / 13, seed + 301, 3) + 0.2 * noise2(x / 3.4, y / 3.4, seed + 302) + 0.22 * noise2(x / 1.3, y / 1.3, seed + 303);
      const much = snow.cover + uneven + bowl + lee[i]! - trod[i]!;
      if (open.has(s)) {
        if (much > 1.22) surface[i] = code.deepSnow;
        else if (much > 0.42) surface[i] = code.snow;
        else if (snow.wet !== undefined) {
          // The same hollow, but looked at from slightly other places, so that the mud does not end in straight lines.
          const [u, v] = [x + 9 * layers(x / 15, y / 15, seed + 307, 2), y + 9 * layers(x / 15, y / 15, seed + 308, 2)];
          const dip = clamp(((m.ground(u - 7, v - 7) + m.ground(u + 7, v + 7) + m.ground(u + 7, v - 7) + m.ground(u - 7, v + 7)) / 4 - m.ground(u, v)) * 0.9, -0.35, 0.45);
          const mire = snow.wet - 0.5 + dip * 1.5 + 0.62 * layers(x / 46, y / 38, seed + 305, 3) + 0.16 * noise2(x / 2.6, y / 2.6, seed + 306);
          surface[i] = mire > 0.62 ? code.shallowWater : mire > 0 ? code.mud : s === code.ploughed ? s : code.tallGrass;
        }
        else if (trod[i]! > 0.25) surface[i] = much < 0.12 ? code.mud : code.track;
        else if (s === code.grass || s === code.orchardFloor) surface[i] = code.tallGrass;
      } else if (s === code.courtyard) surface[i] = much > 0.8 ? code.snow : much > 0.5 ? code.mud : code.courtyard;
      else if (s === code.garden) surface[i] = much > 1.35 ? code.deepSnow : much > 0.5 ? code.snow : code.garden;
      else if (s === code.forestFloor) surface[i] = much > 1.25 ? code.deepSnow : much > 0.62 ? code.snow : code.forestFloor;
      else if (s === code.marsh) surface[i] = much > 0.9 ? code.snow : snow.frozen ? code.ice : code.marsh;
      else if (s === code.shallowWater && snow.frozen) surface[i] = much > 1.25 ? code.snow : code.ice;
    }
  }
}
