import type { Side, Vec2 } from '../shared/index.ts';
import { clamp, dist } from '../shared/index.ts';
import type { Statement } from './prisoners.ts';
import { CALLED, learned } from './prisoners.ts';
import type { State, Team } from './state.ts';
import { able, enemyOf, fit } from './state.ts';

/**
 * Many had stayed: in the cellar, with a mattress against the window, or because of the cows. They have watched for days where the Germans dug in. Whoever takes such a house and has a quiet minute there
 * hears of it. They told the Americans and the Red Army. To the Germans they said that they had seen nobody.
 */
export interface Folk {
  house: number;
  /** What they saw from their house before it began. */
  saw: Record<Side, Statement['teams']>;
  told: Record<Side, boolean>;
  /** Since when somebody sits up there quietly. */
  since: number;
}

/** Which houses they are in. A handful in a village, and nobody where there are only ruins. */
export function hide(b: State): void {
  const rng = b.rng.fork('locals');
  const good = b.world.houses.map((h, i) => ({ h, i })).filter(({ h }) => ['farmhouse', 'house', 'manor', 'shop'].includes(h.src.kind) && h.damage < 0.35 && !h.src.burnt);
  if (good.length < 3) return;
  for (let n = clamp(Math.round(1.5 + good.length * 0.12), 2, 6); n > 0; n--) {
    const { h, i } = good.splice(rng.int(0, good.length - 1), 1)[0]!;
    const saw = (side: Side): Statement['teams'] => b.teams
      .filter((t) => t.side === side && !t.gone && t.men.length > 0 && CALLED.some((c) => c[0] === t.tpl.kind) && Math.hypot(t.centre.x - h.cx, t.centre.y - h.cy) < 230)
      .map((team) => ({ team, x: team.centre.x, y: team.centre.y }));
    b.folk.push({ house: i, saw: { allied: saw('allied'), axis: saw('axis') }, told: { allied: false, axis: false }, since: 0 });
    if (!good.length) break;
  }
}

const HERE: Record<'west' | 'east', string[]> = {
  west: ['An old man in the cellar points through the wall', 'A farmer draws it in the dust on his table', 'A girl has counted them from the attic', 'Two women come up from the cellar and both talk at once'],
  east: ['An old woman in the cellar crosses herself, and then she tells', 'A boy has watched them dig in', 'An old man draws it in the snow with his stick', 'A woman comes out of the potato cellar and points'],
};

/** Once a second. */
export function askLocals(b: State): void {
  for (const f of b.folk) {
    if (f.told.allied && f.told.axis) continue;
    const t = b.teams.find((x) => !x.gone && !x.vehicle && !f.told[x.side] && !x.dozes && x.phase === 'rest' && b.tick - x.lastFire > 120 && b.tick - x.lastFired > 80 && x.men.filter((m) => able(m) && m.house === f.house && !m.way.length).length >= 2);
    if (!t) {
      f.since = 0;
      continue;
    }
    f.since ||= b.tick;
    if (b.tick - f.since < 100) continue;
    f.told[t.side] = true;
    f.since = 0;
    tell(b, f, t);
  }
}

function tell(b: State, f: Folk, t: Team): void {
  const who = t.men.find((m) => able(m) && m.house === f.house)!;
  const west = b.teams.some((x) => x.tpl.nation === 'us');
  const quiet = (text: string): void => b.tell({ type: 'shout', at: { x: who.x, y: who.y }, team: t.id, side: t.side, text, importance: 1, quiet: true }, t.side);
  if (t.tpl.nation === 'de') return quiet(`${west ? 'A farmer' : 'An old woman'} sits in the cellar. Asked about the enemy, ${west ? 'he' : 'she'} has seen nobody. ${west ? 'He' : 'She'} does not look at them`);
  const h = b.world.houses[f.house]!;
  const foes = f.saw[enemyOf(t.side)].filter(({ team }) => !team.gone && team.men.some(fit));
  const mines = b.mines.filter((m) => m.side !== t.side && !m.found && dist(m, { x: h.cx, y: h.cy }) < 120)[0] ?? null;
  const said = learned(b, t.side, t, foes, mines);
  const words = HERE[west ? 'west' : 'east'];
  // In summer nobody draws in the snow.
  const start = words.filter((x) => !x.includes('snow') || b.map.season === 'winter')[(f.house + b.setup.seed) % (b.map.season === 'winter' || west ? words.length : words.length - 1)]!;
  if (said.length) b.shout(t, `${start}: ${said.join(', and ')}`, 3, 20, 'locals');
  else if (!f.saw[enemyOf(t.side)].some(({ x, y }) => Math.hypot(x - h.cx, y - h.cy) < 150)) b.shout(t, 'The people in the cellar say that nobody has dug in near here', 2, 20, 'locals');
  else quiet(`${who.rec.name} finds a family in the cellar. He gives the children his chocolate`);
}

/** Where a thin smoke stands over the chimney. */
export const hearths = (b: State): { building: string; at: Vec2 }[] => b.folk.filter((f) => b.world.houses[f.house]!.damage < 0.6).map((f) => {
  const h = b.world.houses[f.house]!;
  return { building: h.src.id, at: { x: h.cx, y: h.cy } };
});
