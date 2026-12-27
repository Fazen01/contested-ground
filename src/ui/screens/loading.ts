import type { Screen } from '../app.ts';
import { h } from '../parts/dom.ts';
import { SheetView } from '../parts/sheet.ts';
import type { BattlePlan } from '../game/run.ts';
import { clock } from '../game/words.ts';
import { scaleBar } from './menu.ts';
import { paintZones } from './quick.ts';
import './sheets.css';

/** Shown while the ground is built. It is the briefing, so the wait is used for reading. */
export function loadingScreen(plan: BattlePlan): Screen & { progress: (share: number) => void } {
  const { map, attacker, startHour } = plan.setup;
  const sheet = new SheetView(map, { scars: plan.setup.scars ?? map.before });
  sheet.marks = (ctx, v) => paintZones(ctx, v, map, { attack: attacker === plan.player });
  const bar = h('div.bar', { role: 'progressbar', 'aria-label': 'Building the ground' });
  const el = h('main.screen.paper.sheet-screen.loading', null,
    h('div.margin', null,
      h('p.head', { style: 'font-style:italic' }, clock(startHour)), h('h1.map-title', { style: 'font-size:3.6rem;margin:.4rem 0 1.4rem' }, plan.title),
      h('p', null, plan.briefing.ground), h('p', { style: 'margin-top:.9rem;font-weight:600' }, plan.briefing.goal),
      bar),
    h('figure.neat', null, sheet.el, h('figcaption', null, h('span', null, h('b', null, plan.title)), scaleBar(() => sheet.scale), h('span'))));
  return { el, mood: { hour: startHour, weather: plan.setup.weather, season: map.season }, dispose: () => sheet.dispose(), progress: (share) => { bar.classList.add('known'); bar.style.setProperty('--share', `${Math.round(share * 100)}%`); } };
}
