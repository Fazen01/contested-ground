/**
 * Can a tank really follow each way that the plan describes, by the real battle rules? Usage:
 *   node maps/tools/ways.ts [<map>...] [--vehicle panther] [--reach 20]
 * --reach is how many metres it may go aside. Compare the answer with what the notes of the map claim.
 */
import { mapgen } from '../../src/mapgen/index.ts';
import { follow, openGround } from './driving.ts';

const args = process.argv.slice(2);
const option = (name: string, or: string): string => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1]! : or);
const ids = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
for (const id of ids.length ? ids : mapgen.mapIds().filter((m) => m !== 'testfield')) {
  for (const w of follow(await openGround(id), option('vehicle', 'sherman'), Number(option('reach', '20')))) {
    const says = w.plan === undefined ? 'says nothing' : w.plan ? 'tanks' : 'no tanks';
    console.log(`${id.padEnd(12)} ${w.name.padEnd(46)} plan: ${says.padEnd(12)}  ${w.all ? 'yes' : `no, ${w.far} of ${w.total} m, stops at ${w.stops.x}, ${w.stops.y}`}`);
  }
}
