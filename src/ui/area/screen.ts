import type { Battlegroup, CampaignOrder, CampaignState, Phase, Region, Side, Vec2 } from '../../shared/index.ts';
import { clamp, dist } from '../../shared/index.ts';
import { audio } from '../../audio/index.ts';
import { campaign, goalsOf } from '../../campaign/index.ts';
import { sim } from '../../sim/index.ts';
import type { Screen } from '../app.ts';
import { everyFrame, h, hideTip } from '../parts/dom.ts';
import type { Child } from '../parts/dom.ts';
import { teamSymbol } from '../parts/icons.ts';
import { WEATHER, count, other, shortTeam } from '../game/words.ts';
import { drawArea, frontLines, loadArea, regionAt, regionGrid } from './areaSheet.ts';
import { companyBook } from './book.ts';
import { mapgen } from '../../mapgen/index.ts';
import { SheetView } from '../parts/sheet.ts';
import { dateOf, shortGroup } from './names.ts';
import './campaign.css';

const BLUE = '#2a5ea8';
const RED = '#b23a29';
const PHASE: Record<Phase, string> = { morning: 'Morning', afternoon: 'Afternoon', night: 'Night' };
const STANCE: Record<Battlegroup['stance'], { name: string; does: string }> = {
  attack: { name: 'Attack', does: 'Ready to go forward. No time to dig.' },
  hold: { name: 'Hold and dig in', does: 'Better positions every hour they stay.' },
  rest: { name: 'Rest', does: 'Tired men recover and replacements arrive. Bad if they are attacked.' },
  support: { name: 'Support a neighbour', does: 'Lends teams to the battle next door.' },
  scout: { name: 'Send out patrols', does: 'Shows what the enemy has beside us, for some risk.' },
};
const TERRAIN: Record<Region['terrain'], string> = { bocage: 'Hedgerow fields', village: 'Village', town: 'Town', ridge: 'High ground', river: 'River crossing', open: 'Open ground', valley: 'Low, wet ground' };

const orderKey = (o: CampaignOrder): string => JSON.stringify(o);
const groupOf = (o: CampaignOrder): string | null => ('group' in o ? o.group : null);

export interface CampaignOptions {
  state: CampaignState;
  /** The map as the player saw it last. What changed since then is shown as movement and news. */
  before?: CampaignState | undefined;
  /** Ends the phase with these orders. The app plays the battles and comes back with a new screen. */
  advance: (orders: CampaignOrder[]) => void;
  menu: () => void;
  save: () => Promise<void>;
}

/** The whole area as a staff map: who holds what, own groups with their orders, enemies we know about. */
export function campaignScreen(o: CampaignOptions): Screen {
  const { state } = o;
  const def = campaign.campaigns[state.def]!;
  const me = state.player;
  const foe = other(me);
  const region = (id: string) => def.regions.find((r) => r.id === id)!;
  const grid = regionGrid(def);
  const front = frontLines(def, grid, state.holders);
  const allowed = campaign.allowed(state, me);
  const orders = new Map<string, CampaignOrder>();
  for (const [id, r] of Object.entries(state.assigned ?? {})) { const same = allowed.find((a) => a.type === 'assignSupport' && a.asset === id && a.region === r); if (same) orders.set(`s-${id}`, same); }
  const goals = goalsOf(state.def);
  /** A battery that waits for a region. */
  let battery: string | null = null;
  let chosen: string | null = state.groups.find((g) => g.side === me && allowed.some((a) => groupOf(a) === g.id))?.id ?? null;
  let lookingAt: string | null = null;
  let hover: string | null = null;
  let base: HTMLCanvasElement | null = null;
  let scale = 1;
  let dpr = 1;
  let rem = 16;
  let clock = 0;

  const canvas = h<HTMLCanvasElement>('canvas.area-map');
  const left = h('div.margin.orders-page');
  const right = h('aside.region-page.scroll');
  const news = o.before ? state.diary.slice(o.before.diary.length) : [];
  const slip = news.length ? h('aside.news.paper', null, h('p.head', null, 'Since then'), news.slice(-5).map((d) => h('p', null, d.text)), h('button.link', { type: 'button', onclick: () => { slip?.remove(); audio.ui('page'); } }, 'Put it away')) : null;
  const el = h('main.screen.paper.campaign-screen', null, left, h('figure.neat', null, canvas, slip), right);
  const own = () => state.groups.filter((g) => g.side === me);
  const at = (p: Vec2): Vec2 => ({ x: p.x * scale, y: (1000 - p.y) * scale });
  /** Where a group's marker stands. Several in one region stand beside each other, the enemy above our own. */
  const place = (st: CampaignState): Map<string, Vec2> => {
    const out = new Map<string, Vec2>();
    for (const r of def.regions) {
      for (const side of [me, foe]) {
        const here = st.groups.filter((g) => g.region === r.id && g.side === side && (side === me || st.intel[me].some((i) => i.group === g.id && i.region === r.id)));
        here.forEach((g, i) => out.set(g.id, { x: r.centre.x + (i - (here.length - 1) / 2) * 46, y: r.centre.y + (side === me ? -34 : 34) }));
      }
    }
    return out;
  };
  const spots = place(state);
  const from = o.before ? place(o.before) : null;
  const oldFront = o.before ? frontLines(def, grid, o.before.holders) : null;
  /** 0 to 1 while the last phase is played back on the map. */
  const played = () => (o.before ? clamp((clock - 0.35) / 1.5, 0, 1) : 1);
  const ease = (t: number) => t * t * (3 - 2 * t);
  const standing = (id: string): Vec2 => {
    const b = spots.get(id)!;
    const a = from?.get(id);
    const t = ease(played());
    return a && t < 1 ? { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t } : b;
  };
  function known(id: string): { confidence: number; day: number } | undefined {
    return state.intel[me].filter((i) => i.group === id && i.region === state.groups.find((g) => g.id === id)?.region).sort((a, b) => b.day - a.day)[0];
  }

  // ---------------------------------------------------------------- left: the day and its orders
  const words = (c: CampaignOrder): string => {
    if (c.type === 'move') { const to = region(c.to); if (to.base) return `Goes back to ${to.name.charAt(0).toLowerCase() + to.name.slice(1)}`; return state.holders[c.to] === foe ? `Attacks ${to.name}` : `Moves to ${to.name}`; }
    if (c.type === 'stance') return `${STANCE[c.stance].name}${c.target ? `: ${region(c.target)?.name ?? c.target}` : ''}`;
    if (c.type === 'relieve') return `Relieves ${state.groups.find((g) => g.id === c.other)?.name ?? 'a group'}`;
    return `Shells for ${region(c.region).name}`;
  };
  function drawLeft(): void {
    const coming = (state.coming ?? []).filter((c) => c.group.side === me);
    const free = own().filter((g) => !orders.has(g.id));
    const phase = PHASE[state.phase].toLowerCase();
    left.replaceChildren(...[
      h('header', null, h('p.head', null, def.name), h('h1.map-title', null, dateOf(def.startDate, state.day)), h('p', null, h('b', null, `${PHASE[state.phase]}, day ${state.day} of ${def.days}. `), WEATHER[state.weather].name, '.'), h('p.aim', null, h('b', null, 'Our aim. '), goals.text[me])),
      h('div.middle.scroll', null, ...[
      h('section.groups', null, h('h2.head.with-key', null, 'Our battlegroups', h('small', null, 'supply, strength')), own().map((g) => {
        const order = orders.get(g.id);
        return h('button.group', { type: 'button', 'aria-pressed': String(g.id === chosen), onclick: () => choose(g.id) }, h('b', null, g.name), h('span.bars', null, bar('Supply', g.supply), bar('Strength', strength(g))),
          h('span.what', { 'data-set': order ? '' : undefined }, order ? words(order) : `${STANCE[g.stance].name}, ${region(g.region).name}`));
      })),
      state.support[me].length ? h('section.batteries', null, h('h2.head', null, 'On call'), state.support[me].map((a) => {
        const c = orders.get(`s-${a.id}`);
        return h('button.group', { type: 'button', disabled: a.missions === 0, 'aria-pressed': String(battery === a.id), tip: 'Click, then click the region it shall fire for.', onclick: () => { battery = battery === a.id ? null : a.id; lookingAt = null; audio.ui('click'); draw(); } },
          h('b', null, supportWord(a.id)), h('span.what', { 'data-set': c ? '' : undefined }, battery === a.id ? 'Choose a region on the map' : c?.type === 'assignSupport' ? region(c.region).name : 'Not assigned'));
      })) : null,
      coming.length ? h('p.coming', null, coming.map((c) => `${c.group.name} arrives on ${dateOf(def.startDate, c.day)}. `)) : null,
      h('section.diary', null, h('h2.head', null, 'Diary'), [...state.diary].reverse().slice(0, 14).map((d) => h('p', null, h('time', null, `${dateOf(def.startDate, d.day)}, ${PHASE[d.phase].toLowerCase()}`), d.text)), state.diary.length ? null : h('p', null, def.intro))].filter((x) => x !== null)),
      h('div.actions', null, h('button.btn.big', { type: 'button', onclick: menu }, 'Menu'), h('button.btn.big.main', { type: 'button', tip: free.length ? `${count(free.length, 'battlegroup')} without a new order will do what they do now.` : 'All have their orders.', onclick: () => { audio.ui('page'); o.advance([...orders.values()]); } }, `End the ${phase}`))].filter((x) => x !== null));
  }
  const strength = (g: Battlegroup): number => { const men = g.teams.flatMap((t) => t.soldiers); return men.length ? men.filter((m) => m.health === 'fit' || m.health === 'lightWound').length / men.length : 0; };
  const bar = (label: string, v: number): HTMLElement => h('i', { style: `--v:${clamp(v, 0, 1)}`, 'data-low': v < 0.35 ? '' : undefined, title: `${label} ${Math.round(v * 100)}%` }, label);

  // ---------------------------------------------------------------- right: the chosen group or region
  function drawRight(): void {
    const g = state.groups.find((x) => x.id === chosen && x.side === me);
    const r = lookingAt ? region(lookingAt) : g ? region(g.region) : null;
    const parts: Child[] = [];
    if (g && !lookingAt) {
      const can = allowed.filter((a) => groupOf(a) === g.id);
      const now = orders.get(g.id);
      const button = (c: CampaignOrder, title: string, note: string) => h('button.order-line', { type: 'button', 'aria-pressed': String(now !== undefined && orderKey(now) === orderKey(c)), onclick: () => give(g.id, c) }, h('b', null, title), h('span', null, note));
      /** One order with several places to choose between. */
      const chips = (title: string, note: string, list: CampaignOrder[], name: (c: CampaignOrder) => string) => (list.length ? h('div.order-line.many', { 'data-on': list.some((c) => now && orderKey(now) === orderKey(c)) ? '' : undefined }, h('b', null, title), h('span', null, note),
        h('div.chips', null, list.map((c) => h('button', { type: 'button', 'aria-pressed': String(now !== undefined && orderKey(now) === orderKey(c)), onclick: () => give(g.id, c) }, name(c))))) : null);
      const moves = can.filter((c) => c.type === 'move');
      const stances = can.filter((c) => c.type === 'stance');
      const men = g.teams.flatMap((t) => t.soldiers).filter((m) => m.health === 'fit' || m.health === 'lightWound').length;
      const line = campaign.supplyLine ? campaign.supplyLine(state, g.id) : undefined;
      const kinds = new Map<string, number>();
      for (const t of g.teams) kinds.set(t.template, (kinds.get(t.template) ?? 0) + 1);
      parts.push(
        h('header', null, h('p.quiet', null, region(g.region).name), h('h2.map-title', null, g.name), g.story ? h('p', { style: 'font-style:italic' }, g.story) : null, line === null ? h('p.no-way', null, 'Cut off. Nothing reaches them.') : null, h('p', null, `${count(men, 'man', 'men')} in ${count(g.teams.length, 'team')}. ${g.digIn > 0.7 ? 'Deep in the ground. ' : g.digIn > 0.3 ? 'Dug in. ' : ''}${g.supply < 0.35 ? 'Short of everything. ' : g.supply < 0.7 ? 'Supplies are getting low. ' : 'Well supplied. '}${g.cohesion < 0.4 ? 'Close to breaking.' : g.cohesion < 0.7 ? 'Tired.' : 'In good order.'}`)),
        h('section', null, h('h3', null, 'Orders'), moves.map((c) => button(c, words(c), roadWord(g.region, c.to))),
          (['scout', 'support'] as const).map((k) => chips(STANCE[k].name, STANCE[k].does, stances.filter((c) => c.stance === k), (c) => region(c.type === 'stance' ? c.target ?? '' : '')?.name ?? 'Here')),
          chips('Relieve', 'Takes over their positions, so that they can go back.', can.filter((c) => c.type === 'relieve'), (c) => (c.type === 'relieve' ? state.groups.find((x) => x.id === c.other)?.name ?? '' : '')),
          stances.filter((c) => c.stance !== 'scout' && c.stance !== 'support').map((c) => button(c, words(c), STANCE[c.stance].does)),
          can.length ? null : h('p.quiet', null, state.phase === 'night' ? 'The men sleep, if they are let.' : 'No orders possible now.')),
        h('section', null, h('h3.with-key', null, 'Teams', h('button.link.small', { type: 'button', onclick: () => { audio.ui('page'); openBook(g); } }, 'Meet the men')), h('ul.kinds', null, [...kinds].map(([id, n]) => { const d = sim.templates[id]; return d ? h('li', null, teamSymbol(d.kind), h('span', null, shortTeam(d.name)), h('b', null, n)) : null; }))));
    }
    if (r && (lookingAt || !g)) {
      const holder = state.holders[r.id];
      const seen = state.groups.filter((x) => x.region === r.id && x.side === foe).map((x) => ({ x, k: known(x.id) })).filter((q) => q.k);
      const shells = allowed.filter((a) => a.type === 'assignSupport' && a.region === r.id);
      const go: CampaignOrder | null = g && r.id !== g.region ? { type: 'move', group: g.id, to: r.id } : null;
      const no = go && !allowed.some((a) => orderKey(a) === orderKey(go)) ? campaign.explain?.(state, go) : null;
      parts.push(h('header', null, h('p.quiet', null, r.base ? 'Behind the front.' : `${TERRAIN[r.terrain]}. ${holder === me ? 'Held by us' : holder === foe ? 'Held by the enemy' : 'Held by nobody'}.`), h('h2.map-title', null, r.name), h('p', null, r.note), no ? h('p.no-way', null, h('b', null, g!.name), ` cannot go there: ${no.charAt(0).toLowerCase()}${no.slice(1).replace(/\.$/, '')}.`) : null),
        h('section', null, h('h3', null, 'The enemy here'), seen.length ? seen.map((q) => h('p', null, h('b', null, q.x.name), `. ${q.k!.confidence > 0.75 ? 'Certain' : q.k!.confidence > 0.4 ? 'Probably' : 'A guess'}, from ${q.k!.day === state.day ? 'today' : dateOf(def.startDate, q.k!.day)}.`)) : h('p.quiet', null, holder === me ? 'None that we know of.' : 'We know nothing. A patrol from next door could find out.')),
        shells.length ? h('section', null, h('h3', null, 'Shells for a battle here'), shells.map((c) => { const id = c.type === 'assignSupport' ? c.asset : ''; const on = orders.get(`s-${id}`); return h('button.order-line', { type: 'button', 'aria-pressed': String(on !== undefined && orderKey(on) === orderKey(c)), onclick: () => give(`s-${id}`, c) }, h('b', null, supportWord(id)), h('span', null, 'Fires in this region until the next phase.')); })) : null,
        showGround(r), chosen ? h('button.link', { type: 'button', onclick: () => { lookingAt = null; draw(); } }, 'Back to the battlegroup') : null);
    }
    right.replaceChildren(...parts.flat().filter((x): x is Node => x instanceof Node));
    if (!parts.length) right.append(h('p.quiet', null, 'Choose a battlegroup, or a place on the map.'));
  }
  const supportWord = (id: string): string => { const a = state.support[me].find((s) => s.id === id); return a ? `${{ mortarBattery: 'Mortars', howitzerBattery: 'Howitzers', airStrike: 'Aircraft', smokeBarrage: 'Smoke shells', flares: 'Flares' }[a.kind]}, ${count(a.missions, 'mission')}` : id; };
  const roadWord = (a: string, b: string): string => { const r = def.roads.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a)); return r ? { main: 'Along the main road.', minor: 'By small roads, slowly.', bridge: 'Over the bridge.' }[r.kind] : 'Across country.'; };

  let book: HTMLElement | null = null;
  const openBook = (g: Battlegroup) => { book = companyBook(state, g, () => { book?.remove(); book = null; audio.ui('page'); }); el.append(book); };
  /** The ground of a place, so that you know what you order. Built once per visit. */
  let ground: { id: string; view: SheetView; el: HTMLElement } | null = null;
  function showGround(r: Region): HTMLElement | null {
    if (r.base || !r.battleMap) return null;
    if (ground?.id === r.id) return ground.el;
    ground?.view.dispose();
    ground = null;
    const box = h('div.ground', null, h('p.quiet', null, 'Unfolding the map…'));
    setTimeout(() => void mapgen.loadMap(r.battleMap).then((map) => {
      if (!box.isConnected) return;
      const view = new SheetView(map, { scars: state.scars[r.id] ?? map.before });
      ground = { id: r.id, view, el: box };
      box.replaceChildren(view.el);
    }), 30);
    return box;
  }

  // ---------------------------------------------------------------- choosing
  function choose(id: string): void { battery = null; chosen = id; lookingAt = null; audio.ui('click'); draw(); }
  function give(key: string, c: CampaignOrder): void {
    const now = orders.get(key);
    if (now && orderKey(now) === orderKey(c)) { orders.delete(key); audio.ui('click'); } else { orders.set(key, c); audio.ui('confirm'); }
    draw();
  }
  function draw(): void { hideTip(); drawLeft(); drawRight(); }
  const pointed = (e: MouseEvent): { group?: string; region?: string } => {
    const p = { x: e.offsetX, y: e.offsetY };
    const near = [...spots].map(([id, s]) => ({ id, d: dist(at(s), p) })).sort((a, b) => a.d - b.d)[0];
    const r = regionAt(grid, { x: p.x / scale, y: 1000 - p.y / scale });
    return { ...(near && near.d < rem * 1.6 && { group: near.id }), ...(r >= 0 && { region: def.regions[r]!.id }) };
  };
  canvas.addEventListener('pointermove', (e) => { const p = pointed(e); hover = p.region ?? null; canvas.style.cursor = p.group || p.region ? 'pointer' : ''; });
  canvas.addEventListener('pointerleave', () => { hover = null; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    const p = pointed(e);
    if (battery) {
      const fire = allowed.find((a) => a.type === 'assignSupport' && a.asset === battery && a.region === p.region);
      const id = battery;
      if (fire) { battery = null; return give(`s-${id}`, fire); }
      audio.ui('refuse');
      return;
    }
    const g = p.group ? state.groups.find((x) => x.id === p.group) : undefined;
    if (e.button === 0 && g?.side === me) return choose(g.id);
    // With a group chosen, a click on ground it can reach is the order.
    const move = p.region && chosen && allowed.find((a) => a.type === 'move' && a.group === chosen && a.to === p.region);
    if (move) return give(chosen!, move);
    if (p.region) { lookingAt = p.region; audio.ui('click'); draw(); }
  });

  // ---------------------------------------------------------------- the map
  const layout = () => {
    rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    dpr = Math.min(devicePixelRatio || 1, 2);
    const size = canvas.clientWidth;
    if (!size) return;
    canvas.width = canvas.height = Math.round(size * dpr);
    scale = size / 1000;
    void loadArea(def).then((area) => { base = drawArea(def, area, canvas.width, rem * dpr); });
  };
  const watch = new ResizeObserver(layout);
  watch.observe(canvas);

  const pencil = (ctx: CanvasRenderingContext2D, pts: Vec2[], colour: string, width: number, alpha = 0.75) => {
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = colour;
    for (const [w, a] of [[width, alpha * 0.75], [width * 0.5, alpha * 0.6]] as const) {
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.lineWidth = w;
      ctx.globalAlpha = a;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
  /** Bent a little, as drawn by hand, and kept clear of both markers. */
  const arrow = (ctx: CanvasRenderingContext2D, a: Vec2, b: Vec2, colour: string, width: number, alpha: number, dash?: number[]) => {
    const d = dist(a, b);
    const n = { x: -(b.y - a.y) / d, y: (b.x - a.x) / d };
    const pts: Vec2[] = [];
    for (let i = 0; i <= 14; i++) { const t = 0.12 + (i / 14) * 0.7; const lift = Math.sin(t * Math.PI) * d * 0.09; pts.push({ x: a.x + (b.x - a.x) * t + n.x * lift, y: a.y + (b.y - a.y) * t + n.y * lift }); }
    if (dash) ctx.setLineDash(dash);
    pencil(ctx, pts, colour, width, alpha);
    ctx.setLineDash([]);
    const e = pts.at(-1)!; const s = pts.at(-3)!; const w = Math.atan2(e.y - s.y, e.x - s.x);
    pencil(ctx, [{ x: e.x - Math.cos(w - 0.5) * width * 3.4, y: e.y - Math.sin(w - 0.5) * width * 3.4 }, e, { x: e.x - Math.cos(w + 0.5) * width * 3.4, y: e.y - Math.sin(w + 0.5) * width * 3.4 }], colour, width, alpha);
  };
  const paint = (dt: number) => {
    clock += dt;
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (base) ctx.drawImage(base, 0, 0); else { ctx.fillStyle = '#e4e3d4'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const outline = (r: Region) => { ctx.beginPath(); r.outline.forEach((p, i) => { const q = at(p); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); }); ctx.closePath(); };
    for (const r of def.regions) {
      outline(r);
      const by = state.holders[r.id];
      ctx.fillStyle = by === me ? 'rgb(42 94 168 / .1)' : by === foe ? 'rgb(178 58 41 / .08)' : 'transparent';
      ctx.fill();
      ctx.setLineDash([5, 6]);
      ctx.strokeStyle = 'rgb(32 38 31 / .38)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const id of [hover, lookingAt]) if (id) { outline(region(id)); ctx.fillStyle = 'rgb(237 196 82 / .2)'; ctx.fill(); ctx.strokeStyle = 'rgb(143 103 8 / .7)'; ctx.lineWidth = 1.6; ctx.stroke(); }
    if (battery) for (const a of allowed) if (a.type === 'assignSupport' && a.asset === battery) { outline(region(a.region)); ctx.fillStyle = `rgb(237 196 82 / ${a.region === hover ? 0.42 : 0.22})`; ctx.fill(); ctx.strokeStyle = 'rgb(143 103 8 / .8)'; ctx.lineWidth = 2; ctx.stroke(); }
    // The front, two pencils side by side.
    // The allied side lies on the left of every line, and blue is always our own side.
    const own = me === 'allied' ? 3.4 : -3.4;
    const t = played();
    for (const [lines, alpha] of [[oldFront ?? [], 1 - t], [front, t]] as const) for (const l of lines) {
      if (alpha < 0.02) continue;
      const pts = l.map(at);
      const off = (d: number) => pts.map((p, i) => { const a = pts[Math.max(0, i - 2)]!; const b = pts[Math.min(pts.length - 1, i + 2)]!; const n = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: p.x + ((b.y - a.y) / n) * d, y: p.y - ((b.x - a.x) / n) * d }; });
      pencil(ctx, off(own), BLUE, 5.5, 0.95 * alpha);
      pencil(ctx, off(-own), RED, 5.5, 0.95 * alpha);
    }
    // Supply creeps along the roads we hold.
    ctx.strokeStyle = 'rgb(41 89 156 / .8)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([2, 11]);
    ctx.lineDashOffset = -clock * 9;
    for (const [a, b] of supplyRoads(me)) { const p = at(region(a).centre); const q = at(region(b).centre); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
    ctx.setLineDash([]);
    const mine = state.groups.find((x) => x.id === chosen);
    const way = mine && campaign.supplyLine?.(state, mine.id);
    if (way && way.length > 1) pencil(ctx, way.map((id) => at(region(id).centre)), BLUE, 4, 0.55);
    names(ctx);
    // What the chosen group may do, and what has been ordered.
    const g = state.groups.find((x) => x.id === chosen);
    if (g) for (const a of allowed) if (a.type === 'move' && a.group === g.id && !(orders.get(g.id) === a)) arrow(ctx, at(spots.get(g.id)!), at(region(a.to).centre), hover === a.to ? '#c98f00' : BLUE, hover === a.to ? 5 : 3, hover === a.to ? 0.9 : 0.5, [9, 9]);
    for (const [id, c] of orders) if (c.type === 'move' && spots.has(id)) arrow(ctx, at(spots.get(id)!), at(region(c.to).centre), BLUE, 8, 1);
    for (const x of state.groups) if (spots.has(x.id)) marker(ctx, x);
  };
  /** Region names, larger than the printed ones, in ink. */
  const names = (ctx: CanvasRenderingContext2D) => {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const r of def.regions) {
      if (r.base) continue;
      const p = at(r.centre);
      ctx.font = `${r.value === 3 ? 700 : 400} ${rem * (1 + r.value * 0.13)}px 'Old Standard', serif`;
      ctx.strokeStyle = 'rgb(233 232 218 / .92)';
      ctx.lineWidth = rem * 0.34;
      ctx.lineJoin = 'round';
      const half = ctx.measureText(r.name).width / 2 + 6;
      const x = clamp(p.x, half, 1000 * scale - half);
      ctx.strokeText(r.name, x, p.y);
      ctx.fillStyle = '#20261f';
      ctx.fillText(r.name, x, p.y);
      if (goals.regions.includes(r.id)) {
        // Underlined twice with the yellow pencil: this is what it is about.
        const w = half - 4;
        for (const [d, a] of [[0.82, 0.95], [1.02, 0.6]] as const) { ctx.beginPath(); ctx.moveTo(x - w, p.y + rem * d); ctx.quadraticCurveTo(x, p.y + rem * (d - 0.1), x + w, p.y + rem * (d + 0.03)); ctx.strokeStyle = `rgb(222 172 40 / ${a})`; ctx.lineWidth = 3.4; ctx.stroke(); }
      }
      const shells = [...orders.values()].filter((c) => c.type === 'assignSupport' && c.region === r.id).length;
      for (let i = 0; i < shells; i++) { const sx = x + half + 4 + i * rem * 0.62; ctx.beginPath(); ctx.moveTo(sx - 3.4, p.y + 7); ctx.lineTo(sx - 3.4, p.y - 2); ctx.quadraticCurveTo(sx - 3, p.y - 8, sx, p.y - 11); ctx.quadraticCurveTo(sx + 3, p.y - 8, sx + 3.4, p.y - 2); ctx.lineTo(sx + 3.4, p.y + 7); ctx.closePath(); ctx.fillStyle = BLUE; ctx.fill(); ctx.strokeStyle = '#f3f1e0'; ctx.lineWidth = 1.2; ctx.stroke(); }
    }
  };
  const marker = (ctx: CanvasRenderingContext2D, g: Battlegroup) => {
    const p = at(standing(g.id));
    const mine = g.side === me;
    const colour = mine ? BLUE : RED;
    const w = rem * 2.3;
    const hgt = rem * 1.5;
    const k = mine ? 1 : clamp(known(g.id)?.confidence ?? 0.3, 0.35, 1);
    ctx.globalAlpha = k;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.shadowColor = 'rgb(0 0 0 / .4)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = g.id === chosen ? '#f3f1e0' : colour;
    if (mine) ctx.fillRect(-w / 2, -hgt / 2, w, hgt);
    else { ctx.beginPath(); ctx.moveTo(0, -hgt * 0.78); ctx.lineTo(w * 0.62, 0); ctx.lineTo(0, hgt * 0.78); ctx.lineTo(-w * 0.62, 0); ctx.closePath(); ctx.fill(); }
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = g.id === chosen ? '#c98f00' : '#f3f1e0';
    ctx.lineWidth = g.id === chosen ? 3 : 1.4;
    if (mine) ctx.strokeRect(-w / 2, -hgt / 2, w, hgt); else ctx.stroke();
    ctx.strokeStyle = g.id === chosen ? '#20261f' : '#fff';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    if (mine) { ctx.moveTo(-w / 2, -hgt / 2); ctx.lineTo(w / 2, hgt / 2); ctx.moveTo(w / 2, -hgt / 2); ctx.lineTo(-w / 2, hgt / 2); } else { ctx.moveTo(-w * 0.2, -hgt * 0.26); ctx.lineTo(w * 0.2, hgt * 0.26); ctx.moveTo(w * 0.2, -hgt * 0.26); ctx.lineTo(-w * 0.2, hgt * 0.26); }
    ctx.stroke();
    ctx.restore();
    // Its short name on the side away from its neighbours.
    ctx.font = `650 ${rem * 0.78}px Overpass, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgb(233 232 218 / .92)';
    ctx.lineWidth = rem * 0.26;
    // The region's name stands above our markers and below theirs, so the short name goes to the other side.
    const label = mine ? p.y + hgt / 2 + 15 + rem * 0.72 : p.y - hgt * 0.78 - 5;
    ctx.strokeText(shortGroup(g.name), p.x, label);
    ctx.fillStyle = mine ? '#1d4a86' : '#8f2a1c';
    ctx.fillText(shortGroup(g.name), p.x, label);
    ctx.globalAlpha = 1;
    if (mine) {
      // Supply and strength as two short lines under the marker.
      [g.supply, strength(g)].forEach((v, i) => { const y = p.y + hgt / 2 + 5 + i * 5; ctx.fillStyle = 'rgb(233 232 218 / .9)'; ctx.fillRect(p.x - w / 2, y, w, 3.4); ctx.fillStyle = v < 0.35 ? RED : BLUE; ctx.fillRect(p.x - w / 2, y, w * clamp(v, 0, 1), 3.4); });
    }
    if (!orders.has(g.id) && mine && allowed.some((a) => groupOf(a) === g.id)) { ctx.beginPath(); ctx.arc(p.x + w / 2, p.y - hgt / 2, 4.4, 0, 7); ctx.fillStyle = '#e0b030'; ctx.fill(); ctx.strokeStyle = '#20261f'; ctx.lineWidth = 1; ctx.stroke(); }
  };
  /** Roads between own regions that hang together with a place where supply comes in. */
  const supplyRoads = (side: Side): [string, string][] => {
    const out: [string, string][] = [];
    const seen = new Set(def.supply[side].filter((id) => state.holders[id] === side));
    const queue = [...seen];
    while (queue.length) {
      const from = queue.shift()!;
      for (const r of def.roads) {
        const to = r.a === from ? r.b : r.b === from ? r.a : null;
        if (!to || seen.has(to) || state.holders[to] !== side) continue;
        seen.add(to);
        queue.push(to);
        out.push([from, to]);
      }
    }
    return out;
  };

  let veil: HTMLElement | null = null;
  function menu(): void {
    if (veil) { veil.remove(); veil = null; return; }
    const kept = h('button.btn', { type: 'button', onclick: () => { o.save().then(() => { kept.textContent = 'Saved'; audio.ui('confirm'); }, () => { kept.textContent = 'Could not be saved'; }); } }, 'Save');
    veil = h('div.veil', { onpointerdown: (e: Event) => { if (e.target === veil) menu(); } }, h('section.paper.small-menu', { role: 'dialog' }, h('h2.map-title', null, 'Pause'), h('button.btn.main', { type: 'button', onclick: menu }, 'Back to the map'), kept, h('button.btn', { type: 'button', onclick: () => { void o.save().finally(o.menu); } }, 'Save and leave')));
    el.append(veil);
  }
  const key = (e: KeyboardEvent) => { if (e.code === 'Escape') { if (book) { book.remove(); book = null; } else if (battery) { battery = null; draw(); } else if (lookingAt) { lookingAt = null; draw(); } else menu(); } };
  window.addEventListener('keydown', key);
  draw();
  const stop = everyFrame(paint);
  return { el, mood: { hour: { morning: 6.5, afternoon: 15, night: 23 }[state.phase], weather: state.weather, season: 'summer' }, dispose: () => { stop(); ground?.view.dispose(); watch.disconnect(); window.removeEventListener('keydown', key); } };
}
