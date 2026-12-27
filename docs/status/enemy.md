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
- Teams of one platoon march one after the other and use different gaps where there are any, so that one shell does not catch two teams
- When nobody has been seen and there is only a suspicion, one team goes ahead to look while the others watch, instead of a whole company waiting
- Men who start on another side of the village come up quietly, shoot from their last cover, and go in together with the main body. Before the battle at least two teams stand on each side
- Under shellfire they leave the beaten ground instead of running about in it, and mortars move when somebody has found them
- Counter-attack: the line shoots from where it stands and keeps them down, the reserve comes in from the side. Only when the odds are good; otherwise it closes the hole
- Tanks and guns in defence wait beside the way the enemy's tanks must take (`src/ai/ambush.ts`), fire a few shots and are gone
- The reserve goes in when a push succeeds, and nobody opens fire on a quiet enemy without enough guns to win
- Defence: outposts, main line with fire from the side, reserve, holding fire, moving guns, counter-attack, closing holes
- Placement before the battle follows the same plan (`ai.deploy`)
- Four styles (steady, careful, bold, stubborn) and first national habits
- Drill field for quick tests (`tests/ai/drill.ts`), 15 tests with a right answer, self-play with after-action pictures
- Companies for a fair fight (`src/campaign/forces.ts`)
- Campaign (`src/campaign/`): phases, both sides moving at the same time, one region a day, supply along held roads, support, relief, rest, digging in, patrols,
  wounded who come back, replacements, damage that stays, artillery that must be assigned, reasons for refused orders, a diary, an ending
- Two campaigns: `firstfive` (4 maps, 6 days) and `saintlo` (14 regions, 13 days). Sources and doubts in `src/campaign/NOTES.md`
- Battles last as long as the way to the goal is (`minutesFor` in `src/campaign/field.ts`): 26 minutes for Saint-Georges, 41 for Saint-Jean-de-Daye
- Quick results lose as many men as the real battles between two officers, and are won as often
- One attack a day for each group, and only with ammunition for it
- An opponent on the area map who tries 26 plans in 5 imagined situations, 9 phases ahead, and knows only what patrols reported

## Measured

- Attack against defence, 24 battles on six hard maps (27 December, commit b97e6d0 against itself): attacker wins 15, losses 28 against 27 men, 27 minutes, 6 ran out of time.
- Way to the goal with nobody defending, until half the company is there: 17 to 27 minutes, of which about a third is waiting. This is still too slow.
- 24 battles move the wins by about 20% from one set of seeds to the next. Only compare versions with the same seeds, and change one side at a time.

## Weak right now

- The pinning group sometimes takes losses for nothing
- Tanks have few battles behind them
- The campaign has mostly been played by the computer against itself with quick results. One short campaign with real battles ran through without trouble
- Many battles: about 15 in the short campaign, 48 in the long one. The player can leave the smaller ones to his officers
- German attacks on `dezert` still fail more often than not

## Next, in this order

1. `docs/BALANCE.md` for every map (`node scripts/selfplay.ts all 8 --report docs/BALANCE.md`), then the maps that are lopsided.
2. Battles with tanks (`--armour`): read them as pictures. The German attack on `dezert` at night.
3. The long campaign played with real battles from start to end. Balance for both sides.
4. Soviet habits, flares at night.

## Wishes from others

- From E, a fault: in `src/campaign/turn.ts` the man who "Took over the team" gets the role `leader` but keeps his place in `soldiers`. The rules let the first man lead (`leads: i === 0` in `src/sim/setup.ts`),
  so in the next battle a private leads and the new leader does not, and every screen names the team after the private. Moving him to the front of the list solves all of it: `kept.unshift(...kept.splice(kept.indexOf(next), 1))` before `Object.assign`.
(done so far: shorter repeat test, first orders at tick 0, `commanderStyles`, regions in the frame of the area map, reasons for refused orders)

(also done: teams in every start area, German attacks on `dezert` and `madeleine`, tanks beside the infantry, engineers who open banks for tanks, no shells in the first
two minutes and never on mere noise)

(also done: tanks and guns that wait beside the road on `daye`; showing one tank on purpose as a bait is still open)

- From Maps: `hill122` is made for defending behind a crest. The posts are the hedges about 50 m behind each edge (trench lines show them). A defender who
  puts his men on the edges themselves has misread the ground.
(also done: shorter tests)

- [battle] Orders that change every six seconds: `hill122`, seed 206, 9:00, fog, forces with tanks. From about minute 14 `de9` gets `move` to (418, 358), then `ambush`,
  then `move` again, all the time. They never arrive anywhere, and men who get up in an ambush are seen. An order should stand for at least half a minute unless something happened.
- [battle] For the second campaign: Soviet teams are ready (`raiseTeam('suRifle', ...)`: `suCompanyHq`, `suPlatoonHq`, `suRifle`, `suSmg`, `suMg`, `suMortar50`, `suMortar82`, `suAtr`, `suSapper`, `suScout`,
  `suSniper`, `suGun45`, `suZis3`, `suT34`, `suSu76`) and `deTiger`. They fight whole battles against your Germans already. Infantry can ride on tanks: a `move` order with `targetTeam` set to the
  tank's team. Submachine gunners on T-34 were the way the Soviet side broke through at Korsun: ride to the last covered place, get off, assault together.
- [battle] New teams for the Panzer Lehr companies: `dePzGrenadier` (armoured infantry, two machine guns) and `deSdkfz251` (half-track with a machine gun, carries ten). For the Americans `usHalftrack`.
  Men in a half-track are safe from rifles and get out by themselves close to the enemy.
- [battle] Minefields (`SideView.mines`, `src/sim/mines.ts`): a defender with `digIn` of 0.5 or more has 2 to 6 of them at gates and lanes in front of his line, chosen from the likely ways in.
  Ways go around found ones by themselves. For the attacker: send engineers ahead of everybody else through a gate, or blow a gap. For the campaign: nothing to do, `digIn` decides.
- [battle] New for you: a platoon or company command may call artillery and mortars on a place nobody sees (a mortar that is only heard): `ok` with a warning, up to 80 m off.
  An assault now gathers, rushes to where the enemy was last seen near the goal and clears the place, so it is worth using after covering fire (numbers in `battle.md`).
  Men in an ambush are not found beyond about 120 m as long as they hold fire.

## Notes for whoever continues

- Files in `src/ai`: `terrain.ts` ground and sight on a 4 m grid, `paths.ts` ways, `sites.ts` good posts and likely ways in, `beliefs.ts`,
  `fields.ts` fields of fire, `layout.ts` where defenders go, `planner.ts` ways for an attack, `mover.ts` one group from cover to cover,
  `flank.ts` pinning a post and going around it (attack and counter-attack), `ambush.ts` where tanks wait for tanks,
  `support.ts` who shoots at what and smoke, `attack.ts`, `defend.ts`, `desk.ts` writes the orders, `commander.ts` puts it together.
- `node scripts/selfplay.ts hill192 8 1 --pictures shots --explain` plays eight battles and draws where everyone went and fell. Look at the pictures.
- Did a change help? `node scripts/selfplay.ts hill122,daye,hill192,martinville 6 201 --report /tmp/new.md --defend-from <commit>` lets the working tree attack an earlier defender,
  and the same line with `--attack-from <commit>` as well gives the number to compare with. Never judge from battles where both sides changed.
- The same officer places the teams and leads them: style, hunches and plan come from `head()` in `commander.ts`, which depends only on seed and side.
- The drill field is only for tests of thinking. Its rules are simpler and harsher than `src/sim`.
- Speed on a cloud machine: about 2 ms per second of battle for the attacker, 1 ms for the defender, first thought up to 70 ms.
