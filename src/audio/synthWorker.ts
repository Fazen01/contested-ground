import { SOUNDS, variantsOf } from './sounds.ts';
import { synth } from './synth.ts';

/** A second thread that makes the temporary sounds, one after the other in the order they are asked for. All of them take some seconds. */
interface Me { onmessage: ((e: MessageEvent<string[]>) => void) | null; postMessage(m: unknown, move?: Transferable[]): void }
const me = self as unknown as Me;
me.onmessage = ({ data }) => {
  for (const name of data) {
    const d = SOUNDS.find((x) => x.name === name);
    if (!d) continue;
    const parts = Array.from({ length: variantsOf(d) }, (_, i) => synth(d.temp, Boolean(d.loop), i));
    me.postMessage({ name, parts }, parts.map((p) => p.buffer));
  }
};
