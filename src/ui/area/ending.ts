import type { CampaignState, Fallen, Vec2 } from '../../shared/index.ts';
import { audio } from '../../audio/index.ts';
import { campaign } from '../../campaign/index.ts';
import type { Screen } from '../app.ts';
import { ROLE_NAME, count, shortRank } from '../game/words.ts';
import { everyFrame, h } from '../parts/dom.ts';
import type { Child } from '../parts/dom.ts';
import { icon } from '../parts/icons.ts';
import { drawArea, drawFront, drawRegions, frontLines, loadArea, regionGrid } from './areaSheet.ts';
import { hasCamera } from '../parts/photo.ts';
import { openSoldier, photoOf, ribbons } from '../parts/soldier.ts';
import { fallenName, listOfNames, pretendTeam } from './fallen.ts';
import { dateOf, nationIn, seasonIn, whenIn } from './names.ts';
import { remembered, tellAgain } from './retell.ts';
import './ending.css';

/** The last page of a campaign: how the front moved, day by day, who is worth remembering, and the names of those who did not come home. */
export function endingScreen(state: CampaignState, leave: () => void): Screen {
  const def = campaign.campaigns[state.def]!;
  const me = state.player;
  const end = state.outcome!;
  const date = (day: number) => dateOf(def.startDate, day);
  const story = tellAgain(state, campaign.start(state.def, me, state.seed).holders);
  const grid = regionGrid(def);
  const fronts = [story[0]!.before, ...story.map((d) => d.after)].map((x) => frontLines(def, grid, x));

  // ---- the numbers
  const fallen = (state.fallen ?? []).filter((f) => f.side === me);
  const dead = fallen.filter((f) => f.how === 'dead');
  const captured = fallen.filter((f) => f.how === 'captured').length;
  const here = state.groups.filter((g) => g.side === me).flatMap((g) => g.teams.flatMap((t) => t.soldiers)).filter((m) => m.health === 'fit' || m.health === 'lightWound').length;
  const fights = story.flatMap((d) => d.fights);
  const won = fights.filter((f) => f.tone === 'good').length;
  const fact = (label: string, value: string | number) => h('div', null, h('dt', null, label), h('dd', null, value));
  const today = h('div.end-today.scroll');
  const [d1, m1] = date(1).split(' ');
  const [d2, m2] = date(story.length).split(' ');
  const margin = h('div.margin.end-margin', null,
    h('p.head', null, def.name), h('p.quiet', null, m1 === m2 ? `${d1} to ${d2} ${m2}` : `${date(1)} to ${date(story.length)}`), h('h1.map-title', null, end.title), h('p.lead', null, end.text), state.odds ? h('p.quiet', null, state.odds > 1 ? 'The odds were against us from the first day.' : 'The odds were for us from the first day.') : null,
    h('dl.end-facts', null, fact('Battles won', `${won} of ${fights.length}`), fact('Still with us', count(here, 'man', 'men')), fact('Carried back wounded', fallen.filter((f) => f.how === 'evacuated').length), captured ? fact('Captured', captured) : null, fact('Dead', dead.length),
      fact('Enemy losses in our battles', `about ${Math.round(fights.reduce((n, f) => n + f.theirs, 0) / 5) * 5}`)),
    today, h('div.actions', null, h('button.btn.big.main', { type: 'button', onclick: () => { audio.ui('page'); leave(); } }, 'Main menu')));

  // ---- the map, one day after the other
  const canvas = h<HTMLCanvasElement>('canvas.end-map');
  let at = 0;
  let running = true;
  const play = h('button.play', { type: 'button', onclick: () => { running = !running; if (running && at >= story.length) at = 0; audio.ui('click'); draw(); } });
  const days = story.map((d, i) => h('button.end-day', { type: 'button', tip: () => [h('b', null, date(d.day)), ...(d.fights.length ? d.fights.flatMap((f) => [h('br'), `${f.name}: ${f.word}`]) : [h('br'), 'No battle'])], onclick: () => { at = i + 1; running = false; audio.ui('click'); draw(); } },
    h('b', null, date(d.day).split(' ')[0]), h('span', null, d.fights.map((f) => h('i', { 'data-tone': f.tone })))));
  let shown = -1;
  const draw = () => {
    const i = Math.min(story.length - 1, Math.max(0, Math.ceil(at) - 1));
    play.replaceChildren(icon(running ? 'pause' : 'play'));
    play.setAttribute('aria-label', running ? 'Pause' : 'Play');
    if (i === shown) return;
    shown = i;
    days.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    const d = story[i]!;
    today.replaceChildren(h('h2.head', null, date(d.day)), ...(d.fights.length ? d.fights.map((f) => h('p', { 'data-tone': f.tone }, h('b', null, `${f.name}, ${f.word}. `), f.text, h('small', null, ` We lost ${f.ours}, they lost ${f.theirs}.`))) : [h('p.quiet', null, 'No battle on this day.')]));
  };
  let base: HTMLCanvasElement | null = null;
  let scale = 1;
  let dpr = 1;
  const layout = () => {
    const size = canvas.clientWidth;
    if (!size) return;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = canvas.height = Math.round(size * dpr);
    scale = size / 1000;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    void loadArea(def).then((area) => { base = drawArea(def, area, canvas.width, rem * dpr); });
  };
  const watch = new ResizeObserver(layout);
  watch.observe(canvas);
  const to = (p: Vec2): Vec2 => ({ x: p.x * scale, y: (1000 - p.y) * scale });
  const stop = everyFrame((dt) => {
    // A day takes a little more than a second, and a quiet one less.
    if (running) {
      const d = story[Math.min(story.length - 1, Math.floor(at))]!;
      at = Math.min(story.length, at + dt * (d.fights.length ? 0.75 : 1.6));
      if (at >= story.length) running = false;
      draw();
    }
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (base) ctx.drawImage(base, 0, 0); else { ctx.fillStyle = '#e4e3d4'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const i = Math.min(story.length - 1, Math.max(0, Math.ceil(at) - 1));
    const t = Math.min(1, Math.max(0, (at - i) * 1.6 - 0.3));
    const day = story[i]!;
    drawRegions(ctx, def, t > 0.5 ? day.after : day.before, me, to);
    // Where it began stays as a thin line, to see how far it is.
    ctx.save(); ctx.setLineDash([3, 7]); ctx.strokeStyle = 'rgb(32 38 31 / .6)'; ctx.lineWidth = 1.6;
    for (const l of fronts[0]!) { ctx.beginPath(); l.map(to).forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke(); }
    ctx.restore();
    drawFront(ctx, fronts[i]!.map((l) => l.map(to)), me, 1 - t);
    drawFront(ctx, fronts[i + 1]!.map((l) => l.map(to)), me, t);
    // The battles of the day, ringed with yellow.
    const seen = new Map<string, number>();
    for (const f of day.fights) {
      const r = def.regions.find((x) => x.id === f.region);
      if (!r) continue;
      const n = seen.get(f.region) ?? 0;
      seen.set(f.region, n + 1);
      const p = to(r.centre);
      ctx.beginPath();
      ctx.arc(p.x, p.y, (26 + n * 7) * Math.max(0.8, scale), 0, Math.PI * 2);
      ctx.strokeStyle = '#c98f00';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  });
  draw();

  // ---- the men
  const teams = state.groups.flatMap((g) => g.teams);
  const known = remembered(state).map(({ man, group, where }) => {
    const deeds = [...new Set(man.history.map((e) => e.text.replace(/\.$/, '')))].slice(-3).join('. ');
    const team = teams.find((t) => t.soldiers.includes(man)) ?? pretendTeam(man, nationIn(def, me));
    const lines: Child[] = [h('button.known-name', { type: 'button', onclick: () => openSoldier(el, { man, team, season: seasonIn(def), when: whenIn(def.startDate) }) }, h('b', null, `${shortRank(man.rank)} ${man.name}`), ribbons(man.medals)), h('small.quiet', null, `${ROLE_NAME[man.role]}, ${group}, ${man.age} years, from ${man.home}. ${count(man.battles, 'battle')}${where === 'hospital' ? '. In hospital' : ''}.`), h('p.hand', null, `${deeds}.`)];
    return hasCamera() ? h('article.with-photo', null, photoOf({ man, team, season: seasonIn(def) }, (p) => { p.parentElement?.classList.remove('with-photo'); p.remove(); }), h('div', null, lines)) : h('article', null, lines);
  });
  /** The dead by the place where they fell, in the order of the days. */
  const places = new Map<string, Fallen[]>();
  for (const f of dead) { const key = `${f.place}, ${date(f.day)}`; places.set(key, [...(places.get(key) ?? []), f]); }
  const right: HTMLElement = h('aside.end-men.scroll', null,
    known.length ? h('section.end-known', null, h('h2.head', null, 'Worth remembering'), known) : null,
    dead.length ? h('section.end-dead', null, h('h2.head', null, `The dead, ${dead.length}`), [...places].map(([where, men]) => h('p', null, h('em', null, where), listOfNames(men.map((f) => fallenName(state, f, () => el)))))) : h('section', null, h('h2.head', null, 'Everybody came home')));

  const el: HTMLElement = h('main.screen.paper.campaign-end', null, margin, h('figure.end-figure', null, h('div.end-frame', null, canvas), h('figcaption', null, play, h('div.end-days', null, days))), right);
  return { el, dispose: () => { stop(); watch.disconnect(); }, mood: { hour: 20.5, weather: 'clear', season: seasonIn(def) } };
}
