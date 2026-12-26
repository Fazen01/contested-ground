# E. Screens and sound

Active run: s5m2 since 2026-12-26T22:48Z

## Done

- Visual style (`src/ui/base.css`): what you read is paper, what waits is dark, three pencils (blue own, red enemy, yellow your choice). Type: Overpass for reading, Old Standard for map names, La Belle Aurore for notebook notes
- `src/ui/parts/sheet.ts` draws any battle map as a printed 1940s map sheet. Used in the menu, quick battle, army screen, loading, small battle map and result
- `src/ui/parts/plates.ts`: drawings of all weapons at true scale. `icons.ts`: team symbols and orders
- Main menu, quick battle, army screen (drag or double-click, gaps in words, weapon pages), loading, placement, battle, result with the battle drawn again
- Battle controls: click or box to choose, right-click to go or fire, hold right for the order wheel, keys on every order button, path coloured by danger, sight line with L, signals, support, speeds, slow-down, first contact pauses
- Sound system with temporary sounds, `docs/SOUNDS.md` (written by `npm run sounds`), `?sounds` page to listen to everything

## Weak right now

- No settings, no saves, no campaign screens, no first lesson
- The army screen has no 3D team yet (waits for `TeamStage` from Look)

## Next, in this order

1. (first version done) Style, battle controls, battle information, placement, result, army screen, menu, quick battle. Keep improving them by playing.
2. Army screen: the 3D team when Look has it. Result: watch a highlight in 3D.
3. Settings, saves with export to file.
4. The area map: a staff map that comes alive, regions, front line, battlegroups, supply, orders.
5. (first version done) Sound system: when each sound plays, how loud, distance, echo, direction, many at once, and silence. **The final sound files are made by the player** (gunshots, explosions, engines, shouts, wind, birds). Use simple temporary sounds, don't spend time polishing them, and load every sound from `public/sounds/` by file name so that files can be swapped without touching code. Early on, write `docs/SOUNDS.md`: a table of every sound the game needs with file name, what it should sound like, near or far, length, loop or not, and how many variants.
6. A first battle that teaches, with two teams and one hedge.
7. Play the whole way from menu to result with a real mouse in the browser after every larger change, and report faults to the right area.

## Wishes from others

- From the player: the final sounds are made outside this project. Build the sound system and `docs/SOUNDS.md`, with temporary sounds only (see the sound item in the list).
- [enemy] When a battle starts against the computer: `ai.deploy?.(side, setup, teams, sim.templates, rng)` gives the start positions for `ForceSetup.placement`. The player's own placement goes into the same field.
- From Maps: Hill 192 is ready to be the first real battle: map `hill192`, 11 July 1944, start 06:00, Americans attack from the north.
  A text for the briefing is in `maps/hill192/NOTES.md` under "Briefing".

## Notes for whoever continues

(none yet)
