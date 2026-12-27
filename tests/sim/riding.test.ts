import { expect, it } from 'vitest';
import { duel, run } from './duel.ts';
import { bocage, field } from './ground.ts';

const start = (de: { x: number; y: number }) => {
  const d = duel(field({ width: 400, height: 400, lines: [bocage('h', 360, 0, 400)] }), 2, [['suSmg', { x: 60, y: 70 }], ['suT34', { x: 60, y: 50 }, Math.PI / 2]], [['deRifle', de]]);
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

it('they jump off by themselves when somebody shoots', () => {
  const { battle, team, ride, drive } = start({ x: 330, y: 70 });
  ride();
  run(battle, 40);
  drive(300, 50);
  run(battle, 60);
  expect(team('us1').riding).toBe(null);
  expect(team('us1').men.filter((m) => m.health === 'fit').length).toBeGreaterThan(3);
});

it('nobody climbs on with a mortar, and not more men than there is room for', () => {
  const { battle } = duel(field({ lines: [bocage('h', 200)] }), 1, [['suMortar82', { x: 60, y: 60 }], ['suT34', { x: 60, y: 50 }], ['suSmg', { x: 70, y: 60 }], ['suSmg', { x: 50, y: 60 }]], [['deRifle', { x: 280, y: 280 }]]);
  const on = (id: string) => battle.order('allied', { type: 'team', teams: [id], order: 'move', targetTeam: 'us2' }).ok;
  expect(on('us1')).toBe(false);
  expect(on('us3')).toBe(true);
  run(battle, 40);
  expect(on('us4')).toBe(false);
});

it('a half-track brings its squad through rifle fire, which a walking squad does not survive', () => {
  const hurt = (inside: boolean, seed: number): number => {
    const d = duel(field({ width: 400, height: 400, lines: [bocage('h', 200, 0, 400)] }), seed, [['deSdkfz251', { x: 60, y: 60 }, Math.PI / 2], ['dePzGrenadier', { x: 60, y: 75 }]], [['usRifle', { x: 200, y: 204 }]]);
    if (inside) d.battle.order('allied', { type: 'team', teams: ['us2'], order: 'move', targetTeam: 'us1' });
    run(d.battle, 40);
    if (inside) d.battle.order('allied', { type: 'team', teams: ['us1'], order: 'fast', path: [{ x: 340, y: 60 }] });
    else d.battle.order('allied', { type: 'team', teams: ['us2'], order: 'fast', path: [{ x: 340, y: 75 }] });
    run(d.battle, 100);
    return d.team('us2').men.filter((m) => m.health !== 'fit').length;
  };
  const seeds = [1, 2, 3, 4];
  const sum = (inside: boolean) => seeds.reduce((n, s) => n + hurt(inside, s), 0);
  expect(sum(true)).toBeLessThan(sum(false));
});
