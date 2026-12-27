import type { BattleScene, Contact, Order, OrderKind, Post, Quality, SideView, SoldierRecord, TeamKind, TeamOrder, TeamRecord, TeamView, Vec2 } from '../../shared/index.ts';
import { SURFACES, TICKS_PER_SECOND, clamp, dist, headingTo, startZones } from '../../shared/index.ts';
import { audio } from '../../audio/index.ts';
import { render } from '../../render/index.ts';
import { daylight, sim } from '../../sim/index.ts';
import type { Screen } from '../app.ts';
import { everyFrame, h, hideTip, letGo, setAttr, setClass, setText, setVar, wheelTurn } from '../parts/dom.ts';
import { keyCap } from '../parts/keys.ts';
import { icon, orderIcon } from '../parts/icons.ts';
import { SheetView } from '../parts/sheet.ts';
import { expected, inside } from '../game/expected.ts';
import type { Expected } from '../game/expected.ts';
import { paintFoe } from '../screens/quick.ts';
import type { BattlePlan } from '../game/run.ts';
import { BattleRun } from '../game/run.ts';
import { apart, better, hostOf, others, up } from '../game/together.ts';
import type { SavedBattle } from '../game/saves.ts';
import { saveSettings, settings } from '../game/settings.ts';
import { manualPage } from '../screens/manual.ts';
import { paperPage } from '../screens/saves.ts';
import { settingsPage } from '../screens/settings.ts';
import { ENEMY_MOOD, ORDERS, ORDER_ROW, WEATHER, clock, count, kindOf, mayLift, moraleWord, seconds, standing, stopwatch, teamLabel, verdict, SUPPORT_NAME, smokeLeft, tellApart } from '../game/words.ts';
import { nationOn } from '../game/places.ts';
import { Guide } from './guide.ts';
import { Sergeant } from './sergeant.ts';
import { settle, twoPictures, watchCard } from './settle.ts';
import { Marks } from './marks.ts';
import type { Preview, SightLine } from './marks.ts';
import { enemySlip, knownAbout } from './intel.ts';
import type { Known } from './intel.ts';
import { byCover, looks, teamLooks } from './look.ts';
import { Messages } from './messages.ts';
import { Moments } from './moments.ts';
import { Passer, endingStrip } from './quietField.ts';
import { OrderBar, Roster, TeamPage, TeamStrip } from './panels.ts';
import { drawPocket, paintPocket } from '../parts/pocket.ts';
import { openSoldier } from '../parts/soldier.ts';
import './battle.css';
/** The speed for quiet minutes. It ends by itself. */
const WAIT = 10;

/** Orders at whose end the men look for a place each. */
const SETTLES: OrderKind[] = ['move', 'fast', 'sneak', 'advance', 'fallBack'];
type Tool = OrderKind | 'sight' | 'support' | 'join';
/** Around the pointer when the right button is held. Fixed places, so the hand learns them. */
const WHEEL: OrderKind[] = ['advance', 'assault', 'fire', 'smoke', 'fallBack', 'sneak', 'move', 'fast'];
const PACE: Partial<Record<OrderKind, number>> = { move: 1.2, fast: 3.2, sneak: 0.45, advance: 0.7, assault: 1.8, fallBack: 1.6 };
const ON_GROUND: OrderKind[] = ['move', 'fast', 'sneak', 'advance', 'assault', 'fallBack'];

export interface BattleOptions {
  auto?: boolean;
  /** Skip placing and run this many ticks first. For screenshots and tests. */
  ticks?: number;
  still?: boolean;
  view?: string | undefined;
  quality?: Quality;
  /** Go on with a saved battle. */
  resume?: SavedBattle;
  progress?: (share: number, doing?: string) => void;
  /** Keeps the battle. `auto` = the copy the game keeps by itself. */
  save?: (run: BattleRun, auto: boolean, at?: SavedBattle) => Promise<void>;
  /** Begins again from an earlier moment. */
  back?: (at: SavedBattle) => void;
  leave: () => void;
  over: (run: BattleRun) => void;
}

export async function battleScreen(plan: BattlePlan, o: BattleOptions): Promise<Screen> {
  const run = new BattleRun(plan, o.auto);
  const same = o.resume ? await run.resume(o.resume, o.progress ?? (() => undefined)) : true;
  const { map } = plan.setup;
  const canvas = h<HTMLCanvasElement>('canvas.battlefield');
  const top = h<HTMLCanvasElement>('canvas.marks');
  const el = h('main.screen.battle', { tabindex: '-1', style: 'visibility:hidden' }, h('div.battle-view', null, canvas, top));
  // The scene needs the size of its canvas, so the page must be in place first. It stays out of sight behind the loading page until all is ready.
  document.body.append(el);
  audio.between(nationOn(map.id, 'allied'), nationOn(map.id, 'axis'));
  const watched = watchCard(canvas, (share) => o.progress?.(share));
  const scene = await render.createBattleScene(canvas, map, o.quality ?? settings.quality).finally(watched);
  // The first picture paints all the ground in sight at once, and the page stands still for it. So it says what is going on, and is drawn once more before that.
  o.progress?.(1, 'Painting the fields and the hedges');
  if (o.progress) await twoPictures();
  const screen = new BattleScreen(run, o, el, canvas, top, scene);
  // For tests in the browser: the running battle, only on a developer's machine.
  if (import.meta.env.DEV) (globalThis as { battleScreen?: unknown }).battleScreen = screen;
  if (!o.still && !o.ticks) await settle();
  el.style.visibility = '';
  if (!same) screen.tell('The rules of the game have changed since this was saved, so the battle went a little differently.');
  return { el, mood: null, dispose: () => screen.dispose() };
}

/** Whether a way comes closer to a place than this many metres. */
function crosses(way: Vec2[], at: Vec2, radius: number): boolean {
  return way.some((a, i) => {
    const b = way[i + 1] ?? a;
    const d2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
    const t = d2 ? clamp(((at.x - a.x) * (b.x - a.x) + (at.y - a.y) * (b.y - a.y)) / d2, 0, 1) : 0;
    return Math.hypot(a.x + (b.x - a.x) * t - at.x, a.y + (b.y - a.y) * t - at.y) < radius;
  });
}

class BattleScreen {
  private run: BattleRun;
  private o: BattleOptions;
  private el: HTMLElement;
  private canvas: HTMLCanvasElement;
  /** Holds the picture and the marks above it, and takes the mouse. */
  private field: HTMLElement;
  private scene: BattleScene;
  private marks: Marks;
  private messages: Messages;
  private moments: Moments;
  /** After the battle: who is under the pointer. */
  private passer: Passer | null = null;
  private roster: Roster;
  private page = new TeamPage((id) => this.aboutMan(id));
  private bar: OrderBar;
  private strip = new TeamStrip(() => this.toggleMen());
  private phase: 'placing' | 'fighting' | 'over' = 'fighting';
  private speed = 0;
  private lastSpeed = 1;
  /** Somebody was moving when the waiting began. */
  private onTheWay = false;
  private owed = 0;
  private selected = new Set<string>();
  private hover: string | null = null;
  private tool: Tool | null = null;
  private supportAsset: string | null = null;
  private path: Vec2[] = [];
  private signal: 0 | 1 | 2 | 3 = 0;
  /** Ctrl is held: the order comes after what they do now. */
  private after = false;
  /** Where each team will stand when all its orders are done. */
  private ends = new Map<string, Vec2>();
  private pointer: { x: number; y: number; inside: boolean } = { x: 0, y: 0, inside: false };
  private ground: { at: Vec2; team?: string; contact?: string } | null = null;
  private pointerMoved = true;
  private keys = new Set<string>();
  private press: { button: number; x: number; y: number; at: number; moved: boolean; kind: 'pan' | 'box' | 'wheel' | 'team'; team?: string } | null = null;
  private camera: { centre: Vec2; width: number; tilt: number };
  private preview: Preview | null = null;
  private sight: SightLine | null = null;
  private stop: () => void;
  private off: (() => void)[] = [];
  private names = new Map<string, SoldierRecord>();
  private sheet: SheetView;
  private lastPanel = -1;
  /** Not in the lesson, which has its own notes, and not when the computer plays. */
  private sergeant: Sergeant | null = null;
  private adviceAt = 0;
  private parts: {
    time: HTMLElement; left: HTMLElement; sky: HTMLElement; speeds: HTMLElement[]; why: HTMLElement; board: HTMLElement; dock: HTMLElement; own: HTMLElement; foe: HTMLElement; hint: HTMLElement; box: HTMLElement;
    wheel: HTMLElement; signals: HTMLElement[]; support: HTMLElement; side: HTMLElement; veil: HTMLElement | null; refuse: HTMLElement; about: HTMLElement; fps: HTMLElement; coming: HTMLElement;
  };

  constructor(run: BattleRun, o: BattleOptions, el: HTMLElement, canvas: HTMLCanvasElement, top: HTMLCanvasElement, scene: BattleScene) {
    this.run = run;
    this.o = o;
    this.quality = o.quality ?? settings.quality;
    this.el = el;
    this.canvas = canvas;
    this.field = canvas.parentElement!;
    this.scene = scene;
    this.guard(canvas);
    const { map, forces } = run.plan.setup;
    this.marks = new Marks(top, scene, map);
    this.messages = new Messages(map, run.player, (at, team) => {
      this.lookAt(at);
      // Whoever has just said something is the one an order goes to next. Not in the middle of an order for somebody else.
      if (team && !this.tool && this.run.view().own.some((t) => t.id === team && t.soldiers.some(standing))) this.select(team);
    }, (offer) => { this.pointerMoved = true; this.send([offer]); });
    this.moments = new Moments(run.player);
    this.roster = new Roster(run.plan.platoons, (id, add) => this.select(id, add), (ids) => { this.select(null); ids.forEach((i) => this.selected.add(i)); audio.ui('click'); }, (id) => { this.hover = id; }, (id) => this.goToTeam(id));
    this.bar = new OrderBar(ORDER_ROW, (k) => this.choose(k), () => this.askJoin());
    const { teams, reserves } = forces[run.player];
    tellApart([...teams, ...reserves.flatMap((r) => r.teams)]);
    for (const t of [...teams, ...reserves.flatMap((r) => r.teams)]) for (const s of t.soldiers) this.names.set(s.id, s);
    const start = map.views.find((v) => v.name === (o.view ?? 'normal')) ?? map.views[0];
    this.camera = { centre: start ? { ...start.at } : { x: map.width / 2, y: map.height / 2 }, width: start?.width ?? 160, tilt: 15 };
    this.sheet = new SheetView(map, { scars: run.plan.setup.scars ?? map.before, paint: (m, ppm, scars) => drawPocket(m, ppm, scars) });
    if (!run.plan.lesson && !run.auto) this.sergeant = new Sergeant(run.player);
    this.parts = this.build();
    for (let i = 0; i < (o.ticks ?? 0); i++) run.step();
    if (o.resume && run.battle.tick > 0) { this.fight(0); this.met = true; } else if (o.ticks !== undefined || o.auto) this.fight(o.still ? 0 : 1);
    else if (run.plan.lesson) { this.guide = new Guide(el, (at) => this.lookAt(at)); this.camera = { centre: { x: 95, y: 62 }, width: 190, tilt: 15 }; this.fight(0); this.parts.side.append(this.guide.el); } else this.startPlacing();
    this.listen();
    Object.assign(this.scene.camera, { centre: { ...this.camera.centre }, width: this.camera.width, tilt: this.camera.tilt });
    this.stop = everyFrame((dt) => this.frame(dt));
  }

  // ---------------------------------------------------------------- the page

  private build(): BattleScreen['parts'] {
    const { plan } = this.run;
    const time = h('b.time');
    /** How much of the time limit is left, as a line that gets shorter. In the last minutes it is said in words. */
    const left = h('i.left-time');
    const why = h('span.why');
    const speedNames: [number, 'pause' | 'play' | 'play2' | 'play4' | 'wait', string][] = [[0, 'pause', 'Pause. Space'], [1, 'play', 'Normal speed. 1'], [2, 'play2', 'Twice as fast. 2'], [4, 'play4', 'Four times as fast. 3'], [WAIT, 'wait', 'Wait until something happens, or everybody is in place. 4']];
    const speeds = speedNames.map(([v, i, t]) => h('button', { type: 'button', 'aria-label': t, tip: t, 'data-v': v, onclick: () => (v ? this.setSpeed(v) : this.togglePause()) }, icon(i)));
    const own = h('b');
    const foe = h('b');
    const weather = () => WEATHER[this.run.view().weather];
    const fps = h('span.fps');
    const minutes = () => { const t = plan.setup.minutes * 600 - this.run.view().tick; return t > 0 ? `${stopwatch(t)} left` : 'Past the time limit'; };
    /** Only when the light changes soon: that can decide everything. */
    const sky = h('p.sky', { hidden: true, tip: () => (this.lifting(this.run.view()) ? 'In a few minutes everybody sees everybody. Whoever stands in the open then is seen as well.' : 'In the dark men see fifty steps, and a flash gives everybody away.') }, icon('moon'), icon('fog'), h('span'));
    const log = h('button.icon-btn', { type: 'button', 'aria-label': 'Reports', tip: 'Everything that has been reported. J', onclick: () => this.toggleLog() }, icon('reports'));
    /** Time, mood and the map: everything about the whole battle sits in one corner. */
    const board = h('aside.board.slate', null,
      h('div.mood', null, h('span', { tip: 'How much more our men will take.' }, 'We: ', own), h('span', { tip: 'The enemy. Only an impression, from what your men can see.' }, 'They: ', foe), log),
      h('div.pace', null, h('span.clock', { tip: () => [h('b', null, plan.title), h('br'), `${weather().name}. ${weather().note}`, h('br'), minutes()] }, time, left), h('div.speeds', { role: 'group', 'aria-label': 'Speed' }, speeds),
        h('button.icon-btn', { type: 'button', 'aria-label': 'Menu', tip: 'Menu. Esc', onclick: () => this.menu() }, icon('menu'))), sky);
    const signals = [1, 2, 3].map((n) => h('button.signal', {
      type: 'button', tip: () => this.waiting(n) ? `Send signal ${n}: everyone who waits for it starts now.` : `With an order chosen: let the teams wait for signal ${n}. Then start them together.`,
      onclick: () => this.signalButton(n as 1 | 2 | 3),
    }, h('b', null, String(n)), icon('flare'), h('span')));
    const { support, coming } = this.roster;
    const hint = h('p.hint.slate', { hidden: true });
    const refuse = h('p.refuse.paper', { hidden: true, role: 'status' });
    const about = h('aside.about-foe.paper', { hidden: true });
    const box = h('div.box', { hidden: true });
    const wheel = h('div.wheel', { hidden: true }, WHEEL.map((k, i) => h('span.spoke', { style: `--a:${i * 45}deg`, 'data-k': k }, orderIcon(k), h('b', null, ORDERS[k].name))));
    const side = h('aside.side');
    this.sheet.marks = (ctx, view) => this.paintSheet(ctx, view);
    const mini = h('div.mini', { tip: () => (this.el.dataset['map'] ? null : 'Click to look there. N makes it larger') }, this.sheet.el);
    const { map } = plan.setup;
    this.el.style.setProperty('--shape', String(map.height / map.width));
    const jump = (e: PointerEvent) => { if (e.buttons & 1) this.lookAt(this.sheet.from(e)); };
    this.sheet.el.addEventListener('pointerdown', jump);
    this.sheet.el.addEventListener('pointermove', jump);
    board.append(mini);
    this.messages.log.hidden = true;
    const dock = h('div.dock', null, this.page.el, hint, h('div.command-row', null, this.strip.el, this.bar.el, h('div.signals.slate', null, signals)), this.roster.el);
    this.el.append(this.moments.layer, this.messages.layer, board, this.messages.log, dock, side, why, fps, refuse, about, box, wheel);
    if (this.sergeant) this.el.append(this.sergeant.el);
    return { time, left, sky, speeds, why, board, dock, own, foe, hint, box, wheel, signals, support, side, veil: null, refuse, about, fps, coming };
  }

  private toggleLog(): void {
    const { log } = this.messages;
    log.hidden = !log.hidden;
    audio.ui('page');
    this.lastPanel = -1;
  }
  /** The morning fog has begun to go, and is not gone yet. Before that nobody knows whether it will. */
  private lifting(view: SideView): boolean {
    return view.weather === 'fog' && view.mist !== undefined && view.mist < 0.99;
  }
  /** When it gets light or dark within an hour and a quarter. The same border as in the rules, where a platoon leader says "First light". */
  private nextLight(hour: number, weather: SideView['weather']): { light: boolean; minutes: number } | null {
    const { map } = this.run.plan.setup;
    const bright = (h: number) => daylight(h, weather, map.season) >= 0.3;
    const now = bright(hour);
    for (let m = 1; m <= 75; m++) if (bright(hour + m / 60) !== now) return { light: !now, minutes: m };
    return null;
  }
  /** The page of one man. The battle waits as long as it is open. */
  private aboutMan(id: string, now?: { man: SoldierRecord; team: TeamRecord }): void {
    const man = now?.man ?? this.names.get(id);
    const { map, forces } = this.run.plan.setup;
    const { teams, reserves } = forces[this.run.player];
    if (!man || this.parts.veil) return;
    openSoldier(this.el, { man, team: now?.team ?? [...teams, ...reserves.flatMap((r) => r.teams)].find((t) => t.soldiers.some((s) => s.id === id)), season: map.season, when: this.run.plan.when }, () => { this.parts.veil = null; });
    this.parts.veil = this.el.querySelector<HTMLElement>('.soldier-veil');
  }
  private opened = false;
  /** The page with every man of the chosen team. */
  private toggleMen(): void {
    if (!this.selected.size) return;
    this.opened = !this.opened;
    audio.ui('page');
    this.lastPanel = -1;
  }
  /** Small, large, gone. */
  private turnMap(): void {
    const now = this.el.dataset['map'];
    if (now === 'none') delete this.el.dataset['map']; else this.el.dataset['map'] = now === 'large' ? 'none' : 'large';
    audio.ui('page');
    this.lastPanel = -1;
  }

  private startPlacing(): void {
    this.phase = 'placing';
    this.el.dataset['phase'] = 'placing';
    const { plan, player } = this.run;
    const zone = this.zone();
    const own = this.run.view().own;
    if (own.length) {
      // All teams in the free part of the picture: the list covers the left side, the briefing the right.
      const xs = own.map((t) => t.at.x);
      const ys = own.map((t) => t.at.y);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      this.camera.width = clamp(Math.max((x1 - x0 + 40) / 0.56, (y1 - y0 + 40) * 2.4), 240, plan.setup.map.width * 1.3);
      // Beyond the edge of the map lies nothing. Rather more of the ground they come over.
      const tall = (this.camera.width * this.canvas.clientHeight) / (this.canvas.clientWidth || 1);
      this.camera.centre = { x: (x0 + x1) / 2 + this.camera.width * 0.035, y: Math.max((y0 + y1) / 2, tall * 0.46) };
    }
    this.scene.overlay.zones = zone.map((z) => ({ outline: z.outline, tone: 'own' }));
    const attack = plan.setup.attacker === player;
    this.foe = expected(plan.setup.map, attack);
    this.parts.side.replaceChildren(h('section.brief.paper.opening', null,
      h('p.when', null, clock(plan.setup.startHour), ', ', WEATHER[plan.setup.weather].name.toLowerCase()),
      h('h1.map-title', null, plan.title),
      h('dl', null, h('dt', null, 'The ground'), h('dd', null, plan.briefing.ground, mayLift(plan.setup)), h('dt', null, 'Our task'), h('dd', null, plan.briefing.goal), h('dt', null, 'The enemy'), h('dd', null, plan.briefing.enemy, plan.briefing.enemy.includes(this.foe.wind) ? '' : ` ${this.foe.words}`)),
      h('div.how', null, h('p', null, h('b', null, 'Place your men. '), 'The platoon leaders suggest these places. Drag a team to change them, inside the blue line. ', attack ? '' : 'They dig in where you put them. ', 'Hold ', keyCap('L'), ' and move the mouse to see what a man could see from there.'),
        h('p', null, 'You can give first orders now. They start when you do.')),
      h('button.btn.main.big', { type: 'button', onclick: () => { audio.ui('confirm'); this.fight(1); } }, attack ? 'Begin the attack' : 'Wait for them')));
  }
  private fight(speed: number): void {
    this.phase = 'fighting';
    this.el.dataset['phase'] = 'fighting';
    this.parts.side.replaceChildren();
    this.scene.overlay.zones = [];
    this.scene.overlay.sight = undefined;
    this.setSpeed(speed);
    void audio.start();
  }
  private foe: Expected = { holds: [], comes: [], words: '', wind: 'x' };
  private zone() {
    const { setup } = this.run.plan;
    const role = setup.attacker === this.run.player ? 'attacker' : 'defender';
    return startZones(setup.map, role);
  }

  // ---------------------------------------------------------------- time

  private togglePause(): void {
    this.setSpeed(this.speed ? 0 : this.lastSpeed);
  }
  private setSpeed(v: number, why = ''): void {
    if (this.phase === 'placing') return;
    // Waiting is something one does once. Space afterwards goes on at an ordinary speed.
    if (v && v !== WAIT) this.lastSpeed = v;
    if (v === WAIT) { why ||= 'Waiting'; this.onTheWay = this.run.view().own.some((t) => t.path.length > 0); }
    this.speed = v;
    for (const b of this.parts.speeds) setClass(b, 'on', Number(b.dataset['v']) === v);
    setText(this.parts.why, why);
    setClass(this.el, 'paused', v === 0);
  }

  private frame(dt: number): void {
    const { run } = this;
    let top = 0;
    if (this.speed && this.phase !== 'placing' && !this.parts.veil) {
      this.owed = Math.min(this.owed + dt * this.speed * TICKS_PER_SECOND, 6);
      const until = performance.now() + 26;
      try {
        while (this.owed >= 1 && performance.now() < until) {
          if (this.phase === 'over') run.after(); else run.step();
          this.owed--;
        }
      } catch (error) {
        this.stuck(error);
        return;
      }
    }
    const view = run.view();
    const events = run.events();
    if (events.length) {
      this.scene.play(events);
      audio.play(events, { at: this.camera.centre, width: this.camera.width, pace: this.speed });
      top = this.messages.read(events, view);
      this.moments.read(events);
      this.sergeant?.hear(events, view);
      if (this.speed && !run.auto) {
        const met = settings.pauseOnContact && events.some((e) => e.type === 'contact' && e.side === run.player && e.level !== 'sound') && !this.met;
        if (met) { this.met = true; this.setSpeed(0, 'First contact'); }
        else if (this.speed === WAIT && top >= 2) this.setSpeed(1, 'Something happened');
        else if (top === 3 && settings.slowDown && this.speed > 1) this.setSpeed(1, 'Slowed down: something happened');
      }
    }
    if (this.speed === WAIT && this.onTheWay && !view.own.some((t) => t.path.length > 0)) this.setSpeed(1, 'Everybody is in place');
    this.measure();
    if (settings.quality !== this.quality && !this.o.quality && !this.parts.veil) void this.rebuild(settings.quality);
    this.moveCamera(dt);
    this.pointing();
    this.scene.overlay.selected = [...this.selected];
    this.scene.blood = settings.blood;
    // The picture looks at the men again when time has passed. While they are placed no time passes, so every new place counts as a moment.
    const seen = this.phase === 'placing' && this.drops ? { ...view, tick: -this.drops } : view;
    this.scene.draw(seen, this.speed ? clamp(this.owed, 0, 1) : 1, dt);
    this.askAbout(view);
    this.passer?.frame(this.scene, view, this.pointer.inside && !this.press?.moved && !this.parts.veil ? this.pointer : null, this.canvas.clientWidth);
    const known = this.asked?.known;
    const quarry = known && view.contacts.find((c) => c.id === this.asked!.id);
    this.marks.draw({ view, hosts: this.tool === 'join' ? new Set(this.teams().flatMap((t) => others(t, view.own).map((o) => o.id))) : undefined, selected: this.selected, hover: this.hover, preview: this.meant(view) ?? this.preview, sight: this.sight, names: settings.names, quiet: this.phase === 'placing', over: this.phase === 'over', zones: this.phase === 'placing' ? this.zone().map((z) => z.outline) : [], foe: this.phase === 'placing' ? this.foe : undefined, spot: this.guide?.spot, ghost: this.ghost(view), reach: quarry && known.reach.length ? { at: quarry.at, from: known.reach.map((r) => ({ at: r.from, worth: r.worth })) } : undefined });
    this.messages.frame(this.scene, dt, { left: 12, top: 10, right: innerWidth - 12, bottom: this.floor - 8 }, [...this.marks.tags, ...this.marks.foes], this.pages, (at) => this.marks.ping(at));
    this.marks.leads = this.messages.leads;
    this.marks.slips = [...this.messages.used, ...(this.moments.box ? [this.moments.box] : [])].map((u) => ({ x: u.x + u.w / 2, y: u.y + u.h / 2, w: u.w, h: u.h }));
    this.moments.frame(this.scene, dt, { right: innerWidth, bottom: this.floor }, [...this.marks.tags, ...this.marks.foes], this.messages.used, this.marks.panels);
    // Panels follow four times a second, that is all an eye needs.
    const now = Math.floor(performance.now() / 250);
    if (now !== this.lastPanel) {
      this.lastPanel = now;
      this.refresh();
      this.advise(view);
      const rects = (what: string) => [...this.el.querySelectorAll(what)].map((x) => x.getBoundingClientRect()).filter((b) => b.width > 0);
      this.pages = rects(this.tool ? '.board, .log' : '.board, .log, .team-page, .brief, .advice');
      this.marks.panels = [...this.pages, ...rects('.tiles, .support, .coming-up, .team-strip, .order-bar, .signals, .hint')];
      this.floor = this.phase === 'over' ? innerHeight : rects('.command-row, .roster').reduce((y, b) => Math.min(y, b.top), innerHeight);
      audio.follow(view, { at: this.camera.centre, width: this.camera.width }, this.speed === 0 || Boolean(this.parts.veil));
      document.body.dataset['ready'] = 'yes';
    }
    if (this.phase === 'fighting' && run.battle.result()) this.end();
    if (this.phase === 'fighting' && this.speed && run.battle.tick - this.keptAt > 300) this.autosave();
  }
  private keptAt = 0;
  /** Where the panels along the lower edge begin. */
  private floor = innerHeight;
  /** Pages that lie over the map: slips stay beside them. */
  private pages: DOMRect[] = [];
  /** The rules have failed. Nobody should lose a battle or a campaign to that, so there is always a way on. */
  private stuck(error: unknown): void {
    console.error(error);
    this.phase = 'over';
    this.setTool(null);
    const { run } = this;
    const at = run.earlier(60);
    const hour = clock(run.plan.setup.startHour + at.tick / 36000);
    void this.o.save?.(run, true, at).catch(() => undefined);
    const { back } = this.o;
    const { judge } = run.plan;
    this.parts.veil = h('div.veil', null, h('section.paper.stuck', { role: 'alertdialog', 'aria-label': 'The battle has stopped' }, h('h2.map-title', null, 'The battle has stopped'),
      h('p.lead', null, 'This is a fault in the game, and nothing you did.'), h('p', null, `Everything until ${hour} is safe. Give your orders a little differently from there, and it will most likely go on.`),
      h('div', null, back ? h('button.btn.main', { type: 'button', onclick: () => back(at) }, `Go back to ${hour}`) : null, judge ? h('button.btn', { type: 'button', onclick: judge }, 'Let the officers finish it') : null,
        h('button.btn', { type: 'button', onclick: this.o.leave }, 'Main menu')),
      h('p.small.quiet', null, error instanceof Error ? error.message : String(error))));
    this.el.append(this.parts.veil);
  }
  private autosave(): void {
    this.keptAt = this.run.battle.tick;
    void this.o.save?.(this.run, true).catch(() => undefined);
  }
  /** The team in the player's hand while placing. */
  private ghost(view: SideView): { kind: TeamKind; at: Vec2; allowed: boolean; posts: Post[] } | undefined {
    const p = this.press;
    if (p?.kind !== 'team' || !p.moved || !this.ground) return undefined;
    const team = view.own.find((t) => t.id === p.team);
    const at = this.ground.at;
    return team && { kind: kindOf(team), at, allowed: this.zone().some((z) => inside(at, z.outline)), posts: this.postsAt([team], 'move', new Map([[team.id, at]]), this.towardsThem(at)) };
  }
  private quality: Quality = settings.quality;
  private building = false;
  /** Builds the picture again with another amount of detail, while the battle stands still. */
  private async rebuild(quality: Quality, lost = false): Promise<void> {
    if (this.building || (quality === this.quality && !lost)) return;
    this.building = true;
    const canvas = h<HTMLCanvasElement>('canvas.battlefield');
    this.canvas.after(canvas);
    try {
      const scene = await render.createBattleScene(canvas, this.run.plan.setup.map, quality);
      Object.assign(scene.camera, { ...this.scene.camera, centre: { ...this.scene.camera.centre } });
      Object.assign(scene.overlay, this.scene.overlay);
      const old = { scene: this.scene, canvas: this.canvas };
      this.scene = scene;
      this.canvas = canvas;
      this.marks.use(scene);
      this.quality = quality;
      this.guard(canvas);
      old.scene.dispose();
      letGo(old.canvas);
      old.canvas.remove();
    } catch (e) {
      console.error(e);
      letGo(canvas);
      canvas.remove();
      if (!lost) this.tell('The picture could not be changed.');
    } finally {
      this.building = false;
      this.pace = { from: performance.now(), frames: 0, slow: 0 };
    }
  }
  /** The graphics card can forget everything, after a long sleep or a new driver. Then the picture is built again, and the battle waits for it. */
  private guard(canvas: HTMLCanvasElement): void {
    canvas.addEventListener('webglcontextlost', () => {
      if (canvas !== this.canvas || this.gone) return;
      this.setSpeed(0, 'The picture comes back in a moment');
      const again = async (left: number): Promise<void> => {
        if (canvas !== this.canvas || this.gone || !left) return;
        await this.rebuild(this.quality, true);
        if (canvas === this.canvas) setTimeout(() => void again(left - 1), 2000);
        else this.setSpeed(0, 'The picture is back');
      };
      setTimeout(() => void again(8), 400);
    });
  }
  private gone = false;
  private pace = { from: performance.now(), frames: 0, slow: 0 };
  private offered = false;
  /** Measures the real speed of the picture, and offers less detail when it stays slow. Never while the page is in the background. */
  private measure(): void {
    const now = performance.now();
    const p = this.pace;
    p.frames++;
    if (document.hidden || this.building || now - p.from > 8000) { this.pace = { from: now, frames: 0, slow: 0 }; return; }
    if (now - p.from < 4000) return;
    const fps = (p.frames * 1000) / (now - p.from);
    setText(this.parts.fps, settings.fps ? `${Math.round(fps)} pictures a second` : '');
    this.pace = { from: now, frames: 0, slow: fps < 28 ? p.slow + 1 : 0 };
    if (this.pace.slow < 3 || this.offered || this.quality === 'low' || this.phase !== 'fighting' || this.run.auto || this.parts.side.childElementCount) return;
    this.offered = true;
    const less: Quality = this.quality === 'high' ? 'medium' : 'low';
    const close = () => this.parts.side.replaceChildren();
    this.parts.side.replaceChildren(h('section.brief.paper', null, h('h1.map-title', null, 'The picture is slow'), h('p', null, `This computer draws ${fps < 1.5 ? 'hardly one picture' : `about ${Math.round(fps)} pictures`} a second. Less detail makes it smoother. The battle itself does not change.`),
      h('div.two-answers', null, h('button.btn.main', { type: 'button', onclick: () => { settings.quality = less; saveSettings(); close(); void this.rebuild(less); } }, 'Use less detail'), h('button.btn', { type: 'button', onclick: close }, 'Leave it'))));
  }
  private met = false;
  private guide: Guide | null = null;

  private end(): void {
    this.phase = 'over';
    this.el.dataset['phase'] = 'over';
    const taught = Boolean(this.guide);
    this.guide?.end();
    this.guide = null;
    this.setTool(null);
    this.select(null);
    this.opened = false;
    this.messages.log.hidden = true;
    this.messages.fade();
    if (this.sergeant) this.sergeant.el.hidden = true;
    this.setSpeed(1);
    const { run } = this;
    const r = run.battle.result()!;
    const lost = r.losses[run.player];
    this.passer = new Passer(run.player, r, run.plan.setup.forces);
    this.el.append(this.passer.el);
    audio.over();
    this.parts.side.replaceChildren(endingStrip({ when: clock(run.view().hour), title: verdict(r.winner, run.player, run.plan.setup.attacker), text: r.summary, closing: taught ? Guide.closing(r.winner === run.player, lost.dead + lost.wounded) : null, walks: this.walks(),
      done: () => { audio.ui('page'); this.o.over(run); } }));
  }

  /** Ways over the field: to our fallen, one after the other, and to the guns that nobody had seen. */
  private walks(): { label: string; go: () => void }[] {
    const view = this.run.view();
    const go = (at: Vec2) => { this.gliding = true; this.lookAt(at); this.camera.width = Math.min(this.camera.width, 78); audio.ui('click'); };
    const round = <T,>(list: T[], visit: (x: T) => void) => { let i = -1; return () => { i = (i + 1) % list.length; visit(list[i]!); }; };
    const fallen = view.own.flatMap((t) => t.soldiers).filter((m) => m.health === 'dead');
    const guns = view.contacts.filter((c) => /machineGun|mortar|gun|antiTank/.test(c.team?.kind ?? ''));
    return [
      ...(fallen.length ? [{ label: fallen.length > 1 ? `Our fallen, ${fallen.length}` : 'The one who fell', go: round(fallen, (m) => { go(m.at); this.passer!.led = m.id; }) }] : []),
      ...(guns.length ? [{ label: guns.length > 1 ? `Their guns, ${guns.length}` : 'Their gun', go: round(guns, (c) => { this.passer!.led = null; go(this.run.view().contacts.find((x) => x.id === c.id)?.at ?? c.at); }) }] : []),
    ];
  }

  /** The sergeant only speaks while time runs, and never over a page that waits for an answer. */
  private advise(view: SideView): void {
    const at = performance.now();
    const dt = Math.min(1, (at - this.adviceAt) / 1000);
    this.adviceAt = at;
    if (!this.sergeant || this.phase !== 'fighting' || this.parts.veil || this.parts.side.childElementCount) return;
    const { log } = this.run;
    const mine = log.filter((l) => l.side === this.run.player);
    this.sergeant.update({
      view, speed: this.speed, quiet: (view.tick - (this.messages.notes.findLast((n) => n.weight > 1)?.tick ?? 0)) / 10, selected: view.own.filter((t) => this.selected.has(t.id)), morale: view.ownMorale,
      orders: mine.filter((l) => l.order.type === 'team').length, signals: mine.some((l) => l.order.type === 'signal' || (l.order.type === 'team' && l.order.signal)),
      guns: { waiting: view.support.some((s) => s.state === 'ready' && s.asset.missions > 0 && s.asset.kind !== 'smokeBarrage'), used: mine.some((l) => l.order.type === 'support') },
    }, this.speed || !this.sergeant.el.hidden ? dt : 0);
  }
  private refresh(): void {
    const { run, parts } = this;
    const view = run.view();
    const { setup } = run.plan;
    for (const id of [...this.selected]) {
      const t = view.own.find((x) => x.id === id);
      if (t && !t.joined) continue;
      // They are one team with others now, and whoever was looking at them looks at that one.
      this.selected.delete(id);
      if (t) this.selected.add(hostOf(t, view.own).id);
    }
    this.roster.update(view, this.selected, this.hover);
    const chosen = view.own.filter((t) => this.selected.has(t.id));
    if (!chosen.length) this.opened = false;
    this.page.update(chosen, this.names, view.own, this.opened);
    this.strip.update(chosen, this.opened);
    this.bar.update(this.phase !== 'over' && this.teams().length > 0, this.tool, smokeLeft(chosen), this.phase === 'fighting' && chosen.length === 1 && better(chosen[0]!, view.own));
    setText(parts.time, clock(view.hour));
    const fog = this.lifting(view);
    const sky = fog ? null : this.nextLight(view.hour, view.weather);
    if (parts.sky.hidden === Boolean(sky || fog)) parts.sky.hidden = !(sky || fog);
    if (fog) setText(parts.sky.lastElementChild!, 'The fog is lifting');
    else if (sky) setText(parts.sky.lastElementChild!, sky.light ? `First light in ${sky.minutes} min` : `Dark in ${sky.minutes} min`);
    setAttr(parts.sky, 'data-of', fog ? 'fog' : 'light');
    setClass(parts.sky, 'soon', fog || Boolean(sky && sky.minutes <= 10));
    setClass(this.el, 'dark', view.hour < 5 || view.hour > (setup.map.season === 'winter' ? 17.6 : 21.8));
    const left = setup.minutes * 600 - view.tick;
    setText(parts.left, left <= 0 ? 'Time is up' : left < 3000 ? `${stopwatch(left)} left` : '');
    setVar(parts.left, '--v', String(Math.round(clamp(left / (setup.minutes * 600), 0, 1) * 200) / 200));
    setText(parts.own, moraleWord(view.ownMorale).toLowerCase());
    setText(parts.foe, ENEMY_MOOD[view.enemyMood].toLowerCase());
    // Reserves that have not arrived yet: how many teams, when and where.
    const later = setup.forces[run.player].reserves.filter((r) => r.teams.length && !r.teams.some((t) => view.own.some((o) => o.id === t.id)))
      .map((r) => { const wait = r.afterMinutes * 60 - view.tick / 10; return { n: r.teams.length, when: wait > 0 ? `in ${seconds(wait)}` : 'any moment', zone: r.zone }; });
    if (parts.coming.hidden === later.length > 0) parts.coming.hidden = !later.length;
    setText(parts.coming.lastElementChild!, later[0] ? `${count(later[0].n, 'team')} ${later[0].when}` : '');
    parts.coming.title = later.map((r) => `${count(r.n, 'team')} ${r.when}${r.zone ? `, ${r.zone}` : ''}`).join('. ');
    const waiting = [1, 2, 3].map((n) => this.waiting(n));
    const signals = parts.signals[0]!.parentElement!;
    signals.hidden = this.phase === 'over' || (!this.selected.size && !waiting.some(Boolean));
    parts.signals.forEach((b, i) => {
      setClass(b, 'on', this.signal === i + 1);
      // Whoever is still walking joins in when he arrives, but then it is no longer one moment.
      const late = waiting[i] ? view.own.filter((t) => t.waitsFor === i + 1 && t.order !== 'none').length : 0;
      setClass(b, 'ready', waiting[i]! > 0 && !late);
      setClass(b, 'late', late > 0);
      setText(b.lastElementChild!, waiting[i] ? (late ? `${waiting[i]! - late} of ${waiting[i]}` : 'go') : '');
    });
    const assets = view.support.map((s) => `${s.asset.id}:${s.state}:${s.asset.missions}`).join() + this.supportAsset;
    if (parts.support.dataset['v'] !== assets) {
      parts.support.dataset['v'] = assets;
      parts.support.hidden = !view.support.length;
      parts.support.replaceChildren(...view.support.map((s) => h(`button.team.asset${s.asset.id === this.supportAsset ? '.on' : ''}`, {
        type: 'button', disabled: s.state === 'used', 'data-tone': s.state === 'coming' ? 'busy' : s.state === 'used' ? 'lost' : 'calm', onclick: () => this.chooseSupport(s.asset.id),
        tip: () => [h('b', null, SUPPORT_NAME[s.asset.kind]), h('br'), `First shell after about ${seconds(s.asset.delaySeconds)}. Somebody should see the target. By the map alone they fall wide.`],
      }, icon(s.asset.kind === 'flares' ? 'flare' : s.asset.kind === 'smokeBarrage' ? 'cloud' : 'shells'), h('span.left', null, s.asset.missions || ''), h('span.leader', null, s.state === 'coming' ? 'On the way' : SUPPORT_NAME[s.asset.kind].replace(' shells', '')))));
    }
    this.guide?.update({ view, selected: this.selected, camera: this.camera, speed: this.speed });
    const hint = this.hintText();
    if (parts.hint.hidden === Boolean(hint)) parts.hint.hidden = !hint;
    if (hint) setText(parts.hint, hint);
    this.sheet.draw();
    if (view.truceOffered && !this.truceShown) this.showTruce();
    if (!view.truceOffered) this.truceShown = false;
  }
  private truceShown = false;
  private showTruce(): void {
    this.truceShown = true;
    this.setSpeed(0, 'They ask for a truce');
    const answer = (accept: boolean) => { this.run.order({ type: 'answerTruce', accept }); this.parts.side.replaceChildren(); this.setSpeed(1); };
    this.parts.side.replaceChildren(h('section.brief.paper', null, h('h1.map-title', null, 'They ask for a truce'),
      h('p', null, 'Both sides stop, collect their wounded and leave the ground as it is. If you refuse, the fight goes on.'),
      h('div.two-answers', null, h('button.btn.main', { type: 'button', onclick: () => answer(true) }, 'Accept'), h('button.btn', { type: 'button', onclick: () => answer(false) }, 'Refuse'))));
  }

  private hintText(): string {
    if (this.phase === 'over') return '';
    if (this.tool === 'sight') return 'What can be seen from here. Move the mouse. Esc when done.';
    if (this.tool === 'support') return 'Click where the shells should fall. Somebody must see the place.';
    if (this.tool === 'join') {
      const [t] = this.teams();
      const host = t && this.run.view().own.find((o) => o.id === this.ground?.team && o !== t);
      const no = host && apart(t, host);
      return !host ? 'Click the team they should go to. They are one team until the battle is over.' : no ? `${teamLabel(host)}: ${no.charAt(0).toLowerCase()}${no.slice(1)}.` : `Click: join ${teamLabel(host)}. ${count(up(t) + up(host), 'man', 'men')} together, until the battle is over.`;
    }
    const home = !this.tool && this.ground && this.run.view().hearths?.some((x) => dist(x.at, this.ground!.at) < 8);
    if (home) return this.run.player === 'axis' ? 'Smoke from the chimney: somebody is still at home.' : 'Smoke from the chimney: somebody is still at home. If your men take the house and it stays quiet, they may hear where the enemy has dug in.';
    if (!this.selected.size) return '';
    const field = this.phase === 'fighting' && this.ground && this.run.view().mines?.find((m) => !m.own && dist(m.at, this.ground!.at) < m.radius + 2);
    if (field) return this.teams().some((t) => kindOf(t) === 'engineer') ? 'Mines. Send the engineers close by and let them rest there: they take them out when it is quiet.' : 'Mines. Engineers can clear them, or blow another way through the hedge.';
    const host = this.phase === 'fighting' && (!this.tool || this.tool === 'move' || this.tool === 'fast') ? this.host(this.teams()) : undefined;
    if (host) return `${this.tool ? 'Click' : 'Right-click'}: climb on the ${host.name}. They jump off when somebody shoots.`;
    const wait = this.signal ? `, on signal ${this.signal}` : '';
    if (this.tool === 'fire') return `Click an enemy or a place to shoot at${wait}.`;
    if (this.tool === 'smoke') return `Click where the smoke should be${wait}.`;
    if (this.tool === 'hold') return 'Click in the direction they should defend.';
    if (this.tool === 'ambush') return 'Click as far away as they should let the enemy come.';
    if (this.tool) return `${ORDERS[this.tool].name}${wait}: click where to. Shift: more points. Ctrl: after this.`;
    // Whoever has given a few orders knows this.
    return this.run.log.filter((l) => l.side === this.run.player).length < 6 ? 'Right-click: go there. Hold it to see the way first, or pull it for more orders.' : '';
  }

  // ---------------------------------------------------------------- choosing teams and orders

  private select(id: string | null, add = false): void {
    if (!add) this.selected.clear();
    if (id) {
      if (add && this.selected.has(id)) this.selected.delete(id);
      else this.selected.add(id);
      audio.ui('click');
    }
    this.path = [];
    this.pointerMoved = true;
    if (!this.selected.size && this.tool !== 'sight') this.setTool(null);
    this.lastPanel = -1;
  }
  private setTool(t: Tool | null): void {
    this.tool = t;
    this.path = [];
    this.preview = null;
    if (t !== 'support') this.supportAsset = null;
    if (!t) { this.signal = 0; this.sight = null; this.scene.overlay.sight = undefined; }
    this.pointerMoved = true;
    this.lastPanel = -1;
    this.el.dataset['tool'] = t ?? '';
  }
  private choose(kind: OrderKind): void {
    if (!this.selected.size || this.phase === 'over') return;
    if (kind === 'cancel') {
      this.send([...this.selected].map((id) => ({ type: 'team', teams: [id], order: 'cancel' })));
      this.setTool(null);
      return;
    }
    audio.ui('click');
    this.setTool(this.tool === kind ? null : kind);
  }
  /** Two small teams become one. An order of its own, with its own button, because many are sent right beside another team who should not join it. */
  private askJoin(): void {
    const [t, more] = this.teams();
    if (this.phase !== 'fighting' || !t || more) return;
    const { own } = this.run.view();
    if (this.tool !== 'join' && !others(t, own).length) { this.say('Nobody close by they could join'); return; }
    audio.ui('click');
    this.setTool(this.tool === 'join' ? null : 'join');
  }
  private chooseSupport(id: string): void {
    const same = this.supportAsset === id;
    this.setTool(same ? null : 'support');
    this.supportAsset = same ? null : id;
  }
  private waiting(n: number): number {
    return this.run.view().own.filter((t) => t.waitsFor === n).length;
  }
  private signalButton(n: 1 | 2 | 3): void {
    if (this.tool && this.tool !== 'sight') { this.signal = this.signal === n ? 0 : n; this.lastPanel = -1; audio.ui('click'); return; }
    if (!this.waiting(n)) { this.say('Nobody waits for that signal. Choose an order first, then the signal.'); return; }
    this.send([{ type: 'signal', signal: n }]);
  }

  private teams(): TeamView[] {
    return this.run.view().own.filter((t) => this.selected.has(t.id) && (t.vehicle || t.soldiers.some(standing)));
  }
  /** Where each chosen team goes when several get the same order: side by side, in the order they already stand. */
  private spread(teams: TeamView[], target: Vec2): Map<string, Vec2> {
    const out = new Map<string, Vec2>();
    if (teams.length < 2) { for (const t of teams) out.set(t.id, target); return out; }
    const mid = { x: teams.reduce((s, t) => s + t.at.x, 0) / teams.length, y: teams.reduce((s, t) => s + t.at.y, 0) / teams.length };
    const a = headingTo(mid, target);
    const right = { x: Math.cos(a), y: -Math.sin(a) };
    const across = (t: TeamView) => (t.at.x - mid.x) * right.x + (t.at.y - mid.y) * right.y;
    const line = [...teams].sort((p, q) => across(p) - across(q));
    const { map } = this.run.plan.setup;
    line.forEach((t, i) => {
      const s = (i - (line.length - 1) / 2) * 16;
      out.set(t.id, { x: clamp(target.x + right.x * s, 1, map.width - 1), y: clamp(target.y + right.y * s, 1, map.height - 1) });
    });
    return out;
  }
  /** Where the next order starts: where they stand, or with Ctrl where the last order takes them. */
  private origin(t: TeamView): Vec2 {
    return (this.after && t.order !== 'none' && (t.later?.findLast((l) => l.path.length)?.path.at(-1) ?? this.ends.get(t.id))) || t.at;
  }
  /** The own vehicle under the pointer, when somebody who is chosen could ride on it. */
  private host(teams: TeamView[]): TeamView | undefined {
    const v = this.run.view().own.find((t) => t.id === this.ground?.team);
    return v?.vehicle && !this.selected.has(v.id) && sim.vehicles[v.vehicle.type]?.carries && teams.some((t) => !t.vehicle) ? v : undefined;
  }
  private orders(kind: OrderKind, at: Vec2, contact?: Contact, queue = false): TeamOrder[] {
    const teams = this.teams();
    const signal = this.signal ? { signal: this.signal } : {};
    if (kind === 'fire' || kind === 'smoke') {
      return teams.map((t) => ({ type: 'team', teams: [t.id], order: kind, path: [contact?.at ?? at], ...(contact && kind === 'fire' ? { targetTeam: contact.id } : {}), ...signal, queue }));
    }
    if (kind === 'hold' || kind === 'ambush') {
      return teams.map((t) => ({ type: 'team', teams: [t.id], order: kind, facing: headingTo(this.origin(t), at), ...(kind === 'ambush' ? { openFireAt: Math.round(Math.max(10, dist(this.origin(t), at))) } : {}), ...signal, queue }));
    }
    // Men on foot who are sent to an own tank or half-track climb on.
    const host = kind === 'move' || kind === 'fast' ? this.host(teams) : undefined;
    if (host) return teams.filter((t) => !t.vehicle && t.rides !== host.id).map((t) => ({ type: 'team', teams: [t.id], order: 'move', path: [...this.path, host.at], targetTeam: host.id, ...signal, queue }));
    const ends = this.spread(teams, at);
    return teams.map((t) => ({ type: 'team', teams: [t.id], order: kind, path: [...this.path, ends.get(t.id)!], ...signal, queue }));
  }
  private send(orders: Order[]): boolean {
    let ok = 0;
    let first = '';
    for (const order of orders) {
      const reply = this.run.order(order);
      if (reply.ok) {
        ok++;
        this.messages.settled(order);
        if (order.type === 'team') for (const id of order.teams) {
          const end = ON_GROUND.includes(order.order) ? order.path?.at(-1) : undefined;
          if (end) this.ends.set(id, end);
          else if (!order.queue) this.ends.delete(id);
        }
        if (reply.warnings.length && !first) first = reply.warnings[0]!;
      } else if (!first || ok === 0) {
        const name = order.type === 'team' && orders.length > 1 ? `${this.run.view().own.find((t) => t.id === order.teams[0])?.name ?? 'Team'}: ` : '';
        first = name + reply.reason;
      }
    }
    audio.ui(ok ? 'confirm' : 'refuse');
    const asked = orders[0];
    const who = asked?.type === 'team' && this.phase === 'fighting' ? this.run.view().own.find((t) => t.id === asked.teams[0]) : undefined;
    if (who && asked?.type === 'team') audio.answer(ok > 0, asked.order, who.at, { at: this.camera.centre, width: this.camera.width });
    if (first) this.say(first);
    this.lastPanel = -1;
    return ok > 0;
  }
  private sayTimer = 0;
  /** A reason in plain words, beside the pointer. */
  private say(text: string): void {
    const { refuse } = this.parts;
    refuse.textContent = text;
    refuse.hidden = false;
    refuse.style.left = `${clamp(this.pointer.x + 18, 12, innerWidth - 340)}px`;
    refuse.style.top = `${clamp(this.pointer.y + 14, 60, innerHeight - 90)}px`;
    clearTimeout(this.sayTimer);
    this.sayTimer = window.setTimeout(() => { refuse.hidden = true; }, 3600);
  }

  private give(kind: Tool, shift: boolean, after = false): void {
    const g = this.ground;
    if (!g || this.phase === 'over') return;
    if (kind === 'support') {
      const spotter = this.observer(g.at).team;
      if (spotter && this.supportAsset && this.send([{ type: 'support', asset: this.supportAsset, at: g.at, spotter: spotter.id, radius: 25 }])) this.setTool(null);
      return;
    }
    if (kind === 'sight') return;
    if (kind === 'join') {
      const [t] = this.teams();
      const host = this.run.view().own.find((o) => o.id === g.team);
      const no = !t ? '' : !host ? 'Click the sign of one of our teams' : apart(t, host);
      if (!t || !host || no) { audio.ui('refuse'); if (no) this.say(no); return; }
      if (this.send([{ type: 'team', teams: [t.id], order: 'move', path: [host.at], targetTeam: host.id }])) this.setTool(null);
      return;
    }
    if (shift && ON_GROUND.includes(kind)) { this.path.push(g.at); this.pointerMoved = true; return; }
    const contact = this.run.view().contacts.find((c) => c.id === g.contact);
    if (this.send(this.orders(kind, g.at, contact, after)) && !after) this.setTool(null);
    this.path = [];
  }

  // ---------------------------------------------------------------- what the pointer is over

  private pointing(): void {
    if (!this.pointerMoved && this.speed === 0) return;
    if (!this.pointer.inside || this.press?.kind === 'pan') { this.preview = null; return; }
    const moved = this.pointerMoved;
    this.pointerMoved = false;
    const { run } = this;
    if (moved || !this.ground) {
      const tag = this.marks.tags.findLast((t) => this.pointer.x >= t.x - 4 && this.pointer.x <= t.x + t.w + 4 && this.pointer.y >= t.y - 4 && this.pointer.y <= t.y + t.h + 12);
      const hit = this.scene.pick(this.pointer.x, this.pointer.y);
      this.ground = hit ? { at: hit.at, ...((tag?.id ?? hit.team) ? { team: tag?.id ?? hit.team! } : {}), ...(hit.contact ? { contact: hit.contact } : {}) } : null;
      if (this.ground) {
        const { map } = run.plan.setup;
        this.ground.at = { x: clamp(this.ground.at.x, 0.5, map.width - 0.5), y: clamp(this.ground.at.y, 0.5, map.height - 0.5) };
        if (!this.ground.contact) {
          const near = run.view().contacts.find((c) => { const p = this.scene.toScreen(c.at); return Math.hypot(p.x - this.pointer.x, p.y - this.pointer.y) < 22; });
          if (near) this.ground.contact = near.id;
        }
      }
      if (this.press?.kind !== 'team') this.hover = this.ground?.team ?? null;
    }
    const g = this.ground;
    if (!g) { this.preview = this.sight = null; return; }
    const teams = this.teams();
    const looking = this.tool === 'sight' || this.keys.has('KeyL') || this.press?.kind === 'team';
    if (looking) {
      const from = this.press?.kind === 'team' || !teams.length ? null : teamLooks(run.battle, teams[0]!.soldiers.filter(standing), g.at).from;
      if (from) this.sight = this.sightLine(from, g.at);
      else {
        // No team chosen: light up what a man could see from the pointer.
        this.sight = null;
        const at = { ...g.at };
        const cover = byCover(run.plan.setup.map, at);
        this.scene.overlay.sight = { from: at, eyeHeight: 1.6, clear: cover ? (to) => looks(run.battle, at, to).clear : (to) => run.battle.sight(at, 1.6, to).clear };
      }
      this.preview = null;
      return;
    }
    if (this.sight) this.sight = null;
    if (this.scene.overlay.sight) this.scene.overlay.sight = undefined;
    if (this.tool === 'support') {
      const o = this.observer(g.at);
      this.preview = { kind: 'fire', lines: [], note: '', spot: { at: g.at, radius: 25 }, observer: o.team && { from: o.team.at, sees: o.sees, note: o.sees ? `${teamLabel(o.team)} directs the fire${o.officer ? '' : ', but he is no officer. It takes longer'}` : o.officer ? 'By the map. Nobody sees it, so the shells may fall 80 m off' : 'Nobody can see this place' } };
      return;
    }
    if (this.tool === 'join') {
      const t = teams[0];
      const host = this.run.view().own.find((o) => o.id === g.team);
      const no = t && host && apart(t, host);
      this.preview = t && host && host !== t ? { kind: 'move', lines: [{ from: t.at, points: [host.at], danger: [] }], note: '', bad: Boolean(no) } : null;
      return;
    }
    if (!teams.length || (this.tool === null && this.hover && this.hover !== teams[0]!.id)) { this.preview = null; return; }
    // The right button is down and has not been pulled: this is the way they will take when it goes up.
    const held = this.press?.kind === 'wheel' && !this.press.moved ? (g.contact ? 'fire' : 'move') : null;
    const kind = this.tool === 'sight' ? null : this.tool ?? held;
    if (!kind) { this.preview = null; return; }
    this.preview = this.previewFor(kind, teams, g);
  }
  private previewFor(kind: OrderKind, teams: TeamView[], g: NonNullable<BattleScreen['ground']>): Preview {
    const contact = this.run.view().contacts.find((c) => c.id === g.contact);
    if (kind === 'fire' || kind === 'smoke') {
      const target = contact?.at ?? g.at;
      const best = Math.max(0, ...teams[0]!.soldiers.filter(standing).map((s) => sim.weapons[s.weapon]?.range.effective ?? 0));
      const max = Math.max(0, ...teams[0]!.soldiers.filter(standing).map((s) => sim.weapons[s.weapon]?.range.max ?? 0));
      return { kind, note: '', lines: teams.map((t) => ({ from: this.origin(t), points: [target], danger: [] })), ...(kind === 'fire' && best ? { rings: { at: this.origin(teams[0]!), good: best, max } } : {}) };
    }
    if (kind === 'hold' || kind === 'ambush') {
      return { kind, note: '', lines: [], arc: teams.map((t) => { const at = this.origin(t); return { at, facing: headingTo(at, g.at), radius: kind === 'ambush' ? Math.max(10, dist(at, g.at)) : clamp(dist(at, g.at), 25, 80) }; }) };
    }
    const ends = this.spread(teams, g.at);
    const { battle } = this.run;
    let time = 0;
    let blocked = false;
    const lines = teams.map((t) => {
      let points = [...this.path, ends.get(t.id)!];
      const from = this.origin(t);
      // The rules only know the way from where the team stands now. For a later order a straight line has to do.
      const way = from === t.at ? battle.route?.(t.id, kind, points) : undefined;
      if (way) { points = way.points; time = Math.max(time, way.seconds); } else if (way === null) blocked = true;
      return { from, points, danger: battle.danger(this.run.player, [from, ...points]) };
    });
    let far = 0;
    for (const l of lines) far = Math.max(far, [l.from, ...l.points].reduce((s, p, i, a) => (i ? s + dist(a[i - 1]!, p) : 0), 0));
    const mines = (this.run.view().mines ?? []).filter((m) => !m.own);
    if (!blocked && mines.some((m) => lines.some((l) => crosses([l.from, ...l.points], m.at, m.radius)))) return { kind, lines, note: 'Through the mines!', bad: true };
    const posts = blocked ? [] : this.postsAt(teams, kind, ends);
    return { kind, lines, note: blocked ? 'No way there' : `${Math.round(far)} m, about ${seconds(time || far / (PACE[kind] ?? 1.2))}`, ...(posts.length ? { posts } : {}) };
  }
  /** What a team offers, drawn on the map as long as the pointer rests on its slip: the way they would take, or where the shells would fall. */
  private meant(view: SideView): Preview | null {
    const offer = this.messages.peek;
    if (!offer) { this.shown = null; return null; }
    if (this.shown?.offer === offer) return this.shown.preview;
    let preview: Preview | null = null;
    if (offer.type === 'support') {
      const from = view.own.find((t) => t.id === offer.spotter)?.at;
      preview = { kind: 'fire', lines: [], note: '', spot: { at: offer.at, radius: offer.radius }, observer: from && { from, sees: true, note: '' } };
    } else if (offer.type === 'team' && offer.path?.length) {
      const { battle } = this.run;
      const t = view.own.find((x) => x.id === offer.teams[0]);
      const aims = offer.order === 'fire' || offer.order === 'smoke';
      const points = (t && !aims && battle.route?.(t.id, offer.order, offer.path)?.points) || offer.path;
      if (t) preview = { kind: offer.order, note: '', lines: [{ from: t.at, points, danger: aims ? [] : battle.danger(this.run.player, [t.at, ...points]) }] };
    }
    this.shown = { offer, preview };
    return preview;
  }
  private shown: { offer: Order; preview: Preview | null } | null = null;
  /** Where each man would lie at the end. Asked a few times a second and only for the place the pointer rests on, because the rules have to look at every bank around it. */
  private laid: { key: string; at: Vec2; when: number; posts: Post[] } | null = null;
  private postsAt(teams: TeamView[], kind: OrderKind, ends: Map<string, Vec2>, facing?: number): Post[] {
    const { battle } = this.run;
    // While the men are placed only when the rules know what that means.
    if (facing !== undefined && (battle.posts?.length ?? 0) < 4) return [];
    const first = ends.get(teams[0]!.id)!;
    const key = `${teams.map((t) => t.id).join()}${kind}`;
    const now = performance.now();
    const old = this.laid?.key === key ? this.laid : null;
    if (old && dist(old.at, first) < 0.8 && now - old.when < 1000) return old.posts;
    if (!battle.posts || !SETTLES.includes(kind) || teams.length > 4) return [];
    if (old && now - old.when < 70) return dist(old.at, first) < 6 ? old.posts : [];
    const posts = teams.filter((t) => !t.vehicle).flatMap((t) => battle.posts!(t.id, kind, ends.get(t.id)!, facing));
    this.laid = { key, at: first, when: now, posts };
    return posts;
  }
  /** Who should direct artillery there: a chosen team that sees it, then an officer, then whoever sees it best and is closest. */
  private observer(at: Vec2): { team: TeamView | undefined; sees: boolean; officer: boolean } {
    const { battle } = this.run;
    const list = this.run.view().own.filter((t) => t.soldiers.some(standing)).map((team) => {
      // Any man will do who keeps his head up, and men in a line see different things. The same limits as in the rules (src/sim/support.ts).
      const { clear } = teamLooks(battle, team.soldiers.filter(standing), at);
      const kind = kindOf(team);
      const officer = kind === 'platoonHq' || kind === 'companyHq' || Boolean(team.acting);
      return { team, sees: clear > 0.05, officer, score: (clear > 0.05 ? 100 : 0) + (this.selected.has(team.id) ? 40 : 0) + (officer ? 30 : 0) + clear * 5 - dist(team.at, at) / 100 };
    }).sort((a, b) => b.score - a.score);
    // Nobody sees it: then a platoon or company command can still give the place by the map.
    if (!list[0]?.sees) return list.find((x) => x.officer) ?? list[0] ?? { team: undefined, sees: false, officer: false };
    return list[0] ?? { team: undefined, sees: false, officer: false };
  }
  private sightLine(from: Vec2, to: Vec2): SightLine {
    const { battle } = this.run;
    const end = looks(battle, from, to);
    if (end.clear > 0.5) return { from, to, clear: 1, note: end.clear > 0.9 ? 'In clear sight' : 'Partly hidden' };
    let lo = 0;
    let hi = 1;
    let by = end.blockedBy;
    for (let i = 0; i < 7; i++) {
      const mid = (lo + hi) / 2;
      const s = looks(battle, from, { x: from.x + (to.x - from.x) * mid, y: from.y + (to.y - from.y) * mid });
      if (s.clear > 0.5) lo = mid;
      else { hi = mid; by = s.blockedBy ?? by; }
    }
    // The rules call everything that grows on a field the tall crops.
    const { map } = this.run.plan.setup;
    const last = { x: Math.floor(from.x + (to.x - from.x) * hi), y: Math.floor(from.y + (to.y - from.y) * hi) };
    if (by === 'the tall crops' && SURFACES[map.surface[last.y * map.width + last.x]!] === 'reeds') by = 'the reeds';
    return { from, to, clear: lo, note: by ? `Hidden by ${by}` : 'Hidden' };
  }

  // ---------------------------------------------------------------- camera

  private lookAt(at: Vec2): void {
    this.camera.centre = { ...at };
  }
  private goToTeam(id: string): void {
    const t = this.run.view().own.find((x) => x.id === id);
    if (t) { this.lookAt(t.at); this.camera.width = Math.min(this.camera.width, 190); }
  }
  /** On the way over the quiet field the view is in no hurry. */
  private gliding = false;
  private moveCamera(dt: number): void {
    const { camera: c } = this;
    const { map } = this.run.plan.setup;
    const speed = c.width * 0.75 * dt;
    const k = (code: string) => (this.keys.has(code) ? 1 : 0);
    let dx = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft');
    let dy = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown');
    if (settings.edgeScroll && this.pointer.inside && !this.press && document.hasFocus()) {
      dx += this.pointer.x > innerWidth - 4 ? 1 : this.pointer.x < 4 ? -1 : 0;
      dy += this.pointer.y < 4 ? 1 : this.pointer.y > innerHeight - 4 ? -1 : 0;
    }
    if (dx || dy) { this.gliding = false; c.centre.x += dx * speed; c.centre.y += dy * speed; this.pointerMoved = true; }
    // The ground fills the free part of the screen: panels may cover the edge, darkness should not.
    const tall = (c.width * this.canvas.clientHeight) / this.canvas.clientWidth;
    const inside = (v: number, view: number, size: number, before: number, after: number) => (view * (1 - before - after) > size
      ? size / 2 - (view * (before - after)) / 2 : clamp(v, view * (0.5 - before), size - view * (0.5 - after)));
    c.centre.y = inside(c.centre.y, tall, map.height, 0.11, -0.02);
    // The corner with the clock and the map hides ground only where the picture ends in the south, so only there the view may go further west.
    const south = clamp(1 - (c.centre.y - tall / 2) / (tall * 0.3), 0, 1);
    c.centre.x = inside(c.centre.x, c.width, map.width, 0.155 * south, this.phase === 'placing' ? 0.24 : 0);
    const s = this.scene.camera;
    const f = 1 - Math.exp(-dt * (this.gliding ? 2.4 : 13));
    const before = s.width + s.centre.x + s.centre.y;
    s.centre.x += (c.centre.x - s.centre.x) * f;
    s.centre.y += (c.centre.y - s.centre.y) * f;
    s.width += (c.width - s.width) * f;
    s.tilt += (c.tilt - s.tilt) * f;
    if (Math.abs(before - (s.width + s.centre.x + s.centre.y)) > 0.02) this.pointerMoved = true;
  }

  // ---------------------------------------------------------------- mouse and keys

  private listen(): void {
    const on = <K extends keyof WindowEventMap>(target: Window | HTMLElement, type: K, run: (e: WindowEventMap[K]) => void, options?: AddEventListenerOptions) => {
      target.addEventListener(type, run as EventListener, options);
      this.off.push(() => target.removeEventListener(type, run as EventListener, options));
    };
    on(window, 'resize', () => { this.scene.resize(); this.marks.resize(); });
    on(this.el, 'contextmenu', (e) => e.preventDefault());
    on(this.field, 'pointerenter', () => { this.pointer.inside = true; });
    on(this.field, 'pointerleave', () => { if (!this.press) this.pointer.inside = false; });
    on(this.field, 'pointermove', (e) => this.moved(e));
    on(this.field, 'pointerdown', (e) => this.down(e));
    on(this.field, 'pointerup', (e) => this.up(e));
    on(this.field, 'pointercancel', () => this.endPress());
    // An order given with the right button goes through a slip to the ground behind it.
    on(this.messages.layer, 'pointerdown', (e) => { if (e.button) { e.preventDefault(); this.field.dispatchEvent(new PointerEvent('pointerdown', e)); } });
    on(this.field, 'wheel', (e) => {
      e.preventDefault();
      // Two fingers sideways on a touchpad push the view, and in every direction for those who want it so. Pinching comes with Ctrl.
      if (!e.ctrlKey && (settings.fingers === 'move' || Math.abs(e.deltaX) > Math.abs(e.deltaY))) {
        const f = e.deltaMode === 1 ? 33 : 1;
        this.push(-e.deltaX * f, -e.deltaY * f);
        return;
      }
      const { map } = this.run.plan.setup;
      const g = this.scene.pick(e.offsetX, e.offsetY)?.at;
      const old = this.camera.width;
      this.gliding = false;
      this.camera.width = clamp(old * Math.exp(wheelTurn(e) * 0.0014), 60, Math.max(map.width, map.height) * 1.35);
      // Zoom towards the pointer when going in.
      if (g && this.camera.width < old) {
        const f = 1 - this.camera.width / old;
        this.camera.centre.x += (g.x - this.camera.centre.x) * f;
        this.camera.centre.y += (g.y - this.camera.centre.y) * f;
      }
    }, { passive: false });
    on(window, 'keydown', (e) => this.key(e));
    on(window, 'keyup', (e) => { this.keys.delete(e.code); if (e.code === 'KeyL') this.pointerMoved = true; });
    for (const type of ['keydown', 'keyup'] as const) on(window, type, (e) => { const now = e.ctrlKey || e.metaKey; if (now !== this.after) { this.after = now; this.pointerMoved = true; } });
    on(window, 'blur', () => { this.keys.clear(); this.after = false; });
    // Whoever comes back wants to look around first.
    const away = () => { if (document.hidden && this.phase === 'fighting' && this.speed) this.setSpeed(0, 'You were away'); };
    document.addEventListener('visibilitychange', away);
    this.off.push(() => document.removeEventListener('visibilitychange', away));
    // Ctrl+W closes a page, and nobody means that in the middle of a battle. Keep it first, then ask.
    on(window, 'beforeunload', (e) => { if (this.phase !== 'fighting' || this.o.still) return; this.autosave(); e.preventDefault(); });
  }
  private down(e: PointerEvent): void {
    hideTip();
    this.moved(e);
    this.pointing();
    this.field.setPointerCapture(e.pointerId);
    const base = { button: e.button, x: e.offsetX, y: e.offsetY, at: performance.now(), moved: false };
    if (e.button === 1) { e.preventDefault(); this.press = { ...base, kind: 'pan' }; return; }
    if (e.button === 2) { this.press = { ...base, kind: 'wheel' }; this.pointerMoved = true; return; }
    if (e.button !== 0) return;
    const g = this.ground;
    if (this.tool && this.tool !== 'sight') { this.press = null; this.give(this.tool, e.shiftKey, this.after); return; }
    if (this.phase === 'placing' && g?.team) {
      this.select(g.team, e.shiftKey);
      this.press = { ...base, kind: 'team', team: g.team };
      return;
    }
    this.press = { ...base, kind: 'box' };
  }
  /** The ground goes with the hand. */
  private push(x: number, y: number): void {
    this.gliding = false;
    const per = this.scene.camera.width / this.canvas.clientWidth;
    this.camera.centre.x -= x * per;
    this.camera.centre.y += y * per;
    this.scene.camera.centre = { ...this.camera.centre };
  }
  private moved(e: PointerEvent): void {
    this.pointer = { x: e.offsetX, y: e.offsetY, inside: true };
    this.pointerMoved = true;
    if (this.passer) this.passer.led = null;
    this.after = e.ctrlKey || e.metaKey;
    const p = this.press;
    if (!p) return;
    if (!p.moved && Math.hypot(e.offsetX - p.x, e.offsetY - p.y) > 6) p.moved = true;
    if (!p.moved) return;
    // Without a middle button: the right one pushes the view as well, as long as nobody is chosen.
    if (p.kind === 'pan' || (p.kind === 'wheel' && !this.selected.size && !this.tool)) this.push(e.movementX, e.movementY);
    else if (p.kind === 'box') {
      const { box } = this.parts;
      box.hidden = false;
      Object.assign(box.style, { left: `${Math.min(p.x, e.offsetX)}px`, top: `${Math.min(p.y, e.offsetY)}px`, width: `${Math.abs(e.offsetX - p.x)}px`, height: `${Math.abs(e.offsetY - p.y)}px` });
    } else if (p.kind === 'wheel' && this.selected.size) this.showWheel(p, e);
  }
  private spoke(p: { x: number; y: number }, x: number, y: number): OrderKind | null {
    const dx = x - p.x;
    const dy = y - p.y;
    if (Math.hypot(dx, dy) < 26) return null;
    return WHEEL[Math.round(((Math.atan2(dx, -dy) / (Math.PI * 2)) * 8 + 8)) % 8]!;
  }
  private showWheel(p: { x: number; y: number }, e: { offsetX: number; offsetY: number }): void {
    const { wheel } = this.parts;
    wheel.hidden = false;
    wheel.style.left = `${p.x}px`;
    wheel.style.top = `${p.y}px`;
    const pick = this.spoke(p, e.offsetX, e.offsetY);
    for (const s of wheel.children) setClass(s, 'on', (s as HTMLElement).dataset['k'] === pick);
  }
  private up(e: PointerEvent): void {
    const p = this.press;
    if (!p) return;
    this.endPress();
    if (p.kind === 'box') {
      if (!p.moved) {
        if (this.passer) {
          const { under } = this.passer;
          if (under?.own) this.aboutMan(under.man.id, under);
          return;
        }
        const g = this.ground;
        this.select(g?.team ?? null, e.shiftKey || e.ctrlKey);
        return;
      }
      const [x0, x1] = [Math.min(p.x, e.offsetX), Math.max(p.x, e.offsetX)];
      const [y0, y1] = [Math.min(p.y, e.offsetY), Math.max(p.y, e.offsetY)];
      if (!e.shiftKey) this.selected.clear();
      for (const t of this.run.view().own) {
        const men = t.soldiers.some((s) => { const q = this.scene.toScreen(s.at); return standing(s) && q.x > x0 && q.x < x1 && q.y > y0 && q.y < y1; });
        const tag = this.marks.tags.find((q) => q.id === t.id);
        if (men || (tag && tag.x + tag.w / 2 > x0 && tag.x + tag.w / 2 < x1 && tag.y > y0 && tag.y < y1)) this.selected.add(t.id);
      }
      if (this.selected.size) audio.ui('click');
      this.lastPanel = -1;
    } else if (p.kind === 'wheel') {
      if (this.tool) { this.setTool(null); return; }
      if (!this.selected.size) return;
      const spoke = p.moved ? this.spoke(p, e.offsetX, e.offsetY) : null;
      if (p.moved && !spoke) return;
      // The order is meant for the place where the button went down, not where the hand ended.
      this.pointer = { x: p.x, y: p.y, inside: true };
      this.ground = null;
      this.pointerMoved = true;
      this.pointing();
      const kind: OrderKind = spoke ?? (this.ground && (this.ground as { contact?: string }).contact ? 'fire' : 'move');
      this.give(kind, false, this.after);
      this.pointer = { x: e.offsetX, y: e.offsetY, inside: true };
      this.pointerMoved = true;
    } else if (p.kind === 'team' && p.moved && p.team && this.ground) {
      this.dropTeam(p.team, this.ground.at);
    }
  }
  /** What is known about the enemy under the pointer: a slip beside his sign, and lines from those who could hit him. */
  private asked: { id: string; since: number; known: Known | null; read: number } | null = null;
  private askAbout(view: SideView): void {
    const { about } = this.parts;
    const { x, y } = this.pointer;
    const sign = this.pointer.inside && !this.press && this.phase === 'fighting' && this.tool !== 'support' ? this.marks.foes.findLast((f) => x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h) : undefined;
    const c = sign && view.contacts.find((q) => q.id === sign.id);
    const now = performance.now();
    if (!sign || !c) { this.asked = null; about.hidden = true; return; }
    if (this.asked?.id !== c.id) this.asked = { id: c.id, since: now, known: null, read: 0 };
    // A moment of rest first, so that a pointer on its way does not leave a trail of slips.
    if (now - this.asked.since < 180) return;
    if (!this.asked.known || now - this.asked.read > 300) {
      this.asked.known = knownAbout(c, view, this.marks.known(c, view.tick), this.run.battle);
      this.asked.read = now;
      about.replaceChildren(...enemySlip(this.asked.known));
      about.hidden = false;
    }
    const { offsetWidth: w, offsetHeight: tall } = about;
    const left = sign.x + sign.w + 14;
    about.style.left = `${left + w > innerWidth - 12 ? sign.x - w - 14 : left}px`;
    about.style.top = `${clamp(sign.y - 10, 60, innerHeight - tall - 12)}px`;
  }
  /** Something about the game itself, not the battle. */
  tell(text: string): void {
    this.pointer = { x: innerWidth / 2 - 170, y: innerHeight / 3, inside: false };
    this.say(text);
  }
  private endPress(): void {
    this.press = null;
    this.parts.box.hidden = true;
    this.parts.wheel.hidden = true;
    this.pointerMoved = true;
  }
  /** Where men look who are placed here: towards the ground the others come from. */
  private towardsThem(at: Vec2): number {
    const { map } = this.run.plan.setup;
    const goal = map.places.reduce((a, b) => (b.value > a.value ? b : a), map.places[0]!);
    const attack = this.run.plan.setup.attacker === this.run.player;
    const foe = map.zones.filter((z) => z.role === (attack ? 'defender' : 'attacker')).flatMap((z) => z.outline);
    const away = foe.length ? { x: foe.reduce((s, q) => s + q.x, 0) / foe.length, y: foe.reduce((s, q) => s + q.y, 0) / foe.length } : goal.at;
    return headingTo(at, away);
  }
  /** How often a team has been put somewhere else before the battle. */
  private drops = 0;
  private dropTeam(id: string, at: Vec2): void {
    const { ok, note } = this.run.place(id, { at, facing: this.towardsThem(at) });
    if (ok) this.drops++;
    if (note) this.say(note);
    audio.ui(ok ? 'confirm' : 'refuse');
  }

  private lookedBack = { when: -1e9, i: 0 };
  private key(e: KeyboardEvent): void {
    if (e.target instanceof HTMLInputElement || this.parts.veil) { if (e.code === 'Escape' && this.parts.veil) this.menu(); return; }
    // Ctrl is held for the next order, and the view must still move. The browser would save the page or make a bookmark.
    if (/^(Key[WASDL]|Arrow)/.test(e.code) && !e.altKey) { this.keys.add(e.code); if (e.code === 'KeyL') this.pointerMoved = true; if (e.code.startsWith('Arrow') || e.ctrlKey || e.metaKey) e.preventDefault(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.repeat) return;
    if (e.code === 'Space') { e.preventDefault(); this.togglePause(); return; }
    if (/^Digit[1234]$/.test(e.code) && e.shiftKey) {
      // A whole platoon. The same again: go there.
      const p = Number(e.code[5]) - 1;
      const ids = this.run.view().own.filter((t) => this.run.plan.platoons?.[t.id] === p && t.soldiers.some(standing)).map((t) => t.id);
      if (!ids.length) return;
      if (ids.length === this.selected.size && ids.every((i) => this.selected.has(i))) { this.goToTeam(ids[0]!); return; }
      this.select(null);
      ids.forEach((i) => this.selected.add(i));
      audio.ui('click');
      return;
    }
    if (/^Digit[1234]$/.test(e.code)) { this.setSpeed([1, 2, 4, WAIT][Number(e.code[5]) - 1]!); return; }
    if (/^F[123]$/.test(e.code)) { e.preventDefault(); this.signalButton(Number(e.code[1]) as 1 | 2 | 3); return; }
    if (e.code === 'Escape') {
      if (this.tool) this.setTool(null);
      else if (this.opened) this.toggleMen();
      else if (this.selected.size) this.select(null);
      else this.menu();
      return;
    }
    if (e.code === 'Tab') {
      e.preventDefault();
      const own = this.run.view().own.filter((t) => t.soldiers.some(standing));
      const i = own.findIndex((t) => this.selected.has(t.id));
      const next = own[(i + (e.shiftKey ? own.length - 1 : 1) + own.length) % own.length];
      if (next) { this.select(next.id); this.goToTeam(next.id); }
      return;
    }
    if (e.code === 'KeyE') {
      // Where something has just happened. Pressed again at once: what happened before that, at another place.
      const now = performance.now();
      const news = this.messages.notes.filter((n) => n.weight >= 2);
      const more = now - this.lookedBack.when < 2500 ? news[this.lookedBack.i] : undefined;
      let i = more ? this.lookedBack.i - 1 : news.length - 1;
      while (more && i > 0 && dist(news[i]!.at, more.at) < 25) i--;
      if (news[i]) { this.lookAt(news[i]!.at); this.camera.width = Math.min(this.camera.width, 260); this.marks.ping(news[i]!.at); }
      this.lookedBack = { when: now, i: Math.max(0, i) };
      return;
    }
    if (e.code === 'KeyI') { this.toggleMen(); return; }
    if (e.code === 'KeyK') { this.askJoin(); return; }
    if (e.code === 'KeyY') { if (!this.messages.accept()) audio.ui('refuse'); return; }
    if (e.code === 'KeyJ') { this.toggleLog(); return; }
    if (e.code === 'KeyN') { this.turnMap(); return; }
    if (e.code === 'KeyU') { this.el.classList.toggle('no-panels'); return; }
    const order = (Object.keys(ORDERS) as OrderKind[]).find((k) => `Key${ORDERS[k].key}` === e.code);
    if (order) this.choose(order);
  }

  // ---------------------------------------------------------------- the small map and the menu

  private paintSheet(ctx: CanvasRenderingContext2D, sheet: SheetView): void {
    const { map } = this.run.plan.setup;
    const { centre, width } = this.scene.camera;
    const tall = (width * this.canvas.clientHeight) / this.canvas.clientWidth;
    paintPocket(ctx, sheet, { map, view: this.run.view(), selected: this.selected, seen: { x0: centre.x - width / 2, x1: centre.x + width / 2, y0: centre.y - tall / 2, y1: centre.y + tall / 2 }, zones: this.phase === 'placing' ? this.zone().map((z) => z.outline) : [] });
    if (this.phase === 'placing') paintFoe(ctx, sheet, this.foe, 0.6);
  }

  private menu(): void {
    // Nothing lies behind that page any more.
    if (this.parts.veil?.querySelector('.stuck')) return;
    if (this.parts.veil) {
      this.parts.veil.remove();
      this.parts.veil = null;
      return;
    }
    const close = () => this.menu();
    const fighting = this.phase === 'fighting';
    const leave = h('div.menu-list');
    const put = (...c: (HTMLElement | null)[]) => leave.replaceChildren(...c.filter((x) => x !== null));
    const saveButton = h('button.btn', { type: 'button', disabled: this.phase === 'over', onclick: () => {
      this.o.save!(this.run, false).then(() => { saveButton.textContent = 'Saved'; audio.ui('confirm'); }, (e: unknown) => { saveButton.textContent = 'Could not be saved'; console.error(e); });
    } }, 'Save');
    const main = () => put(
      h('button.btn.main', { type: 'button', onclick: close }, fighting ? 'Back to the battle' : 'Back'),
      h('button.btn', { type: 'button', disabled: !fighting, onclick: () => confirm('Withdraw the company?', 'Everyone leaves in order. You lose the ground, but keep the men who get out.', 'Withdraw', () => { close(); this.send([{ type: 'withdraw' }]); }) }, 'Withdraw'),
      h('button.btn', { type: 'button', disabled: !fighting, onclick: () => { close(); this.send([{ type: 'offerTruce' }]); } }, 'Offer a truce'),
      this.o.save ? saveButton : null,
      h('button.btn', { type: 'button', onclick: () => { audio.ui('page'); const book = paperPage('Field manual', manualPage(), () => book.remove()); book.classList.add('over'); this.el.append(book); } }, 'Field manual'),
      h('button.btn', { type: 'button', onclick: () => { if (this.o.save && this.phase !== 'over') { void this.o.save(this.run, true).then(this.o.leave, () => confirm('Leave this battle?', 'It could not be saved. You go back to the main menu.', 'Leave', this.o.leave)); } else confirm('Leave this battle?', 'It is not saved. You go back to the main menu.', 'Leave', this.o.leave); } }, this.o.save ? 'Save and leave' : 'Leave for the main menu'));
    const confirm = (title: string, text: string, word: string, yes: () => void) => put(h('h3.head', null, title), h('p', null, text), h('button.btn.main', { type: 'button', onclick: yes }, word), h('button.btn', { type: 'button', onclick: main }, 'No'));
    main();
    this.parts.veil = h('div.veil', { onpointerdown: (e: Event) => { if (e.target === this.parts.veil) close(); } }, h('section.pause.paper', { role: 'dialog', 'aria-label': 'Menu' },
      h('h2.map-title', null, 'Pause'), leave,
      h('div.pause-settings.scroll', null, settingsPage(true)),
      h('dl.keys.scroll', null, KEYS.map(([k, t]) => [h('dt', null, k.map((x) => keyCap(x))), h('dd', null, t)]))));
    this.el.append(this.parts.veil);
  }

  dispose(): void {
    this.gone = true;
    this.stop();
    audio.leave();
    this.off.forEach((f) => f());
    this.sheet.dispose();
    this.scene.dispose();
    letGo(this.canvas);
    hideTip();
    this.el.remove();
  }
}

const KEYS: [string[], string][] = [
  [['Space'], 'Pause and go on'], [['1', '2', '3'], 'Speed'], [['4'], 'Wait until something happens'], [['W', 'A', 'S', 'D'], 'Move the view'], [['Wheel'], 'Closer or further away'],
  [['Left button'], 'Choose a team, or draw a box'], [['Right button'], 'Go there, or fire at an enemy. Hold it to see the way first'], [['Rest on an enemy'], 'What we know, and who can hit him'], [['Pull right'], 'More orders around the pointer'], [['Shift'], 'Add a point on the way'], [['Ctrl'], 'Do it after what they do now'],
  [['Tab'], 'Next team'], [['Shift', '1'], 'The 1st platoon, and so on. 4 is support'], [['E'], 'Where something has happened. Again: before that'], [['L'], 'What can be seen'], [['I'], 'Every man of the chosen team'], [['K'], 'A small team joins another one'], [['Y'], 'Yes to what a team offers'], [['J'], 'All reports'], [['N'], 'The small map: large, hidden, small'], [['F1', 'F2', 'F3'], 'Signals'], [['U'], 'Hide the panels'], [['Esc'], 'Step back'],
];
