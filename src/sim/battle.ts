import type {
  Post, Battle, BattleEvent, BattleResult, BattleSetup, Contact, Order, OrderKind, OrderReply, Side, SideView, SoldierView, TeamView, Vec2,
} from '../shared/index.ts';
import { TICKS_PER_SECOND, clamp } from '../shared/index.ts';
import { burn, fireView } from './burning.ts';
import { care } from './care.ts';
import { quietWords } from './quiet.ts';
import { checkEnd, firstHolders, tally } from './ending.ts';
import { drift, land, smokeSources } from './fire.ts';
import { dangerAt, homeOf, moveMan, think } from './men.ts';
import { layMines, minesOf, runMines } from './mines.ts';
import { calmDown, feel } from './nerve.ts';
import { forget, hearEngines, hearMen, lookAround, updateDanger, visibleNow, nature } from './see.ts';
import { carryRiders } from './riding.ts';
import { afterwards } from './aftermath.ts';
import { watchFlanks } from './warn.ts';
import { askLocals, hearths } from './locals.ts';
import { hearWhispers } from './whisper.ts';
import { posts } from './places.ts';
import { bringReserves, insideZone, prepare, putDown, pullIntoZone, raiseSides } from './setup.ts';
import type { Man, Team } from './state.ts';
import { SIDES, State, able, drives, enemyOf, fit, manned, passTime } from './state.ts';
import { whereabouts } from './deeds.ts';
import { callSupport, runCharges, runSupport } from './support.ts';
import { dropDig, giveSignal, giveTeamOrder, guide, preview, runTeam, share, stopHere } from './teams.ts';
import { bail, burnOn, headOut, runVehicles } from './vehicles.ts';
import { nightReport } from './watch.ts';

const WORDS: Record<string, string> = {
  ground: 'the rise', bank: 'the hedge bank', leaves: 'the leaves', crops: 'the tall crops', smoke: 'smoke', wall: 'the wall', house: 'the building', tree: 'a tree', thing: 'something solid',
};

export class RealBattle implements Battle {
  readonly state: State;
  private readonly read: Record<string, number> = {};
  private readonly cache: Partial<Record<Side, SideView>> = {};

  constructor(setup: BattleSetup) {
    this.state = new State(setup);
    raiseSides(this.state);
    firstHolders(this.state);
    layMines(this.state);
    tally(this.state);
  }

  get tick(): number {
    return this.state.tick;
  }

  step(): void {
    const b = this.state;
    if (b.result) return;
    b.tick++;
    const n = b.tick;
    for (const m of b.men) moveMan(b, m);
    for (const m of b.men) if ((m.id + n) % 4 === 0) think(b, m);
    calmDown(b);
    runVehicles(b);
    carryRiders(b);
    land(b);
    lookAround(b);
    hearEngines(b);
    hearMen(b);
    hearWhispers(b);
    b.teams.forEach((t, i) => {
      if ((i + n) % 5 === 0) guide(b, t);
      if ((i * 3 + n) % 10 === 0) runTeam(b, t);
    });
    for (const m of b.men) if ((m.id * 3 + n) % 10 === 0) feel(b, m);
    if (n % 10 === 0) forget(b);
    if (n % 10 === 5) command(b);
    if (n % 50 === 1) bringReserves(b);
    if (n % 300 === 0) passTime(b);
    if (n === 110) nightReport(b);
    burnOn(b);
    runMines(b);
    if (n % 5 === 0) {
      drift(b);
      burn(b);
    }
    updateDanger(b, n % 2 ? 'allied' : 'axis');
    runSupport(b);
    if (b.charges.length) runCharges(b);
    if (b.world.flush()) b.groundChanged();
    if (n % 10 === 7) {
      care(b);
      askLocals(b);
    }
    if (n % 100 === 83) quietWords(b);
    if (n % 20 === 11) watchFlanks(b);
    if (n % 10 === 9) {
      for (const m of b.men) if (m.health === 'down' && m.bleedOut > 0 && m.bleedOut < n) m.health = 'dead';
      checkEnd(b);
    }
  }

  /** One tick of the minutes after the battle. The result stays as it is. */
  after(): void {
    afterwards(this.state);
  }

  order(side: Side, o: Order): OrderReply {
    const b = this.state;
    if (b.result) return { ok: false, reason: 'The battle is over' };
    delete this.cache[side];
    switch (o.type) {
      case 'team': return giveTeamOrder(b, side, o);
      case 'signal': return giveSignal(b, side, o.signal);
      case 'support': return callSupport(b, side, o);
      case 'place': {
        if (b.tick > 0) return { ok: false, reason: 'The battle has started' };
        const t = b.teams.find((x) => x.id === o.team && x.side === side);
        if (!t) return { ok: false, reason: 'No such team' };
        const inside = insideZone(b, side, o.at);
        putDown(b, t, pullIntoZone(b, side, o.at), o.facing ?? t.facing);
        prepare(b, t);
        firstHolders(b);
        return { ok: true, warnings: inside ? [] : ['Outside your zone. Moved to the nearest place inside it'] };
      }
      case 'withdraw':
        b.withdrawing[side] ||= b.tick;
        b.recalled[side] = true;
        return { ok: true, warnings: [] };
      case 'offerTruce':
        if (b.truceBy) return { ok: false, reason: 'A truce has already been offered' };
        b.truceBy = side;
        b.tell({ type: 'truce', at: { x: b.world.W / 2, y: b.world.H / 2 }, by: side, state: 'offered' });
        return { ok: true, warnings: [] };
      case 'answerTruce': {
        if (!b.truceBy || b.truceBy === side) return { ok: false, reason: 'Nobody has offered a truce' };
        b.tell({ type: 'truce', at: { x: b.world.W / 2, y: b.world.H / 2 }, by: side, state: o.accept ? 'accepted' : 'refused' });
        if (o.accept) checkEnd(b, 'truce');
        else b.truceBy = null;
        return { ok: true, warnings: [] };
      }
    }
  }

  // ---------------------------------------------------------------- what one side may know

  view(side: Side): SideView {
    const b = this.state;
    const old = this.cache[side];
    if (old && old.tick === b.tick && b.tick > 0) return old;
    const view: SideView = {
      side, tick: b.tick, hour: b.setup.startHour + b.tick / TICKS_PER_SECOND / 3600, weather: b.weather, ...(b.mist > 0 ? { mist: b.mist } : {}), map: b.map,
      own: b.teams.filter((t) => t.side === side).map((t) => ownView(b, t)),
      contacts: contactsOf(b, side),
      places: b.map.places.map((p) => ({ id: p.id, holder: b.believed[side][p.id] ?? 'none' })),
      support: b.support[side].map((s) => ({ asset: { ...s.asset, missions: s.missions }, state: s.state })),
      ownMorale: b.morale[side],
      enemyMood: b.log.length === 0 ? 'unknown' : moodOf(b, enemyOf(side)),
      truceOffered: b.truceBy === enemyOf(side),
      scars: b.scars,
      smoke: smokeView(b),
      wind: b.wind,
      fires: fireView(b), mines: minesOf(b, side), ...(b.folk.length ? { hearths: hearths(b) } : {}),
      flares: b.flares.map((f) => ({ at: { x: f.x, y: f.y }, radius: f.radius, secondsLeft: (f.until - b.tick) / 10 })),
    };
    this.cache[side] = view;
    return view;
  }

  events(side?: Side): BattleEvent[] {
    const log = this.state.log;
    const key = side ?? 'all';
    const from = this.read[key] ?? 0;
    this.read[key] = log.length;
    const out: BattleEvent[] = [];
    for (let i = from; i < log.length; i++) {
      const e = side ? log[i]![side] : log[i]!.e;
      if (e) out.push(e);
    }
    return out;
  }

  sight(from: Vec2, eyeHeight: number, to: Vec2): { clear: number; blockedBy?: string } {
    const b = this.state;
    const w = b.world;
    if (Math.hypot(to.x - from.x, to.y - from.y) > b.sightRange * 1.1 && (b.mist > 0.1 || b.lightAt(to.x, to.y) < 0.4)) return { clear: 0, blockedBy: b.mist > 0.1 ? 'the fog' : 'the darkness' };
    const a = w.houseAt(from.x, from.y);
    const c = w.houseAt(to.x, to.y);
    const eye = (a >= 0 ? w.houses[a]!.base : w.ground(from.x, from.y)) + eyeHeight;
    let clear = w.clear(from.x, from.y, eye, to.x, to.y, w.ground(to.x, to.y) + 1.1, a, c);
    const word = WORDS[w.blockedBy];
    // Over the hedge one may still see the windows upstairs.
    if (c >= 0 && c !== a) {
      const h = w.houses[c]!;
      for (let f = 1; f < h.src.storeys && clear < 0.5; f++) clear = Math.max(clear, w.clear(from.x, from.y, eye, to.x, to.y, h.base + f * h.src.storeyHeight + 1.1, a, c));
    }
    return clear < 0.5 && word ? { clear, blockedBy: word } : { clear };
  }

  danger(side: Side, path: Vec2[]): number[] {
    const b = this.state;
    const out: number[] = [];
    let carry = 0;
    for (let i = 0; i + 1 < path.length; i++) {
      const p = path[i]!;
      const q = path[i + 1]!;
      const len = Math.hypot(q.x - p.x, q.y - p.y);
      for (let s = carry; s < len; s += 3) out.push(clamp(dangerAt(b, side, p.x + ((q.x - p.x) * s) / len, p.y + ((q.y - p.y) * s) / len), 0, 1));
      carry = (carry - len) % 3;
      if (carry < 0) carry += 3;
    }
    const last = path[path.length - 1];
    if (last) out.push(clamp(dangerAt(b, side, last.x, last.y), 0, 1));
    return out;
  }

  route(team: string, order: OrderKind, path: Vec2[]): { points: Vec2[]; seconds: number } | null {
    const b = this.state;
    const t = b.teams.find((x) => x.id === team);
    return t ? preview(b, t, order, path.map((p) => ({ x: clamp(p.x, 1, b.world.W - 1), y: clamp(p.y, 1, b.world.H - 1) }))) : null;
  }

  posts(team: string, order: OrderKind, at: Vec2, facing?: number): Post[] {
    const b = this.state;
    const t = b.teams.find((x) => x.id === team);
    return t ? posts(b, t, order, { x: clamp(at.x, 1, b.world.W - 1), y: clamp(at.y, 1, b.world.H - 1) }, facing) : [];
  }

  result(): BattleResult | null {
    return this.state.result;
  }

  checksum(): number {
    const b = this.state;
    let c = b.rngFire.getState() ^ b.rngMen.getState() ^ b.rngSee.getState();
    for (const m of b.men) c = (Math.imul(c, 31) + Math.round(m.x * 1000) + Math.round(m.y * 1000) * 7 + m.mag * 3 + Math.round(m.nerve * 1e6) + Math.round(m.pinned * 1e6)) | 0;
    return c;
  }
}

/** Over the edge of the map with everybody who can walk and everybody who is carried. */
function leaveField(t: Team): void {
  for (const m of t.men) {
    if (m.gone || (!fit(m) && !m.carriedBy)) continue;
    m.gone = true;
    m.safe = true;
    m.way = [];
    if (m.slot?.owner === m.rec.id) m.slot.owner = '';
    m.slot = null;
    m.inSlot = false;
  }
  t.gone = true;
  t.order = null;
  const left = t.men.filter((m) => fit(m)).length;
  t.status = { text: t.vehicle && !t.men.some((m) => m.inside) ? 'What is left of the crew is behind the lines' : left < t.men.length * 0.5 ? 'What is left of them has got out' : 'Has left the field in good order', tone: 'calm' };
}

/** Nobody of the command is left. For two minutes everybody fights for himself, then the best of the sergeants takes the platoon. Nobody hears him as far as the lieutenant, who had runners. */
function succession(b: State, side: Side, posts: Team[]): void {
  if (posts.length) {
    b.headless[side] = 0;
    b.acting[side] = null;
    return;
  }
  b.headless[side] ||= b.tick;
  const old = b.acting[side];
  if (old && !old.gone && !old.broken && old.men.some((m) => able(m) && m.leads)) {
    posts.push(old);
    return;
  }
  b.acting[side] = null;
  if (b.tick - b.headless[side] < 1200 || b.withdrawing[side]) return;
  let best: Team | null = null;
  let top = 0;
  for (const t of b.teams) {
    if (t.side !== side || t.gone || t.vehicle || t.broken || t.riding || !['rifle', 'machineGun', 'engineer', 'scout', 'antiTank'].includes(t.tpl.kind) || t.men.filter(able).length < 3) continue;
    const l = t.men.find((m) => able(m) && m.leads);
    if (!l || l.nerve < 0.35) continue;
    // Whoever has the others around him can take them over.
    const near = b.teams.filter((o) => o !== t && o.side === side && !o.gone && !o.vehicle && Math.hypot(o.centre.x - t.centre.x, o.centre.y - t.centre.y) < 90).length;
    const v = l.rec.traits.leadership + 0.12 * l.level + 0.08 * near;
    if (v > top) {
      top = v;
      best = t;
    }
  }
  if (!best) return;
  b.acting[side] = best;
  posts.push(best);
  const l = best.men.find((m) => able(m) && m.leads)!;
  l.book.platoon = { tick: b.tick, where: whereabouts(b, l) };
  b.shout(best, `Nobody is left of the command. ${l.rec.name} takes over the platoon`, 3, 60);
}

/** Once a second: who is within reach of a commander. */
function command(b: State): void {
  for (const side of SIDES) {
    const posts = b.teams.filter((t) => t.side === side && (t.tpl.kind === 'platoonHq' || t.tpl.kind === 'companyHq') && t.men.some((m) => able(m) && m.leads));
    const any = b.teams.some((t) => t.side === side && (t.tpl.kind === 'platoonHq' || t.tpl.kind === 'companyHq'));
    if (any) succession(b, side, posts);
    for (const t of b.teams) {
      if (t.side !== side) continue;
      t.inCommand = !any || posts.some((p) => p === t || Math.hypot(p.centre.x - t.centre.x, p.centre.y - t.centre.y) < (t.vehicle ? 300 : p.tpl.kind === 'companyHq' ? 90 : p.tpl.kind === 'platoonHq' ? 75 : 55));
    }
    if (b.withdrawing[side] && b.tick % 50 === 5) {
      const since = b.tick - b.withdrawing[side];
      for (const t of b.teams) {
        if (t.side !== side || t.gone) continue;
        const home = homeOf(b, side);
        const edge = Math.min(Math.abs(home.x - t.centre.x) + (home.x > 1 && home.x < b.world.W - 1 ? 999 : 0), Math.abs(home.y - t.centre.y) + (home.y > 1 && home.y < b.world.H - 1 ? 999 : 0));
        if (edge < 14 && b.tick - t.lastFire > 60) {
          leaveField(t);
          continue;
        }
        if (t.broken || t.order?.kind === 'fallBack') continue;
        // In turns: whoever is fighting stays and shoots until the others are out, then goes himself.
        const engaged = b.tick - Math.max(t.lastFire, t.lastFired) < 150 && !t.vehicle;
        if (engaged && since < 450) {
          if (t.order && t.order.kind !== 'hold' && t.order.kind !== 'fire') stopHere(b, t);
          continue;
        }
        if (t.vehicle && since < 700 && b.teams.some((o) => o.side === side && !o.vehicle && !o.gone && !o.broken && Math.hypot(o.centre.x - t.centre.x, o.centre.y - t.centre.y) < 60)) continue;
        dropDig(b, t);
        // A tank that cannot move any more stays behind. Its crew does not.
        if (t.vehicle && manned(t) && t.vehicle.state === 'immobilised') bail(b, t.vehicle, 'abandoned');
        if (t.vehicle && !manned(t)) {
          t.order = { kind: 'fallBack', path: [homeOf(b, side)], own: true };
          t.delay = 5;
          continue;
        }
        const r = giveTeamOrder(b, side, { type: 'team', teams: [t.id], order: 'fallBack' });
        if (!r.ok) stopHere(b, t);
      }
    }
  }
}

function soldierView(b: State, m: Man, own: boolean): SoldierView {
  const lost = m.health === 'down' || m.health === 'dead';
  const v: SoldierView = {
    id: m.rec.id, name: own ? m.rec.name : '', role: m.leads ? 'leader' : m.rec.role, weapon: m.weapon.id, at: { x: m.x, y: m.y },
    lift: m.rides ? m.z - b.world.ground(m.x, m.y) : m.house >= 0 ? m.floor * b.world.houses[m.house]!.src.storeyHeight : 0, heading: m.heading,
    posture: lost ? 'prone' : m.pose, action: lost ? 'fall' : m.act, health: m.health, nerve: m.mood,
    pinned: own ? m.pinned : 0, tired: own ? m.tired : 0, rounds: own ? m.mag : 0,
  };
  if (m.house >= 0) v.inBuilding = b.world.houses[m.house]!.src.id;
  if (m.rests && !lost && !m.way.length) v.asleep = true;
  if (m.errand?.kind === 'shells' && m.errand.phase === 'back') v.burden = 'shells';
  // Who can still use his hands ties himself up within a minute and a half.
  if (m.health === 'down' ? m.bleedOut !== 0 : m.health === 'wounded' && m.book.hit !== null && b.tick - m.book.hit.tick < 900) v.bleeding = m.health === 'down' && m.bleedOut > 0 ? 'bad' : 'slow';
  return v;
}

function ownView(b: State, t: Team): TeamView {
  const v: TeamView = {
    id: t.id, template: t.rec.template, kind: t.tpl.kind, name: t.rec.nickname ?? t.tpl.name, side: t.side, at: { ...t.centre },
    soldiers: t.men.filter((m) => !m.gone && !m.inside).map((m) => soldierView(b, m, true)),
    order: t.order?.kind ?? 'none', path: pathOf(t), status: t.status, ammo: share(t), stock: stockOf(t), inCommand: t.inCommand, ...(b.acting[t.side] === t ? { acting: true as const } : {}), dugIn: t.dig,
  };
  if (t.vehicle) {
    const c = t.vehicle;
    v.vehicle = { type: c.def.id, at: { x: c.x, y: c.y }, heading: c.heading, turretHeading: c.turret, speed: c.speed, state: c.state, ...(headOut(b, c) ? { open: true as const } : {}) };
    v.soldiers = t.men.filter((m) => !m.gone).map((m) => soldierView(b, m, true));
  }
  if (t.riding) v.rides = t.riding.team.id;
  if (t.joined) v.joined = t.joined.id;
  const waits = t.queue[0]?.signal;
  if (waits) v.waitsFor = waits;
  if (t.queue.length) {
    v.later = t.queue.map((o) => {
      const next: NonNullable<TeamView['later']>[number] = { order: o.kind, path: o.path.length ? o.path : o.target ? [o.target] : [] };
      if (o.facing !== undefined) next.facing = o.facing;
      if (o.signal) next.signal = o.signal;
      return next;
    });
  }
  return v;
}

/** What is left, with what is loaded. */
function stockOf(t: Team): Record<string, number> {
  const out: Record<string, number> = { ...t.ammo };
  for (const m of t.men) if (fit(m) && !m.inside && m.mag > 0) out[m.weapon.id] = (out[m.weapon.id] ?? 0) + m.mag;
  return out;
}

/** The rest of the way, for the line on the screen. */
function pathOf(t: Team): Vec2[] {
  if (!t.order) return [];
  if (t.track.length && (t.phase === 'moving' || t.phase === 'rush' || t.phase === 'stopped')) {
    let at = Infinity;
    for (const m of t.men) if (able(m) && m.track >= 0) at = Math.min(at, m.track);
    if (at === Infinity) at = 0;
    const out: Vec2[] = [];
    for (let i = at; i < t.track.length; i += 3) out.push({ x: t.track[i]!.x, y: t.track[i]!.y });
    const last = t.track[t.track.length - 1]!;
    out.push({ x: last.x, y: last.y });
    return out;
  }
  return t.phase === 'rest' && t.delay <= 0 ? [] : t.order.path;
}

/** It is over, and one can walk over to the other side: this is where they were. */
function everybody(b: State, side: Side): Contact[] {
  return b.teams.filter((t) => t.side !== side && t.men.some((m) => !m.gone)).map((t, i) => {
    const men = t.men.filter((m) => !m.gone && !m.inside);
    const v = t.vehicle;
    const at = men[0] ? { x: men.reduce((a, m) => a + m.x, 0) / men.length, y: men.reduce((a, m) => a + m.y, 0) / men.length } : { x: v?.x ?? t.centre.x, y: v?.y ?? t.centre.y };
    const id = b.known[side].find((k) => k.team === t)?.id ?? `after${i}`;
    return {
      id, at, uncertainty: 3, level: 'identified', guess: nature(t, true), lastSeenTick: b.tick,
      team: {
        id, template: t.rec.template, kind: t.tpl.kind, name: t.tpl.name, side: t.side, at, soldiers: men.map((m, k) => ({ ...soldierView(b, m, false), id: `${id}-${k}` })), order: 'none', path: [],
        status: { text: '', tone: 'calm' }, ammo: 1, inCommand: true, ...(v ? { vehicle: { type: v.def.id, at: { x: v.x, y: v.y }, heading: v.heading, turretHeading: v.turret, speed: v.speed, state: v.state } } : {}),
      },
    };
  });
}

function contactsOf(b: State, side: Side): Contact[] {
  if (b.result) return everybody(b, side);
  const out: Contact[] = [];
  for (const k of b.known[side]) {
    if (k.lastSign < 0 && b.tick + k.lastSign > 150) continue;
    const c: Contact = { id: k.id, at: { x: k.x, y: k.y }, uncertainty: k.unc, level: k.level, guess: k.guess, lastSeenTick: Math.max(0, k.lastSeen) };
    if (k.level === 'identified') {
      const seen = k.team.men.filter((m) => !m.gone && !m.inside && (fit(m) ? visibleNow(b, m) : m.knownAt > 0));
      const v = (drives(k.team)?.known ?? 0) >= 1 ? drives(k.team) : null;
      if (seen.some((m) => fit(m)) || v) {
        c.team = {
          id: k.id, template: k.team.rec.template, kind: k.team.tpl.kind, name: k.team.tpl.name, side: k.team.side, at: { x: k.x, y: k.y },
          soldiers: seen.map((m) => ({ ...soldierView(b, m, false), id: `${k.id}-${k.team.men.indexOf(m)}` })), order: 'none', path: [], status: { text: '', tone: 'calm' }, ammo: 1, inCommand: true,
        };
        if (v) c.team.vehicle = { type: v.def.id, at: { x: v.x, y: v.y }, heading: v.heading, turretHeading: v.turret, speed: v.speed, state: v.state, ...(headOut(b, v) ? { open: true as const } : {}) };
      }
    }
    out.push(c);
  }
  return out;
}

/** A rough impression from what one has seen fall and run, not the enemy's real number. */
function moodOf(b: State, enemy: Side): SideView['enemyMood'] {
  let seen = 0;
  let lost = 0;
  for (const m of b.men) {
    if (m.side !== enemy || m.knownAt < 0) continue;
    seen++;
    if (!fit(m) || m.mood === 'fleeing' || m.mood === 'surrendered') lost++;
  }
  if (b.withdrawing[enemy] && b.tick - b.withdrawing[enemy] > 200) return 'breaking';
  if (seen < 5) return 'unknown';
  const p = lost / Math.max(8, seen);
  // Ten down of the first thirteen one meets is an outpost that has fallen. Nobody knows yet how many stand behind it. He measures it by his own side.
  const many = seen >= Math.min(16, b.men.filter((m) => m.side !== enemy).length * 0.35);
  return p > 0.55 && many ? 'breaking' : p > 0.3 ? 'wavering' : 'firm';
}

const drawn = new WeakMap<State, { stamp: number; out: SideView['smoke'] }>();

function smokeView(b: State): SideView['smoke'] {
  const w = b.world;
  if (!w.smokeAny && !smokeSources(b).length) return [];
  // It changes twice a second, and somebody asks for it with every picture.
  const old = drawn.get(b);
  if (old?.stamp === w.smokeStamp) return old.out;
  const out: SideView['smoke'] = [];
  const { c0, r0, c1, r1 } = w.smokeCells();
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const v = w.smoke[r * w.sw + c]!;
    if (v > 0.03) out.push({ at: { x: (c + 0.5) * 4, y: (r + 0.5) * 4 }, radius: 4.5, density: clamp(v * 2.2, 0, 1) });
  }
  drawn.set(b, { stamp: w.smokeStamp, out });
  return out;
}
