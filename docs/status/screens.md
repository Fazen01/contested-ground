# E. Screens and sound

Active run: s5m2 since 2026-12-26T22:48Z

**Decided by the player, 27 December 21:25 UTC: this area is being finished. Read the first wish under "Wishes from others" before anything else. No new features. Other areas: please send no new wishes here, only faults.**

## Done

- Visual style (`src/ui/base.css`): what you read is paper, what waits is dark, three pencils (blue own, red enemy, yellow your choice). Type: Overpass for reading, Old Standard for map names, La Belle Aurore for notebook notes
- `src/ui/parts/sheet.ts` draws any battle map as a printed 1940s map sheet. Used in the menu, quick battle, army screen, loading and result. The small map of a battle is its own, calmer drawing (`parts/pocket.ts`)
- `src/ui/parts/plates.ts`: drawings of all weapons at true scale. `vehicles.ts`: the same for vehicles, with an armour plan. `icons.ts`: team symbols and orders
- Main menu, quick battle, army screen (drag or double-click, gaps in words, weapon pages), loading, placement, battle, result with the battle drawn again
- Battle controls: click or box to choose, right-click to go or fire, hold right for the order wheel, keys on every order button, path coloured by danger, sight line with L, signals, support, speeds, slow-down, first contact pauses
- Settings, saved games (a battle is kept as its start and the player's orders), export and import as a file, a copy every 30 seconds of play
- `The first hedge`: a battle that teaches, `src/ui/battle/guide.ts` and `src/ui/game/lesson.ts`
- Area map of the campaign (`src/ui/area/`): real ground around Saint-Lô from `public/area/saint-lo.json`, front line, battlegroups, orders as pencil arrows, supply, diary. `flow.ts` leads from orders to
  battles, the army screen with the real teams, the result and back. Both campaigns can be played: `?go=campaign&id=firstfive` or `saintlo`, `&side=german`
- Key moments of a battle can be watched again on the ground with both sides visible (`src/ui/screens/replay.ts`, from `game/recorder.ts`)
- Army screen shows the 3D team from Look (`TeamStage`), with a switch to drawings of the weapons or the armour
- Result screen tells what the enemy commander had in mind (`src/ui/game/enemyplan.ts`, only after the battle)
- Field manual in the menu and in the pause menu (`src/ui/screens/manual.ts`)
- **`npm run walk`** goes through the whole game with a real mouse and fails on any error in the page, and on anything that runs out of its frame or the window at 1280x720, 1536x960 and 1920x1080 (parts: menu, quick, save, campaign, pocket; add a folder name for pictures). Run it before every push that touches a screen: types and tests cannot see a broken layout
- The company's book and the ground of each place on the area map
- Detail can change in the middle of a battle, and the game offers less detail when the picture stays slow
- Tests for my logic in `tests/ui`: saving and going on, the recording, forces, front line, a sound for every weapon
- Orders one after the other: Shift for corners of a path, Ctrl for a new order after the last one. Reserves are listed and announced
- Army screen: weapons, boots and hatches are heard, and a team's slip travels to its platoon. The place is heard behind menu, area map and loading (`audio.mood`)
- Before a battle (`src/ui/game/expected.ts`): a red arrow shows where the enemy comes from, a red line the ground he holds. Texts for the enemy exist for both ways round (`enemy` and `turned` in `places.ts`)
- The player's teams get a first place from `ai.deploy` with a steady officer (`run.ts`). A saved battle keeps its own placement
- Key 4 lets time run until something happens or everybody is in place. One slip for each team, with one line each for losses, nerve and shouts
- When the light changes within an hour and a quarter, the corner with the clock says so ("First light in 56 min"). The border is the one of the rules (`daylight` in `src/sim`)
- Pointing at a red sign tells what is known about that enemy, how old it is, and which own teams could hit him from where they are (`src/ui/battle/intel.ts`). Tanks: what a shell would do to the side they show
- Water is heard where it lies (`nearWater` in `src/audio/index.ts`), men wade through fords, crows in winter and owls at night
- A staff officer helps new players on the area map (`src/ui/area/staff.ts`), like the sergeant in a battle: one word at a time, each once
- When the rules throw an error, the player gets a page with a way on: back one minute, let the officers finish it (campaign), or the menu (`stuck()` in `battle/screen.ts`). The walk part `save` tries it
- After a quick battle "Change sides" fights it from over there, against the men one has just led (`plan.turn` in `src/ui/index.ts`, saved as `against`)
- Quick battle: every place of a front in sight, ticks where something has been won (`game/record.ts`), "Surprise me"
- **`npm run clicks`** (`scripts/clicks.ts`): four players who click at random through every screen, from the menu to the end of a campaign. `scripts/flatRender.ts` takes the place of the 3D picture, so it is fast without a graphics card
- **`npm run monkey`**: random player orders on every map. It found two crashes in the rules on its first morning
- Second campaign, `korsun`: real ground in snow (`public/area/korsun.json`), the way out as a yellow line that is barred where a place is missing (`wayOut` in `src/ui/area/ground.ts`, only from what everybody can see), short names for divisions,
  and words for every region that fit either side at any hour. Villages that borrow a battle map get true names there (`groundOf`). The sheet in the menu is that of the last quick battle
- Voices: `src/audio/lines.ts` says which shout fits which text of the rules. `npm run sounds` lists the texts nobody has thought about
- After a battle the sergeant says what cost men and what saved them (`src/ui/game/afterwards.ts`), worked out from the recording. A click shows the moment on the map
- The result page: the frame is as high as the map asks for, and what the enemy had in mind stands under it. Each line shows its moment on the map. A test fails when `src/ai` pushes a note
  that `src/ui/game/enemyplan.ts` has no sentence for
- The loading page shows how far the graphics card has got with its programs (`watchCard` in `battle/settle.ts`), and says after six seconds why the first time takes long. Browsers that cannot tell keep the moving bar
- Saved games: the browser is asked to keep them for good, and when it keeps nothing the menu and the area map say so (`cannotKeep` in `saves.ts`)
- Columns that go on fade out at the end (`.scroll` in `base.css`). A picture that is no longer shown must be given back with `letGo(canvas)` (`parts/dom.ts`), or it stays on the graphics card
- README.md with three pictures (`docs/pictures`), taken from the real game at 1920x1200
- Going to another page stops time and sound. When the graphics card loses the picture it is built again. A browser without WebGL 2 gets plain words
- Resting on a man in the team's page tells who he is (age, home, character, what he has done). `E` takes you to where something has happened
- What men see is asked through `src/ui/battle/look.ts`: `Battle.sight` measures from the point itself, and a man behind a hedge bank looks over it. Never call `battle.sight` directly for people
- The page of a tank shows hull and gun as they point, armour and what still works. Every page tells what is left (rounds, grenades, smoke), and the Smoke order shows how many
- The result page counts what hit the men (`src/ui/game/causes.ts`). The company's book shows what each man is like
- What the game keeps by itself has one place for battles and one for every campaign (`autoSlot` in `saves.ts`), so a quick battle does not cost anybody his campaign
- The second front is in the lists (`SECOND_CAMPAIGN`, `WAITING`): Red Army and Tiger with sounds, shouts, drawings, forces and words. `places.ts` says for each place who fights there (`against`), whether it is winter, and what a
  side no longer has (`gone`: no guns for the Germans at the Gniloy Tikich). or that tanks decide there (`armour`: size of force, and the teams taken first). `templatesAt(map, side)` in `forces.ts` is the one list of who can be somewhere: no Tiger near Saint-Lô, no paratroopers at Korsun
- Mines are marked on the map and in the way ("Through the mines!"). Artillery can be called by the map, and the order says how far off it may fall. Quick battles last as long as their ground asks for (`minutesFor`)
- A chosen man on the army stage is shown by the camera, with his name over his head (`TeamStage.mark`)
- A word from the sergeant (`src/ui/battle/sergeant.ts`): short notes for new players, each once, at the moment they matter (pinned, shells, a guess on the map, signals...). Can be switched off, and brought back in the settings
- The army screen of a quick battle begins with the force the player took the last time (`game/kept.ts`), with the officers' choice and an empty company beside it
- Riding: with men on foot chosen, a right click on an own tank or half-track sends them up. The tank's page says who is on it
- The first page of a campaign (`src/ui/area/intro.ts`): the area map on the first morning from both sides, who you lead, and the aims. Meanwhile the battle maps are built
- Battle maps are built in other threads (`src/ui/game/mapThreads.ts` puts itself in place of `mapgen.loadMap`), and so are the temporary sounds (`src/audio/synthWorker.ts`). The page does not stand still
- The last page of a campaign (`src/ui/area/ending.ts`, story in `retell.ts`): the front day by day on the area map, the battles, who is worth remembering, the dead by the place where they fell
- Orders that wait for a signal are drawn as a plan, with their sign and the number of the signal
- Fill the whole screen (menu and settings). Closing the page in the middle of a battle keeps a copy and asks first
- Sound system with temporary sounds, `docs/SOUNDS.md` (written by `npm run sounds`)
- **The sound bench** (`?sounds`, or Settings, Sound), for the player who makes the real sounds: `src/ui/screens/sounds.ts`. Recordings are dropped on it or recorded there, checked and mended (`src/audio/check.ts`: late start,
  too quiet, two channels, seam of a loop, several shots in one recording), heard alone, from 5 to 400 m and in six small fights (`src/audio/scenes.ts`), and kept under the right name as Ogg (`src/audio/ogg.ts`).
  Writing into `public/sounds/` is done by the dev server (`vite.config.ts`), only for names on the list. Nothing is overwritten or deleted, files put aside go to `sounds-aside/`. A built game offers a download instead

## Weak right now

- The new battle screen, the pages of the men and the real bar on the loading page have only been seen on machines without a graphics card. Worth a look on the laptop: is the lower edge comfortable to use, and
  does the bar on the loading page move (`watchCard`)?
- Photographs on the pages of the men are taken only where the browser prepares graphics programs beside the page (`quietly` in `parts/photo.ts`), so not on machines without a graphics card. For pictures: set `globalThis.takePhotos`
- The player makes the final sounds now and listens to them. Whatever comes finds its level by itself (`loud.ts`). The mix as a whole has never been heard by me, only measured: if weapons drown the voices or the wind is too loud, change `level` in `sounds.ts`, not the files

## Next, in this order


1. (first version done) Style, battle controls, battle information, placement, result, army screen, menu, quick battle. Keep improving them by playing.
2. (done) Army screen with the 3D team, weapons and armour on paper. Result: watch a highlight in 3D.
3. (done) Settings, saves with export to file.
4. (first version done) The area map: a staff map that comes alive, regions, front line, battlegroups, supply, orders.
5. (first version done) Sound system: when each sound plays, how loud, distance, echo, direction, many at once, and silence. **The final sound files are made by the player** (gunshots, explosions, engines, shouts, wind, birds). Use simple temporary sounds, don't spend time polishing them, and load every sound from `public/sounds/` by file name so that files can be swapped without touching code. Early on, write `docs/SOUNDS.md`: a table of every sound the game needs with file name, what it should sound like, near or far, length, loop or not, and how many variants.
6. (first version done) A first battle that teaches, with two teams and one hedge.
7. Play the whole way from menu to result with a real mouse in the browser after every larger change, and report faults to the right area.

## Wishes from others

- **From the player, 27 December 21:25 UTC: finish, and then stop.** The screens are good and everything on the list has at least a first version. More small extras would make them crowded. This goes before rules 7 and 10 in `docs/SESSIONS.md`. Finish what is half done, then only these, in this order:
  1. **Calm the slips on the battle map** (`src/ui/battle/messages.ts`). The player's picture of Saint-Lô, 19:34: one mortar attack, and four slips lie over the fight. Two of them come from the same team, and the one of Platoon HQ Fuller lies far above him, right below a Sherman, as if the tank were speaking.
     Two slips at the same time at most (`SHOWN` is 4), the weightiest first. A question that waits for an answer comes before all others and keeps its buttons. One team never has two. Several teams under the same shells become one slip: "Mortar fire: 1 killed, 3 hit".
     Ordinary news is one short line, the rest is there when the pointer rests on it. A slip lies right beside its team. If there is no room, a thin line leads from it to the team. What is not shown is still in the list (`J`). Try it with a heavy mortar attack on several teams, and look at the pictures.
  2. **Take away or shorten** what a player does not need during a fight: messages, offers, small sentences and signs. When in doubt, less.
  3. **Mend only the faults you already know** (the player, 27 December 21:56 UTC). Do not search for more. At the end run `npm run walk`, `npm run clicks` and the full check once: they must pass, and only what they show is mended.
  4. **Then stop.** Write down what is weak, set the active run to `none`, and end. The hourly schedule of this area is switched off, so nobody takes over. Final sounds that still come are put in by the player's own session.
All of these are done. What is worth keeping about them:

- [battle] **Two small teams can become one** (`src/ui/game/together.ts`): "Join" (K) at the end of the order row for a team that has lost men and has four or fewer left, only when somebody close by would make ten or fewer. It is an order of its own, because players often send a team right beside another one. Whoever cannot be joined is pale meanwhile, and the hint says why.
  Afterwards the team has no tile and no sign any more, and whoever had chosen it has chosen the other one. **An offer can carry its order** (`shout.offer`, shared): its slip stays 16 seconds and has a button with the yes. It can be any order (`Order`): fire of a mortar, joining others, or fire of a battery. As long as the pointer rests on the slip the map shows the way or the target (`meant` in `screen.ts`). Y says yes to the last one. A squad that asks if it may go back gets two answers, "Go back" and "You stay" (`hold` without a place, `toldToStay` in the rules). "Somebody is whispering ... Grenades?" has its own sound (`whisper`, from where they lie, without words, 10 dB above the wind) and "Grenades" on its button.
- **Where would they lie?** (`src/ui/battle/posts.ts`, `postsAt` in `screen.ts`, `Battle.posts` in the rules, half a millisecond): a dot for every man at the end of the way, full behind something solid, a red ring in the open, and a few words about the place ("4 of 6 behind the bank"). While teams are placed before a battle it is shown as soon as `posts` takes a fourth value, `facing` (wish of 27 December, 21:15).
- **The wounded are heard** (`wounded` in `src/audio/index.ts`, sound `groan`, no words): from close by, between the shots, one after the other, and it stops when somebody is with them. 9 dB above the wind, 10 below a shout. It has a temporary sound and belongs to the voices, so it waits like them.
- **Decided by the player, 27 December: the voices wait.** "Make these next" and the bench name only sounds without voices (`toMake` in `sounds.ts`). The temporary voices are played quieter and muffled, as if from further away, so that nobody expects words from them. A file changes that by itself.
- **From the player: 88 more final sounds.** All of them sit at their place without any work on the files. For the deep ones: `src/audio/small.ts` measures what a laptop speaker (nothing below about 200 Hz) leaves of a sound. Whatever would lose more than 5 dB there gets overtones made from its own
  deep part, in the thread that weighs the files, so nothing in `public/sounds/` changes. 13 files need it: all `blast-shell-near`, `blast-grenade-far`, `mp40-far`, and one or two of `blast-mortar-far`, `blast-shell-far`, `mortar-launch-far`. Measured through such a speaker a shell comes at -18 dB now
  (it was -25), a mortar bomb at -16, a grenade at -20. The bench writes "overtones" beside them. **To make again: only `thompson-far-1`** (over after 14 ms, a click; the game leaves such a file out by itself as long as there is another one, `clicks` in `index.ts`). Everything else can stay, as far as numbers can tell.
- **The mix, measured with the real files** (`npm run listen`: single things at known distances, rendered through the game's own desk). Before, a hard limiter made bombs and rifles equally loud and lifted the wind: the quiet stood at -26, a firefight at -23. Now the limiter only holds back the loudest moments
  and gently, weapons have their own room (`BATTLE` in `index.ts`), and the ambience goes down to 40% while somebody shoots close by and comes back within some seconds. Quiet -40, a rifle beside you -20, a bomb near -14, a shout -21, and no peak above 0.8. The order (`level` in `sounds.ts`): shell, bomb,
  grenade, rifle, carbine, submachine gun, passing bullet, strike in the earth, steps. A test keeps it (`tests/ui/bench.test.ts`, "the mix").
- **From the player: the first final sounds** (`mg42-near`, `blast-mortar-near`, `crack`, `amb-day`). Their levels take care of themselves now, these and all that follow: `src/audio/loud.ts` weighs every file when it is loaded (in a thread of its own, with the filters of ITU-R BS.1770, the
  loudest eighth of a second) and plays it as loud as the temporary sound it replaces, never more than 12 dB up or down and never over the top. `level` in `sounds.ts` stays the place of a sound among the others. Measured: the MG 42 comes 2 to 4 dB up, the mortar bombs 3 to 4 down, the passing
  bullets 6 to 8 up, the morning 4 up (for a loop the loudest moment counts as well as the average, or three birds in a minute would shout). The bench shows it beside each file. Every near shot is now described with a low body behind its crack that dies away within 0.1 to 0.2 s (0.05 to 0.1 for fast weapons), and the bench says so in red when a "shot" is over in a hundredth of a second.
  A weapon or an explosion with a near file and no far one gets its far sound made from the near one (`far.ts`), so the near ones are worth more than the far ones.
  `docs/SOUNDS.md` begins with "Make these next": twelve sounds without a file in the order of how much of a battle they are (`FIRST` in `sounds.ts`, counted in an hour of fighting). The bench has the same under "To make next".
  All voices have two to four words now, because the generator stumbles over longer ones: `voice-us-contact` is "Contact!", "I see them!" (file 2), "Over there!" (file 3). The player listens to every voice.
- From Maps: `airfield` and `lysyanka` are in the lists, with the forces from their notes (`share`, `armour.first` and `gone` in `places.ts`). No tank for a defence that would spend half of its points on it, and no second platoon command for half a dozen teams (`suggestForce`). A place can bring its own weather now (`weather` in `places.ts`), because without the fog nobody gets across this one. The Germans have no artillery and no vehicles there, as in its notes.
- **From the player: blood, without gore.** `settings.blood` ("Blood" under Picture, on from the start) is given to the renderer before every picture as `BattleScene.blood`, so it works at once, also in the middle of a battle and when moments are watched again (the recorder keeps
  `bleeding`). Look draws it. The page of a team says "Bleeds badly" beside the man, who must be helped first and what helps, and the strip says "Norris is bleeding". A man who is down is grey, only the dead are struck out.
- [battle] `VehicleView.open`: "Hatches shut, they see little" on the page of a tank, "Hatches shut" on the strip, a sentence in the note on an enemy tank in sight, a sentence in the manual (`eyesOf` in `words.ts`). New voices: `hatches` and `flank` ("They are going around us!").
- [battle] **The field after the battle** (`Battle.after`): `src/ui/battle/quietField.ts`. The panels fade, the place itself is heard again (`audio.over`), one strip at the lower edge says how it ended, and time goes on at speed 1 until "Count the men".
  Resting on a man of either side tells his name, age, home, weapon, what became of him, and his deed of that day. A click on one of ours opens his page. Two links in the strip lead from one of our fallen to the next, and to their guns. Own signs are not drawn, the red ones stay: there one sees where that gun was.
- [enemy] The odds of a campaign: three buttons on its first page (`src/ui/area/intro.ts`), and a sentence on its last.
- [battle] The character of a leader (`leaderKind` in `src/ui/game/people.ts`): a word behind his name in the company's list, first in what the sergeant writes about him, and a sentence on the page of the team in battle.
- [battle] A sergeant who has taken the platoon over (`acting`): a pennant on his sign and his tile, "Leads the platoon" on the strip, a sentence on the page of the team, a shout of its own (`lead`), and he directs guns like an officer.
- [battle] Smoke from a chimney (`hearths`): a hint when the pointer is on the house, and a paragraph in the manual. The pause of a machine gun is in the manual as well.
- [battle] Small human moments (`quiet`): `src/ui/battle/moments.ts`. A scrap of notebook paper beside the man, nine seconds, one at a time, no sound, no click, not in the reports, and gone when somebody shoots within 90 m.
- [battle] Fog that lifts: "The fog is lifting" stands beside the clock while it goes, the clock always tells the weather of now, and the briefing of a morning in fog says that nobody knows how long it stays (`mayLift`).
- [battle] `npm run check` runs its tests with `--no-isolate`. New shouts are found by `npm run sounds`.
- From Maps: all eight places of the second campaign are in the lists (words, forces, the area map). The staff map draws reeds with upright strokes, the small map in their own colour.
- **From the player: medals, promotions and a page for every man** (three parts, see also Battle and Enemy). Your part: **showing it**.
  - **A page for each soldier**, reached from the army screen, "The men" in battle and "Meet the men" on the area map: face, home, age, rank, what he is like, his battles as a short diary, wounds, medals with their citation.
  - **After a battle:** who did something worth remembering (`deeds`), who was wounded, who died. In a campaign also a quiet page when medals or promotions arrive, one man at a time, never a shower of rewards.
  - **A page for the fallen** of the campaign: names, day, place, and a click to the man himself. Calm and respectful, no score.
  - Draw the medals and ribbons yourself, small but recognisable, German ones without the swastika. List what they are based on in `docs/CREDITS.md`.
  - [battle] **Deeds are there** (`Deed` in `src/shared/units.ts`): they come with the result, `day` empty. `text` has no subject and starts small: show it behind the name, or as "He " + text + ".". Three or four in a battle, both
    sides together. New shouts without a voice so far, all of them worth one: "X is going out to get Y!", "X has brought Y in", "X stays at the gun until the others are away!", "X is coming after them now",
    "X gets the rifle team moving again", "X is the only one left, and he will not give way".
  - (enemy) The campaign gives them now. On the man: `medals` (`id`, `day`, `place`, `text` is the citation, the same id twice = given twice, for Americans an oak leaf cluster), `wounds`, and his `history` has "Received the ..." and
    "Promoted to ...". `MEDALS` from `src/campaign/index.ts` says what each is for: `bravery`, `wound` or `badge`. Day `0` = from before the campaign.
    For the quiet page in the morning: `state.honours` with `given`, `side` = the player and `medal.day` = today. That is none on most days, one to three on some. **Leave promotions to corporal and Obergefreiter
    out of that page** (there are up to a dozen a day in the long campaign) and show the others, from sergeant up. `posthumous` = he had fallen before it came. Entries without `given` must not be shown.
    The dead and captured of the player's side have their whole record in `Fallen.man`, the wounded who were sent home in `state.hospital`. Old saved games have none of this.
  - In a single battle outside a campaign only the page after the battle is needed. The new fields are optional, so show nothing where they are missing.
- **From the player: medals, promotions and a page for every man.** My part is built and waits for the others to fill it (Battle: `deeds`, Enemy: `medals`, ranks, `Fallen.man`). Tried with made-up ones:
  - The page of a man (`src/ui/parts/soldier.ts`): opened by "His page" on the army screen, a click on a man in "The men" in battle, a name on the page after a battle, "Meet the men" on the area map, and the
    names of the fallen. His photograph is taken on the ground of the army screen and printed in grey (`parts/photo.ts`). Without the detail for it there is an empty frame.
  - Thirteen medals and their ribbons (`parts/medals.ts`), true to scale. After a battle the greatest `deeds` stand first under "Remembered".
  - What comes with the post (`src/ui/area/honours.ts`): one man at a time before the area map, those who died first, new ranks together on one last sheet.
  - The fallen (`src/ui/area/fallen.ts`): from the diary on the area map, by day and place.
- **From the player: the panels covered too much ground, and the small map was hard to read. Done on 27 December, please have a look:**
  - `docs/pictures/battle.jpg` is the new battle screen, `battle-men.jpg` the same with the page of the men open (`I`, or a click on "The men"), `battle-map.jpg` with the large map (`N`).
  - Measured at 1920x1200, every pixel under a panel counted once: **11 % with a team chosen, 7 % without** (before: 35 %). With five messages at once on the map it is 15 and 11 %, with the page of the men open 18 %. No letters became smaller.
  - Four layouts were tried with the same moment of the same battle (`docs/pictures/layouts.jpg`): the list in the left corner, everything in one column on the right, and two rows along the
    lower edge. The last one won, because the upper three quarters of the picture are free and all that belongs together lies together: in the corner the whole battle (mood, time, map), beside it the
    company as a row of tiles, above that the chosen team and its orders. Orders and signals never move.
  - A tile is sign, men and name. Trouble makes it red, a red line under the name means hardly any ammunition, a yellow number that it waits for that signal. Resting on it tells the rest.
  - Reports are slips on the map, where they happened, and fade. The list of all of them opens with `J`.
  - The small map (`src/ui/parts/pocket.ts`) was compared with an aerial photograph of the real ground (`docs/pictures/small-map.jpg`). The drawn one is better: in the photograph water and roads sink into the
    green. Blue = own teams, yellow = chosen, red and full = seen, red and hollow = a guess, rings = the places and who holds them, a point in the ring = this one decides. `N` makes it large, then hides it.

- [battle] Small human moments between two fights (`quiet`): **done** (`src/ui/battle/moments.ts`). A scrap of notebook paper beside the man, in handwriting, nine seconds. One at a time, no sound, no click, not in the
  reports, and gone when somebody shoots within 90 m. If the place is outside the picture it waits 25 seconds for the player to look there.
- From Look: the 3D team for the army screen is ready. `const stage = await render.createTeamStage(canvas)`, then `stage.show(team, season)`, `stage.showWeapon(id | null)`, `stage.pick(x, y)`.
  It turns when dragged and comes closer with the wheel by itself. Give the canvas a real size in CSS (at least 900 x 560 looks good) and call `dispose()` when the screen closes.
- From the player: the final sounds are made outside this project. Build the sound system and `docs/SOUNDS.md`, with temporary sounds only (see the sound item in the list).
- [enemy] **The campaign is ready to be connected** (`src/campaign/index.ts`, tests in `tests/campaign`). Two campaigns: `firstfive` ("One River, One Hill", 6 days,
  four maps, start here) and `saintlo` (13 days, 14 regions; regions without a finished battle map borrow a similar one). How to use it:
  1. `await loadCampaign(id)` once, also after loading a saved game. `campaign.start(id, side, seed)`. The state is plain JSON, 0.5 MB in the short campaign, 1.3 MB in the long one.
  2. Collect at most one order per group plus `assignSupport` for the batteries. `campaign.allowed(state, side)` lists every legal order, `campaign.explain(state, order)`
     gives the reason for one that is not. `support` and `scout` need a `target` region.
  3. `campaign.advance(state, orders)` moves both sides (the computer plans by itself) and returns the battles. For each: play it, or `campaign.settle(state, battle)`
     for "let the officers do it". Then `state = campaign.finish(state, battle, result)`. The clock moves on by itself after the last one (`state.pending` is empty).
  4. `battle.pool` and `battle.points` are for the army screen: replace `battle.setup.forces[side].teams` with the player's choice. The computer's side needs `ai.deploy` as usual.
  5. Worth showing: `state.diary` (new lines after every step), `state.fallen`, `state.hospital`, `campaign.supplyLine(state, group)` as a line on the map, `goalsOf(id)` for the aim,
     `story` of each group, `outcome` at the end. A battle map returns with its old damage: `setup.scars`.
- [battle] New sentences without a voice yet (`src/audio/lines.ts`): "Stop firing! That was one of our own who hit us!" and "That was our own grenade!" (ownfire), "They have found us! Shooting back" (cover),
  "Karl Ott has another prisoner to watch" and "They have gone from here. The place is empty" (won), "They have left. Only those who fell are still here" and "We are in, but there are only 3 of us left" (said
  quietly), "We had to stop short of it" (no), "A prisoner talks: a machine gun at the mill, and mines 100 metres to the south of us" (said quietly, but it is worth a card of its own: it puts marks on
  the map). Prisoners now walk to the rear alone with their hands up (`nerve: 'surrendered'`, moving)

## Notes for whoever continues

- Thought about and left out: building the battlefield while the player still chooses men. `createBattleScene` needs only the map, but the page then stands still four times for up to a second (measured without a graphics card, Hill 192, medium), and the first picture, which costs most, needs the battle anyway
- Memory was measured: after six battles in a row only the menu is alive (13 MB). A test that keeps a handle to a page element (`waitForFunction` that returns one) makes it look like a leak.
- Teams are named after the man who led them when the battle began: call `tellApart(teams)` on every new screen that shows teams.
- Look at a screen quickly with the address: `?go=lesson|quick|army|battle|result&map=hill192&seed=5&quality=low`. The list is at the top of `src/ui/index.ts`.
- In `npm run dev` the running battle is `globalThis.battleScreen`. Tests in the browser can step the rules fast with `battleScreen.run.step()` and then
  look at the screen. Drawing without a graphics card is slow, so use `quality=low` and a window of about 1536x960 for tests of controls.
- My part costs about 0.2 ms per frame for the marks on the map. Everything in the panels is updated four times a second.
- Class names are shared by all screens, so a new name must belong to one place. `tests/ui/styles.test.ts` fails when two sheets use the same one.
- A new battle map needs its words in `src/ui/game/places.ts` (title, ground, task and enemy for both sides), written from the Briefing in its `NOTES.md`.
- Do not run browser tests and `npm run check` at the same time on a small machine. Tests then fail because of time limits, not because of faults.
- `src/ui/game/words.ts` has every word for game values. Change words there, not in the screens.
