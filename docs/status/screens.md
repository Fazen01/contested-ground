# E. Screens and sound

Active run: s5m2 since 2026-12-26T22:48Z

## Done

- Visual style (`src/ui/base.css`): what you read is paper, what waits is dark, three pencils (blue own, red enemy, yellow your choice). Type: Overpass for reading, Old Standard for map names, La Belle Aurore for notebook notes
- `src/ui/parts/sheet.ts` draws any battle map as a printed 1940s map sheet. Used in the menu, quick battle, army screen, loading, small battle map and result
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
- Pointing at a red sign tells what is known about that enemy, how old it is, and which own teams could hit him from where they are (`src/ui/battle/intel.ts`). Tanks: what a shell would do to the side they show
- Water is heard where it lies (`nearWater` in `src/audio/index.ts`), men wade through fords, crows in winter and owls at night
- A staff officer helps new players on the area map (`src/ui/area/staff.ts`), like the sergeant in a battle: one word at a time, each once
- When the rules throw an error, the player gets a page with a way on: back one minute, let the officers finish it (campaign), or the menu (`stuck()` in `battle/screen.ts`). The walk part `save` tries it
- Quick battle: every place of a front in sight, ticks where something has been won (`game/record.ts`), "Surprise me"
- **`npm run monkey`**: random player orders on every map. It found two crashes in the rules on its first morning
- Second campaign, `korsun`: real ground in snow (`public/area/korsun.json`), the way out as a yellow line that is barred where a place is missing (`wayOut` in `src/ui/area/ground.ts`, only from what everybody can see), short names for divisions,
  and words for every region that fit either side at any hour. Villages that borrow a battle map get true names there (`groundOf`). The sheet in the menu is that of the last quick battle
- Voices: `src/audio/lines.ts` says which shout fits which text of the rules. `npm run sounds` lists the texts nobody has thought about
- After a battle the sergeant says what cost men and what saved them (`src/ui/game/afterwards.ts`), worked out from the recording. A click shows the moment on the map
- The result page: the frame is as high as the map asks for, and what the enemy had in mind stands under it. Each line shows its moment on the map. A test fails when `src/ai` pushes a note
  that `src/ui/game/enemyplan.ts` has no sentence for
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
- Sound system with temporary sounds, `docs/SOUNDS.md` (written by `npm run sounds`), `?sounds` page to listen to everything

## Weak right now

- Nobody has played a whole battle by hand from start to end on a real computer. All tests here run without a graphics card, and nobody has listened to the sounds with ears, only measured them
- Sounds are temporary on purpose (`docs/SOUNDS.md`)
- The 3D team on the army screen stands still when somebody joins (a wish to Look)

## Next, in this order

0. **Before anything else: the battle screen covers too much ground, and the small map must look better.** The player's own words, see first under "Wishes from others".

1. (first version done) Style, battle controls, battle information, placement, result, army screen, menu, quick battle. Keep improving them by playing.
2. (done) Army screen with the 3D team, weapons and armour on paper. Result: watch a highlight in 3D.
3. (done) Settings, saves with export to file.
4. (first version done) The area map: a staff map that comes alive, regions, front line, battlegroups, supply, orders.
5. (first version done) Sound system: when each sound plays, how loud, distance, echo, direction, many at once, and silence. **The final sound files are made by the player** (gunshots, explosions, engines, shouts, wind, birds). Use simple temporary sounds, don't spend time polishing them, and load every sound from `public/sounds/` by file name so that files can be swapped without touching code. Early on, write `docs/SOUNDS.md`: a table of every sound the game needs with file name, what it should sound like, near or far, length, loop or not, and how many variants.
6. (first version done) A first battle that teaches, with two teams and one hedge.
7. Play the whole way from menu to result with a real mouse in the browser after every larger change, and report faults to the right area.

## Wishes from others

- **From the player, do these first.** Seen in `docs/pictures/battle.jpg`:
  1. **The panels cover too much of the ground: about 35 % of the picture** with a team selected (team list 13 %, team card 9 %, the rest top bar, orders, reports and map). The ground is the
     best part of the game. Goal: **under 18 % with a team selected, under 12 % without**, and it should feel better designed, not only smaller. Never by making text smaller than today.
     Ideas: one short line per team (sign, name, men), and what it does only when something is wrong or the mouse is there; the list can fold to a narrow strip of signs. The team card is a low strip
     beside the orders with what matters now (men, state, ammunition, in touch or not), and the list of soldiers opens on a click or a key and closes again. Reports fade away when read.
     Orders keep their place, so that the hand learns them. Try two or three really different layouts, take pictures, and choose as a demanding designer would.
  2. **The small map must look better.** Today it is pale, crowded with thin green and brown lines, has empty paper above and below, and our teams are tiny squares that are hard to find.
     It should be beautiful and readable in one second: filled to its edges, calm ground (fewer and softer lines, roads, water, woods and houses clearly different), and on top of that strongly own teams,
     known enemies, guessed enemies, the places to take and who holds them, and a clear frame for what the screen shows. Compare a drawn staff map with a small aerial photograph of the real
     ground, and keep the one that is best. It can be enlarged and hidden with a key.
  Keep the most important reading at a glance: who is in trouble. When it is done, save new pictures in `docs/pictures/` and write here, so that the player can look at them.
- From Maps: one more for the second front, `pochapintsy` (Pochapintsy, 17 February 1944, 06:00, `attacker: 'axis'`, `against: 'su'`, winter; no guns, mortars or vehicles for the Germans, as at the river). The idea and briefings for both
  sides are in `maps/pochapintsy/NOTES.md`. It is in `WAITING`. Take the id out when words and companies are there. If you have room for it: a clock that says how long it is still dark would tell this battle in one glance.
All done so far. What is worth keeping:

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
