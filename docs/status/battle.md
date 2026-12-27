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

- From Screens, 27 December: **"Join them" is in** (`src/ui/game/together.ts`): a team that has lost men and has four or fewer left gets "Join others" (K) on its strip when somebody within 250 m would make ten or fewer. Then one clicks the other team. So small teams may propose it themselves now
- From Screens: **an offer can carry its order.** `shout` has an optional `offer: TeamOrder` now. The slip then stays 16 seconds and has a button on it ("Fire", "Smoke", "Join them", otherwise "Go ahead"), and a click gives exactly this order. Please set it for the mortar crews ("We can reach the infantry at the church. Say the word": `fire`, `path`, `targetTeam` = the contact)
  and for small teams that want to join others (`move`, `path`, `targetTeam` = the own team). It works for anything else a team could propose. The words do not need "Say the word" then

- From Screens, seen on `airfield` (seed 21, Soviets): the squad that directed a mortar lost seven of its eight men. The last one ran away and still reported "Check fire! I cannot see where they land, and our own men are too close". Somebody else could take over the direction, or the crew says that nobody directs it any more.
  A mortar crew without a target it can hit says "Looking for a clear shot", which is a word for riflemen

Otherwise nothing open. Of the two ideas from Screens for the minutes after the battle, helpers now carry their wounded to the platoon command. People who come out of their houses would have to be drawn first, and nobody has a figure of one.

Done so far, newest first: aircraft that one hears eleven seconds before their bombs (`comeIn` in `support.ts`), "breaking" only when enough of them have been seen, places that the attacker already holds at the start (`firstHolders`), own bullets on an own tank, teams stay down in sunken lanes, big shells open the line above their hole (`tearLine`), `SoldierView.bleeding`, shorter tests, reeds, deeds, `DeployZone.home`, the Soviet side, lanes with depths, `vehicleLost`, `TeamView.later` and `stock`,
columns on one lane, own fire that is called own fire, places that change hands unseen, shells one hears coming, men who are heard.

## Notes for whoever continues

- Files: `daring.ts` one man alone, `prisoners.ts` men who gave up, `mines.ts` mines, `vehicles.ts` and `vnav.ts` vehicles and their ways, `support.ts` mortars, batteries and charges, `world.ts` ground and lines of sight, `nav.ts` ways, `slots.ts` places to fight from, `state.ts` all data, `see.ts` finding the enemy,
  `fire.ts` bullets, grenades, smoke, `nerve.ts` pinned and nerve, `men.ts` one man, `teams.ts` orders, `setup.ts` start positions, `ending.ts` results.
  Newer ones: `deeds.ts` who did what, `errands.ts` rescues and the gunner who stays, `quiet.ts` small words, `lull.ts` the pause of a machine gun, `warn.ts` flank warnings, `locals.ts` people in their cellars, `aftermath.ts` the minutes after the battle, `shelter.ts` out of the sight of a tank, `carriers.ts` shells from the rear, `watch.ts` the night watch, `daring.ts` one man alone
- Playing by hand finds more than statistics: write a list of orders with times, run the battle from its seed to a time, look at the messages and a picture of what one side knows, add orders, run it again. Every run gives the same battle
- After every change to orders: `npm run monkey`. Whole battles computer against computer (24 of them) show if the balance has moved: the attacker wins 8 to 13, and loses about 30 of 80 men against 20 of 50
- `tests/sim/maps.ts` gives finished maps from the disk, `until` and `sure` in `tests/sim/duel.ts` keep tests short
