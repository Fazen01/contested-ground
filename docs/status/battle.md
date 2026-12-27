# A. Battle rules

Active run: b7q4 since 2026-12-26T22:45Z

## Where it stands

The rules are complete and playable on every map, for Americans, Germans and the Red Army. **What they do in detail, what has been measured and which battles have been played by hand is in `src/sim/README.md`.** Add new rules there, a line or two each.

- Every man sees, hears, hides, shoots, is frightened, gets tired and moves by himself, on real ground. Orders, signals, queues, refusals with a reason
- Mortars, batteries, smoke, flares, aircraft, mines, charges, fire, houses with floors, tanks with real widths and armour, riding on tanks, guns pushed by hand
- Night watch, darkness, fog that may lift, rain, snow, reeds, ice
- Wounded and helpers, rescues, prisoners and what they tell, people who have stayed in their houses, deeds that are written down, quiet words, the minutes after the battle
- Leaders with a character, a sergeant who takes the platoon over, men who go alone

## Weak right now

- The player cannot order one man to do something, for example to throw a grenade. That may be right

## Next, in this order

1. Play whole battles by hand, as attacker and as defender, and mend what feels wrong. That finds more than numbers do. Every map has been played once, most of them from one side only (table in `src/sim/README.md`).
2. For Korsun, left out on purpose: tracks in the snow and cold. Neither gives the player a decision (REALISM, section 2). Look draws footprints.
3. Speed: 0.4 ms for one tick with 130 men, the worst single step about 30 ms (27 December). Two things that took 100 to 150 ms are gone: a search for a way into a closed yard went through the whole town (`Nav.shut`), and a tank that
   looked for a place to pull aside tried fifteen spots with a full search each (`most` in `VehicleNav.find`). When a wall or bank breaks only the pieces close by are made again (`World.rebuild`, `Slots.refresh`).

## Wishes from others

- [screens] "They: breaking" stood on the screen after two minutes on `georges`, because ten of the only thirteen Germans seen so far were down. They then held for a long time. `moodOf` in `battle.ts`: a share of very few men says little. Perhaps not worse than `wavering` as long as fewer than 16 of them have been seen, or below a fifth of their side.
- [screens] A fault: our own bullets shut the hatches of our own tank, and the team that fired is glad about it (`georges`, seed 8, after 18 seconds: the bazooka team beside the Sherman says "They have shut the hatches. Now they hardly see anything", and the Germans have no tank at all). `shutHatch` in `vehicles.ts` does not ask whether `by.side` is the side of the tank. The hatches may shut, but then the shooter should say nothing, or hear "That is one of ours!".
- [screens] On `georges` the American platoon in the school starts inside a place that counts, and for the first three seconds the rules say that the Germans hold it: a red flag over our own men while one places them, then "Taken". I no longer show a place that changes hands in the first ten seconds. It would be right from the start if `holders` and `believed` in `state.ts` (line 469) gave a place to the side whose teams stand in it, as `ending.ts` does later.
Nothing open. Of the two ideas from Screens for the minutes after the battle, helpers now carry their wounded to the platoon command. People who come out of their houses would have to be drawn first, and nobody has a figure of one.

Done so far, newest first: places that the attacker already holds at the start (`firstHolders`), own bullets on an own tank, teams stay down in sunken lanes, big shells open the line above their hole (`tearLine`), `SoldierView.bleeding`, shorter tests, reeds, deeds, `DeployZone.home`, the Soviet side, lanes with depths, `vehicleLost`, `TeamView.later` and `stock`,
columns on one lane, own fire that is called own fire, places that change hands unseen, shells one hears coming, men who are heard.

## Notes for whoever continues

- Files: `daring.ts` one man alone, `prisoners.ts` men who gave up, `mines.ts` mines, `vehicles.ts` and `vnav.ts` vehicles and their ways, `support.ts` mortars, batteries and charges, `world.ts` ground and lines of sight, `nav.ts` ways, `slots.ts` places to fight from, `state.ts` all data, `see.ts` finding the enemy,
  `fire.ts` bullets, grenades, smoke, `nerve.ts` pinned and nerve, `men.ts` one man, `teams.ts` orders, `setup.ts` start positions, `ending.ts` results.
  Newer ones: `deeds.ts` who did what, `errands.ts` rescues and the gunner who stays, `quiet.ts` small words, `lull.ts` the pause of a machine gun, `warn.ts` flank warnings, `locals.ts` people in their cellars, `aftermath.ts` the minutes after the battle, `watch.ts` the night watch, `daring.ts` one man alone
- Playing by hand finds more than statistics: write a list of orders with times, run the battle from its seed to a time, look at the messages and a picture of what one side knows, add orders, run it again. Every run gives the same battle
- After every change to orders: `npm run monkey`. Whole battles computer against computer (24 of them) show if the balance has moved: the attacker wins 8 to 13, and loses about 30 of 80 men against 20 of 50
- `tests/sim/maps.ts` gives finished maps from the disk, `until` and `sure` in `tests/sim/duel.ts` keep tests short
