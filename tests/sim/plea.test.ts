import { expect, it } from 'vitest';
import type { TeamOrder } from '../../src/shared/index.ts';
import { duel, run } from './duel.ts';
import { bocage, field } from './ground.ts';

/** One squad behind a hedge against two machine guns and two squads. Three of them are hit one after the other. Runs until they ask, and says what they ask for. */
const pressed = (seed: number) => {
  const d = duel(field({ lines: [bocage('h', 200), bocage('g', 90)] }), seed, [['usMg', { x: 130, y: 88 }], ['usHmg', { x: 170, y: 88 }], ['usRifle', { x: 150, y: 88 }], ['usBar', { x: 110, y: 88 }]], [['deGrenadier', { x: 150, y: 202 }]]);
  d.battle.order('allied', { type: 'team', teams: ['us1', 'us2', 'us3', 'us4'], order: 'fire', path: [{ x: 150, y: 201 }] });
  const t = d.team('de1');
  let offer: TeamOrder | undefined;
  for (let s = 0; s < 120 && !offer; s++) {
    if (s === 15 || s === 25 || s === 35) {
      Object.assign(t.men[(s - 5) / 10]!, { health: 'down', bleedOut: 0 });
      t.lastHit = d.b.tick;
      for (const m of t.men) m.nerve = Math.min(m.nerve, 0.5);
    }
    run(d.battle, 1, () => {
      for (const e of d.battle.events('axis')) if (e.type === 'shout' && e.text.endsWith('May we go back?')) offer = e.offer as TeamOrder;
    });
  }
  return { ...d, t, offer };
};

it('a squad that is shot to pieces asks if it may go back, and goes when it may', () => {
  let went = 0;
  for (const seed of [1, 2, 3, 4]) {
    const { battle, t, offer } = pressed(seed);
    if (!offer) continue;
    expect(offer.order).toBe('fallBack');
    // Along the foot of the bank and then away from it, on elbows and knees.
    const before = { ...t.centre };
    if (!battle.order('axis', offer).ok) continue;
    run(battle, 100);
    if (Math.hypot(t.centre.x - before.x, t.centre.y - before.y) > 14) went++;
  }
  expect(went).toBeGreaterThanOrEqual(3);
});

it('told to stay it knows that it matters, once', () => {
  const { battle, t } = pressed(1);
  for (const m of t.men) Object.assign(m, { nerve: 0.4, mood: 'steady' });
  t.broken = false;
  const best = () => Math.max(...t.men.filter((m) => m.health === 'fit').map((m) => m.nerve));
  const words: string[] = [];
  const hold = () => battle.order('axis', { type: 'team', teams: ['de1'], order: 'hold', path: [] }).ok;
  expect(hold()).toBe(true);
  const nerve = best();
  expect(nerve).toBeGreaterThan(0.45);
  hold();
  expect(best()).toBe(nerve);
  run(battle, 1, () => { for (const e of battle.events('axis')) if (e.type === 'shout') words.push(e.text); });
  expect(words).toContain('Understood. We stay');
});

it('those who did not come along are named, and come after when they can move again', () => {
  const d = duel(field({ lines: [bocage('h', 200), bocage('g', 100)] }), 3, [['usRifle', { x: 150, y: 20 }]], [['deGrenadier', { x: 150, y: 202 }]]);
  const t = d.team('de1');
  const frozen = t.men.slice(-2);
  const stuck = (): void => { for (const m of frozen) Object.assign(m, { mood: 'frozen', moodSince: d.b.tick, nerve: 0.05 }); };
  const words: string[] = [];
  const listen = (): void => { for (const e of d.battle.events('axis')) if (e.type === 'shout') words.push(e.text); };
  stuck();
  expect(d.battle.order('axis', { type: 'team', teams: ['de1'], order: 'fallBack', path: [{ x: 150, y: 280 }] }).ok).toBe(true);
  run(d.battle, 100, () => { stuck(); listen(); });
  expect(words.some((w) => w.includes('are still lying over there'))).toBe(true);
  for (const m of frozen) Object.assign(m, { mood: 'steady', nerve: 0.6 });
  run(d.battle, 80, listen);
  for (const m of frozen) expect(m.y).toBeGreaterThan(240);
  expect(words).toContain('The last ones have come in. We are all here again');
});
