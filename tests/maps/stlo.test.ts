import { expect, it } from 'vitest';
import { plan } from '../../maps/stlo/map.ts';
import { openGround, reaches } from '../../maps/tools/driving.ts';
import { meetsTheStandard } from './standard.ts';

meetsTheStandard(plan);

// The idea of this map: tanks can only use the open street, men can only live in the other one.
it('keeps tanks out of the buried street', { timeout: 30_000 }, async () => {
  const buried = Array.from({ length: 60 }, (_, i) => ({ x: 118 + i * 7, y: 252 }));
  const open = [{ x: 420, y: 202 }, { x: 278, y: 194 }, { x: 110, y: 184 }];
  const ground = await openGround('stlo');
  for (const tank of ['sherman', 'stuart']) {
    expect(reaches(ground, tank, { x: 505, y: 211 }, buried)).toEqual([]);
    expect(reaches(ground, tank, { x: 505, y: 211 }, open)).toEqual(open);
  }
});
