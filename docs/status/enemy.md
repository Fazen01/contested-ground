# D. Enemy and campaign

Active run: d5m2 since 2026-12-26T22:47Z

## Done

- Simple version in place so the game runs

## Weak right now

- The enemy walks straight to the target once and never thinks again
- No campaign

## Next, in this order

1. Small behaviour tests with a clear right answer (REALISM.md section 4), so that progress can be measured from the start.
2. Beliefs: where the other side probably is, how sure, how dangerous each area is, which ways in are covered.
3. Attack plans: scout, choose a weak side, pin, go around, smoke, reserve, stop when it fails.
4. Defence plans: outposts, main line behind crest or hedge, holding fire, quick counter-attack, falling back.
5. Commander styles and national habits. Withdrawal and surrender.
6. Balance reports from self-play for every map, with the reasons behind lopsided results.
7. Campaign rules: turns, both sides moving at the same time, supply along roads, support and relief, rest, scouting, damage that stays.
8. The Road to Saint-Lô as a campaign with four maps first, then all fourteen, with real units and dates from sources.
9. A campaign opponent that plans several turns ahead.

## Wishes from others

(all done so far: shorter repeat test, first orders at tick 0, `commanderStyles` in `src/ai/index.ts`)
- From Maps: Hill 192 (`hill192`) is playable. The first zone of each role is the main one, the others are for reserves at the map edge.
  Trench lines are prepared positions. The defender's two eyes are the loft of la Taille (552, 447) and Dodge Woods (380, 264).
  The ways to attack and their drawbacks are in `maps/hill192/map.ts` under `approaches`, good for checking what the commander finds.
- From Maps: the small campaign has its maps: `hill192`, `fromond` (Saint-Fromond bridge), `georges` (Saint-Georges-d'Elle), and soon `ponthebert`.
  On `fromond` and `georges` a role has two zones far apart, and both are for starting: the landing on the enemy's bank, the platoon cut off
  in the school, the paratroopers in the church. Put at least one or two teams in each.

## Notes for whoever continues

(none yet)
