import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lineFor } from '../../src/audio/lines.ts';
import type { BattleEvent } from '../../src/shared/index.ts';
import { fall } from '../../src/sim/fire.ts';
import { duel, run } from './duel.ts';
import { bocage, field } from './ground.ts';

type Shout = Extract<BattleEvent, { type: 'shout' }>;

describe('the small things between two fights', () => {
  const listen = (seed: number, before?: (b: ReturnType<typeof duel>) => void): Shout[] => {
    const d = duel(field({ lines: [bocage('g', 100), bocage('far', 200)] }), seed, [['usRifle', { x: 150, y: 97 }], ['usBar', { x: 180, y: 97 }], ['usMg', { x: 120, y: 97 }]], [['deRifle', { x: 20, y: 290 }]]);
    before?.(d);
    const out: Shout[] = [];
    run(d.battle, 900, () => {
      for (const e of d.battle.events('allied')) if (e.type === 'shout' && e.quiet) out.push(e as Shout & typeof e);
    });
    return out;
  };

  it('come seldom, never twice, and never about the same man twice', () => {
    const all = listen(3);
    expect(all.length).toBeGreaterThanOrEqual(4);
    expect(all.length).toBeLessThanOrEqual(13);
    expect(new Set(all.map((e) => e.text)).size).toBe(all.length);
    expect(all.every((e) => e.importance === 1)).toBe(true);
  });

  it('are about what really happened: a friend who lies there is kept awake', () => {
    let name = '';
    const texts = [1, 2, 3, 4, 5].flatMap((s) => listen(s, ({ b, team }) => {
      const m = team('us1').men[3]!;
      name = m.rec.name;
      m.health = 'down';
      fall(b, m);
      m.bleedOut = -1;
      for (const t of b.teams) if (t.side === 'allied') t.lastFire = 0;
    }).filter((e) => e.text.includes(name)).map((e) => e.text));
    expect(texts.length).toBeGreaterThan(0);
  });

  it('are said softly: no recorded shout fits them', () => {
    const source = readFileSync(new URL('../../src/sim/quiet.ts', import.meta.url), 'utf8');
    const lines = [...source.matchAll(/`([^`]*[A-Za-z][^`]*)`/g)].map((m) => m[1]!.replace(/\$\{[^}]*\}/g, 'Karl Ott')).filter((t) => t.split(' ').length > 4);
    expect(lines.length).toBeGreaterThan(35);
    for (const t of lines) expect(lineFor(t), t).toBeNull();
  });
});
