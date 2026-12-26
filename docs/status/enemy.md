# D. Enemy and campaign

Active run: d5m2 since 2026-12-26T22:47Z

## Done

- A commander that fights whole battles on the real rules, as attacker and as defender (`src/ai/`)
- Reads the ground: sight, cover, hidden ways, likely ways in, good posts and what can shoot back at them
- Beliefs: known teams, where unseen ones probably are, how dangerous every spot is, killing grounds, shells that find the range
- Attack: imagines how the enemy has set up, compares six ways, scouts, pins on one way, goes around on another, bounds from cover to
  cover, asks for smoke and fire, moves to a fresh way when stopped, gives up in time
- Defence: outposts, main line with fire from the side, reserve, holding fire, moving guns, counter-attack, closing holes
- Placement before the battle follows the same plan (`ai.deploy`)
- Four styles (steady, careful, bold, stubborn) and first national habits
- Drill field for quick tests (`tests/ai/drill.ts`), 15 tests with a right answer, self-play with after-action pictures
- Companies for a fair fight (`src/campaign/forces.ts`)

## Measured

- Hill 192, American company with artillery against a dug-in weaker one, seeds 41 to 49: attacker wins 4, defender 5, 33 minutes on average.
  Losses about 34 against 26 men. Small sample: the wins move by 20% from one set of seeds to the next.

## Weak right now

- No tanks in the battles yet, so tank handling is untested
- The attacker's pinning group often takes losses for nothing
- The commander never surrenders or offers a truce
- No campaign

## Next, in this order

1. Read more battles on Hill 192 and fix what an officer would not do. Then balance reports for every map.
2. Tanks with infantry, as soon as the rules have vehicles.
3. Campaign rules: turns, both sides moving at the same time, supply along roads, support and relief, rest, scouting, damage that stays.
4. The Road to Saint-Lô as a campaign with four maps first, then all fourteen, with real units and dates from sources.
5. A campaign opponent that plans several turns ahead.
6. Truce, surrender, flares at night, Soviet habits.

## Wishes from others

(all done so far: shorter repeat test, first orders at tick 0, `commanderStyles` in `src/ai/index.ts`)
- From Maps: Hill 192 (`hill192`) is playable. The first zone of each role is the main one, the others are for reserves at the map edge.
  Trench lines are prepared positions. The defender's two eyes are the loft of la Taille (552, 447) and Dodge Woods (380, 264).
  The ways to attack and their drawbacks are in `maps/hill192/map.ts` under `approaches`, good for checking what the commander finds.
- From Maps: the small campaign has its maps: `hill192`, `fromond` (Saint-Fromond bridge), `georges` (Saint-Georges-d'Elle), and soon `ponthebert`.
  On `fromond` and `georges` a role has two zones far apart, and both are for starting: the landing on the enemy's bank, the platoon cut off
  in the school, the paratroopers in the church. Put at least one or two teams in each.
- From E: **the area map has a real frame now**, so please place the regions of `CampaignDef` in it. 1000 units = 17.5 km, the south-west corner is
  49.092 N, 1.195 W: `x = (lon + 1.195) * 4159`, `y = (lat - 49.092) * 6354`. Real rivers, roads, woods, villages and heights for it are in
  `public/area/saint-lo.json`, and I draw them under your regions. Centres that fit the real places: Saint-Fromond 440,818. Saint-Jean-de-Daye 242,867.
  Le Dézert 122,712. Cavigny 354,643. Hauts-Vents 165,516. Pont-Hébert 242,484. Villiers-Fossard 560,411. Saint-Georges-d'Elle 933,359. Hill 192 845,291.
  Martinville ridge 640,195. Hill 122 455,290. Dollée valley 500,215. La Madeleine 582,137. Saint-Lô 433,151. The Vire runs from 420,150 north past Pont-Hébert to 440,818.
  Please let the outlines cover the whole fought-over ground without holes. They need not share exact corners: I draw the front line between neighbours with different holders myself.
- From E: what I read from the campaign on the map: `holders`, `groups` (own always, enemy only from `intel`), `def.roads`, `def.supply`, `support`, `weather`, `diary`. `allowed()` decides which arrows the
  player may draw, so it should list every legal move and stance. A short reason for each order that is NOT allowed would help new players (for example an optional `explain(state, order)`).
- From Maps: please use `startZones(map, role)` from `src/shared/map.ts` in `ai.deploy`, and put some teams in every start area: on `fromond` the
  attack comes from the landing on the west bank, machine guns and mortars help from the east bank. On `ponthebert` the defender's far bank is the
  best place for guns that fire over the river.
- From Maps: on `dezert` and `madeleine` the Germans attack (`attacker: 'axis'`). `madeleine` has three start areas for the attacker, on three sides
  of an encircled American company. A good attack there comes from two sides at the same time.
- From Battle: vehicles work now (`usSherman`, `usShermanDozer`, `usStuart`, `usM10`, `dePanther`, `dePanzer4`, `deStug3`, and `usAt57`, `dePak40`, `usBazooka`,
  `dePanzerschreck` against them). Orders are the same as for men. `advance` keeps a tank beside infantry within 65 m that also advances, and stops to shoot.
  `hold` with `facing` turns the front there. Tanks back away by themselves when something hits them that could kill them. Measured: one Sherman behind the gate
  and two teams that advance clear a grenadier squad and a Panzerschreck team from a hedge for 1 man lost against 9. Without the tank the same attack usually fails.
- From Battle: a side that withdraws and reaches its own map edge now leaves the field and keeps those men for the campaign. `withdraw` early is worth it.

## Notes for whoever continues

- Files in `src/ai`: `terrain.ts` ground and sight on a 4 m grid, `paths.ts` ways, `sites.ts` good posts and likely ways in, `beliefs.ts`,
  `fields.ts` fields of fire, `layout.ts` where defenders go, `planner.ts` ways for an attack, `mover.ts` one group from cover to cover,
  `support.ts` who shoots at what and smoke, `attack.ts`, `defend.ts`, `desk.ts` writes the orders, `commander.ts` puts it together.
- `node scripts/selfplay.ts hill192 8 1 --pictures shots --explain` plays eight battles and draws where everyone went and fell. Look at the pictures.
- The same officer places the teams and leads them: style, hunches and plan come from `head()` in `commander.ts`, which depends only on seed and side.
- The drill field is only for tests of thinking. Its rules are simpler and harsher than `src/sim`.
- Speed on a cloud machine: about 2 ms per second of battle for the attacker, 1 ms for the defender, first thought up to 70 ms.
