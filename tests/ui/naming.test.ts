import { describe, expect, it } from 'vitest';
import { moveApart, placeNames } from '../../src/ui/battle/naming.ts';
import { wayAhead } from '../../src/ui/battle/way.ts';
import type { Naming, Spot } from '../../src/ui/battle/naming.ts';

const sign = (id: string, x: number, y: number, more: Partial<Naming> = {}): Naming => ({ id, sign: { x, y, w: 33, h: 31 }, wide: 90, short: 50, above: -28, right: 6, must: false, ...more });
const TALL = 16;
/** Whether any two names, or a name and a sign, lie on each other. */
const clash = (list: Naming[], kept = new Map<string, Spot>()): boolean => {
  const names = [...placeNames(list, TALL, kept)].map(([id, n]) => ({ id, x: n.x, y: n.y, w: n.short ? 50 : 90, h: TALL }));
  const all = [...names, ...list.map((n) => ({ ...n.sign, id: n.id }))];
  return names.some((a) => all.some((b) => a !== b && a.id !== b.id && Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2));
};

describe('names of teams on the map', () => {
  it('stand above the sign when there is room', () => {
    expect(placeNames([sign('a', 200, 200), sign('b', 400, 200)], TALL, new Map()).get('b')).toMatchObject({ x: 400, y: 172, short: false });
  });
  it('never lie on each other or on a sign', () => {
    for (let k = 0; k < 40; k++) expect(clash(Array.from({ length: 9 }, (_, i) => sign(`t${i}`, 200 + ((i * 47 + k * 13) % 170), 200 + ((i * 71 + k * 29) % 130))))).toBe(false);
  });
  it('stay where they are while others pass, and come back in time', () => {
    const kept = new Map<string, Spot>();
    const at = (x: number) => placeNames([sign('first', x, 170), sign('b', 400, 200)], TALL, kept).get('b')!;
    expect(at(100).spot).toBe(0);
    const aside = at(400).spot;
    expect(aside).not.toBe(0);
    // Just past it is not yet enough to go back.
    expect(at(338).spot).toBe(aside);
    expect(at(250).spot).toBe(0);
  });
  it('keep out from under a slip of paper', () => {
    const slip = { x: 200, y: 165, w: 120, h: 40 };
    const n = placeNames([sign('a', 200, 200)], TALL, new Map(), [slip]).get('a')!;
    expect(Math.abs(n.x - slip.x) < (90 + slip.w) / 2 && Math.abs(n.y - slip.y) < (TALL + slip.h) / 2).toBe(false);
  });
  it('stand below a sign at the upper edge of the screen', () => {
    const n = placeNames([sign('a', 200, 20)], TALL, new Map(), [], { w: 1000, h: 600 }).get('a')!;
    expect(n.y).toBeGreaterThan(8);
  });
  it('gives the chosen one its name whatever is in the way', () => {
    const crowd = Array.from({ length: 12 }, (_, i) => sign(`t${i}`, 300 + (i % 4) * 30, 300 + Math.floor(i / 4) * 26));
    const names = placeNames([{ ...sign('me', 340, 320), must: true }, ...crowd], TALL, new Map());
    expect(names.has('me')).toBe(true);
    expect(names.size).toBeLessThan(13);
  });
});

describe('signs of teams that stand together', () => {
  const box = (x: number, y: number) => ({ x, y, w: 34, h: 32 });
  const moved = (list: ReturnType<typeof box>[]) => moveApart(list, 90).map((d, i) => ({ ...list[i]!, x: list[i]!.x + d.x, y: list[i]!.y + d.y }));
  it('do not hide each other', () => {
    for (const list of [[box(100, 100), box(100, 100)], [box(100, 100), box(110, 104), box(96, 99)], [box(100, 100), box(120, 100), box(140, 100), box(120, 118)]]) {
      const all = moved(list);
      for (const a of all) for (const b of all) if (a !== b) expect(Math.abs(a.x - b.x) > 33 || Math.abs(a.y - b.y) > 31).toBe(true);
    }
  });
  it('stay where they are when there is room, and near their men in a crowd', () => {
    expect(moveApart([box(100, 100), box(200, 100)], 90)).toEqual([{ x: 0, y: 0 }, { x: 0, y: 0 }]);
    for (const d of moveApart(Array.from({ length: 16 }, (_, i) => box(100 + (i % 3), 100)), 60)) expect(Math.hypot(d.x, d.y)).toBeLessThanOrEqual(60.01);
  });
});

describe('the way ahead of a team', () => {
  const line = (...xs: number[]) => xs.map((x) => ({ x, y: 0 }));
  it('starts where the team is, not at its last man', () => {
    expect(wayAhead({ x: 22, y: 3 }, line(0, 10, 20, 30, 40))).toEqual(line(30, 40));
    expect(wayAhead({ x: -5, y: 0 }, line(0, 10, 20))).toEqual(line(0, 10, 20));
    expect(wayAhead({ x: 90, y: 0 }, line(0, 10, 20))).toEqual(line(20));
    expect(wayAhead({ x: 5, y: 5 }, line(80))).toEqual(line(80));
    expect(wayAhead({ x: 5, y: 5 }, [])).toEqual([]);
  });
  it('keeps a loop that comes back past the same place', () => {
    const loop = [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 60, y: 60 }, { x: 0, y: 60 }, { x: 0, y: 2 }];
    expect(wayAhead({ x: 1, y: 1 }, loop)).toEqual(loop.slice(1));
  });
});
