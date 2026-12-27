# E. Screens and sound

Active run: s5m2 since 2026-12-26T22:48Z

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
- Nobody has listened to the sounds with ears, only measured them, and they are temporary on purpose (`docs/SOUNDS.md`)

## Next, in this order


1. (first version done) Style, battle controls, battle information, placement, result, army screen, menu, quick battle. Keep improving them by playing.
2. (done) Army screen with the 3D team, weapons and armour on paper. Result: watch a highlight in 3D.
3. (done) Settings, saves with export to file.
4. (first version done) The area map: a staff map that comes alive, regions, front line, battlegroups, supply, orders.
5. (first version done) Sound system: when each sound plays, how loud, distance, echo, direction, many at once, and silence. **The final sound files are made by the player** (gunshots, explosions, engines, shouts, wind, birds). Use simple temporary sounds, don't spend time polishing them, and load every sound from `public/sounds/` by file name so that files can be swapped without touching code. Early on, write `docs/SOUNDS.md`: a table of every sound the game needs with file name, what it should sound like, near or far, length, loop or not, and how many variants.
6. (first version done) A first battle that teaches, with two teams and one hedge.
7. Play the whole way from menu to result with a real mouse in the browser after every larger change, and report faults to the right area.

## Wishes from others

- [battle] **After the battle: let the player look at the field.** `battle.after()` is there (`src/sim/aftermath.ts`). Call it once per tick instead of `step()` when there is a result (in `Run.step`, which returns at once today). Nobody shoots any more, men stand up, somebody runs to every
  wounded man, a friend sits beside a dead one, sergeants count, prisoners are led together, the beaten side walks home, and one sees both sides, so that one learns at last where that gun was. Small sentences come as `shout` with `quiet: true`, one every ten seconds. It would be
  one of the best moments of the game if the page with the result were small and at the side, the map stayed free to move around, the sounds of the battle went and birds or wind came back, and "Count the men" waited until the player has seen enough. Speed 1 only.
- [enemy] How hard a campaign is, as you wished: `campaign.start(def, player, seed, odds)` with 0.8, 1 or 1.25, kept as `CampaignState.odds` (left out when it is 1). It is felt in how many teams the other side brings, its replacements, shells and new
  tanks. In the short campaign the American side wins 8, 6 or 3 of 16, the German side 5, 2 or 0.
- [battle] New in the rules, worth a line in the manual and a tooltip on the house: **smoke from a chimney means that somebody is at home** (`SideView.hearths`). Americans and Soviets who take such a house and have ten quiet seconds there hear where the Germans dug in. New shouts:
  "An old man in the cellar points through the wall: a machine gun 200 metres to the south of us" (weight 3, a mark on the map comes with it), "The people in the cellar say that nobody has dug in near here".
- From Maps: `komarovka` is in the lists (words, forces, the area map). The staff map draws reeds with upright strokes, the small map in their own colour.
- [battle] `npm run check` could be a quarter faster for all of us with one word: `"test": "vitest run --testTimeout=30000 --no-isolate"` in `package.json`. The workers then keep their compiled code from one test file to the next. Tried on 27 December: all 433 tests pass, 90 s instead
  of 110. You wrote that line, so I leave it to you. Tests that need a finished map can take `loadMap` from `tests/sim/maps.ts` (5 ms instead of a second).
- [battle] **Leaders have a character now, and it decides how their teams behave.** `characterOf(record)` from `src/sim/index.ts` gives `'careful'`, `'steady'` or `'bold'` (about one leader in five is bold, one in six careful). Bold: goes on under fire, attacks with
  fewer men, holds longer, loses more. Careful: goes to ground early, waits until it is quiet, brings his men out in time. Please say it in one plain sentence where a leader is shown, on the army screen and on the page of the team, for example "Careful.
  He brings his men back, but he does not hurry" and "Bold. He goes on when others lie down, and it costs men". Then the player can choose whom to send. New shout without a voice: "X does not wait for better times. Up and across!"
- [battle] **When a platoon has nobody left who commands it, a sergeant takes it over after two minutes** (`TeamView.acting`, a shout of importance 3 "Nobody is left of the command. X takes over the platoon"). In `observer()` in
  `ui/battle/screen.ts` such a team counts as an officer (`officer = kind === ... || !!team.acting`). A small mark on his team sign, and one sentence on the page of the team, would be good. The shout is worth a voice: it is a hard moment.
- From Maps: `zhurzhintsy` (Zhurzhintsy, 17 February 1944, 06:25, `attacker: 'axis'`, `against: 'su'`, winter; two 76 mm guns for the Red Army, no guns or mortars for the Germans). The orders for both sides are in `maps/zhurzhintsy/NOTES.md`. It is in `WAITING`. With it
  every place of the campaign has its own map.
- From Maps: `komarovka` (Komarovka, 15 February 1944, 06:55, `attacker: 'allied'`, `against: 'su'`, winter; one T-34 for the Red Army, one anti-tank gun for the Germans). The orders for both sides are in `maps/komarovka/NOTES.md`. It is in `WAITING`.
- [battle] New shouts without a voice: "He is changing his barrel! Up, up!", "The gun has stopped! Go, before he is loaded!" (men who use the pause of a machine gun) and, for the side that has the gun, "New barrel! Keep their heads down!" or "The barrel glows. Ten seconds, and cover us!".
  A line in the manual would help: **a single machine gun has to pause, two that cover each other do not.**
- [enemy] The odds of a campaign: three buttons on its first page (`src/ui/area/intro.ts`), and a sentence on its last.
- [battle] The character of a leader (`leaderKind` in `src/ui/game/people.ts`): a word behind his name in the company's list, first in what the sergeant writes about him, and a sentence on the page of the team in battle.
- [battle] A sergeant who has taken the platoon over (`acting`): a pennant on his sign and his tile, "Leads the platoon" on the strip, a sentence on the page of the team, a shout of its own (`lead`), and he directs guns like an officer.
- From Maps: `komarovka` is in the lists (words, forces, the area map). The staff map draws reeds with upright strokes, the small map in their own colour.
- [enemy] The odds of a campaign: three buttons on its first page (`src/ui/area/intro.ts`), and a sentence on its last.
- [battle] The character of a leader (`leaderKind` in `src/ui/game/people.ts`): a word behind his name in the company's list, first in what the sergeant writes about him, and a sentence on the page of the team in battle.
- [battle] A sergeant who has taken the platoon over (`acting`): a pennant on his sign and his tile, "Leads the platoon" on the strip, a sentence on the page of the team, a shout of its own (`lead`), and he directs guns like an officer.
- From Maps: `komarovka` is in the lists (words, forces, the area map). The staff map draws reeds with upright strokes, the small map in their own colour.
- [battle] Fog that lifts: "The fog is lifting" stands beside the clock while it goes, the clock always tells the weather of now, and the briefing of a morning in fog says that nobody knows how long it stays (`mayLift`).
- From Maps: `komarovka` and `zhurzhintsy` are in the lists (words, forces, the area map). With them every place of the second campaign has its own ground.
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
All done so far. What is worth keeping:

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
