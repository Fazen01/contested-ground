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
/** A name that leads to the man, or only the name. That he was wounded says nothing here, so only what he got for something he did stands beside it. */
export const fallenName = (state: CampaignState, f: Fallen, on: () => HTMLElement): HTMLElement => {
  const about = aboutFallen(state, f);
  const text = [`${shortRank(f.rank)} ${f.name}`, ribbons(f.man?.medals?.filter((m) => m.id !== 'purpleHeart' && m.id !== 'woundBadge'))];
  return about ? h('button.fallen-name', { type: 'button', onclick: () => openSoldier(on(), about) }, text) : h('span.fallen-name', null, text);
};

/** Names in a row. A comma never stands at the beginning of a line. */
export const listOfNames = (all: HTMLElement[], after: (i: number) => string = () => ''): (HTMLElement | string)[] => all.flatMap((x, i) => [h('span.one-name', null, x, after(i), i < all.length - 1 ? ',' : '.'), ' ']);

/** The names, by the day and the place. No numbers beside them, and nothing to win. */
export function fallenPage(state: CampaignState, close: () => void): HTMLElement {
  const def = campaign.campaigns[state.def]!;
  const all = (state.fallen ?? []).filter((f) => f.side === state.player).sort((a, b) => a.day - b.day);
  /** Day by day, and within a day place by place. */
  const days = new Map<number, Map<string, Fallen[]>>();
  for (const f of all.filter((x) => x.how === 'dead')) {
    const places = days.get(f.day) ?? new Map<string, Fallen[]>();
    places.set(f.place, [...(places.get(f.place) ?? []), f]);
    days.set(f.day, places);
  }
  const others = all.filter((f) => f.how !== 'dead');
  const page: HTMLElement = h('div.veil', { onpointerdown: (e: Event) => { if (e.target === page) close(); } }, h('article.book.fallen.paper', { role: 'dialog', 'aria-label': 'The fallen' },
    h('header', null, h('h1.map-title', null, 'The fallen'), h('p.quiet', null, ''), h('button.btn', { type: 'button', onclick: close }, 'Close')),
    h('div.fallen-page.scroll', null,
      days.size ? [...days].map(([day, places]) => h('section.fallen-day', null, h('h2.head', null, dateOf(def.startDate, day)),
        h('div', null, [...places].map(([place, men]) => h('div', null, h('h3', null, place), men.map((f) => fallenName(state, f, () => page))))))) : h('p.lead', null, 'Nobody has fallen.'),
      others.length ? h('div.fallen-others', null, h('h2.head', null, `Lost to the company, but alive as far as we know: ${count(others.length, 'man', 'men')}`), h('p', null, listOfNames(others.map((f) => fallenName(state, f, () => page)), (i) => ` (${HOW_LOST[others[i]!.how].toLowerCase()})`))) : null)));
  return page;
}
