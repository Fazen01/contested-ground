import type { BattleMap } from '../../shared/index.ts';
import { mapgen } from '../../mapgen/index.ts';

/**
 * A battle map takes up to a second and a half to build, a long campaign needs fourteen. Here they are built in other threads, several at a time,
 * so that the page never stands still, and every map only once. Everybody goes on calling `mapgen.loadMap`, also the campaign.
 */
interface Job { id: string; done: (m: BattleMap) => void; failed: (e: unknown) => void }
const maps = new Map<string, Promise<BattleMap>>();
const waiting: Job[] = [];
const idle: Worker[] = [];
let threads = 0;
const most = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
const here = mapgen.loadMap.bind(mapgen);

function next(): void {
  while (waiting.length && (idle.length || threads < most)) {
    const job = waiting.shift()!;
    const w = idle.pop() ?? (threads++, new Worker(new URL('./mapWorker.ts', import.meta.url), { type: 'module' }));
    // A thread that cannot start or fails is not used again, and the map is built on the page as before.
    const alone = () => { w.terminate(); threads--; here(job.id).then(job.done, job.failed); next(); };
    w.onerror = alone;
    w.onmessage = (e: MessageEvent<{ map?: BattleMap; error?: string }>) => {
      if (!e.data.map) return alone();
      idle.push(w);
      job.done(e.data.map);
      next();
    };
    w.postMessage(job.id);
  }
}
/** What the player waits for right now goes before what is only fetched in good time. */
function build(id: string, first: boolean): Promise<BattleMap> {
  let map = maps.get(id);
  if (!map) {
    map = new Promise<BattleMap>((done, failed) => { waiting[first ? 'unshift' : 'push']({ id, done, failed }); });
    maps.set(id, map);
    map.catch(() => maps.delete(id));
    next();
  } else if (first) {
    const k = waiting.findIndex((j) => j.id === id);
    if (k > 0) waiting.unshift(...waiting.splice(k, 1));
  }
  return map;
}
export function buildMapsInThreads(): void {
  if (typeof Worker === 'undefined') return;
  mapgen.loadMap = (id) => (mapgen.mapIds().includes(id) ? build(id, true) : here(id));
}
/** Fetches maps in good time. `tell` hears how many are ready. */
export async function fetchMaps(ids: string[], tell: (ready: number, of: number) => void = () => undefined): Promise<void> {
  const list = [...new Set(ids)].filter((id) => mapgen.mapIds().includes(id));
  let ready = 0;
  tell(0, list.length);
  await Promise.all(list.map((id) => build(id, false).then(() => tell(++ready, list.length))));
}
