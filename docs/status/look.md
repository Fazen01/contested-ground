# B. Look

Active run: none

**Decided by the player, 27 December 21:33 UTC: this area is finished. All of the last wish is done (first under "Wishes from others"). No new details. Other areas: please send no new wishes here, only faults.**

## Done

- Renderer core (`src/render/core`): sun by date and hour, one light and film tone for every material, two shadow pictures (still things
  kept, moving things every frame).
- Ground (`src/render/ground`): every surface painted by shaders into kept pictures (whole map, and a finer window that follows the camera).
  Heights give furrows, ruts, craters and standing corn their own small shadows. Mown meadows (`stubble`) carry hay in rows, in small heaps, or are already cleared, by the field's tone.
  The fine structure of pasture, long grass, wheat, turned earth, road gravel, forest floor, straw and rubble comes from pictures made of thousands of single blades, ears, clods and stones
  (`art/textures/ground.py`, `ground/looks.ts`, function `grass_(p, uTexel)` and so on in the shaders). They are painted once into the kept pictures, so they cost nothing per picture on the screen.
  To add or change one: edit its function in `ground.py`, run `python art/textures/ground.py <name>` (numpy, numba, scipy, pillow), done.
  Three grounds follow after the list in `shared`: `TUFTS`, `SHORE` (sedge between meadow and water) and `TOWN` (yards beside ruins), chosen in `fields.ts`. Rivers have lily pads,
  combed weed and wind lanes, and their banks are rounded off in `core/height.ts`. `addMarks()` paints craters, burns, paths and tracks.
  Footpaths are rows of single `track` squares in the map: `ground/paths.ts` lifts them out of the grid and gives them back as smooth lines.
- Trees, orchards and hedges (`src/render/plants`): leaf cards, five levels of detail (the finest only for the closest zoom), wind, leaves draw back above men.

- Soldiers: built by `art/men/*.py` (Blender, cloth simulation for the uniforms), four levels of detail, all hand weapons in
  `weapons.py`. Bodies are posed in the game by `src/render/men/solve.ts` (hands and feet reach their goals) from the poses in
  `moves.ts`. Any action blends into any other. Optional parts (pack, radio, medic, map case) are switched per man.
  Uniforms: the neck of the jacket is cut round the neck itself (a wider hole made the collar vanish), `collar()` stands up and falls over, straps have two points on each side of their top so that they look flat.
  A preview takes six seconds: `soldier.py us picture front|back|side|top|face`, all three models two minutes.
- Houses (`src/render/buildings`): built with the damage they have now. `plan.ts` measures the house and its roofs, `walls.ts` builds walls of real thickness that break stone by stone (first above windows, last at
  corners and chimneys), with frames, shutters, dressed stones, buttresses and pointed windows for churches, `ruins.ts` the broken floors on their joists and the heap (stones, lumps of wall, beams, pieces of roof), `roofs.ts` the skin,
  trusses, rafters, battens, chimneys with hearths, dormers, skylights, gutters and the church tower. The shader only takes away single slates (`gone()` in `material.ts`) and what stands above own men inside.
  When a shell hits a house during the battle, `mend()` in `buildings.ts` builds this one house anew, one for each picture. Outlines, storeys and openings come from the map.
- Walls, fences, wire, hedge banks, gates and all props (`lines.ts`, `props.ts`). The rooms have furniture (`rooms.ts`), but not above holes in the floor.
- Marks on the ground (`overlay.ts`): soft shade below men, ring around chosen men, zones as a chalk line, sight as light and shade.
- Battle effects (`src/render/effects`): tracers, flashes, bullet strikes, five sizes of explosion, rockets, tank guns, falling walls, burning wrecks, flares.
  Smoke screens (`effects/clouds.ts`) are one body of smoke in three layers with a shadow, made by one function of place from the thickness grid of the rules. All run on battle time, so pausing freezes them.
- Fires (`effects/blazes.ts`): a crop fire runs as a front and leaves black ground (`scorch` marks), houses burn from the roof and turn black, and at night
  the largest fires light everything around them. Holes blown in walls (`breaches`) are built into the house.
  A burning house has a few seats of fire (`seatsOf()`) from which flames and black smoke come. `burnt` tells the houses how black, how hot and how open they are: the roof burns away over about three minutes, beams and floors glow, snow melts.
- Winter (`novobuda`): snow carved by the wind, deep drifts, withered grass (`season()` in `ground/paint.ts` greys whatever is green), bare trees, wattle instead of plank fences,
  footprints and crawl furrows of every man in snow (mark `steps`). Deep snow is blue and piles up. White smocks and
  whitewashed helmets for both sides in season `winter`, not in `thaw`. Men who are `asleep` lie under a blanket (`men/blanket.ts`) without helmet and pack. Ground that is not painted yet has the usual colour of the season instead of black.
  Bare earth is nearly black there, and borders of snow are bent by up to 2 m so that no squares show.
- A fallen tree as a bridge (`fallenTree`, about 24 m along its heading): `fallenTrunk()` in `core/height.ts` gives its shape, men walk on top of it (`Banks`), and water is painted below it.
- Leaves make room above men exactly along the line of sight (`Openings` in `plants.ts` follows the camera), spray by spray.
- The Red Army: `men-su.bin`, `weapons-su.bin`, `vehicles-east.bin` (T-34, SU-76, Tiger, ZiS-3, 45 mm). Loaded before the battle on maps with snow or thaw, otherwise when the first
  Soviet team shows up. Quilted jackets, fur caps or helmets, tent sheets worn as capes, drum pouches, ribbed tank helmets.
- Churchyards (`churchyard()` in `props.ts`): old low tombs in rows on the grass around every church, only for the eye. Ditches are overgrown (weeds from `plants.ts`), marsh has dark pools
  with rushes. Strips of long grass narrower than 5 m are drawn as tussocks (`sheets()` in `fields.ts`).
- Minefields (`buildings/mines.ts`): lids in dug earth, white tape and a board around those of the enemy. Leaves open above men only when the camera is near.
- Crows (`effects/crows.ts`): three flocks feed on open ground near the camera by day, fly up from people the player can see, shots and shells, circle and come down elsewhere. They follow battle time.
- Weather and hours: rain, snow, fog, mist in hollows at dawn, moonlight. A flare takes over from the moon and throws shadows that spread out from it
  and wander (`uLamp`, `Shadows.aimLamp`).
- Vehicles and guns (`art/vehicles/vehicles.py`, `src/render/vehicles`): Sherman, dozer Sherman, Stuart, M10, M3 half-track, Panther, Panzer IV, StuG III,
  Sd.Kfz. 251, 57 mm and PaK 40. Turret, recoil, commander in the hatch, dust, tracks painted on the ground, burnt and knocked out.
  Close by: Zimmerit on German tanks (not on skirts, material `PLATE`), cast steel, chipped edges, caked mud. Wheels turn and
  track links run (part numbers from 3 on in the model, `axles` and `step` in its description), each side by its own way when the tank turns. Tank crews wear caps or ribbed helmets.
  Track guards start at the side of the hull (`guard()`), so that no ground shows between nose and guard. The player saw that gap. Panzer IV and StuG skirts do hang away from the hull, that opening is right.
  Commanders keep their elbows inside the hatch, hands on the rim or one of them down. In rooms without a roof (M10, SU-76, half-tracks) the gunner, loader and driver are seen too (`CREW` and `posts` in `vehicles.ts`); there men duck when they are shot at.
  Whether a commander looks out comes from `VehicleView.open` only. A shut hatch shows its lid (`withLid()` in `vehicles/foliage.ts`, material 5, shown when `aState.z` carries 2).
  Cut branches as camouflage (`vehicles/foliage.ts`): every vehicle shows its own choice, many on German ones, few on American ones, none in winter or once it burns. Tracks tear the grass in the pattern of the links.
  Gear on the decks comes from `stow()`, never twice the same. The M10 has its ready rounds, seats, breech and the studs on its armour.
- Footpaths (`ground/paths.ts`): a loose end that points at another path goes on to it in a bend, one that ends in the open is lost in the grass over its last 12 m.
- Garden walls carry split slabs, each of its own length, height and stone, with lichen and moss (`coping` in `buildings/material.ts`, in the small program of the banks).
- Blood (`men/blood.ts`): small patches that are multiplied with what lies below, not painted into the ground as the wish proposed: so they grow and turn brown smoothly without painting a tile again, cost one draw call, can be switched off at any moment (`BattleScene.blood`),
  and are by themselves clear on snow and stone and hardly seen on grass. A third of the men show nothing. Stains on the uniform: bits 16 to 21 of the flags of a man (`WOUNDS` in `men.ts`). Rain washes the patches away.
- Ground of a shelled town (`town()` in `ground/surfaces.ts`): plots with their own ground, stumps of walls and tiled floors of rooms that are gone, but only where houses have fallen: the tone channel of `TOWN`
  cells carries the share of rubble within 12 m (`fallen()` in `fields.ts`). In winter `trodden()` takes the place of every yard: black earth with prints, ruts and dirty old snow, no stones.
  The hard road knows left from right (`paved()`, signed `y`), wheel lanes are clean and dust lies between them. A spot of ground keeps three surfaces out of up to five, and snow is never dropped (white slivers with hard edges before).
- Edges of yards and rubble (`wornEdges()` in `ground/fields.ts`): up to five metres of worn turf (`WORN`) or grass with stones (`STREWN`), further here than there, stopped by walls and hedges. Summer and autumn only.
- Inside ruins (`buildings/material.ts`): wall tops are dusty rubble (`core`), paper fades, tears off and shows plaster, then stone (`plaster`), floors carry dirt and chips above damage 0.35 (after the cases, `g.rooms`), and snow in winter.
  The heap inside lies on the level floor (`under()` in `ruins.ts`), outside on the slope. Up to damage 0.85 the middle of the rooms stays clear (`clear` in `pile()`).
  Patterns with two flat colours and soft blobs looked like camouflage here: always break the edge with a fine noise and give it a thin shadow.
- Row crops (`rowCrop()`): each plant looks at its neighbours in the row, `vigour` makes them lush, thin, yellow or missing. Hedge banks (`bank` in `buildings/material.ts`) use the pictures of litter and grass, laid on from above.
- The shape of hedge banks comes from `bankShape()` in `core/height.ts`, for the picture (`lines.ts`) and for the feet of the men (`Banks`). Before, feet and picture differed by up to 0.4 m. `Banks.open(gaps)` lowers it where the battle has opened a bank.
- River ice: ice that touches `deepWater` is a jam of slabs (`JAM`, `jam()` in `ground/surfaces.ts`), and `deepWater` in snow carries floes (`water()`). Snow on straw lies as a cap (`hay` in `buildings/material.ts`).
  Pond ice has sheets with frayed edges, long tongues of snow dust and white cracks. Mud in snow and thaw keeps strips of old snow and puddles with a skin of ice (`mud()`).
- At night `develop()` lifts the darks (`lift`), so that men and wrecks on black earth beside snow can still be seen. `bright` is the value before that, for the rule that keeps the colours of fires.
- Leaves (`art/textures/leaves.py`, `public/textures/leaves.png`, 4 x 3 tiles): tiles 0 to 3 are ends of branches with sky between the shoots, 8 to 11 larger pieces of crown for the large cards of the far views. Solid sprays made every tree look cut out with scissors.
- Trees without leaves (`plants/bare.ts`): trunk and limbs are tubes, everything thinner is a line with a true width. The card draws a line at least half a point to each side and as faint as it is thin (`widen()` in `plants.ts`),
  below a third only some of them are drawn. The same in the shadow picture. Densest wood (Khilki 180, 250): 924,000 triangles at 84 m wide, 711,000 at 115 m, 665,000 at 160 m. `HABITS` says how each kind grows, `BARK` its colours.
- Damage to plants: `Plants.hurt(scars)` takes away what stood in a gap of a hedge or in a big crater (from 2.2 m), thins what stands beside a smaller one (from 0.7 m), and throws boughs about. `buildings/torn.ts` adds broken stems, roots, branches and felled trees.
  Both work out only what is new, because during a barrage this happens often. The hedge opens only where the rules have a gap (`scars.gaps`), so that nobody sees an opening that is none.
- Haystacks and hay carts (`shag()`, `lock()`, `blade()` in `buildings/props.ts`): thousands of thin stalks hang out of them. They are drawn only from close by (`fine` in `buildings.ts`), and maps with very many stacks get fewer on each.
- Ju 52 for the airfield (`buildings/planes.ts`, stuff `skin`, the hue tells what a part is): one in two has a wing that broke and hangs to the ground, whitewash is worn more or less, one wheel has sunk in. The burnt one is hoops, engines, outer wings, tail and ash.
  Wide worn ground (more than 1,500 squares of `track`) is an airstrip (`STRIP`, code 27, `wideWorn()` in `ground/fields.ts`, `airstrip()` in `surfaces.ts`): no turf beside the way across it, wheel tracks along its length.
  The last bits of `ploughed` inside `mud` (under 1,100 squares) are painted as mud, and furrows are broken up by rain and frost.
- The uniforms are heavy cloth from Blender's simulation (`cloth()` in `art/men/soldier.py`: more cloth, stiffer, with weight, crumples smoothed away), straps are pulled tight over the folds (`taut()`), shoes have soles, toe caps and laces,
  a shirt shows at the neck. Every piece is thinned by itself (`each()`): thinned together, straps took the colour of the cloth and collars melted into the coat. The shader adds only faint creases now.
- Men who lie: the foot hangs from the shin and falls to the side (`lies` in `solve.ts`, for every pose whose foot pitch is below -68). Before, the toes pointed into the ground, and from above a boot was a stump.
  Trousers bag out over leggings and boots, and leggings are darker, so that legs look like cloth and not like bare calves. Test picture: all lying poses beside each other.
- A fog that lifts (`SideView.mist`): `airOf` in `core/light.ts` mixes the light of two kinds of weather, `scene.ts` smooths the half-minute steps, and in `effects/weather.ts` it tears into drifting banks. Try `?mist=0.5&weather=clear`.
- Houses where somebody has stayed (`SideView.hearths`) have a thin thread of smoke over a chimney that still stands (`hearths()` in `effects/effects.ts`, `flue()` in `buildings.ts`). It is there already when the house comes into view.
- The army screen is photographed with a long lens (`core/lens.ts`): men and tank are sharp, the hedge behind them melts away. Its cost is one extra pass over a small canvas.
- Close to the camera the uniforms have creases, bleached ridges, dust and sweat, helmets are matt and scratched, eyes have an iris and a wet glint (all in `MAN_FRAGMENT` in `men.ts`, faded in by
  the size of a pixel, so from above it costs nothing that one could see).
- Faces on the army screen: twelve shapes made from the common head (`art/men/faces.py`, `public/models/faces.bin`, `men/faces.ts`), every man mixes two of them by his `luck`. The shader moves the points of the head, only with `CLOSE`.
- Army screen (`stage.ts`): `render.createTeamStage(canvas)`. Drag to walk around, wheel to come closer, `showWeapon`, `pick`, `mark`, `toScreen`.
  Crews stand beside their tank.

- **Speed in a heavy fight** (27 December, late evening; nothing of it can be seen, see "How to compare" below). What to keep in mind when changing something:
  - Things that stand still are in the kept shadow picture. Say `shadows.touch(x, y, reach)` when one of them changes, not `dirty = true`: outside the kept picture it does not matter. Soot and embers do not count, only holes in a roof.
  - A torn hedge or wall is taken out of the large piece and built anew alone (`tear()` in `buildings.ts`, `spans` from `buildLines`). Building all lines of a map again made the picture stand still for a tenth of a second.
  - Marks on the ground are written behind the old ones (`drawn` in `bake.ts`). Nothing is built twice, however long the battle lasts.
  - Short-lived vectors in `men/solve.ts` come from a ring (`v3`). Whoever keeps one must copy it (`keep`, `lay`). Dead men keep their bones (`rest` in `men.ts`). Only used rows of the bone picture and of the lists of men go to the graphics card.
  - Openings in the leaves (`Openings.update`) are worked out only where something moves.
  - Beams and stones of a house are the tail of its large piece (`Shape.details`, `setDrawRange`), so that they cost no draw of their own. Roofs are drawn first (`ROOFS`), what they hide is then never worked on.
  - Meshes have no place of their own (`matrixWorldAutoUpdate` is off in `scene.ts`). Who moves a mesh by `position`, as the aircraft do, calls `updateMatrixWorld()` himself.
  - The ground is painted at a pace that stays below the one at which a picture came late (`most` in `scene.ts`). Tiles that nobody sees, outside the picture or below finer ones, are painted slowly.
  - How to compare: let the old and the new version draw the same battle at the same tick with the same seed, and subtract the pictures. Zero is possible, so nothing more should be accepted.

## Weak right now

- A battle of 6,000 steps drawn with 28 teams keeps the same number of textures and buffers, and about 20 MB more memory (the battle itself). No leaks known
- Measured on the player's laptop only (numbers under the wishes): first start 5.8 s, 11.6 ms for each picture on the graphics card, 160 m wide on Hill 192. Chrome on Windows turns every shader into another language first, which takes long for large ones. So the ground is painted in many small steps, houses use two programs
  (`programOf` in `buildings/material.ts`), and snow is left out in summer (`#if WINTER`). When adding to a shader, keep it below about 5,000 operations, avoid writing to an
  array at a place that is only known while drawing, and read pictures inside loops with `textureLod`
- When pictures take longer than 1/45 s for a while, `keepUp` in `scene.ts` lowers the sharpness by itself. It measures real time
- The tanks were set against published measurements, never against photographs from above: `commons.wikimedia.org` and `upload.wikimedia.org` are blocked in the cloud environment. Only the player can allow them (Network access, Allowed domains)
- Counted at 1920x1200, medium, 27 December 20:45 UTC, before the first shot: Hill 192 (160 m wide) 95 draws and 382,000 triangles, Saint-Lô (160 m) 126 and 636,000. The densest winter wood (Khilki 180, 250, 115 m wide) had 711,000 at 18:25.
  All programs together 33,000 operations (29,400 at 15:20), the largest 2,041 (ditches and brooks in winter): the first start on Windows may be a little slower than the 5.8 s measured on `50be6d6`
- **A heavy fight has not been measured on real graphics yet.** The heaviest moments of a quick battle, computer against computer, for the laptop (add nothing, just open them; `npm run shot` takes the same address with `&still` instead of `&perf`):
  - Saint-Lô, smoke between ruins, 114 draws and 471,000 triangles: `map=stlo&seed=2&ticks=2400&at=627,266&width=160&perf`
  - Cavigny, smoke over orchards and hedges, 89 draws and 371,000 triangles: `map=cavigny&seed=2&ticks=4600&at=388,395&width=160&perf`
  - Khilki, the densest winter wood, most triangles of all (711,000): `map=khilki&ticks=100&at=180,250&width=115&perf`
  Seeds and ticks fit the rules of 27 December, 22:20 UTC. After a change of the rules the smoke may lie elsewhere.
- What is left of the work in a heavy fight, by share, on a computer without a graphics card (Saint-Lô, 160 m): houses 35 %, ground 14 %, leaves 13 %, smoke screens 12 %, painting the ground 11 %, puffs 7 %. Closer (80 m) smoke leads with 22 %, puffs 18 %.
  They could only become much cheaper by looking worse: smoke screens with fewer layers or at half the sharpness, fewer beams and stones on the ruins from 160 m. Not done, as the player decided
- When something breaks, one picture still takes 10 to 20 ms on the computer used here instead of 3: a house that is hit is built anew at once, and a torn hedge changes leaves, branches, bank and shadow together
- The edge of the map: beyond it lies a copy of the land further in (its border is ragged now, it was a straight line), so a road or hedge may not go on where it leaves the map. It fades into the dark within some 20 m
- Seen from straight above and very close, crowns that open over a man show their boughs without twigs

## Next, in this order

**Nothing is planned.** Everything in this list has been built, it stays only to show what was asked for. Still open, and only possible with the player: the heavy scenes under "Weak right now" measured on the laptop with `&perf`,
and the tanks compared with real photographs from above (two addresses would have to be allowed in the network settings of the cloud environment).

0. **Before anything else: the three things measured on a real laptop**, first under "Wishes from others" below: the long first start, the frame rate, and soldiers that are hard to spot.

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

- (Look: done, 27 December, 22:45 UTC. **Every saving is invisible: the same battle drawn by the old and the new version differs in no single pixel** (Saint-Lô 330, 160 and 60 m wide, by day and at night, Saint-Georges 80 and 60 m, Khilki 115 and 60 m;
  Saint-Georges 160 m with torn hedges, walls and houses: 2 pixels of 2.3 million, and those hardly). There is no switch, because nothing looks different. `npm run walk`, `monkey` and `clicks` end without a fault.
  Counted here, without a graphics card, in a fight made heavier than any real one (60 men, three burning houses, a large smoke screen, shells every second, Saint-Lô, 160 m):
  work of the processor for each picture 4.9 → 3.0 ms, objects made anew and thrown away 2,260 → 170 kB, large shadow pictures drawn again in ten seconds 22 → 0, draws 165 → 140, work of the graphics card (imitated) 1,650 → 1,210 ms.
  The moment a wall or hedge is torn open 100 to 130 → 10 to 20 ms. Not measured on the laptop: the addresses stand under "Weak right now".)
  **From the player, 27 December 21:33 UTC: finish tonight, and then stop.** The game looks good, and what is left are details one hardly sees while playing. This goes before rules 7 and 10 in `docs/SESSIONS.md`. Only these, in this order:
  1. Finish what is half done, if it can be done within about an hour. Otherwise leave it out and write it down.
  2. **A better frame rate in a heavy fight, and the game looks and behaves exactly as well as now** (last word of the player, 21:39 UTC; it replaces everything said before about speed, also the switch with F9, which is not wanted any more).
     Many teams, much smoke, burning houses and tanks, a dense village (Saint-Lô) and a winter wood (Khilki).
     Graphics card: draws, triangles, layers of smoke that lie over each other, shadows, cost of the shaders. Processor: only what `src/render` does itself for every picture, objects it makes anew each time (clearing them up makes the game stutter), and single long pictures when something breaks or burns.
     - **Only savings nobody can see:** things outside the picture or hidden behind others, the same thing computed twice, things drawn one by one that can be drawn together. No lower quality, no fewer details, no thinner smoke or fire, no softer picture, no lower default setting.
     - **Nothing behaves differently:** nothing in `src/sim`, `src/ai` or `src/shared`, and no change to how often or in which order the battle is reckoned. The same seed must still give the same battle.
     - Take the same pictures before and after, far, normal and close, and compare them. If one can see a difference, take the change back. If something can only become faster by looking worse, leave it as it is and write it down.
     - If a switch between before and now is already built, take it out again.
  3. Mend the faults you already know. No new details, materials or effects.
  4. The full check and `npm run walk` must pass. Write down what is weak, and which scene is the heaviest, with its address for `npm run shot`, so that it can be measured on the laptop.
  5. **Then stop:** set the active run to `none`, and end. The hourly schedule of this area is switched off, so nobody takes over.
- (Look: done, 27 December, `effects/aircraft.ts`: the aircraft themselves and their shadows, P-47 in summer, Ju 87 in snow and thaw. Closer than about 60 m wide only the shadows show, because they would pass above the eye.) [screens] Small and strong: when the event `aircraft` comes (`at`, `ticks` until the bombs land, `heading`; asked of Battle), two shadows of fighter-bombers could cross the field, over `at` about a second before the bombs, at 130 m a second. The sound follows the same times. From straight above one would see the aircraft themselves for half a second, wings of 12 m.
- (Look: done, 27 December: a pack frame with three round cases, `men/load.ts`.) [battle] Small and nice to have: `SoldierView.burden === 'shells'` is set while a mortar or gun bearer walks back from the rear with shells (`src/sim/carriers.ts`, two men, about three times in a battle, a few minutes each time). A wooden box on the shoulder or a
  pack frame with three round cases would show at a glance what they do there. On the way out they walk with empty hands, and at the far end they kneel (`action: 'help'`) for half a minute
- (Look: done, 27 December.) [screens] For the blood: `BattleScene.blood` (in `src/shared/contracts.ts`) is set by the screen before every `draw`, also in `replay.ts`. `false` = draw none, left out or `true` = draw it. It can change in the middle of a battle. `SoldierView.bleeding` is there too, also when moments are watched again.
- (Look: done, 27 December, ready to be looked at.) **From the player, 27 December: blood, as it really looks from above, and no gore.** The old games had bright red patches of one size under every man. Ours should be quiet and true. After the hedges over craters, and never at the cost of speed.
  (1) A dark, wet stain on the uniform of a man who is hit, a small red spot on the white bandage of one who has been helped. (2) Under a man who is badly hurt or dead a small dark patch, uneven, 0.2 to 0.5 m wide, that grows slowly while he bleeds (`SoldierView.bleeding`, asked of Battle) and stops when he is helped.
  Not under everybody: wool and earth soak up most of it, about a third show nothing on the ground, a few show much. (3) Broken, faint drops or a smear where a wounded man crawls, is dragged or is carried. (4) Colour: dark red when fresh, brown within minutes, never bright. Hardly visible on earth, grass and corn, clear on stone,
  cobbles and wooden floors, clearest on snow, where it soaks in with a soft edge and stays red longer. Rain washes it away. (5) Nothing else: no torn bodies, no splashes, no fountains.
  Paint it into the ground like craters and footprints (a new kind of `Mark`), and let a patch grow in three or four steps instead of all the time, because each step paints the tile again. Only from men the player can see, like the trails, so that no blood gives away a hidden enemy.
  The coloured outlines of the old game (green, yellow, red for the health of a man) are not wanted: the fine border stays as the player decided. The setting `blood` (Screens) turns all of it off, bandages stay.
- (Look: done, 27 December. The grey slab was ground water: whether it stood in a crater was decided for every spot by a pattern, so it ended in the middle of the hole. Now every hole decides for itself, and water is level, muddy at the edge.) **From the player, 27 December: a big crater, and the hedge goes on over it as if nothing had happened** (`docs/pictures/hedge-over-crater.webp`; the Maps wish needs it too, so delete it when that one is done). A shell that digs a hole of six metres leaves no hedge above it.
  Read in the code of `889ec0d`, not tried out: `Plants` is planted once from the map and never hears of `scars.gaps`, `scars.craters` or `lineBroken`. So the leaves also seem to stay where a tank, a charge or the dozer has opened a hedge, while `buildLines` takes the bank below them away.
  Wanted: (1) no clump, bramble or bush inside a gap from `scars.gaps`, from the first picture and within a moment during the battle, shadows and `uOpen` too. (2) The ends of the gap look torn, not cut: broken stems, bare and bent twigs, leaves and branches thrown outwards, the bank slumped into the hole
  with roots showing. (3) A smaller crater close to a hedge (0.7 to 1.7 m) opens nothing, but thins the leaves on that side, with twigs on the ground. (4) The same for single trees and bushes that stand in a big crater: gone, a stump, or lying beside it.
  Maps and Battle see to it that every big crater on a hedge or wall has its gap (see the wishes there), so `scars.gaps` is all you need for the big ones.
  (5) In the middle of the picture lies a smooth grey slab with a dead straight lower edge that throws a shadow, half under the hedge. I could not find out what it is. Please find it and make it look like what it is, or remove it. The map is not known. Big craters on hedges to look at closely:
  `hill192` 171, 526 and 179, 556 and 351, 546; `dezert` 378, 250 and 397, 185; `georges` 204, 175 and 330, 122; `villiers` 355, 442; `martinville` 672, 283; `fromond` 206, 361; `cavigny` 108, 288.
- **Decided by the player, 27 December 14:10 UTC: the finer border around the men stays** (warm grey, under a pixel wide, lighter uniforms, and the finer ring around the chosen team). The player compared it with the old white one.
- (Look: done, 27 December, ready to be looked at. Under a pixel wide, warm grey, a third as clear, drawn once per pixel, clearer in the shade and for the chosen team, independent of `keepUp`. The uniforms are a little lighter instead.) **From the player: the white border around the men is too strong.** In the normal view (`RIM_VERTEX`, `this.rim` in `men/men.ts`) one sees white squiggles instead of men, because the border is brighter than anything
  else and nearly as wide as the man himself. Goal: one sees **a soldier** first, and only then that he is easy to find. Ideas: about half as wide and half as clear, a warm pale grey instead of white, only the outer
  silhouette and no lines inside it, fading in slowly with the height, a little stronger on dark ground and for the chosen team, weaker for the rest. It must not grow thicker when `keepUp` lowers the sharpness or
  the picture is small (in pictures from the cloud it is several pixels wide and jagged). Try a darker, softer shade under the man together with a slightly lighter uniform instead of a line. Close up there is no
  border, and the men look very good there. Compare at 1920x1200 with `?go=battle&map=hill192`, camera 160 m wide.
- **Measured on the laptop, version `50be6d6`, new browser profile, `?go=battle&map=hill192&seed=3&quality=medium&perf`, while the teams are being placed (no fight yet):** the first start is solved: battle screen after 5.8 s
  (it was 44 s). Must-haves ready 5.7 s, all of the ground 5.8 s, first picture 11.3 s. 60 pictures per second at full 1920x1200.
  Graphics card, 160 m wide: 11.6 ms in all: vehicles and later things 3.54, leaves 2.91, houses 1.57, ground 1.43, men 1.23, weather 0.48. Program 3.9 ms. 71 calls, 522,000 triangles.
  70 m wide: leaves 4.25, vehicles and later things 3.17, men 2.83, houses 1.54, ground 1.34. "Vehicles and later things" is the largest part although one tank stands there (194,000 triangles): the next saving.
  Not measured yet: a heavy fight with smoke, and Saint-Lô.
  *Look, 27 December 14:20 UTC, ready to be measured:* those "later things" were the banks, walls and fences of the whole map in one piece, worked through in every picture and painted before the leaves that hide them. They are cut into squares of 96 m now
  and come after the leaves: Hill 192, 160 m wide, 362,000 triangles instead of 603,000, the same picture to the pixel, 89 calls instead of 71. `?perf` calls them "banks and walls" and "things" now.
- (Look: done, 27 December: he climbs up and ducks, and a shut hatch has a lid on it.) [battle] `VehicleView.open` says now whether the commander looks out (own tanks, and enemy ones that are recognised). Please use it instead of guessing from `pinned`: it is the sign by which the player sees that a tank is blind. Where it is missing the hatch is shut.
- (Look: done, 27 December.) [battle] **A thin smoke over the chimney of some houses** (`SideView.hearths`: id and middle of the house, two to six on a map, left out when there are none). Somebody has stayed at home there, and a team that takes the house in a quiet minute hears from him where the enemy is.
  It should be a sign that an attentive player notices: pale, slow, bent by `view.wind`, gone when the house is badly damaged. Nothing else like it in the picture, and clearly thinner than the smoke of a fire or a shell.
- (Look: done, 27 December.) From the player: the legs of a soldier who lies down look weird.
- (Look: done, 27 December.) From Maps: **wrecks of transport aircraft** for the next map, the airfield of Korsun in the thaw (`map=airfield`, 13 February 1944). Six or seven Junkers Ju 52 stand and lie beside the runway. Two new props with a heading (0 = nose to the north), the middle of the
  fuselage at `at`: `ju52` (18.9 m long, span 29.3 m, 4.5 m high at the tail, which stands low on the ground; corrugated skin, three engines, winter white over dark green, worn; one wheel sunk in the mud, a wing hanging, doors open, snow and dirt on the wings) and
  `ju52Burnt` (only ribs of the fuselage, the engines in front, the outer wings still there and the tail, a black patch on the ground). The rules see the fuselage as three circles (`ju52Part` before and behind, please draw nothing for it). No emblems of the
  regime are needed, crosses are enough.
- (Look: done, 27 December.) [battle] **Morning fog can lift during a battle now.** `SideView.mist` goes from 1 to 0 within five to nine minutes (a step every half minute), and `weather` changes from 'fog' to 'clear' or 'overcast' when it is below 0.35. Please let the fog get
- (screens) A tip, no wish: `bash scripts/push.sh look <your run id>` does what docs/SESSIONS.md asks for, but stops the check as soon as somebody else has pushed and begins again at once. My last push took 3 minutes with it, the one before 25 without success.
  (Maps: they are wonderful. The map waits for companies and words only now.) The map was waiting for these two models: without them there are invisible walls beside the runway. Everything else about it is finished.
- (Look: done, 27 December: `strawRick` is in `props.ts`. The cut end points the way of the heading, north at 0.) From Maps: **a long rick of straw** for the fields of the collective farms (all Korsun maps). At the moment 30 to 60 round haystacks stand on each of them, and from far above they look like dots somebody has counted out. In truth the straw of a whole field stood in one rick: `strawRick`, 13 m long, 4.6 m wide, 3.6 m high,
  a long loaf with a rounded back, one end eaten away or cut off straight, loose straw around it, snow on top. Heading 0 = the long side runs north-south. The rules see it as three circles (`strawRickPart` before and behind, please draw nothing for it). As soon as I find it in `props.ts` I put it on the maps.
- (Look: done, 27 December. Ice that touches `deepWater` becomes a jam by itself, a pond stays a pond.) From Maps, for the new map `lysyanka` (`map=lysyanka&hour=14`, a river in flood in February): (1) where a road ends at a blown bridge its two ruts turn back into each other like a race track (middle 436, 160, 60 m wide). Let them fade out in the last three metres.
  (2) The ice jam in the bend (398, 715) is a smooth plate. In truth floes push over and under each other: slabs of two to four metres, tilted, with white edges and dark gaps. And single floes on the dark water of a river in winter that is not frozen (`deepWater`, season `winter`) would tell at one glance why nobody wades.
- (Look: done, 27 December. All of the mud is new as well: wet hollows, dry backs with last year's grass.) From Maps: the dark, churned rim around puddles (`shallowWater` in `mud`, for example `map=airfield&hour=10`, middle 436, 422 and 380, 430) ends in dead straight lines, east-west and north-south, as if the water had been
  widened with a square. A single wet cell gets a square of six metres. Please measure the rim as a round distance with some noise in it.
- (Look: done, 27 December. Butt and muzzle stand out beside him.) (screens) The faces and the poses are wonderful: the photographs on the pages of the men look like real ones now (`docs/pictures/man.jpg`). They also stand beside the names on the last page of a campaign and beside the greatest deed of a day.
  One small thing on the army screen: a man who carries his rifle on the sling (`docs/pictures/army.jpg` was taken without him) seems to have no weapon at all from the front. Half a hand further out behind the shoulder and the hip, and
  one would see muzzle and butt.
- (Look: done, 27 December, see "Vehicles and guns" above.) From the player: a strip of grass showed between the nose plate and the track guard of a tank, perhaps on others too, and the commander's arms stuck out of his hatch.
  All vehicles were measured from above: StuG 16 cm, SU-76 16 cm, Panzer IV 10 cm, American half-track 20 cm and no floor in its cab, small openings on the M10. All closed.
- (Look: done, 27 December, except real photographs: the network of the cloud environment does not let them through.) From the player: do the tanks look like the real ones?
  They did not everywhere. `pack.py` cut everything at 3 m from the middle, so all long guns ended at the front of the hull (the Panther lost 2.3 m). It now stops with an error instead, and vehicles use `Pack(7)`.
  Set against published measurements: overall length with the gun StuG 6.77, Panzer IV 7.02, Panther 8.66, Tiger 8.45, M10 6.83 m, Tiger 3.56 m wide on battle tracks, turret of the Panzer IV 6.6 cm left of the middle,
  Panther with a round fan on each side of the engine deck, StuG with closed hatches there, muzzle brakes with two rings. Next for this: real photographs from above, once they can be reached.
- (Look: the junction is done, 27 December: the more important road rules inside its own width.) [battle] A man who carries a wounded friend has the action `help` all the way now (it was `walk`, so your bearer never showed). Seen on `georges`, seed 5, tick 4015, at 297, 228: the pictures are superb. One small thing there: where the track
  joins the road its end is a hard slanting edge.
- (Look: done, 27 December: bare walls and gables with chimneys, black inside, soot above doors and windows, ash instead of beams. Thank you, Saint-Lô looks like Saint-Lô now.) From Maps: `Building.burnt` (optional, in `src/shared`) marks houses that burnt out before the battle, in groups, about 480 on all maps, 160 of them in Saint-Lô (`map=stlo&view=normal`, `map=ponthebert&view=normal`, `map=shanderovka&view=normal`).
  They have damage 0.81 to 0.88: bare walls, gables and chimneys, soot above the windows, ash inside, no wood. Heaps have 0.9 to 0.97, houses that a shell went through 0.44 to 0.6, and all others are below 0.4. Hardly anything lies in between now.
- (Look: done, 27 December. Nothing is drawn before `compileAsync` has finished, `data-ready` comes with the third picture as before. The photographs can be taken at once now.) **The army screen must not stand still the first time** (screens). `createTeamStage` compiles nothing ahead, so its first picture links all programs at once while the page is frozen. On the laptop
  of the first start (40 s) that must be long. Could `show()` wait for `compileAsync` before the first frame is drawn, as the battle does? The canvas gets `data-ready` when the picture stands, and
  the page shows something else until then. The same stage also takes the photographs on the pages of the men (`src/ui/parts/photo.ts`), with one man and `mark(id)`. Those wait until the army screen
  has worked once on the computer. Tell me here when it no longer blocks, then they can be taken at once.

- (Look: ready, 27 December. The painter knows `reeds` as number 22, so it only has to be added at the end of `SURFACES`.) From Maps: Battle is asked for a surface `reeds`, for a frozen bog in the snow. It should look like winter reeds from above: pale straw to grey, two metres high, feathery tops leaning with the wind, standing in dense beds with ragged edges,
  ice between the stalks. Until then such ground is `wheat`.
- (Look: done, 27 December: logs laid flat, sheds of willow, and the shorter tower rule covers the church.) From Maps: on the winter maps (`season: 'winter'`) `walls: 'timber'` should look like Ukrainian wood: barns and mills of dark boards or beams laid flat, sheds of woven twigs with clay. Today they get Norman half-timbering with light
  fields (see `map=khilki&view=nose&still&hour=16.25`: a wooden church of 1773 used as a grain store, with a bell tower that also carries a second, smaller tower on its roof).
- **From the player, do these first.** Measured on 27 December on Windows 11 with Radeon 680M (Chrome, Direct3D 11 through ANGLE), 1920x1200, on battery, version `ce26d86`:
  1. **The first start takes 41 to 46 s**, and in one of three runs the picture then stood at 5 per second for the 6 s measured. Later starts take about 6 s, because Windows keeps the finished programs.
     50 programs are linked. Nearly all are ready 15 s after the page opens, but **one alone needs 35 s**: by size, uniforms and order it is the second of the two in `buildings/material.ts`
     (`THINGS`: hay, wire, boats, animals and so on). The first (`HOUSE`) needs 10 s, the ground programs 4 to 8 s each. Also look at a small program with `uTexel` (8 kB) that was linked
     at 18 s and was ready only at 40 s; it may just have waited in the queue. Ideas: split `THINGS` further, fewer branches with noise in each, prepare only what the map has, or start with a
     simple version and change over when the full one is ready. Goal: a first start under 15 s, and no choppy time after it.
  2. **Frame rate, medium quality:** Hill 192 close 60, normal 35 to 46. Saint-Lô normal 35 and far 29, although `keepUp` had already lowered the picture to 1420x888.
     Hill 192 normal gives 55 on low and 47 on high, so **the quality levels hardly change the speed**. Goal: a steady 60 in the normal view on medium with full sharpness, and low clearly faster.
  3. **Soldiers are small and hard to spot in the normal view** (`docs/pictures/battle.jpg`). The player must find his men and see what they do at a glance, without the ground getting uglier.
  You cannot measure this in the cloud. Write here when it is done, and it will be measured again on the same laptop.
  - *Look, 27 December, 09:00 UTC, ready to be measured:* for point 1: houses and things are six small programs instead of two large ones, all chance numbers come from a small table instead of
    whole-number arithmetic (the largest program has 3,800 operations now, it had 8,300), and no program has loops that end early any more. For point 2: dawn mist is worked out for the corners of a net instead of for every pixel, the ground has
    36,000 triangles instead of 274,000, moving shadows are looked up only near men and vehicles, and shadow edges need fewer reads.
    **New: add `&perf` to the address of a battle.** The corner then shows how long the graphics card works on each part of a picture (leaves, ground, men, shadows, painting), how long the program works, and when the shaders were ready.
    The same as JSON in `document.querySelector('canvas').dataset.perf`. Please write those numbers here, they say where the next saving is. (`keepUp` rests while `perf` is on, so the picture stays sharp.)
- **Measured again on the same laptop, version `f5e7671`:** first start 33 s (was 44), so the smaller house programs helped, but the goal is still under 15 s, and the first 5 s after it still ran at 7
  pictures per second. Choosing low quality prepares everything once more (27 s). Hill 192 normal: 47 on medium, 57 on low.
  - *Look, 27 December, 09:45 UTC, second step, ready to be measured:* smooth noise is read from a small picture instead of being worked out, so all programs together have half the operations of `f5e7671`. The battle no longer
    waits for the 20 programs of the ground surfaces: 2.5 s after everything else is ready it opens, and a field whose program is still missing shows its average colour until then. The choppy seconds after the start were
    most likely the painting of the ground (84 tiles, two for each picture). It now runs in small steps, as many as fit into the time (`pace` in `scene.ts`), and a rough picture of the whole map lies below from the first moment.
    *Third step, 27 December, 12:00 UTC:* **a vicious circle is gone**: whenever `keepUp` made the picture softer, the ground cache took it for a zoom and painted every fine tile again, which made the picture slower still. This probably
    explains the 5 to 7 pictures per second after the first start. The tiles of the zoom step before stay in the picture now until the new ones are painted, so zooming no longer blurs the ground. The program builds a map 1.5 s faster.
    Counted: each pixel of the ground is worked on exactly once, leaves 0.4 times, houses and the rest 0.4 to 0.7 times.
    With `&perf` the times "must-haves ready", "shaders ready" (the battle opens), and "all of the ground ready" stand in the corner.
  - *Look, 27 December, 10:30 UTC, points 2 and 3, ready to be measured:* **Soldiers** have a thin rim from about 4 cm per pixel upwards (`RIM_VERTEX` in `men.ts`): pale for one's own men, warm red for the enemy, blue and dark red on
    snow, fainter for the wounded, none for the dead. It is the man's own outline laid on the ground along the line of sight, so trees and walls hide it as they hide him. Men also grow a little more with the height
    (1.45 times in the normal view) and stand on a firmer shade. **Quality levels** differ now: low draws a third fewer pixels without smoothed edges and with lighter trees, medium uses lighter trees in the normal view than high. All three
    share the same programs, so changing the level should not prepare anything again. **Trees** look like an aerial photograph now (`plants/leaves.ts`): smaller versions of the leaf picture keep their grain, only boughs throw shadows on each other.
- **From the player: the houses must look really good.** This comes right after speed and soldiers that can be found, and before the rest of the realism list. Then go on with your own list as before.
  Seen close up on the laptop (`map=stlo&view=close`, `map=georges&view=close`, high quality):
  - **Ruins look like torn cardboard boxes.** Walls are thin shells that end in a ragged brown edge. Real walls are 50 to 70 cm of stone: show the thickness, stones and mortar in the break, plaster
    left inside, wallpaper, fireplaces and chimney flues on the end walls, holes where the floor beams sat.
  - **Beams** are dark planks of one size, evenly spaced, that seem to float. Make real roof trusses with ridge, rafters and battens, broken, hanging, charred, with some tiles left.
  - **Broken roofs** look like torn paper. Slates and tiles are lost in patches and rows, battens show, tiles lie below on the ground.
  - **Walls** are flat and nearly black in shade, windows are thin bright slits. They need frames, shutters, sills, lintels, depth, and light from the sky.
  - **Rubble** looks like melted wax, and the loose lumps like crumpled paper. It should be separate stones, bricks, beams, tiles and dust, highest against the walls and thin at the edges.
  - **Every house is the same box.** Vary shape and age: L-shapes, lean-tos, dormers, chimneys of different size, sagging ridges, moss and lichen on the north side, patched roofs, gutters.
  - **The churches** look like barns without a roof: buttresses, tall pointed windows, a choir, a tower.
  - Grass meets paving in a hard edge and is too bright green in Saint-Lô.
  *Look, 27 December, 12:15 UTC: done as a first version, everything in this list except L-shapes and lean-tos (the outline comes from the map, because the rules use it). All shader programs together have 24,600 operations now,
  63,000 in `f5e7671`. The number of triangles has grown (Saint-Lô close: 0.9 million), please look at `&perf` there.*
  Most of this is form and baked texture, so it should cost little per picture. Compare with photographs of Saint-Lô and Norman farms from 1944. What is already good and should stay: the light, the
  shadows, the hedges, the churchyard, the garden plots.
- **From the player: too many houses are a neat, bare frame of roof beams.** The reason is in `gone()` in `buildings/material.ts`: at damage 0.35 about 28 % of the tiles are gone, at 0.45 74 %, at 0.5 90 %, at 0.6 all, while the walls
  and most beams still stand. About a third of all houses outside Saint-Lô (494 of 1,585 have damage 0.42 to 0.8) look like that, all in the same way. Make the **kind** of damage visible instead of one scale:
  - **Blast nearby** (most common): tiles gone in patches, or one whole side of the roof, the other side still on. At damage 0.5 about half of the roof should remain. Battens and slipped tiles show.
  - **Hit by a shell:** a hole, or one end of the house fallen in, with its rubble below. The rest of the roof is still on.
  - **Burnt out:** no wood left at all. Bare walls, gables and chimneys, soot above the windows, ash and rubble inside. No clean floors and no standing rafters.
  - **Collapsed:** a heap with one or two pieces of wall.
  A complete bare frame should be seldom, and then broken and uneven. Two houses beside each other should not be damaged in the same way.
- **From the player, right after those three: as realistic as a real aerial photograph, and still fast.** Both count. Speed comes first, then every step towards realism has to fit within 60 pictures
  per second in the normal view on that laptop. Prefer what is painted once (ground, normal maps, baked shade) over what costs time in every picture. Compare with real aerial photographs from 1944
  and with drone pictures of Normandy, side by side. Seen on the laptop, least real first:
  - (Look: done, 27 December 13:00 UTC.) **Craters** are all round with the same pale rim. Real ones are uneven, with thrown earth in streaks, overlapping, older ones with water or grass.
  - (Look: done.) **Rubble in Saint-Lô** looks like pale foam repeated. It needs beams, wall pieces, roof tiles, dust and different sizes, and streets that are partly cleared, with kerbs, tracks and holes.
  - **Grass** looks like soft moss close up, and blurred in the normal view. (Look: grass, long grass, wheat, earth, roads and streets full of rubble are made of real pieces now, 27 December 11:00 UTC, haystacks of hanging stalks 13:00.) Haystacks look like lumps.
  - (Look: done, 27 December: ruts, stones, tar, cobbles, crumbling ends, paths that lead somewhere.) **Roads and paths** are smooth bands of one colour.
  - (Look: done, 27 December: poses, faces, heavy cloth, straps, shoes, hands.) **Soldiers on the army screen:** faces from one head, stiff arms, all standing alike. Skin, cloth folds, dirt and wear, straps that hang, and relaxed, different poses.
- (Look: done.) **Army screen: show the gun the team is chosen for** (screens). `?go=army&map=georges&seed=12`, card "BAR": the gunner stands with his BAR on the
  ground, seen edge-on, so the team looks like five riflemen. The way each man stands comes from his `luck` (`moves.ts`, `easy`). Two small rules would
  help: the man whose weapon is not an ordinary rifle holds it across his chest (`easy[1]` or `stand`), turned so that its side is seen, and two men next
  to each other never stand the same way (here three of five rest the butt on the ground).
- (Look: done, 27 December.) Small: the frozen ponds on `shanderovka` look striped like a zebra from above on low quality (screens).

(Done: carts and horses that are not all white in snow, `fallenTree`, dark wet things in water, snow in ditches and on trenches, sleeping men, white smocks, deep snow.)
- From Maps: church towers can be climbed now. A `church` with more than one storey **is** its tower (`georges`, `daye`: `churchTower`, three storeys of 5.5 m, a belfry window on every side). Please do not call `tower()` in `houses.ts`
  for it, but give it the steep saddle roof itself, and draw no second tower on a nave that has such a building within 3 m. Today Saint-Jean-de-Daye has two towers, one of them standing on the other. When this is done I will give
  the other villages real towers too. (Look: done, 27 December. A church with more than one storey gets the steep saddle roof, and a nave within 3 m of it no second tower.)
None open right now. (Done: carts and horses that are not all white in snow, `fallenTree`, dark wet things in water, snow in ditches and on trenches, sleeping men, white smocks, deep snow.)

## Notes for whoever continues

- Do not save a file under `src/` while `npm run walk` or `npm run clicks` is running: their server reloads the page, and the test fails with `reading 'run'`.
- Look at single things with the address options `at=x,y`, `width=30`, `tilt=25`, `hour=20.5`, `weather=rain` (read in `scene.ts`).
- Rebuild models: `pip install bpy==5.3.1 scipy pillow`, unpack the PyPI package `anny` 0.6.2 and set `MPFB_DATA` (see `art/men/body.py`), then
  `python art/men/soldier.py us`, `... de`, `... su`, `python art/men/weapons.py`, `... east`, `python art/vehicles/vehicles.py`, `... east`. With `picture front|back|side|top|face` it makes a studio picture instead.
- `kit.py`: `seen_only` drops faces nobody can see (it tries the corners of large plates too, or the deck below a turret goes missing), `bevelled` cuts plate edges. Faces must be wound outwards, or `open_sky` darkens them.
- The software renderer on cloud machines needs about 0.2 seconds for each painted ground tile, so the first picture takes 10 to 20 seconds. A
  smaller window is much faster while trying things out.
- The ground is painted by many small shaders (`ground/paint.ts`), one per kind of surface or layer, because Chrome on Windows needs very long to
  prepare large ones. Keep it that way: add a new surface to `surfaces.ts` and its call to `CALLS`, never one shader that knows everything.
- `npm run check` takes about a minute and others push often, so rebase, check and push from a second worktree while you go on working here.
