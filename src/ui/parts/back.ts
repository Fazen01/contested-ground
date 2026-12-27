import { hideTip } from './dom.ts';

/**
 * One step back, the same everywhere: Esc, the back button of the browser, the side button of a mouse. A page marks its own way back with
 * `data-back` on the button, and the last one on the page counts, because what was opened last lies on top. The battle and the area map
 * have several things to close one after the other and listen to Esc themselves.
 * `home` = the first page of the game is shown. Only from there does "back" leave the game, as everybody expects of a browser.
 */
export function stepsBack(home: () => boolean): void {
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Escape' || e.repeat || e.defaultPrevented) return;
    if (e.target instanceof HTMLTextAreaElement || (e.target instanceof HTMLInputElement && e.target.type !== 'range')) return;
    const way = [...document.querySelectorAll<HTMLElement>('[data-back]')].at(-1);
    if (!way) return;
    e.stopImmediatePropagation();
    hideTip();
    way.click();
  });
  // The browser leaves a page when there is nothing behind it. So there is always one more step of ours, and going back only takes that one.
  const waiting = () => (history.state as { game?: boolean } | null)?.game === true;
  const step = () => { if (!waiting()) history.pushState({ game: true }, ''); };
  for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, (e) => { if (e.isTrusted) step(); }, { capture: true });
  window.addEventListener('popstate', () => {
    if (waiting() || home()) return;
    step();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true }));
  });
}
