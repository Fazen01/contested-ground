import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/shared/index.ts';
import { templates } from '../../src/sim/data/templates.ts';
import { vehicles } from '../../src/sim/data/vehicles.ts';
import { weapons } from '../../src/sim/data/weapons.ts';
import { sim } from '../../src/sim/index.ts';
import { duel, lost, mean, run } from './duel.ts';
import { bocage, field } from './ground.ts';

const seeds = [1, 2, 3, 4, 5, 6];

describe('every army', () => {
  it('has teams whose weapons, ammunition and vehicles exist', () => {
    for (const t of Object.values(templates)) {
      const team = sim.raiseTeam(t.id, t.id, createRng(1));
      for (const m of team.soldiers) {
        expect(weapons[m.weapon], `${t.id} ${m.weapon}`).toBeDefined();
        if (m.sidearm) expect(weapons[m.sidearm]).toBeDefined();
        // Whoever holds a weapon also has something to fire from it. Tank crews share what the tank carries.
        expect(t.carried[m.weapon] ?? 0, `${t.id} ${m.weapon}`).toBeGreaterThan(0);
      }
      for (const id of Object.keys(t.carried)) expect(weapons[id], `${t.id} ${id}`).toBeDefined();
      if (t.vehicle) expect(vehicles[t.vehicle]).toBeDefined();
    }
  });
});

describe('the Soviet side', () => {
  it('submachine gunners lose at a distance and win up close', () => {
    const fight = (gap: number) => mean(seeds.map((s) => {
      const { battle, b } = duel(field({ lines: [bocage('h', 150 + gap), bocage('g', 150)] }), s, [['suSmg', { x: 150, y: 148 }]], [['deRifle', { x: 150, y: 152 + gap }]]);
      battle.order('allied', { type: 'team', teams: ['us1'], order: 'fire', path: [{ x: 150, y: 151 + gap }] });
      battle.order('axis', { type: 'team', teams: ['de1'], order: 'fire', path: [{ x: 150, y: 149 }] });
      run(battle, 90);
      return lost(b, 'axis') - lost(b, 'allied');
    }));
    expect(fight(25)).toBeGreaterThan(fight(130));
  });

  it('an anti-tank rifle does nothing to the front of a Panther and hurts a half-track or the side of a Panzer IV', () => {
    const mm = (d: number) => weapons['ptrd']!.penetration.filter((p) => p.at <= d).pop()!.mm;
    expect(mm(100)).toBeGreaterThan(vehicles['panzer4']!.armour.hullSide.mm);
    expect(mm(100)).toBeLessThan(vehicles['panther']!.armour.hullSide.mm);
    expect(mm(300)).toBeGreaterThan(vehicles['sdkfz251']!.armour.hullFront.mm);
  });

  it('a T-34 stops a Panzer IV that shows its side', () => {
    const hit = [...seeds, 7, 8, 9, 10, 11, 12].filter((s) => {
      const { battle, b } = duel(field(), s, [['suT34', { x: 150, y: 60 }, 0]], [['dePanzer4', { x: 150, y: 260 }, Math.PI / 2]]);
      run(battle, 60);
      return b.vehicles.some((v) => v.def.id === 'panzer4' && v.state !== 'ok');
    }).length;
    expect(hit).toBeGreaterThanOrEqual(3);
  });
});

it('no two men of a company have the same name', () => {
  for (const [template, prefix] of [['usRifle', 'us'], ['deGrenadier', 'de'], ['suRifle', 'su']] as const) {
    let same = 0;
    for (let s = 1; s <= 30; s++) {
      const names = Array.from({ length: 14 }, (_, i) => sim.raiseTeam(template, `${prefix}${i + 1}`, createRng(s * 100 + i)).soldiers.map((m) => m.name)).flat();
      same += names.length - new Set(names).size;
    }
    expect(same / 30, template).toBeLessThan(0.15);
  }
});

it('a crew pushes the light 45 mm gun a long way, and a PaK 40 only to the next bush', () => {
  const said = (tpl: string, metres: number): string => {
    const de = tpl.startsWith('de');
    const { battle } = duel(field({}), 3, [de ? ['suRifle', { x: 290, y: 10 }] : [tpl, { x: 60, y: 40 }]], [de ? [tpl, { x: 60, y: 40 }] : ['deRifle', { x: 290, y: 290 }]], { weather: 'fog' });
    run(battle, 3);
    const r = battle.order(de ? 'axis' : 'allied', { type: 'team', teams: [de ? 'de1' : 'us1'], order: 'move', path: [{ x: 60, y: 40 + metres }] });
    return r.ok ? r.warnings.join() : r.reason;
  };
  expect(said('suGun45', 150)).toContain('They push the gun');
  expect(said('dePak40', 40)).toContain('They push the gun');
  expect(said('dePak40', 150)).toContain('leave the gun behind');
});
