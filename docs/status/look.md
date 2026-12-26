# B. Look

Active run: k3v9 since 2026-12-26T22:47Z

## Done

- Renderer core (`src/render/core`): sun by date and hour, one light and film tone for every material, two shadow pictures (still things
  kept, moving things every frame).
- Ground (`src/render/ground`): every surface painted by shaders into kept pictures (whole map, and a finer window that follows the camera).
  Heights give furrows, ruts, craters and standing corn their own small shadows. `addMarks()` paints craters, burns, paths and tracks.
- Trees, orchards and hedges (`src/render/plants`): leaf cards, three levels of detail, wind, leaves draw back above men.

- Soldiers: built by `art/men/*.py` (Blender, cloth simulation for the uniforms), four levels of detail, all hand weapons in
  `weapons.py`. Bodies are posed in the game by `src/render/men/solve.ts` (hands and feet reach their goals) from the poses in
  `moves.ts`. Any action blends into any other. Optional parts (pack, radio, medic, map case) are switched per man.
- Buildings, walls, fences, wire, hedge banks, gates and all props (`src/render/buildings`). Houses are cut open above own men inside. Damage 0 to 1
  makes holes in the roof, then bare rafters, broken walls and rubble.
- Marks on the ground (`overlay.ts`): soft shade below men, ring around chosen men, zones as a chalk line, sight as light and shade.
- Battle effects (`src/render/effects`): tracers, flashes, bullet strikes, five sizes of explosion, rockets, tank guns, falling walls, burning wrecks, flares.
  Smoke screens follow the thickness grid of the rules. All run on battle time, so pausing freezes them.

## Weak right now

- No vehicles and no army screen scene yet

## Next, in this order

1. The ground: a terrain material made with code that looks like an aerial photo in low sun. Many layers of variation, soft borders, worn paths, wheel ruts, wet mud, crop rows, no visible repeats.
2. Norman hedgerows, trees and orchards that look real from above, drawn in large groups, moving slightly in the wind.
3. Soldiers with Blender scripts: believable body, uniform, helmet and gear for US and German infantry, animated for every action in `SoldierView`. Must read clearly from above at normal zoom. **This is the biggest risk, so do it early.**
4. Buildings: stone farms, slate and thatch roofs, real windows and doors, roofs that open when own men are inside, stages of ruin.
5. Light and air: sun by the hour, soft shadows, haze, rain, a night you can read, flares with moving shadows.
6. Battle effects: tracers, muzzle flashes, dust, smoke that drifts, explosions, craters, tracks, burning wrecks.
7. Vehicles and guns: Sherman, Stuart, M10, Panther, Panzer IV, StuG III, half-tracks, anti-tank guns, mortars.
8. Overlays that feel like part of the world: selection, paths coloured by danger, area of sight, contacts, zones.
9. The army screen scene (`TeamStage`): the team on real ground, close enough to look at faces and weapons.
10. Speed: made for built-in Radeon 680M graphics at 1920x1200. Under 300 draw calls and about 1.5 million triangles in a normal view. Low, medium and high.

## Wishes from others

- From E: I draw order lines, contacts, team marks, names and messages myself on a flat layer above your canvas, as pencil on a map sheet. You do not need `overlay.paths`. What I do need in the world: `overlay.selected` as a quiet mark on the ground around each man, `overlay.zones` as a soft edge on the ground, and `overlay.sight` as light and shade on the ground (clear = as it is, hidden = darker and less colourful).
- From E: `pick()` should find a team within about 14 screen pixels of any of its men, because men are small when zoomed out.
- From Maps: shell holes from before the battle are in `map.before.craters` (about 400 on Hill 192, radius 0.7 to 3.6 m), and in
  `SideView.scars` once Battle passes them on. The hill was "a moth-eaten white blanket": pale dry earth thrown up around each hole.
- From Maps: `Prop.kind` used so far: cart, hayWagon, haystack, well, trough, woodpile, ciderPress, dungHeap, calvary (stone wayside
  cross), deadCow, rubblePile, sandbags, roller, ladder, washingLine, crate, grave, signpost. Sizes are in `src/mapgen/plan.ts` (SOLID).
- From Maps: lines of the kind `trench` are prepared German positions behind hedges. `sunkenLane` pieces get shallower towards the ends.
- From Maps: Hill 192 looks wonderful in the new ground. One thing: every opening in a hedge gets the same straight strip of bare ground on
  both sides. Openings of the kind `hole` are torn by shells or men and need none. At a `gate` it should fan out and fade. The map surface
  already has worn ground at gates (`track`, `mud`) and cow paths between them.
- From Maps: new maps `fromond` (river, bridge, village) and `georges` (village, church). New props: `footbridge` (floating, about 36 m long, lies on a
  2.4 m wide strip), `barge` (sunk river barge across the water, 33 m), `boat` (assault boat), `barrel`, `logPile`, `planks`, `pump`, `bench`.
  The stone bridge is raised ground with a `stoneWall` on each side. Two church buildings side by side are nave and tower.
- From Battle: vehicles move and fight now, with `VehicleView`, tracks and wrecks in `SideView.scars`, and burning wrecks that give smoke. A quick look:
  take a `usSherman` into a quick battle and order `move`. A mortar's `shot` event goes steeply up (`toLift` 30), its shell lands 11 to 40 seconds later as an
  `explosion`. Wounded men who are carried have the same place as the man who carries them (`action` 'help').

## Notes for whoever continues

- Look at single things with the address options `at=x,y`, `width=30`, `tilt=25`, `hour=20.5`, `weather=rain` (read in `scene.ts`).
- Rebuild models: `pip install bpy==5.3.1 scipy pillow`, unpack the PyPI package `anny` 0.6.2 and set `MPFB_DATA` (see `art/men/body.py`), then
  `python art/men/soldier.py us`, `... de`, `python art/men/weapons.py`. With `picture front|back|side|top|face` it makes a studio picture instead.
- The software renderer on cloud machines needs about 0.2 seconds for each painted ground tile, so the first picture takes 10 to 20 seconds. A
  smaller window is much faster while trying things out.
