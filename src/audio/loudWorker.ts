import { fromNear } from './far.ts';
import { weigh } from './loud.ts';
import type { Weighing } from './loud.ts';
import { withOvertones } from './small.ts';

/**
 * A thread that makes finished recordings ready: overtones for those that small speakers could not play, and their weight among the others. `bang` = a
 * short sound of the battle, `far` = make the sound of that name from them as well.
 */
export interface Ready { name: string; trims: number[]; made?: Float32Array[]; rate: number }
interface Me { onmessage: ((e: MessageEvent<Weighing & { bang: boolean; far?: string }>) => void) | null; postMessage(m: Ready, move?: Transferable[]): void }
const me = self as unknown as Me;
const hand = (name: string, parts: Float32Array[], rate: number, changed: boolean) => {
  const trims = weigh({ name, parts, rate });
  me.postMessage({ name, trims, rate, ...(changed && { made: parts }) }, changed ? parts.map((p) => p.buffer) : []);
};
me.onmessage = ({ data: { name, parts, rate, bang, far } }) => {
  const distant = far ? parts.map((x) => { const y = fromNear(x, rate); return withOvertones(y, rate) ?? y; }) : null;
  const rich = bang ? parts.map((x) => withOvertones(x, rate)) : [];
  hand(name, parts.map((x, i) => rich[i] ?? x), rate, rich.some(Boolean));
  if (distant) hand(far!, distant, rate, true);
};
