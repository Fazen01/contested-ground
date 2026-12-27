import { mapgen } from '../../mapgen/index.ts';

/** A second thread that builds one battle map after the other. See mapThreads.ts. */
interface Me { onmessage: ((e: MessageEvent<string>) => void) | null; postMessage(m: unknown, move?: Transferable[]): void }
const me = self as unknown as Me;
me.onmessage = ({ data: id }) => {
  mapgen.loadMap(id).then(
    (map) => me.postMessage({ id, map }, [map.ground.h.buffer, map.surface.buffer]),
    (e: unknown) => me.postMessage({ id, error: String(e) }),
  );
};
