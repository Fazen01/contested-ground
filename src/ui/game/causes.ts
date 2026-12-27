import { dist } from '../../shared/index.ts';
import type { BattleEvent, Side, Vec2, WeaponKind } from '../../shared/index.ts';
import { sim } from '../../sim/index.ts';

/** Something that can hit a man: a bullet that struck, or an explosion. `by` goes after "killed", `group` into the count. */
export interface Blow { tick: number; at: Vec2; by: string; group: string; reach: number; from?: Vec2 }
const BLAST: Record<Extract<BattleEvent, { type: 'explosion' }>['size'], [by: string, group: string, reach: number]> = {
  grenade: ['by a grenade', 'Grenades', 14], mortar: ['by a mortar shell', 'Mortars', 35], shell: ['by a shell', 'Shells', 45], heavy: ['by a heavy shell', 'Shells', 70], charge: ['by an explosion', 'Explosives', 25],
};
export function blowOf(e: BattleEvent): Blow | null {
  if (e.type === 'explosion') { const [by, group, reach] = BLAST[e.size]; return { tick: e.tick, at: e.at, by, group, reach }; }
  if (e.type !== 'shot' || !e.hit) return null;
  const kind = sim.weapons[e.weapon]?.kind;
  const [by, group] = kind === 'lmg' || kind === 'mmg' || kind === 'autoRifle' ? ['by a machine gun', 'Machine guns'] : kind === 'sniper' ? ['by a sniper', 'Snipers'] : kind === 'smg' ? ['at close range', 'Submachine guns'] : ['by a bullet', 'Rifles'];
  return { tick: e.tick, at: e.to, by, group, reach: 2.5, from: e.from };
}
/** Metres from a point to the way of a bullet, also behind its target. */
export function besideLine(from: Vec2, to: Vec2, p: Vec2): number {
  const [x, y] = [to.x - from.x, to.y - from.y];
  const len = Math.hypot(x, y) || 1;
  const along = ((p.x - from.x) * x + (p.y - from.y) * y) / len;
  return along < 0 ? Infinity : Math.abs((p.x - from.x) * y - (p.y - from.y) * x) / len;
}
/** What struck a man who fell here at this moment. */
export function struckBy(blows: Blow[], at: Vec2, tick: number): Blow | undefined {
  let best: Blow | undefined;
  let score = Infinity;
  for (const b of blows) {
    if (Math.abs(tick - b.tick) > 12) continue;
    let d = dist(b.at, at) / b.reach;
    // A bullet flies on past the man it was meant for. The shot that hit somebody at this very moment is the one, if he was near its line.
    if (d >= 1 && b.from && b.tick === tick) d = 1 + besideLine(b.from, b.at, at) / 1000;
    if (d < 1.03 && d < score) { best = b; score = d; }
  }
  return best;
}
const WORDS: [RegExp, string][] = [[/charge|geballte ladung/i, 'Explosives'], [/machine-gun fire/, 'Machine guns'], [/mortar fire/, 'Mortars'], [/grenade/, 'Grenades'], [/by the fire/, 'Burning fields'], [/a mine/, 'Mines'], [/a rocket/, 'Rockets'], [/by a shell/, 'Tanks and guns'], [/shell fire|artillery/, 'Shells'], [/explosion/, 'Explosives']];
const KINDS: Partial<Record<WeaponKind, string>> = { smg: 'Submachine guns', sniper: 'Snipers', autoRifle: 'Machine guns', pistol: 'Pistols' };
/** The cause as it stands in a man's book: "badly wounded by a bullet from an MP 40". */
export function causeIn(text: string): string | null {
  const gun = /charge/i.test(text) ? null : /a bullet from an? (.+)$/.exec(text)?.[1];
  if (gun) return KINDS[Object.values(sim.weapons).find((w) => w.name === gun)?.kind ?? 'rifle'] ?? 'Rifles';
  return WORDS.find(([re]) => re.test(text))?.[1] ?? null;
}
/** Every man who was hit, counted once. The most common cause comes first. `known` = what his own book says. Without it, what hit him first is looked up among the shots. */
export function countCauses(events: BattleEvent[], known: (soldier: string) => string | null = () => null): { group: string; hit: Record<Side, number> }[] {
  const by = new Map<string, Record<Side, number>>();
  const seen = new Set<string>();
  let recent: Blow[] = [];
  const falls: Extract<BattleEvent, { type: 'casualty' }>[] = [];
  const settle = (until: number) => {
    while (falls.length && falls[0]!.tick + 12 < until) {
      const f = falls.shift()!;
      const group = known(f.soldier) ?? struckBy(recent, f.at, f.tick)?.group ?? 'Something else';
      const n = by.get(group) ?? { allied: 0, axis: 0 };
      n[f.side]++;
      by.set(group, n);
    }
  };
  for (const e of events) {
    settle(e.tick);
    const b = blowOf(e);
    if (b) { recent.push(b); if (recent.length > 400) recent = recent.filter((x) => e.tick - x.tick < 60); }
    if (e.type === 'casualty' && !seen.has(e.soldier)) { seen.add(e.soldier); falls.push(e); }
  }
  settle(Infinity);
  const size = (x: { group: string; hit: Record<Side, number> }) => (x.group === 'Something else' ? -1 : x.hit.allied + x.hit.axis);
  return [...by].map(([group, hit]) => ({ group, hit })).sort((a, b) => size(b) - size(a));
}
