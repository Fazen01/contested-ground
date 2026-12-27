import type { BattleResult, Side } from '../../shared/index.ts';
import type { QuickChoice } from './quick.ts';

/** How the quick battles at one place have gone, for one side and one task. `fewest` = own men lost in the best of the battles won. */
export interface Fought { won: number; lost: number; fewest?: number }
const KEY = 'contested-ground.fought';
const nameOf = (map: string, player: Side, attack: boolean): string => `${map}/${player}/${attack ? 'attack' : 'defend'}`;
const all = (): Record<string, Fought> => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Fought>; } catch { return {}; }
};
export const foughtAt = (map: string, player: Side, attack: boolean): Fought | undefined => all()[nameOf(map, player, attack)];
/** Whoever defends has won when nobody has. */
export const isWon = (c: Pick<QuickChoice, 'player' | 'attack'>, r: Pick<BattleResult, 'winner'>): boolean => r.winner === c.player || (r.winner === 'none' && !c.attack);
export function noteBattle(c: QuickChoice, r: BattleResult): void {
  const book = all();
  const key = nameOf(c.map, c.player, c.attack);
  const was = book[key] ?? { won: 0, lost: 0 };
  const won = isWon(c, r);
  const { dead, wounded, captured } = r.losses[c.player];
  const cost = dead + wounded + captured;
  book[key] = won ? { ...was, won: was.won + 1, fewest: Math.min(was.fewest ?? Infinity, cost) } : { ...was, lost: was.lost + 1 };
  try { localStorage.setItem(KEY, JSON.stringify(book)); } catch { /* Not important. */ }
}
