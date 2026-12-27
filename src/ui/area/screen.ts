import type { Battlegroup, CampaignOrder, CampaignState, Phase, Region, Side, Vec2 } from '../../shared/index.ts';
import { freeCorner } from './corner.ts';
import type { Corner } from './corner.ts';
import { whatHappened } from './news.ts';
import { StaffOfficer } from './staff.ts';
import type { Desk } from './staff.ts';
import { clamp, dist } from '../../shared/index.ts';
import { audio } from '../../audio/index.ts';
import { campaign, corridorOf, goalsOf } from '../../campaign/index.ts';
import { sim } from '../../sim/index.ts';
import type { Screen } from '../app.ts';
import { everyFrame, h, hideTip } from '../parts/dom.ts';
import type { Child } from '../parts/dom.ts';
import { teamSymbol } from '../parts/icons.ts';
import { WEATHER, count, listed, other, plainRanks, shortTeam } from '../game/words.ts';
import { cannotKeep } from '../game/saves.ts';
import { draftOf, keepDraft } from './drafts.ts';
import { BLUE, RED, drawArea, drawFront, drawMarker, drawNames, drawRegions, drawWayOut, frontLines, groupSpots, loadArea, markerRem, nameWidth, pencil, regionAt, regionGrid } from './areaSheet.ts';
import { companyBook } from './book.ts';
import { fallenPage } from './fallen.ts';
import { mapgen } from '../../mapgen/index.ts';
import { SheetView } from '../parts/sheet.ts';
import { groundOf, wayOut } from './ground.ts';
import type { WayOut } from './ground.ts';
import { dateOf, seasonIn, shortGroup } from './names.ts';
import './campaign.css';

const PHASE: Record<Phase, string> = { morning: 'Morning', afternoon: 'Afternoon', night: 'Night' };
const STANCE: Record<Battlegroup['stance'], { name: string; now: string; does: string }> = {
  attack: { name: 'Attack', now: 'Ready to attack', does: 'Ready to go forward. No time to dig.' },
  hold: { name: 'Hold and dig in', now: 'Holds and digs in', does: 'Better positions every hour they stay.' },
  rest: { name: 'Rest', now: 'Rests', does: 'Tired men recover and replacements arrive. Bad if they are attacked.' },
  support: { name: 'Support a neighbour', now: 'Helps at', does: 'Lends teams to the battle next door.' },
  scout: { name: 'Send out patrols', now: 'Sends patrols to', does: 'Shows what the enemy has beside us, for some risk.' },
};
const TERRAIN: Record<Region['terrain'], string> = { bocage: 'Hedgerow fields', village: 'Village', town: 'Town', ridge: 'High ground', river: 'River crossing', open: 'Open ground', valley: 'Low, wet ground' };

const orderKey = (o: CampaignOrder): string => JSON.stringify(o);
const groupOf = (o: CampaignOrder): string | null => ('group' in o ? o.group : null);

export interface CampaignOptions {
  state: CampaignState;
  /** The map as the player saw it last. What changed since then is shown as movement and news. */
  before?: CampaignState | undefined;
  /** The copy the game keeps by itself. When it fails, the page says so. */
  kept: Promise<void>;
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
  const written = draftOf(state);
  if (written) {
    orders.clear();
    for (const a of allowed) if (written.includes(orderKey(a))) orders.set(a.type === 'assignSupport' ? `s-${a.asset}` : groupOf(a)!, a);
  }
  const goals = goalsOf(state.def);
  const ends = corridorOf(state.def);
  const corridor = ends && wayOut(def, state.holders, ends);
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
  const news = whatHappened(o.before ? state.diary.slice(o.before.diary.length).map((d) => d.text) : []);
  // Half a day without a word would look as if the button had done nothing.
  if (o.before && !news.length && !state.outcome) news.push(`A quiet ${PHASE[o.before.phase].toLowerCase()}. No fight anywhere, and all of ours are where they were.`);
  const slip = news.length ? h('aside.news.paper', null, h('p.head', null, 'Since then'), news.map((text) => h('p', null, plainRanks(text))), h('button.link', { type: 'button', onclick: () => { slip?.remove(); audio.ui('page'); } }, 'Put it away')) : null;
  const staff = new StaffOfficer();
  const el = h('main.screen.paper.campaign-screen', null, left, h('figure.neat', null, canvas, slip, staff.el), right);
  const own = () => state.groups.filter((g) => g.side === me);
  const at = (p: Vec2): Vec2 => ({ x: p.x * scale, y: (1000 - p.y) * scale });
  const spots = groupSpots(def, state);
  const from = o.before ? groupSpots(def, o.before) : null;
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
  /** A region inside a sentence. */
  const placeIn = (id: string): string => (region(id)?.name ?? id).replace(/^(The|Behind) /, (m) => m.toLowerCase());
  /** The order as it is given: "Attack Lysyanka". */
  const asked = (c: CampaignOrder): string => {
    if (c.type === 'move') { const to = placeIn(c.to); return region(c.to).base ? `Go back ${to.startsWith('behind ') ? to : `to ${to}`}` : state.holders[c.to] === foe ? `Attack ${to}` : `Move to ${to}`; }
    return c.type === 'stance' ? STANCE[c.stance].name : '';
  };
  /** The same as something they do: "Attacks Lysyanka". */
  const words = (c: CampaignOrder): string => {
    if (c.type === 'move') return asked(c).replace(/^\w+/, (verb) => (verb === 'Go' ? 'Goes' : `${verb}s`));
    if (c.type === 'stance') return STANCE[c.stance].now + (c.target ? ` ${placeIn(c.target)}` : '');
    if (c.type === 'relieve') return `Relieves ${state.groups.find((g) => g.id === c.other)?.name ?? 'a group'}`;
    return `Shells for ${placeIn(c.region)}`;
  };
  /** "behind the Vire", "in the pocket", "with the relief force", "at Morintsy". */
  const inReserve = (where: string): string => (/^behind /.test(where) ? where : `${/ force$/.test(where) ? 'with' : /^the /.test(where) ? 'in' : 'at'} ${where}`);
  /** What they do as long as nobody tells them anything. */
  const idle = (g: Battlegroup): string => (region(g.region).base ? `In reserve ${inReserve(placeIn(g.region))}` : g.stance === 'rest' ? `Rests at ${placeIn(g.region)}` : `Holds ${placeIn(g.region)}`);
  /** The state of the way out in one sentence. */
  const wayWords = (w: WayOut, phases: number): string => {
    const names = listed(w.cut.map((id) => region(id).name.replace(/^The /, 'the ')));
    const left = Math.max(1, phases - (state.open ?? 0));
    if (w.cut.length) return me === 'axis' ? `The way out is still shut at ${names}.` : `Their way out is shut at ${names}.`;
    return me === 'axis' ? `The way out is open! Keep every place on it for ${left === 1 ? 'half a day more' : 'a whole day'}.` : `Their way out is open! Take one place on it back, now.`;
  };
  function drawLeft(): void {
    const coming = (state.coming ?? []).filter((c) => c.group.side === me);
    const free = own().filter((g) => !orders.has(g.id));
    const phase = PHASE[state.phase].toLowerCase();
    left.replaceChildren(...[
      h('header', null, h('p.head', null, def.name), h('h1.map-title', null, dateOf(def.startDate, state.day)), h('p', null, h('b', null, `${PHASE[state.phase]}, day ${state.day} of ${def.days}. `), WEATHER[state.weather].name, '.'), h('p.aim', null, h('b', null, 'Our aim. '), goals.text[me]), corridor && ends ? h('p.way-out', { 'data-open': corridor.cut.length ? undefined : '' }, wayWords(corridor, ends.phases)) : null),
      cannotKeep() ? h('p.not-kept', { role: 'status' }, h('b', null, `${cannotKeep()} `), 'This campaign ends when you close the page.') : null,
      h('div.middle.scroll', null, ...[
      h('section.groups', null, h('h2.head.with-key', null, 'Our battlegroups', h('small', null, 'supply, strength')), own().map((g) => {
        const order = orders.get(g.id);
        return h('button.group', { type: 'button', 'aria-pressed': String(g.id === chosen), onclick: () => choose(g.id) }, h('b', null, g.name), h('span.bars', null, bar('Supply', g.supply), bar('Strength', strength(g))),
          h('span.what', { 'data-set': order ? '' : undefined }, order ? words(order) : idle(g)));
      })),
      state.support[me].length ? h('section.batteries', null, h('h2.head', null, 'On call'), state.support[me].map((a) => {
        const c = orders.get(`s-${a.id}`);
        return h('button.group', { type: 'button', disabled: a.missions === 0, 'aria-pressed': String(battery === a.id), tip: 'Click, then click the region it shall fire for.', onclick: () => { battery = battery === a.id ? null : a.id; lookingAt = null; audio.ui('click'); draw(); } },
          h('b', null, supportWord(a.id)), h('span.what', { 'data-set': c ? '' : undefined }, battery === a.id ? 'Choose a region' : c?.type === 'assignSupport' ? region(c.region).name : 'No target'));
      })) : null,
      coming.length ? h('section.coming', null, h('h2.head', null, 'On their way'), [...new Set(coming.map((c) => c.day))].sort((a, b) => a - b).map((day) => h('p', null, h('time', null, dateOf(def.startDate, day)), listed(coming.filter((c) => c.day === day).map((c) => c.group.name))))) : null,
      h('section.diary', null, h('h2.head.with-key', null, 'Diary', (state.fallen ?? []).some((f) => f.side === me) ? h('button.link.small', { type: 'button', onclick: openFallen }, 'The fallen') : null), [...state.diary].reverse().slice(0, 14).map((d) => h('p', null, h('time', null, `${dateOf(def.startDate, d.day)}, ${PHASE[d.phase].toLowerCase()}`), plainRanks(d.text))), state.diary.length ? null : h('p', null, def.intro))].filter((x) => x !== null)),
      h('div.actions', null, h('button.btn.big', { type: 'button', onclick: menu }, 'Menu'), h('button.btn.big.main', { type: 'button', tip: free.length ? `${count(free.length, 'battlegroup')} without a new order will do what they do now.` : 'All have their orders.', onclick: () => { audio.ui('page'); o.advance([...orders.values()]); } }, `End the ${phase}`))].filter((x) => x !== null));
  }
  const menOf = (g: Battlegroup): number => g.teams.flatMap((t) => t.soldiers).filter((m) => m.health === 'fit' || m.health === 'lightWound').length;
  /** Whoever is gone is not in the teams any more, so it is measured by the men they came with, or by the crews the teams should have. */
  const fullOf = (g: Battlegroup): number => Math.max(g.full ?? 0, g.full ? 0 : g.teams.reduce((n, t) => n + (sim.templates[t.template]?.crew.length ?? t.soldiers.length), 0), menOf(g));
  const strength = (g: Battlegroup): number => { const full = fullOf(g); return full ? menOf(g) / full : 0; };
  const bar = (label: string, v: number): HTMLElement => h('i', { style: `--v:${clamp(v, 0, 1)}`, 'data-low': v < 0.35 ? '' : undefined, title: `${label} ${Math.round(v * 100)}%` }, label);

  // ---------------------------------------------------------------- right: the chosen group or region
  /** Attacks this group cannot make now, by the reason. Whoever attacked in the morning looks for the button in the afternoon. */
  function barred(g: Battlegroup): Map<string, string[]> {
    const out = new Map<string, string[]>();
    for (const road of def.roads) {
      const to = road.a === g.region ? road.b : road.b === g.region ? road.a : null;
      if (!to || region(to).base || state.holders[to] !== foe || allowed.some((a) => a.type === 'move' && a.group === g.id && a.to === to)) continue;
      const why = campaign.explain?.(state, { type: 'move', group: g.id, to });
      if (why) out.set(why, [...(out.get(why) ?? []), placeIn(to)]);
    }
    return out;
  }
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
      const [men, full] = [menOf(g), fullOf(g)];
      const line = campaign.supplyLine ? campaign.supplyLine(state, g.id) : undefined;
      const kinds = new Map<string, number>();
      for (const t of g.teams) kinds.set(t.template, (kinds.get(t.template) ?? 0) + 1);
      parts.push(
        h('header', null, h('p.quiet', null, region(g.region).name), h('h2.map-title', null, g.name), g.story ? h('p', { style: 'font-style:italic' }, g.story) : null, line === null ? h('p.no-way', null, 'Cut off. Nothing reaches them.') : null, h('p', null, `${men < full * 0.97 ? `${men} of ${full} men` : count(men, 'man', 'men')} in ${count(g.teams.length, 'team')}. ${g.digIn > 0.7 ? 'Deep in the ground. ' : g.digIn > 0.3 ? 'Dug in. ' : ''}${g.supply < 0.35 ? 'Short of everything. ' : g.supply < 0.7 ? 'Supplies are getting low. ' : 'Well supplied. '}${g.cohesion < 0.4 ? 'Close to breaking.' : g.cohesion < 0.7 ? 'Tired.' : 'In good order.'}`)),
        h('section', null, h('h3', null, 'Orders'), moves.map((c) => button(c, asked(c), roadWord(g.region, c.to))),
          [...barred(g)].map(([why, places]) => h('div.order-line.barred', null, h('b', null, `Attack ${places.join(' or ')}`), h('span', null, why))),
          (['scout', 'support'] as const).map((k) => chips(STANCE[k].name, STANCE[k].does, stances.filter((c) => c.stance === k), (c) => region(c.type === 'stance' ? c.target ?? '' : '')?.name ?? 'Here')),
          chips('Relieve', 'Takes over their positions, so that they can go back.', can.filter((c) => c.type === 'relieve'), (c) => (c.type === 'relieve' ? state.groups.find((x) => x.id === c.other)?.name ?? '' : '')),
          stances.filter((c) => c.stance !== 'scout' && c.stance !== 'support').map((c) => button(c, asked(c), STANCE[c.stance].does)),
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
  const openFallen = () => { audio.ui('page'); book = fallenPage(state, () => { book?.remove(); book = null; audio.ui('page'); }); el.append(book); };
  /** The ground of a place, so that you know what you order. Built once per visit. */
  let ground: { id: string; view: SheetView; el: HTMLElement } | null = null;
  function showGround(r: Region): HTMLElement | null {
    if (r.base || !r.battleMap) return null;
    if (ground?.id === r.id) return ground.el;
    ground?.view.dispose();
    ground = null;
    const box = h('div.ground', null, h('div.folded', null, h('small', null, 'Unfolding the map')));
    setTimeout(() => void mapgen.loadMap(r.battleMap).then((m) => groundOf(r, m)).then((map) => {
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
    keepDraft(state, [...orders.values()].map(orderKey));
    draw();
  }
  function draw(): void { hideTip(); drawLeft(); drawRight(); staff.look(desk()); seatNote(); }
  /** The staff officer lays his note where it hides least of what the player has to see now, and there it stays until the next one. */
  let seated = '';
  function seatNote(): void {
    const note = staff.el;
    const said = `${note.hidden ? '' : note.textContent}|${slip?.isConnected ?? ''}`;
    if (said === seated || !canvas.clientWidth) return;
    seated = said;
    const g = state.groups.find((x) => x.id === chosen && x.side === me);
    const goals = new Set(allowed.flatMap((a) => (a.type === 'move' && a.group === g?.id ? [a.to] : [])));
    const things = [
      ...def.regions.filter((r) => r.battleMap).map((r) => ({ ...at(r.centre), worth: goals.has(r.id) ? 4 : 1, wide: 3 * rem })),
      ...state.groups.filter((x) => x.side === me || known(x.id)).flatMap((x) => { const p = spots.get(x.id); return p ? [{ ...at(p), worth: x.id === g?.id ? 6 : x.side === me ? 3 : 2, wide: 1.5 * rem }] : []; }),
    ];
    const seat = (paper: HTMLElement, on: typeof things, first: Corner, taken: Corner[] = []) => (paper.dataset['corner'] = freeCorner(on, { w: paper.offsetWidth, h: paper.offsetHeight }, canvas.clientWidth, 1.1 * rem, first, taken)) as Corner;
    // Where something has just happened, one wants to look before anything else.
    const told = slip?.isConnected ? seat(slip, [...things, ...def.regions.flatMap((r) => { const n = news.filter((t) => t.toLowerCase().includes(r.name.toLowerCase())).length; return n ? [{ ...at(r.centre), worth: 5 * n, wide: 3 * rem }] : []; })], 'bottom-left') : null;
    if (!note.hidden) seat(note, things, 'top-left', told ? [told] : []);
  }
  /** The day as the staff officer sees it: what is ordered, and what is missing. */
  function desk(): Desk {
    const can = (id: string) => allowed.some((a) => groupOf(a) === id);
    const free = own().filter((g) => can(g.id));
    const shells = new Set([...orders.values()].flatMap((c) => (c.type === 'assignSupport' ? [c.region] : [])));
    const targets = [...new Set([...orders.values()].flatMap((c) => (c.type === 'move' && state.holders[c.to] === foe ? [c.to] : [])))];
    const poor = (of: (g: Battlegroup) => number, limit: number) => [...free].sort((a, b) => of(a) - of(b)).find((g) => of(g) < limit)?.name ?? null;
    return {
      given: free.filter((g) => orders.has(g.id)).length, free: free.length, phase: PHASE[state.phase].toLowerCase(),
      attacks: targets.map((id) => ({ name: region(id).name, shells: shells.has(id), helper: free.find((g) => !orders.has(g.id) && allowed.some((a) => a.type === 'stance' && a.group === g.id && a.stance === 'support' && a.target === id))?.name ?? null })),
      guns: state.support[me].filter((a) => a.missions > 0 && !orders.has(`s-${a.id}`) && allowed.some((x) => x.type === 'assignSupport' && x.asset === a.id && targets.includes(x.region))).length,
      chain: Boolean(corridor), hungry: poor((g) => g.supply, 0.3), worn: poor(strength, 0.45),
    };
  }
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
    seated = '';
    seatNote();
    void loadArea(def).then((area) => { base = drawArea(def, area, canvas.width, rem * dpr); });
  };
  const watch = new ResizeObserver(layout);
  watch.observe(canvas);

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
    drawRegions(ctx, def, state.holders, me, at);
    for (const id of [hover, lookingAt]) if (id) { outline(region(id)); ctx.fillStyle = 'rgb(237 196 82 / .2)'; ctx.fill(); ctx.strokeStyle = 'rgb(143 103 8 / .7)'; ctx.lineWidth = 1.6; ctx.stroke(); }
    if (battery) for (const a of allowed) if (a.type === 'assignSupport' && a.asset === battery) { outline(region(a.region)); ctx.fillStyle = `rgb(237 196 82 / ${a.region === hover ? 0.42 : 0.22})`; ctx.fill(); ctx.strokeStyle = 'rgb(143 103 8 / .8)'; ctx.lineWidth = 2; ctx.stroke(); }
    // The front, two pencils side by side.
    const t = played();
    for (const [lines, alpha] of [[oldFront ?? [], 1 - t], [front, t]] as const) drawFront(ctx, lines.map((l) => l.map(at)), me, alpha);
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
    if (corridor) drawWayOut(ctx, def, corridor, (id) => state.holders[id] === me, at, rem, state.groups.filter((g) => g.side === me || known(g.id)).map((g) => at(standing(g.id))));
    const taken = drawNames(ctx, def, corridor ? [] : goals.regions, at, rem);
    // Shells wait beside the place they are meant for.
    for (const r of def.regions) {
      const shells = [...orders.values()].filter((c) => c.type === 'assignSupport' && c.region === r.id).length;
      if (!shells) continue;
      const p = at(r.centre);
      const x = p.x + nameWidth(ctx, r, rem) / 2 + 6;
      for (let i = 0; i < shells; i++) { const sx = x + 4 + i * rem * 0.62; ctx.beginPath(); ctx.moveTo(sx - 3.4, p.y + 7); ctx.lineTo(sx - 3.4, p.y - 2); ctx.quadraticCurveTo(sx - 3, p.y - 8, sx, p.y - 11); ctx.quadraticCurveTo(sx + 3, p.y - 8, sx + 3.4, p.y - 2); ctx.lineTo(sx + 3.4, p.y + 7); ctx.closePath(); ctx.fillStyle = BLUE; ctx.fill(); ctx.strokeStyle = '#f3f1e0'; ctx.lineWidth = 1.2; ctx.stroke(); }
    }
    // What the chosen group may do, and what has been ordered.
    const g = state.groups.find((x) => x.id === chosen);
    if (g) for (const a of allowed) if (a.type === 'move' && a.group === g.id && !(orders.get(g.id) === a)) arrow(ctx, at(spots.get(g.id)!), at(region(a.to).centre), hover === a.to ? '#c98f00' : BLUE, hover === a.to ? 5 : 3, hover === a.to ? 0.9 : 0.5, [9, 9]);
    for (const [id, c] of orders) if (c.type === 'move' && spots.has(id)) arrow(ctx, at(spots.get(id)!), at(region(c.to).centre), BLUE, 8, 1);
    for (const x of state.groups) if (spots.has(x.id)) marker(ctx, x, taken);
  };
  const marker = (ctx: CanvasRenderingContext2D, g: Battlegroup, taken: ReturnType<typeof drawNames>) => {
    const p = at(standing(g.id));
    const mine = g.side === me;
    const size = markerRem(rem, canvas.clientWidth);
    const w = size * 2.3;
    const hgt = size * 1.5;
    drawMarker(ctx, p, { mine, chosen: g.id === chosen, name: shortGroup(g.name), rem: size, alpha: mine ? 1 : clamp(known(g.id)?.confidence ?? 0.3, 0.35, 1), bars: mine, taken });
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
  o.kept.catch(() => { if (el.isConnected) drawLeft(); });
  const stop = everyFrame(paint);
  return { el, mood: { hour: { morning: 6.5, afternoon: 15, night: 23 }[state.phase], weather: state.weather, season: seasonIn(def) }, dispose: () => { stop(); ground?.view.dispose(); watch.disconnect(); window.removeEventListener('keydown', key); } };
}
