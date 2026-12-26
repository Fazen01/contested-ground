# How five sessions build one game

Read [PLAN.md](PLAN.md) and [REALISM.md](REALISM.md) first. They decide what the game is. This file decides who does what.

---

## The five areas

Each session owns its folders. Nobody else edits them. Commit messages start with the area's tag.

### A. Battle rules
**Tag:** `[battle]` **Owns:** `src/sim/`, `tests/sim/`
- Soldiers: pinned, nerve, tiredness, wounds, ammo, leaders
- Orders, movement, cover, spotting, shooting, armour, artillery, smoke
- Vehicle driving
- Runs without graphics, and the same start always gives the same battle

**Good means:** a new player can explain why an attack failed. No vehicle gets stuck on any map.

### B. Look
**Tag:** `[look]` **Owns:** `src/render/`, `art/`, `public/models/`, `public/textures/`, `scripts/shot.ts`
- Terrain, light, shadows, weather, trees, hedges, buildings, water
- Smoke, fire, explosions, craters, tracks
- Soldiers, weapons, guns and vehicles from Blender scripts, with animation
- The 3D scene used by the army screen

**Good means:** a still picture looks like a low-sun aerial photo. Stays inside the speed limits in the plan.

### C. Maps
**Tag:** `[maps]` **Owns:** `src/mapgen/`, `maps/`, `tests/maps/`
- The map format and the tools that turn a description into a full map
- Every battle map, researched from real sources and checked against the list in PLAN.md section 6
- Source notes for each map in `maps/<name>/NOTES.md`

**Good means:** each map has its own idea and you remember it afterwards.

### D. Enemy and campaign
**Tag:** `[enemy]` **Owns:** `src/ai/`, `src/campaign/`, `tests/ai/`, `tests/campaign/`, `scripts/selfplay.ts`
- The enemy commander: scouts, plans, keeps a reserve, adapts, withdraws
- Area map rules: turns, supply, support, rest, scouting, damage that stays
- Computer-against-computer battles for balance

**Good means:** the enemy surprises you fairly. It never cheats by seeing what it shouldn't.

### E. Screens and sound
**Tag:** `[screens]` **Owns:** `src/ui/`, `src/audio/`, `src/main.ts`, `index.html`, `public/sounds/`, `public/fonts/`
- Battle interface, army screen, area map view, briefing, results, menus, settings, saves, tutorial
- Sound: weapons, voices, weather, and quiet
- The whole way through the game: from the menu to the end of a battle and back, always working

**Good means:** everything readable at 1920x1200 without leaning forward. Nothing looks like a default web page.

### Shared
`src/shared/` holds the formats all five depend on (soldier, team, weapon, map, orders, battle result). It is
already in place. Changes must be small, in their own commit tagged `[shared]`, must not break another area, and are explained in
`docs/status/shared.md`. Adding an optional field is fine. Renaming or removing needs all users fixed in the same commit.

---

## Rules for every session

1. **Start** by reading PLAN.md, REALISM.md, this file, and your own `docs/status/<area>.md`.
2. **Work in small finished pieces** and push each one. At least every 40 minutes. Work that isn't pushed can be lost, and a
   silent area looks dead to the restart system.
3. **The game on `main` always runs.** Push like this, straight to `main`, never with force:
   `git fetch origin && git rebase origin/main && npm ci --prefer-offline && npm run check && git push origin HEAD:main`
   If the push is refused because someone else was faster, do it again.
4. **Look at your own work.** Anything visible needs screenshots at far, normal and close, and you must judge them
   honestly against the plan. "It renders" isn't "it looks good". Name the three weakest things and fix them.
5. **Quality before quantity.** Improve the weakest thing before adding a new one.
6. **Before you stop,** update `docs/status/<area>.md`: what is done, what is weak, what is next. Anyone must be
   able to continue from that file alone.
7. **Stay in your folders.** Need something from another area? Add a line under "Wishes from others" in that area's status
   file. Read your own list every time you start.
8. **The repository is public.** No personal details, keys or private links.
9. **Every outside asset** (sound, model, texture, font) goes in `docs/CREDITS.md` with its source and licence. No
   clear licence, no use. Nothing is copied from the Close Combat games.
10. **When your list is empty,** play the game as it is on `main`, find what is worst in your area, and make that better.
    Do not stop because the list is done.

---

## Keeping it going until Monday 28 December, 23:00 (Swedish time)

- **The memory is in the repository, not in the session.** Status files make every session replaceable.
- **A cloud schedule wakes each area once an hour.** It works if nobody else does, and stops at once if somebody does.
- **After the 5-hour limit,** the first wake-up after the reset picks the work up.

### Who is working: the "Active run" line

Each status file has one line: `Active run: <id> since <UTC time>` or `Active run: none`.

1. When you start: fetch `main` and look at your area. If the line is not `none` **and** the area has a commit with its tag from the last
   60 minutes, someone is working. Stop at once and change nothing.
2. Otherwise make up a short random id, write it with the time in the line, and push that before anything else.
3. Before every push: if the line on `origin/main` has another id than yours, you have been replaced. Stop.
4. When you stop by yourself: set it to `none`.

### The last hour

From Monday 22:00 (21:00 UTC): only fixes, no new things. At 22:45 everything is pushed, `main` runs, and every status file is
up to date. After 23:00 (22:00 UTC) no run does any work.

---

## Order

1. **One perfect battle** on Hill 192. Until that map exists, everyone uses `testfield`.
2. **A small campaign:** area map and four maps.
3. **All of campaign 1.**
4. Campaign 2 only when campaign 1 is good.
