import { describe, expect, it } from 'vitest';
import { Nav } from '../../src/sim/nav.ts';
import { Slots } from '../../src/sim/slots.ts';
import { vehicles } from '../../src/sim/data/vehicles.ts';
import { VehicleNav } from '../../src/sim/vnav.ts';
import { World } from '../../src/sim/world.ts';
import { bocage, field, house, line } from './ground.ts';

describe('sight and bullets through the real ground', () => {
  it('sees across an open field, but not over a hill', () => {
    const flat = new World(field());
    expect(flat.clear(150, 20, 1.6, 150, 220, 1.2)).toBeGreaterThan(0.9);
    const hill = new World(field({ hill: (_x, y) => 6 * Math.exp(-((y - 120) ** 2) / 900) }));
    expect(hill.clear(150, 20, hill.ground(150, 20) + 1.6, 150, 220, hill.ground(150, 220) + 1.2)).toBe(0);
    expect(hill.blockedBy).toBe('ground');
    // From the top one sees both ways.
    expect(hill.clear(150, 120, hill.ground(150, 120) + 1.6, 150, 220, hill.ground(150, 220) + 1.2)).toBeGreaterThan(0.9);
  });

  it('a hedgerow hides the next field, but not from the man who stands at it', () => {
    const w = new World(field({ lines: [bocage('h', 100)] }));
    expect(w.clear(150, 60, 1.6, 150, 140, 1.2)).toBeLessThan(0.05);
    expect(w.clear(150, 99, 1.45, 150, 180, 1.2)).toBeGreaterThan(0.5);
    // He is hard to see in return, and completely hidden when he ducks behind the bank.
    expect(w.clear(150, 180, 1.6, 150, 99, 1.45)).toBeLessThan(0.45);
    expect(w.clear(150, 180, 1.6, 150, 99, 0.9)).toBe(0);
    expect(w.blockedBy).toBe('bank');
  });

  it('a gate is an opening in the hedge', () => {
    const w = new World(field({ lines: [bocage('h', 100, 0, 300, [{ from: 148, to: 152, kind: 'gate' }])] }));
    expect(w.clear(150, 60, 1.6, 150, 140, 1.2)).toBeGreaterThan(0.9);
    expect(w.clear(140, 60, 1.6, 140, 140, 1.2)).toBeLessThan(0.05);
  });

  it('bank and stone wall stop bullets, leaves do not', () => {
    const w = new World(field({ lines: [bocage('h', 100), line('w', 'stoneWall', [{ x: 0, y: 200 }, { x: 300, y: 200 }], 0.5, 1.2)] }));
    expect(w.fly(150, 60, 0.6, 0, 1, 0, 80, -1, 0)).toBeCloseTo(40, 0);
    expect(w.hitKind).toBe('bank');
    expect(w.fly(150, 60, 1.8, 0, 1, 0, 80, -1, 0)).toBe(80);
    expect(w.fly(150, 180, 1, 0, 1, 0, 80, -1, 0)).toBeCloseTo(20, 0);
    expect(w.hitKind).toBe('wall');
  });

  it('house walls block, windows open the view, floors divide', () => {
    const w = new World(field({ buildings: [house('b', 145, 100)] }));
    const base = w.houses[0]!.base;
    expect(w.clear(150, 60, 1.6, 150, 160, 1.6)).toBe(0);
    // Behind the window at x = 147 on both floors.
    expect(w.clear(147, 100.6, base + 1.5, 147, 40, 1.2, 0, -1)).toBeGreaterThan(0.8);
    expect(w.clear(147, 100.6, base + 2.8 + 1.5, 147, 40, 1.2, 0, -1)).toBeGreaterThan(0.8);
    expect(w.clear(147, 100.6, base + 1.5, 147, 107, base + 2.8 + 1.5, 0, 0)).toBe(0);
    // Behind the wall between the windows he sees nothing outside.
    expect(w.clear(149.0, 104, base + 1.5, 137, 40, 1.2, 0, -1)).toBe(0);
  });

  it('smoke and tall wheat take the view away little by little', () => {
    const w = new World(field({ surface: (_x, y) => (y > 100 && y < 200 ? 'wheat' : 'grass') }));
    expect(w.clear(150, 90, 1.6, 150, 180, 0.4)).toBeLessThan(0.05);
    expect(w.clear(150, 90, 1.6, 150, 180, 1.6)).toBeGreaterThan(0.9);
    w.smoke.fill(0.2);
    w.smokeAny = true;
    expect(w.clear(150, 20, 1.6, 150, 60, 1.6)).toBeLessThan(0.05);
  });
});

it('a sunken lane rises to the crossroads, and where two lanes meet the deeper one counts', () => {
  const lane = { ...line('a', 'sunkenLane', [{ x: 20, y: 150 }, { x: 120, y: 150 }, { x: 140, y: 150 }], 6, 1), heights: [1.6, 1.6, 0] };
  const other = { ...line('b', 'sunkenLane', [{ x: 60, y: 100 }, { x: 60, y: 200 }], 6, 1), heights: [1.2, 1.2] };
  const w = new World(field({ lines: [lane, other] }));
  expect(w.ground(90, 150)).toBeCloseTo(-1.6, 1);
  expect(w.ground(130, 150)).toBeGreaterThan(-0.95);
  expect(w.ground(130, 150)).toBeLessThan(-0.65);
  expect(w.ground(60.5, 150.5)).toBeCloseTo(-1.6, 1);
  expect(w.ground(60.5, 180.5)).toBeCloseTo(-1.2, 1);
});

describe('ways on foot', () => {
  it('uses the gate when it is close, and pushes through the hedge when it is far away', () => {
    const near = new World(field({ lines: [bocage('h', 100, 0, 300, [{ from: 155, to: 159, kind: 'gate' }])] }));
    const way = new Nav(near).find({ x: 150, y: 80 }, { x: 150, y: 120 })!;
    expect(way.points.some((p) => p.x > 154 && p.x < 160 && Math.abs(p.y - 100) < 6)).toBe(true);
    const far = new World(field({ lines: [bocage('h', 100, 0, 300, [{ from: 5, to: 9, kind: 'gate' }])] }));
    const through = new Nav(far).find({ x: 150, y: 80 }, { x: 150, y: 120 })!;
    expect(Math.max(...through.points.map((p) => Math.abs(p.x - 150)))).toBeLessThan(15);
  });

  it('a man who starts at the edge of deep water still goes over the bridge, not through the river', () => {
    const river = (x: number, y: number) => (x > 140 && x < 160 && !(y > 200 && y < 206) ? 'deepWater' as const : 'grass' as const);
    const w = new World(field({ surface: river }));
    const way = new Nav(w).find({ x: 141.5, y: 100 }, { x: 260, y: 100 })!;
    for (let i = 1; i + 1 < way.points.length; i++) {
      const a = way.points[i]!;
      const b = way.points[i + 1]!;
      for (let t = 0; t <= 1; t += 0.02) expect(w.walk[w.index(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)]).toBeGreaterThan(0);
    }
    expect(way.points.some((p) => p.y > 199 && p.y < 207)).toBe(true);
  });

  it('goes into a house by the door, never through the wall', () => {
    const w = new World(field({ buildings: [house('b', 145, 100)] }));
    const nav = new Nav(w);
    const way = nav.find({ x: 150, y: 140 }, { x: 150, y: 104 })!;
    for (let i = 0; i + 1 < way.points.length; i++) {
      const a = way.points[i]!;
      const b = way.points[i + 1]!;
      expect(w.wallBetween(a.x, a.y, b.x, b.y)).toBe(false);
    }
    expect(way.points.some((p) => p.y < 101)).toBe(true);
  });
});

describe('fighting positions', () => {
  it('finds places along the hedge that face the enemy side', () => {
    const w = new World(field({ lines: [bocage('h', 100)] }));
    const s = new Slots(w);
    const best = s.near({ x: 150, y: 97 }, 12).sort((a, b) => s.score(b, { x: 150, y: 97 }, 0, 1, 1) - s.score(a, { x: 150, y: 97 }, 0, 1, 1))[0]!;
    expect(best.y).toBeLessThan(100);
    expect(best.ny).toBeCloseTo(1);
  });
  it('puts men at windows on both floors', () => {
    const w = new World(field({ buildings: [house('b', 145, 100)] }));
    const s = new Slots(w).near({ x: 150, y: 104 }, 10).filter((x) => x.kind === 'house');
    expect(new Set(s.map((x) => x.floor))).toEqual(new Set([0, 1]));
    expect(s.length).toBeGreaterThan(8);
  });
});

it('after a hedge is broken, measuring only that corner gives the same ground as measuring everything', () => {
  const map = () => field({ lines: [bocage('h', 100, 0, 300, [{ from: 40, to: 44, kind: 'gate' }]), line('w', 'stoneWall', [{ x: 0, y: 200 }, { x: 160, y: 210 }, { x: 300, y: 200 }], 0.5, 1.2)], buildings: [house('b', 145, 215)] });
  const clean = map();
  const part = World.of(clean);
  const tank = vehicles['sherman']!;
  new VehicleNav(part).measure(tank);
  const ways = new VehicleNav(part);
  ways.measure(tank);
  part.breach({ x: 150, y: 100 }, 3, 4.5);
  part.breach({ x: 155, y: 209 }, 3, 4.5);
  const after = ways.measure(tank);
  const all = new World(map(), { craters: [], buildings: [], wrecks: [], trenches: [], tracks: [], gaps: part.newGaps.map((g) => ({ lineId: part.map.lines[g.line]!.id, from: g.from, to: g.to })) });
  const fresh = new VehicleNav(all).measure(tank);
  expect(part.walk).toEqual(all.walk);
  expect(part.walls).toEqual(all.walls);
  expect(part.lee).toEqual(all.lee);
  expect(after.room).toEqual(fresh.room);
  expect(after.cost).toEqual(fresh.cost);
  // What one can see is the same too.
  for (let k = 0; k < 400; k++) {
    const a = [(k * 37) % 300, (k * 53) % 300, 1.5] as const;
    const b = [(k * 71 + 90) % 300, (k * 29 + 140) % 300, 1] as const;
    expect(part.clear(...a, ...b)).toBe(all.clear(...a, ...b));
  }
});

it('opening a hedge takes the places right there, nobody further along loses his', () => {
  const w = World.of(field({ lines: [bocage('h', 100), bocage('g', 200)] }));
  const s = new Slots(w);
  const mine = s.near({ x: 150, y: 98 }, 40).filter((x) => x.ny > 0.5);
  mine.forEach((x, i) => (x.owner = `m${i}`));
  w.breach({ x: 150, y: 100 }, 3, 4.5);
  s.refresh();
  const lost = mine.filter((x) => !x.owner);
  expect(lost.length).toBeGreaterThan(0);
  expect(lost.every((x) => Math.abs(x.x - 150) < 4)).toBe(true);
  for (const x of mine) if (x.owner) expect(s.near(x, 0.1)).toContain(x);
  expect(s.near({ x: 150, y: 98 }, 1.5).length).toBe(0);
});
