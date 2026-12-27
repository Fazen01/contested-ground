/**
 * Computer against computer.
 * npm run selfplay -- <map> <battles> [firstSeed] [--teams 14 | --attacker allied --armour] [--jobs 4] [--minutes 40] [--hour 23] [--explain] [--allied bold]
 *                     [--axis careful] [--pictures shots]   (one after-action map per battle)
 * Without --teams an attacking company with artillery meets a weaker one that is dug in.
 * npm run selfplay -- all 8 --report docs/BALANCE.md [--armour]   A table for every map (or some: hill192,daye), with the causes of the losses.
 *   --attack-from <commit>, --defend-from <commit>   One side thinks as it did in an earlier commit. Same seeds, one side changed: the honest way to see
 *   whether a change helps.
 * npm run selfplay -- net 100 1   Half companies on a net of hedges, another one for every seed. A tenth of the time, so a hundred battles in three minutes: for finding out
 *   quickly whether a change does anything. Even so a hundred battles are only good for differences of more than ten wins.
 * npm run selfplay -- <campaign> <seed> --campaign [--quick]   A whole campaign, every battle with the real rules (about 5 minutes).
 */
import { execSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { ai } from '../src/ai/index.ts';
import { assault, matchFor } from '../src/campaign/forces.ts';
import { advanceBoth, campaign, loadCampaign, minutesFor } from '../src/campaign/index.ts';
import { mapgen } from '../src/mapgen/index.ts';
import { createRng } from '../src/shared/index.ts';
import type { Battle, BattleResult, BattleSetup, Commander, Side } from '../src/shared/index.ts';
import { quickSetup, sim } from '../src/sim/index.ts';
import { hedgeNet } from '../tests/ai/grounds.ts';
import { Sheet } from '../tests/ai/picture.ts';

const args = process.argv.slice(2);
const option = (name: string, or: string): string => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? or : (args[i + 1] ?? or);
};
const SWITCHES = ['--explain', '--campaign', '--quick', '--armour'];
const plain = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1]?.startsWith('--') && !SWITCHES.includes(args[i - 1]!)));
const [id = 'testfield', count = '20', first = '1'] = plain;
const jobs = id === 'all' || id.includes(',') ? Number(option('jobs', '4')) : Math.min(Number(option('jobs', '4')), Number(count));
const SIDES: Side[] = ['allied', 'axis'];

interface Line { seed: number; winner: string; how: string; minutes: number; losses: BattleResult['losses'] | null; styles: string[]; ms: number; notes: string[]; map: string; attacker: Side; shells: number; hurt: number; contact: number; reached: number }

/** The commander as he was in an earlier commit, unpacked in the folder for temporary files. */
async function headFrom(commit: string): Promise<typeof ai> {
  if (!commit) return ai;
  if (!/^[\w./~^-]+$/.test(commit)) throw new Error(`Not a commit: ${commit}`);
  const dir = pathToFileURL(`${tmpdir()}/contested-ground-ai-${commit.replace(/\W/g, '_')}/`);
  if (!existsSync(new URL('src/ai/index.ts', dir))) {
    mkdirSync(dir, { recursive: true });
    execSync(`git archive ${commit} src/ai src/shared | tar -x -C "${dir.pathname}"`);
  }
  return ((await import(new URL('src/ai/index.ts', dir).href)) as { ai: typeof ai }).ai;
}
const attacking = await headFrom(option('attack-from', ''));
const defending = await headFrom(option('defend-from', ''));

/** Both officers fight a battle to its end. */
function duel(setup: BattleSetup, minutes: number, each?: (b: Battle) => void): { battle: Battle; officers: Commander[] } {
  const mind = (side: Side) => (side === setup.attacker ? attacking : defending);
  for (const side of SIDES) {
    const force = setup.forces[side];
    force.placement = mind(side).deploy?.(side, setup, force.teams, sim.templates, createRng(setup.seed * 100 + SIDES.indexOf(side)), option(side, '') || undefined) ?? {};
  }
  const battle = sim.createBattle(setup);
  const officers = SIDES.map((s, i) => mind(s).createCommander(s, setup, createRng(setup.seed * 10 + i), option(s, '') || undefined));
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

/** A platoon and its heavy weapons against two squads and a machine gun in foxholes. */
function halves(seed: number): BattleSetup['forces'] {
  const rng = createRng(seed);
  const raise = (list: string[], prefix: string) => list.map((t, i) => sim.raiseTeam(t, `${prefix}${i + 1}`, rng.fork(`${prefix}${i}`)));
  return {
    allied: { teams: raise(['usPlatoonHq', 'usRifle', 'usBar', 'usRifle', 'usBar', 'usScout', 'usMg', 'usMg', 'usMortar60'], 'us'), reserves: [], support: [{ id: 'guns', kind: 'howitzerBattery', missions: 1, delaySeconds: 90 }], morale: 0.8, digIn: 0 },
    axis: { teams: raise(['dePlatoonHq', 'deGrenadier', 'deRifle', 'deHmg', 'deGrenadier'], 'de'), reserves: [], support: [], morale: 0.8, digIn: 0.5 },
  };
}

async function fight(seed: number, id: string): Promise<Line> {
  const began = performance.now();
  const map = id === 'net' ? hedgeNet(seed) : await mapgen.loadMap(id);
  const setup = quickSetup(map, seed, Number(option('teams', '4')));
  if (id === 'net') Object.assign(setup, { attacker: 'allied', startHour: 11, weather: 'clear', minutes: 28, forces: halves(seed) });
  else if (!args.includes('--teams') && map.width > 300) {
    setup.minutes = minutesFor(map);
    const match = matchFor(id, createRng(seed), args.includes('--armour') || undefined);
    setup.startHour = Number(option('hour', String(match.hour ?? setup.startHour)));
    if (match.weather) setup.weather = match.weather;
    setup.attacker = option('attacker', match.attacker) as Side;
    setup.forces = setup.attacker === match.attacker ? match.forces : assault(setup.attacker, createRng(seed), args.includes('--armour'));
  }
  const sheet = args.includes('--pictures') ? new Sheet(map) : null;
  // What the men died of, when it began, and when the attackers first stood on the goal.
  let shells = 0;
  let hurt = 0;
  let contact = 0;
  let reached = 0;
  const main = [...map.places].sort((a, b) => b.value - a.value)[0]!;
  const booms: { tick: number; at: { x: number; y: number } }[] = [];
  const { battle, officers } = duel(setup, Number(option('minutes', '60')), (b) => {
    sheet?.take(b);
    for (const e of b.events()) {
      if (e.type === 'explosion' && e.size !== 'grenade' && e.size !== 'charge') booms.push({ tick: e.tick, at: e.at });
      if (e.type === 'casualty') {
        hurt++;
        contact ||= e.tick / 600;
        if (booms.some((x) => Math.abs(x.tick - e.tick) < 5 && Math.hypot(x.at.x - e.at.x, x.at.y - e.at.y) < 36)) shells++;
      }
      if (e.type === 'placeTaken' && e.place === main.id && e.by === setup.attacker) reached ||= e.tick / 600;
    }
  });
  const r = battle.result();
  const told = officers.map((o) => o.explain());
  await sheet?.save(`${option('pictures', 'shots')}/${id}-${seed}.png`, `${id}, seed ${seed}: ${r?.summary ?? 'no end'} ${(battle.tick / 600).toFixed(1)} min. ${told.map((t) => t.intent).join(' / ')}`);
  return {
    map: id, attacker: setup.attacker, shells, hurt, contact, reached, seed, winner: r?.winner ?? 'none', how: r?.how ?? 'no end', minutes: +(battle.tick / 600).toFixed(1), losses: r?.losses ?? null,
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
/** One row per map. The number to look at first is the share of the attacker's wins: 35 to 65% is a fair fight. */
function table(lines: Line[], seconds: number): string {
  const out = ['# Balance', '', `Computer against computer, ${args.includes('--armour') ? 'attackers with two tanks against a defence with an anti-tank gun or a tank' : 'an attacking company with artillery against a weaker one in foxholes (the Germans attack with two tanks)'}. `
    + `${count} battles per map, first seed ${first}. Written by \`npm run selfplay -- all ${count} --report\`. Fair is 35 to 65% wins for the attacker. ${count} battles can still be off by about ${Math.round(100 / Math.sqrt(Number(count)))}%.`, '',
    '| Map | Attacker | Attacker wins | Minutes | First loss, minute | Goal reached | Losses attacker / defender | Losses from shells | How it ended |', '|---|---|---|---|---|---|---|---|---|'];
  for (const m of [...new Set(lines.map((l) => l.map))].sort()) {
    const l = lines.filter((x) => x.map === m);
    const mean = (f: (x: Line) => number) => l.reduce((a, x) => a + f(x), 0) / l.length;
    const total = (x: Line, s: Side) => (x.losses ? x.losses[s].dead + x.losses[s].wounded + x.losses[s].captured : 0);
    const a = l[0]!.attacker;
    const ways: Record<string, number> = {};
    for (const x of l) ways[`${x.winner === a ? 'attacker' : x.winner === 'none' ? 'nobody' : 'defender'}: ${x.how}`] = (ways[`${x.winner === a ? 'attacker' : x.winner === 'none' ? 'nobody' : 'defender'}: ${x.how}`] ?? 0) + 1;
    const share = Math.round(100 * mean((x) => (x.winner === a ? 1 : 0)));
    out.push(`| ${m} | ${a === 'allied' ? 'US' : 'German'} | ${share < 35 || share > 65 ? `**${share}%**` : `${share}%`} | ${mean((x) => x.minutes).toFixed(0)} | ${mean((x) => x.contact).toFixed(1)} | ${l.filter((x) => x.reached > 0).length} of ${l.length} | `
      + `${mean((x) => total(x, a)).toFixed(0)} / ${mean((x) => total(x, a === 'allied' ? 'axis' : 'allied')).toFixed(0)} | ${Math.round((100 * l.reduce((n, x) => n + x.shells, 0)) / Math.max(1, l.reduce((n, x) => n + x.hurt, 0)))}% | ${Object.entries(ways).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${k} ${n}`).join(', ')} |`);
  }
  out.push('', `Calculated in ${Math.round(seconds)} seconds.`, '');
  return out.join('\n');
}

const fields = id === 'all' ? mapgen.mapIds().filter((m) => m !== 'testfield') : id.split(',');
const todo = fields.flatMap((map) => Array.from({ length: Number(count) }, (_, i) => ({ map, seed: Number(first) + i })));
if (args.includes('--child')) {
  const [part = '0'] = option('child', '0').split('/');
  for (const [i, t] of todo.entries()) if (i % jobs === Number(part)) console.log(`@${JSON.stringify(await fight(t.seed, t.map))}`);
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
  if (args.includes('--report')) {
    const text = table(lines, (performance.now() - began) / 1000);
    writeFileSync(option('report', 'docs/BALANCE.md'), text);
    console.log(text);
  } else report(lines, (performance.now() - began) / 1000);
}
