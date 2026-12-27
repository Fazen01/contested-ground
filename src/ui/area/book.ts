import type { Battlegroup, CampaignState, SoldierRecord } from '../../shared/index.ts';
import { audio } from '../../audio/index.ts';
import { campaign } from '../../campaign/index.ts';
import { sim } from '../../sim/index.ts';
import { h } from '../parts/dom.ts';
import { teamSymbol } from '../parts/icons.ts';
import { EXPERIENCE, ROLE_NAME, count, rankWord, shortName, shortRank, shortTeam, signOf, tellApart } from '../game/words.ts';
import { sortTeams } from '../game/forces.ts';
import { character } from '../game/people.ts';
import { plate, plateLength } from '../parts/plates.ts';
import { dateOf } from './names.ts';

/** Who has done most, from the lines in his book. Being hurt does not count as a deed, but having been there does. */
const weight = (m: SoldierRecord): number => m.history.length * 2 + m.battles + (m.health === 'fit' || m.health === 'lightWound' ? 1 : 0);

/** The company's book: every man of a battlegroup, what he has done in this campaign, and those who are gone. */
export function companyBook(state: CampaignState, g: Battlegroup, close: () => void): HTMLElement {
  const teams = sortTeams(g.teams, (t) => sim.templates[t.template]!);
  const men = teams.flatMap((t) => t.soldiers);
  tellApart(teams);
  const known = men.filter((m) => m.history.length).sort((a, b) => weight(b) - weight(a));
  const away = (state.hospital ?? []).filter((x) => x.group === g.id);
  // Men in hospital may come back, so they are not among those who will not.
  const gone = (state.fallen ?? []).filter((f) => f.side === g.side && f.group === g.name && !(f.how === 'evacuated' && away.some((x) => x.soldier.name === f.name)));
  const { startDate } = campaign.campaigns[state.def]!;
  /** The rules write the day of the campaign as a number. */
  const when = (day: string, place: string) => [/^\d+$/.test(day) ? dateOf(startDate, Number(day)) : day, place].filter(Boolean).join(', ');
  const page = h('div.book-page');
  let shown: SoldierRecord | undefined = known[0] ?? men[0];

  const about = (m: SoldierRecord): HTMLElement => h('section.one-man', null,
    h('h2.map-title', null, m.name), h('p.quiet', null, `${rankWord(m.rank)}, ${ROLE_NAME[m.role].toLowerCase()}. ${m.age} years, from ${m.home}.`),
    h('p', null, `${EXPERIENCE[m.experience]}, ${m.battles ? count(m.battles, 'battle') : 'no battle yet'}${m.health === 'lightWound' ? '. Lightly wounded, but still here' : ''}.`),
    h('p.hand.about', null, character(m)),
    sim.weapons[m.weapon] ? h('figure', { style: `--len:${plateLength(m.weapon)}` }, plate(m.weapon), h('figcaption', null, sim.weapons[m.weapon]!.name)) : null,
    m.history.length ? h('ol', null, m.history.map((e) => h('li', null, h('b', null, when(e.day, e.place)), h('span.hand', null, e.text)))) : null);
  const draw = () => {
    page.replaceChildren(
      h('div.book-list.scroll', null, teams.map((t) => {
        const d = sim.templates[t.template]!;
        return h('section', null, h('h3', null, teamSymbol(signOf(t)), h('b', null, shortTeam(d.name)), ' ', shortName(t.soldiers[0]?.name ?? '')),
          h('ul', null, t.soldiers.map((m) => h('li', null, h('button', { type: 'button', 'aria-pressed': String(m === shown), 'data-gone': ['fit', 'lightWound'].includes(m.health) ? undefined : '', onclick: () => { shown = m; audio.ui('click'); draw(); } },
            h('span', null, `${shortRank(m.rank)} ${m.name}`), h('i', null, m.history.length ? '•'.repeat(Math.min(5, m.history.length)) : ''))))));
      })),
      h('div.book-right.scroll', null, shown ? about(shown) : null,
        away.length ? h('section', null, h('h2.head', null, `In hospital, ${away.length}`), h('p', null, away.map((x) => `${shortRank(x.soldier.rank)} ${x.soldier.name}`).join(', '), '.')) : null,
        gone.length ? h('section', null, h('h2.head', null, `Not coming back, ${gone.length}`), h('ul.gone', null, gone.map((f) => h('li', null, h('b', null, `${shortRank(f.rank)} ${f.name}`), h('span', null, `${f.how === 'dead' ? 'killed' : f.how === 'captured' ? 'captured' : 'sent home'}, ${f.place}`))))) : null));
  };
  draw();
  return h('div.veil', { onpointerdown: (e: Event) => { if (e.target === e.currentTarget) close(); } }, h('article.book.paper', { role: 'dialog', 'aria-label': g.name },
    h('header', null, h('h1.map-title', null, g.name), h('p.quiet', null, g.story ?? ''), h('button.btn', { type: 'button', onclick: close }, 'Close the book')), page));
}
