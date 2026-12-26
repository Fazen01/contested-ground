import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { mapgen } from '../../src/mapgen/index.ts';

it('every real map has its notes and its test', () => {
  for (const id of mapgen.mapIds().filter((m) => m !== 'testfield')) {
    expect(existsSync(`maps/${id}/NOTES.md`), `maps/${id}/NOTES.md`).toBe(true);
    expect(existsSync(`tests/maps/${id}.test.ts`), `tests/maps/${id}.test.ts`).toBe(true);
  }
});
