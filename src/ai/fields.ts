import type { Contact } from '../shared/index.ts';
import { firepower } from './forces.ts';
import { CELL } from './terrain.ts';
import type { Terrain } from './terrain.ts';

/** Fields of fire: how much each cell of the map is under somebody's guns. */

/** Firepower by distance in cells, so that whole maps can be summed quickly. */
const tables = new Map<string, Float32Array>();
function powerTable(kind: Contact['guess']): Float32Array {
  let t = tables.get(kind);
  if (!t) {
    t = Float32Array.from({ length: 400 }, (_, k) => firepower(kind, k * CELL));
    tables.set(kind, t);
  }
  return t;
}

/** Adds the fire of one team to a map. Weight 1 = the full team, awake and not pinned. */
export function addFire(t: Terrain, out: Float32Array, cell: number, kind: Contact['guess'], weight: number): void {
  const v = t.viewFrom(cell);
  const { cols, rows } = t;
  const c0 = cell % cols;
  const r0 = (cell - c0) / cols;
  const power = powerTable(kind);
  for (let r = 0, i = 0; r < rows; r++) {
    const dy = (r - r0) * (r - r0);
    for (let c = 0; c < cols; c++, i++) {
      const s = v[i]!;
      if (s >= 20) out[i] = out[i]! + (weight * power[Math.sqrt(dy + (c - c0) * (c - c0)) | 0]! * s) / 255;
    }
  }
}
