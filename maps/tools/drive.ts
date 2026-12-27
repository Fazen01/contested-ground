/**
 * Can every tank really drive every road, by the real battle rules? Usage:
 *   node maps/tools/drive.ts <map>... [--vehicle stug3]
 */
import { driveAll, openGround } from './driving.ts';

const args = process.argv.slice(2);
const at = args.indexOf('--vehicle');
for (const id of args.filter((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1))) {
  const faults = driveAll(await openGround(id), at >= 0 ? [args[at + 1]!] : ['panther', 'sherman']);
  console.log(faults.length ? faults.map((f) => `${id}: ${f}`).join('\n') : `${id}: every road can be driven`);
}
