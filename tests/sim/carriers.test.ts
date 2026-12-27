import { expect, it } from 'vitest';
import type { Order, TeamRecord } from '../../src/shared/index.ts';
import { createRng } from '../../src/shared/index.ts';
import { sim } from '../../src/sim/index.ts';
import { addTeam } from '../../src/sim/setup.ts';
import { duel, run, until } from './duel.ts';
import { bocage, field } from './ground.ts';

const crew = (seed: number) => {
  const d = duel(field({ lines: [bocage('h', 200)] }), seed, [['usMortar60', { x: 150, y: 150 }], ['usRifle', { x: 150, y: 196 }]], [['deRifle', { x: 20, y: 292 }]]);
  // Nobody shoots at anybody.
  d.battle.order('allied', { type: 'team', teams: ['us2'], order: 'ambush', path: [], openFireAt: 5 });
  d.battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 5 });
  return d;
};

it('when the shells run low two men go back for more, the others stay at the tube, and after some minutes there are shells again', () => {
  const { battle, team } = crew(1);
  const t = team('us1');
  run(battle, 125);
  expect(t.men.some((m) => m.errand)).toBe(false);
  t.ammo['m2mortar'] = 6;
  until(battle, 20, () => t.men.some((m) => m.errand?.kind === 'shells'));
  const gone = t.men.filter((m) => m.errand);
  expect(gone.length).toBe(2);
  expect(gone.some((m) => m.leads || m.weapon.kind === 'mortar')).toBe(false);
  let far = 0;
  until(battle, 600, () => {
    far = Math.max(far, ...gone.map((m) => Math.hypot(m.x - 150, m.y - 150)));
    return !t.men.some((m) => m.errand);
  });
  expect(far).toBeGreaterThan(80);
  expect(t.ammo['m2mortar']! + t.men.find((m) => m.weapon.kind === 'mortar')!.mag).toBeGreaterThanOrEqual(16);
  // The team has not wandered off after them.
  expect(Math.hypot(t.centre.x - 150, t.centre.y - 150)).toBeLessThan(15);
  for (const m of gone) expect(Math.hypot(m.x - 150, m.y - 150)).toBeLessThan(25);
});

it('a company that came with half its shells has less lying in the rear, and one with hardly any has nothing', () => {
  const trips = (share: number): number => {
    const { battle, team } = crew(2);
    const t = team('us1');
    t.start['m2mortar'] = Math.round(40 * share);
    let sent = 0;
    for (let k = 0; k < 4; k++) {
      t.ammo['m2mortar'] = 2;
      run(battle, k ? 430 : 130);
      sent = t.told['trips'] ?? 0;
    }
    return sent;
  };
  expect([trips(1), trips(0.5), trips(0.2)]).toEqual([2, 1, 0]);
});

it('the weapon belongs to the team: when its gunner has not come back from the last battle, somebody else carries it', () => {
  const { battle } = crew(3);
  for (const [template, kind, least] of [['usMortar60', 'mortar', 2], ['usBar', 'autoRifle', 1], ['deHmg', 'mmg', 2], ['deGrenadier', 'lmg', 1], ['usBazooka', 'rocket', 1], ['dePak40', 'atGun', 2]] as const) {
    const side = template.startsWith('us') ? 'allied' : 'axis';
    const rec = sim.raiseTeam(template, `x-${template}`, createRng(5));
    const has = (r: TeamRecord): number => addTeam(battle.state, side, r).men.filter((m) => m.weapon.kind === kind).length;
    const all = has({ ...rec, id: `${rec.id}1` });
    expect(all, template).toBeGreaterThan(0);
    const others = rec.soldiers.filter((s) => sim.weapons[s.weapon]!.kind !== kind);
    expect(has({ ...rec, id: `${rec.id}2`, soldiers: others }), template).toBe(all);
    // One man alone does not carry a mortar.
    expect(has({ ...rec, id: `${rec.id}3`, soldiers: others.slice(-1) }), template).toBe(least > 1 ? 0 : 1);
    // Nobody ends up with two of them because the first gunner is still there.
    expect(has({ ...rec, id: `${rec.id}4`, soldiers: rec.soldiers.filter((s) => s.weapon !== 'm1' && s.weapon !== 'kar98k') }), template).toBe(all);
  }
});

it('a crew that has run from its mortar goes back for it when it is quiet, and asks first when it was told to leave', () => {
  for (const ran of [true, false]) {
    const { battle, b, team } = crew(4);
    const t = team('us1');
    run(battle, 5);
    const f = t.men.find((m) => m.weapon.kind === 'mortar')!;
    Object.assign(f, { health: 'dead' });
    // The others are a field away.
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 90 }] });
    t.men.forEach((m, i) => { if (m !== f) Object.assign(m, { x: 146 + i * 2, y: 92, slot: null, inSlot: false, way: [] }); });
    until(battle, 60, () => !t.order);
    if (ran) t.told['nerve fleeing'] = b.tick;
    expect(battle.order('allied', { type: 'team', teams: ['us1'], order: 'fire', path: [{ x: 150, y: 290 }] })).toMatchObject({ ok: false, reason: expect.stringContaining('The mortar still stands') });
    let said = '';
    let offer: Order | undefined;
    const has = (): boolean => t.men.some((m) => m !== f && m.weapon.kind === 'mortar');
    for (let s = 0; s < 240 && !has(); s++) run(battle, 1, () => {
      for (const e of battle.events('allied')) if (e.type === 'shout' && e.text.startsWith('The mortar still stands')) {
        said = e.text;
        if (e.offer && !offer) battle.order('allied', (offer = e.offer));
      }
    });
    expect(said).toContain(ran ? 'We go back for it' : 'Shall we go and get it?');
    expect(!!offer).toBe(!ran);
    expect(has()).toBe(true);
  }
});
