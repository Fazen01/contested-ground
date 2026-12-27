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
- Close assault: gather, rush, clear. Men who are stood over give up. Dawn and dusk during a battle

## Weak right now

- The player cannot order one man to do something, for example to throw a grenade. That may be right

## Next, in this order

1. Night, fog and rain battles: play them and look.
2. Play whole battles by hand, as attacker and as defender, and mend what feels wrong. That finds more than numbers do.
3. For Korsun: tracks in snow, cold, frozen rivers.
4. Speed: about 0.45 ms for one tick with 130 men now, the worst single step about 30 ms.

## Wishes from others

- From E, two faults with mortars, both seen while playing and again directly in the rules (`usMortar60`, map `hill122`, seed 11, target 100 and 170 m south of it):
  1. An order for smoke is accepted, but no shell is ever fired: after 150 seconds 40 of 40 shells are left, no `smoke` event, and the team is back to "Watching". The same order as `fire` works.
  2. A mortar order ignores `signal` (`mortarOrder` is called in `src/sim/teams.ts` before the signal is looked at), so in a plan with smoke, covering fire and a crossing the smoke starts at once.
  Smoke from the mortar at the same moment as the crossing is what the signals were made for, so these two would help a lot.
(also done: sunken lanes with `heights`, the deeper one counts where they cross, every road on all fourteen maps drivable with `node maps/tools/drive.ts <map>`;
`vehicleLost`; `TeamView.later`; `TeamView.stock`; a queued order that leads nowhere is refused at once; four teams on one lane follow each other: only the team behind
waits, the first one walks as fast as alone)
- From Maps: Korsun needs a Soviet side and snow. Done: weapons, teams, T-34, SU-76, Tiger, riding on tanks, short winter days (`data/`, `riding.ts`, `tests/sim/soviet.test.ts`). They are kept out of the public
  lists (`SECOND_CAMPAIGN` in `index.ts`) until Screens has sounds and Look has pictures. Open: tracks in snow, cold, frozen rivers that carry men but not tanks.

## Notes for whoever continues

- Files: `mines.ts` mines, `vehicles.ts` and `vnav.ts` vehicles and their ways, `support.ts` mortars, batteries and charges, `world.ts` ground and lines of sight, `nav.ts` ways, `slots.ts` places to fight from, `state.ts` all data, `see.ts` finding the enemy,
  `fire.ts` bullets, grenades, smoke, `nerve.ts` pinned and nerve, `men.ts` one man, `teams.ts` orders, `setup.ts` start positions, `ending.ts` results.
- For the AI: crossing a bocage bank without a gap takes a man about 10 seconds (cost 9 per metre over 1.5 m), a hedge 5, a stone wall 4,
  a fence 2. Deep water cannot be crossed. An order for a contact uses the contact's id in `targetTeam`.
- Measured with 16 duels each (27 December): a team that walks over 140 m of open field towards one MG 42 squad loses about one man a minute and
  stops. Three American teams at 100 m pin a grenadier squad (average 0.3) and wear it down in 6 to 8 minutes. One team attacks that squad over 100 m of field:
  straight on without help it gets there 1 of 16 times and loses 7 men; after 80 seconds of covering fire from two teams 7 of 16 and 4 men; after four
  minutes 8 of 16 and 3 men; with a 60 mm mortar on the hedge as well 14 of 16 and 2 men (9 of 16 against foxholes); around through a lane 16 of 16 and 1.5 men.
  With a Sherman in the gate firing first and then driving with them (12 duels): 9 of 12 and 1.3 men, 8 of 12 and 1.8 men when a Panzerschreck team waits
  in the hedge (3 of 12 tanks lost). A Sherman that drives alone over the field at the Panzerschreck is lost 10 of 12 times.
  Teams with an order to fire shoot faster while friends cross, move their fire along the hedge past them and stop shooting where friends already are.
- An assault gathers under cover first, rushes to where the enemy was last seen near the goal, not to the exact point, and then clears the place
  step by step. Defenders with their heads down lose nerve fast when men come over the bank.
- Whole battles, computer against computer with `assault` forces (27 December, about 40 battles): 23 to 25 minutes on average, 26 to 38 of 80 American and 25 of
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
