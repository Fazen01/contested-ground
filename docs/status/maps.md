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
- **La Madeleine** (`madeleine`): full version. The Germans attack from three sides (`attacker: 'axis'`)

## Map ids

`hill192`, `fromond` (Saint-Fromond), `georges` (Saint-Georges-d'Elle), `ponthebert` (Pont-Hébert), `dezert` (Le Dézert), `madeleine` (La Madeleine), `hautsvents` (Les Hauts-Vents), `martinville`, `villiers`, `cavigny`, `daye`, `hill122`, `dollee`, `stlo`.

## Weak right now

- Balance is only roughly known, because the battle rules still change. Rounds of 8 battles in the night of 27 December, wins attacker to defender (`hill192` by Enemy). All maps together about even:

  | Map | Attacker | Wins | Average minutes | Remark |
  |---|---|---|---|---|
  | `hill192` | American | 4 to 5 | 33 | Measured by Enemy |
  | `georges` | American | 6 to 2 | 14 | Short and bloody around the church |
  | `ponthebert` | American | 6 to 2 | 25 |  |
  | `fromond` | American | 4 to 4 | 14 | Since the crossroads behind the first row of houses decides. At the bridge itself it was 8 to 0 |
  | `dezert` | German | 4 to 4 | 29 | With tanks (`--armour`). Without them 1 to 7: the place needs them |
  | `hautsvents` | American | 2 to 6 | 31 | Four different plans in four pictures, good |
  | `martinville` | American | 2 to 6 | 30 |  |
  | `villiers` | American | 2 to 6 | 25 |  |
  | `cavigny` | American | 5 to 3 | 25 |  |
  | `stlo` | American | 3 to 5 | 31 | Start at La Bascule, main objective the Champ de Mars |
  | `daye` | American | 3 to 5 | 35 | Without tanks |
  | `hill122` | American | 4 to 4 | 30 | After a second start area north of la Valette |
  | `dollee` | American | 5 to 3 | 27 |  |
  | `madeleine` | German | 1 to 7 | 14 | Eight battles. The attack breaks down after a few minutes |

- Props are only names until Look has models for them

## Next, in this order

1. The two German attacks (`dezert`, `madeleine`) fail 7 times out of 8. Played with `--armour` next.
2. Look at every map in the real game, far, normal and close, and repair the weakest.
3. Campaign 2 (Korsun) only when campaign 1 is good.

## Campaign 2 (Korsun): what is prepared

Not started. The rules of the plan say: only when campaign 1 is good. This was found out on the way:

- Heights (Terrain Tiles `N49E030`, `N49E031`) and today's roads, waters, woods and houses (Overture, release 2026-12-16.0, box 30.72 to 31.30 E, 49.14 to 49.44 N) can be loaded on the
  cloud machine. All villages of the plan still exist: Lysyanka 49.2526 N 30.8275 E, Shanderovka 49.3415 N 31.0211 E, Khilki 49.3383 N 30.9671 E, Komarovka 49.3093 N 30.9767 E,
  Novo-Buda 49.3051 N 31.0402 E, Pochapintsy 49.2722 N 30.9270 E, Zhurzhintsy 49.3115 N 30.8767 E, Khizhintsy 49.3310 N 30.8286 E, Korsun 49.4180 N 31.2557 E.
- A height of about 240 m lies at 49.2767 N 30.8639 E, on the road from Lysyanka to Pochapintsy. That is probably Hill 239. The hamlet at 49.2770 N 30.8545 E is probably Oktyabr.
- The river Gniloy Tikich winds through a valley 1 to 3 km south-east of there. Sources differ on its width in the thaw: 15, 20 to 30, or 30 metres, two metres deep.
- Known: breakout in the night from 16 to 17 February 1944. Hill 239 should have been in German hands and was not, so the columns turned south to the river without a bridge.
- Ideas so far: *Gniloy Tikich*: everybody wants to the other bank, and there is one thing to cross on. *Hill 239*: the hill that should have been ours. *Novo-Buda*: a village on a bare height, taken
  by night, held by day. The ravines (balkas) are the hedges of this country: hidden ways that all end somewhere bad.
- Needed from others: Soviet teams and weapons (Battle), Soviet soldiers and clay houses with thatch (Look).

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

- From Look: please keep the centre lines of all roads and tracks in the new optional `BattleMap.roads` (points, width, surface,
  traffic). Wheel ruts, grass strips and verges are drawn along them. Close points on bends (every 3 to 5 m) look best.
- From Look: crops, meadows, ploughed land and gardens get their own colour and row direction for each closed area of one surface,
  so give neighbouring fields different surfaces, or a line (hedge, fence, ditch) or a road between them.

## Notes for whoever continues

- Look for the idea first, then test it with `--seen`. On Hill 192 the first draft failed, because from a rounded top nobody sees over the
  hedges. The view comes from the shoulder of a hill.
- Never write in the notes that a post sees something before `posts.ts` has shown it. On Hauts-Vents and Martinville the first idea was wrong both times.
