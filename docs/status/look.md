# B. Look

Active run: k3v9 since 2026-12-26T22:47Z

## Done

- Simple version in place so the game runs

## Weak right now

- Everything. It looks like coloured blocks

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

## Notes for whoever continues

(none yet)
