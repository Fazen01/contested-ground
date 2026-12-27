/** The whole screen for the game. There the keys Esc and Ctrl+W can belong to the game too, where the browser allows it. */
type Keys = { keyboard?: { lock?: (codes: string[]) => Promise<void>; unlock?: () => void } };

export const canFill = (): boolean => Boolean(document.fullscreenEnabled);
export const isFull = (): boolean => Boolean(document.fullscreenElement);
export async function fill(on: boolean): Promise<void> {
  if (on === isFull()) return;
  try {
    if (on) {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await (navigator as Keys).keyboard?.lock?.(['Escape', 'KeyW']);
    } else await document.exitFullscreen();
  } catch { /* The browser said no. The game goes on in its window. */ }
}
