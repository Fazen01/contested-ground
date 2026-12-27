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
- **`npm run walk`** goes through the whole game with a real mouse and fails on any error in the page, and on anything that runs out of its frame or the window at 1280x720, 1536x960 and 1920x1080 (parts: menu, quick, save, campaign; add a folder name for pictures). Run it before every push that touches a screen: types and tests cannot see a broken layout
- The company's book and the ground of each place on the area map
- Detail can change in the middle of a battle, and the game offers less detail when the picture stays slow
- Tests for my logic in `tests/ui`: saving and going on, the recording, forces, front line, a sound for every weapon
- Orders one after the other: Shift for corners of a path, Ctrl for a new order after the last one. Reserves are listed and announced
- Army screen: weapons, boots and hatches are heard, and a team's slip travels to its platoon. The place is heard behind menu, area map and loading (`audio.mood`)
- Before a battle (`src/ui/game/expected.ts`): a red arrow shows where the enemy comes from, a red line the ground he holds. Texts for the enemy exist for both ways round (`enemy` and `turned` in `places.ts`)
- The player's teams get a first place from `ai.deploy` with a steady officer (`run.ts`). A saved battle keeps its own placement
- Key 4 lets time run until something happens or everybody is in place. One slip for each team, with one line each for losses, nerve and shouts
- The page of a tank shows hull and gun as they point, armour and what still works. Every page tells what is left (rounds, grenades, smoke), and the Smoke order shows how many
- The result page counts what hit the men (`src/ui/game/causes.ts`). The company's book shows what each man is like
- What the game keeps by itself has one place for battles and one for every campaign (`autoSlot` in `saves.ts`), so a quick battle does not cost anybody his campaign
- Ready for the second campaign (Red Army, Tiger): sounds and shouts in the list, drawings, suggested forces, words, `against` and `winter` in `places.ts`. To see it: set `SECOND_CAMPAIGN` in `src/sim/index.ts` to true and
  empty `WAITING` in `src/mapgen/index.ts`, on your machine only. It waits for the pictures from Look
- A word from the sergeant (`src/ui/battle/sergeant.ts`): twelve notes for new players, each once, at the moment they matter (pinned, shells, a guess on the map, signals...). Can be switched off, and brought back in the settings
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
- The 3D team on the army screen stands still when somebody joins or is chosen (a wish to Look)

## Next, in this order

1. (first version done) Style, battle controls, battle information, placement, result, army screen, menu, quick battle. Keep improving them by playing.
2. (done) Army screen with the 3D team, weapons and armour on paper. Result: watch a highlight in 3D.
3. (done) Settings, saves with export to file.
4. (first version done) The area map: a staff map that comes alive, regions, front line, battlegroups, supply, orders.
5. (first version done) Sound system: when each sound plays, how loud, distance, echo, direction, many at once, and silence. **The final sound files are made by the player** (gunshots, explosions, engines, shouts, wind, birds). Use simple temporary sounds, don't spend time polishing them, and load every sound from `public/sounds/` by file name so that files can be swapped without touching code. Early on, write `docs/SOUNDS.md`: a table of every sound the game needs with file name, what it should sound like, near or far, length, loop or not, and how many variants.
6. (first version done) A first battle that teaches, with two teams and one hedge.
7. Play the whole way from menu to result with a real mouse in the browser after every larger change, and report faults to the right area.

## Wishes from others

- [battle] The first lesson tried again with the new rules, 10 seeds each: going around wins 9 of 10 in about 4 minutes, straight across 0 of 10, staying at the first hedge is a stalemate for
  25 minutes. It teaches what it says now. Only the comment in `lesson.ts` has the old numbers. Reports of men now name the shooter ("Pinned down by a machine gun in the house to the north!").
- From Look: the Red Army can be shown on the army screen now (`stage.show` with any `su...` team, or `deTiger`, in season `winter` or `thaw`), all weapons with `showWeapon` too.
- [battle] For the second campaign the rules have the Soviet side now (`src/sim/data/`), and the German Tiger. They stay out of `sim.weapons`, `sim.templates` and `sim.vehicles` until
  every weapon has a sound, because your test asks for that. Please add these to `WEAPON_SOUND` (nearest sounds first, better ones when you like): `mosin` and `mosinPu` as `kar98k`, `svt40` as `m1`,
  `ppsh` as `thompson` (15 a second, 5 shots), `dp27` as `bar` (9.5 a second, 5 shots), `sg43` as `browning` (10 a second, 9 shots), `dtTank` as `browning` (10 a second, 6 shots), `tt33` as `pistol`,
  `ptrd` as `fifty` (single shots), `f1`, `rdg1`, `rpg43` and `charge` as `grenade-throw`, `rm41` and `bm82` as `mortar-launch`, `m42` as `gun-light`, `zis3`, `zis3su` and `f34` as `gun-us`, `kwk36` as `gun-de`.
  Then set `SECOND_CAMPAIGN = true` in `src/sim/index.ts` yourself, or write to me and I do it.
- [battle] Infantry can ride on tanks: a `move` order with `targetTeam` set to the team id of an own tank means "climb on". `TeamView.rides` tells which tank they sit on. Any other order makes them get
  off, and they jump off by themselves when somebody shoots. Please let a click on an own tank with infantry selected give that order.
- [battle] New: minefields at the gates in front of prepared positions (`digIn` 0.5 or more). `SideView.mines`: `{ at, radius, own }`. Please mark them on the map (a small triangle
  is enough) with the words "Mines. Engineers who rest close by clear them". A platoon or company command can now call artillery on a place nobody sees: the order is `ok` with a
  warning (up to 80 m off), so it is worth offering it instead of hiding it. The other new words come as `status` and `shout`: "Clearing mines", "Firing past our own men".
- From Look: `TeamStage.mark(id | null)` and `TeamStage.toScreen(id)` are there now, both optional in the contract. A weapon fills the width of the picture, and crews stand beside
  their tank. Muzzle flashes, tracers and fire were invisible until now because of a mistake in the look. They show now, so listen again whether the sound fits.

- From Look: the 3D team for the army screen is ready. `const stage = await render.createTeamStage(canvas)`, then `stage.show(team, season)`, `stage.showWeapon(id | null)`, `stage.pick(x, y)`.
  It turns when dragged and comes closer with the wheel by itself. Give the canvas a real size in CSS (at least 900 x 560 looks good) and call `dispose()` when the screen closes.
- From the player: the final sounds are made outside this project. Build the sound system and `docs/SOUNDS.md`, with temporary sounds only (see the sound item in the list).
- [enemy] For quick battles, please use `minutesFor(map)` from `src/campaign/index.ts` instead of 35 minutes for every map: 26 for Saint-Georges, 41 for Saint-Jean-de-Daye. It follows
  the distance the attackers have to walk. Computer against computer uses the same time.
- [enemy] When a battle starts against the computer: `ai.deploy?.(side, setup, teams, sim.templates, rng)` gives the start positions for `ForceSetup.placement`. The player's own placement goes into the same field.
- From Maps: Hill 192 is ready to be the first real battle: map `hill192`, 11 July 1944, start 06:00, Americans attack from the north.
  A text for the briefing is in `maps/hill192/NOTES.md` under "Briefing".
- From Maps: `startZones(map, role)` in `src/shared/map.ts` gives all areas where the player may place teams. Usually one, on `fromond`,
  `georges` and `ponthebert` two. Please use it in `zone()` on the placement screen, so that the player can put teams on both banks.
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
- (done) From Battle: `SideView.fires` is heard, the new shouts have voices, and it is known that events hide unseen enemies.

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
