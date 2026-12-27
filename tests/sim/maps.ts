import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deserialize, serialize } from 'node:v8';
import { mapgen } from '../../src/mapgen/index.ts';
import type { BattleMap } from '../../src/shared/index.ts';

/**
 * Finished battle maps for tests. Building one takes about a second, reading it back a few milliseconds. They lie in `node_modules/.cache`, in a folder named after everything they are made from
 * (`maps/`, `src/mapgen/`, `src/shared/`), so a change to a map or to its tools builds them again. Every call gives a copy of its own.
 * What tests the building itself must call `mapgen.loadMap`.
 */
const HOME = join('node_modules', '.cache', 'contested-ground');

let folder = '';
function place(): string {
  if (folder) return folder;
  const sum = createHash('sha1').update(process.version);
  for (const root of ['maps', 'src/mapgen', 'src/shared']) {
    for (const f of (readdirSync(root, { recursive: true }) as string[]).filter((x) => /\.(ts|json)$/.test(x)).sort()) sum.update(f).update(readFileSync(join(root, f)));
  }
  folder = join(HOME, `maps-${sum.digest('hex').slice(0, 16)}`);
  if (!existsSync(folder)) {
    mkdirSync(folder, { recursive: true });
    // What nobody has asked for since yesterday.
    for (const old of readdirSync(HOME)) if (Date.now() - statSync(join(HOME, old)).mtimeMs > 24 * 3600 * 1000) rmSync(join(HOME, old), { recursive: true, force: true });
  }
  return folder;
}

export async function loadMap(id: string): Promise<BattleMap> {
  const file = join(place(), id);
  if (existsSync(file)) return deserialize(readFileSync(file)) as BattleMap;
  const map = await mapgen.loadMap(id);
  // Written aside first: tests run side by side, and nobody may read half a map.
  const aside = `${file}.${process.pid}.${Math.floor(performance.now() * 1000)}`;
  writeFileSync(aside, serialize(map));
  renameSync(aside, file);
  return map;
}
