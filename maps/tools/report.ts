/** Checks a map against the list in docs/PLAN.md section 6. Usage: node maps/tools/report.ts <map> */
import { check } from '../../src/mapgen/check.ts';
import { composeAll } from '../../src/mapgen/compose.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';

for (const id of process.argv.slice(2)) {
  const { plan } = (await import(`../${id}/map.ts`)) as { plan: MapPlan };
  const t = performance.now();
  const made = composeAll(plan);
  const built = performance.now() - t;
  const r = check(plan, made);
  console.log(`\n${plan.name}: built in ${built.toFixed(0)} ms`);
  console.log(Object.entries(r.numbers).map(([k, v]) => `  ${k}: ${v}`).join('\n'));
  console.table(r.approaches);
  console.log(r.faults.length ? `FAULTS\n  ${r.faults.join('\n  ')}` : 'No faults');
  console.log(r.notes.length ? `Notes\n  ${r.notes.join('\n  ')}` : 'No notes');
}
