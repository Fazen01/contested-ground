import { expected, staffArrow } from '../game/expected.ts';
import type { Expected } from '../game/expected.ts';
import type { BattleMap, Nation, Weather } from '../../shared/index.ts';
import { startZones } from '../../shared/index.ts';
import { mapgen } from '../../mapgen/index.ts';
import { audio } from '../../audio/index.ts';
import type { Screen } from '../app.ts';
import { choice, h } from '../parts/dom.ts';
import type { Child } from '../parts/dom.ts';
import { SheetView } from '../parts/sheet.ts';
import { SIZES } from '../game/forces.ts';
import { armourAt, nationOn, placeText } from '../game/places.ts';
import type { QuickChoice } from '../game/quick.ts';
import { foughtAt } from '../game/record.ts';
import { PEOPLE, WEATHER, count, times } from '../game/words.ts';
import { scaleBar } from './menu.ts';
import './sheets.css';

const HOURS = [{ id: 3.5, label: 'Night' }, { id: 4.75, label: 'First light' }, { id: 6.25, label: 'Morning' }, { id: 13, label: 'Midday' }, { id: 19.5, label: 'Evening' }];
/** In February the sun rises after seven and sets at five. */
const SHORT_DAY = [{ id: 4.5, label: 'Night' }, { id: 6.75, label: 'First light' }, { id: 8.5, label: 'Morning' }, { id: 12, label: 'Midday' }, { id: 16.75, label: 'Evening' }];
const STYLES = [
  { id: '', label: 'Any', note: 'You find out who he is when you meet him.' },
  { id: 'careful', label: 'Careful', note: 'Scouts long, shells first, and gives up in good time.' },
  { id: 'steady', label: 'Steady', note: 'Does what the book says, and does it well.' },
  { id: 'bold', label: 'Bold', note: 'Moves early and hits back at once.' },
  { id: 'stubborn', label: 'Stubborn', note: 'Holds until there is nearly nobody left.' },
];

/** Quick battle: the choices in the margin, the ground beside them. */
export function quickScreen(c: QuickChoice, maps: Map<string, BattleMap>, o: { back: () => void; next: () => void }): Screen {
  const figure = h('figure.neat');
  let sheet: SheetView | null = null;
  const weatherNote = h('p.note', null, WEATHER[c.weather].note);
  const styleNote = h('p.note', null, STYLES.find((s) => s.id === c.style)?.note);
  const caption = (v?: SheetView) => { const text = placeText(c.map, maps.get(c.map)?.name); return h('figcaption', null, h('span', null, h('b', null, text.title), `  ${text.where}, ${text.when}`), v ? scaleBar(() => v.scale) : null, h('span', null, c.attack ? 'You start inside the blue line.' : 'You hold inside the blue line.'), text.ground ? h('p.lie', null, text.ground) : null); };
  const show = async () => {
    const id = c.map;
    let map = maps.get(id);
    if (!map) {
      // Its name and what is said about the ground can be read before the sheet is open.
      figure.replaceChildren(h('div.folded', null, h('p', null, placeText(id).title), h('small', null, 'Unfolding the map')), caption());
      await new Promise((r) => setTimeout(r, 30));
      map = await mapgen.loadMap(id);
      maps.set(id, map);
    }
    if (id !== c.map) return;
    sheet?.dispose();
    const m = map;
    const v = new SheetView(m, { scars: m.before });
    sheet = v;
    v.marks = (ctx) => paintZones(ctx, v, m, c);
    figure.replaceChildren(v.el, caption(v));
  };
  const taskChoice = () => choice([{ id: 'a', label: 'Attack' }, { id: 'd', label: 'Defend' }], c.attack ? 'a' : 'd', (v) => { c.attack = v === 'a'; redraw(); });
  // A place keeps the hour it really happened at. The nearest part of the day is marked.
  const hours = () => (placeText(c.map).winter ? SHORT_DAY : HOURS);
  const nearest = (hour: number) => hours().reduce((a, b) => (Math.abs(b.id - hour) < Math.abs(a.id - hour) ? b : a)).id;
  const hourChoice = () => choice(hours(), nearest(c.hour), (v) => { c.hour = v; audio.ui('click'); });
  /** Who fights here depends on the place, and so does the weather one can expect. */
  const sideChoice = () => choice((['allied', 'axis'] as const).map((id) => ({ id, label: PEOPLE[nationOn(c.map, id)].many })), c.player, (v) => { c.player = v as QuickChoice['player']; redraw(); });
  const sides = h('div', null, sideChoice());
  const skies = (id: string): Weather[] => (placeText(id).winter ? ['clear', 'overcast', 'snow', 'fog'] : ['clear', 'overcast', 'rain', 'fog']);
  const skyChoice = () => choice(skies(c.map).map((w) => ({ id: w, label: WEATHER[w].name })), c.weather, (v) => { c.weather = v; weatherNote.textContent = WEATHER[v].note; audio.ui('click'); });
  const sky = h('div', null, skyChoice());
  const task = h('div', null, taskChoice());
  const sizeChoice = () => choice(SIZES.map((s) => ({ id: s.id, label: s.label })), c.points as (typeof SIZES)[number]['id'], (v) => { c.points = v; audio.ui('click'); });
  const size = h('div', null, sizeChoice());
  const hour = h('div', null, hourChoice());
  // Two fronts, two armies. Each has its own list, so that a long war does not become a long list.
  const ids = mapgen.mapIds();
  const front = (id: string): Nation => placeText(id).against ?? 'us';
  const fronts = [{ id: 'us', label: 'Normandy, 1944' }, { id: 'su', label: 'Ukraine, 1944' }].filter((f) => ids.some((id) => front(id) === f.id));
  const last = new Map<string, string>([[front(c.map), c.map]]);
  const take = (id: string) => {
    const text = placeText(id);
    const moved = front(id) !== front(c.map);
    // Fog that belonged to the last place does not follow to the next.
    c.weather = text.weather ?? (placeText(c.map).weather === c.weather ? 'clear' : c.weather);
    c.map = id;
    last.set(front(id), id);
    // Start from what really happened there.
    c.attack = text.attacker === c.player;
    c.hour = text.hour;
    audio.ui('page');
    if (!skies(id).includes(c.weather)) c.weather = 'overcast';
    c.points = armourAt(id)?.size ?? c.points;
    if (moved) places.replaceChildren(...list());
    refresh();
  };
  /** Every choice as it is now. */
  const refresh = () => {
    where.replaceChildren(...(fronts.length > 1 ? [frontChoice()] : []));
    sides.replaceChildren(sideChoice());
    task.replaceChildren(taskChoice());
    size.replaceChildren(sizeChoice());
    hour.replaceChildren(hourChoice());
    sky.replaceChildren(skyChoice());
    weatherNote.textContent = WEATHER[c.weather].note;
    for (const b of places.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset['map'] === c.map));
    void show();
  };
  const frontChoice = () => choice(fronts, front(c.map), (f) => take(last.get(f) ?? ids.find((id) => front(id) === f)!));
  const where = h('div');
  /** Another place, another hour, and perhaps the other side. */
  const surprise = () => {
    const any = <T>(from: readonly T[]): T => from[Math.floor(Math.random() * from.length)]!;
    take(any(ids.filter((id) => id !== c.map && id !== 'testfield')));
    c.player = any(['allied', 'axis'] as const);
    c.attack = any([true, false]);
    if (Math.random() < 0.6) c.hour = any(hours()).id;
    // Fine weather is the rule.
    if (!placeText(c.map).weather) c.weather = Math.random() < 0.5 ? 'clear' : any(skies(c.map));
    refresh();
  };
  const tasks = (id: string) => (['allied', 'axis'] as const).flatMap((s) => [true, false].map((attack) => ({ who: `${PEOPLE[nationOn(id, s)].many}, ${attack ? 'attacking' : 'defending'}`, f: foughtAt(id, s, attack) }))).filter((x) => x.f);
  /** A pencil tick where something has been won, a star when all four tasks have. */
  const won = (id: string) => { const n = tasks(id).filter((x) => x.f!.won).length; return n ? h(n > 3 ? 'i.ticks.star' : 'i.ticks', { 'aria-label': `${n} of 4 won` }) : null; };
  const story = (id: string): Child[] => tasks(id).flatMap(({ who, f }) => [h('br'), h('b', null, `${who}: `), f!.won ? `won ${times(f!.won)}, ${count(f!.fewest ?? 0, 'man', 'men')} lost at best.${f!.lost ? ` Failed ${times(f!.lost)}.` : ''}` : `failed ${times(f!.lost)}.`]);
  // Two places do not fill a page yet, so there is room for a word about the war around them.
  const list = () => [...ids.filter((id) => front(id) === front(c.map)).map((id) => {
    const text = placeText(id);
    return h('button', { type: 'button', 'data-map': id, 'data-tip': 'beside', 'aria-pressed': String(id === c.map), tip: () => [h('b', null, `${text.where}, ${text.when}`), h('br'), text.ground, ...story(id)], onclick: () => take(id) }, h('span', null, text.title), won(id));
  }), front(c.map) === 'su' ? h('p.hand', null, 'Two German corps are shut in near Korsun. The snow is deep, the days are short, and the only way out is to the south-west.') : null].filter((x) => x !== null);
  const places = h('div.places-list', null, list());
  const redraw = () => { void show(); audio.ui('click'); };
  const field = (label: string, ...body: (HTMLElement | null)[]) => h('div.field', null, h('span', null, label), body);
  const el = h('main.screen.paper.sheet-screen', null,
    h('div.margin.form', null,
      h('header.quick-head', null, h('h1.map-title', null, 'Quick battle'), h('button.link', { type: 'button', tip: 'Another place, another hour, and perhaps the other side.', onclick: surprise }, 'Surprise me')),
      h('div.fields.scroll', null,
        field('Where', where, places),
        h('div.pair', null, field('You lead', sides), field('Your task', task)),
        field('Forces', size),
        field('The odds', choice([{ id: 0.8, label: 'For us' }, { id: 1, label: 'Even' }, { id: 1.25, label: 'Against us' }], c.odds, (v) => { c.odds = v; audio.ui('click'); })),
        field('Hour', hour),
        field('Weather', sky, weatherNote),
        field('Enemy commander', choice(STYLES, c.style, (v) => { c.style = v; styleNote.textContent = STYLES.find((s) => s.id === v)!.note; audio.ui('click'); }), styleNote)),
      h('div.actions', null, h('button.btn.big', { type: 'button', 'data-back': '', tip: 'Esc', onclick: o.back }, 'Back'), h('button.btn.big.main', { type: 'button', onclick: o.next }, 'Choose your men'))),
    figure);
  refresh();
  return { el, dispose: () => sheet?.dispose() };
}

/** Broad red arrows on a printed sheet: the way he is expected to come. */
export function paintFoe(ctx: CanvasRenderingContext2D, v: SheetView, foe: Expected, size: number): void {
  for (const a of foe.comes) {
    const [from, to] = [v.to(a.from), v.to(a.to)];
    const d = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    // On a small map the true length would be a dot.
    const len = Math.max(d, 44 * size);
    const tail = { x: to.x - ((to.x - from.x) / d) * len, y: to.y - ((to.y - from.y) / d) * len };
    ctx.beginPath();
    staffArrow(tail, to, 11 * size).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.fillStyle = 'rgb(174 53 38 / .35)';
    ctx.fill();
    ctx.strokeStyle = 'rgb(174 53 38)';
    ctx.lineWidth = 2.4 * size;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

/** Where both sides start, hatched with pencil. */
export function paintZones(ctx: CanvasRenderingContext2D, v: SheetView, map: BattleMap, c: { attack: boolean }): void {
  for (const z of [...startZones(map, 'attacker'), ...startZones(map, 'defender')]) {
    const own = (z.role === 'attacker') === c.attack;
    ctx.save();
    ctx.beginPath();
    z.outline.forEach((p, i) => { const q = v.to(p); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
    ctx.closePath();
    ctx.strokeStyle = own ? 'rgb(41 89 156 / .85)' : 'rgb(174 53 38 / .7)';
    ctx.lineWidth = own ? 4 : 3;
    if (!own) ctx.setLineDash([12, 9]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.clip();
    if (own) {
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = 'rgb(41 89 156 / .28)';
      ctx.beginPath();
      const w = ctx.canvas.width;
      const h1 = ctx.canvas.height;
      for (let x = -h1; x < w; x += 15) { ctx.moveTo(x, h1); ctx.lineTo(x + h1, 0); }
      ctx.stroke();
    }
    ctx.restore();
  }
  if (!c.attack) paintFoe(ctx, v, expected(map, false), Math.max(1, Math.min(1.7, v.scale * 0.8)));
}
