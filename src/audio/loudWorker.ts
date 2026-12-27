import { weigh } from './loud.ts';
import type { Weighing } from './loud.ts';

/** A thread that weighs finished recordings, because a minute of birds takes a moment to listen through. */
interface Me { onmessage: ((e: MessageEvent<Weighing>) => void) | null; postMessage(m: unknown): void }
const me = self as unknown as Me;
me.onmessage = ({ data }) => { me.postMessage({ name: data.name, trims: weigh(data) }); };
