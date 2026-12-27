import type { BattleMap, Quality, TeamRecord, UiModule } from '../shared/index.ts';
import { audio } from '../audio/index.ts';
import { mapgen } from '../mapgen/index.ts';
import { buildMapsInThreads } from './game/mapThreads.ts';
import { quickSetup } from '../sim/index.ts';
import type { Screen } from './app.ts';
import { campaign } from '../campaign/index.ts';
import { battleScreen } from './battle/screen.ts';
import type { BattleOptions } from './battle/screen.ts';
import { introScreen } from './area/intro.ts';
import { CampaignFlow } from './area/flow.ts';
import type { Host } from './area/flow.ts';
import { keepForce, keptForce } from './game/kept.ts';
import { learnKeys } from './parts/keys.ts';
import { noteBattle } from './game/record.ts';
import { pointsFor, raise, suggestForce, templatesAt } from './game/forces.ts';
import { armyScreen, arrange } from './screens/army.ts';
import type { ArmyChoice } from './screens/army.ts';
import { lessonPlan } from './game/lesson.ts';
import { nationOn, placeText } from './game/places.ts';
import { keepChoice, lastChoice, quickPlan } from './game/quick.ts';
import { nationIn } from './area/names.ts';
import type { BattlePlan } from './game/run.ts';
import { BattleRun } from './game/run.ts';
import { AUTO, autoSlot, campaignSlot, cannotKeep, isAuto, listSaves, newId, readSave, removeSave, writeSave } from './game/saves.ts';
import type { Save, SavedBattle } from './game/saves.ts';
import { applySettings, saveSettings, settings } from './game/settings.ts';
import { stepsBack } from './parts/back.ts';
import { h, hideTip } from './parts/dom.ts';
import { installTextures } from './parts/textures.ts';
import { loadingScreen } from './screens/loading.ts';
import { manualPage } from './screens/manual.ts';
import { menuScreen } from './screens/menu.ts';
import type { QuickChoice } from './game/quick.ts';
import { clock, other } from './game/words.ts';
import { quickScreen } from './screens/quick.ts';
import { replayScreen } from './screens/replay.ts';
import { resultScreen } from './screens/result.ts';
import type { Report } from './screens/result.ts';
import { paperPage, savesPage } from './screens/saves.ts';
import { settingsPage } from './screens/settings.ts';
import { soundsScreen } from './screens/sounds.ts';

/**
 * Address options used by scripts/shot.ts and by every session:
 *   ?map=<id>&view=<name>&seed=1&ticks=600&still   a computer battle without panels, for judging the look
 *   &hud                                           the same with the player's interface
 *   ?sounds                                        every sound, to listen to
 *   ?go=lesson | campaign | quick | army | battle | result             straight to a screen, with the last choices (&seed= &map= &side=german &defend)
 */
export const ui: UiModule = {
  async startApp(root) {
    const app = new App(root, new URLSearchParams(location.search));
    await app.start();
  },
};

class App {
  private root: HTMLElement;
  private query: URLSearchParams;
  private now: Screen | null = null;
  private maps = new Map<string, BattleMap>();

  constructor(root: HTMLElement, query: URLSearchParams) {
    this.root = root;
    this.query = query;
  }
  async start(): Promise<void> {
    buildMapsInThreads();
    // For tests: the address decides the detail of every screen, not only of the battle.
    if (this.query.has('quality')) settings.quality = this.quality();
    installTextures();
    applySettings();
    for (const [k, v] of Object.entries(settings.volume)) audio.setVolume(k as keyof typeof settings.volume, v);
    // Browsers only allow sound after the first click or key.
    for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => void audio.start(), { capture: true });
    // Pinching on a page would make the whole page larger. The size of the letters is in the settings, and Ctrl with + and - still works.
    window.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
    stepsBack(() => Boolean(this.root.querySelector('[data-home]')));
    void learnKeys();
    await Promise.all(['400 16px Overpass', '700 16px Overpass', "400 16px 'Old Standard'", "italic 400 16px 'Old Standard'", '400 16px Hand'].map((f) => document.fonts.load(f))).catch(() => undefined);
    const q = this.query;
    if (q.has('sounds')) this.show(soundsScreen());
    else if (q.has('map') && !q.has('go')) return this.lookOnly();
    else if (q.get('go') === 'quick') this.quick();
    else if (q.get('go') === 'lesson') await this.lesson();
    else if (q.get('go') === 'campaign') await CampaignFlow.begin(this.host(), q.get('id') ?? 'firstfive', q.get('side') === 'german' ? 'axis' : 'allied');
    else if (q.get('go') === 'army') await this.army();
    else if (q.get('go') === 'battle' || q.get('go') === 'result') return this.quickBattle(q.get('go') === 'result');
    else await this.menu();
    document.body.dataset['ready'] = 'yes';
  }
  private show(next: Screen): void {
    hideTip();
    this.now?.dispose?.();
    this.root.replaceChildren(next.el);
    this.now = next;
    audio.mood(next.mood === undefined ? { hour: 5.5, weather: 'clear', season: 'summer' } : next.mood);
  }
  private async map(id: string): Promise<BattleMap> {
    let m = this.maps.get(id);
    if (!m) this.maps.set(id, (m = await mapgen.loadMap(id)));
    return m;
  }

  private async menu(): Promise<void> {
    // The sheet on the table is that of the last quick battle.
    const { map: lately } = lastChoice();
    const map = await this.map(lately === 'testfield' ? mapgen.mapIds()[0]! : lately);
    const kept = (await listSaves().catch(() => [])).filter((s) => isAuto(s.id));
    const last = kept[0];
    const goOn = async (id: string) => { const save = await readSave(id); if (save) await this.load(save); };
    const page = (title: string, body: HTMLElement) => this.show({ el: paperPage(title, body, () => void this.menu()) });
    const ready = Object.values(campaign.campaigns);
    this.show(menuScreen(map, [
      ...(last ? [{ label: 'Continue', note: `${last.name}. ${last.about}.`, go: () => void goOn(last.id) }] : []),
      { label: 'The first hedge', note: `${settings.lessonDone ? '' : 'Start here. '}Two teams, one hedge, ten minutes.`, go: () => void this.lesson() },
      { label: 'Quick battle', note: 'Choose a place, a side and your men, and fight.', go: () => this.quick() },
      ...(ready.length ? ready.map((c) => ({ label: c.name, note: kept.some((s) => s.id === campaignSlot(c.id)) ? 'A campaign. You are in the middle of it.' : `A campaign in ${nationIn(c, 'allied') === 'su' ? 'Ukraine' : 'Normandy'}. ${c.days} days, ${c.regions.filter((r) => !r.base).length} places to fight for.`, go: () => this.newCampaign(c.id) }))
        : [{ label: 'The Road to Saint-Lô', note: 'Twelve days in July 1944, field by field. Not ready yet.', go: () => undefined, off: true }]),
    ], [
      { label: 'Field manual', go: () => page('Field manual', manualPage()), note: '' },
      { label: 'Saved games', go: () => page('Saved games', savesPage((s) => void this.load(s))), note: '' },
      { label: 'Settings', go: () => page('Settings', settingsPage(false)), note: '' },
      { label: 'Credits', go: () => page('Credits', creditsPage()), note: '' },
    ], cannotKeep()));
  }
  private async load(save: Save): Promise<void> {
    const { data } = save;
    if (data.kind === 'campaign') return CampaignFlow.resume(this.host(), data);
    await this.battle(await this.quickPlan(data.choice, data.teams, data.platoons, data.against), { resume: data.battle });
  }
  private async newCampaign(id: string): Promise<void> {
    const old = await readSave(campaignSlot(id)).catch(() => undefined);
    this.show(introScreen(id, { ...(old && { old: { about: `${old.name}. ${old.about}.`, goOn: () => void this.load(old) } }), back: () => void this.menu(), begin: (state) => void CampaignFlow.begin(this.host(), id, state.player, state) }));
  }
  private host(): Host {
    return {
      show: (s) => this.show(s), menu: () => void this.menu(), forget: (id) => removeSave(campaignSlot(id)).catch(() => undefined), map: (id) => this.map(id), fight: (plan, extra) => this.battle(plan, extra), result: (run, plan) => this.result(run, plan),
      save: (data, name, about, auto) => writeSave({ id: auto ? autoSlot(data) : newId(), name, about, when: Date.now(), data }),
    };
  }
  private async lesson(): Promise<void> {
    const plan = await lessonPlan();
    plan.finish = () => ({ lines: ['Pin him with one team, go around with the other. It works on every map, and it is never as easy as here.'], label: 'Main menu', next: () => { settings.lessonDone = true; saveSettings(); void this.menu(); } });
    await this.battle(plan);
  }
  private quick(): void {
    const c = lastChoice();
    if (this.query.get('map')) c.map = this.query.get('map')!;
    this.show(quickScreen(c, this.maps, {
      back: () => void this.menu(),
      next: () => { c.seed = Math.floor(Math.random() * 1e9); keepChoice(c); void this.army(); },
    }));
  }
  /** The men somebody has chosen before he went back to look at the place once more. */
  private raised: { nation: string; company: ArmyChoice[] } | null = null;
  private async army(): Promise<void> {
    const c = this.choice();
    const map = await this.map(c.map);
    const nation = nationOn(c.map, c.player);
    const officers = () => arrange(raise(suggestForce(c.map, c.player, c.attack, pointsFor(c.map, c.points, c.attack)), 'o', c.seed));
    const slip = keptForce(c.map, c.player, c.attack, c.points);
    const mine = slip && (() => raise(slip.map(([id]) => id), 'o', c.seed).map((team, i) => ({ team, platoon: slip[i]![1] })));
    const key = `${nation} ${c.attack} ${c.points}`;
    const there = templatesAt(c.map, c.player);
    const again = this.raised?.nation === key && this.raised.company.every((x) => there.some((t) => t.id === x.team.template)) ? this.raised.company : null;
    this.show(armyScreen({
      title: placeText(c.map, map.name).title, nation, side: c.player, map, attack: c.attack, budget: pointsFor(c.map, c.points, c.attack), pool: 'free', money: 'points', seed: c.seed,
      start: again ?? (mine ? mine() : officers()), sets: [...(mine ? [{ label: 'My last force', make: mine }] : []), { label: 'The officers\' choice', make: officers }, { label: 'Nobody', make: () => [] }],
      back: (company) => { this.raised = { nation: key, company }; this.quick(); },
      next: (company) => { this.raised = null; keepForce(nation, c.attack, c.points, company.map((x) => [x.team.template, x.platoon])); void this.quickBattle(false, company); },
    }));
  }
  private choice(): ReturnType<typeof lastChoice> {
    const c = lastChoice();
    const q = this.query;
    if (q.get('map') && q.get('map') !== c.map) { c.map = q.get('map')!; const t = placeText(c.map); c.hour = t.hour; c.weather = t.weather ?? c.weather; c.points = t.armour?.size ?? c.points; }
    if (q.get('seed')) c.seed = Number(q.get('seed'));
    if (q.get('side') === 'german') c.player = 'axis';
    if (q.has('defend')) c.attack = false;
    if (q.get('hour')) c.hour = Number(q.get('hour'));
    return c;
  }
  private async quickPlan(c: QuickChoice, teams: TeamRecord[], platoons: Record<string, number> | undefined, against?: TeamRecord[]): Promise<BattlePlan> {
    // The battle changes nothing in these records, but the saved copy must be the men as they were at the start.
    const start = structuredClone(teams);
    const plan = await quickPlan(c, teams, structuredClone(against));
    if (platoons) plan.platoons = platoons;
    const foe = other(c.player);
    const theirs = structuredClone(plan.setup.forces[foe].teams);
    plan.keep = (battle) => ({ kind: 'quick', choice: c, teams: start, platoons, against, battle });
    plan.ended = (result) => noteBattle(c, result);
    plan.again = () => this.quickPlan({ ...c, seed: c.seed + 1 }, structuredClone(start), platoons, against);
    plan.turn = () => {
      const turned: QuickChoice = { ...c, player: foe, attack: !c.attack, odds: 1 / (c.odds || 1), seed: c.seed + 1 };
      keepChoice(turned);
      return this.quickPlan(turned, theirs, Object.fromEntries(arrange(theirs).map((x) => [x.team.id, x.platoon])), start);
    };
    return plan;
  }
  private async quickBattle(finish = false, company?: ArmyChoice[]): Promise<void> {
    const c = this.choice();
    const teams = company ? [...company].sort((a, b) => a.platoon - b.platoon).map((x) => x.team) : raise(suggestForce(c.map, c.player, c.attack, pointsFor(c.map, c.points, c.attack)), 'o', c.seed);
    const plan = await this.quickPlan(c, teams, company && Object.fromEntries(company.map((x) => [x.team.id, x.platoon])));
    if (!finish) return this.battle(plan);
    const run = new BattleRun(plan, true);
    while (!run.battle.result() && run.battle.tick < 60000) run.step();
    this.result(run, plan);
  }
  private async battle(plan: BattlePlan, extra: Partial<BattleOptions> = {}): Promise<void> {
    const wait = loadingScreen(plan);
    this.show(wait);
    await new Promise((r) => setTimeout(r, 60));
    const over = (run: BattleRun) => this.result(run, plan);
    const save = plan.keep && (async (run: BattleRun, auto: boolean, at: SavedBattle = run.snapshot()) => {
      const data = plan.keep!(at);
      await writeSave({ id: auto ? autoSlot(data) : newId(), name: `${plan.title}, ${clock(run.view().hour)}`, when: Date.now(), about: plan.finish ? 'In the middle of a battle' : plan.setup.attacker === run.player ? 'Attack' : 'Defence', data });
    });
    try {
      this.show(await battleScreen(plan, { ...(this.query.has('quality') && { quality: this.quality() }), leave: () => void this.menu(), over, progress: wait.progress, back: (at: SavedBattle) => void this.battle(plan, { ...extra, resume: at }), ...(save && { save }), ...extra }));
    } catch (error) {
      console.error(error);
      // The most common reason by far is a browser that may not use the graphics card.
      const blind = !document.createElement('canvas').getContext('webgl2');
      this.show({ el: h('main.screen.table.page-screen', null, h('article.page.paper.no-ground', null, h('h1.map-title', null, blind ? 'This browser cannot draw the ground' : 'The ground could not be built'),
        blind ? [h('p', null, 'The battlefield needs the graphics card (WebGL 2), and this browser may not use it. Three things that usually help:'),
          h('ul', null, h('li', null, 'Switch on "Use graphics acceleration when available" in the settings of the browser, under System, and start it again.'), h('li', null, 'Bring the browser and the driver of the graphics card up to date.'), h('li', null, 'Try another browser: Chrome, Edge or Firefox.'))]
          : h('p', null, 'This is a fault in the game, and nothing you did. Another place or another battle may work.'),
        h('p.small.quiet', null, error instanceof Error ? error.message : String(error)),
        h('button.btn.main', { type: 'button', onclick: () => void this.menu() }, 'Main menu'))) });
    }
  }
  private result(run: BattleRun | Report, plan: BattlePlan): void {
    // A finished quick battle has nothing to continue. A campaign keeps itself.
    if (!plan.finish) void removeSave(AUTO).catch(() => undefined);
    if (!('settled' in run) && !run.auto) plan.ended?.(run.battle.result()!);
    const change = plan.finish?.('settled' in run ? run.settled : run.battle.result()!) ?? null;
    const report = () => this.show(resultScreen(run, change, {
      menu: () => void this.menu(), again: () => void (plan.again?.() ?? Promise.resolve({ ...plan, setup: { ...plan.setup, seed: plan.setup.seed + 1 } })).then((p) => this.battle(p)),
      ...(plan.turn ? { turn: () => void plan.turn!().then((p) => this.battle(p)) } : {}),
      watch: (m) => { if ('settled' in run) return; this.show(loadingScreen(plan)); setTimeout(() => void replayScreen(run, m, report).then((s) => this.show(s)), 60); },
    }));
    report();
    document.body.dataset['ready'] = 'yes';
  }

  private quality(): Quality {
    return (this.query.get('quality') as Quality | null) ?? settings.quality;
  }

  /** The battle without a player, for screenshots by every session. */
  private async lookOnly(): Promise<void> {
    const q = this.query;
    const map = await this.map(q.get('map')!);
    const text = placeText(map.id, map.name);
    const auto = !q.has('play');
    const setup = quickSetup(map, Number(q.get('seed') ?? 1));
    const screen = await battleScreen({ setup, player: 'allied', title: text.title, briefing: { ground: text.ground, goal: text.attack.allied, enemy: text.enemy.allied } }, {
      auto, still: q.has('still'), view: q.get('view') ?? undefined, quality: this.quality(),
      ...((q.has('ticks') || auto) && { ticks: Number(q.get('ticks') ?? 0) }), leave: () => location.assign('?'), over: () => location.reload(),
    });
    if (auto && !q.has('hud')) screen.el.classList.add('bare');
    this.show(screen);
  }
}

function creditsPage(): HTMLElement {
  const p = (...t: string[]) => t.map((x) => h('p', null, x));
  return h('div.credits', null,
    ...p('Contested Ground is made with Three.js, TypeScript and Vite. The ground, the soldiers, the weapons and the map sheets are made with code.'),
    h('h3', null, 'Type'), ...p('Overpass by the Overpass Project Authors. Old Standard by Alexey Kryukov. La Belle Aurore by Kimberly Geswein. All under the SIL Open Font License.'),
    h('h3', null, 'Ground'), ...p('Heights from SRTM (NASA, USGS) and EU-DEM (Copernicus, funded by the European Union). Roads, woods and streams after Overture Maps and OpenStreetMap contributors. Woods on the campaign maps after ESA WorldCover.'),
    h('h3', null, 'Men'), ...p('Their shape goes back to the MakeHuman base mesh (public domain). Faces, uniforms and everything they carry are made with our own scripts.'),
    h('h3', null, 'History'), ...p('For Normandy the US Army history St-Lô (7 July to 19 July 1944) is the main source. For the Korsun pocket the sources disagree about many days and places. The notes for each map say what is real, what is invented, and where nobody knows.'),
    ...p('This game shows a war in which real people died at these places. It does not celebrate either side.'));
}
