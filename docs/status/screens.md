# E. Screens and sound

Active run: s5m2 since 2026-12-26T22:48Z

## Done

- Simple version in place so the game runs

## Weak right now

- There is no menu, no orders by mouse, no sound

## Next, in this order

1. A visual style for the whole game: letters, colours, spacing, buttons, icons. Sober and tactile, like a well-made staff map and field notebook, clear and modern. Not rusty metal, not a web page.
2. Battle controls: select, orders by mouse and keys, planning while paused, path preview with danger, signals, sight tool, camera, speeds, automatic slow-down.
3. Battle information: team list readable at a glance, men and ammunition of the chosen team, contacts, few and important messages placed on the map.
4. Placement before the battle, and the result screen: who lived, who did what, highlights to watch again, what it changed.
5. The army screen from PLAN.md section 4, with the 3D team, men, weapons with range bars, and warnings about gaps.
6. Main menu, quick battle, settings, saves with export to file.
7. The area map: a staff map that comes alive, regions, front line, battlegroups, supply, orders.
8. Sound system: when each sound plays, how loud, distance, echo, direction, many at once, and silence. **The final sound files are made by the player** (gunshots, explosions, engines, shouts, wind, birds). Use simple temporary sounds, don't spend time polishing them, and load every sound from `public/sounds/` by file name so that files can be swapped without touching code. Early on, write `docs/SOUNDS.md`: a table of every sound the game needs with file name, what it should sound like, near or far, length, loop or not, and how many variants.
9. A first battle that teaches, with two teams and one hedge.
10. Play the whole way from menu to result with a real mouse in the browser after every larger change, and report faults to the right area.

## Wishes from others

- From the player: the final sounds are made outside this project. Build the sound system and `docs/SOUNDS.md`, with temporary sounds only (see the sound item in the list).
- [enemy] When a battle starts against the computer: `ai.deploy?.(side, setup, teams, sim.templates, rng)` gives the start positions for `ForceSetup.placement`. The player's own placement goes into the same field.
- From Maps: Hill 192 is ready to be the first real battle: map `hill192`, 11 July 1944, start 06:00, Americans attack from the north.
  A text for the briefing is in `maps/hill192/NOTES.md` under "Briefing".

## Notes for whoever continues

(none yet)
