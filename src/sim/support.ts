import type { Order, OrderReply, Side, SupportAsset, Vec2, WeaponDef } from '../shared/index.ts';
import { clamp, dist, headingTo } from '../shared/index.ts';
import { leftWeapon } from './carriers.ts';
import { shells as KINDS, weapons } from './data/weapons.ts';
import { whereabouts } from './deeds.ts';
import { gauss } from './fire.ts';
import { homeOf, leaveSlot, send, takeCover } from './men.ts';
import { hearShot } from './see.ts';
import type { ActiveOrder, Known, Man, State, Team } from './state.ts';
import { able, commands, eyeOf, fit, leaderOf } from './state.ts';
import { lower } from './words.ts';

export type SupportOrder = Extract<Order, { type: 'support' }>;

/** Shells that come from high up: mortars on the map, batteries behind it. Somebody must see where they fall. */

export interface Mission {
  side: Side;
  /** Mortar team on the map, or null for a battery behind the lines. */
  team: Team | null;
  asset: State['support'][Side][number] | null;
  spotter: Team | null;
  at: Vec2;
  radius: number;
  smoke: boolean;
  /** Where the shells go now, compared with where they should. */
  ex: number;
  ey: number;
  phase: 'waiting' | 'ranging' | 'effect';
  /** Aircraft: where they fly to, and how many metres too far or too short. */
  heading?: number;
  miss?: number;
  next: number;
  left: number;
  ranged: number;
  contact?: string | undefined;
  /** Whoever gave the order knew that own men are close. */
  risky?: boolean;
  /** A battery that shoots by the map. Nobody corrects it, and whoever ordered it knew that. */
  byMap?: boolean;
  /** Its spotter has seen a shell land and corrected it. */
  seen?: boolean;
  /** Shells that have come down among own men, and when the battery will have heard of it. */
  among?: number;
  stop?: number;
}

const missions = new WeakMap<State, Mission[]>();
export const missionsOf = (b: State): Mission[] => {
  let m = missions.get(b);
  if (!m) missions.set(b, (m = []));
  return m;
};
/** Where each mortar has shot before. It hits there at once the next time. */
const measured = new WeakMap<Team, Vec2[]>();

const no = (reason: string): OrderReply => ({ ok: false, reason });

/** Can somebody in this team see that place, or the air just above it where the smoke of a shell rises? */
export function overlooks(b: State, t: Team, at: Vec2): boolean {
  const g = b.world.ground(at.x, at.y);
  const far = b.flashRange();
  for (const m of t.men) {
    if (!able(m) || m.pinned > 0.75 || dist(m, at) > far) continue;
    const eye = m.z + Math.max(eyeOf(b, m), m.inSlot ? 0 : 1.2);
    for (const h of [1.2, 2.5]) if (b.world.clear(m.x, m.y, eye, at.x, at.y, g + h, m.house, b.world.houseAt(at.x, at.y)) > 0.05) return true;
  }
  return false;
}

function findSpotter(b: State, side: Side, at: Vec2, not: Team | null): Team | null {
  let best: Team | null = null;
  let top = -Infinity;
  for (const t of b.teams) {
    if (t.side !== side || t.gone || t === not || t.broken) continue;
    const command = commands(b, t);
    // Runners and wires: a team without a commander close by cannot pass on what it sees.
    if (!command && !t.inCommand) continue;
    const v = (command ? 1 : 0) - dist(t.centre, at) / 400;
    if (v > top && overlooks(b, t, at)) {
      top = v;
      best = t;
    }
  }
  return best;
}

// ---------------------------------------------------------------- mortars on the map

/** How near to their own men a crew drops its shells without having been told that it is wanted all the same. */
const closest = (w: WeaponDef, seen: boolean): number => (seen ? 20 + w.blast!.radius : 36 + w.blast!.radius);

/** ask: only say if it can be done and what to expect, for orders that wait for a signal or for their turn. */
export function mortarOrder(b: State, t: Team, o: ActiveOrder, ask = false): OrderReply {
  const at = o.target!;
  const tube = t.men.find((m) => able(m) && m.weapon.kind === 'mortar');
  const left = tube ? undefined : leftWeapon(t);
  if (!tube) return no(left ? `The mortar still stands ${whereabouts(b, left)}. Somebody has to go back for it first` : 'Nobody can work the mortar any more');
  const w = tube.weapon;
  const d = dist(tube, at);
  if (d < w.range.min) return no(`Too close. The mortar cannot hit anything nearer than ${w.range.min} metres`);
  if (d > w.range.max) return no('Out of range');
  if ((t.ammo[w.id] ?? 0) + tube.mag <= 0) return no('No shells left');
  if (tube.house >= 0) return no('The mortar cannot fire from inside a house');
  const warnings: string[] = [];
  const spotter = overlooks(b, t, at) ? t : findSpotter(b, t.side, at, t);
  if (!spotter) {
    // Somebody may see it and be out of reach of everybody who could pass it on. That can be mended.
    const mute = b.teams.find((x) => x.side === t.side && x !== t && !x.gone && !x.broken && !x.vehicle && overlooks(b, x, at));
    warnings.push(mute ? `The ${lower(mute.tpl.name)} sees that place, but is too far from an officer to tell us. The shells will fall blind` : 'Nobody can see where the shells land. They will fall blind');
  }
  const near = b.men.some((m) => m.side === t.side && able(m) && dist(m, at) < closest(w, !!spotter) + 5);
  if (near && o.kind === 'fire') warnings.push('Own men are very close to the target');
  if (ask) return { ok: true, warnings };
  const list = missionsOf(b);
  for (let i = list.length - 1; i >= 0; i--) if (list[i]!.team === t) list.splice(i, 1);
  const known = (measured.get(t) ?? []).some((p) => dist(p, at) < 45);
  // Defenders have measured their own fields in advance.
  const prepared = b.setup.attacker !== t.side;
  const error = known ? 7 : prepared ? spotter ? 14 : 24 : clamp(d * 0.12, 24, 50);
  const angle = b.rngFire.range(0, Math.PI * 2);
  t.order = o;
  t.phase = 'rest';
  t.phaseSince = b.tick;
  list.push({
    side: t.side, team: t, asset: null, spotter, at, radius: o.kind === 'smoke' ? 14 : 11, smoke: o.kind === 'smoke', ex: Math.sin(angle) * error, ey: Math.cos(angle) * error,
    phase: 'ranging', next: b.tick + (t.inCommand ? 40 : 90), left: o.kind === 'smoke' ? 5 : 10, ranged: known ? 2 : 0, contact: o.contact, risky: near,
  });
  return { ok: true, warnings };
}

const WHAT: Partial<Record<string, string>> = { infantry: 'the infantry', machineGun: 'the machine gun', gun: 'their gun', mortar: 'their mortar' };

/** Once a second for a mortar team. In the heat of a battle the captain forgets that he has one. A crew that sits there with shells and could hit what somebody sees tells him, and waits. */
export function offerFire(b: State, t: Team): void {
  if (t.phase !== 'rest' || t.holdFire || t.broken || (t.order && t.order.kind !== 'hold') || b.withdrawing[t.side] || b.tick - Math.max(t.lastFired, t.phaseSince) < 900 || b.tick - (t.told['offer'] ?? -9999) < 3000) return;
  const tube = t.men.find((m) => able(m) && m.weapon.kind === 'mortar');
  if (!tube || tube.house >= 0 || (t.ammo[tube.weapon.id] ?? 0) + tube.mag < (t.start[tube.weapon.id] ?? 0) * 0.3) return;
  let best: Known | null = null;
  let top = 0;
  for (const k of b.known[t.side]) {
    if (!WHAT[k.guess] || k.unc > 14 || k.lastSign < 0 || b.tick - Math.max(k.lastSeen, k.lastFire) > 150) continue;
    const d = dist(k, tube);
    if (d < tube.weapon.range.min + 10 || d > tube.weapon.range.max || b.men.some((m) => m.side === t.side && fit(m) && dist(m, k) < 45)) continue;
    // Several close together are worth more.
    const v = (k.guess === 'infantry' ? 1 : 1.6) + b.known[t.side].filter((o) => o !== k && o.unc < 20 && dist(o, k) < 30).length * 0.5;
    if (v > top && (overlooks(b, t, k) || findSpotter(b, t.side, k, t))) {
      top = v;
      best = k;
    }
  }
  if (best) b.shout(t, `We can reach ${WHAT[best.guess]} ${whereabouts(b, best)}`, 1, 300, 'offer', { type: 'team', teams: [t.id], order: 'fire', path: [{ x: best.x, y: best.y }], targetTeam: best.id });
}

/** Once a second for a command. The battery behind the hill is forgotten even more easily. The officer proposes it when somebody sees a target that is worth it and no own men are near. */
export function offerGuns(b: State, t: Team): void {
  if (!commands(b, t) || t.broken || t.dozes || !leaderOf(t) || b.tick < 1200 || b.withdrawing[t.side] || b.tick % 50 >= 10) return;
  const a = b.support[t.side].find((s) => s.state === 'ready' && s.missions > 0 && (s.asset.kind === 'howitzerBattery' || s.asset.kind === 'mortarBattery'));
  if (!a || b.support[t.side].some((s) => s.state === 'coming') || b.teams.some((o) => o.side === t.side && b.tick - (o.told['guns'] ?? -9999) < 3600)) return;
  const safe = a.asset.kind === 'howitzerBattery' ? 125 : 80;
  let best: { k: Known; spotter: Team } | null = null;
  let top = 1.4;
  for (const k of b.known[t.side]) {
    if (!WHAT[k.guess] || k.unc > 14 || k.lastSign < 0 || b.tick - Math.max(k.lastSeen, k.lastFire) > 150) continue;
    const v = (k.guess === 'infantry' ? 0.6 : 1.5) + b.known[t.side].filter((o) => o !== k && o.unc < 20 && dist(o, k) < 40).length * 0.5;
    if (v <= top || b.men.some((m) => m.side === t.side && fit(m) && dist(m, k) < safe)) continue;
    const spotter = overlooks(b, t, k) ? t : findSpotter(b, t.side, k, t);
    if (!spotter || !leaderOf(spotter)) continue;
    top = v;
    best = { k, spotter };
  }
  if (!best) return;
  const { k, spotter } = best;
  b.shout(t, `The ${lower(PLAN[a.asset.kind].name)} could reach ${WHAT[k.guess]} ${whereabouts(b, k)}.${spotter === t ? '' : ` The ${lower(spotter.tpl.name)} sees it.`}`, 2, 360, 'guns', { type: 'support', asset: a.asset.id, at: { x: k.x, y: k.y }, spotter: spotter.id, radius: 30 });
}

function runMortar(b: State, m: Mission): boolean {
  const t = m.team!;
  if (t.gone || !t.order || (t.order.kind !== 'fire' && t.order.kind !== 'smoke')) return false;
  const tube = t.men.find((x) => able(x) && x.weapon.kind === 'mortar');
  if (!tube) return t.men.some((x) => able(x));
  if (tube.way.length || tube.busy > 0 || !tube.ready || tube.pinned > 0.6 || b.tick < m.next) return true;
  const w = tube.weapon;
  if ((t.ammo[w.id] ?? 0) + tube.mag <= 0) {
    b.shout(t, 'No shells left', 3, 120);
    t.order = null;
    return false;
  }
  const d = dist(tube, m.at);
  const sees = m.spotter && !m.spotter.gone && overlooks(b, m.spotter, m.at);
  if (!sees && (b.tick & 31) === 0) m.spotter = findSpotter(b, t.side, m.at, null);
  if (m.contact && m.phase === 'effect') {
    const k = b.known[t.side].find((x) => x.id === m.contact);
    const moved = k ? dist(k, m.at) : 0;
    if (k && k.unc < 20 && moved > 6 && moved < 60) {
      // A new aim is never as good as the old one was.
      const angle = b.rngFire.range(0, Math.PI * 2);
      m.at = { x: k.x, y: k.y };
      m.ex += Math.sin(angle) * moved * 0.35;
      m.ey += Math.cos(angle) * moved * 0.35;
    }
  }
  // The player was warned and wanted it all the same. Even so nobody drops shells on the heads of his own people.
  // Who does not see where they land keeps further away from them.
  const least = m.risky ? 18 : closest(w, !!sees);
  if (!m.smoke && b.men.some((x) => x.side === t.side && able(x) && !x.inside && dist(x, m.at) < least)) {
    b.shout(t, 'Our own men are there. We stop', 2, 20);
    t.order = null;
    return false;
  }
  if (m.phase === 'ranging' && m.ranged >= 2) {
    m.phase = 'effect';
    b.shout(t, m.smoke ? 'Smoke on the way' : sees ? 'On target. Firing for effect' : 'Firing blind. Nobody sees where they land', 1, 20);
    if (sees) {
      const list = measured.get(t) ?? [];
      list.push({ ...m.at });
      measured.set(t, list);
    }
  }
  const scatter = Math.max(5, d * 0.022);
  const spread = m.phase === 'effect' ? m.radius : 0;
  const g = () => gauss(b.rngFire.next(), b.rngFire.next());
  const flight = Math.round(110 + d * 0.12);
  b.shells.push({
    tick: b.tick + flight, x: m.at.x + m.ex + g() * scatter + g() * spread * 0.7, y: m.at.y + m.ey + g() * scatter + g() * spread * 0.7, up: 0, radius: m.smoke ? 8 : w.blast!.radius,
    fragments: m.smoke ? 8 : w.blast!.fragments, size: 'mortar', smoke: m.smoke ? 1 : 0, by: tube, side: t.side, weapon: w.id, pen: 0,
  });
  if (tube.mag > 0) tube.mag--;
  else t.ammo[w.id]!--;
  tube.shots++;
  tube.lastShot = b.tick;
  t.lastFired = b.tick;
  b.lastShotTick = b.tick;
  hearShot(b, tube, t, tube.x, tube.y, tube.z + 1, 'mortar', -1);
  const u = { x: (m.at.x - tube.x) / d, y: (m.at.y - tube.y) / d };
  tube.heading = Math.atan2(u.x, u.y);
  tube.act = 'fire';
  b.tell({ type: 'shot', at: { x: tube.x, y: tube.y }, weapon: w.id, from: { x: tube.x, y: tube.y }, to: { x: tube.x + u.x * 8, y: tube.y + u.y * 8 }, fromLift: 1, toLift: 30, hit: false, shooter: tube.rec.id }, undefined, tube);
  if (m.phase === 'ranging') {
    // Wait for the splash, then correct.
    m.next = b.tick + flight + 45;
    m.ranged++;
    if (sees) {
      m.ex *= 0.42;
      m.ey *= 0.42;
    }
    return true;
  }
  if (sees) {
    m.ex *= 0.85;
    m.ey *= 0.85;
  }
  m.left--;
  const helpers = t.men.filter((x) => able(x) && x !== tube && dist(x, tube) < 8).length;
  m.next = b.tick + Math.round((600 / w.practicalRate) * (helpers >= 2 ? 1 : helpers ? 1.4 : 2.2) * (1 + tube.pinned));
  if (m.left <= 0) {
    b.shout(t, m.smoke ? 'Smoke is down' : 'Fire mission done', 1, 5);
    t.order = null;
    return false;
  }
  return true;
}

// ---------------------------------------------------------------- batteries and aircraft behind the lines

const PLAN: Record<SupportAsset['kind'], { rounds: number; seconds: number; error: number; ranging: number; name: string }> = {
  mortarBattery: { rounds: 24, seconds: 38, error: 55, ranging: 2, name: 'Mortar battery' },
  howitzerBattery: { rounds: 20, seconds: 45, error: 85, ranging: 2, name: 'Artillery' },
  smokeBarrage: { rounds: 12, seconds: 40, error: 50, ranging: 1, name: 'Smoke' },
  airStrike: { rounds: 2, seconds: 2, error: 22, ranging: 0, name: 'Fighter-bombers' },
  flares: { rounds: 3, seconds: 80, error: 20, ranging: 0, name: 'Flares' },
};

export function callSupport(b: State, side: Side, o: SupportOrder): OrderReply {
  const a = b.support[side].find((s) => s.asset.id === o.asset);
  if (!a) return no('We do not have that');
  if (a.state === 'coming') return no('Already on the way');
  if (a.missions <= 0) return no('Nothing left there');
  const spotter = b.teams.find((t) => t.id === o.spotter && t.side === side);
  if (!spotter || spotter.gone || spotter.broken || !leaderOf(spotter)) return no('No one there can direct the fire');
  const at = { x: clamp(o.at.x, 0, b.world.W), y: clamp(o.at.y, 0, b.world.H) };
  const plan = PLAN[a.asset.kind];
  if (a.asset.kind === 'airStrike' && (b.light < 0.55 || b.setup.weather === 'rain' || b.mist > 0.3 || b.setup.weather === 'snow')) return no('No aircraft in this weather');
  const hq = commands(b, spotter);
  // An officer can read the grid off the map. The battery then fires at the place and hopes.
  const blind = a.asset.kind !== 'flares' && !overlooks(b, spotter, at);
  if (blind && (!hq || a.asset.kind === 'airStrike')) return no('They cannot see that place from where they are. Choose a team with a view of it, or let an officer shoot by the map');
  const warnings: string[] = [];
  if (blind) warnings.push('Nobody there can see it. The shells come by the map and may land 80 metres off');
  const safe = a.asset.kind === 'howitzerBattery' ? 110 : a.asset.kind === 'airStrike' ? 130 : a.asset.kind === 'mortarBattery' ? 65 : 0;
  if (b.men.some((m) => m.side === side && able(m) && dist(m, at) < safe)) warnings.push('Own men are close enough to be hit');
  if (!hq) warnings.push('Without an officer it takes longer and the first shells fall wider');
  a.state = 'coming';
  a.missions--;
  const angle = b.rngFire.range(0, Math.PI * 2);
  const error = blind ? b.rngFire.range(15, 80) : plan.error * (hq ? 1 : 1.5) * b.rngFire.range(0.6, 1.2);
  missionsOf(b).push({
    side, team: null, asset: a, spotter, at, radius: clamp((o.radius || 30) * (blind ? 1.3 : 1), 15, 80), smoke: a.asset.kind === 'smokeBarrage', ex: Math.sin(angle) * error, ey: Math.cos(angle) * error,
    phase: 'waiting', next: b.tick + Math.round(a.asset.delaySeconds * 10 * (hq ? 1 : 1.5)), left: plan.rounds, ranged: blind ? plan.ranging : 0, byMap: blind,
  });
  b.shout(spotter, blind ? `${plan.name} called, by the map` : `${plan.name} called`, 1, 5);
  return { ok: true, warnings };
}

/** Can this team still tell the guns what it sees? */
const directs = (t: Team): boolean => {
  const l = t.gone || t.broken ? null : leaderOf(t);
  return !!l && l.mood !== 'fleeing' && l.mood !== 'frozen';
};

/** What a mortar crew is doing while it has a target. */
export function mortarStatus(b: State, t: Team): string {
  const m = missionsOf(b).find((x) => x.team === t);
  if (!m || m.phase === 'effect') return m && !m.spotter ? 'Firing, and nobody sees where' : 'Firing';
  return m.spotter ? 'Finding the range' : 'Finding the range by guess';
}

/** A team with own men so close to this point. */
function ownNear(b: State, side: Side, x: number, y: number, reach: number): Team | null {
  for (const m of b.men) if (m.side === side && fit(m) && !m.inside && Math.hypot(m.x - x, m.y - y) < reach) return m.team;
  return null;
}

function runBattery(b: State, m: Mission): boolean {
  if (b.tick < m.next) return true;
  const a = m.asset!;
  const kind = a.asset.kind;
  const plan = PLAN[kind];
  const done = (): false => {
    a.state = a.missions > 0 ? 'ready' : 'used';
    return false;
  };
  const g = () => gauss(b.rngFire.next(), b.rngFire.next());
  if (m.spotter && kind !== 'flares' && !directs(m.spotter)) {
    // Whoever directed it is hit or runs. The next one who sees the place takes the telephone, if there is one.
    const next = findSpotter(b, m.side, m.at, m.spotter);
    m.spotter = next && directs(next) ? next : null;
    const voice = m.spotter ?? b.teams.find((t) => t.side === m.side && !t.gone && commands(b, t) && leaderOf(t));
    if (voice) b.shout(voice, m.spotter ? `${leaderOf(voice)!.rec.name} can see the place and directs the fire now` : 'Nobody directs the guns any more', 2, 5);
    if (!m.spotter && !m.byMap && !m.smoke && ownNear(b, m.side, m.at.x, m.at.y, plan.error * 1.2 + 25)) return done();
  }
  if (kind === 'flares') {
    b.flares.push({ x: m.at.x + m.ex + g() * 10, y: m.at.y + m.ey + g() * 10, radius: 110, until: b.tick + 420 });
    b.tell({ type: 'flare', at: { ...m.at }, seconds: 42 });
    m.next = b.tick + 300;
    return --m.left > 0 ? true : done();
  }
  if (kind === 'airStrike') {
    if (m.phase === 'waiting') {
      comeIn(b, m);
      return true;
    }
    for (let i = 0; i < 2; i++) {
      const far = m.miss! + (i - 0.5) * 14 + g() * 7;
      const wide = g() * 6;
      fall(b, m, m.at.x + Math.sin(m.heading!) * far + Math.cos(m.heading!) * wide, m.at.y + Math.cos(m.heading!) * far - Math.sin(m.heading!) * wide, DROP + i * 5, { ...KINDS.bomb, dig: 3.2 }, 'heavy');
    }
    everybodyDown(b, m.at, 130, DROP + 12);
    return done();
  }
  const shell = kind === 'howitzerBattery' ? KINDS.howitzer : KINDS.mortar;
  const size = kind === 'howitzerBattery' ? 'heavy' : 'mortar';
  // He does not see where they land, and own men are close enough to be under them: no observer lets twenty shells go into that.
  if (m.phase !== 'effect' && m.ranged > 0 && !m.seen && !m.byMap && !m.smoke && m.spotter && ownNear(b, m.side, m.at.x, m.at.y, plan.error * 1.2 + 25)) {
    b.shout(m.spotter, 'Check fire! I cannot see where they land, and our own men are too close', 3, 5);
    // The guns have fired one round. They wait for a better call, but not again and again.
    if (!a.checked) a.missions++;
    a.checked = true;
    return done();
  }
  if (m.phase !== 'effect' && m.ranged < plan.ranging) {
    m.phase = 'ranging';
    fall(b, m, m.at.x + m.ex + g() * 6, m.at.y + m.ey + g() * 6, 20, shell, size);
    m.ranged++;
    m.next = b.tick + 230;
    // The spotter must see the shell land to correct it. If he cannot, the error stays.
    if (m.spotter && !m.spotter.gone && overlooks(b, m.spotter, m.at)) {
      m.ex *= 0.3;
      m.ey *= 0.3;
      m.seen = true;
    } else if (m.spotter) b.shout(m.spotter, 'I cannot see where they land', 3, 40);
    return true;
  }
  if (m.phase !== 'effect') {
    m.phase = 'effect';
    if (m.spotter && !m.spotter.gone) b.shout(m.spotter, 'Fire for effect', 2, 5);
  }
  // The shells in the air still come down when they hear that it goes wrong.
  if (m.stop && b.tick >= m.stop) return done();
  const x = m.at.x + m.ex + g() * m.radius * 0.6;
  const y = m.at.y + m.ey + g() * m.radius * 0.6;
  fall(b, m, x, y, 12, shell, size);
  if (!m.smoke && !m.stop) {
    const hit = ownNear(b, m.side, x, y, size === 'heavy' ? 20 : 12);
    if (hit) m.among = (m.among ?? 0) + 1;
    if (hit && m.among! >= 2) {
      const radio = commands(b, hit) || b.teams.some((t) => t.side === m.side && !t.gone && commands(b, t) && dist(t.centre, hit.centre) < 75);
      m.stop = b.tick + (radio ? 60 : 160);
      b.shout(hit, 'Cease fire! Cease fire! You are hitting your own men!', 3, 5);
    }
  }
  m.next = b.tick + Math.max(2, Math.round((plan.seconds * 10) / plan.rounds * b.rngFire.range(0.4, 1.6)));
  return --m.left > 0 ? true : done();
}

/** Ticks from the first sound of the engines to the bombs, and from the bombs leaving the aircraft to the ground. */
const HEARD = 110;
const DROP = 30;

/** Low over the trees, along the front and not across it, so that what misses does not fall among their own. A bomb that misses falls too short or too far, seldom to the side. */
function comeIn(b: State, m: Mission): void {
  const side = b.rngFire.chance(0.5) ? 1 : -1;
  m.heading = headingTo(homeOf(b, m.side), m.at) + side * (Math.PI / 2 - b.rngFire.range(0, 0.5));
  m.miss = Math.hypot(m.ex, m.ey) * (b.rngFire.chance(0.5) ? 1 : -1);
  m.phase = 'effect';
  m.next = b.tick + HEARD - DROP;
  b.tell({ type: 'aircraft', at: { ...m.at }, ticks: HEARD, heading: m.heading });
  for (const own of [false, true]) {
    let voice: Team | null = null;
    for (const t of b.teams) if ((t.side === m.side) === own && !t.gone && t.men.some(able) && dist(t.centre, m.at) < (own ? 300 : 170) && (!voice || dist(t.centre, m.at) < dist(voice.centre, m.at))) voice = t;
    if (voice) b.shout(voice, own ? 'Here they come! Heads down!' : 'Aircraft! Get down!', own ? 2 : 3, 30);
  }
}

/** The howl of a diving aircraft leaves nobody on his feet, and nobody with his head over the edge. */
function everybodyDown(b: State, at: Vec2, reach: number, ticks: number): void {
  for (const m of b.men) {
    if (!able(m) || m.inside || dist(m, at) > reach) continue;
    m.duckUntil = Math.max(m.duckUntil, b.tick + ticks);
    m.up = false;
    m.pinned = Math.max(m.pinned, 0.3);
    if (m.inSlot || m.house >= 0 || m.rides) continue;
    m.pose = 'prone';
    if (m.busy === 0) {
      m.busy = ticks - 6;
      m.then = null;
    }
  }
}

function fall(b: State, m: Mission, x: number, y: number, after: number, shell: { radius: number; fragments: number; dig?: number }, size: 'mortar' | 'heavy'): void {
  b.shells.push({ tick: b.tick + after, x, y, up: 0, radius: m.smoke ? 8 : shell.radius, fragments: m.smoke ? 8 : shell.fragments, size, smoke: m.smoke ? 1 : 0, by: null, side: m.side, weapon: '', pen: 0, ...(shell.dig && !m.smoke ? { dig: shell.dig } : {}) });
}

export function runSupport(b: State): void {
  const list = missionsOf(b);
  for (let i = list.length - 1; i >= 0; i--) {
    const m = list[i]!;
    if (!(m.team ? runMortar(b, m) : runBattery(b, m))) list.splice(i, 1);
  }
  if (b.flares.length && b.tick % 10 === 0) b.flares = b.flares.filter((f) => f.until > b.tick);
}

// ---------------------------------------------------------------- charges

/** An engineer runs forward, lays the charge and runs back. False if there is nothing here to blow up, or nothing to do it with. */
export function blowGap(b: State, t: Team, goal: Vec2): boolean {
  const id = ['satchel', 'geballte', 'charge'].find((x) => (t.ammo[x] ?? 0) > 0);
  if (!id) return false;
  const house = nearHouse(b, goal);
  const line = b.world.lineNear(goal, 6);
  if (!house && !line) return false;
  // With the enemy right there it is an assault, not a demolition.
  if (b.known[t.side].some((k) => dist(k, goal) < 14 && k.level !== 'sound')) return false;
  let best: Man | null = null;
  const reach = (m: Man): number => dist(m, goal) + (m.trade === 'engineer' ? 0 : 20);
  for (const m of t.men) if (able(m) && m.busy === 0 && m.pinned < 0.5 && !m.leads && (!best || reach(m) < reach(best))) best = m;
  best ??= t.men.find((m) => able(m)) ?? null;
  if (!best) return false;
  const man = best;
  const spot = house ?? line!;
  const d = dist(man, spot) || 1;
  const stand = b.nav.free({ x: spot.x + ((man.x - spot.x) / d) * 1.4, y: spot.y + ((man.y - spot.y) / d) * 1.4 }, 4);
  if (!stand) return false;
  leaveSlot(man);
  if (!send(b, man, stand.x, stand.y, 0, 'run')) return false;
  man.dash = true;
  t.ammo[id]!--;
  const w = weapons[id]!;
  b.charges.push({ man, x: spot.x, y: spot.y, weapon: w, state: 'carried', until: b.tick + 900 });
  b.shout(t, 'Laying a charge', 2, 10);
  return true;
}

function nearHouse(b: State, p: Vec2): Vec2 | null {
  let best: Vec2 | null = null;
  let bestD = 4;
  for (const h of b.world.houses) {
    if (h.damage > 0.7) continue;
    const o = h.src.outline;
    o.forEach((a, i) => {
      const q = o[(i + 1) % o.length]!;
      const l2 = (q.x - a.x) ** 2 + (q.y - a.y) ** 2 || 1;
      const s = clamp(((p.x - a.x) * (q.x - a.x) + (p.y - a.y) * (q.y - a.y)) / l2, 0.1, 0.9);
      const e = { x: a.x + (q.x - a.x) * s, y: a.y + (q.y - a.y) * s };
      const d = dist(e, p);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    });
  }
  return best;
}

export function runCharges(b: State): void {
  for (let i = b.charges.length - 1; i >= 0; i--) {
    const c = b.charges[i]!;
    const m = c.man;
    if (c.state === 'carried') {
      if (!able(m) || b.tick > c.until) {
        // He fell on the way. The charge lies beside him, and the team has one less.
        b.charges.splice(i, 1);
        continue;
      }
      if (m.way.length || m.busy > 0) continue;
      if (dist(m, c) > 4) {
        if (!send(b, m, c.x, c.y, 0, 'run')) b.charges.splice(i, 1);
        continue;
      }
      m.act = 'setup';
      m.busy = 35;
      c.state = 'laid';
      c.until = b.tick + 35 + 70;
      m.then = () => {
        const t = m.team;
        const away = Math.atan2(m.x - c.x, m.y - c.y);
        const back = b.nav.free({ x: clamp(m.x + Math.sin(away) * 17, 1, b.world.W - 1), y: clamp(m.y + Math.cos(away) * 17, 1, b.world.H - 1) }, 4);
        if (back) send(b, m, back.x, back.y, 0, 'run');
        else takeCover(b, m, 15, null, 0);
        m.dash = true;
        t.phaseSince = b.tick;
      };
      continue;
    }
    if (b.tick < c.until) continue;
    b.charges.splice(i, 1);
    b.shells.push({ tick: b.tick, x: c.x, y: c.y, up: 0.3, radius: c.weapon.blast!.radius, fragments: c.weapon.blast!.fragments, size: 'charge', smoke: 0.4, by: m, side: m.side, weapon: c.weapon.id, pen: 60, opens: 4.5 });
  }
}
