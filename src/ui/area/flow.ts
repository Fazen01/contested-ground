import type { BattleMap, CampaignOrder, CampaignState, PendingBattle, Side, TeamKind } from '../../shared/index.ts';
import { audio } from '../../audio/index.ts';
import { campaign, loadCampaign } from '../../campaign/index.ts';
import type { Screen } from '../app.ts';
import type { BattleOptions } from '../battle/screen.ts';
import { MAX_TEAMS, sortTeams } from '../game/forces.ts';
import { expected } from '../game/expected.ts';
import { BattleRun } from '../game/run.ts';
import type { BattlePlan } from '../game/run.ts';
import { packBattle } from '../game/saves.ts';
import type { SaveData, SavedBattle } from '../game/saves.ts';
import { KIND_NAME, PEOPLE, SUPPORT_NAME, WEATHER, clock, count, mayLift, other, plainRanks, shortRank, times } from '../game/words.ts';
import { h } from '../parts/dom.ts';
import { teamSymbol } from '../parts/icons.ts';
import { SheetView } from '../parts/sheet.ts';
import { armyScreen, arrange } from '../screens/army.ts';
import type { ArmyChoice } from '../screens/army.ts';
import { loadingScreen } from '../screens/loading.ts';
import type { Report } from '../screens/result.ts';
import { scaleBar } from '../screens/menu.ts';
import { paintZones } from '../screens/quick.ts';
import { sim } from '../../sim/index.ts';
import { endingScreen } from './ending.ts';
import { mapsOf, unfoldingScreen } from './intro.ts';
import { fetchMaps } from '../game/mapThreads.ts';
import { enemyAt, groundOf, wordsAt } from './ground.ts';
import { dateOf, nationIn, whenIn } from './names.ts';
import { honoursScreen, newHonours } from './honours.ts';
import { campaignScreen } from './screen.ts';

/** What the campaign needs from the rest of the program. */
export interface Host {
  show: (s: Screen) => void;
  fight: (plan: BattlePlan, extra?: Partial<BattleOptions>) => Promise<void>;
  result: (run: BattleRun | Report, plan: BattlePlan) => void;
  menu: () => void;
  /** Nothing left to continue. */
  forget: (campaign: string) => Promise<unknown>;
  map: (id: string) => Promise<BattleMap>;
  save: (data: SaveData, name: string, about: string, auto: boolean) => Promise<void>;
}

/** Leads through a campaign: orders on the map, the battles they cause, and back to the map. */
export class CampaignFlow {
  private host: Host;
  private state: CampaignState;
  private queue: PendingBattle[] = [];
  /** The map when the player last gave orders. */
  private seen: CampaignState | undefined;

  constructor(host: Host, state: CampaignState) {
    this.host = host;
    this.state = state;
  }
  /** All battle maps, several at a time. A page with a bar comes up only when it takes a moment. */
  private static async unfold(host: Host, id: string): Promise<void> {
    const page = unfoldingScreen(id);
    const soon = setTimeout(() => host.show(page), 180);
    try { await fetchMaps(mapsOf(id), page.progress); await loadCampaign(id); } finally { clearTimeout(soon); }
  }
  /** `state` = the first morning as it was shown on the first page, so that the same men go. */
  static async begin(host: Host, id: string, side: Side, state?: CampaignState): Promise<void> {
    await CampaignFlow.unfold(host, id);
    new CampaignFlow(host, state ?? campaign.start(id, side, Math.floor(Math.random() * 1e9))).go();
  }
  static async resume(host: Host, data: Extract<SaveData, { kind: 'campaign' }>): Promise<void> {
    await CampaignFlow.unfold(host, data.state.def);
    const flow = new CampaignFlow(host, data.state);
    flow.queue = await Promise.all(data.queue.map(async ({ map, setup, ...b }) => flow.local({ ...b, setup: { ...setup, map: await host.map(map) } })));
    const now = flow.queue[0];
    if (data.battle && now) await flow.lead(now, data.battle.teams, data.battle.platoons, data.battle.run);
    else flow.go();
  }
  /** The next thing to do: a battle that waits, or the map. */
  go(): void {
    const b = this.queue[0];
    if (b) this.brief(b);
    else if (this.state.outcome) this.ending();
    else this.overview();
  }
  /** A battle on ground that has the names of its own region. */
  private local(b: PendingBattle): PendingBattle {
    const r = this.def.regions.find((x) => x.id === b.region);
    return r ? { ...b, setup: { ...b.setup, map: groundOf(r, b.setup.map) } } : b;
  }
  private get def() {
    return campaign.campaigns[this.state.def]!;
  }
  private regionName(id: string): string {
    return this.def.regions.find((r) => r.id === id)?.name ?? id;
  }
  private keep(auto: boolean, battle?: Extract<SaveData, { kind: 'campaign' }>['battle']): Promise<void> {
    const s = this.state;
    const day = dateOf(this.def.startDate, s.day);
    return this.host.save({ kind: 'campaign', state: s, queue: this.queue.map(packBattle), ...(battle && { battle }) }, `${this.def.name}, ${day}`, battle && this.queue[0] ? `In the battle at ${this.regionName(this.queue[0].region)}` : `${PEOPLE[nationIn(this.def, s.player)].side} side, day ${s.day}`, auto);
  }

  /** The last page: how it ended, and the names of those who did not come home. */
  private ending(): void {
    if (this.post(() => this.ending())) return;
    const leave = () => { audio.ui('page'); void this.host.forget(this.state.def).finally(this.host.menu); };
    void this.keep(true).catch(() => undefined);
    this.host.show(endingScreen(this.state, leave));
  }

  /** What has already been told: honours are shown once. */
  private told: CampaignState | null = null;
  /** What came with the post. True when there was something to show, and `then` goes on afterwards. */
  private post(then: () => void): boolean {
    const news = this.seen && this.told !== this.state ? newHonours(this.seen, this.state) : [];
    this.told = this.state;
    if (!news.length) return false;
    void this.keep(true).catch(() => undefined);
    this.host.show(honoursScreen(this.state, news, then));
    return true;
  }
  private overview(): void {
    if (this.post(() => this.overview())) return;
    const kept = this.keep(true);
    this.host.show(campaignScreen({
      kept, state: this.state, before: this.seen, menu: this.host.menu, save: () => this.keep(true),
      advance: (orders: CampaignOrder[]) => {
        this.seen = this.state;
        const next = campaign.advance(this.state, orders);
        this.state = next.state;
        this.queue = next.battles.map((b) => this.local(b));
        this.go();
      },
    }));
  }

  /** Before a battle: where, who is there, and who shall lead it. */
  private brief(b: PendingBattle): void {
    void this.keep(true).catch(() => undefined);
    const { map, attacker, startHour, weather } = b.setup;
    const me = this.state.player;
    const text = wordsAt(this.def, b.region, map);
    const sheet = new SheetView(map, { scars: b.setup.scars ?? map.before });
    sheet.marks = (ctx, v) => paintZones(ctx, v, map, { attack: attacker === me });
    const name = (id: string) => this.state.groups.find((g) => g.id === id)?.name ?? id;
    const foe = b.groups[other(me)].filter((id) => this.state.intel[me].some((i) => i.group === id && i.region === b.region)).map(name);
    const force = b.setup.forces[me];
    const attack = attacker === me;
    const ways = expected(map, attack);
    const about = enemyAt(text, me, attack);
    const kinds = new Map<TeamKind, number>();
    for (const t of force.teams) { const k = sim.templates[t.template]?.kind; if (k) kinds.set(k, (kinds.get(k) ?? 0) + 1); }
    const men = force.teams.reduce((n, t) => n + t.soldiers.length, 0);
    const help = force.support.map((s) => `${SUPPORT_NAME[s.kind].toLowerCase()} ${times(s.missions)}`);
    const later = force.reserves.map((r) => `${count(r.teams.length, 'team')} after ${count(r.afterMinutes, 'minute')}`);
    const dug = force.digIn ?? 0;
    const el = h('main.screen.paper.sheet-screen', null,
      h('div.margin.form.before-battle', null,
        h('header', null, h('p.head', null, `${dateOf(this.def.startDate, this.state.day)}, ${clock(startHour)}. ${WEATHER[weather].name}.`), h('h1.map-title', null, attack ? 'We attack ' : 'They attack ', h('span.whole', null, this.regionName(b.region)))),
        h('dl.scroll', null,
          h('dt', null, 'The ground'), h('dd', null, text.ground || this.def.regions.find((r) => r.id === b.region)?.note, mayLift(b.setup)),
          h('dt', null, 'Our task'), h('dd', null, h('b', null, (attack ? text.attack : text.defend)[me])),
          h('dt', null, 'The enemy'), h('dd', null, about, about.includes(ways.wind) || !ways.words ? null : ` ${ways.words}`, foe.length ? ` Our patrols name ${foe.join(' and ')}.` : null, (force.scouted ?? 0) > 0.1 ? ' Some of their positions are marked on your map.' : null),
          h('dt', null, 'We have'), h('dd', null, h('p', null, `${count(men, 'man', 'men')} of ${b.groups[me].map(name).join(' and ')}${attack ? '' : dug < 0.2 ? ', with no time to dig' : dug < 0.7 ? ', in foxholes' : ', in good trenches'}.`),
            h('ul.kinds-row', null, [...kinds].map(([k, n]) => h('li', { tip: KIND_NAME[k] }, teamSymbol(k), h('b.num', null, n)))),
            help.length || later.length ? h('p', null, [help.length ? `On call: ${help.join(', ')}.` : '', later.length ? `Reserves: ${later.join(', ')}.` : ''].filter(Boolean).join(' ')) : null)),
        h('div.actions', { style: 'display:grid' }, h('button.btn.big.main', { type: 'button', onclick: () => { audio.ui('page'); this.muster(b); } }, 'Lead them yourself'), h('button.btn.big', { type: 'button', onclick: () => { audio.ui('page'); void this.officers(b); } }, 'Let the officers lead'))),
      h('figure.neat', null, sheet.el, h('figcaption', null, h('span', null, h('b', null, text.title)), scaleBar(() => sheet.scale), h('span', null, attack ? 'You start inside the blue line.' : 'You hold inside the blue line. Red shows where they come from.'))));
    this.host.show({ el, dispose: () => sheet.dispose() });
  }

  /** The company somebody has put together before he went back to read the orders once more. */
  private company: { battle: string; teams: ArmyChoice[] } | null = null;
  private muster(b: PendingBattle): void {
    const me = this.state.player;
    const force = b.setup.forces[me];
    const pool = sortTeams((b.pool?.[me] ?? force.teams).filter((t) => t.soldiers.some((m) => m.health === 'fit' || m.health === 'lightWound')), (t) => sim.templates[t.template]!);
    const cost = (list: typeof pool) => list.reduce((n, t) => n + sim.templates[t.template]!.cost, 0);
    const budget = b.points?.[me] ?? cost(pool);
    // Start with what the officers would send, then fill up while supply lasts.
    const start: ArmyChoice[] = arrange(sortTeams(force.teams, (t) => sim.templates[t.template]!)).slice(0, MAX_TEAMS);
    if (!b.pool) start.length = 0;
    for (const c of arrange(pool)) if (!start.some((s) => s.team.id === c.team.id) && start.length < MAX_TEAMS && cost([...start.map((s) => s.team), c.team]) <= budget) start.push(c);
    const battle = `${b.region} ${b.setup.seed}`;
    this.host.show(armyScreen({
      title: this.regionName(b.region), nation: nationIn(this.def, me), side: me, map: b.setup.map, scars: b.setup.scars, attack: b.setup.attacker === me, budget, pool, start: this.company?.battle === battle ? this.company.teams : start, seed: b.setup.seed, money: 'supply', when: whenIn(this.def.startDate),
      back: (teams) => { this.company = { battle, teams }; this.brief(b); }, next: (company) => void this.lead(b, company.sort((x, y) => x.platoon - y.platoon).map((c) => c.team), Object.fromEntries(company.map((c) => [c.team.id, c.platoon]))),
    }));
  }
  private plan(b: PendingBattle, teams: BattlePlan['setup']['forces']['allied']['teams'], platoons?: Record<string, number>): BattlePlan {
    const me = this.state.player;
    const text = wordsAt(this.def, b.region, b.setup.map);
    const attack = b.setup.attacker === me;
    const start = structuredClone(teams);
    const forces = { ...b.setup.forces, [me]: { ...b.setup.forces[me], teams } } as Record<Side, typeof b.setup.forces.allied>;
    return {
      title: this.regionName(b.region), player: me, setup: { ...b.setup, forces }, ...(platoons && { platoons }),
      briefing: { ground: text.ground || (this.def.regions.find((r) => r.id === b.region)?.note ?? ''), goal: (attack ? text.attack : text.defend)[me], enemy: enemyAt(text, me, attack) },
      judge: () => void this.officers(b), when: whenIn(this.def.startDate),
      keep: (run: SavedBattle) => ({ kind: 'campaign', state: this.state, queue: this.queue.map(packBattle), battle: { teams: start, platoons, run } }),
      finish: (result) => {
        const said = this.state.diary.length;
        const held = { ...this.state.holders };
        // Teams that stayed behind go back into the group with the others.
        const away = b.pool ? [] : b.setup.forces[me].teams.filter((t) => !teams.some((x) => x.id === t.id));
        this.state = campaign.finish(this.state, b, { ...result, teams: { ...result.teams, [me]: [...result.teams[me], ...away] } });
        this.queue = this.queue.filter((x) => x !== b);
        const changed = this.def.regions.filter((r) => this.state.holders[r.id] !== held[r.id]).map((r) => (this.state.holders[r.id] === me ? `${r.name} is ours.` : this.state.holders[r.id] === 'none' ? `Nobody holds ${r.name}.` : `${r.name} is theirs.`));
        // The story of the battle itself stands above already.
        const news = this.state.diary.slice(said).map((d) => plainRanks(d.text)).filter((t) => !t.includes(result.summary));
        return { lines: [...changed, ...news].slice(0, 5), label: this.queue.length ? 'The next battle' : 'Back to the map', next: () => this.go() };
      },
    };
  }
  private async lead(b: PendingBattle, teams: BattlePlan['setup']['forces']['allied']['teams'], platoons?: Record<string, number>, saved?: SavedBattle): Promise<void> {
    await this.host.fight(this.plan(b, teams, platoons), saved ? { resume: saved } : {});
  }
  /** The computer leads both sides. The player reads the report. */
  private async officers(b: PendingBattle): Promise<void> {
    const plan = this.plan(b, b.setup.forces[this.state.player].teams.slice(0, MAX_TEAMS));
    if (campaign.settle) return this.host.result({ plan, player: this.state.player, settled: campaign.settle(this.state, b) }, plan);
    const wait = loadingScreen(plan);
    this.host.show(wait);
    await new Promise((r) => setTimeout(r, 60));
    const run = new BattleRun(plan, true);
    const end = plan.setup.minutes * 600 * 1.5;
    let called = false;
    let until = performance.now() + 40;
    while (!run.battle.result() && run.battle.tick < end * 1.5) {
      run.step();
      // An attack that has gone on far too long is called off.
      if (run.battle.tick > end && !called) { called = true; run.battle.order(plan.setup.attacker, { type: 'withdraw' }); }
      if (performance.now() > until) { wait.progress(Math.min(0.98, run.battle.tick / (plan.setup.minutes * 600))); await new Promise((r) => setTimeout(r, 0)); until = performance.now() + 40; }
    }
    if (!run.battle.result()) { this.brief(b); return; }
    this.host.result(run, plan);
  }
}
