# What the player found while playing

Written down by the player's own session while he plays. **Nothing here is to be built yet. The player says when.** No area takes anything from this list by itself.

## 27 December 2026, evening: the first battles

1. **Orders one after the other, seen and cancelled one by one.** His example: throw smoke, then run behind it on a way of his own, first to the left and then straight on. He wants to take single steps out of the queue again.
   - There already: Ctrl puts an order after the one they have (`queue` in `TeamOrder`), Shift adds points to a way, and orders that wait are drawn on the map (`later` in `marks.ts`). He did not know that, so it is too well hidden.
   - Missing: a small list of what the chosen team will do, in order, where a click takes one step out. Today only Stop (`Z`) exists, and it forgets everything. When a step is taken out, the next way must begin where the one before it ends.
   - To look at: does a move that waits for smoke begin when the grenade has left the hand, or when the smoke is thick enough to hide somebody? It should be the second.
   - Something on the screen has to show the way to it, for example a word beside the orders when a team has one already.
2. **Reports at the side instead of slips over the fight, as a choice.** Settings, "Notes that pop up on the map", gets one more: at the side. The last four or five reports as quiet lines at the edge, without a box, old ones fade. A click takes the view to the team or place and chooses the team, as in the list of reports (`J`). The slips stay as they are for whoever wants them.
3. **The wind is much too loud, all the time.** The birds are fine. Turn it down clearly, and give wind and birds a slider each (today one slider, "Wind and birds", moves both).
   - First find out which sound it is: `amb-wind` (Normandy, a recording), `amb-wind-hard` (winter, still the temporary one, `level` 0.4 against 0.18), or `amb-front`, the far guns, which plays all the time as well and has had a recording since this evening.
4. **A right click opens the menu of the browser** ("Öppna bildlänk" and so on). The battle screen stops that for everything inside it (`contextmenu` in `src/ui/battle/screen.ts`), so it happens somewhere else: something that lies outside that element, or another screen. Stop it once for the whole page, except in fields one can write in.
5. **The view should go beyond the edge of the map.** Something at the border can only be seen at the edge of the screen, and that is annoying. `inside` in `moveCamera` (`src/ui/battle/screen.ts`) keeps the picture on the map. Let the border come about to the middle of the screen. The land already goes on beyond the edge in the picture. Look at how far it goes, that no empty darkness shows, and that nobody can be sent out there.
