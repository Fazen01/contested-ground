import type { BattleMap } from '../../shared/index.ts';
import { audio } from '../../audio/index.ts';
import type { Screen } from '../app.ts';
import { everyFrame, h } from '../parts/dom.ts';
import { SheetView } from '../parts/sheet.ts';
import { canFill, fill, isFull } from '../parts/fullscreen.ts';
import { icon } from '../parts/icons.ts';
import { nationOn, placeText } from '../game/places.ts';
import { PEOPLE, other } from '../game/words.ts';
import './sheets.css';

export interface MenuItem { label: string; note: string; go: () => void; off?: boolean }

/** The first thing you see: one map sheet, with the menu printed in its margin. */
export function menuScreen(map: BattleMap, items: MenuItem[], small: MenuItem[], warning: string | null = null): Screen {
  const text = placeText(map.id, map.name);
  // The plan is that of the attackers, whoever they were.
  const { attacker } = text;
  const sheet = new SheetView(map, { scars: map.before, cover: true });
  const born = performance.now();
  sheet.marks = (ctx, v) => pencilPlan(ctx, v, map, Math.min(1, (performance.now() - born - 500) / 2600));
  // The plan is drawn while you look, then the sheet is still.
  const stop = everyFrame(() => { if (performance.now() - born < 3400) sheet.draw(); });
  const el = h('main.screen.paper.sheet-screen', { 'data-home': '' },
    h('div.margin', null,
      h('header', null, h('h1.game-title', null, 'Contested', h('br'), 'Ground'), h('p.head', null, 'Normandy and Ukraine, 1944')),
      h('nav.big-menu', null, items.map((i) => h('button', { type: 'button', disabled: i.off, onclick: () => { audio.ui('page'); i.go(); } }, h('b', null, i.label), h('span', null, i.note)))),
      warning ? h('p.not-kept', { role: 'status' }, h('b', null, `${warning} `), 'You can play, but a campaign ends when you close the page.') : null,
      h('footer', null, small.map((i) => h('button.link', { type: 'button', onclick: () => { audio.ui('page'); i.go(); } }, i.label)),
        canFill() ? h('button.link.fill', { type: 'button', 'aria-label': 'Fill the whole screen', tip: 'Fill the whole screen, or go back to a window.', onclick: () => { audio.ui('click'); void fill(!isFull()); } }, icon('full')) : null)),
    h('figure.neat', null, sheet.el, h('figcaption', null, h('span', null, h('b', null, text.title), `  ${text.where}, ${text.when}`), scaleBar(() => sheet.scale), h('span', null, `${PEOPLE[nationOn(map.id, attacker)].many} in blue, ${PEOPLE[nationOn(map.id, other(attacker))].many} in red.`))));
  return { el, dispose: () => { stop(); sheet.dispose(); } };
}

/** A printed scale: 100 metres long, whatever the size of the sheet. */
export function scaleBar(scale: () => number): HTMLElement {
  const el = h('span.scale', null, h('i'), h('i'), h('i'), h('i'), h('em', null, '100 m'));
  const set = () => { if (scale() > 0) el.style.setProperty('--m', `${scale() * 25}px`); if (el.isConnected || !el.dataset['seen']) requestAnimationFrame(set); if (el.isConnected) el.dataset['seen'] = '1'; };
  set();
  return el;
}

/** The plan of the day, drawn on the sheet with blue and red pencils. */
function pencilPlan(ctx: CanvasRenderingContext2D, v: SheetView, map: BattleMap, drawn: number): void {
  if (drawn <= 0) return;
  /** Each stroke has its own time within the whole. */
  const part = (from: number, to: number) => Math.max(0, Math.min(1, (drawn - from) / (to - from)));
  const own = map.zones.find((z) => z.role === 'attacker');
  const goal = [...map.places].sort((a, b) => b.value - a.value)[0];
  if (!own || !goal) return;
  const mid = (pts: { x: number; y: number }[]) => ({ x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length });
  const start = mid(own.outline);
  const towards = { x: goal.at.x - start.x, y: goal.at.y - start.y };
  const len = Math.hypot(towards.x, towards.y);
  const f = { x: towards.x / len, y: towards.y / len };
  const r = { x: f.y, y: -f.x };
  const at = (along: number, side: number) => v.to({ x: start.x + f.x * along + r.x * side, y: start.y + f.y * along + r.y * side });
  ctx.lineCap = ctx.lineJoin = 'round';
  const pencil = (pts: { x: number; y: number }[], colour: string, width: number, close = false) => {
    for (const [w, a, o] of [[width, 0.62, 0], [width * 0.55, 0.5, 0.9]] as const) {
      ctx.beginPath();
      pts.forEach((p, i) => {
        if (!i) ctx.moveTo(p.x + o, p.y - o);
        else {
          const q = pts[i - 1]!;
          ctx.quadraticCurveTo(q.x + o, q.y - o, (p.x + q.x) / 2 + o, (p.y + q.y) / 2 - o);
          if (i === pts.length - 1) ctx.lineTo(p.x + o, p.y - o);
        }
      });
      if (close) ctx.closePath();
      ctx.strokeStyle = colour;
      ctx.globalAlpha = a;
      ctx.lineWidth = w;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
  const arrow = (from: [number, number], via: [number, number], to: [number, number], share: number) => {
    if (share <= 0.02) return;
    const pts = Array.from({ length: 13 }, (_, i) => {
      const t = (i / 12) * share;
      const m = (k: 0 | 1) => (1 - t) ** 2 * from[k] + 2 * t * (1 - t) * via[k] + t * t * to[k];
      return at(m(0), m(1));
    });
    pencil(pts, '#2a5ea8', 6);
    if (share < 1) return;
    const e = pts.at(-1)!;
    const b = pts.at(-3)!;
    const a = Math.atan2(e.y - b.y, e.x - b.x);
    pencil([-0.55, 0, 0.55].map((d) => (d ? { x: e.x - Math.cos(a + d) * 26, y: e.y - Math.sin(a + d) * 26 } : e)), '#2a5ea8', 6);
  };
  arrow([20, -len * 0.42], [len * 0.45, -len * 0.62], [len * 0.72, -len * 0.3], part(0.62, 0.92));
  arrow([10, len * 0.12], [len * 0.35, len * 0.02], [len * 0.62, len * 0.1], part(0.4, 0.68));
  const line = Array.from({ length: Math.max(2, Math.round(15 * part(0, 0.42))) }, (_, i) => { const s = (i / 14 - 0.5) * len * 1.9; return at(len * 0.8 + Math.cos(i * 0.9) * 7 - (s / len) ** 2 * len * 0.16, s); });
  pencil(line, '#b23a29', 6);
  for (let i = 1; i < line.length - 1; i++) {
    const p = line[i]!;
    const q = line[i + 1]!;
    const a = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2;
    const to = at(0, 0);
    const s = Math.cos(a) * (to.x - p.x) + Math.sin(a) * (to.y - p.y) > 0 ? 1 : -1;
    pencil([p, { x: p.x + Math.cos(a) * 13 * s, y: p.y + Math.sin(a) * 13 * s }], '#b23a29', 4);
  }
}
