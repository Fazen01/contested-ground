import type { BattleMap, Medal, SoldierRecord, TeamRecord } from '../../shared/index.ts';
import { audio } from '../../audio/index.ts';
import { sim } from '../../sim/index.ts';
import { character } from '../game/people.ts';
import { EXPERIENCE, ROLE_NAME, count, rankWord, shortTeam, times } from '../game/words.ts';
import { h, hideTip } from './dom.ts';
import { medal, medalName, medalWhy, ribbon } from './medals.ts';
import { photograph } from './photo.ts';
import './soldier.css';

export interface AboutMan {
  man: SoldierRecord;
  /** His team, for the photograph and the line under his name. */
  team?: TeamRecord | undefined;
  season: BattleMap['season'];
  /** The rules write the day of a campaign as a number. */
  when?: (day: string, place: string) => string;
  /** How he ended, when he will not come back: "Killed on 11 July at Hill 192". */
  end?: string | undefined;
}
const plainWhen = (day: string, place: string): string => [/^\d+$/.test(day) ? `Day ${day}` : day, place].filter(Boolean).join(', ');
const full = (text: string): string => `${text.charAt(0).toUpperCase()}${text.slice(1).replace(/\.$/, '')}.`;
export function ribbons(medals: Medal[] | undefined): HTMLElement | null {
  if (!medals?.length) return null;
  // The same one twice is worn as one ribbon.
  const ids = [...new Set(medals.map((m) => m.id))];
  return h('span.ribbons', null, ids.map((id) => { const n = medals.filter((m) => m.id === id).length; return h('span', { tip: `${medalName(id)}${n > 1 ? `, ${times(n)}` : ''}` }, ribbon(id, n)); }));
}

/** His photograph. Until it is there, and where there is none: an outline, as on a form nobody has filled in yet. `none` is told that there will not be one. */
export function photoOf(o: Pick<AboutMan, 'man' | 'team' | 'season'>, none?: (frame: HTMLElement) => void): HTMLElement {
  const photo = h('div.photo', null, h('span.no-photo', null, 'Photograph'));
  if (o.team) void photograph(o.man, o.team, o.season).then((print) => {
    if (!print) { none?.(photo); return; }
    const copy = h<HTMLCanvasElement>('canvas');
    copy.width = print.width;
    copy.height = print.height;
    copy.getContext('2d')!.drawImage(print, 0, 0);
    copy.setAttribute('role', 'img');
    copy.setAttribute('aria-label', `Photograph of ${o.man.name}`);
    photo.replaceChildren(copy);
  });
  return photo;
}

/** Everything about one man on a page: his photograph, who he is, what he was given and why, and his days. */
export function soldierPage(o: AboutMan): HTMLElement {
  const { man } = o;
  const when = o.when ?? plainWhen;
  const photo = photoOf(o);
  const def = o.team && sim.templates[o.team.template];
  const facts: [string, string][] = [['Rank', rankWord(man.rank)], ['Role', `${ROLE_NAME[man.role]}${def ? `, ${shortTeam(def.name)}` : ''}`], ['Age', String(man.age)], ['Home', man.home], ['Weapon', sim.weapons[man.weapon]?.name ?? ''],
    ['Has seen', man.battles ? count(man.battles, 'battle') : 'No battle yet'], ['Counts as', EXPERIENCE[man.experience]]];
  const told = new Set((man.deeds ?? []).map((d) => d.text));
  /** One line for each day and place, whatever happened there. */
  const days = new Map<string, string[]>();
  for (const e of [...man.history, ...(man.deeds ?? []).filter((d) => !man.history.some((x) => x.text.includes(d.text)))]) {
    const key = when(e.day, e.place);
    const line = full(e.text);
    const list = days.get(key) ?? [];
    if (!list.includes(line)) list.push(line);
    days.set(key, list);
  }
  return h('article.soldier', { 'data-end': o.end ? '' : undefined },
    h('div.soldier-left', null, photo, ribbons(man.medals), h('dl', null, facts.filter(([, v]) => v).map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v))))),
    h('div.soldier-right', null,
      h('h1.map-title', null, man.name), o.end ? h('p.his-end', null, `${o.end}.`) : man.health === 'lightWound' ? h('p.quiet', null, 'Lightly wounded, and still with his team.') : man.health === 'evacuated' ? h('p.quiet', null, 'In hospital.') : null,
      h('p.hand', null, character(man)),
      man.medals?.length ? h('section.his-medals', null, man.medals.map((m) => h('div', null, h('span.hangs', null, medal(m.id)), h('div', null, h('h3', { tip: medalWhy(m.id) }, medalName(m.id)), h('p.quiet', null, when(m.day, m.place)), h('p.citation', null, m.text))))) : null,
      days.size ? h('section.his-days', null, h('h2.head', null, 'His days'), h('ol', null, [...days].map(([day, lines]) => h('li', { 'data-deed': lines.some((l) => [...told].some((t) => l === full(t))) ? '' : undefined }, day ? h('b', null, day) : null, h('span', null, lines.join(' '))))))
        : h('p.quiet.nothing-yet', null, man.battles ? 'Nothing has been written down about him yet. That is not the worst that can be said of a soldier.' : 'His book is still empty.')));
}

/** The page on top of whatever is open. A click beside it, or Esc, closes it. */
export function openSoldier(on: HTMLElement, o: AboutMan, closed: () => void = () => undefined): () => void {
  hideTip();
  audio.ui('page');
  const close = () => {
    if (!veil.isConnected) return;
    window.removeEventListener('keydown', key, true);
    veil.remove();
    audio.ui('page');
    closed();
  };
  const key = (e: KeyboardEvent) => { if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  const veil = h('div.veil.soldier-veil', { onpointerdown: (e: Event) => { if (e.target === veil) close(); } },
    h('div.soldier-sheet.paper.scroll', { role: 'dialog', 'aria-label': o.man.name }, soldierPage(o), h('button.btn', { type: 'button', onclick: close }, 'Close')));
  window.addEventListener('keydown', key, true);
  on.append(veil);
  return close;
}
