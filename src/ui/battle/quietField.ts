import type { BattleResult, BattleScene, ForceSetup, Side, SideView, SoldierRecord, SoldierView, TeamRecord } from '../../shared/index.ts';
import { sim } from '../../sim/index.ts';
import { ROLE_NAME, shortRank, weaponName } from '../game/words.ts';
import { h, setVar } from '../parts/dom.ts';

/**
 * The minutes after a battle. The panels are gone, birds and wind come back, the men get up, and one can walk over the field as long as one likes (`Battle.after` in the rules).
 * Whoever rests on a man reads who he is, on both sides. A click on one of ours opens his page.
 */
export interface Lying { man: SoldierRecord; team: TeamRecord; own: boolean }

/** How it ended, in a strip at the lower edge. The map above it stays free. */
export function endingStrip(o: { when: string; title: string; text: string; closing: string | null; walks: { label: string; go: () => void }[]; done: () => void }): HTMLElement {
  return h('section.brief.paper.ending', null,
    h('header', null, h('p.when', null, o.when), h('h1.map-title', null, o.title)),
    h('div', null, h('p', null, o.text), o.closing ? h('p.lesson-text', null, o.closing) : h('p.small.quiet', null, 'Walk over the field as long as you like. Rest on a man to see who he is.'),
      o.walks.length ? h('p.walks', null, o.walks.map((w) => h('button.link', { type: 'button', onclick: w.go }, w.label))) : null),
    h('button.btn.main.big', { type: 'button', onclick: o.done }, 'Count the men'));
}

const FATE = (s: SoldierView): string => (s.health === 'dead' ? 'Killed' : s.nerve === 'surrendered' ? 'Taken prisoner' : s.health === 'down' ? 'Badly wounded' : s.health === 'wounded' ? 'Lightly wounded' : '');

export class Passer {
  readonly el = h('aside.who-lies.paper', { hidden: true });
  /** Who is under the pointer. */
  under: Lying | null = null;
  /** Somebody the strip has led to: his words are shown without the pointer, until it moves. */
  led: string | null = null;
  private shown = '';
  private men = new Map<string, Lying & { deed: string }>();
  private player: Side;

  constructor(player: Side, result: BattleResult, forces: Record<Side, ForceSetup>) {
    this.player = player;
    for (const side of ['allied', 'axis'] as const) {
      const before = new Map([...forces[side].teams, ...forces[side].reserves.flatMap((r) => r.teams)].flatMap((t) => t.soldiers).map((m) => [m.id, m.deeds?.length ?? 0]));
      for (const team of result.teams[side]) for (const man of team.soldiers) {
        const deed = (man.deeds ?? []).slice(before.get(man.id) ?? 0).sort((a, b) => b.weight - a.weight)[0];
        // The other side is known by its names only.
        this.men.set(side === player ? man.id : `${side} ${man.name}`, { man, team, own: side === player, deed: deed ? `${deed.text.charAt(0).toUpperCase()}${deed.text.slice(1).replace(/\.$/, '')}.` : '' });
      }
    }
  }
  /** `at` = the pointer, null when it is somewhere else. */
  frame(scene: BattleScene, view: SideView, at: { x: number; y: number } | null, width: number): void {
    const reach = Math.max(17, (width / scene.camera.width) * 1.3);
    let best: { s: SoldierView; who: Lying & { deed: string }; d: number; p: { x: number; y: number } } | null = null;
    if (at || this.led) {
      const look = (s: SoldierView, key: string) => {
        const p = scene.toScreen(s.at, s.lift);
        const d = this.led ? (key === this.led ? 0 : Infinity) : Math.hypot(p.x - at!.x, p.y - at!.y);
        const who = d < reach && d < (best?.d ?? Infinity) ? this.men.get(key) : undefined;
        if (who) best = { s, who, d, p };
      };
      for (const t of view.own) for (const s of t.soldiers) look(s, s.id);
      const foe = this.player === 'allied' ? 'axis' : 'allied';
      for (const c of view.contacts) for (const s of c.team?.soldiers ?? []) look(s, `${foe} ${s.name}`);
    }
    const now = best as { s: SoldierView; who: Lying & { deed: string }; p: { x: number; y: number } } | null;
    this.under = now?.who ?? null;
    if (!now) { if (!this.el.hidden) this.el.hidden = true; this.shown = ''; return; }
    const { s, who } = now;
    const { man } = who;
    const fate = FATE(s);
    const key = `${man.id} ${fate}`;
    if (key !== this.shown) {
      this.shown = key;
      this.el.dataset['side'] = who.own ? 'own' : 'foe';
      this.el.replaceChildren(h('h3', null, `${shortRank(man.rank)} ${man.name}`),
        h('p', null, `${man.age}, from ${man.home}. ${ROLE_NAME[s.role]}, ${weaponName(s.weapon)}.`),
        ...(fate ? [h('p.fate-word', { 'data-dead': s.health === 'dead' ? '' : undefined }, `${fate}.`)] : []),
        ...(who.deed ? [h('p.hand', null, who.deed)] : []),
        ...(who.own ? [] : [h('p.small.quiet', null, sim.templates[who.team.template]?.name ?? '')]));
      this.el.hidden = false;
    }
    const { offsetWidth: w, offsetHeight: tall } = this.el;
    const x = now.p.x + 22 + w > innerWidth - 12 ? now.p.x - w - 22 : now.p.x + 22;
    const y = Math.max(12, Math.min(innerHeight - tall - 12, now.p.y - 20));
    setVar(this.el, '--x', `${Math.round(x)}px`);
    setVar(this.el, '--y', `${Math.round(y)}px`);
  }
}
