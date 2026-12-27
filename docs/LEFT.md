# What is left of the game

Written on 28 December 2026, when the player closed the five areas. The game can be played from start to end. **Nothing here is begun before the player says so.** Whoever finishes something takes it out of this list.

## 1. What the player found while playing

Nine points, described in [PLAYTEST.md](PLAYTEST.md). This comes first. The player is unsure about point 1: it is remembered here, but not built.

| | What | Size |
|---|---|---|
| 1 | **Unsure, do not build.** Orders one after the other: a list one can see, single steps can be taken out. Ctrl stays as it is | Middle |
| 2 | Reports at the side, as a choice in the settings | Small |
| 3 | No wind at all, the birds stay | Small |
| 4 | The menu of the browser must not open while giving orders (Edge) | Small |
| 5 | The view may go beyond the edge of the map | Small |
| 6 | A normal right click opens the wheel, and it stays open | Middle |
| 7 | Better written texts, by a Gemini model. All texts must be collected in one place first | Large |
| 8 | Swedish or English in the settings, by a Gemini model, after 7 | Large |
| 9 | The line of fire while aiming: green as far as they can shoot, red from where something is in the way | Small |

4 and 6 belong together. 2 to 6 and 9 can be done by one session.

## 2. Sounds

202 of 473 files are there. The game plays a temporary sound where a file is missing, so nothing is silent. They are made with GPT 6.3 Astra in Codex. The list with every name is [SOUNDS.md](SOUNDS.md).

- **59 are left to make:** Soviet weapons close by (Mosin, PPSh, DP, SG-43, PTRD), the MG 34, the pistol, guns of tanks and anti-tank guns, Soviet and light engines, steps in snow, reeds and water, grenade throw, flare, bolt, a broken track, single animals, the church bell, the stamp in the menu. The round had begun when the usage limit of Codex was reached.
- **1 to make again:** `armour-hit-3`, it is almost the same as `armour-hit-2`.
- **Not needed:** `amb-wind-hard` (the wind goes), and 36 far versions, which the game makes from the near ones.
- **176 voices wait.** The first tries did not sound good. If they are taken up again: sounds without words first (pain, breath, effort), then the few shouts that are heard most.

## 3. The enemy

Stopped by the player in the middle of the plan. Where to go on is written in [status/enemy.md](status/enemy.md) under "Begin here", and the half tried work lies in `tests/ai/wip`. It is not in the game.

- **An improvement is written but not proven:** nobody gets up in the view of a known enemy before enough others can shoot at him. It needs its tests and at least 80 battles before it may go into the game.
- **To attack men who are dug in is his weakest side.** When last measured he won 48 of 100 (40 battles on eight maps, so give or take 15). He walks too much and shoots too little at an enemy he already knows.
- A defender who never gives an order holds as often as he does as a defender. His reserve and his counter-attacks bring little so far.
- He does not take posts that never move apart one after the other from the side.

## 4. Balance of the 24 maps

Not begun. How to do it stands in [status/maps.md](status/maps.md) under "When the player starts this area again", the numbers so far under "Weak right now". The attacker must stand still first.

- Probably too hard for the attacker: `hill122`, `novobuda`, `dezert` (that attack failed in reality too).
- Most other numbers are older than the rules of today, so measure before changing anything.

## 5. To look at on a real computer

- **A heavy fight has never been measured on the player's laptop.** Three addresses are ready in [status/look.md](status/look.md) under "Weak right now".
- The battle screen, the photographs on the pages of the men and the bar on the loading page have only been seen on computers without a graphics card.
- The mix of all sounds has been measured but not judged by ear.
- The tanks have never been compared with photographs from above.

## 6. Small known faults

- A man cuts a corner over a wall, a bank or water now and then and stands for up to 1.5 seconds where nobody can stand.
- A single step of the battle takes 40 to 60 ms at worst on the largest maps, when many teams look for a way at the same moment.
- When a house is hit or a hedge torn open, one picture takes longer than the others.

## Not planned, on purpose

Orders to a single man, tracks in the snow as a rule of the game, cold. The reasons stand in [status/battle.md](status/battle.md).

## How to go on

One session at a time is enough now. It reads `CLAUDE.md`, this file and the status file of the area it changes. The hourly schedules of all five areas are switched off.
