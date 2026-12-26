/** Computer against computer. Usage: npm run selfplay -- <map> <battles> [firstSeed] */
import { ai } from '../src/ai/index.ts';
import { mapgen } from '../src/mapgen/index.ts';
import { createRng } from '../src/shared/index.ts';
import type { Side } from '../src/shared/index.ts';
import { quickSetup, sim } from '../src/sim/index.ts';

const [id = 'testfield', count = '20', first = '1'] = process.argv.slice(2);
const map = await mapgen.loadMap(id);
const wins: Record<string, number> = { allied: 0, axis: 0, none: 0 };
const minutes: number[] = [];
const started = performance.now();
for (let n = 0; n < Number(count); n++) {
  const seed = Number(first) + n;
  const setup = quickSetup(map, seed);
  const battle = sim.createBattle(setup);
  const sides: Side[] = ['allied', 'axis'];
  const commanders = sides.map((s, i) => ai.createCommander(s, setup, createRng(seed * 10 + i)));
  while (!battle.result() && battle.tick < 60 * 600) {
    if (battle.tick % 10 === 0) sides.forEach((s, i) => commanders[i]!.think(battle.view(s)).forEach((o) => battle.order(s, o)));
    battle.step();
  }
  const r = battle.result();
  wins[r?.winner ?? 'none']!++;
  minutes.push(battle.tick / 600);
  console.log(`seed ${seed}: ${r ? `${r.winner} (${r.how}) dead ${r.losses.allied.dead}/${r.losses.axis.dead}` : 'no end'} after ${(battle.tick / 600).toFixed(1)} min`);
}
console.log({ map: id, wins, averageMinutes: +(minutes.reduce((a, b) => a + b, 0) / minutes.length).toFixed(1), secondsUsed: +((performance.now() - started) / 1000).toFixed(1) });
