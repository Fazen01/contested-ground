/**
 * Someone who does not know the game and clicks on everything: random orders of every kind, on every map, for both sides. The computer never gives such orders,
 * so computer against computer does not find these faults.
 * Usage: npm run monkey                 every map once, seed 1, several at a time
 *        npm run monkey -- all 7        the same with seed 7
 *        npm run monkey -- tikich 5 20  one map, seeds 5 to 24
 * It says where a battle broke, with everything needed to see it again.
 */
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { createRng } from '../src/shared/index.ts';
import type { Order, OrderKind, Rng, Side, Vec2 } from '../src/shared/index.ts';
import { mapgen } from '../src/mapgen/index.ts';
import { quickPlan } from '../src/ui/game/quick.ts';
import { pointsFor, raise, suggestForce } from '../src/ui/game/forces.ts';
import { BattleRun } from '../src/ui/game/run.ts';

const [only = 'all', from = '1', many = '1'] = process.argv.slice(2);
/** Twenty minutes of battle. Whatever breaks, breaks in the thick of it. */
const LONGEST = 12_000;
const KINDS: OrderKind[] = ['move', 'fast', 'sneak', 'advance', 'fire', 'smoke', 'hold', 'ambush', 'assault', 'fallBack', 'cancel'];

function clicks(run: BattleRun, rng: Rng): Order {
  const view = run.view();
  const { map } = run.plan.setup;
  const near = (p: Vec2, by: number): Vec2 => ({ x: p.x + rng.range(-by, by), y: p.y + rng.range(-by, by) });
  const foe = view.contacts.length ? rng.pick(view.contacts) : undefined;
  const place = (): Vec2 => (foe && rng.chance(0.45) ? near(foe.at, 15) : rng.chance(0.5) ? near(rng.pick(map.places).at, 40) : { x: rng.range(-20, map.width + 20), y: rng.range(-20, map.height + 20) });
  const dice = rng.next();
  if (dice < 0.05) return { type: 'signal', signal: rng.pick([1, 2, 3] as const) };
  if (dice < 0.1 && view.support.length) return { type: 'support', asset: rng.pick(view.support).asset.id, at: place(), spotter: rng.pick(view.own).id, radius: 25 };
  if (dice < 0.101) return { type: 'offerTruce' };
  const order = rng.pick(KINDS);
  const teams = Array.from({ length: rng.chance(0.25) ? 4 : 1 }, () => rng.pick(view.own).id);
  const target = order === 'fire' && foe && rng.chance(0.6) ? foe.id : order === 'move' && rng.chance(0.3) ? (rng.chance(0.5) ? view.own.find((t) => t.vehicle) : rng.pick(view.own))?.id : undefined;
  return { type: 'team', teams: [...new Set(teams)], order, path: Array.from({ length: rng.chance(0.2) ? 3 : 1 }, place), queue: rng.chance(0.15), ...(target && { targetTeam: target }), ...(rng.chance(0.08) && { signal: rng.pick([1, 2, 3] as const) }),
    ...((order === 'hold' || order === 'ambush') && { facing: rng.range(0, 6.28) }) };
}

// Every map in its own process, as many at once as the machine has cores.
if (only === 'all') {
  const waiting = mapgen.mapIds();
  const one = async (): Promise<void> => {
    for (let id = waiting.shift(); id; id = waiting.shift()) {
      const code = await new Promise((done) => { spawn(process.execPath, [process.argv[1]!, id!, from, many], { stdio: 'inherit' }).on('close', done); });
      if (code) process.exitCode = 1;
    }
  };
  await Promise.all(Array.from({ length: availableParallelism() }, one));
  process.exit();
}

let broke = 0;
let fought = 0;
const id = only;
for (let seed = Number(from); seed < Number(from) + Number(many); seed++) {
  const rng = createRng(seed * 7919);
  const player: Side = rng.chance(0.5) ? 'allied' : 'axis';
  const attack = rng.chance(0.5);
  const choice = { map: id, player, attack, hour: rng.pick([3.5, 6.25, 13, 19.5]), weather: rng.pick(['clear', 'rain', 'fog'] as const), points: rng.pick([110, 200, 280]), style: '', seed, odds: 1 };
  const run = new BattleRun(await quickPlan(choice, raise(suggestForce(id, player, attack, pointsFor(id, choice.points, attack)), 'o', seed)));
  fought++;
  try {
    while (!run.battle.result() && run.battle.tick < LONGEST) {
      if (run.battle.tick % 40 === 0 && run.view().own.length) run.order(clicks(run, rng));
      run.step();
      if (run.battle.tick % 10 === 0) { run.view(); for (const e of run.events()) if (e.type === 'shout' && e.side === player && e.offer && rng.chance(0.6)) run.order(e.offer); }
    }
  } catch (error) {
    broke++;
    const where = (error as Error).stack?.split('\n').slice(1, 6).map((l) => l.trim().replace(/^at /, '').replace(/\(?file:.*?\/(src|scripts)\//, '($1/')).join(' < ');
    console.log(`BROKEN: ${id}, seed ${seed}, ${player} ${attack ? 'attacks' : 'defends'}, tick ${run.battle.tick}: ${(error as Error).message}\n        ${where}`);
  }
}
console.log(`${id}: ${fought} ${fought === 1 ? 'battle' : 'battles'}, ${broke} broken`);
if (broke) process.exitCode = 1;
