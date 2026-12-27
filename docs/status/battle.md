# A. Battle rules

Active run: b7q4 since 2026-12-26T22:45Z

## Done

- The real battle has replaced the placeholder. Every man sees, hears, hides, shoots, is frightened and moves by himself (`src/sim/`)
- Ground: real heights, hedge banks, walls, houses with windows and floors, crops, trees, smoke. Sight and bullets use the same ground
- Ways on foot: gates are preferred, a hedgerow without a gap takes about ten seconds to push through
- Orders: move, fast, sneak, advance (half covers, half moves), fire, smoke, hold, ambush, assault, fall back, signals, queue, placement
- Pinned, nerve, tiredness, leaders, refusals with a reason, taking over a machine gun, running, freezing, giving up
- Mortars that need a spotter and walk their shells in, off-map mortars, artillery, smoke, flares and aircraft, engineers that blow gaps
- Vehicles: ways measured for the real width, straight through gates, waiting for each other, backing away with the front to the enemy,
  armour by angle and distance, crews that are hurt and bail out, tanks that crush walls and hedges, a dozer that opens banks, tracks and wrecks.
  `tests/sim/driving.test.ts` drives on every map. A new map is tested by itself
- Wounded men bleed, friends and medics help, a team that falls back carries them. Prisoners are guarded and led away. Teams share ammunition.
  Reserves arrive at their zone
- Anti-tank guns, bazooka, Panzerschreck, Panzerfaust
- Fire: ripe wheat and thatched houses burn, run with the wind and drive men out. Charges and tank shells open house walls
- Rifle grenades over hedges, night patrol reports (`scouted`), a book line for every man, turning points for the result screen
- Contacts: sound, suspected, seen, identified. Uncertainty shrinks with every burst they hear

- Mines at the gates in front of prepared positions, found and cleared by engineers (`mines.ts`)
- Riding on tanks and in half-tracks (`riding.ts`): a `move` order to an own vehicle's team
- Tanks, anti-tank guns and rockets hold their fire when own men or another tank are in the way, and fire beside them on order (`ownInDanger`).
  Own fire now causes about 3 of 100 losses, it was 11 (one Sherman shot the next one through the back)
- Reports name the shooter and the direction (`words.ts`): "Pinned down by a machine gun in the house to the north!"
- Shelled teams run back or slantwise back, never across to the enemy, and only from shells within 30 m. A sergeant warns once when 19 men or more lie within 22 m (`packed`)
- A team that is shelled out of its place comes back when it has been quiet for half a minute, and stays if it lies in a trench. When half a squad is down and the enemy is close, its leader takes
  the rest out by himself, once
- Uphill men go slower and get tired. Random orders cannot break a battle (`tests/sim/random.test.ts`)
- The last man of a team hides, slips away to the next team or gives up. Only the bravest fight on alone
- Under fire men in cover come up, shoot and go down again (`duckBetween`)
- Night watch (`watch.ts`): before a night attack two defenders of a team listen and the others sleep, until a shot, an engine, a sentry or an order wakes them. Men who creep are found at 35 to
  45 m, by day at 100 and more. An `assault` in the dark creeps to about 55 m, lines up, and runs. No shot until they are seen. Sleeping men are taken prisoner
- A side hears that a place was taken only when it can notice (`State.believed`), and it does not see `disputed` when it knows of nobody there. A sentry at the command post who is not sure what he
  heard may fire a flare
- Winter: white smocks hide men on snow and show them on mud, snow makes the night brighter, ice carries men and half-tracks, no tanks
- Close assault: gather, rush, clear. Men who are stood over give up. Dawn and dusk during a battle

- Men hear what their fire has done: somebody who is hit behind a hedge calls for help, and enemies within 75 m (45 in rain or beside a running tank, 100 at night) report the cry and its direction (`hearCry`)
- Houses protect: a man at a window shows an eye and a rifle, bullets on the wall outside frighten less. Before, one stone house was easier to take than a hedge. Now a grenadier squad in one house is
  driven out 16 of 24 times after 80 seconds of covering fire and 11 of 24 without, in two houses side by side 14 and 1 of 24
- A leader goes over to a man who is frozen and gets him going again, and an officer stops men who run past him (`rally` in `care.ts`). So a platoon command close to a shaken team is worth something you can see
- Alone at the enemy (`daring.ts`): when a team is held up by a gun, a man with strong nerves (trait 0.62 and up) sometimes goes for it alone, by a way they cannot see, with grenades, or with a
  Panzerfaust for a tank. The others cover him. Nobody orders it. About one try in two battles for each side, a third of them work, a third end badly. At most two a side in a battle
- Tanks on `advance` stop for a quarter of a minute to shoot, then roll on for as long (before, one with targets never moved again). Crews spare their shells: fewer after the fourth at the same
  place, none into mere guesses below 45%, unless a `fire` order says so. Own shells that fall close are called own shells
- An order warns when it brings a fourth team to the same corner (`gathering`)

## Weak right now

- The player cannot order one man to do something, for example to throw a grenade. That may be right

## Next, in this order

1. Night, fog and rain battles: play them and look.
2. Play whole battles by hand, as attacker and as defender, and mend what feels wrong. That finds more than numbers do.
3. For Korsun, left out on purpose: tracks in the snow and cold. Neither gives the player a decision (REALISM, section 2). Look draws footprints.
4. Speed: 0.4 to 0.8 ms for one tick with 130 men, the worst single step 25 to 40 ms. When a wall or bank breaks only the pieces close by are made again
   (`World.rebuild`, `Slots.refresh`), and men further along the hedge keep their places.

## Wishes from others

- **Second CRASH, from E (05:15):** `daring.ts` begins a fire order with a contact and no `target`. When that contact is gone before the order starts, `aimPoint` takes `order.target!`. Give it `target: { x: k.x, y: k.y }`.
  To see it: `npm run monkey -- stlo 1`. That is a new tool: random player orders of every kind on every map (`scripts/monkey.ts`), because the computer never gives such orders. `npm run monkey` takes about a minute. Worth it after every
  change to orders.
- **CRASH, from E (27 December, 05:00):** a team that moves in bounds and has nobody `able` left stops the whole battle: `Cannot read properties of undefined (reading 'x')` in `gaitFor` < `arrive` < `bound` < `travel` (`teams.ts`). In `bound`,
  `[].every(...)` is true, so the empty team "arrives", and `arrive` takes `men[0]!`. New since `able` leaves out the man who goes alone (`solo`). `if (!men.length) return;` at the top of `travel` is enough.
  Seen on `cavigny` (seed 9, attack) and `georges` (seed 1, defend, tick 1232), with everybody ordered to the main place by move, advance, assault and sneak in turn.

All wishes so far are done (Soviet side, lanes with depths, `vehicleLost`, `TeamView.later` and `stock`, columns of teams on one lane, mortar smoke and signals, own fire that is called own fire, the right
nation in the closing words, places that change hands unseen, one empty weapon that is no alarm). For Korsun there are weapons, teams, T-34, SU-76, Tiger, riding on tanks, short winter days, ice and white smocks.

## Notes for whoever continues

- Files: `daring.ts` one man alone, `mines.ts` mines, `vehicles.ts` and `vnav.ts` vehicles and their ways, `support.ts` mortars, batteries and charges, `world.ts` ground and lines of sight, `nav.ts` ways, `slots.ts` places to fight from, `state.ts` all data, `see.ts` finding the enemy,
  `fire.ts` bullets, grenades, smoke, `nerve.ts` pinned and nerve, `men.ts` one man, `teams.ts` orders, `setup.ts` start positions, `ending.ts` results.
- For the AI: crossing a bocage bank without a gap takes a man about 10 seconds (cost 9 per metre over 1.5 m), a hedge 5, a stone wall 4,
  a fence 2. Deep water cannot be crossed. An order for a contact uses the contact's id in `targetTeam`.
- Measured with 24 duels each (27 December, after own bullets stopped scaring the men they fly past): a team that walks over 140 m of open field towards one MG 42 squad loses two men in two
  minutes and stops. Shooting from hedge to hedge alone decides nothing in 25 minutes. One team attacks a grenadier squad in a hedge over 100 m of field: straight on it gets there 3 of 24
  times and loses 6 men; after 80 seconds of covering fire from two teams 18 of 24 and 3 men; after four minutes about the same; with a 60 mm mortar on the hedge as well 23 of 24 and 1 man
  (9 of 16 and 4 men against foxholes); around through a lane while two teams fire 20 of 24 and 2 men. With a Sherman in the gate firing first and then driving with them 12 of 12 and 0.4 men,
  10 of 12 and 3 men when a Panzerschreck waits in the hedge (4 of 12 tanks lost). So covering fire opens the way, and a mortar, a tank or the way around makes it cheap.
  Smoke: a mortar that blinds the hedge itself gets them in 14 to 16 of 16 times for 2 men. Smoke thrown into the middle of the field helps nobody, because it hides the enemy from the covering
  teams as well (the order says so). The `advance` order crosses 70 m of open field in a minute and a half with one or two men lost while others cover it. When its goal is an enemy they know
  of, it ends in an assault by itself (`goIn`): 13 of 24 and 3 men.
  The first lesson (`lessonPlan`, 10 seeds): around 7 of 10, across 2 of 10, staying at the first hedge a stalemate.
- The first volley of an ambush is aimed in peace (`Team.sprung`): everybody comes up together, and it hits about twice as well for four seconds.
- On the last metres of an assault men shoot from the hip (`fromTheHip`). It hits nobody, but it keeps heads down.
- At night two rifle teams take a sleeping squad behind a hedge 6 of 12 times, when it is awake 3 of 12 (`tests/sim/watch.test.ts` has the set-up).
- An assault gathers under cover first, rushes to where the enemy was last seen near the goal, not to the exact point, and then clears the place
  step by step. Defenders with their heads down lose nerve fast when men come over the bank.
- Whole battles, computer against computer with `assault` forces (27 December, the last 27 battles): 26 minutes on average, 14 won by the attacker, 31 of 80 American and 23 of
  51 German losses, both sides win about as often. Hit by rifles and submachine guns 25 to 50%, machine guns 20 to 40%, mortars 16 to 32%, grenades 5 to 10%.
- A force that defends and says nothing about `digIn` gets 0.4: scraped holes. Pass 0 for men who were caught on the march.
- Men in an ambush lie still under stray bullets and are not found beyond about 120 m as long as they hold fire. A defender who opens fire at 200 m
  on a company with tanks is beaten in five minutes, one who waits for 90 m holds for half an hour.
- Playing by hand finds more than statistics: write a list of orders with times, run the battle from its seed to a time, look at the messages and a picture of
  what one side knows, add orders, run it again. Every run gives the same battle.
- Artillery and mortars can be called on a place nobody sees, by a platoon or company command: `ok` with a warning, up to 80 m off, no correction.
  Good against a mortar that is only heard. Other teams are still refused. A mortar stops by itself when own men come within 28 m of its target.
- Losses until a side pulls out are now about 30 of 80 and 25 of 50 men (whole battles, seeds 71 and 72).
- Things to look for in whole battles: men with a way who do not move, two men in one place, orders without progress, single steps over 60 ms.
