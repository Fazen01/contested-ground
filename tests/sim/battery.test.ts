import { expect, it } from 'vitest';
import type { SupportAsset } from '../../src/shared/index.ts';
import { duel, lost, run } from './duel.ts';
import { field } from './ground.ts';

const guns = (): SupportAsset[] => [{ kind: 'howitzerBattery', missions: 1, delaySeconds: 20, id: 'guns' }];

/** A rifle team lies 60 metres from the target, and the officer who directs the guns 150 metres away. */
const called = (seed: number, more = {}) => {
  const d = duel(field({}), seed, [['usPlatoonHq', { x: 150, y: 60 }], ['usRifle', { x: 150, y: 150 }]], [['deRifle', { x: 290, y: 290 }]], { support: guns(), ...more });
  d.battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 5 });
  return d;
};

it('a spotter who does not see where the shells land breaks off when own men are close, and the guns stay ready', () => {
  for (let seed = 1; seed <= 4; seed++) {
    const { battle, b, team } = called(seed);
    expect(battle.order('allied', { type: 'support', asset: 'guns', at: { x: 150, y: 210 }, spotter: 'us1', radius: 30 }).ok).toBe(true);
    let checked = false;
    let shells = 0;
    run(battle, 120, () => {
      // Heads down all the time: he saw the place when he called, but not the shells.
      for (const m of team('us1').men) m.pinned = 0.9;
      for (const e of battle.events('allied')) {
        if (e.type === 'shout' && e.text.startsWith('Check fire!')) checked = true;
        if (e.type === 'explosion') shells++;
      }
    });
    expect(checked, `seed ${seed}`).toBe(true);
    expect(shells).toBeLessThanOrEqual(2);
    expect(lost(b, 'allied')).toBeLessThanOrEqual(2);
    expect(battle.view('allied').support[0]!.state).toBe('ready');
  }
});

it('shells of a battery that shoots by the map fall among own men: it stops when they call', () => {
  const { battle, b } = called(2);
  // Right on their heads, as when the officer has read the wrong square off his map.
  battle.order('allied', { type: 'support', asset: 'guns', at: { x: 150, y: 150 }, spotter: 'us1', radius: 20 });
  let ceased = 0;
  let after = 0;
  run(battle, 180, (tick) => {
    for (const e of battle.events('allied')) {
      if (e.type === 'shout' && e.text.startsWith('Cease fire!')) ceased ||= tick;
      if (e.type === 'explosion' && ceased && tick > ceased + 180) after++;
    }
  });
  expect(ceased).toBeGreaterThan(0);
  expect(after).toBe(0);
  expect(b.support.allied[0]!.state).toBe('used');
});
