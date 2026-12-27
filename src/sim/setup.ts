import type { Placement, Side, SoldierRecord, TeamRecord, TeamTemplate, Vec2, WeaponDef } from '../shared/index.ts';
import { clamp, dist, headingTo, startZones as startZonesOf } from '../shared/index.ts';
import { templates } from './data/templates.ts';
import { vehicles } from './data/vehicles.ts';
import { weapons } from './data/weapons.ts';
import { emptyBook } from './deeds.ts';
import { experienceLevel } from './raise.ts';
import type { Man, State, Team } from './state.ts';
import { SIDES, enemyOf, fit, teamCentre } from './state.ts';
import { claim, homeOf } from './men.ts';
import { note } from './see.ts';
import { settle } from './teams.ts';
import { postWatch } from './watch.ts';
import { hide } from './locals.ts';
import { inPolygon } from './world.ts';

/** Puts both sides on the ground before the battle. */

export function raiseSides(b: State): void {
  for (const side of SIDES) for (const rec of b.setup.forces[side].teams) addTeam(b, side, rec);
  for (const side of SIDES) deploy(b, side);
  // Now that everybody stands somewhere, the way home can be judged better.
  b.home = {};
  postWatch(b);
  hide(b);
  for (const side of SIDES) patrolReport(b, side, b.setup.forces[side].scouted ?? 0);
}

/** What the night patrol brought back: somebody is about there. The nearest ones, because it did not get further. */
function patrolReport(b: State, side: Side, share: number): void {
  if (share <= 0) return;
  const own = b.teams.filter((t) => t.side === side && !t.vehicle);
  const foes = b.teams.filter((t) => t.side !== side && t.men.length);
  const far = (t: Team): number => Math.min(...own.map((o) => dist(o.centre, t.centre)), 9999);
  foes.sort((p, q) => far(p) - far(q));
  for (const t of foes.slice(0, Math.round(foes.length * clamp(share, 0, 1)))) {
    const k = note(b, side, t, t.centre.x, t.centre.y, b.rngSee.range(15, 25), 'suspected', false);
    if (!k) continue;
    k.guess = t.vehicle ? 'vehicle' : t.tpl.kind === 'machineGun' && b.rngSee.chance(0.6) ? 'machineGun' : 'infantry';
    // They remember it for ten minutes, not only for as long as a noise.
    k.lastSign = 6000;
  }
}

export function addTeam(b: State, side: Side, record: TeamRecord): Team {
  // The setup must stay as it is, so that the same setup can be played again.
  const rec = structuredClone(record);
  const tpl = templates[rec.template];
  if (!tpl) throw new Error(`Unknown team type: ${rec.template}`);
  const start = { ...rec.ammo };
  start['total'] = Object.values(rec.ammo).reduce((a, n) => a + n, 0);
  const t: Team = {
    rec, id: rec.id, side, tpl, men: [], order: null, queue: [], delay: 0, phase: 'rest', phaseSince: 0, track: [], way: null, facing: 0, centre: { x: 0, y: 0 },
    openFireAt: 30, holdFire: false, fireAt: null, ammo: { ...rec.ammo }, start, status: { text: 'Ready', tone: 'calm' }, inCommand: true, lastFired: -9999, lastFire: -9999,
    fireFrom: null, broken: false, dig: 0, half: 0, halfSince: 0, told: {}, settledAt: 0, vehicle: null, gone: false, tries: 0, boundTo: 0, asked: 0, gunLeft: null, sent: null, regroup: null, shelled: [], back: null, gunned: null, ducked: null, inFight: false, rapid: false, sprung: -9999, lastBurst: -9999, hitBy: 0, dozes: false, wakeAt: 0, woke: -9999, lone: false, joined: null, riding: null, lastHit: -9999, shifted: -9999,
  };
  const morale = b.setup.forces[side].morale;
  const arms = whoHasWhat(rec, tpl);
  rec.soldiers.forEach((s, i) => {
    if (s.health !== 'fit' && s.health !== 'lightWound') return;
    const weapon = weapons[arms.get(s) ?? s.weapon] ?? weapons['m1']!;
    const level = experienceLevel(s.experience);
    const base = clamp(0.34 + 0.42 * s.traits.nerve + 0.045 * level + (morale - 0.7) * 0.4 + (rec.cohesion - 0.6) * 0.15, 0.2, 0.98);
    const m: Man = {
      rec: s, id: b.men.length, team: t, side, level, trade: tpl.kind, leads: i === 0, x: 0, y: 0, house: -1, floor: 0, z: 0, heading: 0, pose: 'crouch', up: true, duckUntil: 0, slot: null,
      inSlot: false, hole: 0, health: 'fit', hurt: s.health === 'lightWound', bleedOut: 0, pinned: 0, led: 0.4, nerve: base, base, mood: 'steady', moodSince: 0, tired: clamp(rec.fatigue * 0.7, 0, 0.8),
      weapon, mag: 0, ready: weapon.setupSeconds === 0, act: 'idle', busy: 0, then: null, way: [], gait: 'walk', track: -1, dash: false, target: null, spot: null, aimed: 0, sees: 0, nextShot: b.rngMen.int(0, 30),
      lastShot: -9999, aimX: 0, aimY: 0, hot: 0, lastMoved: -9999, lastNearMiss: -9999, fireFrom: null, known: 0, knownAt: -9999, kills: 0, shots: 0, helped: 0, brave: 0, halted: false, fetch: null, taken: false,
      helps: null, lifts: false, rides: null, solo: null, errand: null, book: emptyBook(), carries: null, carriedBy: null, guards: null, guard: null, sent: false, captured: false, safe: false, lastCause: '', lastHitTick: 0, notes: [],
      lastCover: -9999, rests: false, waited: 0, inside: false, gone: false,
    };
    const load = Math.min(weapon.magazine, t.ammo[weapon.id] ?? 0);
    m.mag = load;
    t.ammo[weapon.id] = (t.ammo[weapon.id] ?? 0) - load;
    t.men.push(m);
    b.men.push(m);
  });
  if (!t.men.some((m) => m.leads) && t.men[0]) t.men[0].leads = true;
  const def = tpl.vehicle ? vehicles[tpl.vehicle] : undefined;
  if (def) {
    t.vehicle = { def, team: t, x: 0, y: 0, z: 0, heading: 0, turret: 0, speed: 0, state: 'ok', known: 0, knownAt: -9999, way: [], back: false, face: null, halt: 0, stood: -1, sought: -9999, roll: 0, blocked: 0, aim: null,
      aimed: 0, bracket: 0, shift: null, masked: -9999, loaded: 0, mgNext: def.guns.slice(1).map(() => 0), driverGone: 0, lastHit: -9999, hitFrom: null, trail: [], retreat: 0, yields: null };
    b.vehicles.push(t.vehicle);
    for (const m of t.men) m.inside = true;
  }
  b.teams.push(t);
  return t;
}

/** What a team cannot do without, the most important first, and how many men it takes at least. */
const HEAVY: [WeaponDef['kind'], number][] = [['atGun', 2], ['mortar', 2], ['mmg', 2], ['lmg', 1], ['rocket', 1], ['autoRifle', 1]];

/** The gun belongs to the team and not to the man. When its gunner has not come back from the last battle, the next one has it on his shoulder this morning. */
function whoHasWhat(rec: TeamRecord, tpl: TeamTemplate): Map<SoldierRecord, string> {
  const out = new Map<SoldierRecord, string>();
  if (tpl.vehicle) return out;
  const men = rec.soldiers.filter((s) => s.health === 'fit' || s.health === 'lightWound');
  for (const [kind, needs] of HEAVY) {
    const seats = tpl.crew.map((c) => c.weapon).filter((w) => weapons[w]?.kind === kind);
    for (const w of men.map((s) => s.weapon)) if (seats.includes(w)) seats.splice(seats.indexOf(w), 1);
    for (const w of seats) {
      if (men.length < needs) break;
      const plain = men.filter((s) => !out.has(s) && s.role !== 'medic' && !HEAVY.some(([k]) => k === weapons[s.weapon]?.kind) && (men.length <= needs || s !== rec.soldiers[0]));
      const next = plain.find((s) => s.role === 'assistant') ?? plain.find((s) => s.role === 'loader') ?? plain.sort((p, q) => q.traits.aim - p.traits.aim)[0];
      if (next) out.set(next, w);
    }
  }
  return out;
}

const area = (p: Vec2[]): number => Math.abs(p.reduce((s, a, i) => s + a.x * p[(i + 1) % p.length]!.y - p[(i + 1) % p.length]!.x * a.y, 0)) / 2;
const startZones = (b: State, side: Side) => startZonesOf(b.map, b.setup.attacker === side ? 'attacker' : 'defender');

export function insideZone(b: State, side: Side, p: Vec2): boolean {
  const z = startZones(b, side);
  return !z.length || z.some((q) => inPolygon(q.outline, p.x, p.y));
}

/** The nearest sensible spot inside the own zone. */
export function pullIntoZone(b: State, side: Side, p: Vec2): Vec2 {
  let at = { x: clamp(p.x, 2, b.world.W - 2), y: clamp(p.y, 2, b.world.H - 2) };
  if (!insideZone(b, side, at)) {
    let best: Vec2 | null = null;
    let bestD = Infinity;
    for (const z of startZones(b, side)) {
      const c = middle(z.outline);
      z.outline.forEach((a, i) => {
        const q = z.outline[(i + 1) % z.outline.length]!;
        const l2 = (q.x - a.x) ** 2 + (q.y - a.y) ** 2 || 1;
        const t = clamp(((at.x - a.x) * (q.x - a.x) + (at.y - a.y) * (q.y - a.y)) / l2, 0, 1);
        const e = { x: a.x + (q.x - a.x) * t, y: a.y + (q.y - a.y) * t };
        const d = dist(e, at);
        if (d < bestD) {
          bestD = d;
          const to = dist(e, c) || 1;
          best = { x: e.x + ((c.x - e.x) / to) * 5, y: e.y + ((c.y - e.y) / to) * 5 };
        }
      });
    }
    if (best) at = best;
  }
  return b.nav.free(at, 14) ?? at;
}

const middle = (p: Vec2[]): Vec2 => ({ x: p.reduce((s, q) => s + q.x, 0) / p.length, y: p.reduce((s, q) => s + q.y, 0) / p.length });

export function deploy(b: State, side: Side): void {
  const force = b.setup.forces[side];
  const teams = b.teams.filter((t) => t.side === side);
  const spots = teams.every((t) => force.placement?.[t.id]) ? null : autoSpots(b, side, teams);
  for (const t of teams) {
    const wish: Placement | undefined = force.placement?.[t.id];
    const at = wish ? pullIntoZone(b, side, wish.at) : spots!.get(t)!;
    const facing = wish?.facing ?? headingTo(at, homeOf(b, enemyOf(side)));
    putDown(b, t, at, facing);
    prepare(b, t);
  }
}

/** Sets a whole team down at once, everybody in his place. */
export function putDown(b: State, t: Team, at: Vec2, facing: number): void {
  t.facing = facing;
  t.centre = at;
  if (t.vehicle) {
    const others = b.vehicles.filter((v) => v !== t.vehicle && v.x > 0).map((v) => ({ x: v.x, y: v.y, r: 7 }));
    // Not into a field without a gate that is wide enough: it could never leave.
    at = b.roads.free(t.vehicle.def, at, 90, others, 'large') ?? b.roads.free(t.vehicle.def, at, 60, others) ?? at;
    t.centre = at;
    Object.assign(t.vehicle, { x: at.x, y: at.y, z: b.world.ground(at.x, at.y), heading: facing, turret: facing });
    for (const m of t.men) Object.assign(m, { x: at.x, y: at.y, z: t.vehicle.z, heading: facing });
    return;
  }
  for (const m of t.men) {
    if (m.slot) m.slot.owner = '';
    Object.assign(m, { x: at.x, y: at.y, slot: null, inSlot: false, way: [], floor: 0, house: b.world.houseAt(at.x, at.y), z: b.world.ground(at.x, at.y), heading: facing, hole: 0 });
  }
  settle(b, t, at, facing, 'walk', undefined, placeReach(t));
  for (const m of t.men) arriveNow(b, m);
  t.centre = teamCentre(t);
  t.phase = 'rest';
}

function arriveNow(b: State, m: Man): void {
  const last = m.way[m.way.length - 1];
  if (last) {
    m.x = last.x;
    m.y = last.y;
    m.floor = last.floor;
  }
  m.way = [];
  if (m.slot) claim(b, m, m.slot, 'walk');
  else {
    m.house = b.world.houseAt(m.x, m.y);
    m.z = b.world.ground(m.x, m.y);
    m.heading = m.team.facing;
  }
  m.ready = true;
}

/** How far apart a team is set down before the battle. */
export const placeReach = (t: Team): number => 10 + t.men.length * 0.9;

/** Whoever waits for an attack has at least scraped a hole. */
const digInOf = (b: State, side: Side): number => b.setup.forces[side].digIn ?? (b.setup.attacker === side ? 0 : 0.4);

/** How deep the holes are that a side has when the battle begins. */
export const holeAt = (b: State, side: Side): number => (digInOf(b, side) > 0 ? 0.25 + clamp(digInOf(b, side) * 1.1, 0, 1) * 0.9 : 0);

/** The trenches a team had when it was set down. When the player puts it somewhere else they go with it. */
const dugBy = new WeakMap<Team, Vec2[][]>();

/** After a team has been set down before the battle: its holes. */
export function prepare(b: State, t: Team): void {
  const digIn = digInOf(b, t.side);
  if (digIn <= 0 || t.vehicle) return;
  const old = dugBy.get(t);
  if (old?.length) b.scars.trenches = b.scars.trenches.filter((l) => !old.includes(l));
  const mine: Vec2[][] = [];
  dugBy.set(t, mine);
  t.dig = clamp(digIn * 1.1, 0, 1);
  for (const m of t.men) {
    if (m.house >= 0 || m.inSlot) continue;
    m.hole = holeAt(b, t.side);
    if (digIn > 0.7) mine.push([{ x: m.x - Math.cos(t.facing) * 1.5, y: m.y + Math.sin(t.facing) * 1.5 }, { x: m.x + Math.cos(t.facing) * 1.5, y: m.y - Math.sin(t.facing) * 1.5 }]);
  }
  b.scars.trenches.push(...mine);
}

/** Where teams go when nobody chose: defenders in good cover with a view, attackers behind cover close to the front of their zone. */
function autoSpots(b: State, side: Side, teams: Team[]): Map<Team, Vec2> {
  const out = new Map<Team, Vec2>();
  const zones = startZones(b, side);
  const foe = homeOf(b, enemyOf(side));
  const defends = b.setup.attacker !== side;
  type Spot = { p: Vec2; v: number; d: number; zone: number };
  const candidates: Spot[] = [];
  const whole: Vec2[] = [{ x: 0, y: 0 }, { x: b.world.W, y: 0 }, { x: b.world.W, y: b.world.H }, { x: 0, y: b.world.H }];
  const outlines = zones.length ? zones.map((z) => z.outline) : [whole];
  const total = outlines.reduce((s, o) => s + area(o), 0);
  outlines.forEach((outline, zone) => {
    const c = middle(outline);
    const f = headingTo(c, foe);
    const fx = Math.sin(f);
    const fy = Math.cos(f);
    const found: Spot[] = [];
    let far = -Infinity;
    for (let y = Math.min(...outline.map((p) => p.y)) + 6; y < Math.max(...outline.map((p) => p.y)); y += 11) {
      for (let x = Math.min(...outline.map((p) => p.x)) + 6; x < Math.max(...outline.map((p) => p.x)); x += 11) {
        const p = { x, y };
        if (x < 4 || y < 4 || x > b.world.W - 4 || y > b.world.H - 4 || !inPolygon(outline, x, y) || b.world.walk[b.world.index(x, y)]! <= 0) continue;
        let best = 0;
        let view = 0;
        let n = 0;
        for (const s of b.slots.near(p, 8)) {
          const v = b.slots.score(s, p, fx, fy, 0);
          if (v < 0.5) continue;
          n++;
          if (v > best) {
            best = v;
            if (defends) view = b.slots.viewTowards(s, fx, fy);
          }
        }
        const depth = (x - c.x) * fx + (y - c.y) * fy;
        found.push({ p, v: Math.min(1, n / 6) * 1.2 + best * 0.3 + view * 1.6, d: depth, zone });
        far = Math.max(far, depth);
      }
    }
    // From here on d = metres behind the front edge of the zone.
    for (const k of found) k.d = far - k.d;
    candidates.push(...found);
  });
  const goals = b.map.places;
  const given: { p: Vec2; kind: string; zone: number }[] = [];
  const order = [...teams].sort((p, q) => rank(q) - rank(p));
  for (const t of order) {
    const kind = t.tpl.kind;
    const back = kind === 'mortar' ? 110 : kind === 'companyHq' ? 70 : kind === 'platoonHq' ? 35 : kind === 'vehicle' ? 60 : defends ? 25 : 12;
    let best: Spot = candidates[0] ?? { p: middle(outlines[0]!), v: 0, d: 0, zone: 0 };
    let top = -Infinity;
    const crowd = outlines.map((o, i) => Math.max(0, given.filter((g) => g.zone === i).length + 1 - ((given.length + 1) * area(o)) / total - 0.5) * 1.6);
    for (const k of candidates) {
      let v = kind === 'mortar' || kind === 'vehicle' ? 0.3 * k.v : k.v;
      v -= Math.abs(k.d - back) / (defends ? 60 : 30) + (outlines.length > 1 ? crowd[k.zone]! : 0);
      if (defends) {
        const g = Math.min(...goals.map((x) => dist(x.at, k.p) / (0.6 + 0.4 * x.value)), 200);
        v -= Math.max(0, g - 40) / 90;
      }
      for (const g of given) {
        const d = dist(g.p, k.p);
        const space = defends ? 34 : 24;
        if (d < space) v -= (space - d) / 9;
        else if (g.kind === kind && kind === 'machineGun' && d < 70) v -= 0.6;
      }
      v += b.rng.range(0, 0.5);
      if (v > top) {
        top = v;
        best = k;
      }
    }
    given.push({ p: best.p, kind, zone: best.zone });
    out.set(t, best.p);
  }
  return out;
}

const rank = (t: Team): number => ({ machineGun: 9, gun: 8, rifle: 6, antiTank: 5, platoonHq: 4, companyHq: 3 } as Record<string, number>)[t.tpl.kind] ?? 2;

export const strengthOf = (t: Team): number => t.men.filter(fit).length;

/** Teams that come later, at a zone on the edge of the map. */
export function bringReserves(b: State): void {
  for (const side of SIDES) {
    b.setup.forces[side].reserves.forEach((r, i) => {
      const key = `${side}${i}`;
      if (b.arrived.has(key) || b.tick < r.afterMinutes * 600 || b.withdrawing[side]) return;
      b.arrived.add(key);
      const zone = b.map.zones.find((z) => z.name === r.zone) ?? startZones(b, side)[0];
      const at = zone ? middle(zone.outline) : homeOf(b, side);
      const facing = headingTo(at, homeOf(b, enemyOf(side)));
      r.teams.forEach((rec, k) => {
        const t = addTeam(b, side, rec);
        const off = (k - (r.teams.length - 1) / 2) * 13;
        const spot = b.nav.free({ x: clamp(at.x + Math.cos(facing) * off, 3, b.world.W - 3), y: clamp(at.y - Math.sin(facing) * off, 3, b.world.H - 3) }, 14) ?? at;
        putDown(b, t, spot, facing);
        if (k === 0) b.shout(t, `Reserves have arrived${zone ? `: ${zone.name}` : ''}`, 3, 1);
      });
    });
  }
}
