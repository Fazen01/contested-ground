# What the player found while playing

Written down by the player's own session while he plays. **Nothing here is to be built yet. The player says when.** No area takes anything from this list by itself.

Each point is one of two kinds:

- **Wanted:** 2, 3, 4, 5, 6, 7, 8, 9. To be built when the player says so.
- **Unsure:** 1. Only written down so that it is not forgotten. **Not to be built, also not when he says "build the list", until he has said yes to this very point.**

## 27 December 2026, evening: the first battles

1. **Orders one after the other, seen and cancelled one by one.** **Unsure, do not build** (28 December): Ctrl stays as it is now, but he does not know whether he wants the list described here. His example: throw smoke, then run behind it on a way of his own, first to the left and then straight on. He wants to take single steps out of the queue again.
   - There already: Ctrl puts an order after the one they have (`queue` in `TeamOrder`), Shift adds points to a way, and orders that wait are drawn on the map (`later` in `marks.ts`). He did not know that, so it is too well hidden.
   - Missing: a small list of what the chosen team will do, in order, where a click takes one step out. Today only Stop (`Z`) exists, and it forgets everything. When a step is taken out, the next way must begin where the one before it ends.
   - To look at: does a move that waits for smoke begin when the grenade has left the hand, or when the smoke is thick enough to hide somebody? It should be the second.
   - Something on the screen has to show the way to it, for example a word beside the orders when a team has one already.
2. **Reports at the side instead of slips over the fight, as a choice.** Settings, "Notes that pop up on the map", gets one more: at the side. The last four or five reports as quiet lines at the edge, without a box, old ones fade. A click takes the view to the team or place and chooses the team, as in the list of reports (`J`). The slips stay as they are for whoever wants them.
3. **Take the wind out of the game.** He first wanted it quieter, but it is annoying at a low volume as well. The birds are fine and stay.
   - Both of them: `amb-wind` and `amb-wind-hard` (winter, not heard by him yet, the same kind of noise). Take them out of `air` in `src/audio/index.ts` and out of the list in `sounds.ts`. Deleting the file alone is not enough: the game would play its temporary wind instead.
   - The slider "Wind and birds" becomes "Birds and surroundings" or something like it. It still moves birds, crickets, rain, river and the far guns.
   - Winter battles have no birds, so without the wind only the far guns are left there. That may be right: silence is tense. Listen to `amb-front` with him before anything is put in its place.
   - Nobody has to make `amb-wind-hard` any more.
4. **The menu of the browser opens** ("Öppna bildlänk" and so on) when he drags on the ground with the right button to choose an order. He plays in Edge.
   - The battle screen stops `contextmenu` for everything inside it. But Edge has mouse gestures of its own: hold the right button and move. Many players of other games on the web have the same trouble, and no way is known to switch that off from a page. Try it in Edge itself, not only in the Chromium of the tests.
   - So an order must not depend on dragging with the right button. Wish 6 takes care of that: the wheel opens with a click and stays open.
   - Stop `contextmenu` once for the whole page as well, except in fields one can write in. If Edge still gets in the way, the game says once how to switch its gestures off.
5. **The view should go beyond the edge of the map.** Something at the border can only be seen at the edge of the screen, and that is annoying. `inside` in `moveCamera` (`src/ui/battle/screen.ts`) keeps the picture on the map. Let the border come about to the middle of the screen. The land already goes on beyond the edge in the picture. Look at how far it goes, that no empty darkness shows, and that nobody can be sent out there.
6. **A normal right click opens the wheel with the orders, at once.** (His own words, after a misunderstanding: not "walk at once".) Today a short click means "go there", and the wheel comes only when the hand moves while the button is down.
   - Right click on the ground with a team chosen: the wheel opens there and stays open without holding anything. Then a click on an order, with either button. The order is meant for the place where the wheel was opened.
   - Escape, or a click beside the wheel, closes it and nothing happens.
   - Proposal, not decided by him: the middle of the wheel is the usual order (Move, or Fire on an enemy), so that two quick right clicks on the same spot are enough to send them there.
   - The way and its danger are shown for the order the pointer rests on, as they are today while the button is held. Shift (more points) and Ctrl (after this) must work together with the wheel.
   - Pulling with the button down may stay as a quick way for those who like it. Whoever lets go after a small movement (6 to 26 pixels, today nothing happens at all) gets the open wheel.
   - The lesson, the manual and the list of keys must say the same.
7. **Better written texts.** The player wants to let a Gemini model rewrite them: menus, the lesson, the manual, reports, what the men say, the stories after a battle, the campaigns. Texts stand in many files of `src/ui`, in `src/sim` (what the men shout) and in `src/campaign`, so collect them in one place first. Then they can be given away and brought back without touching rules or screens. Names, numbers, keys and facts must stay right, and lines must stay as short as the place they stand in.
8. **Swedish or English, chosen in the settings.** Translated by a Gemini model as well, after point 7, or it has to be done twice. The game needs a language in its settings and every text in both. Shouts are put together from parts ("X is hit. Y takes over"), so whole sentences with places for names, not single words.
9. **See the line of fire while choosing where to fire** (28 December). As long as Fire is chosen and the pointer moves, the line from the team to the pointer is green as far as they can shoot, and red from the place where something stops the shot. The old games had this as well (there: red, dark red, black).
   - Today the line for Fire looks the same all the way (`previewFor` in `src/ui/battle/screen.ts`, drawn in `marks.ts`), and the warning "Nobody has a clear shot from here" comes only after the order. Holding `L` shows something like it already (`sightLine`), but nobody finds that while aiming.
   - To see and to hit are two things in the rules: leaves, crops and smoke hide a man and stop no bullet (`sight` against `fly` in `src/sim/world.ts`). So the line must ask for the shot, not only for the view. Proposal, not decided by him: a third, duller colour where they can shoot but not see.
   - Say in a word or two what is in the way (a house, the bank, the rise), as `L` does. The red part is dashed as well, for those who cannot tell red from green.
   - A whole team lies there, not one man: show the line of the men who can shoot best, and say so when only some of them can ("2 of 9"). Mortars shoot over everything, for them there is no red.
   - The same for a tank and a gun, and with several teams one line each. It has to follow the pointer without the picture getting slower.
