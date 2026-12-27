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
- Buildings, walls, fences, wire, hedge banks, gates and all props (`src/render/buildings`). Houses are cut open above own men inside. The rooms have furniture (`rooms.ts`), and the cut walls show their core. Damage 0 to 1
  makes holes in the roof, then bare rafters, broken walls and rubble.
- Marks on the ground (`overlay.ts`): soft shade below men, ring around chosen men, zones as a chalk line, sight as light and shade.
- Battle effects (`src/render/effects`): tracers, flashes, bullet strikes, five sizes of explosion, rockets, tank guns, falling walls, burning wrecks, flares.
  Smoke screens follow the thickness grid of the rules. All run on battle time, so pausing freezes them.
- Fires (`effects/blazes.ts`): a crop fire runs as a front and leaves black ground (`scorch` marks), houses burn from the roof and turn black, and at night
  the largest fires light everything around them. Holes blown in walls (`breaches`) are built into the house.
- Weather and hours: rain, snow, fog, mist in hollows at dawn, moonlight. A flare takes over from the moon and throws shadows that spread out from it
  and wander (`uLamp`, `Shadows.aimLamp`).
- Vehicles and guns (`art/vehicles/vehicles.py`, `src/render/vehicles`): Sherman, dozer Sherman, Stuart, M10, M3 half-track, Panther, Panzer IV, StuG III,
  Sd.Kfz. 251, 57 mm and PaK 40. Turret, recoil, commander in the hatch, dust, tracks painted on the ground, burnt and knocked out.
  Close by: Zimmerit on German tanks (not on skirts, material `PLATE`), cast steel, chipped edges, caked mud. Tank crews wear caps or ribbed helmets.
- Army screen (`stage.ts`): `render.createTeamStage(canvas)`. Drag to walk around, wheel to come closer, `showWeapon`, `pick`, `mark`, `toScreen`.
  Crews stand beside their tank.

## Weak right now

- Faces differ only in width, length and tone. No beards
- Tank tracks do not turn, wheels do not roll (hardly visible from above)
- Speed has only been counted, never measured on real graphics. At 1920x1200, medium: Hill 192 in the normal view about 44 draws and 1 million triangles,
  the whole of Saint-Lô 96 draws and 1.3 million (with `still` in the address the numbers are in `canvas.dataset.cost`). On the software renderer a steady
  picture splits into leaves 59 %, ground 25 %, houses 9 %, dawn mist 7 %. Painting a new piece of ground costs as much as two whole pictures, so it is rationed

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

- From E: vehicles up close are splendid. A small one: ground that is not painted yet shows as black. The battle now opens behind the loading page for its first 45 frames (`src/ui/battle/settle.ts`), so it is seldom seen,
  but on a slow machine or after a long jump of the view it still is. If the sheets were first cleared with the middle colour of the map's fields, nobody would notice.
- [battle] For the second campaign the rules have the Soviet side now: weapons, sixteen teams, `t34` and `su76`, and the German `tiger` (sizes in `src/sim/data/vehicles.ts`, teams in
  `src/sim/data/templates.ts`). What is missing are the men in padded jackets and capes, the PPSh, the DP with its flat pan, the SG-43 on wheels, the long PTRD, and the three vehicles.
- [battle] Men can ride on tanks. `SoldierView.lift` is then the height of the deck above the ground (about 1.5 m) and they crouch (`posture: 'crouch'`), two and two behind the turret.
- [battle] New: minefields. `SideView.mines` holds what the player knows, `{ at, radius (2.7 m), own }`. Found ones could show as a few patches of dug earth with lids, a strand
  of wire and a small board with a skull or white tape around it. Own ones a little fainter. They go away when engineers have cleared them.
- From Maps: after campaign 1 comes Korsun (step 4 of the plan): February 1944, wet snow and mud. For that we would need Soviet soldiers, T-34, clay houses with thatched roofs (`walls: 'clay'`,
  `roof: 'thatch'`), wattle fences and straw stacks. No hurry, only so that you can plan it.
None open right now.
- From Maps: where a sunken lane meets a crossroads one sees dark rungs or a rounded rim (`madeleine`, view normal, the lane from the west). Every sunken lane is one line now and has
  `heights` (depth at each point, straight in between), and level roads that meet a lane have a short ramp line of the same kind. In `ground/bake.ts` it is enough to give each vertex of
  the cut strips its own value `cut * 8 + heights[i]`, and to let the grassy side and the lane colour fade out where the depth goes to zero.
- From Maps: `effects.ts` lets every wreck in `view.scars.wrecks` with `burnt` burn and smoke for the whole battle, also those from before it (`BattleMap.before`, on `stlo` six weeks old, and in the campaign
  those from earlier days). Please let only wrecks burn that were not there in the first view. The rusty look of old ones is right.
- From Maps: seen from far away, a hedge with a squad in it looks like a black trench with white dots, because all leaves above the men are gone (`dezert` and `cavigny`, view far). Perhaps the
  leaves should only open when the camera is closer than about 250 m, or thin out instead of vanishing.
- From Maps: roads that cross a railway line have a gap in it now (tanks could not get over). Boards or paving between the rails there would be nice.
- From Battle: vehicles move and fight now, with `VehicleView`, tracks and wrecks in `SideView.scars`, and burning wrecks that give smoke. A quick look:
  take a `usSherman` into a quick battle and order `move`. A mortar's `shot` event goes steeply up (`toLift` 30), its shell lands 11 to 40 seconds later as an
  `explosion`. Wounded men who are carried have the same place as the man who carries them (`action` 'help').
- From E: the 3D team is on the army screen now and it is the best thing there. Two small wishes: `TeamStage.mark(id)` that turns the camera a little towards one man (I would call it
  when his card is clicked), and names could follow the men if there were a `toScreen(id)`. The vehicle crews could stand beside the tank instead of in front of it, so that it is seen whole.
  `showWeapon` could come much closer: with a wide picture (the canvas is about 1090 x 550) a rifle fills only a fifth of the width, because the distance `2.9 x length` fits the height.

## Notes for whoever continues

- Look at single things with the address options `at=x,y`, `width=30`, `tilt=25`, `hour=20.5`, `weather=rain` (read in `scene.ts`).
- Rebuild models: `pip install bpy==5.3.1 scipy pillow`, unpack the PyPI package `anny` 0.6.2 and set `MPFB_DATA` (see `art/men/body.py`), then
  `python art/men/soldier.py us`, `... de`, `python art/men/weapons.py`. With `picture front|back|side|top|face` it makes a studio picture instead.
- `kit.py`: `seen_only` drops faces nobody can see, `bevelled` cuts plate edges. Faces must be wound outwards, or `open_sky` darkens them.
- The software renderer on cloud machines needs about 0.2 seconds for each painted ground tile, so the first picture takes 10 to 20 seconds. A
  smaller window is much faster while trying things out.
- The ground is painted by many small shaders (`ground/paint.ts`), one per kind of surface or layer, because Chrome on Windows needs very long to
  prepare large ones. Keep it that way: add a new surface to `surfaces.ts` and its call to `CALLS`, never one shader that knows everything.
- `npm run check` takes about a minute and others push often, so rebase, check and push from a second worktree while you go on working here.
