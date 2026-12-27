# C. Maps

Active run: none

**Decided by the player, 27 December 21:44 UTC: this area is finished tonight. Read the first wish under "Wishes from others" before anything else. The maps stand still after that. Other areas: please send no new wishes here, only faults.**

## Done

- Map tools in `src/mapgen`: a map is a readable description (`plan.ts`) that `compose.ts` turns into a full map. Fields divide themselves the
  way farmers would, every field gets a gate, lanes sink, rivers cut banks, streets get houses with yards and gardens
- Checker (`check.ts`, `tests/maps`): blocked roads, closed fields, houses in hedges, empty ground, unplanned long views, how much of each way to
  attack the enemy can see
- **Hill 192** (`hill192`): full version, the first and the measure for the others
- **Saint-Fromond bridge** (`fromond`): full version, looked at in the game
- **Saint-Georges-d'Elle** (`georges`): full version
- **Pont-Hébert** (`ponthebert`): full version. With it the small campaign has its four maps
- **Le Dézert** (`dezert`): full version. The Germans attack here (`attacker: 'axis'`), with tanks
- **Les Hauts-Vents** (`hautsvents`): full version. Easy to take, hard to hold
- **Martinville ridge** (`martinville`): full version. One ridge, three kinds of battle
- **Villiers-Fossard** (`villiers`): full version. No gate leads where you want to go. Needs engineers with charges, or the dozer
- **Cavigny** (`cavigny`): full version. Low orchards where kneeling men see more. No fight is known here, the notes say so
- **Saint-Jean-de-Daye** (`daye`): full version. The bait: an open plain for tanks, and a trap beside it
- **Hill 122** (`hill122`): full version. False crests, the enemy behind every edge
- **The Dollée valley** (`dollee`): full version. The stream is the only trench on two bare slopes. No fight is known here, the notes say so
- **Saint-Lô** (`stlo`): full version. The streets are gone: one open street for tanks, one buried street for men. With it campaign 1 has all fourteen maps
- **Novo-Buda** (`novobuda`): the first map of campaign 2, in snow. Two villages, one ravine. In the lists since 27 December
- **The Gniloy Tikich** (`tikich`): the second map of campaign 2. One river, four bad ways over, and a spur in the bend that decides. In the lists too, and the Germans have no mortars, guns or vehicles there (`gone` in `src/ui/game/places.ts`)
- **Hill 239** (`hill239`): the third map of campaign 2, for tanks. West of the edge one sees half a kilometre, behind it hardly two hundred metres. In the lists since 27 December
- **Shanderovka** (`shanderovka`): the fourth map of campaign 2, a Soviet attack at dusk. The best way to the crossroads is blocked by a column of carts: a wall for tanks, cover for men. In the lists since 27 December
- **Pochapintsy** (`pochapintsy`): the fifth map of campaign 2. Before the light: tanks guard a road, in the dark they are blind, and at a quarter to seven it turns grey
- **Khilki** (`khilki`): the sixth map of campaign 2. A bowl between heights, four ways down for tanks, and every gun covers one of them
- **Komarovka** (`komarovka`): the seventh map of campaign 2. A frozen bog full of reeds. In the reeds nobody sees you, in the four lanes everybody does
- **Zhurzhintsy** (`zhurzhintsy`): the eighth map of campaign 2. A battery above the hollow, and nothing is behind it: all-round defence
- **La Madeleine** (`madeleine`): full version. The Germans attack from three sides (`attacker: 'axis'`)
- **The airfield of Korsun** (`airfield`): the 23rd map. The runway is the only firm ground and the fog lies on it, nobody knows for how long. In the lists since the evening of 27 December, with companies from Enemy, words from Screens and seven wrecked aircraft from Look
- **Lysyanka** (`lysyanka`): the 24th map. A bridge for the men, a ford for the tanks, four hundred metres apart. In the lists and in the Korsun campaign. With it the number in PLAN.md is reached

## Map ids

`hill192`, `fromond` (Saint-Fromond), `georges` (Saint-Georges-d'Elle), `ponthebert` (Pont-Hébert), `dezert` (Le Dézert), `madeleine` (La Madeleine), `hautsvents` (Les Hauts-Vents), `martinville`, `villiers`, `cavigny`, `daye`, `hill122`, `dollee`, `stlo`. Campaign 2: `novobuda`, `tikich`, `hill239`, `shanderovka`, `pochapintsy`, `khilki`, `komarovka`, `zhurzhintsy`, `airfield`, `lysyanka`.

## Weak right now

- Balance. Wins of the attacker in percent, twelve battles each. **A number without a time in the last column is from the morning of 27 December and older than most rules, the attacker of today and the last change to the fields.** Twelve battles have a wide margin: `madeleine` went from 83 to 33
  and `villiers` from 83 to 50 by chance alone. Look at the pictures as well: the question is not only who wins, but whether the idea of the map happens.

  | Map | Attacker | Seeds 1 to 12 | Seeds 101 to 112 | Minutes | Remark |
  |---|---|---|---|---|---|
  | `hill192` | American | | 50 | 31 | At 20:45 on 27 December, **with tanks**. Infantry alone 25 |
  | `ponthebert` | American | | 50 | 28 | At 21:00 on 27 December, without tanks |
  | `fromond` | American | 58 | | 15 | Short |
  | `martinville` | American | | 58 | 27 | At 21:00 on 27 December, without tanks |
  | `villiers` | American | | 50 | 27 | At 21:00 on 27 December, without tanks (5 of 10, two battles were cut off). With tanks 42. Five prepared trenches instead of ten |
  | `stlo` | American | 25 | 58 | 26 | With tanks, which Enemy must still set. Courts and wings since 27 December, and with them it is measured with the harder rules of the afternoon. The old one had 25 and 50 with the same rules |
  | `hautsvents` | American | 50 | 42 | 33 | At 20:45 on 27 December, **with tanks** (a combat command took it), and six prepared trenches instead of eleven. Infantry alone 17 |
  | `hill122` | American | | 8 | 33 | **Too hard.** At 21:00 on 27 December, without tanks. With tanks 17. Played twice by hand |
  | `cavigny` | American | 67 | | 19 | |
  | `georges` | American | 67 | 50 | 26 | The church tower can be climbed now |
  | `dezert` | German | | 25 | 25 | At 17:00 on 27 December, with two prepared trenches instead of nine (0 before). The attack failed in reality too |
  | `madeleine` | German | 83 | 33 | 13 | Short |
  | `daye` | American | 58 | 75 | 31 | Germans listen in the western lane now |
  | `dollee` | American | 33 | 50 | 32 | At 20:45 on 27 December, with four prepared trenches instead of eight (33 before) |
  | `novobuda` | German | 75 | 17 | 38 | At 04:30. The second number is from 16:30 on 27 December, before that 42. **Probably too hard** |
  | `tikich` | German | 75 | 33 | 31 | At 07:00, no artillery. At 17:00 on 27 December, without trenches on the spur (0 before) |
  | `hill239` | German | 33 | 58 | 36 | A gully keeps tanks out of the valley |
  | `shanderovka` | Soviet | 42 | | 41 | At 17:30, while the light goes. By day 11 to 1 |
  | `pochapintsy` | German | 42 | 67 | 33 | At 06:00, half an hour of darkness left |
  | `khilki` | Soviet | 67 | 50 | 39 | At 16:15, with tanks. The second number is from 17:00 on 27 December |
  | `komarovka` | Soviet | 33 | | 44 | At 06:55. The reeds |
  | `lysyanka` | German | 42 | 42 | 32 | At 14:00, with ten Soviet teams, at 19:00 on 27 December. Played by hand as well |
  | `airfield` | Soviet | 75 | 50 | 41 | At 08:00 in fog |
  | `zhurzhintsy` | German | 42 | | 33 | At 06:25. A battery in all-round defence |

- Measured again on 27 December with everybody's rules of 11:47, seeds 101 to 112, wins of the attacker out of 12: ponthebert 5, dollee 1, stlo 3 of 10, hill192 3, hautsvents 3, hill122 4, villiers 2, martinville 5, daye 6, dezert 2, madeleine 5, cavigny 7,
  fromond 7, georges 8, khilki 3, novobuda 3, tikich 1, hill239 7, shanderovka 5. Together 80 of 226, 35%. Attacks have become harder everywhere since the morning, on old and new versions of the maps alike, so it is not the ground. Enemy knows
- **A map that is too hard for the attacker: count its prepared trenches first** (`dugIn`, `kind: 'trench'`). With the rules of 27 December a man in a trench is hardly ever hit from afar. Taking away those that nobody had time to dig in reality moved `tikich` from 0 to 13 of 24, `dezert` from 0 to 3 of 12, `villiers` from 2 to 5 of 12.
  On `hill192` it changed nothing (2 of 12 with nine or sixteen), nor did a third fire mission. The attack reaches the last hedge on four different ways and stops there. The trenches stay, because they are in all accounts
- Props are only names until Look has models for them

## When the player starts this area again

**27 December, 22:15 UTC: the player lets Enemy do this round of balance, when its attacker is finished (step 4 of its plan in `docs/status/enemy.md`).** This area stays closed.

**The ground stands still since `9558933` (27 December, 21:50 UTC).** That is the last commit that changed a map or the map tools. All 24 maps are in the lists, the checker finds no fault on any, and every claim about sight in the notes was true at that commit.

1. **Measure first, change nothing.** All 24 maps against the attacker as he is then, seeds 101 to 112 and 1 to 12: `node scripts/selfplay.ts <map> 12 101 --minutes 70 --explain --pictures <folder>`, (Enemy gives tanks on `hautsvents`, `hill192`, `villiers` and `stlo` by itself since 21:50). It takes about two minutes for a map, an hour and a half in all.
2. **Too hard, as far as it is known:** `hill122` (1 of 12, with tanks 2). `hautsvents` (2 of 12) and `hill192` (3 of 12), but only without the tanks they had in reality: with them 11 of 24 and 6 of 12. `novobuda` (2 of 12 at 16:30). `dezert` (3 of 12), which may stay so, the attack failed in reality.
   Perhaps `komarovka` (4 of 12, only measured once)
3. **Too easy, as far as it is known:** `georges` (8 of 12) and `airfield` (15 of 24), both at the edge. The others lie between 35 and 65 percent or were not measured since the attacker changed: `daye`, `cavigny`, `georges`, `fromond`, `madeleine`, `dezert`, `stlo` and all of Korsun
4. **What to try there, in this order.** First the companies (only `hill122` still waits for its tanks, see `enemy.md`). Then the prepared trenches (see below): a trench is worth a team. Then the place that decides, one hedge or one block closer to the attacker: on `lysyanka` that was the difference between 6 and 10 of 24.
   For `hill122`: the armoured company with one more rifle squad, and if that is not enough, the crossroads at (421, 395) as the place with `value: 3` instead of the crest farm, one edge earlier. For `novobuda`: look at its six trenches. Never by making the ground flatter or the hedges fewer
5. **Left lying on purpose:** Look has built `strawRick` for me. It is on no map yet, because it stops bullets and would change the ground. It belongs on the fields of the Korsun maps instead of a third of the round haystacks, with entries for `strawRick` and `strawRickPart` in `SOLID` (`src/mapgen/plan.ts`)

## Campaign 2 (Korsun)

Its places are `novobuda`, `tikich`, `hill239`, `shanderovka`, `pochapintsy`, `khilki`, `komarovka`, `zhurzhintsy` and `lysyanka`. `airfield` is a map of its own, for quick battles. What is known about the other places, ground and fights, and ideas for them: `maps/KORSUN.md`.

## How to work

| Command | Does |
|---|---|
| `node maps/tools/report.ts <map>` | The checker with all numbers and notes |
| `node maps/tools/preview.ts <map> out.png --plan` | Drawing from above in two seconds, with zones and places |
| `node maps/tools/preview.ts <map> out.png 150 390 170` | The same, zoomed: middle x, y and width |
| `node maps/tools/posts.ts <map> 640,350,90` or `"190,350>240,322"` | Where would you put the machine gun? The ten spots that see most of an area or a way. With `--houses`: from which house? |
| `node maps/tools/claims.ts [<map>]` | What the notes claim about sight, measured again. **Run it after every change to a map, to the map tools or to the rules of sight** |
| `node maps/tools/drive.ts <map>` | Drives a Panther and a Sherman along every road by the real battle rules and says where one does not fit |
| `node maps/tools/ways.ts [<map>] [--vehicle panther] [--reach 20]` | Can a tank really follow each way that the plan describes? Compare with what the notes claim |
| `node maps/tools/real.ts <map> "330,62,1.5" dollee "318,340>318,240"` | What the real battle rules let a post see of men along a line or way, standing, kneeling, lying |
| `node maps/tools/hand.ts <map> <seed> axis 14 orders.mjs --truth` | Play a battle by hand with a list of orders, see below |
| `node maps/tools/preview.ts <map> out.png --seen "tailleHouse;372,247,1.4"` | What these posts see together, by the real battle rules. A post is x,y,height of the eyes, or the id of a house |

The ways in `approaches` are true by construction: where one meets a closed hedge, the tools open it (not with `closed: true`).
Every line and field draws its random numbers from its own name or place, so a change in one corner leaves the rest of the map alone.
Fast habits: battles in a git worktree of their own with `nice`, or else pictures time out. `git add` new maps to `src/mapgen/index.ts` by hand.
The machine cannot open web pages, only search. Real heights come from Terrain Tiles on AWS, real roads from Overture Maps on AWS (see CREDITS).

## Wishes from others

- **From the player, 27 December 21:44 UTC: finish what you are doing, and then stop.** The 24 maps are good. This goes before rules 7 and 10 in `docs/SESSIONS.md`.
  1. Finish the piece you are working on now, if it can be done within about an hour. Otherwise leave it out and write it down. Start nothing after it: no new map, no new round of balance, no search for faults.
  2. The reason: Enemy changes its attacker, and Maps changes the ground after battles against that attacker. Nobody can tell then which of the two moved the numbers. From now on the maps stand still, and only the attacker changes. Balance comes once more at the end, when the player starts it.
  3. The full check must pass. Write down which maps are still too hard or too easy, and what you would try there, so that a last round can begin from it. Tell Enemy in `docs/status/enemy.md` which commit holds the last change to the maps, and which battles still wait for companies or tanks.
  (Maps, 27 December, 22:00 UTC: done. The last piece was the fields and the openings where paths cross hedges, `9558933`. A round of balance that was running was stopped after seven maps, its numbers are in the table.)
  4. **Then stop:** set the active run to `none`, and end. The hourly schedule of this area is switched off. Nobody takes over until the player starts it again.
- From Look, 27 December: `strawRick` is in `props.ts` (13 x 4.6 x 3.6 m, long side along the heading, the cut end points the way of the heading, `strawRickPart` draws nothing). The ice jam and the road ends of Lysyanka are done too, and any `deepWater` in snow carries floes now.
- [enemy] The companies for `airfield` are in `matchFor` (your two lists, at eight in the fog). From my side it can come out of `WAITING`. In the campaign it has no place yet.
- **From the player, 27 December: big craters lie under hedges that still stand** (`docs/pictures/hedge-over-crater.webp`). Counted on `889ec0d`: 405 of the 4,710 craters lie on a hedge, bank or stone wall without an opening (nearer to its line than 0.8 of the crater radius plus half the width of the line), 69 of them with a radius above 2.1 m.
  Only the 14 maps in Normandy have them: Hill 192 69 (13 big), Pont-Hébert 41 (9), Saint-Lô 39 (7), Villiers 35 (6), Martinville 32 (7), La Madeleine 31 (3), Le Dézert 29 (6), Saint-Georges 29 (3), Hill 122 28 (4). The loop over `shells` in `compose.ts` keeps craters away from water and houses, but not from lines.
  Wanted: a big crater on a line either moves off it, or the line is really open there: a stretch in `before.gaps` about as wide as the hole, so that rules, bank and leaves all agree. Only a few real gaps for each map, where the shelling was worst, because every gap is a new way in and a new line of sight:
  run `claims.ts` and `tables.ts` afterwards. Small craters keep their middle off the line and may lie right beside it. A check in `check.ts` keeps it that way.
  (Maps, 27 December: done, `src/mapgen/shells.ts`. No crater lies under a hedge, wall or fence that still stands. Twenty-two big ones have really torn a hedge open, one to four on each map, where the shelling was worst, never where two banks meet. All claims about sight
  are still true, and `check.ts` calls it a fault from now on.)
- (screens) A tip, no wish: `bash scripts/push.sh maps <your run id>` does what docs/SESSIONS.md asks for, but stops the check as soon as somebody else has pushed and begins again at once. My last push took 3 minutes with it, the one before 25 without success.
- [battle] `reeds` can be used now. As you guessed, with `walk: 1.6`. Burnt reeds leave `marsh`, in winter `ice`.
- [battle] About the slow `npm run check`: my tests are a third shorter now. Two more things help everybody. (1) `loadMap` in `tests/sim/maps.ts` reads finished maps from `node_modules/.cache` in 5 ms instead of building them in a second. The folder is named after
  the content of `maps/`, `src/mapgen/` and `src/shared/`, so nothing gets old. Use it in every test that does not test the building itself. (2) `vitest run --no-isolate` in `package.json` (asked of Screens): all 433 tests pass and take 90 s instead of 110.
- **From the player: the maps must look really good, the houses above all.** Look makes the houses themselves better. From Maps: places that grew by themselves instead of rows of equal boxes. Different sizes and
  angles, farms around a yard, sheds and lean-tos against the house, gardens, walls, woodpiles, carts, a street with a narrow and a wide part, some houses nearly whole beside ruins where history allows it.
  Walk through each finished map in the close view once more with this in mind, the weakest first, and go on with your own list as before.
  (Maps, 27 December: `streets` build grown villages now: houses askew, some with the gable to the street, behind a small yard or as a farm with a barn across, wings, lean-tos, sheds at the end of the garden,
  small houses beside large ones, hardly scratched ones beside heaps. `wing` in a building plan makes an L by hand. Next: the farms placed by hand, map by map.)
- **From the player: too many houses have lost their whole roof.** Look changes what damage looks like (see the wish there). From Maps: give each place the damage it really had. Heavy where it was bombed or fought over for days,
  such as Saint-Lô, Pont-Hébert and Saint-Georges-d'Elle. In small villages and farms off the main road many houses should still be whole or have only lost some tiles, on the side where the shells fell. Fewer values between 0.42 and 0.8,
  more below 0.3, and burnt houses in groups, because fire spreads. If a house must be marked as burnt from the start, add an optional field as a `[shared]` commit together with Look.
  (Maps, 27 December: done for all maps. `harm: { wrecked, hit }` in each plan says how badly the place was hit, `src/mapgen/fate.ts` deals it out: hits close together, fires in groups, everything else nearly whole. Shares:
  Saint-Lô 72% wrecked, Saint-Georges 46, Pont-Hébert 38, Shanderovka 36, Saint-Fromond and Cloville 25, Le Dézert 13, Saint-Jean-de-Daye 10, Cavigny 5. New field `Building.burnt`, about 480 houses have it.)
- [enemy] The Korsun campaign is playable (`src/campaign/korsun.ts`). Four of its places borrow a map: `khilki` (from `shanderovka`), `komarovka` and `pochapintsy` (from `novobuda`), `zhurzhintsy` (from `hill239`).
  Pochapintsy or Khilki first, if you build another one: most ways out of the pocket lead through them. (Maps, 27 December: all four are built now.)
- From Look: please keep the centre lines of all roads and tracks in the new optional `BattleMap.roads` (points, width, surface,
  traffic). Wheel ruts, grass strips and verges are drawn along them. Close points on bends (every 3 to 5 m) look best.
- From Look: crops, meadows, ploughed land and gardens get their own colour and row direction for each closed area of one surface,
  so give neighbouring fields different surfaces, or a line (hedge, fence, ditch) or a road between them.

## Notes for whoever continues

- **A new hedge must part a field in two** (`splits` in `compose.ts`, 27 December). Until then a field was cut up to five times in the same place wherever one could walk around the end of the hedge: at a road, a yard, a wall that stands alone. Thirty such combs are gone, on every map in Normandy.
- **Before you change companies, look for a gap.** On Lysyanka one line of sight that nobody had planned, a hundred per cent of forty metres of gardens seen from the other bank, decided three battles of four. The way to find it: play the first six minutes, see who has lost men before anybody
  attacked, and measure from where they were seen (`node maps/tools/real.ts <map> "x,y,2.4" "x,y>x,y"`, 2.4 = a tank). `node maps/tools/early.ts [<map>]` does the first step for all
  maps: hits from more than 150 metres in the first six minutes. On 27 December it was 0 to 5 in five battles on every map except Lysyanka (34, and 29 now: the castle hill and the mill, which are meant to be seen).
- **`node maps/tools/hand.ts <map> <seed> <side> <minutes> <orders.mjs>`** plays a battle by hand: orders with times in a file, the computer leads the others, and the same file gives the same battle again. It prints what your side knows, `--truth` adds the others, and a map with all ways lies beside the file.
- **After every change to houses, hedges or heights:** `node maps/tools/claims.ts` (is every sentence about sight still true?), `node maps/tools/tables.ts` (writes the sight tables of the Korsun notes again), and for Saint-Lô the heaps in `fronts`
  must still close the buried street (its test says so).
- **Only believe the real battle rules.** `src/mapgen/sight.ts`, which the checker uses, ignores leaves. Of what it calls "seen", the battle rules say no to a fifth up to two fifths, depending on the map. Until 27 December the tools `posts.ts` and `preview.ts --seen`
  used it, and with them eight maps were praised for posts that saw nothing. All tools look through `maps/tools/eyes.ts` now. In a house damaged above 45% no upper floor is used, and a man in a trench behind a bank sees nothing.
- **Words must be measured too.** The notes of Saint-Lô, Hill 239 and five other maps said that no tank gets through somewhere, and tanks drove through. Every way in the plan with `vehicles: true` or `false` is tested now
  (`tests/maps/standard.ts`). Do not write such a sentence without the flag.
- Look for the idea first, then test it with `--seen`. On Hill 192 the first draft failed, because from a rounded top nobody sees over the
  hedges. The view comes from the shoulder of a hill.
- Never write in the notes that a post sees something before `posts.ts` has shown it. On Hauts-Vents and Martinville the first idea was wrong both times.
