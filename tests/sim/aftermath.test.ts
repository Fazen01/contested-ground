import { expect, it } from 'vitest';
import { wound } from '../../src/sim/fire.ts';
import { duel } from './duel.ts';
import { bocage, field } from './ground.ts';

it('when it is over nobody shoots, somebody goes to every wounded man, both sides are seen, and the result stays as it is', () => {
  const { battle, b, team } = duel(field({ lines: [bocage('h', 200), bocage('g', 100)] }), 4, [['usRifle', { x: 150, y: 97 }], ['usRifle', { x: 110, y: 97 }]], [['deGrenadier', { x: 150, y: 203 }], ['deRifle', { x: 40, y: 290 }]]);
  battle.after();
  expect(battle.tick).toBe(0);
  for (let i = 0; i < 300; i++) battle.step();
  const { men } = team('us1');
  for (const [i, m] of men.entries()) if (i === 1 || i === 2) {
    wound(b, m, null, 150, 200, false);
    Object.assign(m, { health: 'down', hurt: true, x: 150 + i * 4, y: 118, way: [] });
  }
  Object.assign(men[3]!, { health: 'dead', x: 140, y: 112, way: [] });
  // A shell is still in the air. It never comes down.
  battle.order('allied', { type: 'offerTruce' });
  battle.order('axis', { type: 'answerTruce', accept: true });
  const result = battle.result();
  expect(result?.how).toBe('truce');
  const told = JSON.stringify(result);
  battle.events('allied');
  const shots = b.men.reduce((n, m) => n + m.shots, 0);
  const words: string[] = [];
  let carried = false;
  for (let i = 0; i < 1800; i++) {
    battle.after();
    if (b.men.some((m) => m.carries && m.way.length)) carried = true;
    for (const e of battle.events('allied')) {
      expect(e.type).toBe('shout');
      if (e.type === 'shout' && e.quiet) words.push(e.text);
    }
  }
  expect(b.men.reduce((n, m) => n + m.shots, 0)).toBe(shots);
  for (const w of men.slice(1, 3)) {
    const helper = b.men.find((m) => m.act === 'help' && Math.hypot(m.x - w.x, m.y - w.y) < 2);
    expect(helper, w.rec.name).toBeDefined();
    expect(w.health).toBe('down');
  }
  expect(carried).toBe(true);
  expect(new Set(words).size).toBe(words.length);
  expect(words.length).toBeGreaterThan(5);
  expect(words.join(' ')).toContain(men[3]!.rec.name);
  // Now one sees where they were.
  const view = battle.view('allied');
  expect(view.contacts.length).toBe(2);
  expect(view.contacts.every((k) => k.level === 'identified' && k.team!.soldiers.length > 3)).toBe(true);
  // They stand up, and nobody sinks into the ground or runs off.
  expect(b.men.filter((m) => m.health === 'fit' && !m.gone && m.pose === 'prone').length).toBe(0);
  expect(JSON.stringify(battle.result())).toBe(told);
});
