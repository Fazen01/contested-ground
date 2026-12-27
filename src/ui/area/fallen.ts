import type { CampaignState, Fallen, Nation, SoldierRecord, TeamRecord } from '../../shared/index.ts';
import { campaign } from '../../campaign/index.ts';
import { count, shortRank } from '../game/words.ts';
import { h } from '../parts/dom.ts';
import type { AboutMan } from '../parts/soldier.ts';
import { openSoldier, ribbons } from '../parts/soldier.ts';
import { dateOf, nationIn, seasonIn, whenIn } from './names.ts';

const RIFLES: Record<Nation, string> = { us: 'usRifle', de: 'deGrenadier', su: 'suRifle' };
/** A man whose team is not known any more still wears the uniform of his army on his photograph. */
export const pretendTeam = (man: SoldierRecord, nation: Nation): TeamRecord => ({ id: `alone-${man.id}`, template: RIFLES[nation], soldiers: [man], ammo: {}, fatigue: 0, cohesion: 0.5 });
export const HOW_LOST = { dead: 'Killed', captured: 'Captured', evacuated: 'Sent home wounded' } as const;

/** What is known about one of them. Undefined for old saved games, which only kept the name. */
export function aboutFallen(state: CampaignState, f: Fallen): AboutMan | undefined {
  const def = campaign.campaigns[state.def]!;
  return f.man && { man: f.man, team: pretendTeam(f.man, nationIn(def, f.side)), season: seasonIn(def), when: whenIn(def.startDate), end: `${HOW_LOST[f.how]} on ${dateOf(def.startDate, f.day)} at ${f.place}` };
}
/** A name that leads to the man, or only the name. */
export const fallenName = (state: CampaignState, f: Fallen, on: () => HTMLElement): HTMLElement => {
  const about = aboutFallen(state, f);
  const text = [`${shortRank(f.rank)} ${f.name}`, ribbons(f.man?.medals)];
  return about ? h('button.fallen-name', { type: 'button', onclick: () => openSoldier(on(), about) }, text) : h('span.fallen-name', null, text);
};

/** The names, by the day and the place. No numbers beside them, and nothing to win. */
export function fallenPage(state: CampaignState, close: () => void): HTMLElement {
  const def = campaign.campaigns[state.def]!;
  const all = (state.fallen ?? []).filter((f) => f.side === state.player).sort((a, b) => a.day - b.day);
  const by = new Map<string, Fallen[]>();
  for (const f of all.filter((x) => x.how === 'dead')) { const key = `${dateOf(def.startDate, f.day)}, ${f.place}`; by.set(key, [...(by.get(key) ?? []), f]); }
  const others = all.filter((f) => f.how !== 'dead');
  const page: HTMLElement = h('div.veil', { onpointerdown: (e: Event) => { if (e.target === page) close(); } }, h('article.book.fallen.paper', { role: 'dialog', 'aria-label': 'The fallen' },
    h('header', null, h('h1.map-title', null, 'The fallen'), h('p.quiet', null, ''), h('button.btn', { type: 'button', onclick: close }, 'Close')),
    h('div.fallen-page.scroll', null,
      by.size ? h('div.fallen-days', null, [...by].map(([where, men]) => h('section', null, h('h2.head', null, where), men.map((f) => fallenName(state, f, () => page))))) : h('p.lead', null, 'Nobody has fallen.'),
      others.length ? h('div.fallen-others', null, h('h2.head', null, `Lost to the company, but alive as far as we know: ${count(others.length, 'man', 'men')}`), h('p', null, others.map((f, i) => [i ? ', ' : '', fallenName(state, f, () => page), ` (${HOW_LOST[f.how].toLowerCase()})`]), '.')) : null)));
  return page;
}
