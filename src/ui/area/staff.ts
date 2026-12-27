import { audio } from '../../audio/index.ts';
import { saveSettings, settings } from '../game/settings.ts';
import { h } from '../parts/dom.ts';

/** What the staff officer looks at whenever the page is drawn again. */
export interface Desk {
  /** Groups with a new order, and own groups that could get one. */
  given: number;
  free: number;
  /** Places that will be attacked, whether shells are meant for them, and whether somebody beside could still help. */
  attacks: { name: string; shells: boolean; helper: string | null }[];
  /** Batteries that could fire and have no target. */
  guns: number;
  /** A campaign about a way out, with the yellow line. */
  chain: boolean;
  /** The group that is worst off. */
  hungry: string | null;
  worn: string | null;
  phase: string;
}
interface Note { id: string; when: (d: Desk) => boolean; done: (d: Desk) => boolean; say: (d: Desk) => string }

/** The first that fits is said. Each comes once, ever, and goes away by itself when it has been done. */
export const STAFF_NOTES: Note[] = [
  { id: 'area-orders', when: (d) => d.free > 0 && d.given === 0, done: (d) => d.given > 0,
    say: (d) => `Every battlegroup does one thing in half a day. Choose one of ours, and what it can do stands on the right. Or click the ground where it shall go. ${d.chain ? 'The yellow line is the way out. It is barred wherever a place on it is in the wrong hands.' : 'The places underlined in yellow are the ones that count.'}` },
  { id: 'area-shells', when: (d) => d.guns > 0 && d.attacks.some((a) => !a.shells), done: (d) => d.attacks.every((a) => a.shells),
    say: (d) => `There will be a fight for ${d.attacks.find((a) => !a.shells)!.name}. Choose guns under "On call", then click the place. They are yours when the battle begins.` },
  { id: 'area-help', when: (d) => d.attacks.some((a) => a.helper), done: (d) => d.attacks.every((a) => !a.helper),
    say: (d) => { const a = d.attacks.find((x) => x.helper)!; return `One company against men who have dug in is thin. ${a.helper} stands beside it and could lend its teams for ${a.name}: "Support a neighbour".`; } },
  { id: 'area-hungry', when: (d) => d.hungry !== null, done: (d) => d.hungry === null,
    say: (d) => `${d.hungry} has little left to shoot with. Let it rest where the road to the rear is open. The blue line on the map is the way its supplies come.` },
  { id: 'area-worn', when: (d) => d.worn !== null, done: (d) => d.worn === null,
    say: (d) => `${d.worn} has lost too many men. Let a fresh company relieve it. Replacements come while they rest, and they need old hands beside them.` },
  { id: 'area-end', when: (d) => d.given > 0, done: () => false,
    say: (d) => `Whoever has no new order goes on with what he does. When you are content, end the ${d.phase} at the bottom left. Then both sides move at the same time.` },
];
export const nextNote = (d: Desk, told: string[]): Note | undefined => STAFF_NOTES.find((n) => !told.includes(n.id) && n.when(d));

/** A small slip on the area map for players who are new. The same switch as for the sergeant's notes turns it off. */
export class StaffOfficer {
  readonly el = h('aside.staff-note.paper', { hidden: true, role: 'status' });
  private now: Note | null = null;
  look(d: Desk): void {
    if (this.now?.done(d)) this.put();
    if (this.now || !settings.advice) return;
    const next = nextNote(d, settings.told);
    if (!next) return;
    this.now = next;
    settings.told = [...settings.told, next.id];
    saveSettings();
    this.el.replaceChildren(h('p.hand', null, 'A word from the staff'), h('p', null, next.say(d)),
      h('div', null, h('button.link', { type: 'button', onclick: () => { audio.ui('click'); this.put(); this.look(d); } }, 'Understood'),
        h('button.link.quiet', { type: 'button', onclick: () => { settings.advice = false; saveSettings(); audio.ui('click'); this.put(); } }, 'No more notes')));
    this.el.hidden = false;
  }
  private put(): void {
    this.now = null;
    this.el.hidden = true;
  }
}
