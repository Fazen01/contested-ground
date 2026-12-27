# Contested Ground

Slow, realistic WW2 tactical game in the browser. Three.js + TypeScript + Vite. 2.5D: real 3D world, camera almost straight down.

Read in this order: `docs/PLAN.md` (what the game is), `docs/REALISM.md` (how it must play and how the enemy thinks),
`docs/SESSIONS.md` (who does what and how to push), `docs/LEFT.md` (what is left, nothing of it begins before the player says so), then `docs/status/<your area>.md` (where the work stands).

## Commands

| Command | Does |
|---|---|
| `npm run check` | Types, tests and build. Must pass before every push |
| `npm run dev` | The game on port 5173 |
| `npm run shot -- "map=testfield&view=close&ticks=600&still" shots/a.png` | Screenshot of the real game. Look at it with the Read tool. Set `CHROME_PATH` if no browser is found |
| `npm run walk` | Goes through the whole game with a real mouse, fails on any error in the page. After changes to a screen |
| `npm run monkey` | Random player orders on every map, a minute. Finds crashes that computer against computer does not. After changes to rules or orders |
| `npm run clicks` | Random clicks on every button of every screen, a minute, with a flat picture instead of the 3D one. Finds errors in the page and dead ends. After changes to a screen |
| `npm run listen` | Says how loud things in a battle come out of the game, with the real sound files, for those who cannot hear them. After changes to sounds |
| `npm run selfplay -- <map> <battles>` | Computer against computer |

## Rules that are easy to break

- Coordinates are metres, x = east, y = north, height separate. Only `src/render` knows Three.js axes: `(x, h, -y)`.
- `src/sim`, `src/ai`, `src/campaign`, `src/mapgen` never use Math.random, the clock or the screen. Same seed, same battle.
- The enemy commander only gets a `SideView`. It must never learn more.
- Areas import each other only through `index.ts`, as listed in `tests/base.test.ts`.
- Imports end in `.ts`. No enums or parameter properties (Node runs the files directly).
- Tests and scripts should finish in about a minute. Split longer ones.
- The repository is public: no personal details, keys or private links.
- Nothing copied from other games. Every outside asset is listed in `docs/CREDITS.md` with source and licence.
