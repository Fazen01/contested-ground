import { expect, it } from 'vitest';
import type { LineFeature } from '../../src/shared/index.ts';
import { duel, run } from './duel.ts';
import { bocage, field, line } from './ground.ts';

const start = (de: { x: number; y: number }, hedge: LineFeature = bocage('h', 360, 0, 400)) => {
  const d = duel(field({ width: 400, height: 400, lines: [hedge] }), 2, [['suSmg', { x: 60, y: 70 }], ['suT34', { x: 60, y: 50 }, Math.PI / 2]], [['deRifle', de]]);
  const ride = () => d.battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', targetTeam: 'us2' });
  const drive = (x: number, y: number) => d.battle.order('allied', { type: 'team', teams: ['us2'], order: 'fast', path: [{ x, y }] });
  return { ...d, ride, drive };
};

it('a squad climbs on a tank, rides along much faster than on foot, and gets off when told', () => {
  const { battle, b, team, ride, drive } = start({ x: 380, y: 392 });
  expect(ride().ok).toBe(true);
  run(battle, 40);
  expect(battle.view('allied').own.find((t) => t.id === 'us1')!.rides).toBe('us2');
  drive(330, 50);
  run(battle, 75);
  const tank = b.vehicles[0]!;
  expect(tank.x).toBeGreaterThan(250);
  for (const m of team('us1').men) expect(Math.hypot(m.x - tank.x, m.y - tank.y)).toBeLessThan(5);
  battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: tank.x, y: 90 }] });
  run(battle, 40);
  expect(team('us1').men.every((m) => m.rides === null && m.health === 'fit')).toBe(true);
  expect(team('us1').centre.y).toBeGreaterThan(65);
});

it('they jump off by themselves when somebody shoots, and the tank stays with them', () => {
  // A hedge hides them until they are on their way.
  const { battle, b, team, ride, drive } = start({ x: 330, y: 200 }, line('h', 'bocage', [{ x: 100, y: 60 }, { x: 100, y: 400 }], 3, 3));
  ride();
  run(battle, 40);
  drive(380, 50);
  expect(team('us1').riding).not.toBe(null);
  run(battle, 75);
  expect(team('us1').riding).toBe(null);
  expect(team('us1').men.filter((m) => m.health === 'fit').length).toBeGreaterThan(3);
  expect(b.vehicles[0]!.x).toBeGreaterThan(90);
  expect(Math.hypot(b.vehicles[0]!.x - team('us1').centre.x, b.vehicles[0]!.y - team('us1').centre.y)).toBeLessThan(30);
});

it('nobody climbs on with a mortar, and not more men than there is room for', () => {
  const { battle } = duel(field({ lines: [bocage('h', 200)] }), 1, [['suMortar82', { x: 60, y: 60 }], ['suT34', { x: 60, y: 50 }], ['suSmg', { x: 70, y: 60 }], ['suSmg', { x: 50, y: 60 }]], [['deRifle', { x: 280, y: 280 }]]);
  const on = (id: string) => battle.order('allied', { type: 'team', teams: [id], order: 'move', targetTeam: 'us2' }).ok;
  expect(on('us1')).toBe(false);
  expect(on('us3')).toBe(true);
  run(battle, 40);
  expect(on('us4')).toBe(false);
});

it('a half-track brings its squad through rifle fire that stops a squad on foot', () => {
  const across = (inside: boolean, seed: number): boolean => {
    const d = duel(field({ width: 400, height: 400, lines: [bocage('h', 200, 0, 400)] }), seed, [['deSdkfz251', { x: 60, y: 60 }, Math.PI / 2], ['dePzGrenadier', { x: 60, y: 75 }]], [['usRifle', { x: 200, y: 204 }]]);
    if (inside) d.battle.order('allied', { type: 'team', teams: ['us2'], order: 'move', targetTeam: 'us1' });
    run(d.battle, 40);
    if (inside) d.battle.order('allied', { type: 'team', teams: ['us1'], order: 'fast', path: [{ x: 340, y: 60 }] });
    else d.battle.order('allied', { type: 'team', teams: ['us2'], order: 'fast', path: [{ x: 340, y: 75 }] });
    run(d.battle, 100);
    return d.team('us2').centre.x > 300;
  };
  const seeds = [1, 2, 3, 4];
  const through = (inside: boolean) => seeds.filter((s) => across(inside, s)).length;
  expect(through(true)).toBeGreaterThan(1);
  expect(through(false)).toBe(0);
});

it('an order that comes while they are climbing up gets everybody down again', () => {
  for (let after = 2; after <= 16; after += 1.4) {
    const { battle, team, ride } = start({ x: 380, y: 392 });
    ride();
    run(battle, after);
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'fast', path: [{ x: 60, y: 130 }] });
    run(battle, 25);
    expect(team('us1').men.filter((m) => m.rides).length, `after ${after} s`).toBe(0);
    expect(team('us1').centre.y, `after ${after} s`).toBeGreaterThan(95);
  }
});
