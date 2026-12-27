import type { BattleEvent, BattleMap, BattleScene, Order, Side, SideView, Vec2 } from '../../shared/index.ts';
import { dist } from '../../shared/index.ts';
import { h } from '../parts/dom.ts';
import { keyCap } from '../parts/keys.ts';
import { GUESS_WORDS } from '../parts/icons.ts';
import { settings } from '../game/settings.ts';
import { blowOf, struckBy } from '../game/causes.ts';
import type { Blow } from '../game/causes.ts';
import { ROUTINE, TOUCHES, apartBy, brief, leadTo, lossWords, seatsAround } from './slips.ts';
import type { Box, Free, Losses } from './slips.ts';
import { clock, nerveLine, other, standing, teamLabel, whyNerve } from '../game/words.ts';

/** What reaches the player: few and important, placed on the map where it happened. */
export interface Note { tick: number; at: Vec2; title: string; text: string; tone: 'own' | 'enemy' | 'loss' | 'plain'; weight: 1 | 2 | 3; key: string; team?: string;
  /** What they offer to do. */
  offer?: Order;
  /** With this man the whole team is out of the fight. */
  last?: boolean;
  /** What stands in the one line, when it is not simply the beginning of the text. */
  short?: string;
  /** Dead or only hit, and by which kind of shells. */
  loss?: { killed: boolean; fire?: string } }

interface Slip {
  note: Note; el: HTMLElement; left: number; age: number;
  /** The teams it speaks about. More than one under the same shells, or when several shout the same. */
  teams: string[]; names: string[]; losses: Losses; fire: string | undefined;
  /** The first of them who was hit. */
  one?: string | undefined;
  /** Everything that was said, one line for each kind of news. */
  lines: Map<string, string>;
  /** Where it lies, seen from its team, so that nothing jumps about. */
  seat: number; still: boolean;
}

/** Decided by the player: never more than two slips over a fight. */
const SHOWN = 2;
const SECONDS = { 1: 4, 2: 5, 3: 8 } as const;
/** Ticks between two ideas of the teams. */
const PATIENCE = 900;
/** Nothing takes the place of a slip that has only just come. */
const READ = 2.5;
const NOBODY = 'Nobody of them is left';
/** Whoever is hit by the same shells: in so many seconds, and so far from each other. */
const SAME_FIRE = { seconds: 45, metres: 110 };
const FIRE: Record<string, string> = { Mortars: 'Mortar fire', Shells: 'Shell fire' };
/** An offer waits long enough to be read and thought about. */
const OFFER = 16;
/** The yes to an offer, in the word for what happens then. Whoever asks a question gets his answer. */
const yes = (o: Order, text: string): string => (/Grenades\?$/.test(text) ? 'Grenades' : o.type === 'support' ? 'Fire' : o.type !== 'team' ? 'Go ahead' : o.order === 'fallBack' ? 'Go back' : o.order === 'fire' ? 'Fire' : o.order === 'smoke' ? 'Smoke' : o.targetTeam ? 'Join them' : 'Go ahead');

/** The player can have fewer slips, or none. */
const wanted = (n: Note): boolean => settings.notes === 'all' || (settings.notes === 'asked' && Boolean(n.offer));

/** What a team shouts, without its own name in front: the slip has it already. */
const spoken = (text: string, name: string): string => {
  const said = text.replace(/^.+ is hit\. (?=.+ takes over|.+ has the team now|We listen to )/, '');
  const rest = said.startsWith(`${name}: `) ? said.slice(name.length + 2) : said;
  return rest.charAt(0).toUpperCase() + rest.slice(1);
};
const middle = (all: Note[]): Vec2 => ({ x: all.reduce((n, q) => n + q.at.x, 0) / all.length, y: all.reduce((n, q) => n + q.at.y, 0) / all.length });

export class Messages {
  readonly layer = h('div.slips');
  readonly log = h('ol.log.scroll');
  readonly notes: Note[] = [];
  private live: Slip[] = [];
  /** Enemies who have just been found: a pulse around their sign says enough. */
  private found: Vec2[] = [];
  private last = new Map<string, number>();
  /** Where the slips were drawn last. */
  used: Box[] = [];
  /** Lines from slips that do not touch their team to the team (marks.ts draws them). */
  leads: { from: Vec2; to: Vec2; loss: boolean }[] = [];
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
        const by = struckBy(this.blows, e.at, e.tick);
        say({ tick: e.tick, at: e.at, title: teamLabel(team), text: `${man?.name ?? 'A man'} ${word}${by ? ` ${by.by}` : ''}`, short: `${man?.name ?? 'A man'} ${word}`, loss: { killed: e.health === 'dead', ...(by && FIRE[by.group] ? { fire: FIRE[by.group]! } : {}) }, tone: 'loss', weight: e.health === 'wounded' ? 2 : 3, team: team.id, key: `loss-${e.soldier}`, ...(!team.vehicle && !team.soldiers.some(standing) ? { last: true } : {}) }, 1e9);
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

  private add(n: Note, view: SideView): void {
    this.notes.push(n);
    this.write(n, view);
    if (n.key.startsWith('c-') && this.met) { this.found.push(n.at); return; }
    const kind = /^(loss|nerve|shout|veh)-/.exec(n.key)?.[1] ?? 'news';
    const { team, offer } = n;
    let mine = team ? this.live.find((l) => l.teams.length === 1 && l.teams[0] === team) : undefined;
    // Whoever has asked for something cannot be answered any more.
    if (n.last && mine?.note.offer) { this.drop(mine.el); mine = undefined; }
    // The reports have it already. An enemy who has just been found still gets the pulse around his sign.
    if (!wanted(n)) { if (n.key.startsWith('c-')) this.found.push(n.at); return; }
    // One team, one slip. As long as it asks something, that stands there and nothing else.
    if (mine && offer) { this.drop(mine.el); mine = undefined; }
    const asking = Boolean(mine?.note.offer);
    if (asking) mine = undefined;
    // Under the same shells: one slip for all of them, also for those who had found no room for a slip of their own.
    const fire = n.loss?.fire;
    if (fire) {
      this.shelled = [...this.shelled.filter((q) => n.tick - q.tick < SAME_FIRE.seconds * 10), n];
      const all = this.shelled.filter((q) => q.loss!.fire === fire && dist(q.at, n.at) < SAME_FIRE.metres);
      const teams = [...new Set(all.map((q) => q.team!))];
      const same = this.live.find((l) => l.fire === fire && l.teams.length > 1);
      if (same) {
        if (team && !same.teams.includes(team)) { same.teams.push(team); same.names.push(n.title); }
        if (mine) this.drop(mine.el);
        this.count(same, n);
        same.note = { ...same.note, at: middle(all) };
        this.paint(same);
        return;
      }
      if (teams.length > 1) {
        for (const l of [...this.live]) if (l.teams.length === 1 && teams.includes(l.teams[0]!) && !l.note.offer) this.drop(l.el);
        const slip = this.open({ ...n, title: fire, weight: 3, at: middle(all), team: undefined, last: undefined }, teams, teams.map((t) => all.find((q) => q.team === t)!.title));
        if (slip) { slip.fire = fire; for (const q of all) this.count(slip, q); this.paint(slip); }
        return;
      }
    }
    if (asking || (team && !offer && this.live.some((l) => l.teams.length > 1 && l.fire && l.teams.includes(team)))) return;
    if (mine) {
      if (n.loss) this.count(mine, n);
      else mine.lines.set(kind, n.text);
      if (n.weight >= mine.note.weight || n.loss) mine.note = { ...mine.note, weight: n.weight > mine.note.weight ? n.weight : mine.note.weight, tone: n.tone === 'loss' ? 'loss' : mine.note.tone, text: n.text, short: n.short, last: mine.note.last || n.last, loss: n.loss ?? mine.note.loss };
      mine.left = Math.max(mine.left, SECONDS[n.weight]);
      this.paint(mine);
      return;
    }
    // Several teams shouting the same are one slip as well.
    const chorus = kind === 'shout' && !offer ? this.live.find((l) => !l.note.offer && l.note.key.startsWith('shout-') && l.note.text === n.text && n.tick - l.note.tick < 200) : undefined;
    if (chorus && team) {
      if (!chorus.teams.includes(team)) { chorus.teams.push(team); chorus.names.push(n.title); }
      this.paint(chorus);
      return;
    }
    // Small talk stands in the reports, and so does a man who has lost his nerve for a moment: his sign shows it.
    if (n.weight === 1 || n.key.endsWith('-frozen') || (kind === 'shout' && !offer && ROUTINE.test(n.text))) return;
    // Ordinary news comes one at a time, never beside a question, and a man who is hit goes before what somebody shouts.
    if (n.weight === 2 && !offer) {
      const plain = this.live.find((l) => l.note.weight < 3 && !l.note.offer);
      if (!n.loss && this.live.some((l) => l.note.offer)) return;
      if (plain && (!n.loss || plain.losses.killed + plain.losses.hit)) return;
      if (plain) this.drop(plain.el);
    }
    const slip = this.open(n, team ? [team] : [], [n.title]);
    if (!slip) return;
    slip.fire = fire;
    if (n.loss) this.count(slip, n); else slip.lines.set(kind, n.text);
    this.paint(slip);
    if (n.key.startsWith('c-')) this.met = true;
  }
  /** When somebody asked for something the last time. */
  private asked = -1e9;
  /** Those of ours whom shells have hit lately. */
  private shelled: Note[] = [];
  /** What goes first: a question, then what happened to several teams at once, then the dead and the badly hurt, then the rest by its weight. */
  private worth(n: Note, teams: number): number {
    return n.offer ? 9 : teams > 1 && n.loss ? 6 : n.weight + (n.loss ? 1.5 : 0);
  }
  /** Room for one more, if it is worth more than what is there. */
  private open(n: Note, teams: string[], names: string[]): Slip | null {
    const { offer } = n;
    const worth = this.worth(n, teams.length);
    // An idea can wait, a question about life and death cannot.
    if (offer && n.weight < 3 && n.tick - this.asked < PATIENCE) return null;
    if (offer) this.asked = n.tick;
    // One question at a time, or nobody knows what he has said yes to.
    const asked = offer ? this.live.find((l) => l.note.offer) : undefined;
    if (asked) { if (asked.note.weight > n.weight) return null; this.drop(asked.el); }
    if (this.live.length >= SHOWN) {
      const of = (l: Slip) => this.worth(l.note, l.teams.length);
      const weakest = this.live.reduce((a, b) => (of(b) < of(a) || (of(b) === of(a) && b.age > a.age) ? b : a));
      if (of(weakest) > worth || (of(weakest) === worth && weakest.age < READ)) return null;
      this.drop(weakest.el);
    }
    const el: HTMLElement = h(offer ? 'div.slip.offer' : 'button.slip', { type: offer ? undefined : 'button',
      onpointerenter: () => { slip.still = true; this.peek = offer ?? null; }, onpointerleave: () => { slip.still = false; this.peek = null; }, onclick: () => { this.go(slip.note.at, slip.note.team); this.drop(el); } });
    const slip: Slip = { note: n, el, left: offer ? OFFER : SECONDS[n.weight], age: 0, teams: [...teams], names: [...names], losses: { killed: 0, hit: 0 }, fire: undefined, lines: new Map(), seat: -1, still: false };
    this.layer.append(el);
    this.live.push(slip);
    return slip;
  }
  /** One more of ours who was hit. */
  private count(l: Slip, n: Note): void {
    if (n.loss!.killed) l.losses.killed++; else l.losses.hit++;
    l.one ??= n.short;
    l.lines.set(n.key, n.last ? `${n.text}. ${NOBODY}` : n.text);
    if (n.last) l.lines.delete('shout');
    l.left = Math.max(l.left, SECONDS[3]);
  }
  /** One short line, and what else there is for whoever rests the pointer on it. */
  private paint(l: Slip): void {
    const { note: n, el } = l;
    const { offer } = n;
    const all = l.losses.killed + l.losses.hit;
    // What happened to the tank comes first, then its men, then what they say.
    const line = l.fire && l.teams.length > 1 ? lossWords(l.losses) : l.lines.get('veh') ?? (n.last ? NOBODY : all > 1 ? lossWords(l.losses) : all ? l.one! : n.short ?? brief(n.text));
    const title = l.fire && l.teams.length > 1 ? n.title : l.names.length > 2 ? `${l.names.length} teams` : l.names.join(', ');
    const more = [...(l.teams.length > 1 ? [l.names.join(', ')] : []), ...l.lines.values()].filter((t) => t !== line);
    el.dataset['tone'] = n.tone;
    el.dataset['of'] = l.teams.length ? 'team' : 'place';
    const answer = (o: Order) => (e: Event) => { e.stopPropagation(); this.drop(el); this.agree(o); };
    // Whoever asks if he may go back needs a no as well: that somebody has thought of them holds them for a while (src/sim/plea.ts).
    const stay = offer?.type === 'team' && offer.order === 'fallBack' ? h('button.no', { type: 'button', onclick: answer({ type: 'team', teams: offer.teams, order: 'hold' }) }, 'You stay') : null;
    el.replaceChildren(h('p', null, h('b', null, title), ' ', line), ...(more.length ? [h('div.rest', null, more.slice(0, 6).map((t) => h('span', null, t)))] : []),
      ...(offer ? [h('div.answers', null, h('button.yes', { type: 'button', onclick: answer(offer) }, yes(offer, n.text), keyCap('Y')), stay)] : []));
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
  /** Yes to what was offered. */
  accept(): boolean {
    const asked = this.live.find((l) => l.note.offer);
    asked?.el.querySelector<HTMLElement>('.yes')?.click();
    return Boolean(asked);
  }
  /** Somebody has an order now. What was offered for the same team or the same battery is settled. */
  settled(by: Order): void {
    const same = (o: Order) => (o.type === 'team' && by.type === 'team' ? o.teams.some((t) => by.teams.includes(t)) : o.type === 'support' && by.type === 'support' && o.asset === by.asset);
    for (const l of [...this.live]) if (l.note.offer && same(l.note.offer)) this.drop(l.el);
  }
  /** It is over: what was said in the fight fades away. */
  fade(): void {
    for (const l of this.live) l.left = Math.min(l.left, 1);
  }
  private drop(el: HTMLElement): void {
    if (this.live.some((l) => l.el === el && l.still)) this.peek = null;
    this.live = this.live.filter((l) => l.el !== el);
    el.remove();
  }

  /** Keeps each slip beside the sign of its team, inside the free part of the screen. `tags` = the signs on the map, `panels` = what lies over it. */
  frame(scene: BattleScene, dt: number, free: Free, tags: (Box & { id: string })[] = [], panels: Free[] = [], ping: (at: Vec2) => void = () => undefined): void {
    const used: Box[] = (this.used = []);
    this.leads = [];
    const outside = (p: Vec2) => p.x < free.left || p.x > free.right || p.y < free.top || p.y > free.bottom || panels.some((b) => p.x > b.left && p.x < b.right && p.y > b.top && p.y < b.bottom);
    for (const at of this.found.splice(0)) if (!outside(scene.toScreen(at))) ping(at);
    const papers = panels.map((b) => ({ x: b.left, y: b.top, w: b.right - b.left, h: b.bottom - b.top }));
    for (const l of [...this.live].sort((a, b) => Number(Boolean(b.note.offer)) - Number(Boolean(a.note.offer)))) {
      if (!wanted(l.note)) { this.drop(l.el); continue; }
      l.age += dt;
      // Nobody takes away what is being read.
      if (!l.still && (l.left -= dt) <= 0) { this.drop(l.el); continue; }
      const [w, tall] = [l.el.offsetWidth, l.el.offsetHeight];
      const sign = l.teams.length === 1 ? tags.find((t) => t.id === l.teams[0]) : undefined;
      const p = sign ? { x: sign.x + sign.w / 2, y: sign.y + sign.h / 2 } : scene.toScreen(l.note.at);
      const off = outside(p);
      const mine = sign ?? { x: p.x - 12, y: p.y - 12, w: 24, h: 24 };
      if (!l.still || l.seat < 0) {
        const seats = seatsAround(mine, w, tall, free, tags.filter((t) => t !== sign), [...used, ...papers]);
        // Stay on the same side as long as that works, so that nothing jumps about.
        const before = seats[l.seat];
        if (!before || before.cost > 11) l.seat = seats.reduce((best, s, i) => (s.cost < seats[best]!.cost ? i : best), 0);
        const { x, y } = seats[l.seat]!;
        l.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
        l.el.dataset['x'] = String(x);
        l.el.dataset['y'] = String(y);
      }
      const box = { x: Number(l.el.dataset['x']), y: Number(l.el.dataset['y']), w, h: tall };
      // Unfolded under the pointer it may need more room than there is below.
      l.el.style.marginTop = l.still && box.y + tall > free.bottom ? `${free.bottom - box.y - tall}px` : '';
      used.push(box);
      l.el.classList.toggle('off', off);
      l.el.style.setProperty('--turn', `${Math.atan2(p.y - (box.y + tall / 2), p.x - (box.x + w / 2))}rad`);
      l.el.style.opacity = String(Math.min(1, l.left));
      if (!off && apartBy(box, mine) > TOUCHES) this.leads.push({ ...leadTo(box, mine), loss: l.note.tone === 'loss' });
    }
  }
}
