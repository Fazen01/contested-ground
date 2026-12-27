import { expect, it } from 'vitest';
import type { SupportAsset } from '../../src/shared/index.ts';
import { note } from '../../src/sim/see.ts';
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

it('a mortar crew with nothing to do says when it could hit what the others see, but not when own men are close to it', () => {
  const offers = (y: number): number => {
    const { battle, team } = duel(field({}), 3, [['usMortar60', { x: 150, y: 20 }], ['usPlatoonHq', { x: 140, y: 110 }], ['usRifle', { x: 150, y: 120 }]], [['deRifle', { x: 150, y }]]);
    battle.order('allied', { type: 'team', teams: ['us2', 'us3'], order: 'ambush', path: [], openFireAt: 5 });
    battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 5 });
    let n = 0;
    run(battle, 200, () => {
      for (const e of battle.events('allied')) if (e.type === 'shout' && !!e.offer) n++;
    });
    expect(team('us1').men.some((m) => m.shots > 0)).toBe(false);
    return n;
  };
  expect(offers(210)).toBe(1);
  expect(offers(150)).toBe(0);
});

it('aircraft are heard by both sides eleven seconds before their bombs, and nobody stays on his feet', () => {
  let far = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const { battle, team } = called(seed, { support: [{ kind: 'airStrike', missions: 1, delaySeconds: 20, id: 'air' }] });
    // They walk about in the open.
    battle.order('axis', { type: 'team', teams: ['de1'], order: 'move', path: [{ x: 150, y: 290 }, { x: 290, y: 290 }, { x: 150, y: 290 }] });
    expect(battle.order('allied', { type: 'support', asset: 'air', at: { x: 240, y: 285 }, spotter: 'us1', radius: 30 }).ok).toBe(true);
    let heard = 0;
    let lands = 0;
    let fell = 0;
    const words: string[] = [];
    run(battle, 60, (tick) => {
      const [us, de] = [battle.events('allied'), battle.events('axis')];
      const come = de.find((e) => e.type === 'aircraft');
      if (come?.type === 'aircraft') {
        heard = tick;
        lands = tick + come.ticks;
        expect(us.some((e) => e.type === 'aircraft')).toBe(true);
      }
      for (const e of de) if (e.type === 'shout') words.push(e.text);
      if (!fell && de.some((e) => e.type === 'explosion' && e.size === 'heavy')) {
        fell = tick;
        far = Math.max(far, ...de.filter((e) => e.type === 'explosion' && e.size === 'heavy').map((e) => Math.hypot(e.at.x - 240, e.at.y - 285)));
        for (const m of team('de1').men) if (m.health === 'fit' && Math.hypot(m.x - 240, m.y - 285) < 110) expect(m.pose, `seed ${seed}`).toBe('prone');
      }
    });
    expect(heard, `seed ${seed}`).toBeGreaterThan(0);
    expect(Math.abs(fell - lands)).toBeLessThan(6);
    expect(words.some((w) => w.startsWith('Aircraft!'))).toBe(true);
  }
  expect(far).toBeLessThan(75);
});

it('what a crew or an officer proposes can be ordered as it is', () => {
  for (const [support, words] of [[guns(), /^The artillery could reach/], [[], /^We can reach the (machine gun|infantry)/]] as const) {
    const { battle, b, team } = duel(field({}), 3, [['usMortar60', { x: 150, y: 20 }], ['usPlatoonHq', { x: 140, y: 110 }]], [['deHmg', { x: 150, y: 262 }], ['deRifle', { x: 165, y: 262 }]], { support: [...support] });
    battle.order('allied', { type: 'team', teams: ['us2'], order: 'ambush', path: [], openFireAt: 5 });
    battle.order('axis', { type: 'team', teams: ['de1', 'de2'], order: 'ambush', path: [], openFireAt: 5 });
    const said: string[] = [];
    let shells = 0;
    run(battle, 230, (tick) => {
      // Somebody watches them all the time.
      if (tick > 1100 && tick % 20 === 0) for (const id of ['de1', 'de2']) Object.assign(note(b, 'allied', team(id), team(id).centre.x, team(id).centre.y, 4, 'seen', true)!, { guess: id === 'de1' ? 'machineGun' : 'infantry' });
      for (const e of battle.events('allied')) {
        if (e.type === 'explosion' && e.size !== 'grenade' && e.at.y > 180) shells++;
        if (e.type !== 'shout' || !(e.offer || e.text.endsWith('Say the word'))) continue;
        said.push(e.text);
        expect(battle.order('allied', e.offer ?? { type: 'support', asset: 'guns', at: { x: 157, y: 262 }, spotter: 'us2', radius: 30 }).ok, e.text).toBe(true);
      }
      expect(battle.events('axis').some((e) => e.type === 'shout' && e.offer)).toBe(false);
    });
    expect(said.some((x) => words.test(x)), said.join('; ')).toBe(true);
    expect(shells).toBeGreaterThan(5);
  }
});

it('when the men who direct the fire are hit somebody else does it, and when nobody can, no shell falls near own men', () => {
  for (const second of [true, false]) {
    const { battle, b, team } = duel(field({}), 4, [['usPlatoonHq', { x: 150, y: 60 }], ['usRifle', { x: 150, y: 150 }], ['usPlatoonHq', { x: 200, y: 60 }]], [['deRifle', { x: 290, y: 290 }]], { support: guns() });
    battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 5 });
    battle.order('allied', { type: 'support', asset: 'guns', at: { x: 150, y: 215 }, spotter: 'us1', radius: 30 });
    run(battle, 10);
    for (const id of second ? ['us1'] : ['us1', 'us3', 'us2']) for (const m of team(id).men.slice(0, id === 'us2' ? 1 : 9)) Object.assign(m, { health: 'down', bleedOut: 0, leads: false });
    const words: string[] = [];
    let shells = 0;
    run(battle, 130, () => {
      for (const e of battle.events('allied')) {
        if (e.type === 'shout') words.push(e.text);
        if (e.type === 'explosion') shells++;
      }
    });
    if (second) expect(words.some((w) => w.endsWith('directs the fire now')), words.join('; ')).toBe(true);
    else expect(shells).toBe(0);
    expect(words.some((w) => w.startsWith('Check fire'))).toBe(false);
    expect(b.support.allied[0]!.state).not.toBe('coming');
  }
});
