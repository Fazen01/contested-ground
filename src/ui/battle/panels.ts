import type { SideView, SoldierRecord, SoldierView, TeamView } from '../../shared/index.ts';
import { sim } from '../../sim/index.ts';
import { h, setAttr, setClass, setText, setVar } from '../parts/dom.ts';
import type { Child } from '../parts/dom.ts';
import { character } from '../game/people.ts';
import { keyCap } from '../parts/keys.ts';
import { orderIcon, teamSymbol } from '../parts/icons.ts';
import { liveArmour, throughArmour } from '../parts/vehicles.ts';
import { ORDERS, ROLE_NAME, count, kindOf, leaderOf, manState, rankWord, shortRank, shortStatus, shortTeam, standing, stockOf, teamLabel, VEHICLE_STATE, weaponName } from '../game/words.ts';

/** The company down the left side: one line per team, always in the same order, so that a glance is enough. */
export class Roster {
  private list = h('div');
  /** Below the teams: artillery and other help from outside. */
  readonly support = h('section.support', { hidden: true });
  /** Reserves on their way. */
  readonly coming = h('p.coming-up', { hidden: true }, h('b', null, 'Reserves: '), h('span'));
  readonly el = h('nav.roster.slate', { 'aria-label': 'Your teams' }, this.list, this.coming, this.support);
  private rows = new Map<string, { row: HTMLElement; text: HTMLElement; men: HTMLElement; ammo: HTMLElement; order: HTMLElement; orderKind: string }>();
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
  /** The name of a platoon chooses all its teams at once. */
  private heading(p: number, view: SideView): HTMLElement {
    const ids = view.own.filter((t) => (this.platoons?.[t.id] ?? 4) === p).map((t) => t.id);
    return h('button.platoon-name', { type: 'button', tip: p < 4 ? `Choose them all. Shift and ${p + 1}` : 'Choose them all', onclick: () => this.group(ids) }, ['1st platoon', '2nd platoon', '3rd platoon', 'Support'][p] ?? 'Reserves');
  }
  update(view: SideView, selected: Set<string>, hovered: string | null): void {
    let before = -1;
    for (const t of view.own) {
      const p = this.platoons ? this.platoons[t.id] ?? 4 : undefined;
      if (p !== undefined && p !== before && !this.rows.has(t.id)) this.list.append(this.heading(p, view));
      if (p !== undefined) before = p;
      let r = this.rows.get(t.id);
      if (!r) {
        const text = h('span.what');
        const men = h('span.men');
        const ammo = h('span.ammo', { title: '' });
        const order = h('span.doing');
        const row = h('button.team', {
          type: 'button',
          onclick: (e: MouseEvent) => this.pick(t.id, e.shiftKey || e.ctrlKey),
          ondblclick: () => this.goTo(t.id),
          onpointerenter: () => this.hover(t.id),
          onpointerleave: () => this.hover(null),
        }, h('span.mark', null, teamSymbol(kindOf(t))), h('span.who', null, h('span', null, h('b', null, shortTeam(t.name)), h('em', null, leaderOf(t))), text), h('span.state', null, men, ammo), order);
        r = { row, text, men, ammo, order, orderKind: '' };
        this.rows.set(t.id, r);
        this.list.append(row);
      }
      const up = t.soldiers.filter(standing).length;
      setText(r.text, shortStatus(t.status.text));
      setAttr(r.row, 'data-tone', up === 0 && !t.vehicle ? 'lost' : t.status.tone);
      setClass(r.row, 'on', selected.has(t.id));
      setClass(r.row, 'near', hovered === t.id);
      const pips = t.soldiers.map((s) => (standing(s) ? (s.health === 'wounded' ? 'w' : s.pinned > 0.65 || s.nerve === 'frozen' || s.nerve === 'fleeing' ? 'p' : 'f') : 'x')).join('');
      if (r.men.dataset['v'] !== pips) {
        r.men.dataset['v'] = pips;
        r.men.replaceChildren(...[...pips].map((p) => h(`i.${p}`)));
        r.men.title = `${up} of ${t.soldiers.length} standing`;
      }
      setVar(r.ammo, '--v', String(Math.round(t.ammo * 20) / 20));
      setClass(r.ammo, 'low', t.ammo < 0.25);
      // Somebody who waits for a signal shows what he will do and which signal it is.
      const next = t.waitsFor ? t.later?.[0]?.order : undefined;
      const doing = next ?? t.order;
      const key = `${doing}${next ? t.waitsFor : ''}`;
      if (r.orderKind !== key) {
        r.orderKind = key;
        r.order.replaceChildren(...(doing === 'none' || doing === 'cancel' ? [] : [orderIcon(doing)]));
        setAttr(r.order, 'data-signal', next ? String(t.waitsFor) : '');
      }
    }
  }
}

/** Who a man is, in a few lines. The same words as in the company's book. */
function aboutMan(m: SoldierRecord): Child {
  const last = m.history.slice(-3);
  return h('div.about-man', null, h('b', null, m.name), h('span', null, `${rankWord(m.rank)}, ${m.age} years, from ${m.home}. ${m.battles ? count(m.battles, 'battle') : 'His first battle'}.`), h('p.hand', null, character(m)),
    last.length ? h('ul', null, last.map((e) => h('li', null, `${/^\d+$/.test(e.day) ? `Day ${e.day}` : e.day}${e.place ? `, ${e.place}` : ''}. ${e.text}.`))) : null);
}

/** The notebook page of the chosen team: every man, what he carries and how he is. */
export class TeamPage {
  readonly el = h('section.team-page.paper', { hidden: true });
  private shown = '';
  private men = new Map<string, { row: HTMLElement; state: HTMLElement; rounds: HTMLElement; press: HTMLElement }>();
  private status = h('p.status');
  private command = h('span.command');
  private ammo = h('span.ammo');
  /** Rounds, shells and grenades by kind, when the rules tell. */
  private stock = h('ul.what-is-left');
  private machine: { turn: (hull: number, turret: number) => void; state: HTMLElement; load: HTMLElement } | null = null;

  /** `all` = every own team, to say who rides on a tank. */
  update(teams: TeamView[], names: Map<string, SoldierRecord>, all: TeamView[] = teams): void {
    const key = teams.map((t) => t.id).join();
    if (!teams.length) {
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
        this.el.replaceChildren(h('header', null, h('h2.head', null, count(teams.length, 'team'))),
          h('p.quiet', null, 'They get the same order, and keep their places beside each other.'),
          h('ul.many', null, teams.map((t) => h('li', null, teamSymbol(kindOf(t)), h('span', null, teamLabel(t))))));
      } else {
        const t = teams[0]!;
        const def = sim.templates[t.template];
        this.el.replaceChildren(
          h('header', null, teamSymbol(kindOf(t)), h('h2.head', { 'data-long': teamLabel(t).length > 18 ? '' : undefined }, teamLabel(t)), h('span.stock', { tip: 'Ammunition left, of what they started with.' }, 'Ammunition', this.ammo)),
          h('div.now-line', null, this.status, this.command),
          ...(t.vehicle ? this.vehicle(t.vehicle.type) : []), this.stock,
          h('div.men-table', { role: 'table', 'data-crew': t.vehicle ? '' : undefined }, t.soldiers.map((s) => this.man(s, names.get(s.id)))),
          ...(def ? [h('footer.small.quiet', null, `${def.strength}. ${def.weakness}.`.replace(/\.\./g, '.'))] : []),
        );
      }
    }
    if (teams.length !== 1) return;
    const t = teams[0]!;
    setText(this.status, t.status.text);
    setAttr(this.status, 'data-tone', t.status.tone);
    setVar(this.ammo, '--v', String(Math.round(t.ammo * 50) / 50));
    setClass(this.ammo, 'low', t.ammo < 0.25);
    if (t.vehicle && this.machine) {
      this.machine.turn(t.vehicle.heading, t.vehicle.turretHeading);
      const works = VEHICLE_STATE[t.vehicle.state];
      setText(this.machine.state, works.text);
      setClass(this.machine.state, 'bad', works.bad);
      const riders = all.filter((x) => x.rides === t.id);
      const seats = sim.vehicles[t.vehicle.type]?.carries ?? 0;
      setText(this.machine.load, riders.length ? `Carries ${riders.map(teamLabel).join(' and ')}` : seats ? `Room for ${seats} men` : '');
    }
    const stock = t.stock ? stockOf(t.stock) : [];
    const key2 = stock.map((x) => `${x.word}${x.n}`).join();
    if (this.stock.dataset['v'] !== key2) {
      this.stock.dataset['v'] = key2;
      this.stock.hidden = !stock.length;
      this.stock.replaceChildren(...stock.map((x) => h(x.n ? 'li' : 'li.used-up', null, x.word, ' ', h('b.num', null, x.n || 'none'))));
    }
    setText(this.command, t.inCommand ? '' : 'Out of touch with command');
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
    const load = h('p.small.quiet.load');
    this.machine = { turn: plan.turn, state, load };
    const mm = (a: { mm: number; slope: number }) => h('dd', null, h('b.num', null, throughArmour(a)), ' mm');
    return [h('div.machine', { tip: 'North is up. The thicker the line, the more steel a shell must go through.' }, plan.el,
      h('div', null, state, h('dl', null, h('dt', null, 'Front'), mm(v.armour.hullFront), h('dt', null, 'Side'), mm(v.armour.hullSide), h('dt', null, 'Rear'), mm(v.armour.hullRear), ...(v.turret ? [h('dt', null, 'Turret'), mm(v.armour.turretFront)] : [])), load))];
  }
  private man(s: SoldierView, who?: SoldierRecord): HTMLElement {
    const state = h('span.now');
    const rounds = h('span.rounds', { title: 'Rounds in the weapon' });
    const press = h('span.press', { title: 'Upper bar: how pinned he is. Lower bar: how tired he is.' });
    const row = h('div.man', { role: 'row', 'data-tip': 'beside', tip: who && (() => aboutMan(who)) },
      h('span.name', null, h('b', null, s.name), h('small', null, [who && shortRank(who.rank), ROLE_NAME[s.role]].filter(Boolean).join(', '))),
      h('span.gun', null, weaponName(s.weapon)), rounds, press, state);
    this.men.set(s.id, { row, state, rounds, press });
    return row;
  }
}

/** The orders, in a row that never changes place. */
export class OrderBar {
  readonly el: HTMLElement;
  private buttons = new Map<string, HTMLElement>();
  constructor(kinds: readonly (keyof typeof ORDERS)[], pick: (kind: keyof typeof ORDERS) => void) {
    this.el = h('div.order-bar.slate', { role: 'toolbar', 'aria-label': 'Orders', hidden: true }, kinds.map((k) => {
      const b = h('button.order', { type: 'button', onclick: () => pick(k), tip: () => [h('b', null, ORDERS[k].name), h('br'), ORDERS[k].does] },
        orderIcon(k), h('span', null, ORDERS[k].name), keyCap(ORDERS[k].key));
      this.buttons.set(k, b);
      return b;
    }));
  }
  /** `smoke` = how much smoke the chosen teams have. 0 dims the order, null leaves it as it is. */
  update(visible: boolean, active: string | null, smoke: number | null): void {
    if (this.el.hidden === visible) this.el.hidden = !visible;
    for (const [k, b] of this.buttons) setClass(b, 'on', k === active);
    const b = this.buttons.get('smoke');
    if (b) { setClass(b, 'none', smoke === 0); setAttr(b, 'data-left', smoke === null ? '' : String(smoke)); }
  }
}
