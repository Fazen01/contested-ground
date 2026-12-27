import { describe, expect, it } from 'vitest';
import { duel, run } from './duel.ts';
import { bocage, field } from './ground.ts';

/** Two rifle teams with so many men left, 70 m apart, and an enemy who is far away. */
const small = (first: number, second: number, other = 'usRifle') => {
  const d = duel(field({ lines: [bocage('h', 100, 0, 300, [{ from: 90, to: 96, kind: 'gate' }])] }), 5, [['usRifle', { x: 80, y: 60 }], [other, { x: 150, y: 60 }], ['usPlatoonHq', { x: 120, y: 40 }]], [['deRifle', { x: 280, y: 290 }]]);
  // Whoever is missing has been carried away before the battle.
  const thin = (id: string, left: number) => {
    const t = d.team(id);
    for (const m of t.men.splice(left)) d.b.men.splice(d.b.men.indexOf(m), 1);
  };
  thin('us1', first);
  thin('us2', second);
  const join = (kind: 'move' | 'fast' = 'move') => d.battle.order('allied', { type: 'team', teams: ['us1'], order: kind, targetTeam: 'us2' });
  return { ...d, join };
};

describe('two small teams become one', () => {
  it('they walk over, bring their cartridges, and from then on do what the others are told', () => {
    const { battle, b, team, join } = small(3, 3);
    const rounds = () => b.teams.reduce((a, t) => a + (t.ammo['m1'] ?? 0), 0);
    const before = rounds();
    expect(join().ok).toBe(true);
    run(battle, 90);
    expect(team('us2').men.length).toBe(6);
    expect(team('us2').men.filter((m) => m.leads).length).toBe(1);
    expect(rounds()).toBe(before);
    const view = battle.view('allied').own.find((t) => t.id === 'us1')!;
    expect(view.joined).toBe('us2');
    expect(view.soldiers.length).toBe(0);
    expect(battle.order('allied', { type: 'team', teams: ['us2'], order: 'move', path: [{ x: 93, y: 130 }] }).ok).toBe(true);
    run(battle, 150);
    for (const m of team('us2').men) expect(m.y).toBeGreaterThan(105);
  });

  it('they follow when the others have moved on, and the sergeant who is left leads', () => {
    const { battle, b, team, join } = small(3, 4);
    const old = team('us2').men[0]!;
    Object.assign(old, { health: 'down', leads: false });
    b.men.forEach((m) => { m.bleedOut = 0; });
    const chief = team('us1').men.find((m) => m.leads)!;
    battle.order('allied', { type: 'team', teams: ['us2'], order: 'move', path: [{ x: 210, y: 60 }] });
    run(battle, 8);
    expect(join('fast').ok).toBe(true);
    run(battle, 150);
    expect(team('us2').men.filter((m) => m.health === 'fit').length).toBe(6);
    expect(team('us2').centre.x).toBeGreaterThan(195);
    expect(chief.team.id).toBe('us2');
  });

  it('not more than ten, not the command, and nobody who has a mortar to look after', () => {
    expect(small(6, 6).join()).toMatchObject({ ok: false });
    const { battle } = small(3, 3, 'usMortar60');
    expect(battle.order('allied', { type: 'team', teams: ['us2'], order: 'move', targetTeam: 'us1' }).ok).toBe(false);
    expect(battle.order('allied', { type: 'team', teams: ['us3'], order: 'move', targetTeam: 'us1' }).ok).toBe(false);
    // The other way round it is what a crew without helpers hopes for.
    expect(battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', targetTeam: 'us2' }).ok).toBe(true);
  });

  it('after the battle everybody is in his own squad again, with his part of the cartridges', () => {
    const { battle, join } = small(3, 3);
    join();
    run(battle, 90);
    battle.order('allied', { type: 'offerTruce' });
    battle.order('axis', { type: 'answerTruce', accept: true });
    const [first, second] = battle.result()!.teams.allied;
    for (const t of [first!, second!]) {
      expect(t.soldiers.filter((s) => s.health === 'fit').length).toBeGreaterThanOrEqual(3);
      expect(t.ammo['m1']!).toBeGreaterThan(100);
    }
  });
});

it('three who are left over propose it themselves, once, and what they propose can be ordered', () => {
  const { battle, team } = small(3, 5);
  battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 110, y: 60 }] });
  const said: string[] = [];
  run(battle, 260, () => {
    for (const e of battle.events('allied')) {
      if (e.type !== 'shout' || !e.offer) continue;
      said.push(e.text);
      expect(battle.order('allied', e.offer).ok).toBe(true);
    }
  });
  expect(said).toEqual(['Only three of us are left. We could join the rifle team beside us']);
  expect(team('us2').men.length).toBe(8);
});
