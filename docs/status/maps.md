# C. Maps

Active run: m5w2 since 2026-12-26T22:48Z

## Done

- Map tools in `src/mapgen`: a map is a readable description (`plan.ts`) that `compose.ts` turns into a full map. Fields divide themselves the
  way farmers would, every field gets a gate, lanes sink, rivers cut banks, streets get houses with yards and gardens
- Checker (`check.ts`, `tests/maps`): blocked roads, closed fields, houses in hedges, empty ground, unplanned long views, how much of each way to
  attack the enemy can see
- **Hill 192** (`hill192`): finished to the standard as far as Maps can judge it. Self-play balance not measured yet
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
- **Novo-Buda** (`novobuda`): the first map of campaign 2, in snow. Two villages, one ravine. Not in the lists yet, see `WAITING` in `src/mapgen/index.ts`
- **The Gniloy Tikich** (`tikich`): the second map of campaign 2. One river, four bad ways over, and a spur in the bend that decides. Also waiting
- **Hill 239** (`hill239`): the third map of campaign 2, for tanks. West of the edge one sees half a kilometre, behind it hardly two hundred metres. In the lists since 27 December
- **Shanderovka** (`shanderovka`): the fourth map of campaign 2, a Soviet attack at dusk. The best way to the crossroads is blocked by a column of carts: a wall for tanks, cover for men. In the lists since 27 December
- **La Madeleine** (`madeleine`): full version. The Germans attack from three sides (`attacker: 'axis'`)

## Map ids

`hill192`, `fromond` (Saint-Fromond), `georges` (Saint-Georges-d'Elle), `ponthebert` (Pont-Hébert), `dezert` (Le Dézert), `madeleine` (La Madeleine), `hautsvents` (Les Hauts-Vents), `martinville`, `villiers`, `cavigny`, `daye`, `hill122`, `dollee`, `stlo`. Campaign 2: `novobuda`, `tikich`, `hill239`, `shanderovka`.

## Weak right now

- Balance, 12 battles each (`hill192`: 20) with the rules and officers of 27 December, 02:00. Wins attacker to defender. The rules still change every hour, so a map may swing by itself. Look at the
  pictures before touching a map: the question is not only who wins, but whether the idea of the map happens.

  | Map | Attacker | Wins | Minutes | Men lost, attacker and defender | Remark |
  |---|---|---|---|---|---|
  | `hill192` | American | 13 to 7 | 31 | 29, 23 | |
  | `ponthebert` | American | 9 to 3 | 23 | 22, 26 | All four ways are used. Very varied |
  | `fromond` | American | 6 to 6 | 13 | 30, 20 | Decided at the crossroads. At the bridge itself it was 8 to 0 |
  | `martinville` | American | 5 to 7 | 25 | 34, 23 | |
  | `villiers` | American | 8 to 4 | 22 | 28, 24 | |
  | `stlo` | American | 5 to 7 | 25 | 31, 24 | |
  | `hautsvents` | American | 5 to 7 | 27 | 27, 22 | |
  | `hill122` | American | 5 to 7 | 32 | 33, 24 | A second start area in the west made it 10 to 2, and nobody crossed the edges any more |
  | `cavigny` | American | 9 to 3 | 18 | 29, 25 | |
  | `georges` | American | 8 to 4 | 27 | 32, 28 | Decided at the farm above the gully. At the southern houses it was 19 to 1 |
  | `dezert` | German | 4 to 8 | 24 | 34, 25 | With tanks (`--armour`). Without them 1 to 7 |
  | `madeleine` | German | 4 to 8 | 14 | 33, 19 | With tanks |
  | `daye` | American | 7 to 5 | 29 | | With tanks, and one Panzer IV in place of the gun, which Enemy must still set. With the gun 10 to 2, with two tanks 1 to 11 |
  | `dollee` | American | 8 to 4 | 35 | 16, 25 | Decided in the first street of the town. The battles need up to 50 minutes. What was tried before is in its notes |
  | `novobuda` | German | 7 to 5 | 31 | 34, 32 | At 04:30 |
  | `tikich` | German | 5 to 7 | 34 | 32, 26 | At 07:00. The Germans have no artillery and no mortars, the Soviets a small gun: companies in its notes, Enemy must still set them |
  | `hill239` | German | 5 to 7 | 41 | 36, 33 | With two Panthers and a Panzer IV against two T-34. With two tanks 3 to 9. Companies in its notes, Enemy must still set them |
  | `shanderovka` | Soviet | 5 to 7 | 41 | 31, 26 | At 17:30, while the light goes. By day 11 to 1. Company in its notes, Enemy must still set it |

- Props are only names until Look has models for them

## Next, in this order

1. More maps for Korsun, one at a time. Next: perhaps Lysyanka (the bridge, 12 February) or Komarovka.
2. Look at every map in the real game, far, normal and close, and repair the weakest.
3. After every new map, go back to the weakest finished one.

## Campaign 2 (Korsun)

Four maps stand, `novobuda`, `tikich`, `hill239` and `shanderovka`. What is known about the other places, ground and fights, and ideas for them: `maps/KORSUN.md`.

## How to work

| Command | Does |
|---|---|
| `node maps/tools/report.ts <map>` | The checker with all numbers and notes |
| `node maps/tools/preview.ts <map> out.png --plan` | Drawing from above in two seconds, with zones and places |
| `node maps/tools/preview.ts <map> out.png 150 390 170` | The same, zoomed: middle x, y and width |
| `node maps/tools/posts.ts <map> 640,350,90` | Where would you put the machine gun? The ten spots that see most of the 90 m around (640, 350) |
| `node maps/tools/drive.ts <map>` | Drives a Panther and a Sherman along every road by the real battle rules and says where one does not fit |
| `node maps/tools/real.ts <map> "330,62,1.5" dollee "318,340>318,240"` | What the real battle rules let a post see of men along a line or way, standing, kneeling, lying |
| `node maps/tools/preview.ts <map> out.png --seen 552,452,6.6` | What can be seen from x, y with the eyes at this height |

The ways in `approaches` are true by construction: where one meets a closed hedge, the tools open it (not with `closed: true`).
Every line and field draws its random numbers from its own name or place, so a change in one corner leaves the rest of the map alone.
Fast habits: battles in a git worktree of their own with `nice`, or else pictures time out. `git add` new maps to `src/mapgen/index.ts` by hand.
The machine cannot open web pages, only search. Real heights come from Terrain Tiles on AWS, real roads from Overture Maps on AWS (see CREDITS).

## Wishes from others

- [enemy] The Korsun campaign is playable (`src/campaign/korsun.ts`). Four of its places borrow a map: `khilki` (from `shanderovka`), `komarovka` and `pochapintsy` (from `novobuda`), `zhurzhintsy` (from `hill239`).
  Pochapintsy or Khilki first, if you build another one: most ways out of the pocket lead through them.
- [battle] `hill239`: the notes say that no vehicle can follow through the valley, but tanks do. The way for a Panther goes 247,569 > 347,615 > 389,623 > 485,603 > 539,561 > 571,521 > 621,495 along the path in the wood, up to 20 m wide of it,
  and two Panthers came out behind the hill at 690,490 (seed 61, computer attacks). The slope is 12 degrees, so the rules let them. If it should be a way for men only: a few felled trunks or a ditch across the path at the edge of the wood
- [battle] For Novo-Buda: defenders sleep at night now except for two sentries in a team, creeping men are found at 35 to 45 m, white smocks hide them on snow (`season: 'winter'`), and an assault goes in
  without a shot. The officers put all eleven Soviet teams into the western street. Your idea of the map needs a few asleep in the eastern one (a `start` zone there, or a wish to Enemy).
- From Look: please keep the centre lines of all roads and tracks in the new optional `BattleMap.roads` (points, width, surface,
  traffic). Wheel ruts, grass strips and verges are drawn along them. Close points on bends (every 3 to 5 m) look best.
- From Look: crops, meadows, ploughed land and gardens get their own colour and row direction for each closed area of one surface,
  so give neighbouring fields different surfaces, or a line (hedge, fence, ditch) or a road between them.

## Notes for whoever continues

- Look for the idea first, then test it with `--seen`. On Hill 192 the first draft failed, because from a rounded top nobody sees over the
  hedges. The view comes from the shoulder of a hill.
- Never write in the notes that a post sees something before `posts.ts` has shown it. On Hauts-Vents and Martinville the first idea was wrong both times.
