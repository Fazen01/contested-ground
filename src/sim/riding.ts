import type { OrderReply } from '../shared/index.ts';
import { wound } from './fire.ts';
import { leaveSlot, send } from './men.ts';
import { visibleNow } from './see.ts';
import type { ActiveOrder, Man, State, Team, Vehicle } from './state.ts';
import { able, fit, manned } from './state.ts';
import { begin, say, settle, stopHere } from './teams.ts';
import { stopVehicle } from './vehicles.ts';

/**
 * Riflemen on the back of a tank or in a half-track. It is fast and spares the legs, and it is deadly to stay on once somebody shoots.
 * Whoever sees the enemy close by or hears bullets jumps off by himself.
 */
const no = (reason: string): OrderReply => ({ ok: false, reason });
const goes = (v: Vehicle): boolean => (v.state === 'ok' || v.state === 'gunDisabled') && manned(v.team);

/** An order to go to an own vehicle means: climb on. Null if the id is no own vehicle. */
export function board(b: State, t: Team, id: string): OrderReply | null {
  const host = b.teams.find((x) => x.id === id && x.side === t.side && x.vehicle);
  if (!host) return null;
  const v = host.vehicle!;
  if (!goes(v)) return no(`The ${v.def.name} goes nowhere any more`);
  if (t.tpl.kind === 'gun' || t.tpl.kind === 'mortar') return no('They cannot climb up with that weapon');
  if (!v.def.carries) return no(`Nobody can hold on to a ${v.def.name}`);
  const men = t.men.filter(able).length;
  const room = v.def.carries - b.men.filter((m) => m.rides === v && fit(m) && m.team !== t).length;
  if (men > room) return no(room > 0 ? `There is only room for ${room} men` : 'There are already men on it');
  if (t.riding === v) return { ok: true, warnings: [] };
  t.queue = [];
  begin(b, t, { kind: 'move', path: [{ x: v.x, y: v.y }], board: id });
  return { ok: true, warnings: v.speed > 0.5 ? ['It is moving. They can only climb on when it stands still'] : [] };
}

/** The last metres to the vehicle, and up. True while this decides what the team does. */
export function boarding(b: State, t: Team, o: ActiveOrder): boolean {
  const v = b.teams.find((x) => x.id === o.board)?.vehicle;
  if (!v || !goes(v)) {
    b.shout(t, 'It goes nowhere any more. We stay on foot', 2);
    stopHere(b, t);
    return true;
  }
  const men = t.men.filter(able);
  const d = Math.min(...men.map((m) => Math.hypot(m.x - v.x, m.y - v.y)));
  const goal = o.path[0]!;
  if (d > 22 && t.phase !== 'settling') {
    // It has driven on: after it, but not for ever.
    if (Math.hypot(goal.x - v.x, goal.y - v.y) > 15 && b.tick - t.phaseSince > 80) {
      if (d > 220) {
        b.shout(t, 'They have driven off without us', 2);
        stopHere(b, t);
      } else begin(b, t, { ...o, path: [{ x: v.x, y: v.y }] });
    }
    return false;
  }
  t.phase = 'settling';
  // The driver waits for them.
  v.halt = Math.max(v.halt, b.tick + 25);
  const reach = v.def.size.length / 2 + 2.2;
  men.forEach((m, i) => {
    if (m.rides || m.busy > 0) return;
    if (Math.hypot(m.x - v.x, m.y - v.y) < reach && Math.abs(v.speed) < 0.4) {
      m.way = [];
      m.dash = false;
      leaveSlot(m);
      m.act = 'walk';
      m.busy = 14 + i * 3;
      m.then = () => {
        if (!goes(v)) return;
        m.rides = v;
        place(b, m, v);
      };
    } else if (!m.way.length) {
      leaveSlot(m);
      const side = i % 2 ? 1 : -1;
      const p = b.nav.free({ x: v.x - Math.sin(v.heading) * 2 + Math.cos(v.heading) * side * (v.def.size.width / 2 + 0.9), y: v.y - Math.cos(v.heading) * 2 - Math.sin(v.heading) * side * (v.def.size.width / 2 + 0.9) }, 3);
      if (p) send(b, m, p.x, p.y, 0, 'run', 8000);
    }
  });
  say(t, 'Climbing on', 'busy');
  if (men.length && men.every((m) => m.rides)) {
    t.order = null;
    t.track = [];
    t.phase = 'rest';
    t.phaseSince = b.tick;
    t.riding = v;
    b.shout(t, `All on the ${v.def.name}`, 1, 10);
  } else if (b.tick - t.phaseSince > 700) {
    b.shout(t, 'We cannot get on', 2);
    getOff(b, t);
  }
  return true;
}

/** Once a second for a team that rides. */
export function ride(b: State, t: Team): void {
  const v = t.riding!;
  t.centre = { x: v.x, y: v.y };
  if (!t.men.some((m) => m.rides === v)) {
    t.riding = null;
    return;
  }
  // Behind the plates of a half-track rifle bullets are only a noise. They stay in until somebody is hit or the enemy is close.
  const plates = v.def.kind === 'halftrack';
  // On a tank a stray bullet from far away only makes them press themselves against the steel. In half a minute they are across.
  const on = t.men.filter((m) => m.rides === v);
  const hot = on.reduce((a, m) => a + m.pinned, 0) > on.length * 0.3;
  const shot = plates ? b.tick - t.lastHit < 15 || v.state === 'gunDisabled' : b.tick - t.lastHit < 15 || (b.tick - t.lastFire < 15 && hot) || b.tick - v.lastHit < 15 || b.tick - v.team.lastFired < 15;
  const seen = b.men.some((e) => e.side !== t.side && fit(e) && visibleNow(b, e) && Math.hypot(e.x - v.x, e.y - v.y) < (plates ? 65 : 110));
  if (!goes(v) || shot || seen) {
    getOff(b, t);
    b.shout(t, shot ? (plates ? 'Everybody out!' : 'Off the tank! Take cover') : seen ? 'There they are! Everybody off' : 'We walk from here', 2, 20);
    if ((shot || seen) && goes(v)) stayWithThem(b, v);
    return;
  }
  say(t, `Riding on the ${v.def.name}`, 'calm');
}

/** At the airfield two T-34 raced on alone after their riders had jumped off, and both were gone half a minute later. A tank without eyes beside it goes no further on its own. */
function stayWithThem(b: State, v: Vehicle): void {
  const o = v.team.order?.kind;
  if (o !== 'fast' && o !== 'move' && o !== 'advance') return;
  v.team.queue = [];
  stopVehicle(b, v.team);
  b.shout(v.team, 'Our riders are off. We stay with them until you say otherwise', 2, 60);
}

export function getOff(b: State, t: Team): void {
  const v = t.riding ?? t.men.find((m) => m.rides)?.rides ?? null;
  t.riding = null;
  if (t.order?.board) {
    t.order = null;
    // One foot on the wheel, and down again.
    for (const m of t.men) {
      if (m.rides || m.busy <= 0 || m.act !== 'walk' || !m.then) continue;
      m.busy = 0;
      m.then = null;
    }
  }
  if (!v) return;
  if (Math.abs(v.speed) < 3) v.halt = Math.max(v.halt, b.tick + 12);
  let k = 0;
  for (const m of t.men) if (m.rides) jump(b, m, v, k++);
  settle(b, t, t.centre, v.heading, 'run', undefined, 12);
}

function jump(b: State, m: Man, v: Vehicle, k: number): void {
  const side = k % 2 ? 1 : -1;
  const back = -v.def.size.length / 2 + Math.floor(k / 2) * 1.5;
  const out = v.def.size.width / 2 + 1.1;
  const x = v.x + Math.sin(v.heading) * back + Math.cos(v.heading) * out * side;
  const y = v.y + Math.cos(v.heading) * back - Math.sin(v.heading) * out * side;
  const p = b.nav.free({ x, y }, 5) ?? { x, y };
  m.rides = null;
  Object.assign(m, { x: p.x, y: p.y, z: b.world.ground(p.x, p.y), house: b.world.houseAt(p.x, p.y), floor: 0, lastMoved: b.tick, up: true, busy: 0, way: [], track: -1 });
  m.then = null;
}

function place(b: State, m: Man, v: Vehicle): void {
  const on = b.men.filter((x) => x.rides === v).indexOf(m);
  const back = -0.4 - Math.floor(on / 2) * 0.62;
  const side = (on % 2 ? 1 : -1) * v.def.size.width * 0.26;
  m.x = v.x + Math.sin(v.heading) * back + Math.cos(v.heading) * side;
  m.y = v.y + Math.cos(v.heading) * back - Math.sin(v.heading) * side;
  m.z = v.z + v.def.size.height * (v.def.kind === 'halftrack' ? 0.35 : 0.58);
  m.heading = v.heading + (on % 2 ? 0.9 : -0.9);
  m.pose = 'crouch';
  m.up = true;
  m.act = 'idle';
  m.house = -1;
  m.floor = 0;
  m.gait = 'walk';
  if (Math.abs(v.speed) > 0.3) m.lastMoved = b.tick;
}

/** Every tick, after the vehicles have moved. */
export function carryRiders(b: State): void {
  for (const m of b.men) {
    const v = m.rides;
    if (!v) continue;
    if (!fit(m) || m.mood === 'fleeing' || m.mood === 'frozen') {
      jump(b, m, v, m.id);
      continue;
    }
    if (v.state === 'knockedOut' || v.state === 'burning') {
      jump(b, m, v, m.id);
      if (b.rngFire.chance(0.3)) wound(b, m, null, v.x, v.y, false);
      continue;
    }
    place(b, m, v);
  }
}
