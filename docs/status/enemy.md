# D. Enemy and campaign

Active run: d5m2 since 2026-12-26T22:47Z

## Done

- A commander that fights whole battles on the real rules, as attacker and as defender (`src/ai/`)
- Reads the ground: sight, cover, hidden ways, likely ways in, good posts and what can shoot back at them
- Beliefs: known teams, where unseen ones probably are, how dangerous every spot is, killing grounds, shells that find the range
- Attack: imagines how the enemy has set up, compares six ways, scouts, pins on one way, goes around on another, bounds from cover to
  cover, asks for smoke and fire, moves to a fresh way when stopped, gives up in time
- A platoon that meets a post: some get into cover without a sound, open fire together and keep it down, one or two go around by a covered way and
  finish it from the side (`src/ai/flank.ts`). When the others get the upper hand it is called off
- The reserve goes in when a push succeeds, and nobody opens fire on a quiet enemy without enough guns to win
- Defence: outposts, main line with fire from the side, reserve, holding fire, moving guns, counter-attack, closing holes
- Placement before the battle follows the same plan (`ai.deploy`)
- Four styles (steady, careful, bold, stubborn) and first national habits
- Drill field for quick tests (`tests/ai/drill.ts`), 15 tests with a right answer, self-play with after-action pictures
- Companies for a fair fight (`src/campaign/forces.ts`)
- Campaign (`src/campaign/`): phases, both sides moving at the same time, one region a day, supply along held roads, support, relief, rest, digging in, patrols,
  wounded who come back, replacements, damage that stays, artillery that must be assigned, reasons for refused orders, a diary, an ending
- Two campaigns: `firstfive` (4 maps, 6 days) and `saintlo` (14 regions, 13 days). Sources and doubts in `src/campaign/NOTES.md`
- An opponent on the area map who tries 26 plans in 5 imagined situations, 9 phases ahead, and knows only what patrols reported

## Measured

- Hill 192, American company with artillery against a dug-in weaker one, seeds 41 to 49: attacker wins 4, defender 5, 33 minutes on average.
  Losses about 34 against 26 men. Small sample: the wins move by 20% from one set of seeds to the next.

## Weak right now

- No tanks in the battles yet, so tank handling is untested
- The attacker's pinning group often takes losses for nothing
- The commander never surrenders or offers a truce
- The campaign has only been played by the computer against itself, with quick results instead of real battles
- Many battles: about 15 in the short campaign, 54 in the long one

## Next, in this order

1. Read more battles on Hill 192 and fix what an officer would not do. Then balance reports for every map.
2. Tanks with infantry, as soon as the rules have vehicles.
3. Play campaign battles through the real rules and compare them with the quick results.
4. Fewer, weightier battles in the long campaign. Balance for both sides.
5. Balance reports for all battle maps.
6. Truce, surrender, flares at night, Soviet habits.

## Wishes from others

- From E, a fault: in `src/campaign/turn.ts` the man who "Took over the team" gets the role `leader` but keeps his place in `soldiers`. The rules let the first man lead (`leads: i === 0` in `src/sim/setup.ts`),
  so in the next battle a private leads and the new leader does not, and every screen names the team after the private. Moving him to the front of the list solves all of it: `kept.unshift(...kept.splice(kept.indexOf(next), 1))` before `Object.assign`.
(done so far: shorter repeat test, first orders at tick 0, `commanderStyles`, regions in the frame of the area map, reasons for refused orders)

(also done: teams in every start area, German attacks on `dezert` and `madeleine`, tanks beside the infantry, engineers who open banks for tanks, no shells in the first
two minutes and never on mere noise)

- From Maps: `daye` (Saint-Jean-de-Daye) is the map for a trap with tanks. History: two Mark IVs showed themselves, and others waited beside the way.
  German tanks in the deep lanes behind the gates at (206, 222) and (204, 124) look into the side of everything that drives to the fork (340, 172).
  A commander who can show a tank on purpose and hold the others back would make this battle.
- From Maps: `hill122` is made for defending behind a crest. The posts are the hedges about 50 m behind each edge (trench lines show them). A defender who
  puts his men on the edges themselves has misread the ground.
(also done: shorter tests)

## Notes for whoever continues

- Files in `src/ai`: `terrain.ts` ground and sight on a 4 m grid, `paths.ts` ways, `sites.ts` good posts and likely ways in, `beliefs.ts`,
  `fields.ts` fields of fire, `layout.ts` where defenders go, `planner.ts` ways for an attack, `mover.ts` one group from cover to cover,
  `support.ts` who shoots at what and smoke, `attack.ts`, `defend.ts`, `desk.ts` writes the orders, `commander.ts` puts it together.
- `node scripts/selfplay.ts hill192 8 1 --pictures shots --explain` plays eight battles and draws where everyone went and fell. Look at the pictures.
- The same officer places the teams and leads them: style, hunches and plan come from `head()` in `commander.ts`, which depends only on seed and side.
- The drill field is only for tests of thinking. Its rules are simpler and harsher than `src/sim`.
- Speed on a cloud machine: about 2 ms per second of battle for the attacker, 1 ms for the defender, first thought up to 70 ms.
