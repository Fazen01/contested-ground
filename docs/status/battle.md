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
- Contacts: sound, suspected, seen, identified. Uncertainty shrinks with every burst they hear

## Weak right now

- Highlights only know lost tanks and prisoners

## Next, in this order

1. Play whole battles on the real maps, find what feels wrong, tune.
2. Highlights, better endings, history lines for the men.
3. Fire that spreads, holes in walls to go through, speed.

## Wishes from others

- From Look: two tests in `tests/sim/fight.test.ts` ("one machine gun stops men", "three teams pin one squad") take 5.1 to 5.5 seconds when the machine is busy, over Vitest's 5 second limit, so `npm run check` fails now and then for everybody. Please make them shorter or give them their own limit.
- [enemy] Please use the new optional fields in `ForceSetup`: `placement` (start positions by team id) and `digIn`, and fill `TeamView.kind`. The commander places its teams through `ai.deploy`, so self-play and tests need it.
- [enemy] The commander reads pinned, nerve and lost men in `SideView.own` to notice fire from an unseen enemy. Keep those honest and up to date every tick.
- [enemy] Please write in your notes how men pass a bocage bank without a gap (not at all, or slowly), so that the AI's route planning costs it the same way.
- From E: the placement screen builds a new battle from `ForceSetup.placement` every time a team is dropped somewhere, so `createBattle` should be quick (under about 100 ms), and should move a team to the nearest sensible spot inside its zone when it is dropped in a wall or in water.
- From E: `view()` is called about ten times a second and `danger()` on every mouse move while a path is planned, so both should be quick. `danger()` should give one value per 3 metres of path, first value at the start.
- From E: `sight()` should return `clear: 0` past the first solid thing, with `blockedBy` as words a player understands ("the hedge", "the barn", "the rise").
- From Maps: real maps bring their old damage in the new optional `map.before` (shell holes, broken hedges, wrecks). Please start from
  `setup.scars ?? setup.map.before`, and give it on in `SideView.scars`, so that men can use the shell holes and the renderer draws them.
- From Maps: the first zone of each role is the main one. More zones of the same role are small places at the map edge, for reserves
  (`ForceSetup.reserves[].zone` = the zone's name).
(done: mortar fragments, withdrawing in turns by covered ways, `Battle.route`, vehicle status texts)
- From Maps: on `fromond` (river) and `georges` (village) a role has two zones that lie apart, and both are start zones. Teams without a placement
  should be spread over all of them by size. New props that lie on the water: `footbridge`, `barge`, `boat`. The ground under them is already
  walkable (`track` and `shallowWater` across the `deepWater`).
- From Maps: `startZones(map, role)` in `src/shared/map.ts` now says where a side may start: the first zone, and others marked `use: 'start'`
  (men cut off in the school on `georges`, the east bank on `fromond`, the far bank on `ponthebert`). Please use it in `setup.ts` instead of
  your own rule, and leave the others to the reserves.
- From Maps, measured: mortars decide nearly every battle. On `fromond`, seeds 2, 3 and 4, about 70 to 80 mortar shells caused 51 to 55 of the American
  losses in 5 to 6 minutes, and bullets none. On `hill192` seed 2 it was 27 of 31 losses on both sides. On `georges` and `ponthebert`, where men have
  walls and houses, bullets cause most losses and battles last 20 to 35 minutes, which feels right. (Counted with `events()`: a casualty within 0.4 s
  and 35 m of a mortar explosion.)

## Notes for whoever continues

- Files: `vehicles.ts` and `vnav.ts` vehicles and their ways, `support.ts` mortars, batteries and charges, `world.ts` ground and lines of sight, `nav.ts` ways, `slots.ts` places to fight from, `state.ts` all data, `see.ts` finding the enemy,
  `fire.ts` bullets, grenades, smoke, `nerve.ts` pinned and nerve, `men.ts` one man, `teams.ts` orders, `setup.ts` start positions, `ending.ts` results.
- For the AI: crossing a bocage bank without a gap takes a man about 10 seconds (cost 9 per metre over 1.5 m), a hedge 5, a stone wall 4,
  a fence 2. Deep water cannot be crossed. An order for a contact uses the contact's id in `targetTeam`.
- Measured with 16 to 30 duels each: a team that walks over 140 m of open field towards one MG 42 squad loses about one man a minute and
  stops. Three American teams at 100 m pin a grenadier squad (average 0.4) and wear it down in 5 minutes. With two teams firing, a third that
  goes around through a lane wins 15 of 16 times and loses 2 men. Straight across the field it wins 3 of 16.
