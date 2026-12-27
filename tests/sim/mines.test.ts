import { describe, expect, it } from 'vitest';
import { duel, run } from './duel.ts';
import { bocage, field } from './ground.ts';

/** Two hedges with gates, the Germans behind the northern one with prepared positions. */
const gates = () => field({
  lines: [bocage('n', 200, 0, 300, [{ from: 148, to: 152, kind: 'gate' }]), bocage('m', 140, 0, 300, [{ from: 98, to: 102, kind: 'gate' }, { from: 198, to: 202, kind: 'gate' }]), bocage('s', 60)],
});
const start = (digIn: number, us: string, seed = 1, de = [{ x: 150, y: 206 }, { x: 110, y: 206 }]) =>
  duel(gates(), seed, [[us, { x: 100, y: 58 }], ['usRifle', { x: 200, y: 58 }]], de.map((at) => ['deRifle', at]), { digIn, ownZones: true });

describe('mines', () => {
  it('only prepared positions have them, in front of the line, and the attacker does not see them', () => {
    expect(start(0.3, 'usRifle').b.mines).toHaveLength(0);
    const { battle, b } = start(0.9, 'usRifle');
    expect(b.mines.length).toBeGreaterThan(0);
    for (const m of b.mines) {
      expect(m.y).toBeLessThan(200);
      expect(m.y).toBeGreaterThan(100);
    }
    expect(battle.view('axis').mines).toHaveLength(b.mines.length);
    expect(battle.view('allied').mines).toHaveLength(0);
  });

  it('a team that goes through a mined gate learns it the hard way and then takes another way', () => {
    let hurt = 0;
    let found = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]) {
      const { battle, b, team } = start(0, 'usRifle', seed);
      b.mines.push({ side: 'axis', x: 100, y: 140, r: 2.7, left: 6, found: false });
      battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 100, y: 160 }] });
      run(battle, 170);
      if (b.mines[0]?.found) found++;
      if (team('us1').men.some((m) => m.health !== 'fit')) hurt++;
      const way = battle.route('us1', 'move', [{ x: 100, y: 175 }])?.points;
      if (b.mines[0]?.found && way && team('us1').centre.y < 135) expect(way.some((p) => Math.hypot(p.x - 100, p.y - 140) < 2)).toBe(false);
    }
    expect(found).toBeGreaterThanOrEqual(8);
    expect(hurt).toBeGreaterThanOrEqual(8);
  });

  it('engineers find them first and take them out, as long as nobody shoots', () => {
    let safe = 0;
    for (const seed of [1, 2, 3, 4]) {
      const { battle, b, team } = start(0, 'usEngineer', seed, [{ x: 15, y: 288 }, { x: 285, y: 288 }]);
      b.mines.push({ side: 'axis', x: 100, y: 140, r: 2.7, left: 6, found: false });
      battle.order('allied', { type: 'team', teams: ['us1'], order: 'sneak', path: [{ x: 100, y: 129 }] });
      run(battle, 330);
      if (!b.mines.length && team('us1').men.every((m) => m.health === 'fit')) safe++;
    }
    expect(safe).toBeGreaterThanOrEqual(3);
  });

  it('engineers who have joined the riflemen have not forgotten it', () => {
    const { battle, b, team } = start(0, 'usEngineer', 2, [{ x: 15, y: 288 }, { x: 285, y: 288 }]);
    b.mines.push({ side: 'axis', x: 198, y: 140, r: 2.7, left: 6, found: false });
    for (const m of team('us2').men.splice(4)) b.men.splice(b.men.indexOf(m), 1);
    expect(battle.order('allied', { type: 'team', teams: ['us1'], order: 'fast', targetTeam: 'us2' }).ok).toBe(true);
    run(battle, 60);
    expect(team('us2').men.length).toBe(9);
    battle.order('allied', { type: 'team', teams: ['us2'], order: 'sneak', path: [{ x: 198, y: 129 }] });
    run(battle, 330);
    expect(b.mines.length).toBe(0);
  });
});
