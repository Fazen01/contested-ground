import type { BattleEvent, BattleScene, Side, Vec2 } from '../../shared/index.ts';
import { dist } from '../../shared/index.ts';
import { h } from '../parts/dom.ts';
import { settings } from '../game/settings.ts';

/** So long it can be read, and so long it waits for the player to look that way. Seconds of the clock on the wall, whatever the speed of the battle. */
const READ = 9;
const WAIT = 25;
/** Shooting as near as this ends it. */
const NEAR = 90;

/** Ticks without a shot before anybody notices small things, and between two of them. */
const QUIET = 600;
const REST = 1200;

type Box = { x: number; y: number; w: number; h: number };

/**
 * Between two fights a man says or does something small (`src/sim/quiet.ts`). It lies beside him as a scrap out of the notebook and fades again: no click, no sound, no line in the reports.
 * One at a time. When shooting starts beside him nobody has eyes for it any more.
 */
export class Moments {
  readonly layer = h('div.asides', { 'aria-live': 'off' });
  private now?: { at: Vec2; el: HTMLElement; left: number; wait: number; spot: number };
  private side: Side;
  /** Ticks: the last shot anybody heard, and the last scrap. */
  private loud = -1e9;
  private told = -1e9;
  /** Where the scrap lies now. Names on the map keep out from under it. */
  box: Box | null = null;

  constructor(side: Side) { this.side = side; }

  read(events: BattleEvent[]): void {
    for (const e of events) {
      if (e.type === 'shot' || e.type === 'explosion') this.loud = e.tick;
      if (e.type === 'shout' && e.quiet && e.side === this.side) {
        // Only when it is really quiet, and not too often: whoever fights has no eyes for it.
        if (settings.notes !== 'all' || e.tick - this.loud < QUIET || e.tick - this.told < REST) continue;
        // The one that can be read right now is not taken away.
        if (this.now && this.now.left < READ) continue;
        this.drop();
        this.told = e.tick;
        // First and last name stay on one line.
        const el = h('p.aside', null, h('span', null, e.text.replace(/(\p{Lu}\p{L}+) (?=\p{Lu}\p{L}+)/gu, '$1\u00a0')));
        el.style.opacity = '0';
        this.layer.append(el);
        // As wide as the longest line of the writing, not as the paper it could have had.
        const lines = document.createRange();
        lines.selectNodeContents(el.firstElementChild!);
        const [lefts, rights] = [[...lines.getClientRects()].map((r) => r.left), [...lines.getClientRects()].map((r) => r.right)];
        if (lefts.length) el.style.width = `calc(${Math.ceil(Math.max(...rights) - Math.min(...lefts))}px + 2.4rem)`;
        this.now = { at: e.at, el, left: READ, wait: WAIT, spot: 0 };
      } else if (this.now && ((e.type === 'shot' && (dist(e.from, this.now.at) < NEAR || dist(e.to, this.now.at) < NEAR)) || (e.type === 'explosion' && dist(e.at, this.now.at) < NEAR * 1.5))) {
        this.now.left = Math.min(this.now.left, 0.8);
        this.now.wait = 0;
      }
    }
  }
  private drop(): void {
    this.now?.el.remove();
    this.now = undefined;
  }

  /** `signs`: what stands on the map already, `slips`: news, which would lie across the writing, `panels`: what lies over it. */
  frame(scene: BattleScene, dt: number, free: { right: number; bottom: number }, signs: Box[], slips: Box[], panels: { left: number; top: number; right: number; bottom: number }[]): void {
    const n = this.now;
    this.box = null;
    if (!n) return;
    if (settings.notes !== 'all') { this.drop(); return; }
    const p = scene.toScreen(n.at);
    const under = panels.some((b) => p.x > b.left && p.x < b.right && p.y > b.top && p.y < b.bottom);
    const there = p.x > 30 && p.y > 30 && p.x < free.right - 30 && p.y < free.bottom - 30 && !under;
    if (n.left === READ && !there) {
      if ((n.wait -= dt) <= 0) this.drop();
      return;
    }
    if ((n.left -= dt) <= 0) { this.drop(); return; }
    const w = n.el.offsetWidth;
    const hgt = n.el.offsetHeight;
    const spots = ([[p.x + 26, p.y + 16], [p.x - w - 26, p.y + 16], [p.x + 26, p.y - hgt - 16], [p.x - w - 26, p.y - hgt - 16], [p.x - w / 2, p.y + 54], [p.x - w / 2, p.y - hgt - 60], [p.x + 80, p.y - hgt / 2], [p.x - w - 80, p.y - hgt / 2], [p.x + 26, p.y + 84], [p.x - w - 26, p.y + 84], [p.x + 26, p.y - hgt - 90], [p.x - w - 26, p.y - hgt - 90]] as const).map(([x, y]) => {
      const over = (q: Box) => x < q.x + q.w && x + w > q.x && y < q.y + q.h && y + hgt > q.y;
      const out = x < 8 || y < 8 || x + w > free.right || y + hgt > free.bottom || panels.some((b) => over({ x: b.left, y: b.top, w: b.right - b.left, h: b.bottom - b.top }));
      return { x, y, cost: signs.filter(over).length + slips.filter(over).length * 6 + (out ? 20 : 0) };
    });
    if (spots[n.spot]!.cost > 0) n.spot = spots.reduce((best, s, i) => (s.cost < spots[best]!.cost ? i : best), 0);
    const { x, y } = spots[n.spot]!;
    this.box = { x, y, w, h: hgt };
    n.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    n.el.style.opacity = String(Math.max(0, Math.min(1, (READ - n.left) / 0.9, n.left / 1.6)));
  }
}
