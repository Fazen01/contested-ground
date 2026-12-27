import { describe, expect, it } from 'vitest';
import { burst } from '../../src/sim/fire.ts';
import { sim } from '../../src/sim/index.ts';
import { takeCover } from '../../src/sim/men.ts';
import { duel, lost, mean, run, until } from './duel.ts';
import { bocage, field, house, line } from './ground.ts';

/** What men do by themselves, and what shells and charges do to them. */
const seeds = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);
const twoHedges = () => field({ lines: [bocage('h', 200), bocage('g', 100)] });

describe('sensible men', () => {
  it('an ambush waits until the enemy is close', () => {
    for (const s of seeds(5)) {
      const { battle, b, team } = duel(field({ lines: [bocage('h', 200)] }), s, [['usRifle', { x: 150, y: 40 }]], [['deGrenadier', { x: 150, y: 202 }]]);
      battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', openFireAt: 60 });
      battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 190 }] });
      let first = 0;
      run(battle, 200, () => {
        if (!first && team('de1').lastFired > 0) first = Math.min(...b.men.filter((m) => m.side === 'allied').map((m) => Math.hypot(m.x - 150, m.y - 202)));
      });
      expect(first).toBeGreaterThan(20);
      expect(first).toBeLessThan(75);
    }
  });

  it('somebody takes over the machine gun when the gunner falls', () => {
    const { battle, team } = duel(field({ lines: [bocage('h', 200)] }), 3, [['usRifle', { x: 150, y: 40 }]], [['deGrenadier', { x: 150, y: 202 }]]);
    const t = team('de1');
    const gunner = t.men.find((m) => m.weapon.kind === 'lmg')!;
    gunner.health = 'down';
    run(battle, 25);
    expect(t.men.some((m) => m !== gunner && m.weapon.kind === 'lmg')).toBe(true);
  });

  it('refuses to walk in front of a firing machine gun and says why', () => {
    const { battle } = duel(field({ lines: [bocage('h', 200), bocage('g', 60)] }), 2, [['usRifle', { x: 150, y: 58 }]], [['deGrenadier', { x: 150, y: 202 }], ['deHmg', { x: 170, y: 202 }]]);
    battle.order('axis', { type: 'team', teams: ['de1', 'de2'], order: 'fire', path: [{ x: 150, y: 59 }] });
    run(battle, 25);
    const r = battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 190 }] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/exposed|smoke|fire/i);
  });

  it('uses the windows of a house, on both floors, and nobody stands in the door', () => {
    const { b } = duel(field({ buildings: [house('b', 145, 150)] }), 1, [['usRifle', { x: 150, y: 20 }]], [['deGrenadier', { x: 150, y: 154 }]]);
    const de = b.men.filter((m) => m.side === 'axis');
    expect(de.filter((m) => m.house === 0 && m.inSlot).length).toBeGreaterThanOrEqual(3);
    expect(new Set(de.filter((m) => m.house === 0).map((m) => m.floor)).size).toBe(2);
    expect(de.every((m) => Math.hypot(m.x - 150, m.y - 150) > 0.7)).toBe(true);
  });

  it('keeps more than a metre between men', () => {
    const { battle, b } = duel(twoHedges(), 4, [['usRifle', { x: 150, y: 30 }], ['usBar', { x: 170, y: 30 }]], [['deRifle', { x: 280, y: 290 }]]);
    battle.order('allied', { type: 'team', teams: ['us1', 'us2'], order: 'move', path: [{ x: 150, y: 97 }] });
    run(battle, 120);
    const men = b.men.filter((m) => m.side === 'allied');
    for (const m of men) for (const o of men) if (m !== o) expect(Math.hypot(m.x - o.x, m.y - o.y)).toBeGreaterThan(1);
  });
});

describe('shells and charges', () => {
  it('a squad on the move spreads out, also in a narrow lane', () => {
    const lane = field({ lines: [bocage('a', 60, 0, 280), bocage('b', 67, 0, 280), bocage('c', 270)] });
    for (const [map, from, to] of [[field({ lines: [bocage('c', 270)] }), { x: 60, y: 62 }, { x: 200, y: 62 }], [lane, { x: 20, y: 63.5 }, { x: 160, y: 63.5 }]] as const) {
      const { battle, team } = duel(map, 5, [['deGrenadier', from]], [['usRifle', { x: 280, y: 290 }]]);
      const men = team('us1').men;
      battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [to] });
      const gaps: number[] = [];
      run(battle, 120, (t) => {
        if (t < 750 || t % 10) return;
        for (const m of men) if (m.way.length) gaps.push(Math.min(...men.filter((o) => o !== m).map((o) => Math.hypot(o.x - m.x, o.y - m.y))));
      });
      expect(mean(gaps)).toBeGreaterThan(3.2);
      expect(gaps.filter((d) => d < 1.5).length / gaps.length).toBeLessThan(0.1);
    }
  });

  it('four teams on one way are hardly slower than one', () => {
    const time = (count: number) => {
      const ids = ['us1', 'us2', 'us3', 'us4'].slice(0, count);
      const { battle, team } = duel(field({ lines: [bocage('c', 270)] }), 3, ids.map((_, i) => ['usRifle', { x: 151, y: 60 - i * 9 }]), [['usRifle', { x: 280, y: 290 }]]);
      battle.order('allied', { type: 'team', teams: ids, order: 'move', path: [{ x: 151, y: 190 }] });
      let first = 0;
      run(battle, 200, (t) => {
        if (!first && ids.some((id) => team(id).centre.y > 170)) first = t;
      });
      return first;
    };
    const alone = time(1);
    expect(alone).toBeGreaterThan(0);
    expect(time(4)).toBeGreaterThan(0);
    expect(time(4)).toBeLessThan(alone * 1.35);
  });

  it('a mortar with a spotter gets closer with every shell, without one it does not', () => {
    const error = (seen: boolean) => mean(seeds(6).map((s) => {
      const map = field({ lines: [bocage('h', 200), bocage('g', 100)] });
      const { battle } = duel(map, s, [['usMortar60', { x: 150, y: 20 }], ['usPlatoonHq', seen ? { x: 150, y: 98 } : { x: 20, y: 10 }]], [['deRifle', { x: 280, y: 290 }]]);
      const r = battle.order('allied', { type: 'team', teams: ['us1'], order: 'fire', path: [{ x: 150, y: 196 }] });
      expect(r.ok).toBe(true);
      const hits: number[] = [];
      run(battle, 200);
      for (const e of battle.events()) if (e.type === 'explosion') hits.push(Math.hypot(e.at.x - 150, e.at.y - 196));
      expect(hits.length).toBeGreaterThan(6);
      return mean(hits.slice(-6));
    }));
    expect(error(true)).toBeLessThan(14);
    expect(error(false)).toBeGreaterThan(20);
  });

  it('a mortar lays smoke, and waits for its signal or its turn', () => {
    const { battle, team } = duel(field({ lines: [bocage('h', 260)] }), 3, [['usMortar60', { x: 150, y: 30 }]], [['deRifle', { x: 20, y: 290 }]]);
    const smoke = (more: object) => battle.order('allied', { type: 'team', teams: ['us1'], order: 'smoke', path: [{ x: 150, y: 170 }], ...more });
    expect(smoke({ signal: 1 }).ok).toBe(true);
    run(battle, 40);
    expect(team('us1').men.reduce((n, m) => n + m.shots, 0)).toBe(0);
    expect(battle.view('allied').own[0]!.waitsFor).toBe(1);
    battle.order('allied', { type: 'signal', signal: 1 });
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'fire', path: [{ x: 150, y: 200 }], queue: true });
    run(battle, 120);
    expect(battle.events().filter((e) => e.type === 'smoke').length).toBeGreaterThan(3);
    run(battle, 60);
    expect(team('us1').men.reduce((n, m) => n + m.shots, 0)).toBeGreaterThan(8);
  });

  it('artillery needs eyes on the target, or an officer who shoots by the map and says how far off it may land', () => {
    let hit = 0;
    for (const s of seeds(3)) {
      const support = [{ id: 'bty', kind: 'howitzerBattery' as const, missions: 1, delaySeconds: 60 }, { id: 'map', kind: 'howitzerBattery' as const, missions: 1, delaySeconds: 60 }];
      const { battle, b } = duel(field({ lines: [bocage('h', 200), bocage('g', 100)] }), s, [['usPlatoonHq', { x: 150, y: 98 }], ['usRifle', { x: 180, y: 98 }], ['usBar', { x: 120, y: 98 }]], [['deRifle', { x: 150, y: 202 }], ['deRifle', { x: 20, y: 290 }], ['deRifle', { x: 280, y: 290 }]], { support });
      const unseen = { type: 'support', at: { x: 150, y: 230 }, radius: 30 } as const;
      expect(battle.order('allied', { ...unseen, asset: 'bty', spotter: 'us2' }).ok).toBe(false);
      const byMap = battle.order('allied', { ...unseen, asset: 'map', spotter: 'us1' });
      expect(byMap.ok && byMap.warnings.some((w) => w.includes('by the map'))).toBe(true);
      expect(battle.order('allied', { type: 'support', asset: 'bty', at: { x: 150, y: 190 }, spotter: 'us1', radius: 30 }).ok).toBe(true);
      run(battle, 180);
      expect(battle.events().filter((e) => e.type === 'explosion').length).toBeGreaterThan(12);
      hit += lost(b, 'axis');
    }
    expect(hit).toBeGreaterThan(1);
  });

  it('engineers blow a gap that other men then use', () => {
    const { battle, b } = duel(field({ lines: [bocage('g', 100)] }), 1, [['usEngineer', { x: 150, y: 70 }]], [['deRifle', { x: 20, y: 290 }]]);
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'assault', path: [{ x: 150, y: 100 }] });
    run(battle, 90);
    expect(b.world.newGaps.length).toBe(1);
    expect(lost(b, 'allied')).toBe(0);
    const way = b.nav.find({ x: 150, y: 90 }, { x: 150, y: 110 })!;
    expect(way.seconds).toBeLessThan(30);
  });

  it('engineers open the wall of a house, and men go in through the hole', () => {
    // The only door is on the south side. They come from the north.
    const { battle, b } = duel(field({ buildings: [house('b', 145, 100)] }), 1, [['usEngineer', { x: 150, y: 135 }]], [['deRifle', { x: 20, y: 20 }]]);
    const before = b.nav.find({ x: 150, y: 120 }, { x: 150, y: 104 })!.seconds;
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'assault', path: [{ x: 150, y: 108 }] });
    run(battle, 90);
    expect(b.scars.buildings[0]?.breaches?.length).toBe(1);
    expect(b.nav.find({ x: 150, y: 120 }, { x: 150, y: 104 })!.seconds).toBeLessThan(before * 0.75);
  });

  it('smoke hides men from the gun', () => {
    const seen = (smoke: boolean) => mean(seeds(4).map((s) => {
      const { battle, b } = duel(field({ lines: [bocage('h', 200)] }), s, [['usRifle', { x: 150, y: 60 }]], [['deGrenadier', { x: 150, y: 202 }]]);
      if (smoke) for (let x = 90; x <= 210; x += 8) b.shells.push({ tick: 1, x, y: 150, up: 0, radius: 0, fragments: 0, size: 'mortar', smoke: 1, by: null, side: 'allied', weapon: '', pen: 0 });
      battle.order('allied', { type: 'team', teams: ['us1'], order: 'fast', path: [{ x: 150, y: 135 }] });
      b.wind = { x: 0.2, y: 0 };
      let ticks = 0;
      run(battle, 30, () => {
        ticks += b.men.filter((m) => m.side === 'allied' && m.known >= 1 && b.tick - m.knownAt < 20).length;
      });
      return ticks;
    }));
    expect(seen(true)).toBeLessThan(seen(false) * 0.5);
  });
});

describe('walking together', () => {
  it('everybody goes through the gate, one after the other, not through the hedge beside it', () => {
    const { battle, b } = duel(field({ lines: [bocage('far', 240), bocage('g', 100, 0, 300, [{ from: 148, to: 151, kind: 'gate' }])] }), 1, [['usRifle', { x: 150, y: 40 }]], [['deRifle', { x: 5, y: 295 }]]);
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 170 }] });
    let pairs = 0;
    let close = 0;
    run(battle, 180, (t) => {
      const men = b.men.filter((m) => m.side === 'allied');
      for (const m of men) if (Math.abs(m.y - 100) < 0.7) expect(m.x > 147.5 && m.x < 151.5).toBe(true);
      if (t % 10) return;
      men.forEach((m, i) => men.slice(i + 1).forEach((o) => {
        pairs++;
        if (Math.hypot(m.x - o.x, m.y - o.y) < 1.5) close++;
      }));
    });
    expect(close / pairs).toBeLessThan(0.02);
    expect(b.teams[0]!.centre.y).toBeGreaterThan(150);
  });
});

it('events tell a side no more than its men could notice', () => {
  const { battle, b } = duel(field({ lines: [bocage('h', 200), bocage('g', 100)] }), 6, [['usRifle', { x: 150, y: 98 }]], [['deGrenadier', { x: 150, y: 202 }]]);
  let far = 0;
  let shots = 0;
  run(battle, 60, () => {
    for (const e of battle.events('allied')) {
      const ids = JSON.stringify(e);
      for (const m of b.men) if (m.side === 'axis') expect(ids).not.toContain(`"${m.rec.id}"`);
      if (e.type === 'shot' && !e.shooter) {
        shots++;
        if (Math.min(...b.men.filter((m) => m.side === 'axis').map((m) => Math.hypot(m.x - e.from.x, m.y - e.from.y))) > 0.1) far++;
      }
    }
  });
  expect(shots).toBeGreaterThan(3);
  expect(far / shots).toBeGreaterThan(0.8);
  expect(battle.events().some((e) => e.type === 'shot' && e.shooter.startsWith('de1'))).toBe(true);
});

it('a patrol before the battle gives uncertain contacts, not positions', () => {
  const { battle, b } = duel(field({ lines: [bocage('h', 200), bocage('g', 100)] }), 6, [['usRifle', { x: 150, y: 98 }]], [['deGrenadier', { x: 60, y: 202 }], ['deHmg', { x: 240, y: 202 }]]);
  b.setup.forces.allied.scouted = 1;
  const again = sim.createBattle(b.setup);
  const seen = again.view('allied').contacts;
  expect(battle.view('allied').contacts.length).toBe(0);
  expect(seen.length).toBe(2);
  for (const c of seen) {
    expect(c.level).toBe('suspected');
    expect(c.uncertainty).toBeGreaterThanOrEqual(15);
    expect(c.team).toBeUndefined();
  }
});

it('at night a flare lights up men who creep towards the enemy', () => {
  let flares = 0;
  let near = 0;
  for (const s of seeds(3)) {
    const { battle, b } = duel(field({ lines: [bocage('h', 200)] }), s, [['usRifle', { x: 150, y: 90 }]], [['deGrenadier', { x: 150, y: 202 }], ['dePlatoonHq', { x: 170, y: 215 }], ['deRifle', { x: 20, y: 290 }]], { startHour: 1 });
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 190 }] });
    run(battle, 120, () => {
      if (b.flares.length) flares++;
      const m = b.men.filter((x) => x.side === 'allied');
      if (!near && m.some((x) => x.known >= 1)) near = Math.min(...m.map((x) => 201 - x.y));
    });
  }
  expect(flares).toBeGreaterThan(100);
  // Nobody is seen at 100 metres in the dark.
  expect(near).toBeLessThan(95);
});

it('men told to look along a bank stay beside it, spread out, and do not kneel in the field on the other side', () => {
  for (const s of seeds(3)) {
    const bank = line('w', 'bocage', [{ x: 150, y: 0 }, { x: 150, y: 300 }], 3, 3);
    const { battle, b } = duel(field({ lines: [bank] }), s, [['usRifle', { x: 147, y: 120 }]], [['deRifle', { x: 280, y: 290 }]]);
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'ambush', path: [], facing: 0 });
    run(battle, 60);
    const men = b.men.filter((m) => m.side === 'allied');
    expect(men.every((m) => m.x < 150)).toBe(true);
    expect(men.filter((m) => m.x > 144).length).toBeGreaterThan(men.length / 2);
    for (const m of men) for (const o of men) if (m !== o) expect(Math.hypot(m.x - o.x, m.y - o.y)).toBeGreaterThan(2.5);
  }
});

it('men who are stopped by fire say who shoots and from where', () => {
  const said: string[] = [];
  for (const s of seeds(3)) {
    const { battle } = duel(field({ lines: [bocage('h', 200)] }), s, [['usRifle', { x: 150, y: 40 }]], [['deHmg', { x: 150, y: 202 }]]);
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 190 }] });
    run(battle, 150, () => {
      for (const e of battle.events('allied')) if (e.type === 'shout' && e.side === 'allied' && /cover/.test(e.text)) said.push(e.text);
    });
  }
  expect(said.length).toBeGreaterThan(2);
  expect(said.filter((x) => /north/.test(x)).length).toBeGreaterThan(said.length / 2);
});

it('the last man of a team hides, slips away to others or gives up, and does not fight a company alone', () => {
  let shots = 0;
  let joined = 0;
  for (const s of seeds(6)) {
    const { battle, b, team } = duel(twoHedges(), s, [['usRifle', { x: 120, y: 98 }], ['usBar', { x: 150, y: 98 }], ['usRifle', { x: 180, y: 98 }]], [['deRifle', { x: 150, y: 202 }], ['deGrenadier', { x: 60, y: 230 }]]);
    const men = [...team('de1').men];
    for (const m of men.slice(1)) m.health = 'dead';
    const last = men[0]!;
    last.nerve = last.base = 0.4;
    run(battle, 240);
    shots += last.shots;
    if (last.team.id === 'de2' || last.mood === 'surrendered' || last.health !== 'fit') joined++;
    expect(b.teams.length).toBe(5);
  }
  expect(shots).toBeLessThan(18);
  expect(joined).toBeGreaterThan(1);
});

it('a team that is shelled out of its hedge comes back when it is over', () => {
  let left = 0;
  let back = 0;
  for (const s of seeds(3)) {
    const { battle, b, team } = duel(twoHedges(), s, [['usRifle', { x: 150, y: 98 }]], [['deRifle', { x: 280, y: 290 }]]);
    const shell = (dx: number, dy: number) => burst(b, { tick: b.tick, x: 150 + dx, y: 94 + dy, up: 0.2, radius: 12, fragments: 60, size: 'mortar', smoke: 0, by: null, side: 'axis', weapon: 'grw34', pen: 0 });
    run(battle, 20);
    let far = 0;
    run(battle, 260, (t) => {
      if (t < 420 && t % 40 === 0) shell(((t / 40) % 5) * 7 - 14, -12);
      if (t < 900) far = Math.max(far, Math.hypot(team('us1').centre.x - 150, team('us1').centre.y - 98));
    });
    if (far > 25) left++;
    if (Math.hypot(team('us1').centre.x - 150, team('us1').centre.y - 98) < 12) back++;
  }
  expect(left).toBe(3);
  expect(back).toBe(3);
});

it('when half a squad is down and the enemy is close, the leader takes the rest out of there', () => {
  let out = 0;
  for (const s of seeds(6)) {
    const { battle, b, team } = duel(twoHedges(), s, [['usRifle', { x: 130, y: 98 }], ['usRifle', { x: 170, y: 98 }], ['usBar', { x: 150, y: 98 }]], [['deGrenadier', { x: 150, y: 202 }], ['deGrenadier', { x: 40, y: 290 }], ['deGrenadier', { x: 260, y: 290 }]]);
    battle.order('allied', { type: 'team', teams: ['us1', 'us2', 'us3'], order: 'fast', path: [{ x: 150, y: 150 }] });
    run(battle, 15);
    const men = team('de1').men;
    for (const m of men.slice(3)) m.health = 'down';
    for (const m of men.slice(0, 3)) m.nerve = 0.4;
    let told = false;
    run(battle, 60, () => {
      team('de1').lastHit = Math.max(team('de1').lastHit, battle.tick < 160 ? battle.tick : 0);
      for (const e of battle.events('axis')) if (e.type === 'shout' && /left\. We are getting out/.test(e.text)) told = true;
    });
    if (told && b.men.some((m) => m.team.id === 'de1' && m.health !== 'dead')) out++;
  }
  expect(out).toBeGreaterThan(2);
});

it('told to hold where they are, men keep the good places they have, and nobody lies down in front of the hedge', () => {
  for (let s = 1; s <= 4; s++) {
    // Another team beside them takes half of the bank.
    const { battle, team } = duel(field({ lines: [bocage('h', 150)] }), s, [['usRifle', { x: 150, y: 140 }], ['usBar', { x: 158, y: 146 }]], [['deRifle', { x: 150, y: 290 }]]);
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 146 }], facing: 0 });
    run(battle, 60);
    const before = new Map(team('us1').men.map((m) => [m.id, m.inSlot ? m.slot : null]));
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'hold', path: [], facing: 0.4 });
    run(battle, 40);
    for (const m of team('us1').men) {
      expect(m.y, `seed ${s}`).toBeLessThan(150);
      if (before.get(m.id) && m.health === 'fit') expect(m.slot).toBe(before.get(m.id));
    }
  }
});

it('an ambush that has been found shoots back, but shells from the sky give nothing away', () => {
  let answered = 0;
  for (const s of seeds(5)) {
    const { battle, b, team } = duel(field({ lines: [bocage('h', 150)] }), s, [['usRifle', { x: 150, y: 148 }]], [['deHmg', { x: 150, y: 250 }], ['deGrenadier', { x: 170, y: 250 }]]);
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'ambush', path: [], openFireAt: 30 });
    run(battle, 20);
    battle.order('axis', { type: 'team', teams: ['de1', 'de2'], order: 'fire', path: [{ x: 150, y: 149 }] });
    const before = team('us1').men.reduce((n, m) => n + m.shots, 0);
    let said = false;
    run(battle, 150, () => {
      if (battle.events('allied').some((e) => e.type === 'shout' && e.text === 'They have found us! Shooting back')) said = true;
    });
    if (said && team('us1').men.reduce((n, m) => n + m.shots, 0) > before) answered++;
    expect(b.men.length).toBeGreaterThan(0);
  }
  expect(answered).toBeGreaterThanOrEqual(4);

  const { battle, b, team } = duel(field({ lines: [bocage('h', 150)] }), 1, [['usRifle', { x: 150, y: 148 }]], [['deRifle', { x: 150, y: 290 }]]);
  battle.order('allied', { type: 'team', teams: ['us1'], order: 'ambush', path: [], openFireAt: 30 });
  run(battle, 20);
  for (let i = 0; i < 6; i++) {
    b.shells.push({ tick: b.tick + 5, x: 140 + i * 4, y: 146, up: 0.2, radius: 12, fragments: 60, size: 'mortar', smoke: 0, by: b.men.find((m) => m.side === 'axis')!, side: 'axis', weapon: 'grw34', pen: 0 });
    run(battle, 12);
  }
  expect(team('us1').holdFire).toBe(true);
});

it('nobody kneels down where two others were just shot, and the machine gun may lie there for a while', () => {
  const { b, team } = duel(field({ lines: [bocage('h', 150)] }), 1, [['usRifle', { x: 150, y: 140 }]], [['deRifle', { x: 150, y: 290 }]]);
  const m = team('us1').men[2]!;
  const free = () => {
    Object.assign(m, { x: 150, y: 146, inSlot: false, way: [], fireFrom: { x: 150, y: 250 }, lastCover: -9999 });
    if (m.slot) m.slot.owner = '';
    m.slot = null;
    takeCover(b, m, 9, null, 0.3);
    return m.slot as { x: number; y: number } | null;
  };
  const first = free()!;
  expect(first).not.toBeNull();
  for (let i = 0; i < 2; i++) b.fallen.push({ tick: b.tick, x: first.x, y: first.y, side: 'allied', cause: 'mg42', name: 'a', team: 'Rifle team' });
  const second = free();
  expect(second === null || Math.hypot(second.x - first.x, second.y - first.y) > 2).toBe(true);
  // Shells may fall anywhere. They say nothing about the place.
  b.fallen.length = 0;
  for (let i = 0; i < 2; i++) b.fallen.push({ tick: b.tick, x: first.x, y: first.y, side: 'allied', cause: 'grw34', name: 'a', team: 'Rifle team' });
  expect(free()).toBe(first);
});

it('a shelled team goes back to its place when it is quiet, but not to a place where three of them lie', () => {
  const back = (dead: number) => {
    const { battle, b, team } = duel(field({ lines: [bocage('h', 150)] }), 3, [['usRifle', { x: 150, y: 110 }]], [['deRifle', { x: 150, y: 290 }]]);
    const t = team('us1');
    run(battle, 5);
    t.back = { x: 150, y: 146, facing: 0, tick: b.tick };
    for (let i = 0; i < dead; i++) b.fallen.push({ tick: b.tick, x: 150 + i, y: 147, side: 'allied', cause: 'mg42', name: 'a', team: 'Rifle team' });
    run(battle, 110);
    return t.centre.y;
  };
  expect(back(0)).toBeGreaterThan(138);
  expect(back(3)).toBeLessThan(120);
});

it('men say how many already lie on the way, and balk once when there are many', () => {
  const { battle, b, team } = duel(field({ lines: [bocage('h', 200)] }), 1, [['usRifle', { x: 150, y: 60 }]], [['deRifle', { x: 280, y: 290 }]]);
  run(battle, 2);
  const lie = (n: number) => {
    b.fallen.length = 0;
    for (let i = 0; i < n; i++) b.fallen.push({ tick: b.tick, x: 147 + i, y: 110 + i, side: 'allied', cause: 'mg42', name: 'a', team: 'Rifle team' });
  };
  const go = () => battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 170 }] });
  lie(2);
  expect(go()).toEqual({ ok: true, warnings: [] });
  lie(4);
  expect(go()).toEqual({ ok: true, warnings: ['4 of ours already lie along that way'] });
  lie(7);
  team('us1').asked = 0;
  const first = go();
  expect(first.ok).toBe(false);
  if (!first.ok) expect(first.reason).toMatch(/^7 of ours already lie there/);
  expect(go().ok).toBe(true);
});

it('told to hold in the middle of a field, they go to the bank close by, but not to one across the field', () => {
  const ends = (bankAt: number): { covered: number; y: number } => {
    let covered = 0;
    let y = 0;
    for (const s of seeds(4)) {
      const { battle, b, team } = duel(field({ lines: [bocage('h', bankAt), bocage('far', 260)] }), s, [['usRifle', { x: 150, y: 120 }]], [['deRifle', { x: 150, y: 263 }]]);
      b.known.allied.push({ id: 'a9', side: 'allied', team: team('de1'), x: 150, y: 262, unc: 6, ex: 0, ey: 0, level: 'suspected', guess: 'infantry', lastSeen: 0, lastSign: 0, lastFire: -9999, bursts: 0,
        field: null, fieldAt: { x: -999, y: -999, tick: -9999 }, announced: 'suspected', empty: null });
      battle.order('allied', { type: 'team', teams: ['us1'], order: 'hold', path: [], facing: 0 });
      run(battle, 60);
      covered += team('us1').men.filter((m) => m.inSlot).length;
      y += team('us1').centre.y / 4;
    }
    return { covered, y };
  };
  const near = ends(140);
  expect(near.covered).toBeGreaterThan(18);
  expect(near.y).toBeGreaterThan(132);
  expect(ends(170).y).toBeLessThan(128);
});

it('a fresh shell hole in the open is cover, and men who lie in the field under fire use it', () => {
  let inside = 0;
  for (const s of seeds(4)) {
    const { battle, b, team } = duel(field({}), s, [['usRifle', { x: 150, y: 100 }]], [['deHmg', { x: 150, y: 285 }], ['deRifle', { x: 20, y: 290 }]]);
    for (const [x, y] of [[143, 104], [147, 97], [152, 106], [157, 99], [150, 92]] as const) {
      burst(b, { tick: b.tick, x, y, up: 0.2, radius: 0, fragments: 0, size: 'heavy', smoke: 0, by: null, side: 'axis', weapon: '', pen: 0 });
    }
    expect(b.slots.near({ x: 150, y: 100 }, 12).filter((o) => o.kind === 'hole').length).toBe(5);
    battle.order('axis', { type: 'team', teams: ['de1'], order: 'fire', path: [{ x: 150, y: 100 }] });
    run(battle, 35);
    inside += team('us1').men.filter((m) => m.inSlot && m.slot?.kind === 'hole').length;
  }
  expect(inside).toBeGreaterThan(7);
});

it('a bold leader gets his men across under scattered fire where a careful one waits, and it costs more', () => {
  const go = (v: number): { there: number; seconds: number } => {
    let there = 0;
    let seconds = 0;
    for (const s of seeds(10)) {
      const { battle, team } = duel(twoHedges(), s, [['usRifle', { x: 150, y: 98 }], ['usBar', { x: 120, y: 98 }]], [['deGrenadier', { x: 60, y: 202 }], ['deRifle', { x: 285, y: 292 }]]);
      const l = team('us1').men.find((m) => m.leads)!;
      l.rec.traits.nerve = l.rec.traits.initiative = v;
      battle.order('axis', { type: 'team', teams: ['de1'], order: 'hold', path: [] });
      battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 194 }] });
      until(battle, 200, () => team('us1').centre.y > 185);
      if (battle.tick < 2000) there++;
      seconds += battle.tick / 10;
    }
    return { there, seconds: seconds / 10 };
  };
  const bold = go(0.95);
  const careful = go(0.15);
  expect(bold.there).toBeGreaterThan(careful.there);
  expect(bold.seconds).toBeLessThan(careful.seconds - 15);
});

it('"hold" leaves men where they lie well, and keeps a team at the place it has just been sent to', () => {
  const { battle, team } = duel(field({ lines: [bocage('a', 100), bocage('h', 200)] }), 2, [['usRifle', { x: 150, y: 97 }], ['usRifle', { x: 150, y: 60 }]], [['deRifle', { x: 40, y: 290 }]]);
  battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 10 });
  battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 97 }] });
  run(battle, 60);
  const at = () => team('us1').men.map((m) => `${m.x.toFixed(1)},${m.y.toFixed(1)}`);
  const before = at();
  expect(team('us1').men.filter((m) => m.inSlot).length).toBeGreaterThan(3);
  battle.order('allied', { type: 'team', teams: ['us1'], order: 'hold', path: [] });
  run(battle, 30);
  expect(at().filter((p, i) => p === before[i]).length).toBeGreaterThanOrEqual(4);
  // 15 m short of the hedge, in the open, because the order said so.
  battle.order('allied', { type: 'team', teams: ['us2'], order: 'move', path: [{ x: 150, y: 80 }] });
  run(battle, 60);
  battle.order('allied', { type: 'team', teams: ['us2'], order: 'hold', path: [] });
  run(battle, 60);
  expect(Math.abs(team('us2').centre.y - 80)).toBeLessThan(6);
});

it('a team that goes along a sunken lane stays down in it', () => {
  const lane = line('w', 'sunkenLane', [{ x: 150, y: 40 }, { x: 150, y: 260 }], 5, 1.6);
  const { battle, team } = duel(field({ lines: [lane] }), 2, [['usRifle', { x: 150, y: 50 }]], [['deRifle', { x: 20, y: 292 }]]);
  battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 5 });
  battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 200 }] });
  let up = 0;
  let all = 0;
  run(battle, 90, (tick) => {
    if (tick < 200) return;
    for (const m of team('us1').men) if (m.y > 60 && m.y < 190) {
      all++;
      if (Math.abs(m.x - 150) > 2.6) up++;
    }
  });
  expect(all).toBeGreaterThan(500);
  expect(up / all).toBeLessThan(0.05);
});

it('shot at on the last steps they lie down, and go on to their place when it is quiet', () => {
  const { battle, b, team } = duel(field({ lines: [bocage('h', 200)] }), 4, [['usRifle', { x: 150, y: 120 }]], [['deRifle', { x: 280, y: 20 }]]);
  battle.order('axis', { type: 'team', teams: ['de1'], order: 'ambush', path: [], openFireAt: 5 });
  battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 150, y: 197 }] });
  const t = team('us1');
  until(battle, 200, () => t.phase === 'settling');
  // Those at the back are still in the field.
  const late = t.men.filter((m) => m.way.length && Math.hypot(m.x - 150, m.y - 197) > 8);
  expect(late.length).toBeGreaterThan(1);
  for (const m of late) Object.assign(m, { halted: true, way: [], pinned: 0.3, pose: 'prone' });
  t.lastFire = b.tick;
  until(battle, 90, () => !t.order);
  expect(t.order).toBe(null);
  for (const m of late) expect(Math.abs(m.y - 200), m.rec.name).toBeLessThan(8);
});

it('a squad that nobody has found lets them come, unless it is told to fire', () => {
  const opens = (told: boolean): number => {
    const { battle, b, team } = duel(field({}), 4, [['usRifle', { x: 12, y: 12 }]], [['deGrenadier', { x: 285, y: 285 }]], { digIn: 0.8 });
    battle.order('allied', { type: 'team', teams: ['us1'], order: 'move', path: [{ x: 230, y: 230 }] });
    if (told) battle.order('axis', { type: 'team', teams: ['de1'], order: 'fire', path: [{ x: 12, y: 12 }] });
    let at = 0;
    run(battle, 140, () => {
      if (!at && team('de1').lastFired > 0) at = Math.min(...team('us1').men.map((m) => Math.hypot(m.x - 285, m.y - 285)));
    });
    return at;
  };
  expect(opens(true)).toBeGreaterThan(330);
  const d = opens(false);
  expect(d).toBeGreaterThan(200);
  expect(d).toBeLessThan(290);
});

it('a man behind a bank who is shot at from the side lies flat along its foot, and from the front he only ducks', () => {
  const pose = (from: { x: number; y: number }): { flat: number; low: number; turned: boolean } => {
    const { battle, b, team } = duel(field({ lines: [bocage('h', 200)] }), 5, [['usRifle', { x: 20, y: 20 }]], [['deRifle', { x: 150, y: 202 }]]);
    const t = team('de1');
    run(battle, 3);
    let flat = 0;
    let low = 0;
    let turned = true;
    run(battle, 10, () => {
      for (const m of t.men) {
        Object.assign(m, { fireFrom: { ...from }, lastNearMiss: b.tick, pinned: 0.9 });
        if (!m.inSlot || m.up || b.tick < 80) continue;
        low++;
        if (m.pose !== 'prone') continue;
        flat++;
        // Along the bank is east or west here.
        if (Math.abs(Math.sin(m.heading)) < 0.9) turned = false;
      }
    });
    return { flat, low, turned };
  };
  const side = pose({ x: 290, y: 203 });
  expect(side.low).toBeGreaterThan(50);
  expect(side.flat).toBeGreaterThan(side.low * 0.9);
  expect(side.turned).toBe(true);
  const front = pose({ x: 150, y: 60 });
  expect(front.low).toBeGreaterThan(50);
  expect(front.flat).toBeLessThan(front.low * 0.2);
});
