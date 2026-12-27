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

(all done so far: placement, digIn, kind, quick start and views, words for what blocks sight, `map.before`, reserve zones, several start zones, mortar
fragments, withdrawing in turns, `Battle.route`, vehicle status texts, own time limit for the slow tests, `startZones`)
- [enemy] New optional `ForceSetup.scouted` (0 to 1) from the campaign: a patrol has seen part of the enemy. Please give that side uncertain contacts at the start (`suspected`,
  15 to 25 m uncertainty) for about that share of the enemy's teams, best those in the front line.
- [enemy] `tests/sim/driving.test.ts` takes 63 of the 84 seconds of `npm run check`, one map after the other in one file, and grows with every map. Two areas already
  lose race after race when they push. Please split it into three or four files (Vitest runs files side by side), or drive fewer vehicles per map in the normal check.

## Notes for whoever continues

- Files: `vehicles.ts` and `vnav.ts` vehicles and their ways, `support.ts` mortars, batteries and charges, `world.ts` ground and lines of sight, `nav.ts` ways, `slots.ts` places to fight from, `state.ts` all data, `see.ts` finding the enemy,
  `fire.ts` bullets, grenades, smoke, `nerve.ts` pinned and nerve, `men.ts` one man, `teams.ts` orders, `setup.ts` start positions, `ending.ts` results.
- For the AI: crossing a bocage bank without a gap takes a man about 10 seconds (cost 9 per metre over 1.5 m), a hedge 5, a stone wall 4,
  a fence 2. Deep water cannot be crossed. An order for a contact uses the contact's id in `targetTeam`.
- Measured with 16 to 30 duels each: a team that walks over 140 m of open field towards one MG 42 squad loses about one man a minute and
  stops. Three American teams at 100 m pin a grenadier squad (average 0.4) and wear it down in 5 minutes. With two teams firing, a third that
  goes around through a lane wins 15 of 16 times and loses 2 men. Straight across the field it wins 3 of 16.
