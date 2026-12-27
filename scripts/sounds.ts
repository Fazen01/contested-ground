/** Writes docs/SOUNDS.md from the list in src/audio/sounds.ts, and says which files already exist. Also names every shout of the rules that has no voice yet. Usage: npm run sounds */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { ruleFor } from '../src/audio/lines.ts';
import { SOUNDS } from '../src/audio/sounds.ts';

const dir = 'public/sounds';
const files = existsSync(dir) ? readdirSync(dir).filter((f) => !f.endsWith('.txt')) : [];
const have = (name: string) => files.filter((f) => new RegExp(`^${name}(-\\d+)?\\.(ogg|mp3|wav|m4a|webm|opus)$`).test(f)).length;
const groups = [...new Set(SOUNDS.map((s) => s.group))];
const total = SOUNDS.reduce((n, s) => n + s.variants, 0);
const firsts = SOUNDS.filter((s) => s.first === 1);

const text = `# Every sound the game needs

Written by \`npm run sounds\` from \`src/audio/sounds.ts\`. Change the list there, not here.

${SOUNDS.length} sounds, ${total} files with all variants. Start with the ${firsts.length} sounds marked **1** (${firsts.reduce((n, s) => n + s.variants, 0)} files): they carry most of a battle.

## How to add a sound

1. Name the file \`<name>-<number>.ogg\`, for example \`m1-near-1.ogg\`, \`m1-near-2.ogg\`. Also fine: mp3, wav, m4a.
2. Put it in \`public/sounds/\`. No code needs to change. Reload the page.
3. Listen to it on the sound page: \`npm run dev\`, then http://localhost:5173/?sounds. It shows which sounds are files and which are still temporary.
4. Write its source and licence in \`docs/CREDITS.md\`.

As many or as few variants as you like: the game uses the numbers it finds. A sound without a file keeps its temporary version.

## What every file should be like

- **Starts at once.** No silence before the sound, less than 5 milliseconds.
- **Dry.** No added echo or room. The game adds distance, echo between hedges, direction and damping. The "far" sounds may have their own natural echo.
- **One thing only.** No music, no birds or wind behind a gunshot, no other shots.
- **Mono** for everything except the loops under "The place itself", which may be stereo. 44.1 or 48 kHz.
- **Loud, not clipped.** Highest peak around -1 dB. The game sets the balance between sounds.
- **Loops** must join end to start without a click. Fade nothing.
- **Variants** should be the same thing recorded again, not a different weapon or voice character. Small differences are what makes it real.
- **Voices** are ordinary frightened men, 18 to 30 years old, not actors in a film. Shouted in open air. German lines by German speakers.

"Near" is heard from about 10 to 80 metres. "Far" is heard from 250 metres and more. The game mixes them between.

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
        if (/ |!/.test(text) && /^[A-Z]/.test(text)) out.push(text);
      }
    }
  }
  return out;
}
const silent = shouts().filter((t) => ruleFor(t) === undefined);
console.log(silent.length ? `No voice yet, add a rule in src/audio/lines.ts (null = nobody shouts it):\n  ${silent.join('\n  ')}` : 'Every shout of the rules has a voice, or is silent on purpose');
