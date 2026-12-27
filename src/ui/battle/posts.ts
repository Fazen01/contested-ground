import type { Post } from '../../shared/index.ts';

const WHERE: Record<Exclude<Post['behind'], 'open'>, string> = {
  bank: 'behind the bank', wall: 'behind the wall', hedge: 'in the hedge', ditch: 'in the ditch', trench: 'in the trench', house: 'in the house', thing: 'behind something solid', hole: 'in holes',
};
/** Less than that and he is counted among those who lie in the open. */
export const COVERED = 0.45;

/** What kind of place it is where they would end, in a few words. Nothing when the rules do not say. */
export function placeWords(posts: Post[]): { text: string; bad: boolean } | null {
  const n = posts.length;
  if (!n) return null;
  const good = posts.filter((p) => p.cover >= COVERED && p.behind !== 'open');
  if (!good.length) return { text: 'Nothing to lie behind there', bad: true };
  const by = new Map<Exclude<Post['behind'], 'open'>, number>();
  for (const p of good) if (p.behind !== 'open') by.set(p.behind, (by.get(p.behind) ?? 0) + 1);
  const [most, many] = [...by].sort((a, b) => b[1] - a[1])[0]!;
  const where = many >= good.length * 0.7 ? WHERE[most] : 'in cover';
  return { text: good.length === n ? (n === 1 ? where.charAt(0).toUpperCase() + where.slice(1) : `All ${where}`) : `${good.length} of ${n} ${where}`, bad: good.length * 3 < n };
}
