import type { SideView, SoldierRecord, SoldierView, TeamView } from '../../shared/index.ts';
import { sim } from '../../sim/index.ts';
import { h, setAttr, setClass, setText, setVar } from '../parts/dom.ts';
import type { Child } from '../parts/dom.ts';
import { character, leaderKind } from '../game/people.ts';
import { keyCap } from '../parts/keys.ts';
import { icon, orderIcon, teamSymbol } from '../parts/icons.ts';
import { liveArmour, throughArmour } from '../parts/vehicles.ts';
import { ORDERS, ROLE_NAME, VEHICLE_STATE, count, eyesOf, leaderOf, manState, needsHelp, rankWord, shortRank, shortStatus, signOf, standing, stockOf, teamLabel, weaponName } from '../game/words.ts';

/** The company along the lower edge: one small tile per team, always in the same place, so that a glance is enough. Who is in trouble is red. */
export class Roster {
  private list = h('div.platoons');
  /** After the teams: artillery and other help from outside. */
  readonly support = h('section.support', { hidden: true });
  /** Reserves on their way. */
  readonly coming = h('p.coming-up.slate', { hidden: true }, h('b', null, 'Reserves'), h('span'));
  readonly el = h('nav.roster', { 'aria-label': 'Your teams' }, this.list, this.support, this.coming);
  private rows = new Map<string, { row: HTMLElement; men: HTMLElement; signal: HTMLElement; now: TeamView }>();
  private pick: (id: string, add: boolean) => void;
  private hover: (id: string | null) => void;
  private goTo: (id: string) => void;
  private platoons: Record<string, number> | undefined;
  private group: (ids: string[]) => void;

  constructor(platoons: Record<string, number> | undefined, pick: (id: string, add: boolean) => void, group: (ids: string[]) => void, hover: (id: string | null) => void, goTo: (id: string) => void) {
    this.platoons = platoons;
    this.group = group;
    this.pick = pick;
    this.hover = hover;
    this.goTo = goTo;
  }
  /** One block for each platoon. Its number chooses all its teams at once. */
  private block(p: number, view: SideView): HTMLElement {
    const found = this.list.querySelector<HTMLElement>(`[data-p='${p}'] > div`);
    if (found) return found;
    const ids = () => view.own.filter((t) => !t.joined && (this.platoons?.[t.id] ?? 4) === p).map((t) => t.id);
    const box = h('div');
    const name = ['1st platoon', '2nd platoon', '3rd platoon', 'Support'][p] ?? 'Reserves';
    this.list.append(h('section.tiles.slate', { 'data-p': p },
      this.platoons ? h('button.platoon-name', { type: 'button', 'aria-label': name, tip: () => [h('b', null, name), h('br'), `Choose them all.${p < 4 ? ` Shift and ${p + 1}` : ''}`], onclick: () => this.group(ids()) }, ['1', '2', '3', 'S'][p] ?? 'R') : null, box));
    return box;
  }
  update(view: SideView, selected: Set<string>, hovered: string | null): void {
    for (const t of view.own) {
      let r = this.rows.get(t.id);
      // They have become one with another team.
      if (r && r.row.hidden !== Boolean(t.joined)) r.row.hidden = Boolean(t.joined);
      if (!r) {
        const men = h('span.men');
        const signal = h('span.signal-no');
        const now = { now: t };
        const row = h('button.team', {
          type: 'button', 'aria-label': teamLabel(t),
          onclick: (e: MouseEvent) => this.pick(t.id, e.shiftKey || e.ctrlKey),
          ondblclick: () => this.goTo(t.id),
          onpointerenter: () => this.hover(t.id),
          onpointerleave: () => this.hover(null),
          tip: () => { const n = this.rows.get(t.id)!.now; return [h('b', null, teamLabel(n)), h('br'), n.status.text, n.ammo < LOW ? [h('br'), 'Hardly any ammunition left'] : null, n.acting ? [h('br'), 'Has taken the platoon over'] : n.inCommand ? null : [h('br'), 'Out of touch with command']]; },
        }, teamSymbol(signOf(t)), men, h('span.leader', null, leaderOf(t)), signal);
        r = { row, men, signal, ...now };
        this.rows.set(t.id, r);
        this.block(this.platoons ? this.platoons[t.id] ?? 4 : 0, view).append(row);
      }
      r.now = t;
      const up = t.soldiers.filter(standing).length;
      setAttr(r.row, 'data-tone', up === 0 && !t.vehicle ? 'lost' : t.status.tone);
      setClass(r.row, 'on', selected.has(t.id));
      setClass(r.row, 'near', hovered === t.id);
      setClass(r.row, 'low', t.ammo < LOW);
      setClass(r.row, 'acting', Boolean(t.acting));
      const pips = pipsOf(t);
      if (r.men.dataset['v'] !== pips) {
        r.men.dataset['v'] = pips;
        r.men.replaceChildren(...[...pips].map((p) => h(`i.${p}`)));
      }
      // Somebody who waits for a signal shows which one it is.
      setText(r.signal, t.waitsFor ? String(t.waitsFor) : '');
    }
  }
}
/** Below this share of ammunition a team is marked. */
const LOW = 0.25;
/** f = fit, w = wounded but standing, p = pinned or out of his mind, x = gone. */
const pipsOf = (t: TeamView): string => t.soldiers.map((s) => (standing(s) ? (s.health === 'wounded' ? 'w' : s.pinned > 0.65 || s.nerve === 'frozen' || s.nerve === 'fleeing' ? 'p' : 'f') : 'x')).join('');

/** The chosen team in two lines beside the orders: who, what it does, the men, the ammunition, and whether somebody commands it. */
export class TeamStrip {
  readonly el: HTMLElement;
  private name = h('b.name-of');
  private mark = h('span.mark');
  private status = h('span.status');
  private figures = h('span.figures');
  private ammo = h('span.ammo');
  private trouble = h('span.command');
  private more: HTMLElement;
  private shown = '';
  constructor(open: () => void) {
    this.more = h('button.more', { type: 'button', onclick: open }, h('span'), keyCap('I'));
    this.el = h('section.team-strip.paper', { hidden: true }, h('div', null, this.mark, this.name, this.status),
      h('div', null, this.figures, h('span.bullets', { tip: 'Ammunition left, of what they started with.' }, 'Ammo', this.ammo), this.trouble, this.more));
  }
  update(teams: TeamView[], opened: boolean): void {
    if (this.el.hidden === teams.length > 0) this.el.hidden = !teams.length;
    if (!teams.length) return;
    const one = teams.length === 1 ? teams[0]! : null;
    const key = teams.map((t) => t.id).join();
    if (key !== this.shown) {
      this.shown = key;
      setText(this.name, one ? teamLabel(one) : count(teams.length, 'team'));
      this.mark.replaceChildren(...(one ? [teamSymbol(signOf(one))] : []));
      this.el.dataset['many'] = one ? '' : 'yes';
    }
    setText(this.status, one ? shortStatus(one.status.text) : 'One order for all of them');
    this.status.title = one?.status.text ?? '';
    setAttr(this.el, 'data-tone', one ? one.status.tone : 'calm');
    const pips = teams.map(pipsOf).join(' ');
    if (this.figures.dataset['v'] !== pips) {
      this.figures.dataset['v'] = pips;
      this.figures.replaceChildren(...[...pips].map((p) => h(p === ' ' ? 'i.gap' : `i.${p}`)));
      const men = teams.flatMap((t) => t.soldiers);
      this.figures.title = `${men.filter(standing).length} of ${men.length} standing`;
    }
    const ammo = teams.reduce((n, t) => n + t.ammo, 0) / teams.length;
    setVar(this.ammo, '--v', String(Math.round(ammo * 50) / 50));
    setClass(this.ammo, 'low', ammo < LOW);
    const broken = one?.vehicle && VEHICLE_STATE[one.vehicle.state].bad ? VEHICLE_STATE[one.vehicle.state].text : '';
    const leads = Boolean(one?.acting) && !broken;
    const blind = one?.vehicle && !broken && !one.vehicle.open ? eyesOf(one.vehicle)?.word : undefined;
    const help = broken || !one ? null : needsHelp(one.soldiers);
    setText(this.trouble, broken || (help ? help.word : blind ? blind : leads ? 'Leads the platoon' : one && !one.inCommand ? 'Out of touch' : ''));
    setClass(this.trouble, 'leads', leads && !help && !blind);
    setText(this.more.firstElementChild!, opened ? 'Close' : one?.vehicle ? 'The tank' : 'The men');
  }
}

/** Who a man is, in a few lines. The same words as in the company's book. */
function aboutMan(m: SoldierRecord): Child {
  const last = m.history.slice(-3);
  return h('div.about-man', null, h('b', null, m.name), h('span', null, `${rankWord(m.rank)}, ${m.age} years, from ${m.home}. ${m.battles ? count(m.battles, 'battle') : 'His first battle'}.`), h('p.hand', null, character(m)),
    last.length ? h('ul', null, last.map((e) => h('li', null, `${/^\d+$/.test(e.day) ? `Day ${e.day}` : e.day}${e.place ? `, ${e.place}` : ''}. ${e.text}.`))) : null);
}

/** The notebook page of the chosen team, opened with a click or a key: every man, what he carries and how he is. */
export class TeamPage {
  readonly el = h('section.team-page.paper', { hidden: true });
  private shown = '';
  private open: (id: string) => void;
  /** `open` = shows the page of one man. */
  constructor(open: (id: string) => void) {
    this.open = open;
  }
  private men = new Map<string, { row: HTMLElement; state: HTMLElement; rounds: HTMLElement; press: HTMLElement }>();
  /** Rounds, shells and grenades by kind, when the rules tell. */
  private stock = h('ul.what-is-left');
  /** What kind of leader he is, and whether he has the whole platoon now. */
  private lead = h('p.lead-kind');
  /** Who bleeds and must be helped first. */
  private needs = h('p.lead-kind.needs', { hidden: true }, h('b'), ' ', h('span'));
  private machine: { turn: (hull: number, turret: number) => void; state: HTMLElement; eyes: HTMLElement; load: HTMLElement } | null = null;

  /** `all` = every own team, to say who rides on a tank. */
  update(teams: TeamView[], names: Map<string, SoldierRecord>, all: TeamView[] = teams, open = true): void {
    // Men may come from another team.
    const key = teams.map((t) => `${t.id}${t.soldiers.length}`).join();
    if (!teams.length || !open) {
      if (!this.el.hidden) this.el.hidden = true;
      this.shown = '';
      return;
    }
    if (this.shown !== key) {
      this.shown = key;
      this.el.hidden = false;
      this.men.clear();
      this.machine = null;
      if (teams.length > 1) {
        this.el.replaceChildren(h('p.quiet', null, 'They get the same order, and keep their places beside each other.'),
          h('ul.many', null, teams.map((t) => h('li', null, teamSymbol(signOf(t)), h('span', null, teamLabel(t))))));
      } else {
        const t = teams[0]!;
        const def = sim.templates[t.template];
        this.el.replaceChildren(
          ...(t.vehicle ? this.vehicle(t.vehicle.type) : []), this.stock,
          h('div.men-table', { role: 'table', 'data-crew': t.vehicle ? '' : undefined }, t.soldiers.map((s, i) => this.man(s, names.get(s.id), t.soldiers.slice(0, i).some((x) => x.role === 'leader' && standing(x))))), this.needs, this.lead,
          ...(def ? [h('footer.small.quiet', null, `${def.strength}. ${def.weakness}.`.replace(/\.\./g, '.'))] : []),
        );
      }
    }
    if (teams.length !== 1) return;
    const t = teams[0]!;
    if (t.vehicle && this.machine) {
      this.machine.turn(t.vehicle.heading, t.vehicle.turretHeading);
      const works = VEHICLE_STATE[t.vehicle.state];
      setText(this.machine.state, works.text);
      setClass(this.machine.state, 'bad', works.bad);
      setText(this.machine.eyes, eyesOf(t.vehicle)?.says ?? '');
      setClass(this.machine.eyes, 'bad', !t.vehicle.open);
      const riders = all.filter((x) => x.rides === t.id);
      const seats = sim.vehicles[t.vehicle.type]?.carries ?? 0;
      setText(this.machine.load, riders.length ? `Carries ${riders.map(teamLabel).join(' and ')}` : seats ? `Room for ${seats} men` : '');
    }
    const first = t.soldiers.find((s) => (s.role === 'leader' || s.role === 'vehicleCommander') && standing(s));
    const kind = leaderKind(first && names.get(first.id));
    const name = first?.name.split(' ').at(-1) ?? '';
    const says = [t.acting ? `${name} has taken the platoon over. He leads it like an officer, but only as far as his voice carries.` : '', kind ? `${name} is ${kind.word}. He ${kind.says.charAt(0).toLowerCase()}${kind.says.slice(1)}` : ''].filter(Boolean).join(' ');
    setText(this.lead, says);
    if (this.lead.hidden === Boolean(says)) this.lead.hidden = !says;
    const help = needsHelp(t.soldiers);
    setText(this.needs.firstElementChild!, help?.says ?? '');
    setText(this.needs.lastElementChild!, help?.how ?? '');
    if (this.needs.hidden === Boolean(help)) this.needs.hidden = !help;
    const stock = t.stock ? stockOf(t.stock) : [];
    const key2 = stock.map((x) => `${x.word}${x.n}`).join();
    if (this.stock.dataset['v'] !== key2) {
      this.stock.dataset['v'] = key2;
      this.stock.hidden = !stock.length;
      this.stock.replaceChildren(...stock.map((x) => h(x.n ? 'li' : 'li.used-up', null, x.word, ' ', h('b.num', null, x.n || 'none'))));
    }
    for (const s of t.soldiers) {
      const m = this.men.get(s.id);
      if (!m) continue;
      const state = manState(s);
      setText(m.state, state.text);
      setAttr(m.row, 'data-tone', state.tone);
      setText(m.rounds, standing(s) ? String(s.rounds) : '');
      setVar(m.press, '--p', String(Math.round(s.pinned * 20) / 20));
      setVar(m.press, '--t', String(Math.round(s.tired * 20) / 20));
    }
  }
  /** What a tank commander looks at: where hull and gun point, how thick the steel is, and what still works. */
  private vehicle(type: string): HTMLElement[] {
    const v = sim.vehicles[type];
    if (!v) return [];
    const plan = liveArmour(v);
    const state = h('p.works');
    const eyes = h('p.eyes');
    const load = h('p.small.quiet.load');
    this.machine = { turn: plan.turn, state, eyes, load };
    const mm = (a: { mm: number; slope: number }) => h('dd', null, h('b.num', null, throughArmour(a)), ' mm');
    return [h('div.machine', { tip: 'North is up. The thicker the line, the more steel a shell must go through.' }, plan.el,
      h('div', null, state, eyes, h('dl', null, h('dt', null, 'Front'), mm(v.armour.hullFront), h('dt', null, 'Side'), mm(v.armour.hullSide), h('dt', null, 'Rear'), mm(v.armour.hullRear), ...(v.turret ? [h('dt', null, 'Turret'), mm(v.armour.turretFront)] : [])), load))];
  }
  /** `led` = somebody else leads here already: he came with another team. */
  private man(s: SoldierView, who?: SoldierRecord, led = false): HTMLElement {
    const state = h('span.now');
    const rounds = h('span.rounds', { title: 'Rounds in the weapon' });
    const press = h('span.press', { title: 'Upper bar: how pinned he is. Lower bar: how tired he is.' });
    const row = h('button.man', { type: 'button', 'data-tip': 'beside', tip: who && (() => aboutMan(who)), onclick: () => this.open(s.id) },
      h('span.name', null, h('b', null, s.name), h('small', null, [who && shortRank(who.rank), ROLE_NAME[led && s.role === 'leader' ? 'assistant' : s.role]].filter(Boolean).join(', '))),
      h('span.gun', null, weaponName(s.weapon)), rounds, press, state);
    this.men.set(s.id, { row, state, rounds, press });
    return row;
  }
}

/** The orders, in a row that never changes place. */
export class OrderBar {
  readonly el: HTMLElement;
  private buttons = new Map<string, HTMLElement>();
  /** Only for a team that has become small and has others close by. It stands at the end, so that no other order changes its place. */
  private join: HTMLElement;
  constructor(kinds: readonly (keyof typeof ORDERS)[], pick: (kind: keyof typeof ORDERS) => void, join: () => void) {
    this.join = h('button.order.join', { type: 'button', hidden: true, onclick: join, tip: () => [h('b', null, 'Join another team'), h('br'), 'Too few to cover each other. They take their weapons and cartridges along and are one team with the others until the battle is over.'] },
      icon('join'), h('span', null, 'Join'), keyCap('K'));
    this.el = h('div.order-bar.slate', { role: 'toolbar', 'aria-label': 'Orders', hidden: true }, kinds.map((k) => {
      const b = h('button.order', { type: 'button', onclick: () => pick(k), tip: () => [h('b', null, ORDERS[k].name), h('br'), ORDERS[k].does] },
        orderIcon(k), h('span', null, ORDERS[k].name), keyCap(ORDERS[k].key));
      this.buttons.set(k, b);
      return b;
    }), this.join);
  }
  /** `smoke` = how much smoke the chosen teams have. 0 dims the order, null leaves it as it is. `join` = they could become one with others, and it would do them good. */
  update(visible: boolean, active: string | null, smoke: number | null, join = false): void {
    if (this.join.hidden === join) this.join.hidden = !join;
    setClass(this.join, 'on', active === 'join');
    if (this.el.hidden === visible) this.el.hidden = !visible;
    for (const [k, b] of this.buttons) setClass(b, 'on', k === active);
    const b = this.buttons.get('smoke');
    if (b) { setClass(b, 'none', smoke === 0); setAttr(b, 'data-left', smoke === null ? '' : String(smoke)); }
  }
}
