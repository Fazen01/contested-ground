import { describe, expect, it } from 'vitest';
import type { Man } from '../../src/sim/state.ts';
import { fall } from '../../src/sim/fire.ts';
import { hearCry } from '../../src/sim/see.ts';
import { duel, run } from './duel.ts';
import { bocage, field, house } from './ground.ts';

const hurt = (b: Parameters<typeof fall>[0], m: Man): void => {
  m.health = 'down';
  fall(b, m);
  m.bleedOut = b.tick + 3000;
};

describe('the wounded', () => {
  it('a friend helps when it is quiet', () => {
    const { battle, b, team } = duel(field({ lines: [bocage('g', 100), bocage('far', 200)] }), 1, [['usRifle', { x: 150, y: 97 }]], [['deRifle', { x: 20, y: 290 }]]);
    const m = team('us1').men[3]!;
    hurt(b, m);
    run(battle, 60);
    expect(team('us1').men.reduce((a, x) => a + x.helped, 0)).toBe(1);
    expect(m.health).toBe('down');
  });

  it('the medic of the company comes to a wounded man of another team', () => {
    const { battle, b, team } = duel(field({ lines: [bocage('g', 100), bocage('far', 200)] }), 1, [['usCompanyHq', { x: 150, y: 70 }], ['usRifle', { x: 170, y: 97 }]], [['deRifle', { x: 20, y: 290 }]]);
    hurt(b, team('us2').men[3]!);
    run(battle, 80);
    expect(team('us1').men.find((m) => m.rec.role === 'medic')!.helped).toBe(1);
    expect(team('us2').men[3]!.bleedOut).toBe(0);
  });

  it('a team that falls back takes its wounded along', () => {
    const { battle, b, team } = duel(field({ lines: [bocage('g', 100), bocage('far', 200)] }), 1, [['usRifle', { x: 150, y: 97 }]], [['deRifle', { x: 20, y: 290 }]]);
    const m = team('us1').men[3]!;
    hurt(b, m);
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'fallBack', path: [{ x: 150, y: 40 }] });
    run(battle, 120);
    expect(m.y).toBeLessThan(60);
  });
});

it('men who give up are guarded and led away', () => {
  const { battle, team } = duel(field({ lines: [bocage('g', 100), bocage('far', 200)] }), 1, [['usRifle', { x: 150, y: 97 }], ['usBar', { x: 130, y: 97 }]], [['deRifle', { x: 150, y: 112 }], ['deRifle', { x: 20, y: 290 }], ['deRifle', { x: 280, y: 290 }]]);
  for (const m of team('de1').men) {
    m.mood = 'surrendered';
    m.nerve = 0.05;
  }
  run(battle, 150);
  expect(team('de1').men.filter((m) => m.captured).length).toBeGreaterThanOrEqual(4);
  expect(team('us1').men.every((m) => m.guards === null)).toBe(true);
});

it('a team without ammunition takes some from its neighbour', () => {
  const { battle, team } = duel(field({ lines: [bocage('g', 100), bocage('far', 200)] }), 1, [['usRifle', { x: 150, y: 97 }], ['usRifle', { x: 168, y: 97 }]], [['deRifle', { x: 20, y: 290 }]]);
  team('us1').ammo['m1'] = 10;
  run(battle, 40);
  expect(team('us1').ammo['m1']!).toBeGreaterThan(60);
});

it('the same setup and orders give exactly the same battle', () => {
  const play = () => {
    const { battle } = duel(field({ lines: [bocage('h', 200), bocage('g', 100)] }), 5, [['usRifle', { x: 130, y: 98 }], ['usSherman', { x: 160, y: 70 }]], [['deGrenadier', { x: 150, y: 202 }], ['deMortar80', { x: 150, y: 260 }]]);
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'advance', path: [{ x: 150, y: 190 }] });
    battle.order('axis', { type: 'team', teams: ['de2'], order: 'fire', path: [{ x: 140, y: 110 }] });
    run(battle, 80);
    return battle.checksum();
  };
  expect(play()).toBe(play());
});

it('men who fall one after the other at the same window do not lie on top of each other', () => {
  const { b } = duel(field({ buildings: [house('b', 145, 100)] }), 1, [['usRifle', { x: 150, y: 20 }]], [['deRifle', { x: 150, y: 104 }]]);
  const men = b.men.filter((m) => m.side === 'axis').slice(0, 4);
  const window = b.slots.near({ x: 150, y: 101 }, 6).find((s) => s.kind === 'house' && s.floor === 0)!;
  for (const m of men) {
    Object.assign(m, { x: window.x, y: window.y, floor: 0, house: 0, slot: window, inSlot: true, health: 'dead' });
    fall(b, m);
    expect(b.world.houseAt(m.x, m.y)).toBe(0);
  }
  for (const m of men) for (const o of men) if (m !== o) expect(Math.hypot(m.x - o.x, m.y - o.y)).toBeGreaterThan(0.6);
});

it('one empty weapon is no alarm, a team that cannot shoot any more is', () => {
  const { battle, team } = duel(field({ lines: [bocage('h', 200)] }), 1, [['usRifle', { x: 150, y: 120 }]], [['deRifle', { x: 150, y: 202 }]]);
  const t = team('de1');
  const heard: { text: string; importance: number }[] = [];
  const listen = () => {
    for (const e of battle.events('axis')) if (e.type === 'shout' && /ammunition/.test(e.text)) heard.push(e);
  };
  t.ammo['mp40'] = 0;
  for (const m of t.men) if (m.weapon.id === 'mp40') m.mag = 0;
  run(battle, 30, listen);
  expect(heard.every((e) => e.importance === 1)).toBe(true);
  for (const id of Object.keys(t.ammo)) t.ammo[id] = 0;
  for (const m of t.men) m.mag = 0;
  heard.length = 0;
  run(battle, 60, listen);
  expect(heard.filter((e) => e.importance === 3).length).toBe(1);
});

describe('men who cannot take any more', () => {
  it('the leader goes over to a man who is frozen and gets him going again', () => {
    const { battle, b, team } = duel(field({ lines: [bocage('h', 200)] }), 2, [['usRifle', { x: 150, y: 60 }]], [['deRifle', { x: 280, y: 290 }]]);
    const t = team('us1');
    const lead = t.men.find((m) => m.leads)!;
    lead.rec.traits.leadership = 0.7;
    const m = t.men.find((x) => !x.leads)!;
    Object.assign(m, { mood: 'frozen', moodSince: 0, nerve: 0 });
    let nearest = Infinity;
    const heard: string[] = [];
    run(battle, 40, () => {
      if (m.mood === 'frozen') nearest = Math.min(nearest, Math.hypot(m.x - lead.x, m.y - lead.y));
      for (const e of battle.events('allied')) if (e.type === 'shout') heard.push(e.text);
    });
    expect(nearest).toBeLessThan(2);
    expect(m.mood).not.toBe('frozen');
    expect(heard).toContain(`${lead.rec.name} gets ${m.rec.name} going again`);
    expect(b.men.every((x) => !x.helps)).toBe(true);
  });

  it('an officer stops a man who runs past him', () => {
    let stopped = 0;
    for (let s = 1; s <= 16; s++) {
      const { battle, team } = duel(field(), s, [['usRifle', { x: 150, y: 100 }], ['usPlatoonHq', { x: 150, y: 86 }]], [['deRifle', { x: 150, y: 290 }]]);
      const m = team('us1').men.find((x) => !x.leads)!;
      Object.assign(m, { mood: 'fleeing', moodSince: 0, nerve: 0.02 });
      run(battle, 24);
      if (m.mood !== 'fleeing') stopped++;
    }
    // About every second one.
    expect(stopped).toBeGreaterThanOrEqual(5);
  });
});

it('a man hit behind a hedge calls for help, and the other side hears it when it lies close', () => {
  const heard = (y: number) => {
    let n = 0;
    for (let s = 1; s <= 12; s++) {
      const { battle, b, team } = duel(field({ lines: [bocage('h', 200)] }), s, [['usRifle', { x: 150, y: y }]], [['deRifle', { x: 150, y: 206 }]]);
      for (const t of b.teams) t.holdFire = true;
      battle.order('allied', { type: 'team', teams: ['us1'], order: 'ambush', path: [], openFireAt: 5 });
      battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 5 });
      run(battle, 3);
      const m = team('de1').men[1]!;
      m.known = 0;
      hurt(b, m);
      hearCry(b, m, true);
      battle.step();
      if (battle.events('allied').some((e) => e.type === 'shout' && /"Sanitäter!".*north.*We have hit one/.test(e.text))) n++;
    }
    return n;
  };
  expect(heard(150)).toBeGreaterThanOrEqual(3);
  expect(heard(60)).toBe(0);
});

it('when nobody is left of the command, a sergeant takes the platoon after two minutes, and those around him hear orders again', () => {
  const { battle, b, team } = duel(field({ lines: [bocage('g', 100)] }), 2, [['usPlatoonHq', { x: 150, y: 80 }], ['usRifle', { x: 150, y: 97 }], ['usBar', { x: 180, y: 97 }], ['usRifle', { x: 280, y: 20 }]], [['deRifle', { x: 20, y: 290 }], ['deRifle', { x: 280, y: 290 }]]);
  battle.order('axis', { type: 'team', teams: ['de1', 'de2'], order: 'ambush', path: [], openFireAt: 10 });
  run(battle, 5);
  expect(team('us2').inCommand).toBe(true);
  for (const m of team('us1').men) hurt(b, m);
  run(battle, 60);
  expect(team('us2').inCommand).toBe(false);
  let told = '';
  run(battle, 80, () => {
    for (const e of battle.events('allied')) if (e.type === 'shout' && /takes over the platoon/.test(e.text)) told = e.text;
  });
  const now = b.acting.allied!;
  expect(battle.view('allied').own.filter((t) => t.acting).map((t) => t.id)).toEqual([now.id]);
  expect(told).toContain(now.men.find((m) => m.leads)!.rec.name);
  expect(['us2', 'us3']).toContain(now.id);
  expect(team('us2').inCommand && team('us3').inCommand).toBe(true);
  // The team at the other end of the field is too far away for him.
  expect(team('us4').inCommand).toBe(false);
});

it('one sees who bleeds and how badly, until somebody has helped him', () => {
  const { battle, b, team } = duel(field(), 3, [['usRifle', { x: 150, y: 60 }]], [['deRifle', { x: 20, y: 292 }]]);
  const [, bad, slow, light] = team('us1').men;
  const seen = (m: typeof bad) => battle.view('allied').own[0]!.soldiers.find((s) => s.id === m!.rec.id)!.bleeding;
  const before = battle.checksum();
  expect(team('us1').men.map(seen)).toEqual([undefined, undefined, undefined, undefined, undefined, undefined]);
  Object.assign(bad!, { health: 'down', hurt: true, bleedOut: b.tick + 5000 });
  Object.assign(slow!, { health: 'down', hurt: true, bleedOut: -1 });
  Object.assign(light!, { health: 'wounded', hurt: true });
  light!.book.hit = { tick: b.tick, shots: 0, under: 0 };
  expect([bad, slow, light].map(seen)).toEqual(['bad', 'slow', 'slow']);
  expect(battle.checksum()).toBe(before);
  run(battle, 100);
  // Two of them were looked after, and the third has tied himself up.
  expect([bad, slow, light].map(seen)).toEqual([undefined, undefined, undefined]);
});

it('when the team falls back somebody runs over to the wounded man and carries him, and nobody jumps through the air', () => {
  let carried = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const { battle, b, team } = duel(field({ lines: [bocage('h', 150)] }), seed, [['usRifle', { x: 150, y: 146 }]], [['deRifle', { x: 20, y: 290 }]]);
    battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 5 });
    run(battle, 5);
    const t = team('us1');
    const w = t.men[4]!;
    w.health = 'down';
    fall(b, w);
    w.bleedOut = -1;
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'fallBack', path: [{ x: 150, y: 80 }] });
    const from = { x: w.x, y: w.y };
    let jump = 0;
    const was = new Map(t.men.map((m) => [m, { x: m.x, y: m.y }]));
    run(battle, 120, () => {
      for (const m of t.men) {
        const p = was.get(m)!;
        // The wounded man is lifted onto somebody's back, that is a step or two.
        if (m !== w) jump = Math.max(jump, Math.hypot(m.x - p.x, m.y - p.y));
        Object.assign(p, { x: m.x, y: m.y });
      }
    });
    expect(jump, `seed ${seed}`).toBeLessThan(2.6);
    if (Math.hypot(w.x - from.x, w.y - from.y) > 30) carried++;
  }
  expect(carried).toBeGreaterThanOrEqual(3);
});
