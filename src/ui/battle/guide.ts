import type { OrderKind, SideView, TeamView, Vec2 } from '../../shared/index.ts';
import { dist } from '../../shared/index.ts';
import { h } from '../parts/dom.ts';
import { keyCap } from '../parts/keys.ts';
import type { Child } from '../parts/dom.ts';
import { leaderOf } from '../game/words.ts';

/** What the lesson may know about the screen. */
export interface GuideState {
  view: SideView;
  selected: Set<string>;
  camera: { centre: Vec2; width: number };
  speed: number;
}
interface Step {
  title: string;
  text: (g: { bar: TeamView; rifles: TeamView }) => Child;
  /** Part of the screen that gets a yellow ring. */
  ring?: string;
  /** Place on the ground that gets a yellow ring. */
  spot?: { at: Vec2; radius: number };
  done: (g: { bar: TeamView; rifles: TeamView } & GuideState, start: GuideState) => boolean;
}
const k = keyCap;
const heads = (t: TeamView, where: (p: Vec2) => boolean) => where(t.path.at(-1) ?? t.at);
const has = (t: TeamView, ...kinds: OrderKind[]) => kinds.includes(t.order as OrderKind);

const STEPS: Step[] = [
  { title: 'Two teams, one hedge', text: () => ['Behind the second hedge lie four Germans, well dug in. The farm behind them is yours to take. First look around: ', k('W'), ' ', k('A'), ' ', k('S'), ' ', k('D'), ' moves the view, and the wheel brings you closer.'],
    done: (g, s) => dist(g.camera.centre, s.camera.centre) > 12 || Math.abs(g.camera.width / s.camera.width - 1) > 0.12 },
  { title: 'Choose a team', ring: '.roster .team:nth-of-type(2)', text: (g) => ['Click on ', h('b', null, `${leaderOf(g.bar)}'s BAR team`), ' at the lower edge, or on the ground. The BAR is an automatic rifle. It keeps heads down while others move.'],
    done: (g) => g.selected.has(g.bar.id) },
  { title: 'Send them to the hedge', ring: '.order-bar', spot: { at: { x: 58, y: 65 }, radius: 7 }, text: () => ['Press ', k('M'), ' for Move and click just this side of the first hedge. The line shows the way they will take, and its colour the danger: pale is covered, yellow is open, red is seen by an enemy you know.'],
    done: (g) => g.bar.path.length > 0 && heads(g.bar, (p) => p.y > 52) },
  { title: 'Now the rifles', spot: { at: { x: 84, y: 64 }, radius: 7 }, text: (g) => ['Choose ', h('b', null, `${leaderOf(g.rifles)}'s rifles`), ' and send them to the same hedge, close to the lane. The right mouse button is quicker: just click where they should go.'],
    done: (g) => g.rifles.path.length > 0 && heads(g.rifles, (p) => p.y > 45) },
  { title: 'Let time run', ring: '.speeds', text: () => [k('Space'), ' starts and stops time. You can think and give orders while it stands still, for as long as you like. ', k('3'), ' makes quiet minutes pass faster, and ', k('4'), ' lets time run until something happens.'],
    done: (g) => g.speed > 0 },
  { title: 'Wait and listen', text: () => 'They walk carefully. Time slows down by itself when something happens.',
    done: (g) => g.view.contacts.length > 0 || (g.bar.at.y > 60 && !g.bar.path.length) },
  { title: 'Somebody is there', text: () => ['You rarely see who shoots at you. The ring is where he may be, and it gets smaller as your men learn more. If you see nothing yet, let time run a little.'],
    done: (g) => g.view.contacts.length > 0 && g.view.tick > 0 },
  { title: 'Keep his head down', ring: '.order-bar', text: () => ['Choose the BAR team, press ', k('F'), ' and click on the ring. They need not hit anybody. A man with his face in the ground does not shoot.'],
    done: (g) => has(g.bar, 'fire') },
  { title: 'Go around him', spot: { at: { x: 118, y: 138 }, radius: 9 }, text: () => ['While they fire, send the rifles round on the right: over the lane, through the orchard, to the side of his hedge. Hold ', k('Shift'), ' and click to add points on the way. Never straight across the field.'],
    done: (g) => heads(g.rifles, (p) => p.y > 112) && (g.rifles.path.length > 0 || g.rifles.at.y > 112) },
  { title: 'Finish it', spot: { at: { x: 67, y: 136 }, radius: 14 }, text: () => ['From the side his hedge does not help him. Come close, fire, or press ', k('G'), ' to go in with grenades. Then take the farm. One team keeps him busy, the other goes around: that is most of what there is to know.'],
    done: () => false },
];

/** The lesson: one note at a time, and it moves on when the player has done what it says. */
export class Guide {
  readonly el = h('section.brief.paper.guide');
  private at = -1;
  private start: GuideState | null = null;
  private ringed: Element | null = null;
  private root: HTMLElement;

  private look: (at: Vec2) => void;

  constructor(root: HTMLElement, look: (at: Vec2) => void) {
    this.root = root;
    this.look = look;
  }
  get spot(): Step['spot'] | undefined {
    return STEPS[this.at]?.spot;
  }
  update(s: GuideState): void {
    const [bar, rifles] = s.view.own;
    if (!bar || !rifles) return;
    const step = STEPS[this.at];
    if (step && !step.done({ bar, rifles, ...s }, this.start!)) { this.ring(step.ring); return; }
    this.next(s, bar, rifles);
  }
  private next(s: GuideState, bar: TeamView, rifles: TeamView): void {
    if (this.at >= STEPS.length - 1) return;
    this.at++;
    this.start = { ...s, camera: { centre: { ...s.camera.centre }, width: s.camera.width } };
    const step = STEPS[this.at]!;
    this.el.replaceChildren(
      h('p.when', null, `${this.at + 1} of ${STEPS.length}`), h('h1.map-title', null, step.title), h('p.lesson-text', null, step.text({ bar, rifles })),
      ...(this.at < STEPS.length - 1 ? [h('button.link', { type: 'button', onclick: () => this.next(s, bar, rifles) }, 'Skip this step')] : []));
    this.el.classList.remove('fresh');
    void this.el.offsetWidth;
    this.el.classList.add('fresh');
    this.ring(step.ring);
    // The place it talks about must be in the picture.
    const { spot } = step;
    if (spot && (Math.abs(spot.at.x - s.camera.centre.x) > s.camera.width * 0.28 || Math.abs(spot.at.y - s.camera.centre.y) > s.camera.width * 0.2)) this.look({ x: spot.at.x - s.camera.width * 0.04, y: spot.at.y - s.camera.width * 0.06 });
  }
  private ring(selector: string | undefined): void {
    const el = selector ? this.root.querySelector(selector) : null;
    if (el === this.ringed) return;
    this.ringed?.classList.remove('ringed');
    el?.classList.add('ringed');
    this.ringed = el;
  }
  end(): void {
    this.ring(undefined);
  }
  /** What the lesson says when it is over. `hurt` = own men who were hit. */
  static closing(won: boolean, hurt: number): string {
    if (!won) return 'He could still shoot when your men came. Keep his head down first, with one team that does nothing else. Then go around with the other, never straight across.';
    if (hurt > 3) return `It is yours, but ${hurt} men were hit. Once more, with the BAR firing all the time and the rifles far out on the right, and most of them would still be standing.`;
    return 'One team kept him busy, and the other went around. That is most of what there is to know. Everything else is doing it on worse ground, against somebody who tries the same.';
  }
}
