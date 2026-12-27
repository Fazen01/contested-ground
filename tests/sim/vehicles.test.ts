import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../../src/shared/index.ts';
import { vehicles } from '../../src/sim/data/vehicles.ts';
import { weapons } from '../../src/sim/data/weapons.ts';
import { sim } from '../../src/sim/index.ts';
import { bail, ownInDanger, strikeVehicle } from '../../src/sim/vehicles.ts';
import { friendOnLine } from '../../src/sim/fire.ts';
import { note } from '../../src/sim/see.ts';
import { done, duel, lost, mean, run, until } from './duel.ts';
import { bocage, field, house, line } from './ground.ts';

describe('driving', () => {
  it('two tanks that meet in a lane: one pulls into a gate and lets the other pass', () => {
    const lane = field({ lines: [bocage('n', 104, 0, 300, [{ from: 175, to: 180, kind: 'gate' }]), bocage('s', 96)], surface: (_x, y) => (y > 96 && y < 104 ? 'dirtRoad' : 'grass') });
    const { battle, b } = duel(lane, 1, [['usSherman', { x: 40, y: 100 }], ['usStuart', { x: 250, y: 100 }], ['usRifle', { x: 20, y: 20 }]], [['deRifle', { x: 280, y: 280 }]]);
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 290, y: 100 }] });
    battle.order('allied', { type: 'team', teams: ['us2'], order: 'move', path: [{ x: 10, y: 100 }] });
    const [p, q] = b.vehicles as [typeof b.vehicles[0], typeof b.vehicles[0]];
    let nearest = Infinity;
    run(battle, 400, () => {
      nearest = Math.min(nearest, Math.hypot(p.x - q.x, p.y - q.y));
    });
    expect(nearest).toBeGreaterThan(2.4);
    expect(p.x).toBeGreaterThan(280);
    expect(q.x).toBeLessThan(20);
  });

  it('on an advance it stops, shoots and rolls on, and keeps shells for later', () => {
    let far = 0;
    for (let s = 1; s <= 4; s++) {
      const map = field({ lines: [bocage('h', 260)] });
      const { battle, b, team } = duel(map, s, [['usSherman', { x: 150, y: 40 }], ['usRifle', { x: 170, y: 30 }]], [['deGrenadier', { x: 150, y: 262 }]], { digIn: 0.8 });
      const start = team('us1').ammo['m3_75'] ?? 0;
      battle.order('allied', { type: 'team', teams: ['us1', 'us2'], order: 'advance', path: [{ x: 150, y: 170 }] });
      run(battle, 270);
      if (b.vehicles[0]!.y > 100) far++;
      // It would take 90 shells to fire all the time.
      expect((team('us1').ammo['m3_75'] ?? 0)).toBeGreaterThan(start * 0.3);
    }
    expect(far).toBeGreaterThanOrEqual(3);
  });

  it('a tank pushes through a garden wall, only the dozer goes through a bank', () => {
    for (const [kind, template, through] of [['stoneWall', 'usSherman', true], ['bocage', 'usSherman', false], ['bocage', 'usShermanDozer', true]] as const) {
      const map = field({ lines: [line('x', kind, [{ x: 0, y: 100 }, { x: 300, y: 100 }], kind === 'bocage' ? 3 : 0.5, kind === 'bocage' ? 3 : 1.2)] });
      const { battle, b } = duel(map, 1, [[template, { x: 150, y: 70 }], ['usRifle', { x: 20, y: 20 }]], [['deRifle', { x: 280, y: 280 }]]);
      const r = battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 130 }] });
      run(battle, 90);
      expect(b.vehicles[0]!.y > 120, `${template} and ${kind}: ${JSON.stringify(r)}`).toBe(through);
      if (through) expect(b.world.newGaps.length).toBeGreaterThan(0);
    }
  });
});

describe('armour', () => {
  const holes = (gun: string, target: string, side: number, d: number): number => {
    let through = 0;
    const { b } = duel(field(), 1, [], [[target, { x: 150, y: 150 }]]);
    const v = b.vehicles[0]!;
    for (let s = 1; s <= 40; s++) {
      Object.assign(v, { heading: 0, turret: 0, state: 'ok' });
      for (const m of v.team.men) Object.assign(m, { inside: true, health: 'fit', nerve: 0.8 });
      b.log = [];
      strikeVehicle(b, v, null, weapons[gun]!, Math.PI + side, d, 0.5);
      if (b.log.some((x) => x.e.type === 'vehicleHit' && (x.e.result === 'penetrate' || x.e.result === 'burn'))) through++;
    }
    return through / 40;
  };
  it('a Sherman cannot get through the front of a Panther, but through its side', () => {
    expect(vehicles['panther']!.armour.hullFront.mm).toBe(80);
    expect(holes('m3_75', 'dePanther', 0, 400)).toBe(0);
    expect(holes('m3_75', 'dePanther', Math.PI / 2, 400)).toBeGreaterThan(0.8);
  });
  it('a Panther gets through a Sherman from any side', () => {
    expect(holes('kwk42', 'usSherman', 0, 600)).toBeGreaterThan(0.9);
  });
  it('a bazooka works from the side of a Panther, not from the front', () => {
    expect(holes('bazooka', 'dePanther', 0, 60)).toBeLessThan(0.1);
    expect(holes('bazooka', 'dePanther', Math.PI / 2, 60)).toBeGreaterThan(0.6);
  });
});

describe('tanks and infantry', () => {
  it('a tank alone against a hedge with a bazooka team loses more often than it wins', () => {
    let killed = 0;
    for (let s = 1; s <= 12; s++) {
      const { battle, b } = duel(field({ lines: [bocage('h', 150)] }), s, [['usBazooka', { x: 150, y: 148 }], ['usRifle', { x: 170, y: 148 }]], [['dePanzer4', { x: 90, y: 230 }]], { attacker: 'axis' });
      battle.order('allied', { type: 'team', teams: ['us1', 'us2'], order: 'ambush', openFireAt: 70 });
      battle.order('axis', { type: 'team', teams: ['de1'], order: 'move', path: [{ x: 220, y: 175 }] });
      run(battle, 120);
      if (b.vehicles[0]!.state !== 'ok') killed++;
    }
    expect(killed).toBeGreaterThanOrEqual(6);
  });

  it('a tank helps infantry to take a hedge that they could not take alone', () => {
    const attack = (s: number, tank: boolean) => {
      const map = field({ lines: [bocage('h', 200), bocage('g', 100, 0, 300, [{ from: 146, to: 152, kind: 'gate' }])] });
      const { battle, b, team } = duel(map, s, [['usRifle', { x: 130, y: 97 }], ['usBar', { x: 170, y: 97 }], ...(tank ? [['usSherman', { x: 149, y: 85 }] as [string, Vec2]] : [['usRifle', { x: 149, y: 90 }] as [string, Vec2]])], [['deGrenadier', { x: 150, y: 202 }]]);
      if (tank) battle.order('allied', { type: 'team', teams: ['us3'], order: 'advance', path: [{ x: 149, y: 130 }] });
      battle.order('allied', { type: 'team', teams: ['us1'], order: 'fire', path: [{ x: 150, y: 201 }] });
      run(battle, 90);
      battle.order('allied', { type: 'team', teams: ['us1', 'us2'], order: 'assault', path: [{ x: 150, y: 202 }] });
      until(battle, 150, () => done(team('us1')) && done(team('us2')));
      return { ours: lost(b, 'allied'), theirs: lost(b, 'axis') };
    };
    let with0 = 0;
    let without = 0;
    for (let s = 1; s <= 6; s++) {
      with0 += attack(s, true).ours;
      without += attack(s, false).ours;
    }
    expect(with0).toBeLessThan(without * 0.75);
  }, 20000);
});

it('every team type can take the field', () => {
  for (const t of Object.values(sim.templates)) {
    const us = t.nation === 'us';
    const { battle } = duel(field({ lines: [bocage('h', 150)] }), 1, us ? [[t.id, { x: 150, y: 100 }]] : [], us ? [] : [[t.id, { x: 150, y: 100 }]]);
    run(battle, 5);
    expect(battle.view(us ? 'allied' : 'axis').own[0]!.soldiers.length).toBe(t.crew.length);
  }
});

it('a gun crew that has to run leaves the gun, and takes it again when it comes back', () => {
  const { battle, team } = duel(field({ lines: [bocage('h', 150)] }), 1, [], [['dePak40', { x: 150, y: 152 }]]);
  const gun = () => team('de1').men.some((m) => m.weapon.kind === 'atGun');
  const b = battle.state;
  const go = (y: number): void => {
    battle.order('axis', { type: 'team', teams: ['de1'], order: 'fast', path: [{ x: 150, y }] });
    for (let i = 0; i < 700; i++) {
      b.result = null;
      battle.step();
    }
  };
  expect(gun()).toBe(true);
  go(230);
  expect(gun()).toBe(false);
  go(153);
  expect(gun()).toBe(true);
});

describe('own men', () => {
  it('a tank does not fire through the tank in front of it or into its own men, it fires beside them', () => {
    const map = field({ lines: [bocage('n', 200)] });
    let shells = 0;
    let hurt = 0;
    for (const seed of [1, 2, 3]) {
      const { battle, b } = duel(map, seed, [['usSherman', { x: 150, y: 60 }], ['usSherman', { x: 150, y: 76 }], ['usRifle', { x: 150, y: 188 }]], [['deRifle', { x: 20, y: 280 }]]);
      battle.order('allied', { type: 'team', teams: ['us1'], order: 'fire', path: [{ x: 150, y: 199 }] });
      const before = b.teams[0]!.ammo['m3_75']!;
      run(battle, 90);
      shells += before - b.teams[0]!.ammo['m3_75']!;
      hurt += b.men.filter((m) => m.side === 'allied' && m.health !== 'fit' && ['m3_75', 'm1919tank'].includes(m.lastCause)).length;
      expect(b.vehicles[1]!.state).toBe('ok');
    }
    expect(hurt).toBeLessThan(2);
    expect(shells).toBeGreaterThan(5);
  });
});

it('nobody fires through one of his own tanks, whichever way it stands', () => {
  const { b, team } = duel(field({}), 1, [['usMg', { x: 150, y: 60 }], ['usSherman', { x: 150, y: 80 }]], [['deRifle', { x: 150, y: 290 }]]);
  const m = team('us1').men[0]!;
  const v = b.vehicles[0]!;
  const { length, width } = v.def.size;
  const corner = (turn: number) => (length * Math.abs(Math.sin(turn)) + width * Math.abs(Math.cos(turn))) / 2;
  for (let turn = 0; turn < 3.1; turn += 0.2) {
    v.heading = turn;
    // Past the corner that sticks out furthest to the right.
    for (const [side, blocked] of [[corner(turn) - 0.1, true], [corner(turn) + 1.6, false]] as const) {
      expect(friendOnLine(b, 'allied', v.x + side, v.y - 20, 1, v.x + side, v.y + 100, 1, 0.026, m, null, 5), `${turn.toFixed(1)} ${side.toFixed(1)}`).toBe(blocked);
    }
  }
});

it('a gun crew does not shell a yard where its own wounded lie, nor its own men on a crest just below the line, unless it is told to', () => {
  // A low rise half way: a shell for the hedge behind it passes a hand above the grass.
  const { battle, b, team } = duel(field({ hill: (_, y) => Math.max(0, 0.75 - Math.abs(y - 120) / 40) }), 3, [['usAt57', { x: 150, y: 60 }], ['usRifle', { x: 40, y: 20 }]], [['deRifle', { x: 150, y: 190 }]]);
  const gunner = team('us1').men[0]!;
  const [hit, other] = team('us2').men;
  const danger = () => ownInDanger(b, 'allied', { x: 150, y: 60, z: 1.05, house: -1 }, { x: 150, y: 190, z: 0.7 }, 13, null, null, gunner);
  expect(danger()).toBe(false);
  Object.assign(hit!, { health: 'down', x: 153, y: 187, way: [] });
  expect(danger()).toBe(true);
  battle.order('allied', { type: 'team', teams: ['us1'], order: 'fire', path: [{ x: 150, y: 190 }] });
  expect(danger()).toBe(false);
  Object.assign(other!, { x: 155, y: 121, z: 0.7, pose: 'prone', up: false, way: [] });
  expect(danger()).toBe(true);
});

it('a tank whose hatches are shut hardly sees who comes from behind, bullets shut them, and a sniper waits for the head', () => {
  // How far off a squad that walks up from behind is noticed.
  const noticed = (shut: boolean): number => mean([1, 2, 3, 4, 5, 6].map((s) => {
    const { battle, b, team } = duel(field({ lines: [bocage('w', 270)] }), s, [['usRifle', { x: 150, y: 30 }]], [['dePanzer4', { x: 150, y: 210 }, 0], ['deRifle', { x: 5, y: 295 }]]);
    battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 5, facing: 0 });
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 205 }] });
    let at = 0;
    run(battle, 170, () => {
      team('de1').lastFire = shut ? b.tick : -9999;
      team('us1').holdFire = true;
      if (!at && b.known.axis.some((k) => k.team.id === 'us1' && (k.level === 'seen' || k.level === 'identified'))) at = 210 - Math.max(...team('us1').men.map((m) => m.y));
    });
    return at;
  }));
  expect(noticed(false)).toBeGreaterThan(90);
  expect(noticed(true)).toBeLessThan(50);

  const words: string[] = [];
  let shot = 0;
  for (let s = 1; s <= 8; s++) {
    const { battle, b, team } = duel(field({ lines: [bocage('g', 100)] }), s, [['usSniper', { x: 150, y: 98 }]], [['dePanzer4', { x: 150, y: 210 }, Math.PI], ['deRifle', { x: 5, y: 295 }]]);
    expect(battle.view('axis').own[0]!.vehicle?.open).toBe(true);
    run(battle, 60, () => { for (const e of battle.events()) if (e.type === 'shout') words.push(e.text); });
    if (team('de1').men.some((m) => m.rec.role === 'vehicleCommander' && m.health !== 'fit')) shot++;
    expect(b.vehicles[0]!.state).toBe('ok');
  }
  expect(words.join()).toMatch(/They have shut the hatches|We have hit the one who looked out/);
  expect(shot).toBeGreaterThan(0);
  expect(shot).toBeLessThan(8);
});

it('a tank that burns is no enemy any more, and nobody reports it again', () => {
  const { battle, b, team } = duel(field({}), 3, [['usRifle', { x: 150, y: 60 }]], [['dePanzer4', { x: 150, y: 220 }, Math.PI]]);
  battle.order('allied', { type: 'team', teams: ['us1'], order: 'hold', path: [], openFireAt: 20 });
  const tanks = (): string[] => battle.view('allied').contacts.filter((c) => c.guess === 'tank' || c.guess === 'vehicle').map((c) => c.id);
  until(battle, 40, () => tanks().length > 0);
  const known = tanks();
  expect(known.length).toBe(1);
  bail(b, team('de1').vehicle!, 'burning');
  run(battle, 8);
  expect(tanks()).toEqual([]);
  let again = 0;
  run(battle, 60, (tick) => {
    if (tick % 10 === 0) again += tanks().length;
  });
  expect(again).toBe(0);
});

it('an order to a tank says when the way leads through the sights of a gun they know of', () => {
  const ask = (x: number): string => {
    const { battle, b, team } = duel(field({ lines: [bocage('h', 150, 0, 140)] }), 2, [['usSherman', { x: 60, y: 40 }], ['usRifle', { x: 70, y: 40 }]], [['dePak40', { x: 60, y: 260 }, Math.PI]]);
    battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 20 });
    run(battle, 2);
    note(b, 'allied', team('de1'), 60, 260, 6, 'identified', true);
    const r = battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x, y: 60 }] });
    return r.ok ? r.warnings.join('; ') : r.reason;
  };
  // Behind the bank nobody sees it. Beside the end of the bank the gun looks right along the field.
  expect(ask(30)).not.toMatch(/sights/);
  expect(ask(260)).toMatch(/sights of a gun/);
});

it('an assault gun that looks north turns to what it is told to shoot at in the east, and back again when that is over', () => {
  const { battle, b, team } = duel(field({}), 2, [['usRifle', { x: 40, y: 290 }]], [['deStug3', { x: 150, y: 60 }], ['deRifle', { x: 150, y: 50 }]]);
  const v = b.vehicles[0]!;
  battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 60, facing: 0 });
  run(battle, 20);
  const shells = team('de1').ammo['kwk40']!;
  battle.order('axis', { type: 'team', teams: ['de1'], order: 'fire', path: [{ x: 260, y: 70 }], facing: 0 });
  run(battle, 40);
  expect(shells - team('de1').ammo['kwk40']!).toBeGreaterThan(2);
  battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 60, facing: 0 });
  run(battle, 25);
  expect(Math.abs(Math.sin(v.heading))).toBeLessThan(0.1);
});

it('a tank that is told to fire past the corner of a house drives a few metres until it can, and says so', () => {
  const map = field({ buildings: [house('h', 145, 86)] });
  const { battle, b, team } = duel(map, 2, [['usSherman', { x: 150, y: 70 }], ['usRifle', { x: 130, y: 40 }]], [['deRifle', { x: 20, y: 290 }]]);
  const before = team('us1').ammo['m3_75']!;
  const reply = battle.order('allied', { type: 'team', teams: ['us1'], order: 'fire', path: [{ x: 150, y: 200 }] });
  expect(reply.ok && reply.warnings.join(' ')).toMatch(/drives to a better spot/);
  run(battle, 60);
  expect(before - team('us1').ammo['m3_75']!).toBeGreaterThan(1);
  expect(Math.hypot(b.vehicles[0]!.x - 150, b.vehicles[0]!.y - 70)).toBeLessThan(40);
});

it('nobody fires a shell past a tree when his own men lie under it', () => {
  // The straight line passes 40 cm beside the trunk. A shell of a tank strays about as much.
  const { b, team } = duel(field({ trees: [{ at: { x: 150.6, y: 160 }, kind: 'oak', crown: 4, height: 12 }] }), 1, [['usRifle', { x: 150, y: 158 }], ['usSherman', { x: 150, y: 60 }]], [['deRifle', { x: 150, y: 290 }]]);
  const gun = { x: 150, y: 60, z: 2, house: -1 };
  const danger = () => ownInDanger(b, 'allied', gun, { x: 150, y: 240, z: 2 }, 13, b.vehicles[0]!);
  // Flat on the ground, lower than any bullet passes.
  for (const m of team('us1').men) Object.assign(m, { x: m.x, y: 158, pose: 'prone', up: false });
  expect(danger()).toBe(true);
  for (const m of team('us1').men) Object.assign(m, { y: 120 });
  expect(danger()).toBe(false);
});
