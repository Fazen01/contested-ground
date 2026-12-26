/**
 * Computer against computer.
 * npm run selfplay -- <map> <battles> [firstSeed] [--teams 14 | --attacker allied] [--jobs 4] [--minutes 40] [--explain] [--allied bold]
 *                     [--axis careful] [--pictures shots]   (one after-action map per battle)
 * Without --teams an attacking company with artillery meets a weaker one that is dug in.
 */
import { spawn } from 'node:child_process';
import { ai } from '../src/ai/index.ts';
import { assault } from '../src/campaign/forces.ts';
import { mapgen } from '../src/mapgen/index.ts';
import { createRng } from '../src/shared/index.ts';
import type { BattleResult, Side } from '../src/shared/index.ts';
import { quickSetup, sim } from '../src/sim/index.ts';
import { Sheet } from '../tests/ai/picture.ts';

const args = process.argv.slice(2);
const option = (name: string, or: string): string => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? or : (args[i + 1] ?? or);
};
const plain = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1]?.startsWith('--') && args[i - 1] !== '--explain'));
const [id = 'testfield', count = '20', first = '1'] = plain;
const jobs = Math.min(Number(option('jobs', '4')), Number(count));
const SIDES: Side[] = ['allied', 'axis'];

interface Line { seed: number; winner: string; how: string; minutes: number; losses: BattleResult['losses'] | null; styles: string[]; ms: number; notes: string[] }

async function fight(seed: number): Promise<Line> {
  const began = performance.now();
  const map = await mapgen.loadMap(id);
  const setup = quickSetup(map, seed, Number(option('teams', '4')));
  if (!args.includes('--teams') && map.width > 300) {
    setup.attacker = option('attacker', 'allied') as Side;
    setup.forces = assault(setup.attacker, createRng(seed));
  }
  for (const side of SIDES) {
    const force = setup.forces[side];
    force.placement = ai.deploy?.(side, setup, force.teams, sim.templates, createRng(seed * 100 + SIDES.indexOf(side)), option(side, '') || undefined) ?? {};
  }
  const battle = sim.createBattle(setup);
  const officers = SIDES.map((s, i) => ai.createCommander(s, setup, createRng(seed * 10 + i), option(s, '') || undefined));
  const limit = Number(option('minutes', '60')) * 600;
  const sheet = args.includes('--pictures') ? new Sheet(map) : null;
  while (!battle.result() && battle.tick < limit) {
    if (sheet && battle.tick % 20 === 0) sheet.take(battle);
    if (battle.tick % 10 === 0) SIDES.forEach((s, i) => officers[i]!.think(battle.view(s)).forEach((o) => battle.order(s, o)));
    battle.step();
  }
  const r = battle.result();
  const told = officers.map((o) => o.explain());
  await sheet?.save(`${option('pictures', 'shots')}/${id}-${seed}.png`, `${id}, seed ${seed}: ${r?.summary ?? 'no end'} ${(battle.tick / 600).toFixed(1)} min. ${told.map((t) => t.intent).join(' / ')}`);
  return {
    seed, winner: r?.winner ?? 'none', how: r?.how ?? 'no end', minutes: +(battle.tick / 600).toFixed(1), losses: r?.losses ?? null,
    styles: told.map((t) => t.intent), ms: Math.round(performance.now() - began), notes: args.includes('--explain') ? told.flatMap((t) => ['', t.intent, ...t.plan, ...t.beliefs]) : [],
  };
}

function report(lines: Line[], seconds: number): void {
  lines.sort((a, b) => a.seed - b.seed);
  const wins: Record<string, number> = {};
  for (const l of lines) {
    wins[`${l.winner} (${l.how})`] = (wins[`${l.winner} (${l.how})`] ?? 0) + 1;
    const men = (s: Side) => (l.losses ? `${l.losses[s].dead}+${l.losses[s].wounded}+${l.losses[s].captured}` : '?');
    console.log(`seed ${l.seed}: ${l.winner} (${l.how}) after ${l.minutes} min, dead+wounded+captured allied ${men('allied')} axis ${men('axis')}, ${l.styles.map((s) => s.replace(/.*\((\w+).*/, '$1')).join(' against ')}, ${l.ms} ms`);
    for (const n of l.notes) console.log(`   ${n}`);
  }
  const share = (s: string) => Math.round((100 * lines.filter((l) => l.winner === s).length) / Math.max(1, lines.length));
  console.log({ map: id, battles: lines.length, alliedWins: `${share('allied')}%`, axisWins: `${share('axis')}%`, ...wins,
    averageMinutes: +(lines.reduce((a, l) => a + l.minutes, 0) / Math.max(1, lines.length)).toFixed(1), secondsUsed: +seconds.toFixed(1) });
}

const seeds = Array.from({ length: Number(count) }, (_, i) => Number(first) + i);
if (args.includes('--child')) {
  const [part = '0'] = option('child', '0').split('/');
  for (const s of seeds) if ((s - Number(first)) % jobs === Number(part)) console.log(`@${JSON.stringify(await fight(s))}`);
} else {
  const began = performance.now();
  const lines: Line[] = [];
  await Promise.all(Array.from({ length: jobs }, (_, part) => new Promise<void>((done) => {
    const child = spawn(process.execPath, [process.argv[1]!, ...args, '--child', String(part)], { stdio: ['ignore', 'pipe', 'inherit'] });
    let text = '';
    child.stdout.on('data', (d: Buffer) => (text += d.toString()));
    child.on('close', () => {
      for (const l of text.split('\n')) if (l.startsWith('@')) lines.push(JSON.parse(l.slice(1)) as Line);
      done();
    });
  })));
  report(lines, (performance.now() - began) / 1000);
}
