import { describe, expect, it } from 'vitest';
import { lineFor, ruleFor } from '../../src/audio/lines.ts';
import { VOICE_LINES } from '../../src/audio/sounds.ts';

describe('voices', () => {
  it('every rule leads to a voice that exists', () => {
    for (const text of ['Halt!', 'Alarm!', 'Mines here!', 'The house is burning!', 'Karl gets Hans going again', 'Those are our own shells!']) expect(VOICE_LINES[lineFor(text)!]).toBeDefined();
    expect(ruleFor('Something quite new')).toBeUndefined();
  });
  it.each([
    ['Halt! Who goes there?', 'halt'], ['Alarm! Everybody up', 'alarm'], ['That is our own fire! It goes right past our ears', 'ownfire'], ['A machine gun to the south-west! Taking cover', 'mg'],
    ['A tank to the north! Taking cover', 'tank'], ['Shells! Taking cover', 'pinned'], ['Pinned down by a machine gun in the house! Need covering fire', 'pinned'], ['Karl Ott is hit. Hans Weiss takes over', 'hit'],
    ['Karl Ott runs', 'panic'], ['Karl Ott stops Hans Weiss, who was running away', 'steady'], ['Karl Ott takes over the machine gun', 'yes'], ['Hans Weiss takes a prisoner', 'won'], ['Not a sound. Go!', null],
    ['The house is burning! Everybody out', 'burning'], ['Too exposed. Throw smoke first, or pin them with fire', 'no'],
  ])('%s', (text, line) => { expect(lineFor(text)).toBe(line); });
});
