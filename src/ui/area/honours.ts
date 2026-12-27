import type { CampaignState, Honour, SoldierRecord, TeamRecord } from '../../shared/index.ts';
import { audio } from '../../audio/index.ts';
import { campaign } from '../../campaign/index.ts';
import type { Screen } from '../app.ts';
import { rankWord } from '../game/words.ts';
import { h } from '../parts/dom.ts';
import { medal, medalName, medalWhy } from '../parts/medals.ts';
import { openSoldier, photoOf } from '../parts/soldier.ts';
import { pretendTeam } from './fallen.ts';
import { dateOf, nationIn, seasonIn, whenIn } from './names.ts';

/** Something that arrived with the post: a medal for bravery, or a new rank. `man` is missing when he has gone home and only his name is left. */
export interface Arrived { of: Honour; man?: SoldierRecord; team?: TeamRecord }

/** Every man of the player's side, wherever he is now. */
function everybody(state: CampaignState): Map<string, { man: SoldierRecord; team?: TeamRecord }> {
  const all = new Map<string, { man: SoldierRecord; team?: TeamRecord }>();
  for (const f of state.fallen ?? []) if (f.side === state.player && f.man) all.set(f.man.id, { man: f.man });
  for (const x of state.hospital ?? []) all.set(x.soldier.id, { man: x.soldier });
  for (const g of state.groups) if (g.side === state.player) for (const team of g.teams) for (const man of team.soldiers) all.set(man.id, { man, team });
  return all;
}
const nameOf = (x: Honour): string => `${x.soldier} ${x.day} ${x.medal?.id ?? x.promoted}`;
/** What has been given between two moments of a campaign. Medals for wounds are too many to be told one by one: they are on the men's own pages. The dead come first, theirs cannot wait. */
export function newHonours(before: CampaignState, now: CampaignState): Arrived[] {
  const old = new Set((before.honours ?? []).filter((x) => x.given).map(nameOf));
  const news = (now.honours ?? []).filter((x) => x.given && x.side === now.player && (x.medal || x.promoted) && !old.has(nameOf(x)));
  if (!news.length) return [];
  const men = everybody(now);
  const nation = nationIn(campaign.campaigns[now.def]!, now.player);
  return news.map((of): Arrived => { const x = men.get(of.soldier); return { of, ...(x && { man: x.man, team: x.team ?? pretendTeam(x.man, nation) }) }; })
    .sort((a, b) => Number(Boolean(b.of.medal)) - Number(Boolean(a.of.medal)) || Number(Boolean(b.of.posthumous)) - Number(Boolean(a.of.posthumous)));
}

/** A quiet page, one man at a time. New ranks come last, all on one sheet. */
export function honoursScreen(state: CampaignState, list: Arrived[], done: () => void): Screen {
  const def = campaign.campaigns[state.def]!;
  const season = seasonIn(def);
  const when = whenIn(def.startDate);
  const medals = list.filter((x) => x.of.medal);
  const ranks = list.filter((x) => !x.of.medal);
  const pages = medals.length + (ranks.length ? 1 : 0);
  let at = 0;
  const sheet = h('article.honour-sheet.paper');
  const el = h('main.screen.table.honours', null, sheet);
  const his = (x: Arrived) => { if (x.man) openSoldier(el, { man: x.man, team: x.team, season, when }); };
  const next = () => { audio.ui('page'); if (++at < pages) draw(); else done(); };
  const foot = (x?: Arrived) => h('footer', null, x?.man ? h('button.btn', { type: 'button', onclick: () => his(x) }, 'His page') : null, pages > 1 ? h('span.quiet', null, `${at + 1} of ${pages}`) : null,
    h('button.btn.main.big', { type: 'button', onclick: next }, at + 1 < pages ? 'The next' : state.outcome ? 'How it ended' : 'Back to the map'));
  const draw = (): void => {
    const x = medals[at];
    const day = h('p.head.honour-day', null, dateOf(def.startDate, state.day));
    if (x?.of.medal) {
      const { of, man } = x;
      const m = x.of.medal;
      audio.ui('stamp');
      sheet.replaceChildren(day, h('div.honour-one', null, man ? photoOf({ man, team: x.team, season }) : h('span'),
        h('div', null, h('h1.map-title', null, of.name), h('p', null, [`${rankWord(of.rank)}, ${of.group}.`, man && `${man.age} years, from ${man.home}.`].filter(Boolean).join(' ')),
          h('h2.honour-name', { tip: medalWhy(m.id) }, medalName(m.id)), h('p.citation', null, m.text),
          of.posthumous ? h('p.honour-dead', null, `He did not live to see it.${man ? ` It goes to his family in ${man.home}.` : ''}`) : null),
        h('span.hangs', null, medal(m.id))), foot(x));
      return;
    }
    sheet.replaceChildren(day, h('h1.map-title', null, ranks.length === 1 ? 'A new rank' : 'New ranks'),
      h('ul.new-ranks', null, ranks.map((r) => h('li', null, h('button', { type: 'button', disabled: !r.man, onclick: () => his(r) }, h('b', null, r.of.name), h('span', null, `${rankWord(r.of.rank)}, now `, h('b', null, rankWord(r.of.promoted!))), h('span.quiet', null, r.of.group))))), foot());
  };
  draw();
  return { el, mood: { hour: { morning: 6.5, afternoon: 15, night: 23 }[state.phase], weather: state.weather, season } };
}
