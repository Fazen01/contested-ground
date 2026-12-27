import type { Screen } from '../app.ts';
import { h } from '../parts/dom.ts';
import { SheetView } from '../parts/sheet.ts';
import type { BattlePlan } from '../game/run.ts';
import { clock } from '../game/words.ts';
import { scaleBar } from './menu.ts';
import { paintZones } from './quick.ts';
import './sheets.css';

/** Shown while the ground is built. It is the briefing, so the wait is used for reading. */
export function loadingScreen(plan: BattlePlan): Screen & { progress: (share: number, doing?: string) => void } {
  const { map, attacker, startHour } = plan.setup;
  const sheet = new SheetView(map, { scars: plan.setup.scars ?? map.before });
  sheet.marks = (ctx, v) => paintZones(ctx, v, map, { attack: attacker === plan.player });
  const bar = h('div.bar', { role: 'progressbar', 'aria-label': 'Building the ground' });
  // Only when it takes long, and that is nearly always the first time.
  const wait = h('p.first-time.quiet', { role: 'status' });
  const slow = setTimeout(() => { wait.textContent = 'The first time this takes longer, because the graphics card has to get to know the ground. After that it is a matter of seconds.'; }, 6000);
  const el = h('main.screen.paper.sheet-screen.loading', null,
    h('div.margin', null,
      h('p.head', { style: 'font-style:italic' }, clock(startHour)), h('h1.map-title', { style: 'font-size:3.6rem;margin:.4rem 0 1.4rem' }, plan.title),
      h('p', null, plan.briefing.ground), h('p', { style: 'margin-top:.9rem;font-weight:600' }, plan.briefing.goal),
      bar, wait),
    h('figure.neat', null, sheet.el, h('figcaption', null, h('span', null, h('b', null, plan.title)), scaleBar(() => sheet.scale), h('span'))));
  return { el, mood: { hour: startHour, weather: plan.setup.weather, season: map.season }, dispose: () => { clearTimeout(slow); sheet.dispose(); }, progress: (share, doing) => {
    bar.classList.add('known');
    // The last piece belongs to the first picture, during which nothing on this page can move.
    bar.style.setProperty('--share', `${Math.round(share * 93)}%`);
    if (doing) { clearTimeout(slow); wait.textContent = doing; }
  } };
}
