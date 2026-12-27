import { expected, staffArrow } from '../game/expected.ts';
import type { Expected } from '../game/expected.ts';
import type { BattleMap, Weather } from '../../shared/index.ts';
import { startZones } from '../../shared/index.ts';
import { mapgen } from '../../mapgen/index.ts';
import { audio } from '../../audio/index.ts';
import type { Screen } from '../app.ts';
import { choice, h } from '../parts/dom.ts';
import { SheetView } from '../parts/sheet.ts';
import { SIZES } from '../game/forces.ts';
import { nationOn, placeText } from '../game/places.ts';
import type { QuickChoice } from '../game/quick.ts';
import { PEOPLE, WEATHER } from '../game/words.ts';
import { scaleBar } from './menu.ts';
import './sheets.css';

const HOURS = [{ id: 3.5, label: 'Night' }, { id: 4.75, label: 'First light' }, { id: 6.25, label: 'Morning' }, { id: 13, label: 'Midday' }, { id: 19.5, label: 'Evening' }];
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
  const show = async () => {
    const id = c.map;
    let map = maps.get(id);
    if (!map) {
      figure.replaceChildren(h('p.quiet', null, 'Unfolding the map…'));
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
    const text = placeText(id, m.name);
    figure.replaceChildren(v.el, h('figcaption', null, h('span', null, h('b', null, text.title), `  ${text.where}, ${text.when}`), scaleBar(() => v.scale), h('span', null, c.attack ? 'You start inside the blue line.' : 'You hold inside the blue line.')));
  };
  const taskChoice = () => choice([{ id: 'a', label: 'Attack' }, { id: 'd', label: 'Defend' }], c.attack ? 'a' : 'd', (v) => { c.attack = v === 'a'; redraw(); });
  const hourChoice = () => choice(HOURS, c.hour, (v) => { c.hour = v; audio.ui('click'); });
  /** Who fights here depends on the place, and so does the weather one can expect. */
  const sideChoice = () => choice((['allied', 'axis'] as const).map((id) => ({ id, label: PEOPLE[nationOn(c.map, id)].many })), c.player, (v) => { c.player = v as QuickChoice['player']; redraw(); });
  const sides = h('div', null, sideChoice());
  const skies = (id: string): Weather[] => (placeText(id).winter ? ['clear', 'overcast', 'snow', 'fog'] : ['clear', 'overcast', 'rain', 'fog']);
  const skyChoice = () => choice(skies(c.map).map((w) => ({ id: w, label: WEATHER[w].name })), c.weather, (v) => { c.weather = v; weatherNote.textContent = WEATHER[v].note; audio.ui('click'); });
  const sky = h('div', null, skyChoice());
  const task = h('div', null, taskChoice());
  const hour = h('div', null, hourChoice());
  const places = mapgen.mapIds().map((id) => {
    const text = placeText(id);
    return h('button', {
      type: 'button', 'aria-pressed': String(id === c.map), onclick: () => {
        c.map = id;
        // Start from what really happened there.
        c.attack = text.attacker === c.player;
        c.hour = HOURS.reduce((a, b) => (Math.abs(b.id - text.hour) < Math.abs(a.id - text.hour) ? b : a)).id;
        audio.ui('page');
        if (!skies(id).includes(c.weather)) { c.weather = 'overcast'; weatherNote.textContent = WEATHER.overcast.note; }
        sides.replaceChildren(sideChoice());
        sky.replaceChildren(skyChoice());
        task.replaceChildren(taskChoice());
        hour.replaceChildren(hourChoice());
        places.forEach((b, i) => b.setAttribute('aria-pressed', String(mapgen.mapIds()[i] === id)));
        void show();
      },
    }, h('b', null, text.title), h('span', null, text.when));
  });
  // Two fronts, two armies: a heading wherever the next place belongs to another one.
  const front = (id: string) => (id === 'testfield' ? 'To practise' : placeText(id).against === 'su' ? 'Ukraine' : 'Normandy');
  const ids = mapgen.mapIds();
  const mixed = new Set(ids.map(front)).size > 1;
  const fronts = ids.flatMap((id, i) => (mixed && (i === 0 || front(id) !== front(ids[i - 1]!)) ? [h('p.front', null, front(id)), places[i]!] : [places[i]!]));
  const redraw = () => { void show(); audio.ui('click'); };
  const field = (label: string, ...body: (HTMLElement | null)[]) => h('div.field', null, h('span', null, label), body);
  const el = h('main.screen.paper.sheet-screen', null,
    h('div.margin.form', null,
      h('h1.map-title', null, 'Quick battle'),
      h('div.fields', null,
        field('Where', h('div.places-list', null, fronts)),
        field('You lead', sides),
        field('Your task', task),
        field('Forces', choice(SIZES.map((s) => ({ id: s.id, label: s.label })), c.points as (typeof SIZES)[number]['id'], (v) => { c.points = v; audio.ui('click'); })),
        field('The odds', choice([{ id: 0.8, label: 'For us' }, { id: 1, label: 'Even' }, { id: 1.25, label: 'Against us' }], c.odds, (v) => { c.odds = v; audio.ui('click'); })),
        field('Hour', hour),
        field('Weather', sky, weatherNote),
        field('Enemy commander', choice(STYLES, c.style, (v) => { c.style = v; styleNote.textContent = STYLES.find((s) => s.id === v)!.note; audio.ui('click'); }), styleNote)),
      h('div.actions', null, h('button.btn.big', { type: 'button', onclick: o.back }, 'Back'), h('button.btn.big.main', { type: 'button', onclick: o.next }, 'Choose your men'))),
    figure);
  void show();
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
