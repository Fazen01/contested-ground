/**
 * Computer against computer.
 * npm run selfplay -- <map> <battles> [firstSeed] [--teams 14 | --attacker allied --armour] [--jobs 4] [--minutes 40] [--explain] [--allied bold]
 *                     [--axis careful] [--pictures shots]   (one after-action map per battle)
 * Without --teams an attacking company with artillery meets a weaker one that is dug in.
 * npm run selfplay -- <campaign> <seed> --campaign [--quick]   A whole campaign, every battle with the real rules (about 5 minutes).
 */
import { spawn } from 'node:child_process';
import { ai } from '../src/ai/index.ts';
import { assault } from '../src/campaign/forces.ts';
import { advanceBoth, campaign, loadCampaign } from '../src/campaign/index.ts';
import { mapgen } from '../src/mapgen/index.ts';
import { createRng } from '../src/shared/index.ts';
import type { Battle, BattleResult, BattleSetup, Commander, Side } from '../src/shared/index.ts';
import { quickSetup, sim } from '../src/sim/index.ts';
import { Sheet } from '../tests/ai/picture.ts';

const args = process.argv.slice(2);
const option = (name: string, or: string): string => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? or : (args[i + 1] ?? or);
};
const SWITCHES = ['--explain', '--campaign', '--quick', '--armour'];
const plain = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1]?.startsWith('--') && !SWITCHES.includes(args[i - 1]!)));
const [id = 'testfield', count = '20', first = '1'] = plain;
const jobs = Math.min(Number(option('jobs', '4')), Number(count));
const SIDES: Side[] = ['allied', 'axis'];

interface Line { seed: number; winner: string; how: string; minutes: number; losses: BattleResult['losses'] | null; styles: string[]; ms: number; notes: string[] }

/** Both officers fight a battle to its end. */
function duel(setup: BattleSetup, minutes: number, each?: (b: Battle) => void): { battle: Battle; officers: Commander[] } {
  for (const side of SIDES) {
    const force = setup.forces[side];
    force.placement = ai.deploy?.(side, setup, force.teams, sim.templates, createRng(setup.seed * 100 + SIDES.indexOf(side)), option(side, '') || undefined) ?? {};
  }
  const battle = sim.createBattle(setup);
  const officers = SIDES.map((s, i) => ai.createCommander(s, setup, createRng(setup.seed * 10 + i), option(s, '') || undefined));
  while (!battle.result() && battle.tick < minutes * 600) {
    if (each && battle.tick % 20 === 0) each(battle);
    if (battle.tick % 10 === 0) SIDES.forEach((s, i) => officers[i]!.think(battle.view(s)).forEach((o) => battle.order(s, o)));
    battle.step();
  }
  return { battle, officers };
}

async function playCampaign(): Promise<void> {
  await loadCampaign(id);
  let s = campaign.start(id, 'allied', Number(count));
  let told = 0;
  for (let i = 0; i < 80 && !s.outcome; i++) {
    const r = advanceBoth(s);
    s = r.state;
    for (const b of r.battles) {
      const began = performance.now();
      const quick = args.includes('--quick');
      const result = quick ? campaign.settle!(s, b) : duel(b.setup, 60).battle.result();
      if (!result) throw new Error(`The battle at ${b.region} did not end`);
      const l = result.losses;
      const odds = campaign.settle!(s, b);
      s = campaign.finish(s, b, result);
      console.log(`   # ${b.region}: ${b.setup.attacker} attacks with ${b.setup.forces[b.setup.attacker].teams.length} against ${b.setup.forces[b.setup.attacker === 'allied' ? 'axis' : 'allied'].teams.length} teams, ${result.winner} wins (${result.how}) `
        + `in ${(result.durationTicks / 600).toFixed(0)} min, losses ${l.allied.dead + l.allied.wounded + l.allied.captured}/${l.axis.dead + l.axis.wounded + l.axis.captured}, quick result says ${odds.winner} ${odds.losses.allied.dead + odds.losses.allied.wounded + odds.losses.allied.captured}/${odds.losses.axis.dead + odds.losses.axis.wounded + odds.losses.axis.captured}, ${Math.round(performance.now() - began)} ms`);
    }
    for (const d of s.diary.slice(told)) console.log(`${d.day} ${d.phase.padEnd(9)} ${d.text}`);
    told = s.diary.length;
  }
}

async function fight(seed: number): Promise<Line> {
  const began = performance.now();
  const map = await mapgen.loadMap(id);
  const setup = quickSetup(map, seed, Number(option('teams', '4')));
  if (!args.includes('--teams') && map.width > 300) {
    setup.attacker = option('attacker', 'allied') as Side;
    setup.forces = assault(setup.attacker, createRng(seed), args.includes('--armour'));
  }
  const sheet = args.includes('--pictures') ? new Sheet(map) : null;
  const { battle, officers } = duel(setup, Number(option('minutes', '60')), sheet ? (b) => sheet.take(b) : undefined);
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

if (args.includes('--campaign')) {
  await playCampaign();
  process.exit(0);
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
