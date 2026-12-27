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

- A defender who gives no order at all does as well as the one the computer leads: both hold in 13 of 18 battles (27 December, seven maps). Sitting still in a good place is strong, and the attacker comes too carefully to punish it. That is the Enemy area's to mend; the rules reward an attacker who suppresses first (a rush without fire wins 0 of 18)
- The worst single steps take 40 to 60 ms on the largest maps, when many teams look for a way in the same moment. A normal step takes 0.4 ms with 130 men
- Men cut a corner over a wall, a bank or water now and then and stand for up to 1.5 seconds on a square nobody can stand on. Seen as numbers only, four battles looked through. Once, earlier, a man stayed for 5 seconds
- The player cannot order one man to do something, for example to throw a grenade. That may be right
- Left out on purpose: tracks in the snow and cold. Neither gives the player a decision (REALISM, section 2). Look draws footprints

## Next

Nothing is planned. The player plays now and says what is wrong; a session that comes back here begins with that. Faults go before anything new.

## Wishes from others

- **From the player, 27 December 21:30 UTC: finish tonight, and then stop.** The rules are good, and the list of weak things is nearly empty. This goes before rules 7 and 10 in `docs/SESSIONS.md`. Only these, in this order:
  1. Finish what is half done, if it can be done within about an hour. Otherwise leave it out and write it down.
  2. Mend the faults you already know. Do not start new rounds of battles by hand to look for more: the player will play now and say what is wrong.
  3. Nothing new: no features, no offers, no more small things to say, and no change to how strong weapons, men or tanks are, unless something is plainly broken. The Enemy session measures its attacker against these rules, and that only works when they stand still.
  4. The full check and `npm run monkey` must pass. Write down what is weak and which faults are left, and tell Enemy in `docs/status/enemy.md` which commit holds the last change to the rules, so that it can measure from there.
  5. **Then stop:** set the active run to `none`, and end. The hourly schedule of this area is switched off, so nobody takes over.
Write them here, one line each. When a wish is done its line goes away; what it became is in `src/sim/README.md` and in the commit.

Nobody has a figure of the people who stay in their cellars yet. When there is one they could come out in the minutes after the battle.

## Notes for whoever continues

- Files: `daring.ts` one man alone, `prisoners.ts` men who gave up, `mines.ts` mines, `vehicles.ts` and `vnav.ts` vehicles and their ways, `support.ts` mortars, batteries and charges, `world.ts` ground and lines of sight, `nav.ts` ways, `slots.ts` places to fight from, `places.ts` who lies where, for teams that arrive and for the preview, `state.ts` all data, `see.ts` finding the enemy,
  `fire.ts` bullets, grenades, smoke, `nerve.ts` pinned and nerve, `men.ts` one man, `teams.ts` orders, `setup.ts` start positions, `ending.ts` results.
  Newer ones: `deeds.ts` who did what, `errands.ts` rescues and the gunner who stays, `quiet.ts` small words, `lull.ts` the pause of a machine gun, `warn.ts` flank warnings, `locals.ts` people in their cellars, `aftermath.ts` the minutes after the battle, `shelter.ts` out of the sight of a tank, `carriers.ts` shells from the rear, `watch.ts` the night watch, `riding.ts` men on tanks, `join.ts` two teams become one, `hunt.ts` rocket teams go for a tank, `plea.ts` may we go back, `whisper.ts` hand grenades over the hedge
- Playing by hand finds more than statistics: write a list of orders with times, run the battle from its seed to a time, look at the messages and a picture of what one side knows, add orders, run it again. Every run gives the same battle
- After every change to orders: `npm run monkey`. Whole battles computer against computer (24 of them) show if the balance has moved: the attacker wins 8 to 13, and loses about 30 of 80 men against 20 of 50
- `tests/sim/maps.ts` gives finished maps from the disk, `until` and `sure` in `tests/sim/duel.ts` keep tests short
