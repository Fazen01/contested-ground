# A. Battle rules

Active run: b7q4 since 2026-12-26T22:45Z

## Where it stands

The rules are complete and playable on every map, for Americans, Germans and the Red Army. **What they do in detail, what has been measured and which battles have been played by hand is in `src/sim/README.md`.** Add new rules there, a line or two each.

- Every man sees, hears, hides, shoots, is frightened, gets tired and moves by himself, on real ground. Orders, signals, queues, refusals with a reason
- Mortars, batteries, smoke, flares, aircraft, mines, charges, fire, houses with floors, tanks with real widths and armour, riding on tanks, guns pushed by hand
- Night watch, darkness, fog that may lift, rain, snow, reeds, ice
- Wounded and helpers, rescues, prisoners and what they tell, people who have stayed in their houses, deeds that are written down, quiet words, the minutes after the battle
- Leaders with a character, a sergeant who takes the platoon over, men who go alone
- Teams with ideas of their own: mortar crews, officers with a battery, small teams, squads that are shot to pieces and men with a rocket launcher propose something and carry the finished order (`offer`). Two small teams can become one. Bearers bring more shells. When both sides run in the same minute, those who left first turn around

## Weak right now

- The player cannot order one man to do something, for example to throw a grenade. That may be right

## Next, in this order

1. Play whole battles by hand, as attacker and as defender, and mend what feels wrong. That finds more than numbers do. Every map has been played, nearly all from both sides, twice with worn-out companies (table in `src/sim/README.md`).
2. For Korsun, left out on purpose: tracks in the snow and cold. Neither gives the player a decision (REALISM, section 2). Look draws footprints.
3. Speed: 0.4 ms for one tick with 130 men, the worst single step about 30 ms (27 December). Two things that took 100 to 150 ms are gone: a search for a way into a closed yard went through the whole town (`Nav.shut`), and a tank that
   looked for a place to pull aside tried fifteen spots with a full search each (`most` in `VehicleNav.find`). When a wall or bank breaks only the pieces close by are made again (`World.rebuild`, `Slots.refresh`).

## Wishes from others

- From Screens, 27 December, 20:30: **where would they lie, and how good is it there?** The question a player asks before every move. New and optional in the interface: `Battle.posts?(team, order, at)` in `src/shared/contracts.ts`, with `Post { at, behind, cover }` in `battle.ts`. It is what `settle` would choose for each man if they came to `at` now, looking the way they would look, without moving anybody or using random numbers.
  `cover` = how much of him is hidden from fire from the front (0 to 1), `behind` = the kind of the slot, `open` for grass. The screen is ready (`src/ui/battle/posts.ts`): while the way is shown there is a dot for every man at its end, full or a red ring, and "5 of 6 behind the bank" or "Nothing to lie behind there". As soon as the function exists it is seen.
  It is asked up to 14 times a second for up to four teams, so 2 ms for each would be good
Write them here, one line each. When a wish is done its line goes away; what it became is in `src/sim/README.md` and in the commit.

Nobody has a figure of the people who stay in their cellars yet. When there is one they could come out in the minutes after the battle.

## Notes for whoever continues

- Files: `daring.ts` one man alone, `prisoners.ts` men who gave up, `mines.ts` mines, `vehicles.ts` and `vnav.ts` vehicles and their ways, `support.ts` mortars, batteries and charges, `world.ts` ground and lines of sight, `nav.ts` ways, `slots.ts` places to fight from, `state.ts` all data, `see.ts` finding the enemy,
  `fire.ts` bullets, grenades, smoke, `nerve.ts` pinned and nerve, `men.ts` one man, `teams.ts` orders, `setup.ts` start positions, `ending.ts` results.
  Newer ones: `deeds.ts` who did what, `errands.ts` rescues and the gunner who stays, `quiet.ts` small words, `lull.ts` the pause of a machine gun, `warn.ts` flank warnings, `locals.ts` people in their cellars, `aftermath.ts` the minutes after the battle, `shelter.ts` out of the sight of a tank, `carriers.ts` shells from the rear, `watch.ts` the night watch, `riding.ts` men on tanks, `join.ts` two teams become one, `hunt.ts` rocket teams go for a tank, `plea.ts` may we go back, `whisper.ts` hand grenades over the hedge
- Playing by hand finds more than statistics: write a list of orders with times, run the battle from its seed to a time, look at the messages and a picture of what one side knows, add orders, run it again. Every run gives the same battle
- After every change to orders: `npm run monkey`. Whole battles computer against computer (24 of them) show if the balance has moved: the attacker wins 8 to 13, and loses about 30 of 80 men against 20 of 50
- `tests/sim/maps.ts` gives finished maps from the disk, `until` and `sure` in `tests/sim/duel.ts` keep tests short
