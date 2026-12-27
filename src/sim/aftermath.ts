import type { Rng, Side, Vec2 } from '../shared/index.ts';
import { dist } from '../shared/index.ts';
import { drift } from './fire.ts';
import { homeOf, leaveSlot, moveMan, send } from './men.ts';
import type { Man, State, Team } from './state.ts';
import { SIDES, enemyOf, fit } from './state.ts';
import { missionsOf } from './support.ts';
import { lower } from './words.ts';

/**
 * It is decided, and nobody shoots any more. The result is written, nothing here changes it. For a few minutes one can still look at the field: men get up and stretch, the medics run, somebody kneels
 * beside a friend, a sergeant counts. Those who lost go back, or stand there with their hands up.
 */

type Job = 'none' | 'tend' | 'mourn' | 'guard' | 'gather' | 'look' | 'home';
interface Rest {
  wake: number;
  job: Job;
  who: Man | null;
  at: Vec2 | null;
  until: number;
}
interface Calm {
  since: number;
  rng: Rng;
  rest: Map<Man, Rest>;
  /** free = they stand up and walk about. low = the enemy is still there, and nobody trusts the silence. leaving = they go back. */
  mood: Record<Side, 'free' | 'low' | 'leaving'>;
  next: Record<Side, number>;
  said: Set<string>;
}

const kept = new WeakMap<State, Calm>();
const close = (a: Vec2, c: Vec2, reach: number): boolean => Math.hypot(a.x - c.x, a.y - c.y) < reach;
/** Still there and in his right mind. */
const here = (m: Man): boolean => fit(m) && !m.inside && m.mood !== 'surrendered' && !m.captured;

function begin(b: State): Calm {
  const r = b.result!;
  const rng = b.rng.fork('after');
  const mood = (side: Side): 'free' | 'low' | 'leaving' =>
    r.how === 'truce' ? 'free' : r.how === 'exhausted' ? 'low' : r.winner === side ? 'free' : r.how === 'groundTaken' || r.how === 'withdrawal' ? 'leaving' : 'low';
  const c: Calm = { since: b.tick, rng, rest: new Map(), mood: { allied: mood('allied'), axis: mood('axis') }, next: { allied: b.tick + 90, axis: b.tick + 90 }, said: new Set() };
  // What is in the air comes down no more, or the last man would fall after the end.
  b.shells.length = 0;
  b.charges.length = 0;
  missionsOf(b).length = 0;
  for (const v of b.vehicles) {
    v.way = [];
    v.speed = 0;
  }
  for (const t of b.teams) {
    t.order = null;
    t.queue = [];
    t.track = [];
    t.fireAt = null;
    t.phase = 'rest';
    t.phaseSince = b.tick;
    t.status = { text: c.mood[t.side] === 'leaving' ? 'Going back' : 'It is over', tone: 'calm' };
  }
  for (const m of b.men) {
    if (!fit(m)) continue;
    Object.assign(m, { target: null, spot: null, helps: null, lifts: false, solo: null, errand: null, dash: false, halted: false, then: null, busy: 0, track: -1, rests: false });
    if (!m.carries) m.way = [];
    if (m.act === 'fire' || m.act === 'aim' || m.act === 'throw' || m.act === 'reload') m.act = 'idle';
    c.rest.set(m, { wake: b.tick + rng.int(25, 130) + Math.round(m.pinned * 60), job: 'none', who: null, at: null, until: 0 });
  }
  return c;
}

/** One tick of it. */
export function afterwards(b: State): void {
  if (!b.result) return;
  let c = kept.get(b);
  if (!c) kept.set(b, (c = begin(b)));
  b.tick++;
  const n = b.tick;
  for (const m of b.men) {
    if (m.gone || m.inside) continue;
    moveMan(b, m);
    if (m.pinned > 0) m.pinned = Math.max(0, m.pinned - 0.006);
    if (fit(m) && (m.id + n) % 5 === 0) live(b, c, m);
  }
  for (const f of b.flares) if (f.until < n) b.flares.splice(b.flares.indexOf(f), 1);
  if (n % 5 === 0) drift(b);
  for (const t of b.teams) if ((n + b.teams.indexOf(t)) % 20 === 0) centre(t);
  for (const side of SIDES) if (n >= c.next[side]) speak(b, c, side);
}

function centre(t: Team): void {
  const men = t.men.filter((m) => fit(m) && !m.gone);
  if (men.length) t.centre = { x: men.reduce((a, m) => a + m.x, 0) / men.length, y: men.reduce((a, m) => a + m.y, 0) / men.length };
}

function live(b: State, c: Calm, m: Man): void {
  const r = c.rest.get(m);
  if (!r || m.busy > 0 || m.way.length || m.rides) return;
  if (m.mood === 'surrendered' || m.captured) {
    m.pose = 'stand';
    m.act = 'idle';
    return;
  }
  if (m.carries) {
    m.carries.carriedBy = null;
    m.carries = null;
  }
  const mood = c.mood[m.side];
  if (b.tick < r.wake) return;
  if (r.job === 'none') {
    choose(b, c, m, r);
    if (m.way.length) return;
  } else if ((r.job === 'look' || r.job === 'gather') && b.tick - r.wake > 150) {
    // Now and then he looks around for somebody who still lies out there.
    r.wake = b.tick;
    if (help(b, c, m, r)) return;
  }
  switch (r.job) {
    case 'tend':
      if (!r.who || !close(m, r.who, 2.2)) return void (r.job = 'look');
      face(m, r.who);
      m.pose = 'crouch';
      m.act = 'help';
      // The result is written. This is only for what one sees: the bandage is on.
      if (b.tick - r.wake > 220) r.who.bleedOut = 0;
      if (r.until && b.tick > r.until) {
        r.until = 0;
        carryAway(b, c, m, r.who);
      }
      return;
    case 'mourn':
      if (!r.who || !close(m, r.who, 3) || b.tick > r.until) {
        r.job = 'gather';
        r.at = null;
        return;
      }
      face(m, r.who);
      m.pose = r.until - b.tick > 250 ? 'crouch' : 'stand';
      m.act = 'idle';
      return;
    case 'guard':
      if (!r.who || r.who.gone) return void (r.job = 'gather');
      face(m, r.who);
      m.pose = 'stand';
      m.act = 'idle';
      return;
    case 'home':
      // Out of the picture at the edge of the map.
      if (m.x < 3 || m.y < 3 || m.x > b.world.W - 3 || m.y > b.world.H - 3 || (r.at && close(m, r.at, 4))) {
        leaveSlot(m);
        m.gone = true;
      } else if (r.at && !go(b, m, r.at, mood === 'leaving' ? 'walk' : 'sneak')) r.job = 'look';
      return;
    case 'gather':
      if (!r.at) {
        const l = m.team.men.find((x) => x.leads && here(x) && x !== m) ?? m.team.men.find((x) => here(x) && x !== m);
        const a = c.rng.range(0, Math.PI * 2);
        const spot = l && close(l, m, 60) ? b.nav.free({ x: l.x + Math.sin(a) * c.rng.range(1.6, 3.4), y: l.y + Math.cos(a) * c.rng.range(1.6, 3.4) }, 3) : null;
        r.at = spot ?? { x: m.x, y: m.y };
        r.who = l ?? null;
        if (spot && go(b, m, spot, 'walk')) return;
      }
      if (r.who) face(m, r.who);
      // Some sit down, some cannot yet.
      m.pose = m.id % 3 === 0 ? 'stand' : 'crouch';
      m.act = 'idle';
      return;
    default:
      if (mood === 'low') {
        m.up = true;
        if (!m.inSlot) m.pose = m.pose === 'prone' && b.tick - r.wake < 300 ? 'prone' : 'crouch';
      } else {
        if (m.inSlot) leaveSlot(m);
        m.pose = 'stand';
        if (c.rng.chance(0.03)) m.heading += c.rng.range(-1.2, 1.2);
      }
      m.act = 'idle';
  }
}

const face = (m: Man, at: Vec2): void => {
  m.heading = Math.atan2(at.x - m.x, at.y - m.y);
};

function go(b: State, m: Man, at: Vec2, gait: 'walk' | 'sneak' | 'run'): boolean {
  if (m.inSlot) leaveSlot(m);
  return send(b, m, at.x, at.y, 0, gait, 20000);
}

const besides = (m: Man) => (w: Man): Vec2 => {
  const a = Math.atan2(m.x - w.x, m.y - w.y);
  return { x: w.x + Math.sin(a) * 0.9, y: w.y + Math.cos(a) * 0.9 };
};

const taken = (c: Calm, w: Man, job: Job): boolean => {
  for (const x of c.rest.values()) if (x.job === job && x.who === w) return true;
  return false;
};

/** A wounded man without help, his own first. The longer it is quiet, the further out they dare to go. */
function help(b: State, c: Calm, m: Man, r: Rest): boolean {
  const mood = c.mood[m.side];
  const long = (b.tick - c.since) / 10;
  const reach = m.rec.role === 'medic' ? 160 : mood === 'leaving' ? 45 : (mood === 'low' ? 25 : 45) + long * 0.7;
  const hurt = b.men.filter((w) => w.health === 'down' && !w.gone && !w.carriedBy && close(w, m, w.side === m.side ? reach : reach * 0.6) && !taken(c, w, 'tend'))
    .sort((p, q) => (p.side === m.side ? 0 : 40) + dist(p, m) - (q.side === m.side ? 0 : 40) - dist(q, m));
  const w = hurt[0];
  if (!w || (mood === 'leaving' && w.side !== m.side)) return false;
  if (!close(m, w, 1.6) && !go(b, m, besides(m)(w), mood === 'low' && long < 60 ? 'sneak' : w.side === m.side ? 'run' : 'walk')) return false;
  Object.assign(r, { job: 'tend', who: w, until: b.tick + c.rng.int(500, 1100) });
  return true;
}

/** He is bandaged. Now on somebody's back to where the others are, or a piece of the way home. */
function carryAway(b: State, c: Calm, m: Man, w: Man): void {
  if (w.side !== m.side || w.carriedBy || w.house >= 0 || m.hurt) return;
  const post = b.teams.find((t) => t.side === m.side && !t.gone && (t.tpl.kind === 'platoonHq' || t.tpl.kind === 'companyHq') && t.men.some(here));
  const home = homeOf(b, m.side);
  const at = post && dist(post.centre, w) > 15 && dist(post.centre, w) < 170 ? post.centre : null;
  const d = dist(home, w) || 1;
  const goal = at ?? { x: w.x + ((home.x - w.x) / d) * Math.min(90, d), y: w.y + ((home.y - w.y) / d) * Math.min(90, d) };
  const spot = b.nav.free({ x: goal.x + c.rng.range(-5, 5), y: goal.y + c.rng.range(-5, 5) }, 8);
  if (!spot || !go(b, m, spot, c.mood[m.side] === 'low' ? 'sneak' : 'walk')) return;
  m.carries = w;
  w.carriedBy = m;
  m.x = w.x;
  m.y = w.y;
}

/** The living first, then the dead, then the others. */
function choose(b: State, c: Calm, m: Man, r: Rest): void {
  if (help(b, c, m, r)) return;
  const mood = c.mood[m.side];
  const beside = besides(m);
  if (mood === 'leaving') {
    const h = homeOf(b, m.side);
    return void Object.assign(r, { job: 'home', at: b.nav.free({ x: h.x + c.rng.range(-12, 12), y: h.y + c.rng.range(-12, 12) }, 12) ?? h });
  }
  if (mood === 'free') {
    const prisoner = b.men.find((p) => p.side !== m.side && p.mood === 'surrendered' && !p.gone && p.health !== 'dead' && close(p, m, 40) && !taken(c, p, 'guard'));
    if (prisoner && m.team.tpl.kind !== 'medic') {
      const p = beside(prisoner);
      const out = { x: prisoner.x + (p.x - prisoner.x) * 3, y: prisoner.y + (p.y - prisoner.y) * 3 };
      if (close(m, prisoner, 6) || go(b, m, b.nav.free(out, 3) ?? p, 'walk')) return void Object.assign(r, { job: 'guard', who: prisoner });
    }
    const dead = m.team.men.find((w) => w.health === 'dead' && !w.gone && close(w, m, 45) && !taken(c, w, 'mourn'));
    if (dead && (close(m, dead, 1.8) || go(b, m, beside(dead), 'walk'))) return void Object.assign(r, { job: 'mourn', who: dead, until: b.tick + c.rng.int(350, 700) });
    r.job = !m.leads && c.rng.chance(0.6) ? 'gather' : 'look';
    r.at = null;
    return;
  }
  r.job = 'look';
}

/** One small true sentence every eight seconds or so, for each side. */
function speak(b: State, c: Calm, side: Side): void {
  c.next[side] = b.tick + c.rng.int(60, 120);
  if (b.tick - c.since > 2400) return;
  const lines: { keys: string[]; line: number; text: string; m: Man }[] = [];
  // Nobody is spoken of twice in the same way, and no sentence comes twice.
  const add = (key: string, line: number, m: Man, ...text: string[]): void => {
    if (c.said.has(`${side} ${key}`)) return;
    const kind = `${side} ${key.split(' ')[0]}`;
    const left = text.map((t, i) => ({ t, k: `${kind} no. ${i}` })).filter((x) => !c.said.has(x.k));
    const one = left[(m.id + b.setup.seed) % Math.max(1, left.length)];
    if (one) lines.push({ keys: [`${side} ${key}`, one.k], line, text: one.t, m });
  };
  const other = b.teams.find((t) => t.side === enemyOf(side))?.tpl.nation === 'de' ? 'German' : b.teams.find((t) => t.side === enemyOf(side))?.tpl.nation === 'su' ? 'Russian' : 'American';
  for (const [m, r] of c.rest) {
    if (m.side !== side || !here(m) || m.gone) continue;
    const name = m.rec.name;
    if (m.carries) add(`carry ${m.carries.id}`, 2.5, m, `${name} carries ${m.carries.rec.name}. It is further than it looked`, `${m.carries.rec.name} says that he can walk. ${name} carries him all the same`, `${name} has ${m.carries.rec.name} on his back and tells him about the food at home`);
    if (m.way.length) continue;
    if (r.job === 'tend' && r.who) {
      const w = r.who;
      if (w.side !== side) add('enemy', 3, m, `${name} gives a wounded ${other} his water`, `${name} ties up a wounded ${other}. ${Math.abs(w.rec.age - m.rec.age) < 3 ? 'They are the same age' : 'Neither of them says anything'}`);
      else if (m.rec.role === 'medic') add(`medic ${m.id}`, 3, m, `${name} works on ${w.rec.name} and does not look up`);
      else add(`tend ${w.id}`, 2.5, m, `${name} kneels beside ${w.rec.name}. "You are going home," he says`, `${name} has put his coat over ${w.rec.name}`, `${w.rec.name} asks ${name} if it is over. It is over`,
        `${name} holds ${w.rec.name}'s head while he drinks`, `${name} tells ${w.rec.name} that he has seen worse. He has not`, `${w.rec.name} wants to keep his boots on. ${name} says that is fine`,
        `${w.rec.name} is cold. ${name} lies down beside him`, `"Do not go away," says ${w.rec.name}. ${name} does not go away`, `${name} writes down an address for ${w.rec.name}`);
    } else if (r.job === 'mourn' && r.who) add(`dead ${r.who.id}`, 3, m, `${name} closes ${r.who.rec.name}'s eyes`, `${name} sits down beside ${r.who.rec.name} and stays there`, `${name} takes ${r.who.rec.name}'s watch, for his people at home`,
      `${name} spreads his ground sheet over ${r.who.rec.name}`, `${name} says something to ${r.who.rec.name} that nobody else hears`);
    else if (r.job === 'guard' && r.who) add('prisoner', 2, m, `${name} and the prisoner look at each other${m.rec.age < 25 && r.who.rec.age < 25 ? '. Neither of them is twenty-five' : ', and then at the ground'}`, `${name} holds out his cigarettes. The prisoner takes one with both hands`);
    if (m.leads && b.tick - c.since > 150) {
      const all = m.team.rec.soldiers.length;
      const left = m.team.men.filter((x) => (x.health === 'fit' || x.health === 'wounded') && x.mood !== 'surrendered' && !x.captured).length;
      if (left === all) add(`all ${m.team.id}`, 1.5, m, `${name} counts his men, and then once more. All of them are there`);
      else if (left > 1) add(`count ${m.team.id}`, 2, m, `${name} counts his men. ${left} of ${all}`, `${name} calls the names. ${left} of ${all} answer`, `${left} of ${all}, says ${name}, and says it again more quietly`);
      else add('last man', 4, m, `${name} is all that is left of the ${lower(m.team.tpl.name)}. ${b.men.some((x) => x !== m && x.side === side && here(x) && close(x, m, 40)) ? 'Somebody puts a hand on his shoulder' : 'He sits down where he is'}`);
    }
    if (m.rec.battles === 0 && m.shots > 0) add('first', 1.2, m, `It was the first time for ${name}. He asks if it is always like that`, `${name} looks at his hands. They have only begun to shake now`);
    if (m.shots === 0 && c.mood[side] === 'free') add('never', 0.8, m, `${name} has not fired a single shot. He does not tell anybody`);
  }
  const who = b.men.find((m) => m.side === side && here(m) && !m.gone);
  if (who) add('quiet', 1, who, b.light < 0.3 ? 'It is so quiet that one hears the others breathe' : b.map.season === 'summer' ? 'It is so quiet that one hears the birds again' : 'It is so quiet that one hears the snow creak under the boots');
  if (!lines.length) return;
  let at = c.rng.next() * lines.reduce((a, l) => a + l.line, 0);
  const one = lines.find((l) => (at -= l.line) <= 0) ?? lines[0]!;
  for (const k of one.keys) c.said.add(k);
  b.tell({ type: 'shout', at: { x: one.m.x, y: one.m.y }, team: one.m.team.id, side, text: one.text, importance: 1, quiet: true }, side);
}
