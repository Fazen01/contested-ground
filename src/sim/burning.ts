import type { SideView } from '../shared/index.ts';
import { SURFACES, clamp, dist } from '../shared/index.ts';
import { frighten, hurtHouse, wound } from './fire.ts';
import { send } from './men.ts';
import { shake } from './nerve.ts';
import type { Man, State } from './state.ts';
import { able, fit } from './state.ts';
import { begin } from './teams.ts';

/**
 * Fire. Ripe wheat, dry stubble and thatched roofs catch light from shells, phosphorus and burning wrecks. A crop fire runs with the wind,
 * hides and drives out whoever lies in it, and leaves bare ground behind. A burning house has to be left.
 */
const CELL = 4;
const DRY: Partial<Record<(typeof SURFACES)[number], number>> = { wheat: 1, reeds: 0.85, stubble: 0.35, tallGrass: 0.12 };

export interface Blaze {
  /** Square of 4 m: tick when it has burnt out. */
  field: Map<number, number>;
  houses: Map<number, number>;
}

const damp = (b: State): number => (b.map.season !== 'summer' && b.map.season !== 'autumn' ? 0 : b.setup.weather === 'clear' ? 1 : b.setup.weather === 'overcast' ? 0.5 : 0);

const cellOf = (b: State, x: number, y: number): number => clamp(Math.floor(y / CELL), 0, b.world.sh - 1) * b.world.sw + clamp(Math.floor(x / CELL), 0, b.world.sw - 1);
const middle = (b: State, i: number): { x: number; y: number } => ({ x: ((i % b.world.sw) + 0.5) * CELL, y: (Math.floor(i / b.world.sw) + 0.5) * CELL });

const fuel = (b: State, i: number): number => {
  if (b.burnt.has(i)) return 0;
  const p = middle(b, i);
  return b.world.houseAt(p.x, p.y) >= 0 ? 0 : DRY[b.world.surfaceAt(p.x, p.y)] ?? 0;
};

/** Something hot landed here. heat: 1 = phosphorus, 0.2 = a shell. */
export function sparks(b: State, x: number, y: number, heat: number): void {
  const dry = damp(b);
  if (dry > 0) {
    const i = cellOf(b, x, y);
    if (!b.blaze.field.has(i) && b.rngFire.chance(heat * dry * fuel(b, i) * 0.8)) {
      kindle(b, i);
      b.tell({ type: 'smoke', at: { x, y }, radius: 5 });
    }
  }
  const h = b.world.houseAt(x, y);
  if (h < 0 || b.blaze.houses.has(h)) return;
  const src = b.world.houses[h]!.src;
  const burns = src.roof === 'thatch' ? 0.8 : src.walls === 'timber' ? 0.6 : src.roof === 'none' ? 0 : 0.15;
  if (b.world.houses[h]!.damage < 0.8 && b.rngFire.chance(heat * burns * (0.4 + 0.6 * dry))) {
    b.blaze.houses.set(h, b.tick + 6000);
    for (const t of b.teams) if (!t.gone && dist(t.centre, { x, y }) < 60) b.shout(t, 'A house is burning', 2, 120);
  }
}

function kindle(b: State, i: number): void {
  b.blaze.field.set(i, b.tick + b.rngFire.int(220, 420));
}

/** Twice a second. */
export function burn(b: State): void {
  const { field, houses } = b.blaze;
  if (!field.size && !houses.size) return;
  const w = b.world;
  const dry = damp(b);
  const force = Math.hypot(b.wind.x, b.wind.y);
  for (const [i, until] of [...field]) {
    const p = middle(b, i);
    if (b.tick >= until) {
      field.delete(i);
      scorch(b, i);
      continue;
    }
    w.puff(i, 0.035);
    if (b.tick % 20 !== 0) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const x = p.x + dx * CELL;
      const y = p.y + dy * CELL;
      if (!w.inside(x, y)) continue;
      const j = cellOf(b, x, y);
      if (field.has(j)) continue;
      const along = force > 0 ? (dx * b.wind.x + dy * b.wind.y) / force : 0;
      // With the wind it runs, against it it creeps.
      if (b.rngFire.chance(fuel(b, j) * dry * (0.07 + Math.max(0, along) * 0.13 * Math.min(1.6, force) + Math.min(0, along) * 0.04))) kindle(b, j);
    }
  }
  for (const [h, until] of [...houses]) {
    const house = w.houses[h]!;
    if (b.tick >= until || house.damage > 0.9) {
      houses.delete(h);
      b.slots.burning.delete(h);
      continue;
    }
    b.slots.burning.add(h);
    const i = cellOf(b, house.cx, house.cy);
    w.puff(i, 0.14);
    if (b.tick % 100 === 0) hurtHouse(b, h, 0.012);
  }
  for (const m of b.men) {
    if (m.gone || m.inside || m.health === 'dead' || (m.id + b.tick / 5) % 2 !== 0) continue;
    if (field.size) inFlames(b, m);
    if (m.house >= 0 && houses.has(m.house)) inBurningHouse(b, m);
  }
}

function inFlames(b: State, m: Man): void {
  const here = cellOf(b, m.x, m.y);
  const hot = b.blaze.field.has(here);
  if (!hot && ![1, -1, b.world.sw, -b.world.sw].some((d) => b.blaze.field.has(here + d))) return;
  if (hot && b.rngFire.chance(m.health === 'down' ? 0.12 : 0.05)) {
    wound(b, m, null, m.x, m.y, false, 'fire');
    return;
  }
  if (!fit(m) || m.busy > 0) return;
  frighten(b, m, 0.12, m.x, m.y);
  if (m.way.length && m.gait === 'run') return;
  // Out of there, against the wind, where nothing burns any more or yet.
  let best: { x: number; y: number } | null = null;
  let top = -Infinity;
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    for (const r of [9, 17]) {
      const x = m.x + Math.sin(a) * r;
      const y = m.y + Math.cos(a) * r;
      if (!b.world.inside(x, y) || b.blaze.field.has(cellOf(b, x, y))) continue;
      const v = -fuel(b, cellOf(b, x, y)) * 2 - (Math.sin(a) * b.wind.x + Math.cos(a) * b.wind.y) - r / 20 + (b.world.lee[b.world.index(x, y)] ? 0.5 : 0);
      if (v > top) {
        top = v;
        best = { x, y };
      }
    }
  }
  if (!best) return;
  m.dash = send(b, m, best.x, best.y, 0, 'run', 4000);
  m.track = m.track >= 0 ? m.track : -1;
  b.shout(m.team, 'The field is burning! Out of here', 3, 60);
}

function inBurningHouse(b: State, m: Man): void {
  if (b.rngFire.chance(m.health === 'down' ? 0.02 : 0.004)) {
    wound(b, m, null, m.x, m.y, false, 'fire');
    return;
  }
  shake(b, m, 0.01, 'fire');
  const t = m.team;
  // Even a man who has gone stiff with fear gets out of the flames.
  if (m.mood === 'frozen' && b.rngFire.chance(0.05)) {
    m.mood = 'shaken';
    m.nerve = Math.max(m.nerve, 0.2);
  }
  if (!able(m) || t.order?.own || (t.order && t.order.kind !== 'hold' && t.order.kind !== 'ambush' && t.order.kind !== 'fire')) return;
  const h = b.world.houses[m.house]!;
  const away = Math.atan2(t.centre.x - h.cx, t.centre.y - h.cy) + b.rngMen.range(-0.6, 0.6);
  const out = b.nav.free({ x: h.cx + Math.sin(away) * (h.radius + 14), y: h.cy + Math.cos(away) * (h.radius + 14) }, 10);
  if (!out) return;
  b.shout(t, 'The house is burning! Everybody out', 3, 60);
  begin(b, t, { kind: 'fast', path: [out], own: true });
}

/** What the fire leaves behind: no grain, no cover. */
function scorch(b: State, i: number): void {
  const w = b.world;
  const p = middle(b, i);
  const bare = SURFACES.indexOf('stubble');
  for (let y = Math.floor(p.y - CELL / 2); y < p.y + CELL / 2; y++) for (let x = Math.floor(p.x - CELL / 2); x < p.x + CELL / 2; x++) {
    if (!w.inside(x, y) || !DRY[w.surfaceAt(x, y)]) continue;
    // Under burnt reeds there is the bog again, or its ice.
    w.surface[w.index(x, y)] = w.surfaceAt(x, y) === 'reeds' ? SURFACES.indexOf(b.map.season === 'winter' ? 'ice' : 'marsh') : bare;
  }
  // Burnt ground does not burn twice.
  b.burnt.add(i);
}

/** Is it burning within about ten metres? */
export function burnsNear(b: State, x: number, y: number): boolean {
  for (let dy = -8; dy <= 8; dy += 4) for (let dx = -8; dx <= 8; dx += 4) if (b.world.inside(x + dx, y + dy) && b.blaze.field.has(cellOf(b, x + dx, y + dy))) return true;
  return false;
}

export function fireView(b: State): NonNullable<SideView['fires']> {
  const out: NonNullable<SideView['fires']> = [];
  for (const i of b.blaze.field.keys()) out.push({ at: middle(b, i), radius: 2.4, kind: 'field' });
  for (const h of b.blaze.houses.keys()) out.push({ at: { x: b.world.houses[h]!.cx, y: b.world.houses[h]!.cy }, radius: b.world.houses[h]!.radius * 0.7, kind: 'house', building: b.world.houses[h]!.src.id });
  return out;
}
