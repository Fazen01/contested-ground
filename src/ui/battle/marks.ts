import type { BattleMap, BattleScene, Contact, OrderKind, Post, SideView, TeamKind, TeamView, Vec2 } from '../../shared/index.ts';
import { clamp, dist } from '../../shared/index.ts';
import { GUESS_KIND, GUESS_WORDS, paintOrderGlyph, paintTeamGlyph } from '../parts/icons.ts';
import { KIND_NAME, ago, kindOf, signOf, leaderOf, standing, teamLabel } from '../game/words.ts';
import { staffArrow } from '../game/expected.ts';
import type { Expected } from '../game/expected.ts';
import { moveApart, placeNames } from './naming.ts';
import { COVERED, placeWords } from './posts.ts';
import { wayAhead } from './way.ts';
import type { Box, Naming, Spot } from './naming.ts';

/** Pencil colours for marks on top of the ground. Bright enough for grass, soft enough for a long evening. */
export const INKS = { own: '#a9cdf5', ownFill: '#245089', enemy: '#ff8f74', enemyFill: '#9c2e20', pick: '#f3cd5c', chalk: '#f1f2e4', dark: 'rgb(13 17 15 / .62)' };
/** Seconds. */
const FRESH = 50;
const DANGER = [{ below: 0.25, colour: '#cfe0c0' }, { below: 0.6, colour: '#f3c650' }, { below: 9, colour: '#ff7a5c' }];

/** Where the name of a place may go when something stands on it, nearest first. */
const ASIDE = [[0, 0], [0, 1.15], [0, -1.15], [0, 2.3], [0, -2.3], [0.62, 0], [-0.62, 0], [0.62, 1.15], [-0.62, 1.15], [0.62, -1.15], [-0.62, -1.15], [0, 3.4], [0, -3.4], [1.05, 0], [-1.05, 0], [0.8, 2.3], [-0.8, 2.3], [0.8, -2.3], [-0.8, -2.3], [0, 4.5], [0, -4.5]] as const;

/** Size of the names of own teams. */
const NAME = 0.86;

export interface Preview {
  kind: OrderKind;
  lines: { from: Vec2; points: Vec2[]; danger: number[] }[];
  note: string;
  /** For hold and ambush. */
  arc?: { at: Vec2; facing: number; radius: number }[];
  rings?: { at: Vec2; good: number; max: number };
  spot?: { at: Vec2; radius: number };
  /** Who directs the shells to that spot. */
  observer?: { from: Vec2; sees: boolean; note: string } | undefined;
  /** The note is a warning. */
  bad?: boolean;
  /** Where each man would lie. */
  posts?: Post[];
}
/** `clear` = how much of the way can be seen, 0 to 1. */
export interface SightLine { from: Vec2; to: Vec2; clear: number; note: string }
export interface MarkState {
  view: SideView;
  selected: Set<string>;
  hover: string | null;
  preview: Preview | null;
  sight: SightLine | null;
  names: boolean;
  /** Own men are being placed: no clutter. */
  quiet: boolean;
  /** The battle is over: men are looked at as men, not as signs. Only where the enemy was is still marked. */
  over?: boolean;
  zones: Vec2[][];
  /** Which side the enemy is on, while the men are placed. */
  foe?: Expected | undefined;
  /** A team that is being dragged to a new place. */
  ghost?: { kind: TeamKind; at: Vec2; allowed: boolean; posts?: Post[] } | undefined;
  /** Own teams that could fire at the enemy under the pointer. */
  reach?: { at: Vec2; from: { at: Vec2; worth: number }[] } | undefined;
  /** Teams the chosen one could join, while the player says which. */
  hosts?: Set<string> | undefined;
  /** A place the lesson points at. */
  spot?: { at: Vec2; radius: number } | undefined;
}

/** A wax pencil: solid but with small holes where the paper's grain shows. */
const patterns = new Map<string, CanvasPattern>();
function wax(ctx: CanvasRenderingContext2D, colour: string): CanvasPattern | string {
  let p = patterns.get(colour);
  if (!p) {
    const c = document.createElement('canvas');
    c.width = c.height = 48;
    const g = c.getContext('2d')!;
    g.fillStyle = colour;
    g.fillRect(0, 0, 48, 48);
    g.globalCompositeOperation = 'destination-out';
    let n = 7;
    for (let i = 0; i < 420; i++) {
      n = (n * 1103515245 + 12345) & 0x7fffffff;
      const x = n % 48;
      const y = (n >> 8) % 48;
      g.fillStyle = `rgb(0 0 0 / ${0.15 + ((n >> 16) % 50) / 120})`;
      g.fillRect(x, y, 1 + ((n >> 5) % 2), 1);
    }
    p = ctx.createPattern(c, 'repeat') ?? undefined;
    if (!p) return colour;
    patterns.set(colour, p);
  }
  return p;
}

export class Marks {
  private ctx: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;
  private scene: BattleScene;
  private map: BattleMap;
  private rem = 16;
  private dpr = 1;
  private pings: { at: Vec2; from: number }[] = [];
  ping(at: Vec2): void {
    this.pings.push({ at: { ...at }, from: performance.now() });
  }
  /** Where team tags were drawn last, for clicking on them. */
  tags: { id: string; x: number; y: number; w: number; h: number }[] = [];
  /** The same for enemy markers with their words, so that no slip lies on them. */
  foes: { id: string; x: number; y: number; w: number; h: number }[] = [];

  constructor(canvas: HTMLCanvasElement, scene: BattleScene, map: BattleMap) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.scene = scene;
    this.map = map;
    this.resize();
  }
  /** The picture below was built again. */
  use(scene: BattleScene): void {
    this.scene = scene;
  }
  resize(): void {
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.canvas.clientWidth * this.dpr);
    this.canvas.height = Math.round(this.canvas.clientHeight * this.dpr);
    this.rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  }
  /** Where the panels lie, in pixels. */
  panels: { left: number; top: number; right: number; bottom: number }[] = [];
  private px(at: Vec2, lift = 0): Vec2 {
    return this.scene.toScreen(at, lift);
  }
  /** Pixels per metre near the middle of the screen. */
  get zoom(): number {
    return this.canvas.clientWidth / this.scene.camera.width;
  }

  draw(s: MarkState): void {
    const { ctx } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.canvas.clientWidth, this.canvas.clientHeight);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const z of s.foe?.holds ?? []) this.line([...z, z[0]!].map((p) => this.px(p)), INKS.enemy, 2, [11, 9], 0.75);
    for (const a of s.foe?.comes ?? []) this.advance(a.from, a.to);
    for (const z of s.zones) this.line([...z, z[0]!].map((p) => this.px(p)), INKS.own, 3, [16, 7]);
    if (s.spot) {
      const beat = 1 + Math.sin(performance.now() / 260) * 0.07;
      this.ring(s.spot.at, s.spot.radius * beat, INKS.pick, 3.4);
    }
    this.mines(s.view);
    this.places(s.view);
    if (!s.over) for (const t of s.view.own) if (t.path.length && t.order !== 'none' && t.order !== 'cancel') this.order(t, s.selected.has(t.id));
    for (const t of s.view.own) if (t.later?.length) this.later(t, s.selected.has(t.id));
    if (s.preview) this.preview(s.preview);
    if (s.sight) this.sight(s.sight);
    this.words = [];
    this.foes = [];
    // The surest and newest first, so that they keep their place.
    if (s.reach) for (const r of s.reach.from) this.line([this.px(r.at), this.px(s.reach.at)], INKS.own, r.worth >= 0.8 ? 1.6 : 1.1, r.worth >= 0.8 ? [] : [3, 7], r.worth >= 0.8 ? 0.75 : 0.5);
    for (const c of [...s.view.contacts].sort((a, b) => a.uncertainty - b.uncertainty || b.lastSeenTick - a.lastSeenTick)) this.contact(c, s.view.tick);
    const now = performance.now();
    this.pings = this.pings.filter((p) => now - p.from < 2400);
    for (const p of this.pings) {
      const c = this.px(p.at);
      for (const wave of [0, 0.5]) {
        const k = ((now - p.from) / 1200 + wave) % 1;
        ctx.beginPath();
        ctx.arc(c.x, c.y, this.rem * (0.9 + k * 2.6), 0, Math.PI * 2);
        ctx.strokeStyle = INKS.enemy;
        ctx.globalAlpha = (1 - k) * clamp((2400 - (now - p.from)) / 600, 0, 1);
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    for (const l of this.leads) this.line([l.from, l.to], l.loss ? INKS.enemy : INKS.chalk, 1.3, [], 0.9);
    this.tags = [];
    // Whoever has joined others has no sign of his own any more.
    const own = s.view.own.filter((t) => !t.joined).sort((a, b) => Number(s.selected.has(a.id)) - Number(s.selected.has(b.id)));
    this.named = [];
    this.spread(own, s);
    if (!s.over) for (const t of own) this.team(t, s);
    this.names();
    if (s.ghost) this.ghost(s.ghost);
  }

  // ---------------------------------------------------------------- lines

  private line(points: Vec2[], colour: string, width: number, dash: number[] = [], alpha = 1): void {
    const { ctx } = this;
    if (points.length < 2) return;
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.globalAlpha = alpha;
    ctx.setLineDash(dash);
    ctx.strokeStyle = 'rgb(13 17 15 / .78)';
    ctx.lineWidth = width + (width > 2 ? 3 : 1.8);
    ctx.stroke();
    ctx.strokeStyle = wax(ctx, colour);
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  /** A broad red arrow: this is where they come from. */
  private advance(from: Vec2, to: Vec2): void {
    const { ctx } = this;
    const [a, b] = [this.px(from), this.px(to)];
    const o = staffArrow(a, b, clamp(9 * this.zoom, 13, 34));
    ctx.beginPath();
    o.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.fillStyle = 'rgb(174 53 38 / .3)';
    ctx.fill();
    this.line(o, INKS.enemy, 3);
  }
  private arrow(from: Vec2, to: Vec2, colour: string, size: number, width: number): void {
    const a = Math.atan2(to.y - from.y, to.x - from.x);
    const wing = (d: number) => ({ x: to.x - Math.cos(a + d) * size, y: to.y - Math.sin(a + d) * size });
    this.line([wing(0.5), to, wing(-0.5)], colour, width);
  }
  /** How wide a text is in the letters that are set now. The same few words come sixty times a second, so each is measured once. */
  private widths = new Map<string, number>();
  private widthOf(text: string): number {
    const key = `${this.ctx.font}|${text}`;
    let w = this.widths.get(key);
    if (w === undefined) {
      // "3 min ago" and the like come and go.
      if (this.widths.size > 600) this.widths.clear();
      this.widths.set(key, (w = this.ctx.measureText(text).width));
    }
    return w;
  }
  private text(text: string, x: number, y: number, o: { size?: number; weight?: number; colour?: string; align?: CanvasTextAlign; font?: string; italic?: boolean } = {}): number {
    const { ctx } = this;
    const size = (o.size ?? 0.88) * this.rem;
    ctx.font = `${o.italic ? 'italic ' : ''}${o.weight ?? 600} ${size}px ${o.font ?? 'Overpass, sans-serif'}`;
    ctx.textAlign = o.align ?? 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgb(13 17 15 / .72)';
    ctx.lineWidth = size * 0.24;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = o.colour ?? INKS.chalk;
    ctx.fillText(text, x, y);
    return this.widthOf(text);
  }
  private ring(at: Vec2, radius: number, colour: string, width: number, dash: number[] = [], from = 0, to = Math.PI * 2, alpha = 1): void {
    const n = Math.max(12, Math.ceil(((to - from) / (Math.PI * 2)) * 64));
    const pts: Vec2[] = [];
    for (let i = 0; i <= n; i++) {
      const a = from + ((to - from) * i) / n;
      pts.push(this.px({ x: clamp(at.x + Math.sin(a) * radius, 0, this.map.width), y: clamp(at.y + Math.cos(a) * radius, 0, this.map.height) }));
    }
    this.line(pts, colour, width, dash, alpha);
  }

  // ---------------------------------------------------------------- things on the map

  /** Small triangles, as on a real map: red for those we found, blue for our own. */
  private mines(view: SideView): void {
    const { ctx } = this;
    const size = clamp(1.1 * this.zoom, 5, 11);
    for (const m of view.mines ?? []) {
      const c = this.px(m.at);
      const r = m.radius * this.zoom;
      if (c.x < -r || c.y < -r || c.x > this.canvas.clientWidth + r || c.y > this.canvas.clientHeight + r) continue;
      this.ring(m.at, m.radius, m.own ? INKS.own : INKS.enemy, 1.5, [3, 5], 0, Math.PI * 2, 0.75);
      const n = Math.max(1, Math.floor((r * 1.5) / (size * 2.6)));
      for (let i = 0; i < n; i++) {
        const x = c.x + (i - (n - 1) / 2) * size * 2.6;
        ctx.beginPath();
        ctx.moveTo(x, c.y - size); ctx.lineTo(x + size, c.y + size * 0.75); ctx.lineTo(x - size, c.y + size * 0.75);
        ctx.closePath();
        ctx.fillStyle = 'rgb(18 24 21 / .7)';
        ctx.fill();
        ctx.strokeStyle = m.own ? INKS.own : INKS.enemy;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      if (this.zoom > 2.2) this.text(m.own ? 'Our mines' : 'Mines', c.x, c.y + size + this.rem * 0.85, { size: 0.88, weight: 500, colour: m.own ? INKS.own : '#ffc4b4' });
    }
  }
  /** How far each place name has moved from its place: in widths of the name and heights of its letters. It stays there until something is in the way. */
  private moved = new Map<string, readonly [number, number]>();
  private places(view: SideView): void {
    const { ctx } = this;
    // The important names first. A name that would lie on another moves up or down, and a small one that finds no room is left out.
    const used: Box[] = [];
    const signs = [...view.own, ...view.contacts].map((t): Box => { const c = this.px(t.at); return { x: c.x, y: c.y - this.rem * 1.2, w: this.rem * 2.2, h: this.rem * 2.6 }; }).concat(this.labels, this.reds());
    const free = (all: Box[], x: number, y: number, w: number, hgt: number) => !all.some((u) => Math.abs(x - u.x) < (w + u.w) / 2 && Math.abs(y - u.y) < (hgt + u.h) / 2);
    // Nothing under the dark panels: a name that shines through makes both hard to read.
    const hidden = (x: number, y: number, w: number) => this.panels.some((p) => y > p.top - 4 && y < p.bottom + 4 && x - w / 2 < p.right - this.rem && x + w / 2 > p.left + this.rem);
    for (const p of [...this.map.places].sort((a, b) => b.value - a.value)) {
      const at = this.px(p.at);
      if (at.x < -200 || at.y < -60 || at.x > this.canvas.clientWidth + 200 || at.y > this.canvas.clientHeight + 60) continue;
      const size = (1.15 + p.value * 0.16) * this.rem;
      ctx.font = `italic 400 ${size}px 'Old Standard', serif`;
      const wide = this.widthOf(p.name) + this.rem * 1.6;
      // Whole as long as the place itself is in the picture, and not half beyond the edge.
      const [W, H] = [this.canvas.clientWidth, this.canvas.clientHeight];
      const seen = at.x > 0 && at.y > 0 && at.x < W && at.y < H && wide < W * 0.8;
      const put = ([a, b]: readonly [number, number]) => { const [x, y] = [at.x + a * wide, at.y + b * size]; return seen ? { x: clamp(x, wide / 2 + 4, W - wide / 2 - 4), y: clamp(y, size * 0.7, H - size * 0.7) } : { x, y }; };
      const fits = (all: Box[]) => (w: readonly [number, number]) => { const c = put(w); return free(all, c.x, c.y, wide, size); };
      const ways = [this.moved.get(p.id) ?? [0, 0] as const, ...ASIDE].filter(fits(used));
      if (!ways.length && p.value === 1) continue;
      // Out from under our own signs as well, when there is room.
      const clear = ways.filter(fits(this.slips));
      const way = clear.find(fits(signs)) ?? clear[0];
      // Half a name that looks out from under a slip is worse than none for a few seconds.
      if (!way) continue;
      this.moved.set(p.id, way);
      Object.assign(at, put(way));
      if (hidden(at.x, at.y, wide)) continue;
      used.push({ x: at.x, y: at.y, w: wide, h: size });
      const holder = view.places.find((x) => x.id === p.id)?.holder ?? 'none';
      const colour = holder === view.side ? INKS.own : holder === 'none' ? INKS.chalk : holder === 'disputed' ? INKS.pick : INKS.enemy;
      const width = this.text(p.name, at.x, at.y, { size: 1.15 + p.value * 0.16, weight: 400, italic: true, font: "'Old Standard', serif" });
      const x = at.x - width / 2 - this.rem * 0.95;
      const h = this.rem * 1.05;
      ctx.fillStyle = colour;
      ctx.strokeStyle = INKS.dark;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x, at.y + h * 0.55);
      ctx.lineTo(x, at.y - h * 0.55);
      ctx.lineTo(x + h * 0.72, at.y - h * 0.25);
      ctx.lineTo(x + 1.6, at.y + h * 0.05);
      ctx.lineTo(x + 1.6, at.y + h * 0.55);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
    }
  }

  private order(t: TeamView, chosen: boolean): void {
    const pts = [t.at, ...(t.order === 'fire' || t.order === 'smoke' ? t.path : wayAhead(t.at, t.path))].map((p) => this.px(p));
    const colour = chosen ? INKS.pick : INKS.own;
    const alpha = chosen ? 1 : 0.5;
    if (t.order === 'fire' || t.order === 'smoke') {
      this.line(pts, colour, chosen ? 2.4 : 1.7, [2, 7], alpha);
      this.badge(pts.at(-1)!, t.order, colour, chosen);
      return;
    }
    if (t.order === 'hold' || t.order === 'ambush' || t.order === 'none') return;
    this.line(pts, colour, chosen ? 3 : 1.4, t.order === 'sneak' ? [3, 6] : t.order === 'fallBack' ? [11, 6] : [], alpha);
    const end = pts.at(-1)!;
    this.arrow(pts.at(-2)!, end, colour, chosen ? 11 : 8, chosen ? 3 : 1.6);
    if (t.order !== 'move' && Math.hypot(end.x - pts[0]!.x, end.y - pts[0]!.y) > this.rem * 4) this.badge({ x: end.x, y: end.y - this.rem * 1.35 }, t.order, colour, chosen);
  }
  /** What comes after the current order: thin, one after the other, each with its sign at the end. */
  private later(t: TeamView, chosen: boolean): void {
    let from = t.path.at(-1) ?? t.at;
    for (const l of t.later!) {
      const colour = chosen ? INKS.pick : INKS.own;
      const pts = [from, ...l.path].map((p) => this.px(p));
      // Orders that wait for a signal are a plan, and a plan is read as a whole: always with their sign and the number of the signal.
      const plan = l.signal !== undefined;
      if (l.path.length) this.line(pts, colour, chosen ? 2 : plan ? 1.7 : 1.3, [6, 6], chosen ? 0.9 : plan ? 0.8 : 0.45);
      if (chosen || (plan && l.path.length)) this.badge(pts.at(-1)!, l.order, colour, chosen);
      if (l.signal && l.path.length) {
        const end = pts.at(-1)!;
        this.text(String(l.signal), end.x + this.rem * 0.95, end.y - this.rem * 0.75, { size: 0.86, weight: 700, colour: INKS.pick });
      }
      if (l.path.length && l.order !== 'fire' && l.order !== 'smoke') from = l.path.at(-1)!;
    }
  }
  private badge(at: Vec2, kind: OrderKind, colour: string, chosen = false): void {
    const { ctx } = this;
    const r = this.rem * 0.82;
    ctx.beginPath();
    ctx.arc(at.x, at.y, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgb(18 24 21 / .82)';
    ctx.fill();
    ctx.strokeStyle = colour;
    ctx.lineWidth = chosen ? 2 : 1.3;
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.fillStyle = colour;
    paintOrderGlyph(ctx, kind, at.x, at.y, r * 1.45);
  }

  private preview(p: Preview): void {
    const { ctx } = this;
    if (p.rings) {
      this.ring(p.rings.at, p.rings.good, INKS.chalk, 1.6, [], 0, Math.PI * 2, 0.75);
      this.ring(p.rings.at, p.rings.max, INKS.chalk, 1.2, [3, 8], 0, Math.PI * 2, 0.5);
      const top = this.px({ x: p.rings.at.x, y: p.rings.at.y + p.rings.good });
      this.text(`Good to ${Math.round(p.rings.good)} m`, top.x, top.y - this.rem * 0.7, { size: 0.88, weight: 500 });
    }
    for (const a of p.arc ?? []) {
      const c = this.px(a.at);
      const edge = (d: number) => this.px({ x: a.at.x + Math.sin(a.facing + d) * a.radius, y: a.at.y + Math.cos(a.facing + d) * a.radius });
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      for (let i = -8; i <= 8; i++) { const e = edge((i / 8) * 0.8); ctx.lineTo(e.x, e.y); }
      ctx.closePath();
      ctx.fillStyle = 'rgb(243 205 92 / .13)';
      ctx.fill();
      this.ring(a.at, a.radius, INKS.pick, 2.6, [], a.facing - 0.8, a.facing + 0.8);
      this.line([c, edge(-0.8)], INKS.pick, 1.2, [3, 7], 0.8);
      this.line([c, edge(0.8)], INKS.pick, 1.2, [3, 7], 0.8);
      if (p.kind === 'ambush') { const e = edge(0); this.text(`Fire at ${Math.round(a.radius)} m`, e.x, e.y - this.rem * 0.9, { size: 0.9, colour: INKS.pick }); }
    }
    for (const l of p.lines) {
      const pts = [l.from, ...l.points];
      if (p.kind === 'fire' || p.kind === 'smoke') {
        this.line(pts.map((q) => this.px(q)), INKS.pick, 2.4, [2, 7]);
        this.badge(this.px(pts.at(-1)!), p.kind, INKS.pick, true);
        continue;
      }
      // Cut into short pieces so that each takes the colour of its danger.
      let total = 0;
      for (let i = 1; i < pts.length; i++) total += dist(pts[i - 1]!, pts[i]!);
      const steps = clamp(Math.ceil(total / 3), 1, 160);
      const at = (f: number): Vec2 => {
        let left = f * total;
        for (let i = 1; i < pts.length; i++) {
          const d = dist(pts[i - 1]!, pts[i]!);
          if (left <= d || i === pts.length - 1) {
            const k = d > 0 ? clamp(left / d, 0, 1) : 0;
            return { x: pts[i - 1]!.x + (pts[i]!.x - pts[i - 1]!.x) * k, y: pts[i - 1]!.y + (pts[i]!.y - pts[i - 1]!.y) * k };
          }
          left -= d;
        }
        return pts.at(-1)!;
      };
      const tone = (f: number) => DANGER.find((d) => (l.danger[Math.min(l.danger.length - 1, Math.floor(f * l.danger.length))] ?? 0) < d.below)!.colour;
      let run: Vec2[] = [this.px(at(0))];
      let colour = tone(0);
      for (let i = 1; i <= steps; i++) {
        const q = this.px(at(i / steps));
        run.push(q);
        const next = tone(Math.min(1, (i + 0.5) / steps));
        if (next !== colour || i === steps) {
          this.line(run, colour, colour === DANGER[0]!.colour ? 3.2 : 4.4, p.kind === 'sneak' ? [3, 6] : []);
          run = [q];
          colour = next;
        }
      }
      const end = this.px(pts.at(-1)!);
      this.arrow(this.px(at(0.97)), end, colour, 13, 3.4);
      for (const w of l.points.slice(0, -1)) {
        const q = this.px(w);
        ctx.beginPath();
        ctx.arc(q.x, q.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = INKS.pick;
        ctx.fill();
      }
    }
    if (p.posts?.length && p.lines.length) this.posts(p.posts, this.px(p.lines[0]!.points.at(-1)!));
    if (p.note && p.lines.length) {
      const end = this.px(p.lines[0]!.points.at(-1)!);
      this.text(p.note, end.x, end.y - this.rem * 1.5, { size: 0.9, colour: p.bad ? INKS.enemy : INKS.pick });
    }
    if (p.spot) {
      const sees = p.observer?.sees ?? true;
      this.ring(p.spot.at, p.spot.radius, sees ? INKS.pick : INKS.enemy, 2.4, [9, 6]);
      if (p.observer) {
        const c = this.px(p.spot.at);
        if (sees) this.line([this.px(p.observer.from, 1), c], INKS.chalk, 1.3, [2, 7], 0.8);
        this.text(p.observer.note, c.x, c.y + p.spot.radius * this.zoom + this.rem * 1.1, { size: 0.9, colour: sees ? INKS.pick : INKS.enemy });
      }
    }
  }

  /** Where they would lie around `end`, and a warning when there is nothing to lie behind. */
  private posts(all: Post[], end: Vec2): void {
    for (const q of all) this.post(q);
    // The dots say it already. In words only the warning.
    const place = placeWords(all);
    if (place?.bad) this.text(place.text, end.x, Math.max(end.y, ...all.map((q) => this.px(q.at).y)) + this.rem * 1.35, { size: 0.86, weight: 500, colour: INKS.enemy });
  }
  /** One man at the end of the way: full when something solid is in front of him, a ring when there is nothing but grass. */
  private post(q: Post): void {
    const { ctx } = this;
    const c = this.px(q.at);
    const r = clamp(this.zoom * 0.55, 3.2, 6);
    const good = q.cover >= COVERED && q.behind !== 'open';
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.fillStyle = good ? '#cfe0c0' : 'rgb(13 17 15 / .45)';
    ctx.fill();
    ctx.lineWidth = good ? 1.6 : 2.6;
    ctx.strokeStyle = good ? 'rgb(13 17 15 / .8)' : '#ff7a5c';
    ctx.stroke();
  }
  private sight(s: SightLine): void {
    const total = dist(s.from, s.to);
    const k = clamp(s.clear, 0, 1);
    const cut = { x: s.from.x + (s.to.x - s.from.x) * k, y: s.from.y + (s.to.y - s.from.y) * k };
    const [a, b, c] = [this.px(s.from, 1), this.px(cut), this.px(s.to)];
    this.line([a, b], INKS.chalk, 2.2);
    if (k < 0.99) {
      this.line([b, c], INKS.enemy, 2.2, [3, 7]);
      this.ring(cut, 1.2, INKS.enemy, 2.4);
    }
    this.text(`${Math.round(total)} m`, c.x, c.y + this.rem * 1.5, { size: 0.92 });
    this.text(s.note, c.x, c.y + this.rem * 2.6, { size: 0.84, weight: 500, colour: k < 0.99 ? INKS.enemy : INKS.chalk });
  }

  // ---------------------------------------------------------------- enemies

  /** When something was last learned about an enemy. One that was only heard has never been seen, so the screen remembers when his place became clearer. */
  private news = new Map<string, { at: Vec2; unsure: number; tick: number }>();
  known(c: Contact, tick: number): number {
    const n = this.news.get(c.id);
    if (!n || dist(n.at, c.at) > 1 || c.uncertainty < n.unsure - 0.5 || n.tick > tick) {
      const tock = { at: { ...c.at }, unsure: c.uncertainty, tick };
      this.news.set(c.id, tock);
      return Math.max(c.lastSeenTick, tick);
    }
    n.unsure = c.uncertainty;
    return Math.max(c.lastSeenTick, n.tick);
  }
  private words: { x: number; y: number; w: number; word: string }[] = [];
  private contact(c: Contact, tick: number): void {
    const { ctx } = this;
    const at = this.px(c.at);
    const age = (tick - this.known(c, tick)) / 10;
    const alpha = clamp(1 - age / 240, 0.38, 1);
    const kind = c.team ? kindOf(c.team) : GUESS_KIND[c.guess];
    const size = this.rem * (c.level === 'identified' ? 0.98 : 0.86);
    if (c.level === 'identified' && c.team) at.y -= this.lift();
    ctx.globalAlpha = alpha;
    // The ring is for what has just been heard or guessed. Of an old sign only the sign is left, or ten circles lie over each other.
    if (c.uncertainty > 3 && age < FRESH) this.ring(c.at, c.uncertainty, INKS.enemy, c.level === 'sound' ? 1.6 : 2, c.level === 'sound' ? [2, 9] : [10, 7], 0, Math.PI * 2, alpha);
    this.foes.push({ id: c.id, x: at.x - size * 2, y: at.y - size, w: size * 4, h: size * 2 + this.rem });
    // A diamond, so that own and enemy differ in shape and not only in colour.
    ctx.beginPath();
    ctx.moveTo(at.x, at.y - size);
    ctx.lineTo(at.x + size, at.y);
    ctx.lineTo(at.x, at.y + size);
    ctx.lineTo(at.x - size, at.y);
    ctx.closePath();
    ctx.fillStyle = c.level === 'identified' ? INKS.enemyFill : 'rgb(40 20 16 / .72)';
    ctx.globalAlpha = alpha;
    ctx.fill();
    ctx.setLineDash(c.level === 'identified' || c.level === 'seen' ? [] : [3, 3]);
    ctx.strokeStyle = c.level === 'identified' ? '#ffd9cd' : INKS.enemy;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = ctx.fillStyle = c.level === 'identified' ? '#fff' : INKS.enemy;
    ctx.lineWidth = 1.9;
    // The infantry cross would vanish against the diamond's edges, so glyphs are drawn small.
    paintTeamGlyph(ctx, kind === 'rifle' && c.level === 'sound' ? 'unknown' : kind, at.x, at.y, size * 0.92);
    ctx.globalAlpha = 1;
    if (this.zoom > 4 || c.level !== 'identified') {
      const old = age > 55 ? `, ${ago(age)}` : '';
      const name = c.team ? KIND_NAME[kindOf(c.team)] : GUESS_WORDS[c.guess];
      const word = c.level === 'sound' ? `${GUESS_WORDS[c.guess]}, heard${age > 55 ? ` ${ago(age)}` : ''}` : c.level === 'suspected' ? `${GUESS_WORDS[c.guess]}?${old}` : `${name}${old}`;
      if (this.zoom > 2.2 || age < 25) {
        // Enemies close together: the next word goes one line down, and the same word is not written twice.
        const line = this.rem * 0.98;
        let y = at.y + size + this.rem * 0.75;
        const wide = word.length * this.rem * 0.2;
        const near = (q: { x: number; y: number; w: number }) => Math.abs(q.x - at.x) < q.w + wide && Math.abs(q.y - y) < line;
        if (this.words.some((q) => near(q) && q.word === word)) return;
        for (let k = 0; k < 4 && this.words.some(near); k++) y += line;
        // Never cut off at the edge, as long as the sign itself is there.
        const edge = wide * 1.25 + 6;
        const x = at.x > 0 && at.x < this.canvas.clientWidth ? clamp(at.x, Math.min(edge, at.x + size * 3), Math.max(this.canvas.clientWidth - edge, at.x - size * 3)) : at.x;
        this.words.push({ x, y, w: wide, word });
        this.text(word, x, y, { size: 0.88, weight: 500, colour: '#ffc4b4' });
      }
    }
  }

  // ---------------------------------------------------------------- own teams

  /** Tags float above the men when close, and stand on them when far away. */
  private lift(): number {
    return clamp((this.zoom - 1.6) * 5.2, 0, 1) * this.rem * 2.1;
  }
  private ghost(g: NonNullable<MarkState['ghost']>): void {
    const { ctx } = this;
    const p = this.px(g.at);
    // The sign goes up a little, so that it does not lie on the men.
    if (g.allowed && g.posts?.length) { this.posts(g.posts, p); p.y -= this.rem * 1.9; }
    const w = this.rem * 2.3;
    ctx.strokeStyle = ctx.fillStyle = g.allowed ? '#f1efdd' : '#5a1a10';
    ctx.globalAlpha = 0.94;
    ctx.fillRect(p.x - w / 2, p.y - w * 0.33, w, w * 0.66);
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.beginPath();
    ctx.rect(p.x - w / 2, p.y - w * 0.33, w, w * 0.66);
    ctx.clip();
    ctx.strokeStyle = ctx.fillStyle = g.allowed ? '#20261f' : '#ffb7a3';
    ctx.lineWidth = 1.9;
    paintTeamGlyph(ctx, g.kind, p.x, p.y, w);
    ctx.restore();
    ctx.strokeStyle = g.allowed ? INKS.pick : INKS.enemy;
    ctx.lineWidth = 2.6;
    ctx.strokeRect(p.x - w / 2, p.y - w * 0.33, w, w * 0.66);
    if (!g.allowed) this.text('Outside our area', p.x, p.y + w * 0.7, { size: 0.86, colour: INKS.enemy });
  }
  /** Whoever rides on a tank stands beside its sign, not on it. 0 = on foot. */
  private seat(t: TeamView, s: MarkState): number {
    return t.rides ? s.view.own.filter((o) => o.rides === t.rides).findIndex((o) => o.id === t.id) + 1 : 0;
  }
  /** Two teams at one gate: neither sign may hide the other. Each moves a little, and slowly, so that nothing jumps. */
  private aside = new Map<string, Vec2>();
  private spread(own: TeamView[], s: MarkState): void {
    const w = this.rem * 1.7;
    const [W, H] = [this.canvas.clientWidth, this.canvas.clientHeight];
    // Always in the same order, or two that stand on one point would change sides when one of them is chosen.
    const here = own.map((t) => ({ t, at: this.px(t.at) })).filter(({ at }) => at.x > -60 && at.y > -60 && at.x < W + 60 && at.y < H + 60).sort((a, b) => (a.t.id < b.t.id ? -1 : 1));
    const to = moveApart(here.map(({ t, at }) => ({ x: at.x + this.seat(t, s) * w * 1.12, y: at.y, w: w + 5, h: w * 0.66 + 15 })), this.rem * 5);
    const now = new Map<string, Vec2>();
    here.forEach(({ t }, i) => {
      const was = this.aside.get(t.id);
      const goal = to[i]!;
      now.set(t.id, was ? { x: was.x + (goal.x - was.x) * 0.18, y: was.y + (goal.y - was.y) * 0.18 } : goal);
    });
    this.aside = now;
  }
  private team(t: TeamView, s: MarkState): void {
    const { ctx } = this;
    const up = t.soldiers.filter(standing).length;
    const foot = this.px(t.at);
    if (foot.x < -60 || foot.y < -60 || foot.x > this.canvas.clientWidth + 60 || foot.y > this.canvas.clientHeight + 60) return;
    const chosen = s.selected.has(t.id);
    const near = s.hover === t.id;
    const lost = (up === 0 && !t.vehicle) || (s.hosts !== undefined && !chosen && !s.hosts.has(t.id));
    const lift = this.lift();
    const w = this.rem * (chosen ? 1.95 : 1.7);
    const h = w * 0.66;
    const seat = this.seat(t, s);
    const aside = this.aside.get(t.id) ?? { x: 0, y: 0 };
    const x = foot.x + seat * w * 1.12 + aside.x;
    const y = foot.y - lift + aside.y;
    this.tags.push({ id: t.id, x: x - w / 2, y: y - h / 2, w, h });
    ctx.globalAlpha = lost ? 0.5 : 1;
    if ((lift > h || Math.hypot(aside.x, aside.y) > h * 0.8) && !seat) {
      ctx.strokeStyle = chosen ? INKS.pick : INKS.own;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y + h / 2);
      ctx.lineTo(foot.x, foot.y - (lift > h ? this.rem * 0.35 : 0));
      ctx.stroke();
    }
    ctx.fillStyle = 'rgb(13 17 15 / .5)';
    ctx.fillRect(x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4);
    ctx.fillStyle = chosen ? '#f1efdd' : INKS.ownFill;
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - w / 2, y - h / 2, w, h);
    ctx.clip();
    ctx.strokeStyle = ctx.fillStyle = chosen ? '#20261f' : '#e8f1fb';
    ctx.lineWidth = 1.9;
    paintTeamGlyph(ctx, signOf(t), x, y, w);
    ctx.restore();
    ctx.strokeStyle = chosen ? INKS.pick : near ? '#fff' : INKS.own;
    ctx.lineWidth = chosen ? 2.6 : 1.3;
    ctx.strokeRect(x - w / 2, y - h / 2, w, h);
    // The sergeant who has taken the platoon over: a pennant on his sign.
    if (t.acting) {
      const top = y - h / 2;
      ctx.beginPath();
      ctx.moveTo(x - w / 2, top);
      ctx.lineTo(x - w / 2, top - this.rem * 0.85);
      ctx.lineTo(x - w / 2 + this.rem * 0.95, top - this.rem * 0.57);
      ctx.lineTo(x - w / 2, top - this.rem * 0.3);
      ctx.strokeStyle = 'rgb(13 17 15 / .8)';
      ctx.lineWidth = 3.4;
      ctx.stroke();
      ctx.strokeStyle = ctx.fillStyle = chosen ? INKS.pick : INKS.chalk;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fill();
    }
    // Men still standing, as small strokes under the tag.
    const n = t.soldiers.length;
    const gap = Math.min(5, w / Math.max(1, n));
    // On a dark plate, or nobody could count them on snow and stubble.
    ctx.fillStyle = 'rgb(13 17 15 / .74)';
    ctx.fillRect(x - w / 2 - 0.6, y + h / 2 + 0.6, w + 1.2, 10.4);
    t.soldiers.forEach((m, i) => {
      ctx.fillStyle = m.health === 'fit' ? INKS.chalk : m.health === 'wounded' ? INKS.pick : 'rgb(240 140 120 / .9)';
      const mx = x + (i - (n - 1) / 2) * gap - 1.2;
      const tall = standing(m) ? 6 : 2;
      ctx.fillStyle = standing(m) ? ctx.fillStyle : 'rgb(255 143 116 / .9)';
      ctx.fillRect(mx, y + h / 2 + 3 + (6 - tall), 2.4, tall);
    });
    ctx.globalAlpha = 1;
    if (s.quiet) return;
    if (t.status.tone === 'trouble') {
      ctx.fillStyle = INKS.enemy;
      ctx.strokeStyle = 'rgb(13 17 15 / .8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + w / 2, y - h / 2, this.rem * 0.36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fill();
      ctx.fillStyle = '#2a0f09';
      ctx.fillRect(x + w / 2 - 1, y - h / 2 - this.rem * 0.22, 2, this.rem * 0.24);
      ctx.fillRect(x + w / 2 - 1, y - h / 2 + this.rem * 0.1, 2, 2);
    }
    const badge = chosen && (t.order === 'hold' || t.order === 'ambush') ? t.order : null;
    if (badge) this.badge({ x: x + w / 2 + this.rem * 1.1, y }, badge, INKS.pick, true);
    const shown = chosen || near || (s.names && this.zoom > 6 && !seat);
    // The strokes of the men hang below the sign and belong to it. A sign without a name still keeps its place free from the names of others.
    const name = shown ? [teamLabel(t), leaderOf(t)] as const : ['', ''] as const;
    ctx.font = `600 ${NAME * this.rem}px Overpass, sans-serif`;
    this.named.push({ id: t.id, sign: { x, y: y + 5, w: w + 4, h: h + 12 }, above: -h / 2 - 5 - this.rem * (t.acting ? 1.35 : 0.72), right: this.rem * (badge ? 2.2 : t.status.tone === 'trouble' ? 0.6 : 0.35),
      wide: shown ? this.widthOf(name[0]) : 0, short: shown ? this.widthOf(name[1]) : 0, must: near || (chosen && s.selected.size === 1), name, chosen });
  }
  private named: (Naming & { name: readonly [string, string]; chosen: boolean })[] = [];
  private spots = new Map<string, Spot>();
  /** The words below the red signs. */
  private reds(): Box[] { return this.words.map((q) => ({ x: q.x, y: q.y, w: q.w * 2.3, h: this.rem })); }
  /** From a slip that had no room beside its team to the team. */
  leads: { from: Vec2; to: Vec2; loss: boolean }[] = [];
  /** Slips with news that lie on the map now. Names keep out from under them. */
  slips: Box[] = [];
  /** Where names of own teams stand in this picture. Names of places keep out of their way. */
  private labels: Box[] = [];
  private names(): void {
    const tall = this.rem * NAME * 1.12;
    // The chosen ones choose first.
    const list = [...this.named].sort((a, b) => Number(b.must) - Number(a.must) || Number(b.chosen) - Number(a.chosen));
    const spots = placeNames(list, tall, this.spots, [...this.slips, ...this.panels.map((b) => ({ x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2, w: b.right - b.left, h: b.bottom - b.top })), ...this.reds(), ...this.foes.map((f) => ({ x: f.x + f.w / 2, y: f.y + f.h / 2, w: f.w, h: f.h }))], { w: this.canvas.clientWidth, h: this.canvas.clientHeight });
    this.labels = [];
    for (const n of list) {
      const at = spots.get(n.id);
      if (!at) continue;
      this.text(n.name[at.short ? 1 : 0], at.x, at.y, { size: NAME, colour: n.chosen ? INKS.pick : INKS.chalk });
      this.labels.push({ x: at.x, y: at.y, w: at.short ? n.short : n.wide, h: tall });
    }
  }
}
