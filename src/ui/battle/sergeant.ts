import type { BattleEvent, Side, SideView, TeamView } from '../../shared/index.ts';
import { dist } from '../../shared/index.ts';
import { audio } from '../../audio/index.ts';
import { saveSettings, settings } from '../game/settings.ts';
import { better } from '../game/together.ts';
import { standing } from '../game/words.ts';
import { h } from '../parts/dom.ts';
import { keyCap } from '../parts/keys.ts';
import type { Child } from '../parts/dom.ts';

/** What the sergeant looks at, four times a second. */
export interface Watch {
  view: SideView;
  speed: number;
  /** Seconds of battle since the last message that mattered. */
  quiet: number;
  selected: TeamView[];
  /** Orders to teams so far, and whether signals and guns have been used. */
  orders: number;
  signals: boolean;
  guns: { waiting: boolean; used: boolean };
  /** 0 to 1, the player's own side. */
  morale: number;
}
/** Things that happened lately, remembered for some seconds. */
interface Lately { shells: number; down: boolean; offer?: boolean }
interface Advice { id: string; when: (w: Watch, l: Lately) => boolean; say: () => Child[] }

const k = keyCap;
const foot = (v: SideView) => v.own.filter((t) => !t.vehicle && t.soldiers.some(standing));
const pinned = (t: TeamView) => { const men = t.soldiers.filter(standing); return men.length > 0 && men.reduce((n, m) => n + m.pinned, 0) / men.length > 0.62; };

/** The most pressing first. Each is said once, ever. */
export const ADVICE: Advice[] = [
  { id: 'shells', when: (_w, l) => l.shells >= 2, say: () => ['Somebody sees us and tells their mortars. Nothing stops shells. Get away from there, one hedge at least, and out of sight.'] },
  { id: 'offer', when: (_w, l) => l.offer === true, say: () => ['They have an idea of their own and wait for a word. Put the pointer on their slip and the map shows what they mean. ', k('Y'), ' says yes. No answer is an answer too.'] },
  { id: 'pinned', when: (w) => foot(w.view).some(pinned), say: () => ['They cannot move until somebody makes him duck. Let another team ', k('F'), ' fire at the place it comes from, or put smoke ', k('T'), ' in between.'] },
  { id: 'hurt', when: (_w, l) => l.down, say: () => ['His friends go to him by themselves as soon as the fire lets them. Smoke helps, and so does a team that keeps shooting.'] },
  { id: 'leave', when: (w) => w.morale < 0.4, say: () => ['They have had nearly enough. A company that leaves in time fights again tomorrow: ', k('Esc'), ', then pull out.'] },
  { id: 'guess', when: (w) => w.view.contacts.some((c) => c.level === 'suspected'), say: () => ['A broken ring is a guess: he is somewhere inside. You can fire at it without seeing anybody. It need not hit. It must only keep his head down.'] },
  { id: 'about', when: (w) => w.view.contacts.some((c) => c.level === 'seen' || c.level === 'identified'), say: () => ['Put the pointer on a red sign and wait a moment. It tells what we know about him, and which of us can hit him from here.'] },
  { id: 'way', when: (w) => w.orders >= 3 && w.view.contacts.length > 0, say: () => ['Keep the right button down before you send them. The way shows itself, red where he can see it, and at its end a dot for every man: a ring means he lies in the open. Let go and they walk, pull it a little and nothing has been said.'] },
  { id: 'tank', when: (w) => w.view.contacts.length > 0 && w.view.own.some((v) => v.vehicle?.state === 'ok' && !foot(w.view).some((t) => dist(t.at, v.at) < 45)), say: () => ['A tank alone near hedges and houses is blind. Put riflemen beside it, and let it show them its front.'] },
  { id: 'guns', when: (w) => w.guns.waiting && !w.guns.used && w.view.tick > 2400 && w.view.contacts.some((c) => c.level !== 'sound'), say: () => ['The guns wait for a word from us. Choose them at the lower edge, after our teams, and click where the shells should fall. It takes a minute or two, and the first ones miss.'] },
  { id: 'signals', when: (w) => w.orders >= 8 && !w.signals && w.view.contacts.length > 0 && foot(w.view).length > 3, say: () => ['Smoke, covering fire and the men who cross, all in one moment: that wins fights. Choose an order and then ', k('F1'), ', for each of them. When they are ready, press ', k('F1'), ' again.'] },
  { id: 'ammo', when: (w) => foot(w.view).some((t) => t.ammo < 0.3), say: () => ['They are running low. Teams that lie close together share, and ', k('H'), ' keeps them from wasting it.'] },
  { id: 'join', when: (w) => foot(w.view).some((t) => better(t, w.view.own)), say: () => ['Three men cannot cover each other. Choose them, press ', k('K'), ' and click a team close by. From then on they are one.'] },
  { id: 'command', when: (w) => w.selected.length === 1 && !w.selected[0]!.inCommand && w.view.contacts.length > 0, say: () => ['These have lost touch with their platoon leader. They act slower and steady themselves slower. Bring him closer, but not to the front.'] },
  { id: 'after', when: (w) => w.orders >= 14, say: () => ['Hold ', k('Ctrl'), ' and the next order waits until the first is done: up to the hedge, then watch the lane.'] },
  { id: 'where', when: (w, l) => l.down && w.orders >= 5, say: () => ['Somebody is hit and you did not see it? ', k('E'), ' takes you to where something has just happened. Once more, and you see what came before.'] },
  { id: 'wait', when: (w) => w.speed === 1 && w.quiet > 70 && w.view.tick > 900, say: () => ['Nothing happens? Press ', k('4'), '. Time runs until something does.'] },
];
const SHOWN_FOR = 26;
const BETWEEN = 90;

/** Notes for players who are new, one at a time and each only once, when they matter. */
export class Sergeant {
  readonly el = h('aside.advice.paper', { hidden: true, role: 'status' });
  private side: Side;
  private shells: { tick: number }[] = [];
  private down = -1e9;
  private offer = -1e9;
  private left = 0;
  private rest = 6;

  constructor(side: Side) {
    this.side = side;
  }
  hear(events: BattleEvent[], view: SideView): void {
    if (!settings.advice) return;
    for (const e of events) {
      if (e.type === 'explosion' && ['mortar', 'shell', 'heavy'].includes(e.size) && foot(view).some((t) => dist(t.at, e.at) < 38)) this.shells.push({ tick: e.tick });
      if (e.type === 'casualty' && e.side === this.side && e.health === 'down') this.down = e.tick;
      if (e.type === 'shout' && e.side === this.side && e.offer && settings.notes !== 'none') this.offer = e.tick;
    }
  }
  /** `dt` = real seconds since the last call. */
  update(w: Watch, dt: number): void {
    if (this.left > 0) {
      this.left -= dt;
      if (this.left <= 0) this.put();
      return;
    }
    this.rest -= dt;
    if (!settings.advice || this.rest > 0) return;
    const { tick } = w.view;
    this.shells = this.shells.filter((s) => tick - s.tick < 300);
    const next = nextAdvice(w, { shells: this.shells.length, down: tick - this.down < 200, offer: tick - this.offer < 110 }, settings.told);
    if (!next) return;
    settings.told = [...settings.told, next.id];
    saveSettings();
    this.left = SHOWN_FOR;
    audio.ui('page');
    this.el.replaceChildren(h('p.hand', null, 'A word from the sergeant'), h('p', null, next.say()),
      h('div', null, h('button.link', { type: 'button', onclick: () => { audio.ui('click'); this.put(); } }, 'Understood'), h('button.link.quiet', { type: 'button', onclick: () => { settings.advice = false; saveSettings(); audio.ui('click'); this.put(); } }, 'No more of these')));
    this.el.hidden = false;
  }
  private put(): void {
    this.el.hidden = true;
    this.left = 0;
    this.rest = BETWEEN;
  }
}
export const nextAdvice = (w: Watch, lately: Lately, told: string[]): Advice | undefined => ADVICE.find((a) => !told.includes(a.id) && a.when(w, lately));
