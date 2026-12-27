# What the player found while playing

Written down by the player's own session while he plays. **Nothing here is to be built yet. The player says when.** No area takes anything from this list by itself.

## 27 December 2026, evening: the first battles

1. **Orders one after the other, seen and cancelled one by one.** His example: throw smoke, then run behind it on a way of his own, first to the left and then straight on. He wants to take single steps out of the queue again.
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
   - So an order must not depend on dragging with the right button. For example: hold the right button still for a moment, the wheel opens and stays open, then a click on the order. Dragging may stay for whoever can use it.
   - Stop `contextmenu` once for the whole page as well, except in fields one can write in. If Edge still gets in the way, the game says once how to switch its gestures off.
5. **The view should go beyond the edge of the map.** Something at the border can only be seen at the edge of the screen, and that is annoying. `inside` in `moveCamera` (`src/ui/battle/screen.ts`) keeps the picture on the map. Let the border come about to the middle of the screen. The land already goes on beyond the edge in the picture. Look at how far it goes, that no empty darkness shows, and that nobody can be sent out there.
6. **A right click should make them walk at once, and often the wheel with the orders comes instead.** Found in `moved` and `up` (`src/ui/battle/screen.ts`): the wheel opens as soon as the hand moves 6 pixels while the button is down, and whoever lets go between 6 and 26 pixels gives no order at all. A quick click with a hand that is not quite still does nothing.
   - A short click is always "go there" (or "fire" on an enemy), also when the hand moved a little: up to about 25 pixels, or less than about a quarter of a second. The wheel comes only after that.
   - Letting go in the middle of the wheel after a long press may still mean "nothing".
