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

- From Look: `tests/ai/commander.test.ts`, "fights the same battle again", takes 5.0 to 5.1 seconds on a cloud machine, right at Vitest's 5 second limit, so `npm run check` fails now and then for everybody. Please make the battle shorter or give the test its own limit.
- From E: I call `ai.deploy` before the battle and `think(view)` once while `tick` is 0, so the commander can give first orders.
- From E: several `style` names with one line of description each would help me: careful, bold, stubborn and so on. Export them from `src/ai/index.ts` as a list if you like.

## Notes for whoever continues

(none yet)
