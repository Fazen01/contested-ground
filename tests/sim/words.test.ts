/** The same news in other words. */
import { expect, it } from 'vitest';
import { ruleFor } from '../../src/audio/lines.ts';
import { matterOf, otherWords } from '../../src/sim/words.ts';

const PLAIN = [
  'Karl Ott is hit. Hans Weiss takes over', 'Shells! Taking cover', 'Nothing moves there any more. Holding fire', 'Nothing stirs there any more. Holding fire', 'We are back in position', 'Ambush! Open fire',
  'A machine gun to the south-west! Taking cover', 'A machine gun in the house to the north! Taking cover', 'A tank to the north! Taking cover', 'Riflemen to the east! Taking cover',
  'Riflemen in the house to the east! Taking cover', 'We take our wounded man along', 'Firing blind. Nobody sees where they land', 'On target. Firing for effect',
  'That is our own fire! It goes right past our ears', 'They have the range! Somebody must be watching us. Out of here', 'They have the range! Out of here', 'Going in!',
  'Only 3 of us left. We are getting out of here', '"Medic!" Somebody to the west calls for help. We have hit one', 'Found more ammunition',
];

it('what the men say often can be said in several ways, and every one of them has the same voice', () => {
  for (const text of PLAIN) {
    const m = matterOf(text);
    expect(m, text).toBeGreaterThanOrEqual(0);
    const all = new Set([0, 1, 2].map((turn) => otherWords(text, m, turn)));
    expect(all.size, text).toBeGreaterThan(1);
    for (const way of all) {
      expect(way).not.toContain('$');
      expect(ruleFor(way), way).toBe(ruleFor(text));
    }
  }
  expect(matterOf('Mines! Nobody moves. Engineers can clear them')).toBe(-1);
});
