import type { CampaignState, Medal, SoldierRecord, TeamRecord } from '../../shared/index.ts';
import { audio } from '../../audio/index.ts';
import { campaign } from '../../campaign/index.ts';
import type { Screen } from '../app.ts';
import { rankWord } from '../game/words.ts';
import { h } from '../parts/dom.ts';
import { medal, medalName, medalWhy } from '../parts/medals.ts';
import { openSoldier, photoOf } from '../parts/soldier.ts';
import { pretendTeam } from './fallen.ts';
import { dateOf, nationIn, seasonIn, whenIn } from './names.ts';

/** Something that arrived with the post: a medal for one man, or a new rank. */
export interface Honour { man: SoldierRecord; team: TeamRecord; group: string; medal?: Medal; rank?: { from: string; to: string }; dead: boolean }

/** Every man of the player's side, wherever he is now. */
function everybody(state: CampaignState): Map<string, { man: SoldierRecord; team?: TeamRecord; group: string; dead: boolean }> {
  const all = new Map<string, { man: SoldierRecord; team?: TeamRecord; group: string; dead: boolean }>();
  for (const f of state.fallen ?? []) if (f.side === state.player && f.man) all.set(f.man.id, { man: f.man, group: f.group, dead: f.how === 'dead' });
  for (const x of state.hospital ?? []) { const g = state.groups.find((q) => q.id === x.group); if (g?.side === state.player) all.set(x.soldier.id, { man: x.soldier, group: g.name, dead: false }); }
  for (const g of state.groups) if (g.side === state.player) for (const team of g.teams) for (const man of team.soldiers) all.set(man.id, { man, team, group: g.name, dead: man.health === 'dead' });
  return all;
}
/** What has come between two moments of a campaign. The dead first: theirs cannot wait. */
export function newHonours(before: CampaignState, now: CampaignState): Honour[] {
  const old = everybody(before);
  const out: Honour[] = [];
  for (const [id, x] of everybody(now)) {
    const was = old.get(id)?.man;
    const team = x.team ?? pretendTeam(x.man, nationIn(campaign.campaigns[now.def]!, now.player));
    const base = { man: x.man, team, group: x.group, dead: x.dead };
    for (const m of (x.man.medals ?? []).slice(was?.medals?.length ?? 0)) out.push({ ...base, medal: m });
    if (was && was.rank !== x.man.rank && !x.dead) out.push({ ...base, rank: { from: was.rank, to: x.man.rank } });
  }
  return out.sort((a, b) => Number(Boolean(b.medal)) - Number(Boolean(a.medal)) || Number(b.dead) - Number(a.dead));
}

/** A quiet page, one man at a time. New ranks come last, all on one sheet. */
export function honoursScreen(state: CampaignState, list: Honour[], done: () => void): Screen {
  const def = campaign.campaigns[state.def]!;
  const season = seasonIn(def);
  const when = whenIn(def.startDate);
  const medals = list.filter((x) => x.medal);
  const ranks = list.filter((x) => x.rank);
  const pages = medals.length + (ranks.length ? 1 : 0);
  let at = 0;
  const sheet = h('article.honour-sheet.paper');
  const el = h('main.screen.table.honours', null, sheet);
  const his = (x: Honour) => openSoldier(el, { man: x.man, team: x.team, season, when });
  const next = () => { audio.ui('page'); if (++at < pages) draw(); else done(); };
  const foot = (x?: Honour) => h('footer', null, x ? h('button.btn', { type: 'button', onclick: () => his(x) }, 'His page') : null, pages > 1 ? h('span.quiet', null, `${at + 1} of ${pages}`) : null,
    h('button.btn.main.big', { type: 'button', onclick: next }, at + 1 < pages ? 'The next' : 'Back to the map'));
  const draw = (): void => {
    const x = medals[at];
    const day = h('p.head.honour-day', null, dateOf(def.startDate, state.day));
    if (x?.medal) {
      const m = x.medal;
      audio.ui('stamp');
      sheet.replaceChildren(day, h('div.honour-one', null, photoOf({ man: x.man, team: x.team, season }),
        h('div', null, h('h1.map-title', null, x.man.name), h('p', null, `${rankWord(x.man.rank)}, ${x.group}. ${x.man.age} years, from ${x.man.home}.`), h('h2.honour-name', { tip: medalWhy(m.id) }, medalName(m.id)), h('p.citation', null, m.text),
          x.dead ? h('p.honour-dead', null, `He did not live to see it. It goes to his family in ${x.man.home}.`) : null),
        h('span.hangs', null, medal(m.id))), foot(x));
      return;
    }
    sheet.replaceChildren(day, h('h1.map-title', null, ranks.length === 1 ? 'A new rank' : 'New ranks'),
      h('ul.new-ranks', null, ranks.map((r) => h('li', null, h('button', { type: 'button', onclick: () => his(r) }, h('b', null, r.man.name), h('span', null, `${rankWord(r.rank!.from)}, now `, h('b', null, rankWord(r.rank!.to))), h('span.quiet', null, r.group))))), foot());
  };
  draw();
  return { el, mood: { hour: { morning: 6.5, afternoon: 15, night: 23 }[state.phase], weather: state.weather, season } };
}
