import type { CampaignState, Side, SupportAsset, Vec2 } from '../../shared/index.ts';
import { audio } from '../../audio/index.ts';
import { campaign, corridorOf, goalsOf } from '../../campaign/index.ts';
import type { Screen } from '../app.ts';
import { fetchMaps } from '../game/mapThreads.ts';
import { PEOPLE, SUPPORT_NAME, count, times } from '../game/words.ts';
import { choice, h } from '../parts/dom.ts';
import { drawArea, drawFront, drawMarker, drawNames, drawRegions, drawWayOut, frontLines, groupSpots, loadArea, markerRem, regionGrid } from './areaSheet.ts';
import { wayOut } from './ground.ts';
import { dateOf, nationIn, seasonIn, shortGroup } from './names.ts';
import './campaign.css';

/** Batteries of one kind are one entry. */
function onCall(list: SupportAsset[]): string {
  const by = new Map<string, number>();
  for (const a of list) by.set(SUPPORT_NAME[a.kind], (by.get(SUPPORT_NAME[a.kind]) ?? 0) + a.missions);
  return [...by].map(([name, n], i) => `${i ? name.toLowerCase() : name} ${times(n)}`).join(', ');
}
type Odds = 0.8 | 1 | 1.25;
const ODDS: { id: Odds; label: string; note: string }[] = [
  { id: 0.8, label: 'For us', note: 'They have fewer teams, fewer shells and fewer men to replace the fallen.' },
  { id: 1, label: 'Even', note: 'Both sides as strong as this campaign wants them.' },
  { id: 1.25, label: 'Against us', note: 'They have more teams, more shells, and more men to come.' },
];
/** Shown while the maps of a saved campaign are built. */
export function unfoldingScreen(id: string): Screen & { progress: (n: number, of: number) => void } {
  const bar = h('i.share');
  const text = h('p.quiet');
  const el = h('main.screen.table.unfolding', null, h('section', null, h('h1.map-title', null, campaign.campaigns[id]!.name), text, h('span.track', null, bar)));
  return { el, progress: (n, of) => { text.textContent = `Unfolding the maps, ${n} of ${of}`; bar.style.width = `${(n / Math.max(1, of)) * 100}%`; } };
}
/** The battle maps of a campaign, by the names the map builder knows. */
export const mapsOf = (id: string): string[] => campaign.campaigns[id]!.regions.map((r) => r.battleMap).filter(Boolean);

/** The first page of a campaign: what it is about, which side to lead, and the front on the first morning. The same map stands in the same place afterwards. */
export function introScreen(id: string, o: { back: () => void; begin: (state: CampaignState) => void; old?: { about: string; goOn: () => void } }): Screen {
  const def = campaign.campaigns[id]!;
  const goals = goalsOf(id);
  const seed = Math.floor(Math.random() * 1e9);
  /** How strong the other side is. Our own men are the same with all three. */
  let odds: Odds = 1;
  const morning = () => ({ allied: campaign.start(id, 'allied', seed, odds), axis: campaign.start(id, 'axis', seed, odds) });
  let day = morning();
  let side: Side = 'allied';
  let ready = false;
  let asked = false;
  let gone = false;

  // ---- the ground is built while the player reads
  const bar = h('i.share');
  const wait = h('p.small.quiet.ground-ready', null, h('span'), h('span.track', null, bar));
  const go = h<HTMLButtonElement>('button.btn.big.main', { type: 'button', onclick: () => { asked = true; audio.ui('stamp'); if (ready) o.begin(day[side]); else { go.disabled = true; go.textContent = 'Unfolding the maps'; } } }, 'Begin');
  void fetchMaps(mapsOf(id), (n, of) => {
    bar.style.width = `${(n / Math.max(1, of)) * 100}%`;
    wait.firstElementChild!.textContent = n < of ? `Unfolding the maps, ${n} of ${of}` : '';
    wait.classList.toggle('done', n >= of);
  }).catch(() => undefined).then(() => { ready = true; if (asked && !gone) o.begin(day[side]); });

  const canvas = h<HTMLCanvasElement>('canvas.area-map');
  const right = h('aside.region-page.scroll');
  const choices = (['allied', 'axis'] as const).map((s) => h('button.side-choice', { type: 'button', onclick: () => { side = s; audio.ui('page'); draw(); } }, h('b', null, `Lead the ${PEOPLE[nationIn(def, s)].many}`), h('span', null, goals.text[s])));
  const note = h('p.small.quiet', null, ODDS.find((x) => x.id === odds)!.note);
  const strength = h('section.the-odds', null, h('span', null, 'The odds'), choice(ODDS, odds, (v) => { odds = v; day = morning(); note.textContent = ODDS.find((x) => x.id === v)!.note; audio.ui('click'); draw(); }), note);
  const left = h('div.margin.orders-page', null,
    h('header', null, h('p.head', null, `${def.days} days, ${def.regions.filter((r) => !r.base).length} places to fight for`), h('h1.map-title', null, def.name)),
    h('div.middle.scroll', null, def.intro.split('\n').filter(Boolean).map((t) => h('p.lead', null, t)), h('div.side-choices', { role: 'group', 'aria-label': 'Which side to lead' }, choices), strength),
    o.old ? h('div.under-way', null, h('p', null, h('b', null, 'You are in the middle of it. '), o.old.about, ' If you begin again, this one is replaced.'), h('button.btn', { type: 'button', onclick: () => { audio.ui('page'); o.old!.goOn(); } }, 'Go on with it')) : null,
    wait, h('div.actions', null, h('button.btn.big', { type: 'button', 'data-back': '', tip: 'Esc', onclick: () => { audio.ui('page'); o.back(); } }, 'Back'), go));
  const el = h('main.screen.paper.campaign-screen.first-page', null, left, h('figure.neat', null, canvas), right);

  const grid = regionGrid(def);
  let base: HTMLCanvasElement | null = null;
  const layout = () => {
    const size = canvas.clientWidth;
    if (!size) return;
    canvas.width = canvas.height = Math.round(size * Math.min(devicePixelRatio || 1, 2));
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    void loadArea(def).then((area) => { base = drawArea(def, area, canvas.width, rem * (canvas.width / size)); paint(); });
    paint();
  };
  const watch = new ResizeObserver(layout);
  watch.observe(canvas);
  function paint(): void {
    const size = canvas.clientWidth;
    if (gone || !size) return;
    const ctx = canvas.getContext('2d')!;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const at = (p: Vec2): Vec2 => ({ x: (p.x / 1000) * size, y: ((1000 - p.y) / 1000) * size });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (base) ctx.drawImage(base, 0, 0); else { ctx.fillStyle = '#e4e3d4'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    ctx.setTransform(canvas.width / size, 0, 0, canvas.width / size, 0, 0);
    const s = day[side];
    drawRegions(ctx, def, s.holders, side, at);
    drawFront(ctx, frontLines(def, grid, s.holders).map((l) => l.map(at)), side, 1);
    const ends = corridorOf(id);
    if (ends) drawWayOut(ctx, def, wayOut(def, s.holders, ends), (x) => s.holders[x] === side, at, rem);
    const taken = drawNames(ctx, def, ends ? [] : goals.regions, at, rem);
    for (const [g, p] of groupSpots(def, s)) {
      const group = s.groups.find((x) => x.id === g)!;
      drawMarker(ctx, at(p), { mine: group.side === side, name: shortGroup(group.name), rem: markerRem(rem, size), alpha: group.side === side ? 1 : 0.6, taken });
    }
  }
  function draw(): void {
    choices.forEach((b, i) => b.setAttribute('aria-pressed', String((i === 0) === (side === 'allied'))));
    const s = day[side];
    const own = s.groups.filter((g) => g.side === side);
    const coming = (s.coming ?? []).filter((c) => c.group.side === side).sort((a, b) => a.day - b.day);
    right.replaceChildren(
      h('section.who-you-lead', null, h('h3', null, 'Who you lead'), own.map((g) => h('article', null, h('b', null, g.name), h('span', null, g.story ?? ''), h('small.quiet', null, count(g.teams.reduce((n, t) => n + t.soldiers.length, 0), 'man', 'men'), ` in ${count(g.teams.length, 'team')}`)))),
      ...(coming.length ? [h('section', null, h('h3', null, 'On their way'), coming.map((c) => h('p', null, h('b', null, c.group.name), `, ${dateOf(def.startDate, c.day)}`)))] : []),
      ...(s.support[side].length ? [h('section', null, h('h3', null, 'On call'), h('p', null, onCall(s.support[side]), '.'))] : []));
    paint();
  }
  draw();
  void document.fonts.ready.then(paint);
  return { el, dispose: () => { gone = true; watch.disconnect(); }, mood: { hour: 5.2, weather: 'overcast', season: seasonIn(def) } };
}
