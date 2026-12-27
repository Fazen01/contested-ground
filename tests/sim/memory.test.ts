/** What a side remembers of the enemy, and when it learns better. */
import { expect, it } from 'vitest';
import { retreatPoint } from '../../src/sim/teams.ts';
import { duel, run } from './duel.ts';
import { bocage, field } from './ground.ts';

const fallen = (men: { health: string }[]): void => {
  for (const m of men) m.health = 'dead';
};

it('a machine gun that falls silent stays on the map, because nobody knows whether they are dead', () => {
  let kept = 0;
  for (const s of [1, 2, 3, 4]) {
    const { battle, b, team } = duel(field({ lines: [bocage('h', 200), bocage('g', 80)] }), s, [['usRifle', { x: 150, y: 78 }]], [['deHmg', { x: 150, y: 202 }]]);
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'fire', path: [{ x: 150, y: 201 }] });
    battle.order('axis', { type: 'team', teams: ['de1'], order: 'fire', path: [{ x: 150, y: 79 }] });
    run(battle, 25);
    const k = b.known.allied.find((x) => x.team === team('de1'));
    if (!k || k.lastSeen > k.lastSign - 60) continue;
    fallen(team('de1').men);
    run(battle, 100);
    if (b.known.allied.some((x) => x.id === k.id)) kept++;
    else kept -= 10;
  }
  expect(kept).toBeGreaterThan(0);
});

it('men who come to the place and find nobody say so, and the mark is gone', () => {
  const { battle, b, team } = duel(field({ lines: [bocage('h', 200), bocage('back', 260)] }), 5, [['usRifle', { x: 150, y: 185 }]], [['deRifle', { x: 280, y: 290 }]]);
  run(battle, 1);
  const t = team('de1');
  const said: string[] = [];
  battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 204 }] });
  b.known.allied.length = 0;
  b.known.allied.push({ id: 'a9', side: 'allied', team: t, x: 150, y: 204, unc: 6, ex: 0, ey: 0, level: 'suspected', guess: 'infantry', lastSeen: 0, lastSign: 0, lastFire: -9999, bursts: 1,
    field: null, fieldAt: { x: -999, y: -999, tick: -9999 }, announced: 'suspected', empty: null });
  run(battle, 60, () => { for (const e of battle.events('allied')) if (e.type === 'shout') said.push(e.text); });
  expect(b.known.allied.some((k) => k.id === 'a9')).toBe(false);
  expect(said.some((x) => /^They have (gone|left)/.test(x))).toBe(true);
});

it('a machine gun across the valley is no danger in the dark, unless a flare hangs over the field', () => {
  const danger = (hour: number, flare: boolean): number => {
    const { battle, b, team } = duel(field({}), 3, [['usRifle', { x: 150, y: 30 }]], [['deHmg', { x: 150, y: 270 }]], { startHour: hour });
    b.known.allied.push({ id: 'a9', side: 'allied', team: team('de1'), x: 150, y: 270, unc: 4, ex: 0, ey: 0, level: 'suspected', guess: 'machineGun', lastSeen: 0, lastSign: 0, lastFire: 0, bursts: 1,
      field: null, fieldAt: { x: -999, y: -999, tick: -9999 }, announced: 'suspected', empty: null });
    if (flare) b.flares.push({ x: 150, y: 90, radius: 85, until: 900 });
    run(battle, 6);
    return battle.danger('allied', [{ x: 150, y: 90 }, { x: 150, y: 94 }])[0]!;
  };
  const day = danger(12, false);
  expect(day).toBeGreaterThan(0.3);
  expect(danger(1, false)).toBeLessThan(day * 0.35);
  expect(danger(1, true)).toBeGreaterThan(day * 0.8);
});

it('in fog nobody corrects a mortar on a place he cannot see', () => {
  const spotted = (weather: 'clear' | 'fog'): { warned: boolean; clear: number; by: string | undefined } => {
    const { battle } = duel(field({}), 3, [['usPlatoonHq', { x: 150, y: 20 }], ['usMortar60', { x: 160, y: 12 }]], [['deRifle', { x: 150, y: 290 }]], { weather });
    const reply = battle.order('allied', { type: 'team', teams: ['us2'], order: 'fire', path: [{ x: 150, y: 200 }] });
    const s = battle.sight({ x: 150, y: 20 }, 1.6, { x: 150, y: 200 });
    return { warned: reply.ok && reply.warnings.some((w) => w.includes('blind')), clear: s.clear, by: s.blockedBy };
  };
  expect(spotted('clear')).toEqual({ warned: false, clear: 1, by: undefined });
  expect(spotted('fog')).toEqual({ warned: true, clear: 0, by: 'the fog' });
});

it('a beaten team runs to where others still hold, not past a place where the enemy was seen', () => {
  const { battle, b, team } = duel(field({}), 3, [['usRifle', { x: 150, y: 150 }], ['usRifle', { x: 200, y: 75 }]], [['deRifle', { x: 150, y: 290 }], ['deRifle', { x: 20, y: 290 }]]);
  run(battle, 2);
  const mark = (x: number, y: number): void => {
    b.known.allied.length = 0;
    b.known.allied.push({ id: 'a9', side: 'allied', team: team('de2'), x, y, unc: 6, ex: 0, ey: 0, level: 'suspected', guess: 'infantry', lastSeen: 0, lastSign: 0, lastFire: -9999, bursts: 0,
      field: null, fieldAt: { x: -999, y: -999, tick: -9999 }, announced: 'suspected', empty: null });
  };
  mark(110, 80);
  const right = retreatPoint(b, team('us1'));
  expect(right.y).toBeLessThan(125);
  expect(right.x).toBeGreaterThan(155);
  mark(195, 85);
  const p = retreatPoint(b, team('us1'));
  expect(Math.hypot(p.x - 195, p.y - 85)).toBeGreaterThan(40);
});
