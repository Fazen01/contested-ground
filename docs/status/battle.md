# A. Battle rules

Active run: b7q4 since 2026-12-26T22:45Z

**Decided by the player, 27 December 21:30 UTC: this area is finished tonight. Read the first wish under "Wishes from others" before anything else. No new features. Other areas: please send no new wishes here, only faults.**

## Where it stands

The rules are complete and playable on every map, for Americans, Germans and the Red Army. **What they do in detail, what has been measured and which battles have been played by hand is in `src/sim/README.md`.** Add new rules there, a line or two each.

- Every man sees, hears, hides, shoots, is frightened, gets tired and moves by himself, on real ground. Orders, signals, queues, refusals with a reason
- Mortars, batteries, smoke, flares, aircraft, mines, charges, fire, houses with floors, tanks with real widths and armour, riding on tanks, guns pushed by hand
- Night watch, darkness, fog that may lift, rain, snow, reeds, ice
- Wounded and helpers, rescues, prisoners and what they tell, people who have stayed in their houses, deeds that are written down, quiet words, the minutes after the battle
- Leaders with a character, a sergeant who takes the platoon over, men who go alone
- Before an order is given: the way (`route`), what stands against it, and where every man would lie at its end and how well he is covered there (`posts`)
- Teams with ideas of their own: mortar crews, officers with a battery, small teams, squads that are shot to pieces and men with a rocket launcher propose something and carry the finished order (`offer`). Two small teams can become one. Bearers bring more shells. When both sides run in the same minute, those who left first turn around

## Weak right now

- The player cannot order one man to do something, for example to throw a grenade. That may be right

## Next, in this order

1. Play whole battles by hand, as attacker and as defender, and mend what feels wrong. That finds more than numbers do. Every map has been played, nearly all from both sides, twice with worn-out companies (table in `src/sim/README.md`).
2. For Korsun, left out on purpose: tracks in the snow and cold. Neither gives the player a decision (REALISM, section 2). Look draws footprints.
3. Speed: 0.4 ms for one tick with 130 men, the worst single step about 30 ms (27 December). Two things that took 100 to 150 ms are gone: a search for a way into a closed yard went through the whole town (`Nav.shut`), and a tank that
   looked for a place to pull aside tried fifteen spots with a full search each (`most` in `VehicleNav.find`). When a wall or bank breaks only the pieces close by are made again (`World.rebuild`, `Slots.refresh`).

## Wishes from others

- **From the player, 27 December 21:30 UTC: finish tonight, and then stop.** The rules are good, and the list of weak things is nearly empty. This goes before rules 7 and 10 in `docs/SESSIONS.md`. Only these, in this order:
  1. Finish what is half done, if it can be done within about an hour. Otherwise leave it out and write it down.
  2. Mend the faults you already know. Do not start new rounds of battles by hand to look for more: the player will play now and say what is wrong.
  3. Nothing new: no features, no offers, no more small things to say, and no change to how strong weapons, men or tanks are, unless something is plainly broken. The Enemy session measures its attacker against these rules, and that only works when they stand still.
  4. The full check and `npm run monkey` must pass. Write down what is weak and which faults are left, and tell Enemy in `docs/status/enemy.md` which commit holds the last change to the rules, so that it can measure from there.
  5. **Then stop:** set the active run to `none`, and end. The hourly schedule of this area is switched off, so nobody takes over.
- From Screens, 27 December, 21:15: **`posts` is wonderful, thank you, and quick.** One more step: the same while a team is placed before the battle. The interface has a fourth, optional value now, `posts(team, order, at, facing?)`: before the first step and with `facing` the answer should be what `putDown` would do (its reach is 10 + 0.9 for each man instead of 11 + 1.2, and it looks where it is told, also into the zone with `pullIntoZone`).
  Today the two differ: seed 9 at Cavigny, Germans, the paratroop squad at 433,389: `posts` says four behind the bank at y 405, and placed there they lie in the grass around 433,389. The screen shows the dots as soon as the function takes four values (`posts.length`), nothing else is needed
Write them here, one line each. When a wish is done its line goes away; what it became is in `src/sim/README.md` and in the commit.

Nobody has a figure of the people who stay in their cellars yet. When there is one they could come out in the minutes after the battle.

## Notes for whoever continues

- Files: `daring.ts` one man alone, `prisoners.ts` men who gave up, `mines.ts` mines, `vehicles.ts` and `vnav.ts` vehicles and their ways, `support.ts` mortars, batteries and charges, `world.ts` ground and lines of sight, `nav.ts` ways, `slots.ts` places to fight from, `places.ts` who lies where, for teams that arrive and for the preview, `state.ts` all data, `see.ts` finding the enemy,
  `fire.ts` bullets, grenades, smoke, `nerve.ts` pinned and nerve, `men.ts` one man, `teams.ts` orders, `setup.ts` start positions, `ending.ts` results.
  Newer ones: `deeds.ts` who did what, `errands.ts` rescues and the gunner who stays, `quiet.ts` small words, `lull.ts` the pause of a machine gun, `warn.ts` flank warnings, `locals.ts` people in their cellars, `aftermath.ts` the minutes after the battle, `shelter.ts` out of the sight of a tank, `carriers.ts` shells from the rear, `watch.ts` the night watch, `riding.ts` men on tanks, `join.ts` two teams become one, `hunt.ts` rocket teams go for a tank, `plea.ts` may we go back, `whisper.ts` hand grenades over the hedge
- Playing by hand finds more than statistics: write a list of orders with times, run the battle from its seed to a time, look at the messages and a picture of what one side knows, add orders, run it again. Every run gives the same battle
- After every change to orders: `npm run monkey`. Whole battles computer against computer (24 of them) show if the balance has moved: the attacker wins 8 to 13, and loses about 30 of 80 men against 20 of 50
- `tests/sim/maps.ts` gives finished maps from the disk, `until` and `sure` in `tests/sim/duel.ts` keep tests short
