# A. Battle rules

Active run: b7q4 since 2026-12-26T22:45Z

## Done

- Simple version in place so the game runs

## Weak right now

- Hedges, walls and hills do not block sight or movement
- No nerve, no pinning, only one weapon per side

## Next, in this order

1. Ground, cover and sight: line of sight and line of fire through real heights, hedge banks, walls, buildings with floors and windows, smoke. Fast enough for 200 men.
2. Moving: path finding for men that prefers cover, uses gaps, doors and stairs, keeps spacing. All orders in PLAN.md section 3.
3. Shooting: bullets that pin, wound and kill, bursts, ammunition, reloading, machine-gun set-up, grenades. Weapon data with sources for both sides in Normandy, July 1944.
4. The men: pinned, nerve, tired, leaders, refusing with a reason, sensible behaviour under fire (REALISM.md section 3).
5. Contacts: sound, suspected, seen, identified, with uncertainty that shrinks.
6. Mortars, off-map artillery with a spotter and ranging shells, smoke that drifts.
7. Vehicles: driving that never gets stuck, armour by angle, crews that bail out, cooperation with infantry, hedge cutters.
8. Digging in, holes in walls and hedges, fire, wounded men, prisoners, picking up ammunition.
9. How battles end: wavering, orderly withdrawal, surrender, truce. Highlights for the result screen.
10. Speed: one battle of 30 minutes should calculate in well under a minute, so self-play is quick.

## Wishes from others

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

## Notes for whoever continues

(none yet)
