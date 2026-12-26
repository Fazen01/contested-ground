import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import type { Battle, BattleMap, Side, Vec2 } from '../../src/shared/index.ts';
import { SURFACES } from '../../src/shared/index.ts';

/** Draws a whole battle on one sheet, like an after-action map: who went where, who fell where. For reading battles. */
export class Sheet {
  private readonly map: BattleMap;
  private trails = new Map<string, { side: Side; kind: string; points: { p: Vec2; tick: number }[] }>();
  private men = new Map<string, number>();
  private hits: { p: Vec2; side: Side; tick: number }[] = [];
  private clouds: { at: Vec2; radius: number }[] = [];
  private marks: { at: Vec2; text: string }[] = [];

  constructor(map: BattleMap) {
    this.map = map;
  }
  /** Call about once a second. */
  take(b: Battle): void {
    for (const side of ['allied', 'axis'] as Side[]) {
      const v = b.view(side);
      for (const t of v.own) {
        const men = t.soldiers.filter((s) => s.health === 'fit' || s.health === 'wounded').length;
        const was = this.men.get(t.id) ?? men;
        for (let k = men; k < was; k++) this.hits.push({ p: { x: t.at.x + (k - men) * 2.5, y: t.at.y }, side, tick: b.tick });
        this.men.set(t.id, men);
        let tr = this.trails.get(t.id);
        if (!tr) this.trails.set(t.id, (tr = { side, kind: t.kind ?? t.template, points: [] }));
        const last = tr.points[tr.points.length - 1];
        if (men > 0 && (!last || Math.hypot(last.p.x - t.at.x, last.p.y - t.at.y) > 3 || b.tick - last.tick > 600)) tr.points.push({ p: { ...t.at }, tick: b.tick });
      }
      if (side === 'allied') for (const s of v.smoke) if (!this.clouds.some((c) => Math.hypot(c.at.x - s.at.x, c.at.y - s.at.y) < 8)) this.clouds.push({ at: s.at, radius: s.radius });
    }
  }
  mark(at: Vec2, text: string): void {
    this.marks.push({ at, text });
  }

  svg(title = ''): string {
    const { map } = this;
    const k = 1000 / map.width;
    const X = (p: Vec2) => (p.x * k).toFixed(1);
    const Y = (p: Vec2) => ((map.height - p.y) * k).toFixed(1);
    const line = (ps: Vec2[]) => ps.map((p) => `${X(p)},${Y(p)}`).join(' ');
    const out: string[] = [];
    const step = 10;
    const tint: Record<string, string> = { wheat: '#efe0a0', orchardFloor: '#cfe0b4', forestFloor: '#a8c49a', dirtRoad: '#d8c8a8', pavedRoad: '#c8c8c8', track: '#ddd0b0', shallowWater: '#a8cbe0', deepWater: '#86b4d4', crops: '#e2dfa4', ploughed: '#d9c4a4', courtyard: '#d5cdbb', marsh: '#b8d0c0' };
    for (let y = 0; y < map.height; y += step) {
      for (let x = 0; x < map.width; x += step) {
        const c = tint[SURFACES[map.surface[(y + 5) * map.width + x + 5] ?? 0] ?? ''];
        const h = map.ground.h[Math.min(map.ground.rows - 1, Math.round((y + 5) / map.ground.cell)) * map.ground.cols + Math.min(map.ground.cols - 1, Math.round((x + 5) / map.ground.cell))]!;
        const base = c ?? '#e4ebd2';
        out.push(`<rect x="${(x * k).toFixed(1)}" y="${((map.height - y - step) * k).toFixed(1)}" width="${(step * k + 0.6).toFixed(1)}" height="${(step * k + 0.6).toFixed(1)}" fill="${base}"/>`);
        if (h > 0.5) out.push(`<rect x="${(x * k).toFixed(1)}" y="${((map.height - y - step) * k).toFixed(1)}" width="${(step * k + 0.6).toFixed(1)}" height="${(step * k + 0.6).toFixed(1)}" fill="#8a5a20" opacity="${Math.min(0.35, h / 70).toFixed(2)}"/>`);
      }
    }
    for (const l of map.lines) {
      const colour = { bocage: '#2f6b2a', hedge: '#5d9a4a', stoneWall: '#777', fence: '#b09060', wire: '#999', ditch: '#7a6a4a', sunkenLane: '#a07a40', stream: '#5a9ac8', trench: '#604020', railway: '#333' }[l.kind];
      out.push(`<polyline points="${line(l.points)}" fill="none" stroke="${colour}" stroke-width="${(Math.max(1.5, l.width) * k).toFixed(1)}" ${l.kind === 'sunkenLane' ? 'opacity="0.6"' : ''}/>`);
      let walked = 0;
      for (let i = 0; i + 1 < l.points.length; i++) {
        const a = l.points[i]!;
        const b = l.points[i + 1]!;
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        for (const g of l.gaps) {
          const at = (d: number) => ({ x: a.x + ((b.x - a.x) * (d - walked)) / len, y: a.y + ((b.y - a.y) * (d - walked)) / len });
          if (g.to > walked && g.from < walked + len) out.push(`<polyline points="${line([at(Math.max(g.from, walked)), at(Math.min(g.to, walked + len))])}" stroke="#f7f4e6" stroke-width="${(l.width * k + 1).toFixed(1)}"/>`);
        }
        walked += len;
      }
    }
    for (const b of map.buildings) out.push(`<polygon points="${line(b.outline)}" fill="#6b4a3a"/>`);
    for (const p of map.places) out.push(`<circle cx="${X(p.at)}" cy="${Y(p.at)}" r="${p.radius * k}" fill="none" stroke="#a020a0" stroke-dasharray="6 5"/><text x="${X(p.at)}" y="${Number(Y(p.at)) - p.radius * k - 3}" fill="#a020a0" font-size="13" text-anchor="middle">${p.name}</text>`);
    for (const c of this.clouds) out.push(`<circle cx="${X(c.at)}" cy="${Y(c.at)}" r="${(c.radius * k).toFixed(1)}" fill="#fff" opacity="0.55" stroke="#999"/>`);
    let shade = 0;
    for (const [id, t] of this.trails) {
      const dark = (shade++ * 37) % 30;
      const colour = t.side === 'allied' ? `hsl(${205 + dark},75%,42%)` : `hsl(${350 + dark},75%,45%)`;
      if (t.points.length > 1) out.push(`<polyline points="${line(t.points.map((q) => q.p))}" fill="none" stroke="${colour}" stroke-width="2" opacity="0.75"/>`);
      const first = t.points[0]!;
      const end = t.points[t.points.length - 1]!;
      out.push(`<circle cx="${X(first.p)}" cy="${Y(first.p)}" r="3" fill="none" stroke="${colour}" stroke-width="1.5"/>`);
      let mark = 1200;
      for (const q of t.points) {
        if (q.tick < mark) continue;
        out.push(`<text x="${X(q.p)}" y="${Y(q.p)}" font-size="9" fill="${colour}">${Math.round(q.tick / 600)}</text>`);
        mark = q.tick + 1200;
      }
      out.push(`<rect x="${Number(X(end.p)) - 5}" y="${Number(Y(end.p)) - 4}" width="10" height="8" fill="${this.men.get(id) ? colour : '#000'}"/><text x="${Number(X(end.p)) + 7}" y="${Number(Y(end.p)) + 4}" font-size="10" fill="${colour}">${id}:${this.men.get(id)}</text>`);
    }
    for (const h of this.hits) out.push(`<text x="${X(h.p)}" y="${Y(h.p)}" font-size="13" font-weight="bold" fill="${h.side === 'allied' ? '#003a9a' : '#a00010'}">×</text>`);
    for (const q of this.marks) out.push(`<text x="${X(q.at)}" y="${Y(q.at)}" font-size="11" fill="#000">${q.text}</text>`);
    const high = Math.round(map.height * k);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="${high + 22}" font-family="sans-serif"><rect width="1000" height="${high + 22}" fill="#fff"/>${out.join('')}<text x="6" y="${high + 16}" font-size="13">${title}</text></svg>`;
  }

  async save(file: string, title = ''): Promise<void> {
    mkdirSync(dirname(file), { recursive: true });
    if (file.endsWith('.svg')) return writeFileSync(file, this.svg(title));
    const { chromium } = createRequire(import.meta.url)('playwright-core') as typeof import('playwright-core');
    const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
    const high = Math.round((this.map.height * 1000) / this.map.width) + 22;
    const page = await browser.newPage({ viewport: { width: 1000, height: high } });
    await page.setContent(`<body style="margin:0">${this.svg(title)}</body>`);
    await page.screenshot({ path: file });
    await browser.close();
  }
}
