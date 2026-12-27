# Every sound the game needs

Written by `npm run sounds` from `src/audio/sounds.ts`. Change the list there, not here.

198 sounds, 473 files with all variants. Start with the 42 sounds marked **1** (124 files): they carry most of a battle.

## Make these next

In this order: what is heard most in a battle and has no file yet (measured in an hour of fighting). The voices are not in it, they wait. The bench shows the same list under "To make next".

| | File name | Sounds like | Seconds | Loop | Variants |
|---|---|---|---|---|---|
| 1 | `steps-run` | Several men running over grass with full gear. Boots, canvas, a canteen. Only heard close. | 4 or more | yes | 1 |
| 2 | `steps-walk` | Several men walking carefully through grass. | 4 or more | yes | 1 |
| 3 | `carbine-near` | M1 carbine. Lighter and snappier than the Garand, almost a slap. Close and without any room around it, but not a click: behind the crack comes a short, low body that dies away within 0.1 to 0.2 seconds. | 0.4 to 1 |  | 3 |
| 4 | `amb-front` | The war beyond the hills: guns so far away that they are only a slow, uneven rumble. | 60 or more | yes | 1 |
| 5 | `engine-us-idle` | The same engine idling. Uneven and slow. | 6 or more | yes | 1 |
| 6 | `engine-us` | Sherman tank engine under load. A deep, even aircraft-engine roar with track squeal underneath. | 6 or more | yes | 1 |
| 7 | `mortar-incoming` | A mortar bomb in the last half second: a short fluttering whisper. | 0.5 |  | 3 |
| 8 | `digging` | Small shovels in hard earth, stones scraping. | 6 or more | yes | 1 |
| 9 | `crawl` | Men crawling. Cloth dragged through grass, slow breathing. | 4 or more | yes | 1 |
| 10 | `debris` | Earth, gravel and twigs falling back down after an explosion. | 1.5 to 3 |  | 3 |
| 11 | `blast-heavy-near` | Shell of 155 mm or a bomb. First a hard, tearing crash, as if the air itself broke, then a long, deep, terrible rumble. Not the rumble alone. | 3 to 5 |  | 4 |
| 12 | `gun-us-near` | 75 mm gun of a Sherman tank, or the 57 mm anti-tank gun. A hard bang with weight, dust shaken from the ground. | 1.5 to 2.5 |  | 3 |

## How to add a sound

**On the sound bench:** `npm run dev`, then http://localhost:5173/?sounds (also in the settings, under Sound).

1. Choose a sound on the left. It is played, and its description is there to read or to copy for a sound generator.
2. Drop a recording on it, or record it with the microphone. Four shots in one recording become four files. Files that already have the right name can all be dropped at once, anywhere on the page.
3. The bench says what is wrong and mends what it can: silence at the beginning, too quiet, two channels, a loop one hears the seam of. What it cannot mend (cut off, too long) it says in red.
4. Hear it: alone, from 5 to 400 metres, and in the middle of a small fight with all the others.
5. "Keep" writes it to `public/sounds/` under the right name. "Put aside" moves a file to `sounds-aside/`. Nothing is overwritten or deleted.
6. Under the drop field stands where the recordings come from, and their licence. "Keep" writes it into `docs/CREDITS.md` as well.

**By hand:** name the file `<name>-<number>.ogg`, for example `m1-near-1.ogg`, `m1-near-2.ogg` (also fine: mp3, wav, m4a), put it in `public/sounds/`, write its source and licence in `docs/CREDITS.md`, and reload the page. No code needs to change. The bench checks these files too.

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

## Small arms

| First | File name | Sounds like | Heard | Seconds | Loop | Variants | Have |
|---|---|---|---|---|---|---|---|
| **1** | `m1-near` | M1 Garand rifle. A sharp crack with a solid punch, and a hint of the action cycling. Close and without any room around it, but not a click: behind the crack comes a short, low body that dies away within 0.1 to 0.2 seconds. | near | 0.4 to 1 |  | 4 | 4 |
| 2 | `m1-far` | The same rifle from 300 m across fields. A flat pop, then a soft rolling echo between hedges. | far | 1 to 2.5 |  | 3 | 3 |
| **1** | `carbine-near` | M1 carbine. Lighter and snappier than the Garand, almost a slap. Close and without any room around it, but not a click: behind the crack comes a short, low body that dies away within 0.1 to 0.2 seconds. | near | 0.4 to 1 |  | 3 |  |
| 2 | `carbine-far` | The carbine from far away. A thin pop. | far | 1 to 2.5 |  | 2 |  |
| **1** | `kar98k-near` | Karabiner 98k rifle. One hard, heavy crack, a little deeper than the Garand. No action noise. Close and without any room around it, but not a click: behind the crack comes a short, low body that dies away within 0.1 to 0.2 seconds. | near | 0.4 to 1 |  | 4 | 4 |
| 2 | `kar98k-far` | The Karabiner from 300 m. A deep flat crack with an echo. | far | 1 to 2.5 |  | 3 | 3 |
| **1** | `thompson-near` | Thompson submachine gun, .45. One single shot. The game repeats it at the real rate, so it must start at once and end quickly. Dull and round, like a fist on a door. Close and without any room around it, but not a click: behind the crack comes a short, low body that dies away within 0.05 to 0.1 seconds. | near | 0.4 to 1 |  | 3 | 3 |
| 2 | `thompson-far` | The Thompson from 200 m. Soft, low knocks. | far | 1 to 2.5 |  | 2 | 2 |
| **1** | `mp40-near` | MP 40 submachine gun, 9 mm. One single shot. The game repeats it at the real rate, so it must start at once and end quickly. Hard and rattling, slower than most. Close and without any room around it, but not a click: behind the crack comes a short, low body that dies away within 0.05 to 0.1 seconds. | near | 0.4 to 1 |  | 3 | 3 |
| 2 | `mp40-far` | The MP 40 from 200 m. Hollow taps. | far | 1 to 2.5 |  | 2 | 2 |
| **1** | `bar-near` | Browning Automatic Rifle. One single shot. The game repeats it at the real rate, so it must start at once and end quickly. Like the Garand but heavier, with a mechanical clack. Close and without any room around it, but not a click: behind the crack comes a short, low body that dies away within 0.1 to 0.2 seconds. | near | 0.4 to 1 |  | 3 | 3 |
| 2 | `bar-far` | The BAR from 300 m. Steady heavy pops. | far | 1 to 2.5 |  | 2 | 2 |
| **1** | `browning-near` | Browning .30 machine gun. One single shot. The game repeats it at the real rate, so it must start at once and end quickly. Solid, even, workmanlike. About 8 shots a second. Close and without any room around it, but not a click: behind the crack comes a short, low body that dies away within 0.05 to 0.1 seconds. | near | 0.4 to 1 |  | 4 | 4 |
| 2 | `browning-far` | The Browning from 400 m. A calm, slow tapping. | far | 1 to 2.5 |  | 3 | 3 |
| **1** | `mg42-near` | MG 42 machine gun. One single shot. The game repeats it at the real rate, so it must start at once and end quickly. The game plays it 20 times a second, which must become the famous tearing sound, like ripping canvas. Very short, very sharp. Close and without any room around it, but not a click: behind the crack comes a short, low body that dies away within 0.05 to 0.1 seconds. | near | 0.4 to 1 |  | 4 | 4 |
| 2 | `mg42-far` | The MG 42 from 400 m. One shot of the distant tearing sound, dull and dry. | far | 1 to 2.5 |  | 3 | 3 |
| 3 | `mg34-near` | MG 34 in a tank. One single shot. The game repeats it at the real rate, so it must start at once and end quickly. Slower and rounder than the MG 42, 14 shots a second, muffled by the vehicle. Close and without any room around it, but not a click: behind the crack comes a short, low body that dies away within 0.05 to 0.1 seconds. | near | 0.4 to 1 |  | 3 |  |
| 3 | `mg34-far` | The MG 34 from far away. | far | 1 to 2.5 |  | 2 |  |
| 2 | `fifty-near` | Browning .50 machine gun. One single shot. The game repeats it at the real rate, so it must start at once and end quickly. Deep, slow and frightening, felt in the chest. 8 shots a second. Close and without any room around it, but not a click: behind the crack comes a short, low body that dies away within 0.1 to 0.2 seconds. | near | 0.4 to 1 |  | 3 |  |
| 2 | `fifty-far` | The .50 from 500 m. Heavy slow thuds. | far | 1 to 2.5 |  | 2 |  |
| 3 | `pistol-near` | Army pistol. A short, flat bang without much weight. Close and without any room around it, but not a click: behind the crack comes a short, low body that dies away within 0.05 to 0.1 seconds. | near | 0.4 to 1 |  | 2 |  |
| 3 | `pistol-far` | A pistol far away. A small pop. | far | 1 to 2.5 |  | 2 |  |
| 2 | `garand-ping` | The empty clip leaving an M1 Garand. A clear, small metal ping. Only heard very close. | near | 0.4 |  | 2 |  |
| 3 | `bolt` | A rifle bolt worked quickly: up, back, forward, down. Oiled steel. | near | 0.6 |  | 3 |  |
| **1** | `reload` | A magazine or belt changed in a hurry. Metal, canvas and a click. | near | 1 to 1.5 |  | 3 |  |

## Second campaign: Red Army weapons

| First | File name | Sounds like | Heard | Seconds | Loop | Variants | Have |
|---|---|---|---|---|---|---|---|
| 3 | `mosin-near` | Mosin-Nagant rifle. A long barrel and a hard, bright crack, sharper than the Karabiner. No action noise. Close and without any room around it, but not a click: behind the crack comes a short, low body that dies away within 0.1 to 0.2 seconds. | near | 0.4 to 1 |  | 3 |  |
| 3 | `mosin-far` | The Mosin from 300 m over snow. A clean crack and hardly any echo. | far | 1 to 2.5 |  | 2 |  |
| 3 | `ppsh-near` | PPSh-41 submachine gun. One single shot. The game repeats it at the real rate, so it must start at once and end quickly. Light and very fast, 15 a second. Together a high purr. Close and without any room around it, but not a click: behind the crack comes a short, low body that dies away within 0.05 to 0.1 seconds. | near | 0.4 to 1 |  | 3 |  |
| 3 | `ppsh-far` | The PPSh from 200 m. A quick rattle, like a stick along a fence. | far | 1 to 2.5 |  | 2 |  |
| 3 | `dp-near` | DP light machine gun, also in tanks. One single shot. The game repeats it at the real rate, so it must start at once and end quickly. Slow and even, 9 a second, a little hollow. Close and without any room around it, but not a click: behind the crack comes a short, low body that dies away within 0.05 to 0.1 seconds. | near | 0.4 to 1 |  | 3 |  |
| 3 | `dp-far` | The DP from 400 m. A calm tapping. | far | 1 to 2.5 |  | 2 |  |
| 3 | `sg43-near` | SG-43 machine gun on wheels. One single shot. The game repeats it at the real rate, so it must start at once and end quickly. Heavier and steadier than the DP, 10 a second. Close and without any room around it, but not a click: behind the crack comes a short, low body that dies away within 0.05 to 0.1 seconds. | near | 0.4 to 1 |  | 3 |  |
| 3 | `sg43-far` | The SG-43 from 500 m. Steady hammering behind a hill. | far | 1 to 2.5 |  | 2 |  |
| 3 | `ptrd-near` | PTRD anti-tank rifle, 14.5 mm. One enormous crack, more like a small gun than a rifle. Snow jumps from the ground. Close and without any room around it, but not a click: behind the crack comes a short, low body that dies away within 0.1 to 0.2 seconds. | near | 0.4 to 1 |  | 2 |  |
| 3 | `ptrd-far` | The anti-tank rifle from 400 m. A crack that stands out from everything else. | far | 1 to 2.5 |  | 2 |  |
| 3 | `gun-su-near` | 76 mm gun of a T-34, an SU-76 or a ZiS-3. A flat, violent bang. At short range the shell strikes before one hears the gun. | near | 1.5 to 2.5 |  | 3 |  |
| 3 | `gun-su-far` | The 76 mm gun from 600 m over open country. A hard bang, and little roll. | far | 1 to 2.5 |  | 2 |  |
| 3 | `engine-su` | T-34 under load. A hard, clattering diesel, and tracks that rattle and shriek. Heard long before it is seen. | anywhere | 6 or more | yes | 1 |  |
| 3 | `engine-su-idle` | The same diesel idling. Uneven knocking. | anywhere | 6 or more | yes | 1 |  |

## Second campaign: Tiger

| First | File name | Sounds like | Heard | Seconds | Loop | Variants | Have |
|---|---|---|---|---|---|---|---|
| 3 | `gun-88-near` | 8.8 cm gun of a Tiger. The heaviest gun in the game: a tearing crack and a blow in the chest. | near | 2 to 3 |  | 3 |  |
| 3 | `gun-88-far` | The 8.8 from a kilometre away. Everybody knows what it is. | far | 1 to 2.5 |  | 2 |  |

## Guns and rockets

| First | File name | Sounds like | Heard | Seconds | Loop | Variants | Have |
|---|---|---|---|---|---|---|---|
| 3 | `gun-light-near` | 37 mm tank gun, or the Soviet 45 mm gun. A vicious, high crack. | near | 1 to 1.5 |  | 2 |  |
| 3 | `gun-light-far` | The same gun from 500 m. | far | 1 to 2.5 |  | 2 |  |
| **1** | `gun-us-near` | 75 mm gun of a Sherman tank, or the 57 mm anti-tank gun. A hard bang with weight, dust shaken from the ground. | near | 1.5 to 2.5 |  | 3 |  |
| 2 | `gun-us-far` | The American gun from 600 m. A deep bang and a long roll. | far | 1 to 2.5 |  | 2 |  |
| 2 | `gun-de-near` | Long German 75 mm gun, Panther or PaK 40. Harder and sharper than the American gun. The crack hurts. | near | 1.5 to 2.5 |  | 3 |  |
| 2 | `gun-de-far` | The German gun from 600 m. A hard crack, then the roll. | far | 1 to 2.5 |  | 2 |  |
| 2 | `rocket-near` | Bazooka or Panzerschreck. A bang mixed with a rushing roar as the rocket leaves. | near | 1 to 2 |  | 2 |  |
| 2 | `rocket-far` | A rocket launched far away. A cough and a hiss. | far | 1 to 2.5 |  | 2 |  |
| **1** | `mortar-launch-near` | A mortar bomb dropped in the tube and thrown out. A hollow metallic thump. | near | 0.4 to 1 |  | 3 | 3 |
| 2 | `mortar-launch-far` | A mortar firing somewhere out of sight. A soft, hollow plop. The player should learn to fear it. | far | 1 to 2.5 |  | 2 | 2 |
| 3 | `rifle-grenade` | A grenade fired from a rifle. A dull bark, softer than a normal shot. | near | 0.6 |  | 2 |  |
| 3 | `grenade-throw` | A pin pulled and an arm swung. Metal click and cloth. | near | 0.7 |  | 2 |  |
| 2 | `smoke-pop` | A smoke grenade or shell: a small pop, then a long hiss that fades. | near | 4 to 6 |  | 2 |  |
| 3 | `flare` | A flare: pop high in the air, then faint fizzing. | far | 4 |  | 2 |  |
| 2 | `aircraft` | A fighter-bomber comes in low. Far away at first, then an engine that swells to a roar, tears over your head after about six of the ten seconds, drops in pitch and is gone. No bombs and no guns in it. | anywhere | 9 to 11 |  | 2 |  |

## Explosions

| First | File name | Sounds like | Heard | Seconds | Loop | Variants | Have |
|---|---|---|---|---|---|---|---|
| **1** | `blast-grenade-near` | Hand grenade in a field. A short hard thud, splinters singing, clods falling. | near | 1 to 2 |  | 4 | 4 |
| 2 | `blast-grenade-far` | A grenade beyond the next hedge. A flat thud. | far | 1 to 2 |  | 3 | 3 |
| **1** | `blast-mortar-near` | Mortar bomb landing. A sudden hard crash with fragments, no warning. Earth and stones rain down. | near | 1.5 to 3 |  | 4 | 4 |
| 2 | `blast-mortar-far` | A mortar bomb 300 m away. A dull crump. | far | 1.5 to 3 |  | 3 | 3 |
| **1** | `blast-shell-near` | Shell of 75 to 105 mm. A heavy crash that shakes the ground, long rain of earth. | near | 2 to 4 |  | 4 | 4 |
| 2 | `blast-shell-far` | An artillery shell half a kilometre away. A deep crump and a rolling echo. | far | 2 to 4 |  | 3 | 3 |
| **1** | `blast-heavy-near` | Shell of 155 mm or a bomb. First a hard, tearing crash, as if the air itself broke, then a long, deep, terrible rumble. Not the rumble alone. | near | 3 to 5 |  | 4 |  |
| 2 | `blast-heavy-far` | Heavy shells beyond the horizon. Felt more than heard. | far | 3 to 5 |  | 3 |  |
| 2 | `blast-charge-near` | Explosives set against a wall or hedge bank. A thick thump, then falling stones and earth. | near | 2 to 4 |  | 4 |  |
| 2 | `blast-charge-far` | A demolition charge far away. | far | 2 to 4 |  | 3 |  |
| **1** | `debris` | Earth, gravel and twigs falling back down after an explosion. | near | 1.5 to 3 |  | 3 |  |
| 2 | `collapse` | Part of a stone house falling in: a crack, sliding rubble, roof slates, dust settling. | anywhere | 3 to 5 |  | 2 |  |

## Passing and hitting

| First | File name | Sounds like | Heard | Seconds | Loop | Variants | Have |
|---|---|---|---|---|---|---|---|
| **1** | `incoming` | An artillery shell coming down near you. A rushing, falling whistle that gets louder and then stops, just before the explosion. | anywhere | 1.2 to 2 |  | 3 | 3 |
| **1** | `mortar-incoming` | A mortar bomb in the last half second: a short fluttering whisper. | near | 0.5 |  | 3 |  |
| 2 | `overhead` | Shells passing high above on their way to somebody else. Like a slow train or torn silk. | anywhere | 3 to 5 |  | 3 |  |
| **1** | `crack` | A bullet passing close: a sharp dry snap in the air, like a whip. No whistle. | near | 0.15 |  | 6 | 6 |
| **1** | `whiz` | A slower or tumbling bullet passing: a short buzz or zip. | near | 0.4 |  | 5 | 5 |
| 2 | `ricochet` | A bullet glancing off stone and singing away. Not the cowboy film sound: short and ugly. | near | 0.7 |  | 4 |  |
| **1** | `hit-earth` | A bullet hitting earth or a hedge bank. A dead slap. | near | 0.3 |  | 5 | 5 |
| 2 | `hit-stone` | A bullet hitting a stone wall. A crack and a spray of chips. | near | 0.4 |  | 4 |  |
| 2 | `hit-leaves` | Bullets tearing through leaves and twigs. | near | 0.4 |  | 4 |  |
| 3 | `hit-armour` | Rifle bullets on a tank. Dull rings, like hail on an iron stove. | near | 0.4 |  | 4 |  |
| 2 | `armour-bounce` | A shell bouncing off armour. A huge ringing clang, and the shell howling away. | anywhere | 1.5 |  | 3 |  |
| 2 | `armour-hit` | A shell going through armour. A flat, hard slam with a dull explosion inside. | anywhere | 1.5 |  | 3 |  |
| 3 | `track-break` | A tank track breaking and running off its wheels. Grinding and clattering steel. | near | 2 |  | 2 |  |

## Vehicles

| First | File name | Sounds like | Heard | Seconds | Loop | Variants | Have |
|---|---|---|---|---|---|---|---|
| 2 | `hedge-break` | A tank pushes through a hedge bank. Branches crack, roots tear, a small tree goes over, earth slides after it. | anywhere | 2 to 3 |  | 3 |  |
| **1** | `engine-us` | Sherman tank engine under load. A deep, even aircraft-engine roar with track squeal underneath. | anywhere | 6 or more | yes | 1 |  |
| **1** | `engine-us-idle` | The same engine idling. Uneven and slow. | anywhere | 6 or more | yes | 1 |  |
| 2 | `engine-de` | German tank engine under load. Higher and smoother than the American one, with a growl and squeaking tracks. | anywhere | 6 or more | yes | 1 |  |
| 2 | `engine-de-idle` | The same engine idling. | anywhere | 6 or more | yes | 1 |  |
| 3 | `engine-light` | Half-track or light tank driving. Lighter engine, rattling body. | anywhere | 6 or more | yes | 1 |  |
| **1** | `burning` | A burning vehicle or house. Crackling, a low roar, now and then a snap. | near | 10 or more | yes | 1 |  |

## Men moving

| First | File name | Sounds like | Heard | Seconds | Loop | Variants | Have |
|---|---|---|---|---|---|---|---|
| **1** | `steps-run` | Several men running over grass with full gear. Boots, canvas, a canteen. Only heard close. | near | 4 or more | yes | 1 |  |
| **1** | `steps-walk` | Several men walking carefully through grass. | near | 4 or more | yes | 1 |  |
| 3 | `steps-snow` | Several men walking through frozen snow. Every step breaks the crust. On a quiet night this gives them away. | near | 4 or more | yes | 1 |  |
| 3 | `steps-reeds` | Several men pushing through dry reeds taller than they are. Stalks scrape on canvas and snap, one after the other. There is no way to do it quietly. | near | 4 or more | yes | 1 |  |
| 3 | `steps-water` | Several men wading through a ford, up to the knees. Slow, heavy, and far too loud. | near | 4 or more | yes | 1 |  |
| **1** | `crawl` | Men crawling. Cloth dragged through grass, slow breathing. | near | 4 or more | yes | 1 |  |
| **1** | `noise-men` | Somebody close by who does not want to be heard. One single small noise: a twig, cloth against leaves, a mess tin that knocks once, a word cut short. Nobody sees him. This is the sound that makes a whole company hold its breath. | near | 0.4 to 1.2 |  | 6 | 6 |
| **1** | `digging` | Small shovels in hard earth, stones scraping. | near | 6 or more | yes | 1 |  |

## Voices

| First | File name | Sounds like | Heard | Seconds | Loop | Variants | Have |
|---|---|---|---|---|---|---|---|
| **1** | `voice-us-yes` | They got an order and accept it. Short and flat. "Yes, sir!" / "On it." / "Moving!" | near | 0.5 to 1.5 |  | 3 |  |
| **1** | `voice-de-yes` | They got an order and accept it. Short and flat. "Jawohl!" / "Verstanden!" / "Los!" | near | 0.5 to 1.5 |  | 3 |  |
| 2 | `voice-us-no` | They refuse. Tense, not disrespectful. "We can't do it!" / "Not without smoke!" / "No way across!" | near | 0.5 to 1.5 |  | 3 |  |
| 2 | `voice-de-no` | They refuse. Tense, not disrespectful. "Unmöglich!" / "Nicht ohne Nebel!" / "Das geht nicht!" | near | 0.5 to 1.5 |  | 3 |  |
| **1** | `voice-us-contact` | They see the enemy. "Contact!" / "I see them!" / "Over there!" | near | 0.5 to 1.5 |  | 3 | 2 |
| **1** | `voice-de-contact` | They see the enemy. "Feind voraus!" / "Da drüben!" / "Amis!" | near | 0.5 to 1.5 |  | 3 |  |
| 2 | `voice-us-mg` | A machine gun opens fire at them. "Machine gun!" / "MG! Get down!" | near | 0.5 to 1.5 |  | 2 |  |
| 2 | `voice-de-mg` | A machine gun opens fire at them. "MG-Feuer!" / "Deckung! MG!" | near | 0.5 to 1.5 |  | 2 |  |
| 2 | `voice-us-tank` | They see a tank. "Tank!" / "Tank! Take cover!" | near | 0.5 to 1.5 |  | 2 |  |
| 2 | `voice-de-tank` | They see a tank. "Panzer!" / "Panzer von vorn!" | near | 0.5 to 1.5 |  | 2 |  |
| **1** | `voice-us-pinned` | Pinned down. Shouted over fire. "We're pinned!" / "We can't move!" / "Heads down!" | near | 0.5 to 1.5 |  | 3 |  |
| **1** | `voice-de-pinned` | Pinned down. Shouted over fire. "Wir liegen fest!" / "Feuerschutz!" / "Köpfe runter!" | near | 0.5 to 1.5 |  | 3 |  |
| 2 | `voice-us-cover` | The leader wants fire. "Covering fire!" / "Pour it on!" / "Keep firing!" | near | 0.5 to 1.5 |  | 3 |  |
| 2 | `voice-de-cover` | The leader wants fire. "Feuerschutz geben!" / "Feuer frei!" / "Weiterfeuern!" | near | 0.5 to 1.5 |  | 3 |  |
| **1** | `voice-us-hit` | A friend is hit. "He's hit!" / "Man down!" / "Medic!" | near | 0.5 to 1.5 |  | 3 |  |
| **1** | `voice-de-hit` | A friend is hit. "Er ist getroffen!" / "Sanitäter!" / "Mann verwundet!" | near | 0.5 to 1.5 |  | 3 |  |
| **1** | `voice-us-pain` | A man is hit. No words. Short. Never comic, never long. (a short cry) / (a grunt, then breath) / (a stifled groan) | near | 0.5 to 1.5 |  | 3 |  |
| **1** | `voice-de-pain` | A man is hit. No words. Short. Never comic, never long. (a short cry) / (a grunt, then breath) / (a stifled groan) | near | 0.5 to 1.5 |  | 3 |  |
| 3 | `voice-us-ammo` | Nearly out of ammunition. "I'm low!" / "Need ammo here!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-de-ammo` | Nearly out of ammunition. "Munition!" / "Kaum noch Munition!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-us-grenade` | A grenade is thrown. "Grenade!" / "Fire in the hole!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-de-grenade` | A grenade is thrown. "Handgranate!" / "Achtung, Handgranate!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-us-assault` | They go in. Angry and afraid at once. "Go, go, go!" / "Come on!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-de-assault` | They go in. Angry and afraid at once. "Auf! Vorwärts!" / "Drauf!" | near | 0.5 to 1.5 |  | 2 |  |
| 2 | `voice-us-back` | They leave. "Fall back!" / "Get out of here!" | near | 0.5 to 1.5 |  | 2 |  |
| 2 | `voice-de-back` | They leave. "Zurück!" / "Absetzen!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-us-panic` | Nerve is gone. "I can't, I can't!" / "Get me out!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-de-panic` | Nerve is gone. "Ich kann nicht mehr!" / "Weg hier!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-us-surrender` | They give up. "Don't shoot!" / "We give up!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-de-surrender` | They give up. "Nicht schießen!" / "Kamerad!" | near | 0.5 to 1.5 |  | 2 |  |
| 2 | `voice-us-halt` | A sentry at night has heard something. Loud, sharp, afraid to be right. "Halt! Who goes there?" / "Halt! Password!" | near | 0.5 to 1.5 |  | 2 |  |
| 2 | `voice-de-halt` | A sentry at night has heard something. Loud, sharp, afraid to be right. "Halt! Wer da?" / "Halt! Parole!" | near | 0.5 to 1.5 |  | 2 |  |
| 2 | `voice-us-alarm` | He wakes the others. "Everybody up! They're here!" / "On your feet!" | near | 0.5 to 1.5 |  | 2 |  |
| 2 | `voice-de-alarm` | He wakes the others. "Alarm! Alles raus!" / "Aufstehen! Sie sind da!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-us-ownfire` | Their own side shoots at them, or past their ears. "Cease fire! That's us!" / "Those are ours!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-de-ownfire` | Their own side shoots at them, or past their ears. "Feuer einstellen!" / "Das sind unsere!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-us-mines` | Somebody has found one, or trodden on one. Everybody stands still. "Mines! Nobody move!" / "Hold it! Mines!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-de-mines` | Somebody has found one, or trodden on one. Everybody stands still. "Minen! Stehen bleiben!" / "Halt! Minen!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-us-burning` | The house or the field around them burns. "Fire! Get out!" / "Out, out, out!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-de-burning` | The house or the field around them burns. "Es brennt! Raus hier!" / "Alles raus!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-us-steady` | A leader brings a frightened man back. Firm and close, not a parade ground. "Stay with me!" / "You're all right." | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-de-steady` | A leader brings a frightened man back. Firm and close, not a parade ground. "Ruhig, Junge!" / "Bleib bei mir!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-us-flank` | The enemy is no longer in front of them but beside them. Urgent, and with a direction in it. "They're going around us!" / "Watch the flank!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-de-flank` | The enemy is no longer in front of them but beside them. Urgent, and with a direction in it. "Die umgehen uns!" / "Achtung, Flanke!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-us-hatches` | Inside a tank: bullets strike the armour, and the commander pulls his head in. Close and hollow, with the engine around it. "Button up!" / "Hatches! Hatches!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-de-hatches` | Inside a tank: bullets strike the armour, and the commander pulls his head in. Close and hollow, with the engine around it. "Luken dicht!" / "Köpfe rein!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-us-lead` | The officer is gone, and a sergeant takes the platoon. Loud enough for thirty men, and calm enough to be believed. "I have the platoon!" / "On me! On me!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-de-lead` | The officer is gone, and a sergeant takes the platoon. Loud enough for thirty men, and calm enough to be believed. "Auf mein Kommando!" / "Ich übernehme den Zug!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-us-won` | The enemy runs. Relief, not triumph. "They're pulling out!" / "We got it." | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-de-won` | The enemy runs. Relief, not triumph. "Sie gehen zurück!" / "Geschafft." | near | 0.5 to 1.5 |  | 2 |  |
| 2 | `groan` | A badly wounded man lies in the grass and nobody has come yet. One long, low breath with a voice in it, through closed teeth. No word, no scream, never comic. Heard between two shots, when it is quiet. | near | 1.5 |  | 4 |  |

## Second campaign: Red Army voices

| First | File name | Sounds like | Heard | Seconds | Loop | Variants | Have |
|---|---|---|---|---|---|---|---|
| 3 | `voice-su-yes` | They got an order and accept it. Short and flat. "Есть!" / "Понял!" / "Пошли!" | near | 0.5 to 1.5 |  | 3 |  |
| 3 | `voice-su-no` | They refuse. Tense, not disrespectful. "Не пройдём!" / "Без дыма никак!" / "Там верная смерть!" | near | 0.5 to 1.5 |  | 3 |  |
| 3 | `voice-su-contact` | They see the enemy. "Немцы!" / "Вон они!" / "Противник впереди!" | near | 0.5 to 1.5 |  | 3 |  |
| 3 | `voice-su-mg` | A machine gun opens fire at them. "Пулемёт!" / "Пулемёт! Ложись!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-su-tank` | They see a tank. "Танк!" / "Танки на дороге!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-su-pinned` | Pinned down. Shouted over fire. "Прижали нас!" / "Головы не поднять!" / "Прикройте огнём!" | near | 0.5 to 1.5 |  | 3 |  |
| 3 | `voice-su-cover` | The leader wants fire. "Прикрывай!" / "Огонь!" / "Не прекращать огонь!" | near | 0.5 to 1.5 |  | 3 |  |
| 3 | `voice-su-hit` | A friend is hit. "Ранен!" / "Санитар!" / "Его задело!" | near | 0.5 to 1.5 |  | 3 |  |
| 3 | `voice-su-pain` | A man is hit. No words. Short. Never comic, never long. (a short cry) / (a grunt, then breath) / (a stifled groan) | near | 0.5 to 1.5 |  | 3 |  |
| 3 | `voice-su-ammo` | Nearly out of ammunition. "Патроны!" / "Патроны кончаются!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-su-grenade` | A grenade is thrown. "Граната!" / "Гранатой его!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-su-assault` | They go in. Angry and afraid at once. "Вперёд!" / "Ура!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-su-back` | They leave. "Отходим!" / "Назад!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-su-panic` | Nerve is gone. "Не могу больше!" / "Уходим отсюда!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-su-surrender` | They give up. "Не стреляйте!" / "Сдаюсь!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-su-halt` | A sentry at night has heard something. Loud, sharp, afraid to be right. "Стой! Кто идёт?" / "Стой! Пароль!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-su-alarm` | He wakes the others. "Тревога! Подъём!" / "Вставай! Немцы!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-su-ownfire` | Their own side shoots at them, or past their ears. "Не стреляй! Свои!" / "Это наши бьют!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-su-mines` | Somebody has found one, or trodden on one. Everybody stands still. "Мины! Стоять!" / "Осторожно, мины!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-su-burning` | The house or the field around them burns. "Горим! Выходи!" / "Огонь! Все наружу!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-su-steady` | A leader brings a frightened man back. Firm and close, not a parade ground. "Держись!" / "Спокойно, я рядом." | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-su-flank` | The enemy is no longer in front of them but beside them. Urgent, and with a direction in it. "Обходят!" / "Обходят нас сбоку!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-su-hatches` | Inside a tank: bullets strike the armour, and the commander pulls his head in. Close and hollow, with the engine around it. "Закрыть люки!" / "Люк закрой!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-su-lead` | The officer is gone, and a sergeant takes the platoon. Loud enough for thirty men, and calm enough to be believed. "Слушай мою команду!" / "Взвод, слушай меня!" | near | 0.5 to 1.5 |  | 2 |  |
| 3 | `voice-su-won` | The enemy runs. Relief, not triumph. "Отходят!" / "Взяли." | near | 0.5 to 1.5 |  | 2 |  |

## The place itself

| First | File name | Sounds like | Heard | Seconds | Loop | Variants | Have |
|---|---|---|---|---|---|---|---|
| **1** | `amb-day` | Normandy fields in July, morning. Larks high up, a blackbird, insects in the grass. Stops when the shooting starts. | anywhere | 60 or more | yes | 1 | 1 |
| 2 | `amb-dawn` | First light. A few birds waking, far apart, damp and still. | anywhere | 60 or more | yes | 1 |  |
| 2 | `amb-night` | Summer night in the country. Crickets, an owl far away, nothing else. | anywhere | 60 or more | yes | 1 |  |
| **1** | `amb-wind` | Light wind in hedges and high grass. Always there, very quiet. This is what silence sounds like. | anywhere | 60 or more | yes | 1 | 1 |
| 3 | `amb-wind-hard` | Strong wind over open ground. For the bare ridge, and for winter. | anywhere | 60 or more | yes | 1 |  |
| 2 | `amb-rain` | Steady rain on leaves and helmets. | anywhere | 60 or more | yes | 1 |  |
| **1** | `amb-front` | The war beyond the hills: guns so far away that they are only a slow, uneven rumble. | far | 60 or more | yes | 1 |  |
| 2 | `amb-river` | A cold river in flood, fifteen metres wide, no waterfall and no rapids: a broad, calm rushing with small gurgles at the bank. The game places it where the water is, so record it close. | near | 30 or more | yes | 1 |  |
| 3 | `once-crow` | Crows over a snowy field. Two or three hoarse calls, far apart, and nothing after them. | far | 3 |  | 3 |  |
| 3 | `once-owl` | An owl, once, from a wood that nobody can see. | far | 3 |  | 1 |  |
| 3 | `once-cow` | A cow somewhere, calling because nobody has milked her. | far | 2 |  | 2 |  |
| 2 | `whisper` | Two men whispering on the other side of a thick hedge, a few steps away. Only breath and consonants, no word can be understood, in no language. A pause in the middle, as if they listened themselves. | near | 3 |  | 3 |  |
| 3 | `once-dog` | A farm dog barking two or three times, far off. | far | 2 |  | 2 |  |
| 3 | `once-bell` | One stroke of a village church bell, far away. | far | 4 |  | 1 |  |

## Interface

| First | File name | Sounds like | Heard | Seconds | Loop | Variants | Have |
|---|---|---|---|---|---|---|---|
| 2 | `ui-click` | A pencil tapped on a map board. Tiny and dry. | anywhere | 0.05 |  | 3 | 3 |
| 2 | `ui-confirm` | A quick pencil stroke on paper. An order has been written down. | anywhere | 0.2 |  | 3 | 3 |
| 2 | `ui-refuse` | Two dull knocks on wood. Not possible. | anywhere | 0.25 |  | 2 | 2 |
| 2 | `ui-page` | A stiff sheet of paper turned over. | anywhere | 0.5 |  | 3 | 3 |
| 3 | `ui-stamp` | A rubber stamp set down on a document. | anywhere | 0.3 |  | 1 |  |

## Your men, before the battle

| First | File name | Sounds like | Heard | Seconds | Loop | Variants | Have |
|---|---|---|---|---|---|---|---|
| 2 | `kit-rifle` | A rifle taken up: a hand on wood, the sling, a small click of metal. | near | 0.4 |  | 3 |  |
| 2 | `kit-gun` | A machine gun set down on its legs with the belt hanging. Heavier than a rifle, loose links. | near | 0.6 |  | 2 |  |
| 2 | `kit-tube` | A steel tube or a base plate set on hard ground. Hollow and heavy. | near | 0.6 |  | 2 |  |
| 2 | `kit-small` | A pistol or a grenade weighed in the hand. Short. | near | 0.2 |  | 2 |  |
| 2 | `kit-hatch` | A steel hatch on a tank closed by hand. Thick metal, no ring. | near | 0.5 |  | 2 |  |
| 2 | `kit-fall-in` | Four or five men with full kit take their places on a gravel road, then stand still. | near | 1.5 |  | 3 |  |
| 2 | `kit-leave` | The same men walk off, out of hearing. | near | 1.5 |  | 2 |  |
