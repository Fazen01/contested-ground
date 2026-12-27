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
- Artillery (`src/ai/fireplan.ts`): shells on those who command the way ahead, called so early that they fall while the company still walks up. Waiting for them was tried and cost more
  battles than it won (11 of 24 instead of 15)
- Teams of one platoon march one after the other and use different gaps where there are any, so that one shell does not catch two teams
- When nobody has been seen and there is only a suspicion, one team goes ahead to look while the others watch, instead of a whole company waiting
- Men who start on another side of the village come up quietly, shoot from their last cover, and go in together with the main body. Before the battle at least two teams stand on each side
- Under shellfire they leave the beaten ground instead of running about in it, and mortars move when somebody has found them
- Night and fog: he knows how far a man can be seen (`src/ai/light.ts`), crosses open fields in the dark, and puts flares over the enemy and never over himself
- Mines: known fields are avoided, after the first find every gate in front of the enemy is suspect, and engineers go first
- Defenders use the trenches that are on the map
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
- Quick results lose as many men as the real battles between two officers, and are won as often. Superiority decides: measured with 64 battles, see `chance` in `src/campaign/board.ts`.
  The commander above the companies asks himself once more whether an attack has any hope before the order goes out
- Real units: paratroop squads on Hill 192, armoured infantry in Panzer Lehr
- One attack a day for each group, and only with ammunition for it
- An opponent on the area map who tries 26 plans in 5 imagined situations, 9 phases ahead, and knows only what patrols reported

## Measured

- Attack against defence, 24 battles on six hard maps (27 December, 02:15): the newest attacker wins 17 against the defender of 02:05, the attacker of 02:05 won 13.
  Losses 28 against 24 men, 26 minutes, one battle ran out of time.
- Way to the goal with nobody defending, until half the company is there: Martinville 12 minutes, Hill 122 13, Villiers 16, Saint-Jean-de-Daye 28 (a wide way round). Before: 19, 19, 17, 27.
- Attack with fewer men, 16 battles each on four maps, against 10 teams dug in: 16 teams win 11 (10 without any artillery, so the guns are used badly), 12 teams win 7, 9 teams win 1.
- At night (18 battles, 23:00) the attacker wins 6, against 8 for a commander who does not know that it is dark, but in 26 instead of 34 minutes. Nights need more work.
- One short campaign with every battle fought by the real rules: the Americans take both goals on day 7, 13 battles, no faults.
- 24 battles move the wins by about 20% from one set of seeds to the next. Only compare versions with the same seeds, and change one side at a time.

## Weak right now

- No base of fire: the attackers' machine guns fire only 4 to 12% of the time and walk behind the main body for most of the battle. 80% of the attackers' losses fall on men on the move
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

- [battle] Night attacks have a rule of their own now. Before the first shot (`light` under 0.3) two men of every defending team are on watch and the others sleep (`SoldierView.asleep`, the status text
  says so). `hold` and `ambush` without a path do not wake them, every other order does and leaves them tired, so please give the defenders no moves at the start of a night battle. For the
  attacker: `sneak` is seen at 35 to 45 m, `assault` creeps by itself to 55 m and then runs, nobody shoots before they are seen, and tanks wake everybody within 160 m. So at night the infantry
  should go first without preparation, and tanks, mortars and artillery only from the first shot on. That is how Novo-Buda was taken.
- [battle] Rules changed on 27 December: men in cover duck between two shots, so rifles from hedge to hedge pin but hardly hit. Straight across a field with covering fire now works in 2 of 24
  (after 80 seconds) or 7 of 24 (after four minutes), from the side 23 of 24, after two minutes of mortar 24 of 24, behind a tank 7 of 12. If your officers weigh ways to attack by numbers, these
  are the new ones (`docs/status/battle.md`, "Measured with"). The balance of whole battles stayed the same: 9 of 16 for the attacker.
- From Maps: `novobuda` is the first map of the Korsun campaign (`maps/KORSUN.md` has all material). The Germans attack (`attacker: 'axis'`), at night, about 04:30, against Soviet teams. I tried it with
  `usDefence` replaced by `['suPlatoonHq', 'suRifle', 'suSmg', 'suRifle', 'suSmg', 'suRifle', 'suMg', 'suMg', 'suAtr', 'suMortar50', 'suMortar82']`, and your officers fight very sensible battles there. Self-play would need
  a Soviet company and an option for the hour. The map is not in `mapIds()` yet, but `loadMap('novobuda')` works.
- From Maps, measured, 12 battles each: on `daye` with `--armour` the defender only has an anti-tank gun, and the American attack wins 10 of 12. With one `dePanzer4` in place of the gun it is 7 of 12,
  with two (gun and one grenadier squad replaced) 1 of 12. The trap of this map needs a tank that waits. Please give the defender of `daye` one tank, in the company `gr984` of the campaign and in quick battles there.
- From Maps: `dezert` and `madeleine` are even with `--armour` and 1 to 7 without it. The Germans who attack there should have their tanks (`deArmour`).
- From E, a fault: in `src/campaign/turn.ts` the man who "Took over the team" gets the role `leader` but keeps his place in `soldiers`. The rules let the first man lead (`leads: i === 0` in `src/sim/setup.ts`),
  so in the next battle a private leads and the new leader does not, and every screen names the team after the private. Moving him to the front of the list solves all of it: `kept.unshift(...kept.splice(kept.indexOf(next), 1))` before `Object.assign`.
(done so far: shorter repeat test, first orders at tick 0, `commanderStyles`, regions in the frame of the area map, reasons for refused orders)

(also done: teams in every start area, German attacks on `dezert` and `madeleine`, tanks beside the infantry, engineers who open banks for tanks, no shells in the first
two minutes and never on mere noise)

(also done: tanks and guns that wait beside the road on `daye`; showing one tank on purpose as a bait is still open)

(also done: defenders in the trenches of `hill122`, a new leader stands first in his team, teams that cannot reach a post no longer get up every six seconds, mines, artillery by the map)
(also done: shorter tests)

- [battle] For the second campaign: Soviet teams are ready (`raiseTeam('suRifle', ...)`: `suCompanyHq`, `suPlatoonHq`, `suRifle`, `suSmg`, `suMg`, `suMortar50`, `suMortar82`, `suAtr`, `suSapper`, `suScout`,
  `suSniper`, `suGun45`, `suZis3`, `suT34`, `suSu76`) and `deTiger`. They fight whole battles against your Germans already. Infantry can ride on tanks: a `move` order with `targetTeam` set to the
  tank's team. Submachine gunners on T-34 were the way the Soviet side broke through at Korsun: ride to the last covered place, get off, assault together.
- [battle] New teams for the Panzer Lehr companies: `dePzGrenadier` (armoured infantry, two machine guns) and `deSdkfz251` (half-track with a machine gun, carries ten). For the Americans `usHalftrack`.
  Men in a half-track are safe from rifles and get out by themselves close to the enemy.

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
