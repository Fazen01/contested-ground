# B. Look

Active run: k3v9 since 2026-12-26T22:47Z

## Done

- Renderer core (`src/render/core`): sun by date and hour, one light and film tone for every material, two shadow pictures (still things
  kept, moving things every frame).
- Ground (`src/render/ground`): every surface painted by shaders into kept pictures (whole map, and a finer window that follows the camera).
  Heights give furrows, ruts, craters and standing corn their own small shadows. Mown meadows (`stubble`) carry hay in rows, in small heaps, or are already cleared, by the field's tone.
  Three grounds follow after the list in `shared`: `TUFTS`, `SHORE` (sedge between meadow and water) and `TOWN` (yards beside ruins), chosen in `fields.ts`. Rivers have lily pads,
  combed weed and wind lanes, and their banks are rounded off in `core/height.ts`. `addMarks()` paints craters, burns, paths and tracks.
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
- Winter (`novobuda`): snow carved by the wind, deep drifts, withered grass (`season()` in `ground/paint.ts` greys whatever is green), bare trees, wattle instead of plank fences,
  footprints and crawl furrows of every man in snow (mark `steps`). Deep snow is blue and piles up. White smocks and
  whitewashed helmets for both sides in season `winter`, not in `thaw`. Men who are `asleep` lie under a blanket (`men/blanket.ts`) without helmet and pack. Ground that is not painted yet has the usual colour of the season instead of black.
  Bare earth is nearly black there, and borders of snow are bent by up to 2 m so that no squares show.
- A fallen tree as a bridge (`fallenTree`, about 24 m along its heading): `fallenTrunk()` in `core/height.ts` gives its shape, men walk on top of it (`Banks`), and water is painted below it.
- Leaves make room above men exactly along the line of sight (`Openings` in `plants.ts` follows the camera), spray by spray.
- The Red Army: `men-su.bin`, `weapons-su.bin`, `vehicles-east.bin` (T-34, SU-76, Tiger, ZiS-3, 45 mm). Loaded before the battle on maps with snow or thaw, otherwise when the first
  Soviet team shows up. Quilted jackets, fur caps or helmets, tent sheets worn as capes, drum pouches, ribbed tank helmets.
- Minefields (`buildings/mines.ts`): lids in dug earth, white tape and a board around those of the enemy. Leaves open above men only when the camera is near.
- Crows (`effects/crows.ts`): three flocks feed on open ground near the camera by day, fly up from people the player can see, shots and shells, circle and come down elsewhere. They follow battle time.
- Weather and hours: rain, snow, fog, mist in hollows at dawn, moonlight. A flare takes over from the moon and throws shadows that spread out from it
  and wander (`uLamp`, `Shadows.aimLamp`).
- Vehicles and guns (`art/vehicles/vehicles.py`, `src/render/vehicles`): Sherman, dozer Sherman, Stuart, M10, M3 half-track, Panther, Panzer IV, StuG III,
  Sd.Kfz. 251, 57 mm and PaK 40. Turret, recoil, commander in the hatch, dust, tracks painted on the ground, burnt and knocked out.
  Close by: Zimmerit on German tanks (not on skirts, material `PLATE`), cast steel, chipped edges, caked mud. Wheels turn and
  track links run (part numbers from 3 on in the model, `axles` and `step` in its description), each side by its own way when the tank turns. Tank crews wear caps or ribbed helmets.
- Army screen (`stage.ts`): `render.createTeamStage(canvas)`. Drag to walk around, wheel to come closer, `showWeapon`, `pick`, `mark`, `toScreen`.
  Crews stand beside their tank.

## Weak right now

- Faces differ in width, length, tone, stubble and dirt, but all come from one head. No full beards
- Speed has only been counted, never measured on real graphics. At 1920x1200, medium: Hill 192 in the normal view about 44 draws and 1 million triangles,
  the whole of Saint-Lô 96 draws and 1.3 million (with `still` in the address the numbers are in `canvas.dataset.cost`). On the software renderer a steady
  picture (Processor time of the drawing code itself: about 4 ms per picture here, 14 teams on Hill 192.) splits into leaves 59 %, ground 25 %, houses 9 %, dawn mist 7 %. Painting a new piece of ground costs as much as two whole pictures, so it is rationed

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

None open right now. (Done: `fallenTree`, dark wet things in water, snow in ditches and on trenches, sleeping men, white smocks, deep snow.)
- From Maps: on `shanderovka` (view `close`) a whole column of carts stands in the village street, with dead horses and crates between them. It is the heart of that map, and everything in it is pure white. Snow should lie
  only on top of the load, with dark wood, wheels, harness and horses showing.
None open right now.
- From Maps: on the new winter map `tikich` (views `close` and `willow`) a fallen tree lies over the river: prop `fallenTree` at (378, 252), already placed. Please make one, about 24 m long, trunk 0.7 m thick,
  root plate at one end and a bare crown at the other, to be walked on. Until then one sees a bar of earth. The carts in the water there are all white. Things standing in water should be dark and wet.
- From Maps: ditches in the snow have green, sharp edges and look like canals (`tikich`, view `road`). Snow should lie on their edges and down their sides.
- [battle] `SoldierView.asleep` (optional, new): before a night attack most defenders sleep beside their weapons. Lying on the side under a blanket or a coat would tell the story. In winter the rules
  count on white smocks for both sides on snow.
- From Maps: `deepSnow` is hard to tell from `snow`, and it slows men a lot, so the player must see it (`novobuda`). It has drifts with a crest now, but nobody has
  checked yet that they really stand out.

## Notes for whoever continues

- Look at single things with the address options `at=x,y`, `width=30`, `tilt=25`, `hour=20.5`, `weather=rain` (read in `scene.ts`).
- Rebuild models: `pip install bpy==5.3.1 scipy pillow`, unpack the PyPI package `anny` 0.6.2 and set `MPFB_DATA` (see `art/men/body.py`), then
  `python art/men/soldier.py us`, `... de`, `... su`, `python art/men/weapons.py`, `... east`, `python art/vehicles/vehicles.py`, `... east`. With `picture front|back|side|top|face` it makes a studio picture instead.
- `kit.py`: `seen_only` drops faces nobody can see (it tries the corners of large plates too, or the deck below a turret goes missing), `bevelled` cuts plate edges. Faces must be wound outwards, or `open_sky` darkens them.
- The software renderer on cloud machines needs about 0.2 seconds for each painted ground tile, so the first picture takes 10 to 20 seconds. A
  smaller window is much faster while trying things out.
- The ground is painted by many small shaders (`ground/paint.ts`), one per kind of surface or layer, because Chrome on Windows needs very long to
  prepare large ones. Keep it that way: add a new surface to `surfaces.ts` and its call to `CALLS`, never one shader that knows everything.
- `npm run check` takes about a minute and others push often, so rebase, check and push from a second worktree while you go on working here.
