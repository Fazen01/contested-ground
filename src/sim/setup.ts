import type { Placement, Side, TeamRecord, Vec2 } from '../shared/index.ts';
import { clamp, dist, headingTo } from '../shared/index.ts';
import { templates } from './data/templates.ts';
import { vehicles } from './data/vehicles.ts';
import { weapons } from './data/weapons.ts';
import { experienceLevel } from './raise.ts';
import type { Man, State, Team } from './state.ts';
import { SIDES, enemyOf, fit, teamCentre } from './state.ts';
import { claim, homeOf } from './men.ts';
import { settle } from './teams.ts';
import { inPolygon } from './world.ts';

/** Puts both sides on the ground before the battle. */

export function raiseSides(b: State): void {
  for (const side of SIDES) for (const rec of b.setup.forces[side].teams) addTeam(b, side, rec);
  for (const side of SIDES) deploy(b, side);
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
    fireFrom: null, broken: false, dig: 0, half: 0, halfSince: 0, told: {}, settledAt: 0, vehicle: null, gone: false, tries: 0, boundTo: 0, asked: 0, inFight: false,
  };
  const morale = b.setup.forces[side].morale;
  rec.soldiers.forEach((s, i) => {
    if (s.health !== 'fit' && s.health !== 'lightWound') return;
    const weapon = weapons[s.weapon] ?? weapons['m1']!;
    const level = experienceLevel(s.experience);
    const base = clamp(0.34 + 0.42 * s.traits.nerve + 0.045 * level + (morale - 0.7) * 0.4 + (rec.cohesion - 0.6) * 0.15, 0.2, 0.98);
    const m: Man = {
      rec: s, id: b.men.length, team: t, side, level, leads: i === 0, x: 0, y: 0, house: -1, floor: 0, z: 0, heading: 0, pose: 'crouch', up: true, duckUntil: 0, slot: null,
      inSlot: false, hole: 0, health: 'fit', hurt: s.health === 'lightWound', bleedOut: 0, pinned: 0, nerve: base, base, mood: 'steady', moodSince: 0, tired: clamp(rec.fatigue * 0.7, 0, 0.8),
      weapon, mag: 0, ready: weapon.setupSeconds === 0, act: 'idle', busy: 0, then: null, way: [], gait: 'walk', track: -1, dash: false, target: null, spot: null, aimed: 0, sees: 0, nextShot: b.rngMen.int(0, 30),
      lastShot: -9999, lastMoved: -9999, lastNearMiss: -9999, fireFrom: null, known: 0, knownAt: -9999, kills: 0, shots: 0, helped: 0, brave: 0, halted: false, fetch: null, taken: false,
      lastCover: -9999, inside: false, gone: false,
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
    t.vehicle = { def, team: t, x: 0, y: 0, z: 0, heading: 0, turret: 0, speed: 0, state: 'ok', known: 0, knownAt: -9999, way: [], back: false, face: null, halt: 0, blocked: 0, aim: null,
      aimed: 0, bracket: 0, loaded: 0, mgNext: def.guns.slice(1).map(() => 0), driverGone: 0, lastHit: -9999, hitFrom: null, trail: [], retreat: 0 };
    b.vehicles.push(t.vehicle);
    for (const m of t.men) m.inside = true;
  }
  b.teams.push(t);
  return t;
}

const zonesOf = (b: State, side: Side) => b.map.zones.filter((z) => z.role === (b.setup.attacker === side ? 'attacker' : 'defender'));
/** The first zone of each side is the main one. The others are small places at the edge where reserves arrive. */
const mainZone = (b: State, side: Side) => zonesOf(b, side).slice(0, 1);

export function insideZone(b: State, side: Side, p: Vec2): boolean {
  const z = zonesOf(b, side);
  return !z.length || z.some((q) => inPolygon(q.outline, p.x, p.y));
}

/** The nearest sensible spot inside the own zone. */
export function pullIntoZone(b: State, side: Side, p: Vec2): Vec2 {
  let at = { x: clamp(p.x, 2, b.world.W - 2), y: clamp(p.y, 2, b.world.H - 2) };
  if (!insideZone(b, side, at)) {
    let best: Vec2 | null = null;
    let bestD = Infinity;
    for (const z of zonesOf(b, side)) {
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
    if ((force.digIn ?? 0) > 0 && !t.vehicle) prepare(b, t, force.digIn!);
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
  settle(b, t, at, facing, 'walk', undefined, 14);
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

function prepare(b: State, t: Team, digIn: number): void {
  t.dig = clamp(digIn * 1.1, 0, 1);
  for (const m of t.men) {
    if (m.house >= 0 || m.inSlot) continue;
    m.hole = 0.25 + t.dig * 0.9;
    if (digIn > 0.7) b.scars.trenches.push([{ x: m.x - Math.cos(t.facing) * 1.5, y: m.y + Math.sin(t.facing) * 1.5 }, { x: m.x + Math.cos(t.facing) * 1.5, y: m.y - Math.sin(t.facing) * 1.5 }]);
  }
}

/** Where teams go when nobody chose: defenders in good cover with a view, attackers behind cover close to the front of their zone. */
function autoSpots(b: State, side: Side, teams: Team[]): Map<Team, Vec2> {
  const out = new Map<Team, Vec2>();
  const zones = mainZone(b, side);
  const foe = homeOf(b, enemyOf(side));
  const defends = b.setup.attacker !== side;
  const outline = zones.flatMap((z) => z.outline);
  const lo = { x: Math.min(...outline.map((p) => p.x), b.world.W), y: Math.min(...outline.map((p) => p.y), b.world.H) };
  const hi = { x: Math.max(...outline.map((p) => p.x), 0), y: Math.max(...outline.map((p) => p.y), 0) };
  const c = middle(outline.length ? outline : [{ x: b.world.W / 2, y: b.world.H / 2 }]);
  const f = headingTo(c, foe);
  const fx = Math.sin(f);
  const fy = Math.cos(f);
  const depth = (p: Vec2): number => (p.x - c.x) * fx + (p.y - c.y) * fy;
  const candidates: { p: Vec2; v: number; view: number; d: number }[] = [];
  let far = -Infinity;
  for (let y = lo.y + 6; y < hi.y; y += 11) {
    for (let x = lo.x + 6; x < hi.x; x += 11) {
      const p = { x, y };
      if (x < 4 || y < 4 || x > b.world.W - 4 || y > b.world.H - 4 || !insideZone(b, side, p) || b.world.walk[b.world.index(x, y)]! <= 0) continue;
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
      candidates.push({ p, v: Math.min(1, n / 6) * 1.2 + best * 0.3 + view * 1.6, view, d: depth(p) });
      far = Math.max(far, depth(p));
    }
  }
  const goals = b.map.places;
  const given: { p: Vec2; kind: string }[] = [];
  const order = [...teams].sort((p, q) => rank(q) - rank(p));
  for (const t of order) {
    const kind = t.tpl.kind;
    const back = kind === 'mortar' ? 110 : kind === 'companyHq' ? 70 : kind === 'platoonHq' ? 35 : kind === 'vehicle' ? 60 : defends ? 25 : 12;
    let best: Vec2 = c;
    let top = -Infinity;
    for (const k of candidates) {
      let v = kind === 'mortar' || kind === 'vehicle' ? 0.3 * k.v : k.v;
      v -= Math.abs(far - k.d - back) / (defends ? 60 : 30);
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
        best = k.p;
      }
    }
    given.push({ p: best, kind });
    out.set(t, best);
  }
  return out;
}

const rank = (t: Team): number => ({ machineGun: 9, gun: 8, rifle: 6, antiTank: 5, platoonHq: 4, companyHq: 3 } as Record<string, number>)[t.tpl.kind] ?? 2;

export const strengthOf = (t: Team): number => t.men.filter(fit).length;
