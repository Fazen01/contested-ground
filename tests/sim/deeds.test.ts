import { describe, expect, it } from 'vitest';
import type { Deed } from '../../src/shared/index.ts';
import { createRng } from '../../src/shared/index.ts';
import { goOut, stayBehind } from '../../src/sim/errands.ts';
import { fall } from '../../src/sim/fire.ts';
import { sim } from '../../src/sim/index.ts';
import type { Man, State } from '../../src/sim/state.ts';
import { duel, lost, run } from './duel.ts';
import { bocage, field } from './ground.ts';

const hit = (b: State, m: Man): void => {
  m.health = 'down';
  fall(b, m);
  m.bleedOut = -1;
  m.lastHitTick = b.tick;
};
const brave = (m: Man): void => {
  m.rec.traits.nerve = 0.95;
  m.nerve = m.base = 0.95;
};
const deedsOf = (b: State, m: Man): Deed[] => (b.result?.teams[m.side] ?? []).flatMap((t) => t.soldiers).find((s) => s.id === m.rec.id)?.deeds ?? [];

describe('men who do something for the others', () => {
  it('somebody goes out for a friend who lies hit in the open under fire, and mostly brings him in', () => {
    let went = 0;
    let back = 0;
    let fell = 0;
    for (let s = 1; s <= 6; s++) {
      const { battle, b, team } = duel(field({ lines: [bocage('g', 100), bocage('far', 230)] }), s, [['usRifle', { x: 150, y: 98 }], ['usBar', { x: 130, y: 98 }]], [['deRifle', { x: 150, y: 232 }]]);
      const w = team('us1').men[4]!;
      for (const m of team('us1').men) brave(m);
      Object.assign(w, { x: 150, y: 124, inSlot: false });
      hit(b, w);
      w.x = 150;
      w.y = 124;
      battle.order('axis', { type: 'team', teams: ['de1'], order: 'fire', path: [{ x: 150, y: 118 }] });
      let who: Man | undefined;
      run(battle, 260, () => {
        const m = b.men.find((x) => x.errand?.kind === 'rescue' && x.errand.who === w);
        if (m && !who) {
          who = m;
          went++;
        }
      });
      if (!who) continue;
      if (who.book.deeds.some((d) => d.kind === 'rescue' && !d.fell && d.text.includes(w.rec.name))) {
        back++;
        expect(w.y).toBeLessThan(108);
      } else fell++;
    }
    expect(went).toBeGreaterThanOrEqual(3);
    expect(back).toBeGreaterThan(fell);
  });

  it('nobody goes out while the team attacks, hides or is held down', () => {
    const { b, team } = duel(field({ lines: [bocage('g', 100), bocage('far', 230)] }), 1, [['usRifle', { x: 150, y: 98 }]], [['deRifle', { x: 150, y: 232 }]]);
    const w = team('us1').men[4]!;
    Object.assign(w, { x: 150, y: 124, inSlot: false });
    hit(b, w);
    b.danger.allied.fill(0.4);
    for (const m of team('us1').men) {
      brave(m);
      m.pinned = 0.6;
    }
    b.tick = 200;
    for (let i = 0; i < 400; i++) goOut(b);
    expect(b.men.some((m) => m.errand)).toBe(false);
  });

  it('a gunner may stay until the others are away, and then comes after them', () => {
    let stayed = 0;
    let after = 0;
    for (let s = 1; s <= 10 && stayed < 3; s++) {
      const { battle, b, team } = duel(field({ lines: [bocage('g', 100), bocage('far', 200)] }), s, [['usBar', { x: 150, y: 98 }]], [['deGrenadier', { x: 150, y: 202 }]]);
      for (const m of team('us1').men) brave(m);
      battle.order('allied', { type: 'team', teams: ['us1'], order: 'fire', path: [{ x: 150, y: 200 }] });
      battle.order('axis', { type: 'team', teams: ['de1'], order: 'fire', path: [{ x: 150, y: 101 }] });
      run(battle, 45);
      battle.order('allied', { type: 'team', teams: ['us1'], order: 'fallBack', path: [{ x: 150, y: 20 }] });
      let man: Man | undefined;
      let far = 0;
      run(battle, 150, () => {
        const m = b.men.find((x) => x.errand?.kind === 'cover');
        if (m?.errand?.phase === 'stay') {
          man = m;
          far = Math.max(...m.errand.others.filter((o) => o.health === 'fit').map((o) => m.y - o.y), 0);
        }
      });
      if (!man) continue;
      stayed++;
      const fell = man.health === 'dead' || man.health === 'down';
      expect(far > 20 || fell).toBe(true);
      if (fell || man.y < 60) after++;
    }
    expect(stayed).toBeGreaterThanOrEqual(2);
    expect(after).toBe(stayed);
  });

  it('nobody stays behind when there is nobody to hold off', () => {
    const { b, team } = duel(field({ lines: [bocage('g', 100), bocage('far', 200)] }), 1, [['usBar', { x: 150, y: 98 }]], [['deGrenadier', { x: 20, y: 290 }]]);
    for (const m of team('us1').men) brave(m);
    for (let i = 0; i < 50; i++) stayBehind(b, team('us1'), { x: 150, y: 20 });
    expect(b.men.some((m) => m.errand)).toBe(false);
  });
});

describe('what goes into the record', () => {
  it('a deed is a plain sentence that fits behind "He", at most two for a man, and hits alone are none', () => {
    const { battle, b, team } = duel(field({ lines: [bocage('g', 100), bocage('far', 200)] }), 2, [['usRifle', { x: 150, y: 98 }]], [['deRifle', { x: 150, y: 202 }]]);
    run(battle, 5);
    const [lead, next, third] = team('us1').men as [Man, Man, Man];
    third.kills = 9;
    hit(b, lead);
    lead.leads = false;
    next.leads = true;
    next.book.led = { tick: b.tick + 1, from: lead.rec.name, where: 'at the farm', under: 400, took: true };
    next.book.stood = { tick: b.tick, where: 'at the farm', seconds: 200, others: 0 };
    next.book.hit = { tick: 0, shots: -100, under: 900 };
    for (const m of team('de1').men) Object.assign(m, { mood: 'fleeing', gone: true });
    b.result = null;
    battle.order('axis', { type: 'withdraw' });
    run(battle, 1200);
    expect(battle.result()).not.toBeNull();
    const deeds = deedsOf(b, next);
    expect(deeds.map((d) => d.kind)).toEqual(['held', 'tookOver']);
    for (const d of deeds) {
      expect(d.text).toMatch(/^[a-z]+ .*[^.]$/);
      expect(d.day).toBe('');
      expect(d.weight).toBeGreaterThanOrEqual(1);
      expect(d.weight).toBeLessThanOrEqual(3);
    }
    expect(deeds[1]!.text).toContain(lead.rec.name);
    expect(deedsOf(b, third)).toEqual([]);
    expect(lost(b, 'allied')).toBeGreaterThan(0);
  });

  it('an old record without deeds still works', () => {
    const t = sim.raiseTeam('usRifle', 'x', createRng(1));
    expect(t.soldiers.every((s) => s.deeds === undefined)).toBe(true);
  });
});
