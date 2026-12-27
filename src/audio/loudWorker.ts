import { fromNear } from './far.ts';
import { weigh } from './loud.ts';
import type { Weighing } from './loud.ts';

/** A thread that weighs finished recordings, because a minute of birds takes a moment to listen through. `far` = make the sound of that name from them as well. */
interface Me { onmessage: ((e: MessageEvent<Weighing & { far?: string }>) => void) | null; postMessage(m: unknown, move?: Transferable[]): void }
const me = self as unknown as Me;
me.onmessage = ({ data: { name, parts, rate, far } }) => {
  me.postMessage({ name, trims: weigh({ name, parts, rate }) });
  if (!far) return;
  const made = parts.map((x) => fromNear(x, rate));
  me.postMessage({ name: far, trims: weigh({ name: far, parts: made, rate }), made, rate }, made.map((m) => m.buffer));
};
