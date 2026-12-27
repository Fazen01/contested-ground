/**
 * Who is hit from far away before anybody has attacked? Finds long views that nobody planned. Usage:
 *   node maps/tools/early.ts [<map>...] [--battles 5] [--minutes 6] [--far 150]
 * Plays the first minutes of some battles and lists the lines along which men were hit from more than --far metres. A line with many hits in several battles is either the idea of the map
 * or a gap: look at it with real.ts, and close it with a house, a wall or a fold in the ground. About ten seconds for a map.
 */
import { ai } from '../../src/ai/index.ts';
import { matchFor } from '../../src/campaign/forces.ts';
import { minutesFor } from '../../src/campaign/index.ts';
import { mapgen } from '../../src/mapgen/index.ts';
import { createRng } from '../../src/shared/index.ts';
import type { BattleEvent, Side, Vec2 } from '../../src/shared/index.ts';
import { quickSetup, sim } from '../../src/sim/index.ts';

type Shot = Extract<BattleEvent, { type: 'shot' }>;
interface Line { side: Side; from: Vec2; to: Vec2; metres: number; hits: number; seeds: Set<number>; weapons: Set<string> }

const args = process.argv.slice(2);
const option = (name: string, or: number): number => (args.includes(`--${name}`) ? Number(args[args.indexOf(`--${name}`) + 1]) : or);
const ids = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
const [battles, minutes, far] = [option('battles', 5), option('minutes', 6), option('far', 150)];
const SIDES: Side[] = ['allied', 'axis'];
const apart = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y);
const spot = (p: Vec2): string => `${Math.round(p.x)},${Math.round(p.y)}`;

for (const id of ids.length ? ids : mapgen.mapIds().filter((m) => m !== 'testfield')) {
  const map = await mapgen.loadMap(id);
  const lines: Line[] = [];
  const all = { attacker: 0, defender: 0 };
  let attacker: Side = 'allied';
  for (let seed = 201; seed < 201 + battles; seed++) {
    const setup = quickSetup(map, seed, 4);
    const match = matchFor(id, createRng(seed));
    Object.assign(setup, {
      minutes: minutesFor(map), startHour: match.hour ?? setup.startHour, weather: match.weather ?? setup.weather, attacker: match.attacker, forces: match.forces,
    });
    attacker = match.attacker;
    SIDES.forEach((s, i) => { setup.forces[s].placement = ai.deploy?.(s, setup, setup.forces[s].teams, sim.templates, createRng(seed * 100 + i)) ?? {}; });
    const battle = sim.createBattle(setup);
    const officers = SIDES.map((s, i) => ai.createCommander(s, setup, createRng(seed * 10 + i)));
    let shots: Shot[] = [];
    while (!battle.result() && battle.tick < minutes * 600) {
      if (battle.tick % 10 === 0) SIDES.forEach((s, i) => officers[i]!.think(battle.view(s)).forEach((o) => battle.order(s, o)));
      battle.step();
      for (const e of battle.events()) {
        if (e.type === 'shot') shots.push(e);
        if (e.type !== 'casualty') continue;
        all[e.side === attacker ? 'attacker' : 'defender']++;
        const by = shots.filter((s) => e.tick - s.tick < 25 && apart(s.to, e.at) < 7 && apart(s.from, s.to) > 25).pop();
        if (!by || apart(by.from, by.to) <= far) continue;
        const known = lines.find((l) => l.side === e.side && apart(l.from, by.from) < 45 && apart(l.to, by.to) < 45);
        if (known) {
          known.hits++;
          known.seeds.add(seed);
          known.weapons.add(by.weapon);
        } else lines.push({ side: e.side, from: by.from, to: by.to, metres: apart(by.from, by.to), hits: 1, seeds: new Set([seed]), weapons: new Set([by.weapon]) });
      }
      if (battle.tick % 50 === 0) shots = shots.filter((s) => battle.tick - s.tick < 25);
    }
  }
  const count = (s: 'attacker' | 'defender'): number => lines.filter((l) => (l.side === attacker) === (s === 'attacker')).reduce((a, l) => a + l.hits, 0);
  console.log(`${id.padEnd(12)} attackers hit ${all.attacker}, from afar ${count('attacker')}. Defenders hit ${all.defender}, from afar ${count('defender')}`);
  for (const l of lines.filter((k) => k.hits >= 3).sort((a, b) => b.hits - a.hits).slice(0, 6)) {
    console.log(`     ${l.hits} ${l.side === attacker ? 'attackers' : 'defenders'} near ${spot(l.to)} from ${spot(l.from)}, ${Math.round(l.metres)} m, in ${l.seeds.size} battles (${[...l.weapons].join(', ')})`);
  }
}
