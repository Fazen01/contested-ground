import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ai } from '../src/ai/index.ts';
import { mapgen } from '../src/mapgen/index.ts';
import { SURFACES, createRng } from '../src/shared/index.ts';
import type { Side } from '../src/shared/index.ts';
import { quickSetup, sim } from '../src/sim/index.ts';

async function play(seed: number, maxTicks: number) {
  const setup = quickSetup(await mapgen.loadMap('testfield'), seed);
  const battle = sim.createBattle(setup);
  const sides: Side[] = ['allied', 'axis'];
  const commanders = sides.map((s, i) => ai.createCommander(s, setup, createRng(seed + i)));
  while (!battle.result() && battle.tick < maxTicks) {
    if (battle.tick % 10 === 0) sides.forEach((s, i) => commanders[i]!.think(battle.view(s)).forEach((o) => battle.order(s, o)));
    battle.step();
  }
  return battle;
}

describe('battle', () => {
  it('repeats exactly from the same start', async () => {
    const [a, b] = await Promise.all([play(3, 1500), play(3, 1500)]);
    expect(a.checksum()).toBe(b.checksum());
  });
  it('comes to an end', async () => {
    expect((await play(5, 20000)).result()).not.toBeNull();
  });
});

describe('maps', () => {
  // The real maps are asked the same in tests/maps/standard.ts, where they are built anyway. Building all of them once more here took half a minute.
  it.each(['testfield'])('%s is complete', async (id) => {
    const m = await mapgen.loadMap(id);
    expect(m.id).toBe(id);
    expect(m.surface.length).toBe(m.width * m.height);
    expect(m.ground.h.length).toBe(m.ground.cols * m.ground.rows);
    expect(Math.max(...new Set(m.surface))).toBeLessThan(SURFACES.length);
    expect(new Set(m.zones.map((z) => z.role))).toEqual(new Set(['attacker', 'defender']));
    expect(m.places.length).toBeGreaterThan(0);
    expect(m.views.map((v) => v.name)).toEqual(expect.arrayContaining(['far', 'normal', 'close']));
  });
});

/** Areas only meet through src/shared and each other's index.ts, and the rules never touch the screen or the clock. */
describe('borders between areas', () => {
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : []));
  const may: Record<string, string[]> = {
    shared: [], sim: ['shared'], ai: ['shared'], campaign: ['shared', 'sim', 'mapgen'], mapgen: ['shared'], render: ['shared'],
    audio: ['shared'], ui: ['shared', 'sim', 'ai', 'campaign', 'mapgen', 'render', 'audio'],
  };
  it.each(Object.keys(may))('src/%s imports only what it may', (area) => {
    for (const file of files(join('src', area))) {
      const text = readFileSync(file, 'utf8');
      for (const [, path] of text.matchAll(/from\s+'([^']+)'/g)) {
        const other = path!.match(/(?:^|\/)(shared|sim|ai|campaign|mapgen|render|audio|ui)\//)?.[1];
        if (other && other !== area) {
          expect(may[area], `${file} imports ${path}`).toContain(other);
          expect(path, `${file}: go through index.ts`).toMatch(/\/index\.ts$/);
        }
      }
      if (['sim', 'ai', 'campaign', 'shared', 'mapgen'].includes(area)) {
        const code = text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        expect(code, `${file} must repeat exactly`).not.toMatch(/Math\.random|Date\.now|new Date\(|performance\.now/);
        expect(code, `${file} must run without a screen`).not.toMatch(/from 'three|\bdocument\.|\bwindow\./);
      }
    }
  });
});
