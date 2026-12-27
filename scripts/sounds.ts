/** Writes docs/SOUNDS.md from the list in src/audio/sounds.ts, and says which files already exist. Also names every shout of the rules that has no voice yet. Usage: npm run sounds */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { ruleFor } from '../src/audio/lines.ts';
import { FIRST, SOUNDS } from '../src/audio/sounds.ts';

const dir = 'public/sounds';
const files = existsSync(dir) ? readdirSync(dir).filter((f) => !f.endsWith('.txt')) : [];
const have = (name: string) => files.filter((f) => new RegExp(`^${name}(-\\d+)?\\.(ogg|mp3|wav|m4a|webm|opus)$`).test(f)).length;
const groups = [...new Set(SOUNDS.map((s) => s.group))];
const total = SOUNDS.reduce((n, s) => n + s.variants, 0);
const firsts = SOUNDS.filter((s) => s.first === 1);

/** What is worth most and has no file yet. */
const next = FIRST.map((n) => SOUNDS.find((s) => s.name === n)!).filter((s) => !have(s.name)).slice(0, 12);

const text = `# Every sound the game needs

Written by \`npm run sounds\` from \`src/audio/sounds.ts\`. Change the list there, not here.

${SOUNDS.length} sounds, ${total} files with all variants. Start with the ${firsts.length} sounds marked **1** (${firsts.reduce((n, s) => n + s.variants, 0)} files): they carry most of a battle.

## Make these next

In this order: what is heard most in a battle and has no file yet (measured in an hour of fighting). The bench shows the same list under "To make next".

| | File name | Sounds like | Seconds | Loop | Variants |
|---|---|---|---|---|---|
${next.map((s, i) => `| ${i + 1} | \`${s.name}\` | ${s.like} | ${s.seconds} | ${s.loop ? 'yes' : ''} | ${s.variants} |`).join('\n')}

## How to add a sound

**On the sound bench:** \`npm run dev\`, then http://localhost:5173/?sounds (also in the settings, under Sound).

1. Choose a sound on the left. It is played, and its description is there to read or to copy for a sound generator.
2. Drop a recording on it, or record it with the microphone. Four shots in one recording become four files. Files that already have the right name can all be dropped at once, anywhere on the page.
3. The bench says what is wrong and mends what it can: silence at the beginning, too quiet, two channels, a loop one hears the seam of. What it cannot mend (cut off, too long) it says in red.
4. Hear it: alone, from 5 to 400 metres, and in the middle of a small fight with all the others.
5. "Keep" writes it to \`public/sounds/\` under the right name. "Put aside" moves a file to \`sounds-aside/\`. Nothing is overwritten or deleted.
6. Under the drop field stands where the recordings come from, and their licence. "Keep" writes it into \`docs/CREDITS.md\` as well.

**By hand:** name the file \`<name>-<number>.ogg\`, for example \`m1-near-1.ogg\`, \`m1-near-2.ogg\` (also fine: mp3, wav, m4a), put it in \`public/sounds/\`, write its source and licence in \`docs/CREDITS.md\`, and reload the page. No code needs to change. The bench checks these files too.

As many or as few variants as you like: the game uses the numbers it finds. A sound without a file keeps its temporary version.

## What every file should be like

- **Starts at once.** No silence before the sound, less than 5 milliseconds.
- **No room around it.** No added echo. The game adds distance, echo between hedges, direction and damping. The "far" sounds may have their own natural echo. That does not mean thin: a near shot has a low body behind its crack that dies away within 0.1 to 0.2 seconds. Without it one hears a click.
- **One thing only.** No music, no birds or wind behind a gunshot, no other shots.
- **Mono** for everything except the loops under "The place itself", which may be stereo. 44.1 or 48 kHz.
- **Loud, not clipped.** Highest peak around -1 dB. The game weighs every file when it loads and plays it as loud as its place among the others asks for, so nobody has to match the files to each other.
- **Loops** must join end to start without a click. Fade nothing.
- **Variants** should be the same thing recorded again, not a different weapon or voice character. Small differences are what makes it real.
- **Voices** are ordinary frightened men, 18 to 30 years old, not actors in a film. Shouted in open air. German lines by German speakers. Two to four words, clearly spoken: a voice that cannot be understood is worse than none, so listen to each of them.

"Near" is heard from about 10 to 80 metres. "Far" is heard from 250 metres and more. The game mixes them between. **The near ones are worth more:** as long as a weapon or an explosion has a near sound and no far one, the game makes the far one from it (duller, smeared out by hedges and houses).

${groups.map((g) => `## ${g}

| First | File name | Sounds like | Heard | Seconds | Loop | Variants | Have |
|---|---|---|---|---|---|---|---|
${SOUNDS.filter((s) => s.group === g).map((s) => `| ${s.first === 1 ? '**1**' : s.first} | \`${s.name}\` | ${s.like} | ${s.heard} | ${s.seconds} | ${s.loop ? 'yes' : ''} | ${s.variants} | ${have(s.name) || ''} |`).join('\n')}
`).join('\n')}`;
writeFileSync('docs/SOUNDS.md', text);
console.log(`docs/SOUNDS.md: ${SOUNDS.length} sounds, ${total} files, ${files.length} files exist`);

/** Every text in a call of shout(), with X where a name or a weapon is put in. */
function shouts(): string[] {
  const out: string[] = [];
  for (const file of readdirSync('src/sim').filter((f) => f.endsWith('.ts'))) {
    const code = readFileSync(`src/sim/${file}`, 'utf8');
    for (const m of code.matchAll(/shout\(\w[\w.]*, /g)) {
      const from = m.index + m[0].length;
      const call = code.slice(from, code.indexOf(';', from));
      for (const t of call.matchAll(/'((?:[^'\\]|\\.)*)'|`((?:[^`$]|\$\{(?:[^{}`]|`[^`]*`)*\})*)`/g)) {
        const text = (t[1] ?? t[2] ?? '').replace(/\$\{(?:[^{}`]|`[^`]*`)*\}/g, 'X').replace(/\\'/g, "'");
        // Longer texts only: the short ones are keys and names of kinds.
        if (/ |!/.test(text) && /^[A-Z]/.test(text) && /[a-z]{3}/.test(text)) out.push(text);
      }
    }
  }
  return out;
}
const silent = shouts().filter((t) => ruleFor(t) === undefined);
console.log(silent.length ? `No voice yet, add a rule in src/audio/lines.ts (null = nobody shouts it):\n  ${silent.join('\n  ')}` : 'Every shout of the rules has a voice, or is silent on purpose');
