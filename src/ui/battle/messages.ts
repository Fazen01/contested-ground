import type { BattleEvent, BattleMap, BattleScene, Order, Side, SideView, Vec2 } from '../../shared/index.ts';
import { h } from '../parts/dom.ts';
import { keyCap } from '../parts/keys.ts';
import { GUESS_WORDS } from '../parts/icons.ts';
import { blowOf, struckBy } from '../game/causes.ts';
import type { Blow } from '../game/causes.ts';
import { clock, nerveLine, other, standing, teamLabel, whyNerve } from '../game/words.ts';

/** What reaches the player: few and important, placed on the map where it happened. */
export interface Note { tick: number; at: Vec2; title: string; text: string; tone: 'own' | 'enemy' | 'loss' | 'plain'; weight: 1 | 2 | 3; key: string; team?: string;
  /** What they offer to do. */
  offer?: Order;
  /** With this man the whole team is out of the fight. */
  last?: boolean }

const SHOWN = 4;
const SECONDS = { 1: 4, 2: 7, 3: 11 } as const;
const NOBODY = 'Nobody of them is left';
/** An offer waits long enough to be read and thought about. */
const OFFER = 16;
/** The yes to an offer, in the word for what happens then. Whoever asks a question gets his answer. */
const yes = (o: Order, text: string): string => (/Grenades\?$/.test(text) ? 'Grenades' : o.type === 'support' ? 'Fire' : o.type !== 'team' ? 'Go ahead' : o.order === 'fallBack' ? 'Go back' : o.order === 'fire' ? 'Fire' : o.order === 'smoke' ? 'Smoke' : o.targetTeam ? 'Join them' : 'Go ahead');

/** What a team shouts, without its own name in front: the slip has it already. */
const spoken = (text: string, name: string): string => {
  const said = text.replace(/^.+ is hit\. (?=.+ takes over|.+ has the team now|We listen to )/, '');
  const rest = said.startsWith(`${name}: `) ? said.slice(name.length + 2) : said;
  return rest.charAt(0).toUpperCase() + rest.slice(1);
};
export class Messages {
  readonly layer = h('div.slips');
  readonly log = h('ol.log.scroll');
  readonly notes: Note[] = [];
  private live: { note: Note; el: HTMLElement; left: number; spot: number; first: boolean; names?: string[]; hit: number }[] = [];
  private last = new Map<string, number>();
  /** Where the slips were drawn last. */
  used: { x: number; y: number; w: number; h: number }[] = [];
  private met = false;
  /** Explosions and hits of the last moments, to say what struck a man. */
  private blows: Blow[] = [];
  private map: BattleMap;
  private side: Side;
  /** `team` = one of ours speaks. */
  private go: (at: Vec2, team?: string) => void;

  /** The offer the pointer rests on: the map shows what is meant. */
  peek: Order | null = null;
  /** The player agrees to what a team has offered. */
  private agree: (o: Order) => void;

  constructor(map: BattleMap, side: Side, go: (at: Vec2, team?: string) => void, agree: (o: Order) => void = () => {}) {
    this.agree = agree;
    this.map = map;
    this.side = side;
    this.go = go;
  }

  /** Turns events into notes. Returns the greatest weight among them. */
  read(events: BattleEvent[], view: SideView): 0 | 1 | 2 | 3 {
    let top: 0 | 1 | 2 | 3 = 0;
    const say = (n: Note, quietFor: number) => {
      const before = this.last.get(n.key);
      if (before !== undefined && n.tick - before < quietFor * 10) return;
      this.last.set(n.key, n.tick);
      this.add(n, view);
      if (n.weight > top) top = n.weight;
    };
    for (const e of events) { const b = blowOf(e); if (b) this.blows.push(b); }
    const latest = events.at(-1)?.tick ?? 0;
    this.blows = this.blows.filter((b) => latest - b.tick < 40);
    // A man who runs is announced by name. Then the general line about the team is not needed.
    const named = new Set(events.flatMap((e) => (e.type === 'shout' && e.text.endsWith(' runs') ? [e.team] : [])));
    const why = (team: string) => { const e = events.find((x) => x.type === 'nerve' && x.team === team && x.to === 'fleeing'); return e?.type === 'nerve' ? whyNerve(e.because) : ''; };
    for (const e of events) {
      const team = 'team' in e ? view.own.find((t) => t.id === e.team) : undefined;
      if (e.type === 'casualty' && e.side === this.side && team) {
        const man = team.soldiers.find((s) => s.id === e.soldier);
        const word = e.health === 'dead' ? 'killed' : e.health === 'down' ? 'badly hurt' : 'wounded';
        say({ tick: e.tick, at: e.at, title: teamLabel(team), text: `${man?.name ?? 'A man'} ${word}${this.cause(e.at, e.tick)}`, tone: 'loss', weight: e.health === 'wounded' ? 2 : 3, team: team.id, key: `loss-${e.soldier}`, ...(!team.vehicle && !team.soldiers.some(standing) ? { last: true } : {}) }, 1e9);
      } else if (e.type === 'nerve' && e.side === this.side && team && e.to !== 'steady') {
        if (e.to === 'fleeing' && named.has(e.team)) continue;
        say({ tick: e.tick, at: e.at, title: teamLabel(team), text: nerveLine(e.to, e.because), tone: 'loss', weight: e.to === 'shaken' ? 1 : 3, team: team.id, key: `nerve-${e.team}-${e.to}` }, 60);
      // What is said quietly lies on the map as a scrap out of the notebook (moments.ts), not as news.
      } else if (e.type === 'shout' && e.side === this.side && team && !e.quiet) {
        if (e.text.endsWith(' runs')) say({ tick: e.tick, at: e.at, title: teamLabel(team), text: `${e.text}${why(e.team)}`, tone: 'loss', weight: 3, team: team.id, key: `nerve-${e.team}-${e.text}` }, 60);
        // That the leader was hit is told by the line about the loss.
        else say({ tick: e.tick, at: e.at, title: teamLabel(team), text: spoken(e.text, team.name), tone: 'own', weight: e.offer && e.importance < 2 ? 2 : e.importance, team: team.id, key: `shout-${e.team}-${e.text}`, ...(e.offer ? { offer: e.offer } : {}) }, 30);
      } else if (e.type === 'contact' && e.side === this.side) {
        const c = view.contacts.find((x) => x.id === e.contact);
        if (!c || e.level === 'sound') {
          if (c) say({ tick: e.tick, at: c.at, title: GUESS_WORDS[c.guess], text: 'Heard somewhere here', tone: 'enemy', weight: 2, key: `c-${e.contact}-sound` }, 90);
          continue;
        }
        const text = e.level === 'suspected' ? 'Probably here' : e.level === 'seen' ? 'Seen here' : 'Clearly seen';
        say({ tick: e.tick, at: c.at, title: GUESS_WORDS[c.guess], text, tone: 'enemy', weight: e.level === 'identified' ? 3 : 2, key: `c-${e.contact}` }, 45);
      } else if (e.type === 'placeTaken') {
        const p = this.map.places.find((x) => x.id === e.place);
        // In the first seconds the rules only find out who has been there all along. That is no news.
        if (p && e.tick > 100) say({ tick: e.tick, at: p.at, title: p.name, text: e.by === this.side ? 'Taken' : 'Lost', tone: e.by === this.side ? 'own' : 'loss', weight: 3, key: `place-${e.place}-${e.by}` }, 20);
      } else if (e.type === 'vehicleHit') {
        const word = { bounce: 'Hit, and it bounced off', penetrate: 'Penetrated', track: 'Track broken', burn: 'Burning' }[e.result];
        const mine = view.own.find((t) => t.id === e.vehicle);
        say({ tick: e.tick, at: e.at, title: mine ? teamLabel(mine) : 'Enemy vehicle', text: word, tone: mine ? 'loss' : 'own', weight: e.result === 'bounce' ? 2 : 3, key: `${mine ? 'veh' : 'foe'}-${e.vehicle}-${e.result}` }, 8);
      } else if (e.type === 'withdrawal') {
        say({ tick: e.tick, at: e.at, title: e.side === this.side ? 'We are pulling out' : 'The enemy is pulling out', text: e.side === this.side ? 'Teams leave in turns' : 'They leave their positions', tone: 'plain', weight: 3, key: `wd-${e.side}` }, 1e9);
      } else if (e.type === 'truce' && e.by === other(this.side) && e.state === 'offered') {
        say({ tick: e.tick, at: e.at, title: 'White flag', text: 'They ask for a truce', tone: 'plain', weight: 3, key: 'truce' }, 60);
      }
    }
    return top;
  }

  private cause(at: Vec2, tick: number): string {
    const near = struckBy(this.blows, at, tick);
    return near ? ` ${near.by}` : '';
  }
  private add(n: Note, view: SideView): void {
    // Whoever has asked for something cannot be answered any more.
    if (n.last) for (const l of [...this.live]) if (l.note.offer && l.note.team === n.team) this.drop(l.el);
    this.notes.push(n);
    this.write(n, view);
    const kind = /^(loss|nerve|shout|veh)-/.exec(n.key)?.[1];
    const set = (l: (typeof this.live)[number], left: number) => { l.left = Math.max(l.left, left); };
    // One team, one slip: losses, nerve and what they shout are lines on it, each with its latest news.
    const own = kind && this.live.find((l) => !l.names && l.note.title === n.title && l.el.dataset['of'] === 'team');
    // An offer is a slip of its own, because it has an answer on it. Small talk makes room for it.
    if (own && n.offer) { if (own.note.weight < 3) this.drop(own.el); } else if (own) {
      if (kind === 'loss') own.hit++;
      const text = n.last ? NOBODY : kind === 'loss' && own.hit > 1 ? `${own.hit} men hit` : n.text;
      // What they shouted before is over now.
      if (n.last) for (const old of own.el.querySelectorAll('[data-line=shout], [data-line=nerve]')) old.remove();
      const line = own.el.querySelector<HTMLElement>(`[data-line=${kind}]`);
      if (line) line.textContent = text;
      // What happened to the tank comes first, then its men. Whoever takes over comes after the one who was hit, also when the shout was quicker than the news.
      else if (kind === 'loss' || kind === 'veh') (kind === 'loss' ? own.el.querySelector('[data-line=veh]') ?? own.el.querySelector('b')! : own.el.querySelector('b')!).after(h('span', { 'data-line': kind }, text));
      else own.el.insertBefore(h('span', { 'data-line': kind }, text), own.el.querySelector('.answers'));
      if (n.tone === 'loss') own.el.dataset['tone'] = 'loss';
      if (n.weight > own.note.weight) { own.note = { ...own.note, weight: n.weight }; own.el.dataset['weight'] = String(n.weight); }
      set(own, SECONDS[n.weight]);
      return;
    }
    // Several teams shouting the same are one slip with their names on it.
    const chorus = kind === 'shout' && !n.offer ? this.live.find((l) => l.note.key.startsWith('shout-') && l.note.text === n.text && l.el.childElementCount === 2 && n.tick - l.note.tick < 200) : undefined;
    if (chorus) {
      chorus.names ??= [chorus.note.title];
      if (!chorus.names.includes(n.title)) chorus.names.push(n.title);
      set(chorus, SECONDS[n.weight]);
      chorus.el.querySelector('b')!.textContent = chorus.names.length > 3 ? `${chorus.names.length} teams` : chorus.names.join(', ');
      return;
    }
    const { offer } = n;
    const el: HTMLElement = h(offer ? 'div.slip.offer' : 'button.slip', { type: offer ? undefined : 'button', 'data-tone': n.tone, 'data-of': kind ? 'team' : 'place', 'data-weight': String(n.weight), onpointerenter: offer && (() => { this.peek = offer; }), onpointerleave: offer && (() => { this.peek = null; }), onclick: () => { this.go(n.at, n.team); this.drop(el); } }, h('b', null, n.title), h('span', { 'data-line': kind ?? 'news' }, n.text), n.last ? h('span', null, NOBODY) : null);
    this.layer.append(el);
    if (offer) {
      const answer = (o: Order) => (e: Event) => { e.stopPropagation(); this.drop(el); this.agree(o); };
      // Whoever asks if he may go back needs a no as well: that somebody has thought of them holds them for a while (src/sim/plea.ts).
      const stay = offer.type === 'team' && offer.order === 'fallBack' ? h('button.no', { type: 'button', onclick: answer({ type: 'team', teams: offer.teams, order: 'hold' }) }, 'You stay') : null;
      el.append(h('div.answers', null, h('button.yes', { type: 'button', onclick: answer(offer) }, yes(offer, n.text), keyCap('Y')), stay));
    }
    this.live.push({ note: n, el, left: offer ? OFFER : SECONDS[n.weight], spot: 0, first: n.key.startsWith('c-') && !this.met, hit: kind === 'loss' ? 1 : 0 });
    if (n.key.startsWith('c-')) this.met = true;
    if (this.live.length > SHOWN) {
      // An enemy has his marker on the map anyway, so his slip gives way first, also when it is the newest. A question waits for its answer.
      const worth = (l: (typeof this.live)[number]) => (l.note.key.startsWith('c-') ? 0 : l.note.offer ? 4 : l.note.weight);
      const weakest = this.live.reduce((a, b) => (worth(b) < worth(a) ? b : a));
      this.drop(weakest.el);
    }
  }
  private write(n: Note, view: SideView): void {
    // The same news twice in a row is one line with a number.
    const top = this.log.firstElementChild as HTMLElement | null;
    const text = n.last ? `${n.text}. ${NOBODY}` : n.text;
    const same = `${clock(view.hour)}|${n.title}|${text}`;
    if (top?.dataset['same'] === same) {
      const many = Number(top.dataset['n'] ?? 1) + 1;
      top.dataset['n'] = String(many);
      const mark = top.querySelector('i') ?? top.querySelector('button')!.appendChild(h('i'));
      mark.textContent = ` ×${many}`;
      return;
    }
    this.log.prepend(h('li', { 'data-tone': n.tone, 'data-same': same }, h('time', null, clock(view.hour)), h('button', { type: 'button', onclick: () => this.go(n.at, n.team) }, h('b', null, n.title), ' ', text)));
    while (this.log.children.length > 60) this.log.lastElementChild!.remove();
  }
  /** Yes to what was offered last. */
  accept(): boolean {
    const last = this.live.findLast((l) => l.note.offer);
    last?.el.querySelector<HTMLElement>('.yes')?.click();
    return Boolean(last);
  }
  /** Somebody has an order now. What was offered for the same team or the same battery is settled. */
  settled(by: Order): void {
    const same = (o: Order) => (o.type === 'team' && by.type === 'team' ? o.teams.some((t) => by.teams.includes(t)) : o.type === 'support' && by.type === 'support' && o.asset === by.asset);
    for (const l of this.live) if (l.note.offer && same(l.note.offer)) this.drop(l.el);
  }
  /** It is over: what was said in the fight fades away. */
  fade(): void {
    for (const l of this.live) l.left = Math.min(l.left, 1);
  }
  private drop(el: HTMLElement): void {
    if (this.live.some((l) => l.el === el && l.note.offer === this.peek)) this.peek = null;
    this.live = this.live.filter((l) => l.el !== el);
    el.remove();
  }

  /** Keeps the slips beside their place, and inside the free part of the screen. */
  frame(scene: BattleScene, dt: number, free: { left: number; top: number; right: number; bottom: number }, tags: { x: number; y: number; w: number; h: number }[] = [], panels: { left: number; top: number; right: number; bottom: number }[] = [], ping: (at: Vec2) => void = () => undefined): void {
    const used: { x: number; y: number; w: number; h: number }[] = this.used = [];
    for (const l of [...this.live]) {
      l.left -= dt;
      if (l.left <= 0) { this.drop(l.el); continue; }
      const p = scene.toScreen(l.note.at);
      const w = l.el.offsetWidth;
      const hgt = l.el.offsetHeight;
      const off = p.x < free.left || p.x > free.right || p.y < free.top || p.y > free.bottom || panels.some((b) => p.x > b.left && p.x < b.right && p.y > b.top && p.y < b.bottom);
      // An enemy in the picture already has his marker. A pulse around it says enough, only the first one gets a slip.
      if (l.note.key.startsWith('c-') && !off && !l.first) {
        ping(l.note.at);
        this.drop(l.el);
        continue;
      }
      // Small news is worth a look when it happens before one's eyes. Otherwise it stands in the reports.
      const away = off && l.note.weight === 1;
      l.el.style.visibility = away ? 'hidden' : '';
      if (away) continue;
      // The first corner around the place that hides neither a team nor another slip.
      const fit = ([px, py]: readonly [number, number]) => {
        let x = Math.max(free.left + 6, Math.min(px, free.right - w - 6));
        let y = Math.max(free.top + 6, Math.min(py, free.bottom - hgt - 6));
        // The page of the team lies on top, so a slip goes beside it.
        for (const b of panels) if (x < b.right + 6 && x + w > b.left - 6 && y < b.bottom + 6 && y + hgt > b.top - 6) { if (b.right + w + 12 < free.right) x = b.right + 8; else y = b.top - hgt - 8; }
        const over = (q: { x: number; y: number; w: number; h: number }) => x < q.x + q.w && x + w > q.x && y < q.y + q.h && y + hgt > q.y;
        const cost = used.filter(over).length * 10 + tags.filter((t) => over({ x: t.x - 24, y: t.y - 20, w: t.w + 48, h: t.h + 34 })).length;
        return { x, y, cost };
      };
      const spots = ([[p.x + 22, p.y - hgt - 34], [p.x - w - 22, p.y - hgt - 34], [p.x + 26, p.y + 26], [p.x - w - 26, p.y + 26], [p.x - w / 2, p.y - hgt - 84], [p.x - w / 2, p.y + 62],
        // Further away, when many stand close together: a team that cannot be seen is worse than a slip that is not beside its team.
        [p.x + 74, p.y - hgt / 2], [p.x - w - 74, p.y - hgt / 2], [p.x + 22, p.y - hgt - 112], [p.x - w - 22, p.y - hgt - 112], [p.x + 26, p.y + 92], [p.x - w - 26, p.y + 92], [p.x + 150, p.y - hgt / 2], [p.x - w - 150, p.y - hgt / 2], [p.x - w / 2, p.y - hgt - 170], [p.x - w / 2, p.y + 140]] as const).map(fit);
      const before = spots[l.spot];
      // Stay where it is as long as that works, so that nothing jumps about.
      if (!before || before.cost > 0) l.spot = spots.reduce((best, s, i) => (s.cost < spots[best]!.cost ? i : best), 0);
      const { x } = spots[l.spot]!;
      let { y } = spots[l.spot]!;
      // Two slips on one place: the later one goes below, or above when the staff map or the lower edge is in the way.
      const taken = (yy: number) => used.filter((u) => x < u.x + u.w && x + w > u.x && yy < u.y + u.h && yy + hgt > u.y);
      const blocked = (yy: number) => yy + hgt > free.bottom || panels.some((b) => x < b.right + 6 && x + w > b.left - 6 && yy < b.bottom && yy + hgt > b.top - 6);
      if (taken(y).length) {
        let down = y;
        for (let k = 0; k < 5 && taken(down).length; k++) down = Math.max(...taken(down).map((u) => u.y + u.h)) + 4;
        let up = y;
        for (let k = 0; k < 5 && taken(up).length; k++) up = Math.min(...taken(up).map((u) => u.y)) - hgt - 4;
        y = blocked(down) && up > free.top ? up : down;
      }
      used.push({ x, y, w, h: hgt });
      l.el.classList.toggle('off', off);
      l.el.style.setProperty('--turn', `${Math.atan2(p.y - (y + hgt / 2), p.x - (x + w / 2))}rad`);
      l.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      l.el.style.opacity = String(Math.min(1, l.left));
    }
  }
}
