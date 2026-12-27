import type { OrderKind, OrderReply, Side, TeamOrder, Vec2 } from '../shared/index.ts';
import { clamp, dist, headingTo } from '../shared/index.ts';
import { kits } from './data/kit.ts';
import { weapons } from './data/weapons.ts';
import { friendInWay, throwGrenade } from './fire.ts';
import { takeWounded } from './care.ts';
import { fetchShells, goForWeapon } from './carriers.ts';
import { dare } from './daring.ts';
import { count, roused, tookIt, watchThem, whereabouts } from './deeds.ts';
import { stayBehind } from './errands.ts';
import { canSee, claim, dangerAt, drop, GUN_PUSH, gunPace, homeOf, leaveSlot, reaches, send, staysHidden, sheltered, takeCover } from './men.ts';
import { lull, seize } from './lull.ts';
import type { Way, WayWishes } from './nav.ts';
import { teamState } from './nerve.ts';
import { hunts, offerHunt } from './hunt.ts';
import { join, joining, offerJoin } from './join.ts';
import { askLeave, regroup, toldToStay, whoIsBack } from './plea.ts';
import { board, boarding, getOff, ride } from './riding.ts';
import { deadly, likelySpot, traps, visibleNow } from './see.ts';
import { duck, ducking } from './shelter.ts';
import type { Slot } from './slots.ts';
import type { ActiveOrder, Gait, Known, Man, State, Team, TrackPoint } from './state.ts';
import { able, commands, daringOf, fit, leaderOf, manned, teamCentre } from './state.ts';
import { blowGap, mortarOrder, mortarStatus, offerFire, offerGuns } from './support.ts';
import { stopVehicle, vehicleOrder, vehicleWay } from './vehicles.ts';
import { nightWatch, rouse, unseen } from './watch.ts';
import { throwBack, volley } from './whisper.ts';
import { big, compass, gunName, lower, pinnedBy, whoFires } from './words.ts';
import { segDistance } from './world.ts';

/** What a team does with an order: how it goes, when it stops, when it goes on, and what it says about it. */

const STEP = 4;
const MOVES = new Set<OrderKind>(['move', 'fast', 'sneak', 'advance', 'assault', 'fallBack']);

// ---------------------------------------------------------------- taking orders

export function giveTeamOrder(b: State, side: Side, o: TeamOrder): OrderReply {
  const warnings: string[] = [];
  let refused = '';
  let taken = 0;
  o.teams.forEach((id, i) => {
    const t = b.teams.find((x) => x.id === id && x.side === side);
    if (!t) {
      refused ||= 'No such team';
      return;
    }
    const r = orderOne(b, t, o, o.teams.length > 1 ? i : -1, o.teams.length);
    if (r.ok) {
      taken++;
      for (const w of r.warnings) if (!warnings.includes(w)) warnings.push(w);
    } else {
      refused ||= r.reason;
      if (o.teams.length > 1) warnings.push(`${t.tpl.name}: ${r.reason}`);
      if (b.tick > 0 && t.men.some(able)) b.shout(t, r.reason, 2, 15);
    }
  });
  return taken ? { ok: true, warnings } : { ok: false, reason: refused || 'No team was given' };
}

const no = (reason: string): OrderReply => ({ ok: false, reason });

function orderOne(b: State, t: Team, o: TeamOrder, place: number, of: number): OrderReply {
  if (t.gone) return no('This team has left the field');
  const s = teamState(t);
  if (s.left === 0) return no('Nobody is left');
  if (o.order === 'cancel') {
    t.queue = [];
    if (manned(t)) stopVehicle(b, t);
    else if (t.riding || t.men.some((m) => m.rides)) getOff(b, t);
    else stopHere(b, t);
    return { ok: true, warnings: [] };
  }
  if (!manned(t) && (t.broken || s.able === 0)) return no('They have had enough. They need time and a leader near them');
  let path = (o.path ?? []).map((p) => ({ x: clamp(p.x, 1, b.world.W - 1), y: clamp(p.y, 1, b.world.H - 1) }));
  if (place >= 0 && MOVES.has(o.order) && path.length) {
    // Several teams to one point: beside each other, not on top of each other.
    const end = path[path.length - 1]!;
    const from = path.length > 1 ? path[path.length - 2]! : t.centre;
    const a = headingTo(from, end);
    const shift = (place - (of - 1) / 2) * 16;
    path = path.map((p) => ({ x: clamp(p.x + Math.cos(a) * shift, 1, b.world.W - 1), y: clamp(p.y - Math.sin(a) * shift, 1, b.world.H - 1) }));
  }
  if ((o.order === 'move' || o.order === 'fast' || o.order === 'sneak') && o.targetTeam && !t.vehicle) {
    const reply = (o.order === 'move' ? board(b, t, o.targetTeam) : null) ?? join(b, t, o.targetTeam, o.order);
    if (reply) return reply;
  }
  if ((o.order === 'hold' || o.order === 'ambush') && !path.length) toldToStay(b, t);
  // Told to stay where they are, they go on sleeping. For everything else they get up.
  if (t.dozes && !((o.order === 'hold' || o.order === 'ambush') && !path.length)) rouse(b, t, true);
  t.back = null;
  t.regroup = null;
  const order: ActiveOrder = { kind: o.order, path };
  if (o.targetTeam) order.contact = o.targetTeam;
  if (o.facing !== undefined) order.facing = o.facing;
  if (o.openFireAt !== undefined) order.openFireAt = o.openFireAt;
  if (o.signal) order.signal = o.signal;
  const target = path[path.length - 1];
  if ((o.order === 'fire' || o.order === 'smoke' || o.order === 'assault') && target) order.target = target;
  if ((o.order === 'fire' || o.order === 'smoke') && !target) {
    const k = b.known[t.side].find((x) => x.id === o.targetTeam);
    if (!k) return no('They are not there any more');
    order.target = { x: k.x, y: k.y };
  }
  if (t.vehicle) return manned(t) ? vehicleOrder(b, t, order, !!o.queue) : no('Their vehicle is lost. The crew is on its way back');
  if (t.tpl.kind === 'mortar' && (o.order === 'fire' || o.order === 'smoke')) {
    const reply = mortarOrder(b, t, order, true);
    if (!reply.ok) return reply;
    if (o.queue && (t.order || t.queue.length)) t.queue.push(order);
    else if (order.signal) t.queue = [order];
    else {
      t.queue = [];
      mortarOrder(b, t, order);
    }
    return reply;
  }
  const gun = t.men.find((m) => able(m) && m.weapon.kind === 'atGun');

  const warnings: string[] = [];
  if (o.order === 'fallBack' && !target) order.path = [retreatPoint(b, t)];
  if (MOVES.has(o.order) && !order.path.length) return no('Say where to');
  if (o.queue && (t.order || t.queue.length)) {
    const before = [...t.queue].reverse().find((x) => x.path.length) ?? (t.order?.path.length ? t.order : null);
    if (order.path.length && !findWay(b, t, order, before?.path[before.path.length - 1])) return no('There is no way to get there');
    t.queue.push(order);
    return { ok: true, warnings };
  }
  if (MOVES.has(o.order) || ((o.order === 'hold' || o.order === 'ambush') && target)) {
    const way = findWay(b, t, order);
    if (!way) return no('There is no way to get there');
    order.way = way;
    order.wayAt = { ...b.stamp(), x: t.centre.x, y: t.centre.y };
    if (gun) {
      const hurry = o.order === 'fast' || o.order === 'fallBack' || o.order === 'assault' || o.order === 'sneak';
      const seconds = way.seconds / gunPace(gun.weapon.weightKg);
      if (hurry || s.able < 4 || seconds > GUN_PUSH) warnings.push('They have to leave the gun behind');
      else warnings.push(seconds < 90 ? 'They push the gun. That takes about a minute' : `They push the gun. That takes about ${Math.round(seconds / 60)} minutes`);
    }
    const refusal = refuses(b, t, order, way, warnings);
    if (refusal) return no(refusal);
  } else if (o.order === 'fire') {
    const c = order.target!;
    const d = dist(c, t.centre);
    const reach = Math.max(...t.men.filter(able).map((m) => (m.weapon.kind === 'smg' ? 130 : m.weapon.kind === 'rocket' ? 200 : m.weapon.range.effective * 1.6)));
    if (d > reach) return no('Too far away for our weapons');
    const spot = aimPoint(b, t, order);
    const see = t.men.filter((m) => able(m) && reaches(b, m, spot.x, spot.y, spot.z)).length;
    const steel = order.contact !== undefined && b.known[t.side].some((k) => k.id === order.contact && k.guess === 'tank');
    if (steel && !t.men.some((m) => able(m) && (m.weapon.kind === 'rocket' || m.weapon.kind === 'atGun' || m.weapon.penetration.length > 0)) && !(t.ammo[kits[t.tpl.nation].closeTank ?? ''] ?? 0)) {
      warnings.push('Bullets do nothing to a tank. But it has to shut its hatches, and then it hardly sees anything');
    }
    if (!see) warnings.push('Nobody has a clear shot from here. They will look for a better spot close by');
    else if (see < s.able / 2) warnings.push(`Only ${see} of ${s.able} men have a clear shot`);
    // From where most of them lie, through a team that is out in front.
    const men = t.men.filter(able);
    if (men.filter((m) => friendInWay(b, m, spot.x, spot.y, spot.z)).length > men.length * 0.6) warnings.push('Our own men are in between. They wait until these are out of the way');
  } else if (o.order === 'smoke') {
    const id = smokeGrenade(t);
    if (!id) return no('No smoke left');
    if (dist(order.target!, t.centre) > 48) return no('Too far to throw smoke. 35 metres is the limit');
    // Smoke in the middle of the field hides the enemy from those who keep his head down.
    const p = order.target!;
    if (b.teams.some((x) => x.side === t.side && x !== t && !x.gone && x.fireAt && x.order?.kind === 'fire' && dist(x.fireAt, p) > 30 && segDistance(p.x, p.y, x.centre.x, x.centre.y, x.fireAt.x, x.fireAt.y) < 11)) {
      warnings.push('It will also hide them from our own men who fire there. Closer to the enemy is better');
    }
  }
  t.queue = [];
  if (order.signal) {
    t.queue = [order];
    return { ok: true, warnings };
  }
  // Men who run at the enemy hear nobody. Turning round half way would be the worst of all.
  if (t.phase === 'assault' && t.tries === 2 && t.order?.kind === 'assault' && order.kind !== 'fallBack' && b.tick - t.phaseSince < 150) {
    t.queue = [order];
    warnings.push('They are running at the enemy right now. They will hear it when they are there');
    return { ok: true, warnings };
  }
  begin(b, t, order);
  return { ok: true, warnings };
}

/** An order whose turn or signal has come. */
function beginNext(b: State, t: Team, order: ActiveOrder): void {
  if (t.tpl.kind !== 'mortar' || (order.kind !== 'fire' && order.kind !== 'smoke')) {
    begin(b, t, order);
    return;
  }
  const reply = mortarOrder(b, t, order);
  if (!reply.ok) b.shout(t, reply.reason, 2, 15);
}

export function giveSignal(b: State, side: Side, signal: 1 | 2 | 3): OrderReply {
  let n = 0;
  for (const t of b.teams) {
    const first = t.queue[0];
    if (t.side !== side || !first || first.signal !== signal) continue;
    delete first.signal;
    n++;
    if (!t.order || t.phase === 'rest') {
      t.queue.shift();
      if (t.vehicle) vehicleOrder(b, t, first, false);
      else beginNext(b, t, first);
      t.delay = Math.min(t.delay, 12);
    }
  }
  return n ? { ok: true, warnings: [] } : no(`No team waits for signal ${signal}`);
}

/** The fourth team for the same corner: said when the order is given, because after the first shell it is too late. */
function gathering(b: State, t: Team, order: ActiveOrder, warnings: string[]): void {
  const goal = order.path[order.path.length - 1];
  if (!goal || b.world.houseAt(goal.x, goal.y) >= 0) return;
  let teams = 1;
  let men = t.men.filter(able).length;
  for (const o of b.teams) {
    if (o === t || o.side !== t.side || o.gone || o.vehicle || o.riding) continue;
    const last = o.queue.at(-1) ?? o.order;
    const at = last && MOVES.has(last.kind) ? last.path.at(-1) ?? o.centre : o.centre;
    if (dist(at, goal) > 20) continue;
    const n = o.men.filter(able).length;
    if (n) teams++;
    men += n;
  }
  if (teams >= 4 && men >= 17) warnings.push(`${teams} teams in one place, ${men} men. One mortar could hit them all`);
}

/** How many of their own were shot along this way in the last five minutes, beyond the place where the team is now. */
function lyingAlong(b: State, t: Team, way: Way): number {
  let n = 0;
  for (let i = b.fallen.length - 1; i >= 0; i--) {
    const f = b.fallen[i]!;
    if (b.tick - f.tick > 3000) break;
    if (f.side !== t.side || dist(f, t.centre) < 15) continue;
    for (let k = 0; k + 1 < way.points.length; k++) {
      const p = way.points[k]!;
      const q = way.points[k + 1]!;
      const l = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 || 1;
      const u = clamp(((f.x - p.x) * (q.x - p.x) + (f.y - p.y) * (q.y - p.y)) / l, 0, 1);
      if (Math.hypot(p.x + (q.x - p.x) * u - f.x, p.y + (q.y - p.y) * u - f.y) < 9) {
        n++;
        break;
      }
    }
  }
  return n;
}

/** Would sensible men do this? Gives the reason if not. */
function refuses(b: State, t: Team, order: ActiveOrder, way: Way, warnings: string[]): string {
  if (order.kind === 'fallBack' || order.kind === 'sneak') return '';
  const s = teamState(t);
  let open = 0;
  let worst = 0;
  let run = 0;
  for (let i = 0; i + 1 < way.points.length; i++) {
    const p = way.points[i]!;
    const q = way.points[i + 1]!;
    const n = Math.max(1, Math.round(dist(p, q) / 4));
    for (let k = 0; k < n; k++) {
      const x = p.x + ((q.x - p.x) * k) / n;
      const y = p.y + ((q.y - p.y) * k) / n;
      const d = dangerAt(b, t.side, x, y);
      if (d > 0.3) {
        run += 4;
        open += d * 4;
      } else {
        worst = Math.max(worst, run);
        run = 0;
      }
    }
  }
  worst = Math.max(worst, run);
  if (worst > 20) warnings.push(`About ${Math.round(worst / 10) * 10} metres in view of a known enemy`);
  if (order.kind !== 'assault') gathering(b, t, order, warnings);
  const fallen = lyingAlong(b, t, way);
  if (fallen >= 3) warnings.push(`${fallen} of ours already lie along that way`);
  // They have watched what happens to everybody who goes there. Told a second time, they go.
  if (fallen >= 6 && t.asked === 0 && order.kind !== 'assault') {
    t.asked++;
    return `${fallen} of ours already lie there. ${smokeGrenade(t) ? 'Smoke or covering fire first' : 'Not without smoke or covering fire'}`;
  }
  // Through that door, where the last two were shot a moment ago? Only men who have seen worse, and only when they are told a second time.
  const trap = order.kind === 'assault' ? null : trapOn(b, t, way.points, 6);
  if (trap && !(b.tick - (t.told['trap'] ?? -9999) > 120 && b.tick - (t.told['trap'] ?? -9999) < 600 && s.nerve > 0.62)) {
    if (b.tick - (t.told['trap'] ?? -9999) > 600) t.told['trap'] = b.tick;
    return `${big(count(trap.n))} of us were shot at the same spot on that way a moment ago. ${smokeGrenade(t) ? 'Smoke there first, or keep that gun down' : 'We need smoke there, or somebody to keep that gun down'}`;
  }
  if (order.kind === 'assault' && s.nerve < 0.3) return 'They will not go in. They need a leader close by, or the enemy must be pinned first';
  // Somebody out there has fired in the last seconds. Pinned enemies fall silent, and then the way is open.
  const busy = b.known[t.side].some((k) => b.tick - k.lastFire < 180 && k.unc < 40 && dist(k, t.centre) < 400);
  const lead = leaderOf(t);
  const will = s.nerve + (t.inCommand ? 0.12 : 0) + (lead ? 0.15 * lead.rec.traits.leadership + 0.09 * daringOf(t) : -0.1) - s.pinned * 0.3 + (order.kind === 'advance' ? 0.15 : 0) + (t.asked > 0 ? 0.05 : 0);
  if (busy && open > 26 + will * 85) {
    t.asked++;
    const smoke = smokeGrenade(t) ? 'Throw smoke first, or pin them with fire' : 'Needs smoke or covering fire';
    return `Too exposed. ${smoke}`;
  }
  if (s.pinned > 0.7) return 'Pinned down. We cannot move until the fire stops';
  return '';
}

/** The first of those places that this way goes through, further on than where they are now. */
function trapOn(b: State, t: Team, points: readonly Vec2[], beyond: number): { x: number; y: number; n: number } | null {
  for (const q of traps(b, t.side)) {
    for (let i = 0; i + 1 < points.length; i++) {
      const p = points[i]!;
      const r = points[i + 1]!;
      if (segDistance(q.x, q.y, p.x, p.y, r.x, r.y) < 3.5 && (i > 0 || dist(p, q) > beyond)) return q;
    }
  }
  return null;
}

/** Two have just been shot at that corner, and the third is on his way there. He stops, and so do the others. */
function balk(b: State, t: Team): boolean {
  const o = t.order;
  if (!o || o.escape || o.kind === 'assault' || o.kind === 'fallBack' || (t.phase !== 'moving' && t.phase !== 'settling' && t.phase !== 'rush')) return false;
  if (b.tick - (t.told['trap'] ?? -9999) < 600 && b.tick - (t.told['trap'] ?? -9999) > 120) return false;
  const bad = traps(b, t.side);
  if (!bad.length) return false;
  let spot: { x: number; y: number; n: number } | undefined;
  for (const m of t.men) {
    if (!able(m) || !m.way.length) continue;
    const ahead: Vec2[] = [m, ...m.way.slice(0, 4)];
    if (t.phase === 'moving' && m.track >= 0) for (let i = m.track + 1; i < Math.min(t.track.length, m.track + 6); i++) ahead.push(t.track[i]!);
    const q = bad.find((z) => dist(z, m) > 2.5 && dist(z, m) < 30 && ahead.some((p, i) => i > 0 && segDistance(z.x, z.y, ahead[i - 1]!.x, ahead[i - 1]!.y, p.x, p.y) < 3));
    if (!q) continue;
    spot = q;
    break;
  }
  if (!spot) return false;
  t.told['trap'] = b.tick;
  b.shout(t, `${big(count(spot.n))} of us are lying there already. Nobody goes that way now. ${smokeGrenade(t) ? 'Smoke there first' : 'We need smoke there'}`, 3, 30);
  t.order = null;
  t.queue = [];
  t.track = [];
  t.phase = 'rest';
  t.phaseSince = b.tick;
  for (const m of t.men) {
    if (!able(m)) continue;
    m.track = -1;
    m.halted = false;
    if (m.inSlot && !m.way.length) continue;
    if (!takeCover(b, m, 16, null, 0.3)) drop(b, m);
  }
  return true;
}

function wishesFor(b: State, t: Team, kind: OrderKind): WayWishes {
  const w: Record<string, [number, number]> = { move: [6, 0.35], fast: [2.5, 0], sneak: [14, 0.8], advance: [4.5, 0.4], assault: [2.5, 0.1], fallBack: [9, 0.4], hold: [6, 0.35], ambush: [8, 0.5] };
  const [weight, open] = w[kind] ?? [5, 0.3];
  return { danger: { grid: b.danger[t.side], cols: b.dangerCols, weight }, open };
}

/** The way they would take, without giving the order. */
export function preview(b: State, t: Team, kind: OrderKind, path: Vec2[]): Way | null {
  if (t.gone || !path.length) return null;
  if (manned(t)) return vehicleWay(b, t, kind, path);
  const way = findWay(b, t, { kind, path });
  if (!way) return null;
  const pace: Partial<Record<OrderKind, number>> = { fast: 3.2, sneak: 0.7, advance: 0.7, assault: 1.6, fallBack: 2.2 };
  return { points: way.points, seconds: way.seconds / (pace[kind] ?? 1.2) };
}

function findWay(b: State, t: Team, order: ActiveOrder, from?: Vec2): Way | null {
  const wishes = wishesFor(b, t, order.kind);
  const lead = leaderOf(t);
  const points: Vec2[] = [];
  let at: Vec2 = from ?? (lead ? { x: lead.x, y: lead.y } : t.centre);
  let seconds = 0;
  for (const p of order.path) {
    const w = b.nav.find(at, p, wishes);
    if (!w) return null;
    points.push(...(points.length ? w.points.slice(1) : w.points));
    seconds += w.seconds;
    at = w.points[w.points.length - 1]!;
  }
  return { points, seconds };
}

/** Points every four metres, with the free room to both sides. */
function makeTrack(b: State, way: Way): TrackPoint[] {
  const out: TrackPoint[] = [];
  const room = (x: number, y: number, nx: number, ny: number): number => {
    // In the middle of a bank there is as much room as the bank is long.
    const here = b.world.walk[b.world.index(x, y)]!;
    // And whoever walks in a sunken lane stays down in it. The second file on its bank would be seen by everybody the lane hides them from.
    const low = b.world.ground(x, y) + 0.7;
    for (const r of [7, 4.5, 2.5, 1.2]) if (b.world.ground(x + nx * r, y + ny * r) < low && b.nav.straight(x, y, x + nx * r, y + ny * r) < r * Math.max(1.6, here > 2.5 ? here * 1.25 : 0) + 0.3) return r;
    return 0;
  };
  const put = (x: number, y: number, dx: number, dy: number) => out.push({ x, y, dx, dy, left: room(x, y, -dy, dx), right: room(x, y, dy, -dx) });
  const p = way.points;
  let carry = 0;
  // They start behind a hedge that they have to climb. Then the place they start from counts too.
  if (p.length > 1) {
    const l = dist(p[0]!, p[1]!) || 1;
    const dx = (p[1]!.x - p[0]!.x) / l;
    const dy = (p[1]!.y - p[0]!.y) / l;
    const d = Math.min(l, STEP);
    if (b.nav.straight(p[0]!.x, p[0]!.y, p[0]!.x + dx * d, p[0]!.y + dy * d) > d * 2.2 + 2) put(p[0]!.x, p[0]!.y, dx, dy);
  }
  for (let i = 0; i + 1 < p.length; i++) {
    const a = p[i]!;
    const q = p[i + 1]!;
    const len = dist(a, q);
    if (len < 0.01) continue;
    const dx = (q.x - a.x) / len;
    const dy = (q.y - a.y) / len;
    let s = STEP - carry;
    for (; s < len; s += STEP) put(a.x + dx * s, a.y + dy * s, dx, dy);
    carry = len - (s - STEP);
    // Corners matter: gates and doors are there.
    if (i + 2 < p.length && carry > 1) {
      put(q.x, q.y, dx, dy);
      carry = 0;
    }
  }
  const end = p[p.length - 1]!;
  const prev = p[p.length - 2] ?? end;
  const l = dist(prev, end) || 1;
  put(end.x, end.y, (end.x - prev.x) / l, (end.y - prev.y) / l);
  // A gate can lie between two points. There the files must close up before it and spread out after it.
  const free = (a: TrackPoint, q: TrackPoint, off: number): boolean => {
    const ax = a.x - a.dy * off;
    const ay = a.y + a.dx * off;
    const bx = q.x - q.dy * off;
    const by = q.y + q.dx * off;
    return b.nav.straight(ax, ay, bx, by) < (q.over ? q.over * 1.35 + 1 : Math.hypot(bx - ax, by - ay) * 1.7 + 0.3);
  };
  // Over a bank they climb side by side. Only gates and doors are passed one after the other.
  for (let i = 0; i + 1 < out.length; i++) {
    const a = out[i]!;
    const q = out[i + 1]!;
    const d = dist(a, q);
    const cost = b.nav.straight(a.x, a.y, q.x, q.y);
    if (cost < Infinity && cost > d * 2.2 + 2) q.over = cost;
  }
  const less = (r: number): number => (r > 5 ? 4.5 : r > 3 ? 2.5 : r > 2 ? 1.2 : 0);
  for (let i = 0; i + 1 < out.length; i++) {
    const a = out[i]!;
    const q = out[i + 1]!;
    let r = Math.min(a.left, q.left);
    while (r > 0 && !free(a, q, r)) r = less(r);
    if (r < Math.min(a.left, q.left)) a.left = q.left = r;
    r = Math.min(a.right, q.right);
    while (r > 0 && !free(a, q, -r)) r = less(r);
    if (r < Math.min(a.right, q.right)) a.right = q.right = r;
  }
  return out;
}

/** The team has heard the order. */
export function begin(b: State, t: Team, order: ActiveOrder): void {
  // Also those who are only just climbing up. Somebody who sits there already would otherwise stay up there with an order to walk.
  if (t.riding || t.order?.board || t.men.some((m) => m.rides)) getOff(b, t);
  t.order = order;
  if (!order.own) t.told['ordered'] = b.tick;
  t.fireAt = null;
  t.asked = 0;
  t.tries = 0;
  t.hitBy = 0;
  t.holdFire = order.kind === 'ambush' || (order.kind === 'sneak' && b.tick - t.lastFire > 300) || (order.kind === 'assault' && unseen(b, t));
  t.openFireAt = order.openFireAt ?? (order.kind === 'ambush' ? 80 : 30);
  const s = teamState(t);
  // Out of reach of his officer, a man who thinks for himself is worth a lot.
  const base = t.inCommand ? 6 : 24 - 14 * Math.max(0, daringOf(t));
  t.delay = b.tick === 0 ? 1 : Math.round(base + b.rngMen.range(4, 16) + (1 - s.nerve) * 14 + s.pinned * 20);
  t.track = [];
  t.way = null;
  if (order.facing !== undefined) t.facing = order.facing;
  for (const m of t.men) {
    m.halted = false;
    m.track = -1;
  }
}

/** Stop where you are, in the best places close by. */
export function stopHere(b: State, t: Team): void {
  t.order = null;
  t.track = [];
  t.fireAt = null;
  t.holdFire = false;
  t.phase = 'rest';
  t.phaseSince = b.tick;
  for (const m of t.men) {
    if (!able(m)) continue;
    m.track = -1;
    m.halted = false;
    if (m.way.length && !m.dash) {
      m.way = [];
      if (!takeCover(b, m, 9, null, 0.8)) drop(b, m);
    }
  }
}

// ---------------------------------------------------------------- finding places

const WANTS: Record<string, number> = { gunner: 2.4, marksman: 2.4, leader: 0.9, assistant: 1, rifleman: 1, engineer: 0.8, loader: 0.2, ammoBearer: 0, medic: 0, radioman: 0.1 };

/** Told to hold in the middle of a field: is there a bank or a wall within twenty-five metres where most of them would find a place? */
function betterClose(b: State, t: Team, facing: number): Vec2 | null {
  const fx = Math.sin(facing);
  const fy = Math.cos(facing);
  const at = t.centre;
  const men = t.men.filter(able).length;
  if (men < 2 || b.world.houseAt(at.x, at.y) >= 0 || b.world.walk[b.world.index(at.x, at.y)]! <= 0) return null;
  const good = b.slots.near(at, 26).filter((s) => !s.owner && b.slots.score(s, s, fx, fy, 0) > 0.45);
  const round = (p: Vec2, reach: number): number => good.reduce((n, s) => n + (dist(s, p) < reach ? 1 : 0), 0);
  if (t.men.filter((m) => able(m) && m.inSlot).length + round(at, 10) >= men * 0.6) return null;
  const foe = b.known[t.side].filter((k) => k.lastSign >= 0 && k.unc < 40).map((k) => ({ k, d: dist(k, at) })).sort((p, q) => p.d - q.d)[0];
  let best: Vec2 | null = null;
  let top = 0;
  for (const s of good) {
    const n = Math.min(men + 2, round(s, 8));
    if (n < men * 0.6 || (foe && dist(foe.k, s) < Math.min(80, foe.d - 6))) continue;
    const v = n / men - dist(s, at) / 30 - dangerAt(b, t.side, s.x, s.y);
    if (v <= top) continue;
    if (b.nav.straight(at.x, at.y, s.x, s.y) > dist(s, at) * 2 + 8) continue;
    top = v;
    best = { x: s.x, y: s.y };
  }
  return best;
}

/** Gives every man a place around a point, looking towards the danger. The machine gun chooses first. */
export function settle(b: State, t: Team, at: Vec2, facing: number, gait: Gait, only?: Man[], reach = 11 + t.men.length * 1.2): void {
  const fx = Math.sin(facing);
  const fy = Math.cos(facing);
  const men = (only ?? t.men).filter((m) => able(m));
  if (!men.length) return;
  men.sort((p, q) => (WANTS[q.weapon.kind === 'lmg' || q.weapon.kind === 'mmg' || q.weapon.kind === 'autoRifle' ? 'gunner' : q.rec.role] ?? 0.5) -
    (WANTS[p.weapon.kind === 'lmg' || p.weapon.kind === 'mmg' || p.weapon.kind === 'autoRifle' ? 'gunner' : p.rec.role] ?? 0.5) || p.id - q.id);
  const others = b.teams.filter((o) => o !== t && o.side === t.side && !o.gone);
  const all = b.slots.near(at, reach).filter((s) => !s.owner || men.some((m) => m.rec.id === s.owner));
  const scored = all.map((s) => ({ s, quick: b.slots.score(s, at, fx, fy, 0) })).filter((x) => x.quick > -5).sort((p, q) => q.quick - p.quick).slice(0, 60);
  // Holding a house means holding all of it: the other windows are better than the grass outside.
  const inside = b.world.houseAt(at.x, at.y);
  if (inside >= 0) for (const s of all) if (s.house === inside && !scored.some((x) => x.s === s)) scored.push({ s, quick: 0 });
  const given: Vec2[] = [];
  const taken = new Set<Slot>();
  for (const o of t.men) if (!men.includes(o) && fit(o)) given.push(o.slot ?? o);
  let gun: Vec2 | null = null;
  let ground: OpenSpot[] | null = null;
  const isGunner = (m: Man): boolean => m.weapon.kind === 'lmg' || m.weapon.kind === 'mmg' || m.weapon.kind === 'autoRifle' || m.weapon.kind === 'sniper';
  // Riflemen who lie well for this direction already stay there. Only the gun looks for something better.
  const stay = new Set(men.filter((m) => m.inSlot && m.slot && !isGunner(m) && scored.some((x) => x.s === m.slot && x.quick > 0.45)));
  for (const m of stay) {
    taken.add(m.slot!);
    given.push(m.slot!);
    m.track = -1;
  }
  men.forEach((m) => {
    if (stay.has(m)) return;
    const isGun = isGunner(m);
    const feeds = m.rec.role === 'loader' || m.rec.role === 'ammoBearer';
    const want = isGun ? 2.4 : t.tpl.kind === 'mortar' ? 0 : WANTS[m.rec.role] ?? 0.6;
    let best: Slot | null = null;
    let top = 0.55;
    for (const { s } of scored) {
      if (taken.has(s)) continue;
      let v = b.slots.score(s, feeds && gun ? gun : at, fx, fy, want);
      if (v < 0.9 && inside >= 0 && s.house === inside) v = 1.1 + (s.nx * fx + s.ny * fy) * 0.4;
      if (feeds && gun) v -= Math.max(0, dist(gun, s) - 3) / 4;
      for (const g of given) {
        const d = dist(g, s);
        // One shell or one burst must not catch two men.
        if (d < 6) v -= (6 - d) * (feeds ? 0.13 : 0.36);
      }
      if (b.fallen.length) v -= 0.45 * deadly(b, t.side, s.x, s.y, 2.5);
      // Other teams close by are a reason to look elsewhere, but not to get up from a good place.
      const mine = s === m.slot && m.inSlot;
      if (!mine) for (const o of others) v -= Math.max(0, 17 - dist(o.centre, s)) / 12;
      if (s.house >= 0 && m.weapon.kind === 'mortar') v = -9;
      // The nearer one is taken by the nearer man, and whoever lies well already stays where he is.
      v -= Math.hypot(s.x - m.x, s.y - m.y) / 45;
      if (s.owner) v += mine ? 0.55 : -0.4;
      if (v > top) {
        top = v;
        best = s;
      }
    }
    if (best && claim(b, m, best, gait)) {
      taken.add(best);
      given.push(best);
      if (isGun) gun = best;
      m.track = -1;
      return;
    }
    // Nothing to hide behind that way: a loose line in the grass, close to a bank if there is one, never in full view on the wrong side of it.
    leaveSlot(m);
    ground ??= openGround(b, at, fx, fy, inside);
    const back = feeds || m.rec.role === 'radioman' || m.rec.role === 'medic' ? 4 : 0;
    let done = false;
    for (let tryIt = 0; tryIt < 3 && !done; tryIt++) {
      let spot: OpenSpot | null = null;
      let most = -Infinity;
      for (const p of ground) {
        if (p.used) continue;
        let v = p.v - Math.abs(p.along + back) / 18 - Math.hypot(p.x - m.x, p.y - m.y) / 60;
        if (v < most) continue;
        for (const g of given) {
          const d = Math.hypot(g.x - p.x, g.y - p.y);
          if (d < 4) v = -9;
          else if (d < 6) v -= (6 - d) * 0.15;
        }
        if (v > most) {
          most = v;
          spot = p;
        }
      }
      if (!spot || most < -5) break;
      spot.used = true;
      done = send(b, m, spot.x, spot.y, 0, gait);
      if (done) given.push(spot);
    }
    if (!done) drop(b, m);
    m.track = -1;
  });
  t.settledAt = b.tick;
  t.facing = facing;
}

interface OpenSpot { x: number; y: number; along: number; v: number; used: boolean }

/** Places without a proper slot, looking one way: how good is each of them for a man who lies or kneels there? */
function openGround(b: State, at: Vec2, fx: number, fy: number, inside: number): OpenSpot[] {
  const w = b.world;
  const out: OpenSpot[] = [];
  const eye = w.ground(at.x, at.y) + 0.8;
  for (let i = -4; i <= 4; i++) {
    for (let k = -6; k <= 6; k++) {
      // Nobody kneels in rows and columns.
      const h = Math.imul((i + 9) * 73856093 ^ (k + 11) * 19349663 ^ (Math.round(at.x) * 83492791) ^ Math.round(at.y) * 2654435, 0x9e3779b1) >>> 0;
      const along = i * 3 + ((h & 255) / 255 - 0.5) * 2.6;
      const off = k * 3 + (((h >>> 9) & 255) / 255 - 0.5) * 2.2;
      const x = at.x + fy * off + fx * along;
      const y = at.y - fx * off + fy * along;
      if (x < 1 || y < 1 || x > w.W - 1 || y > w.H - 1) continue;
      const c = w.index(x, y);
      if (w.walk[c]! <= 0 || w.walk[c]! > 2 || w.houseAt(x, y) >= 0) continue;
      const z = w.ground(x, y);
      let v = -Math.abs(off) / 26;
      if (w.lee[c]) v += 0.55;
      // Out of view from the front while lying, but able to see over it when up.
      const px = clamp(x + fx * 40, 1, w.W - 1);
      const py = clamp(y + fy * 40, 1, w.H - 1);
      const far = w.ground(px, py) + 1.2;
      if (w.clear(x, y, z + 1.05, px, py, far) > 0.15) v += 0.45;
      if (w.clear(px, py, far, x, y, z + 0.2) < 0.3) v += 0.3;
      if (inside < 0 && w.clear(at.x, at.y, eye, x, y, z + 0.8) < 0.05) v -= 2;
      // The bank belongs between them and the enemy. Whoever lies in front of it has nothing, and the way back is a climb in full view.
      const climb = (bx: number, by: number): boolean => {
        const cost = b.nav.straight(x, y, clamp(bx, 1, w.W - 1), clamp(by, 1, w.H - 1));
        // The wall of a house is no bank: behind it a man sees nothing.
        return cost < Infinity && cost > Math.hypot(bx - x, by - y) * 2.6 + 4;
      };
      if (climb(x + fx * 5, y + fy * 5)) v += 0.4;
      else if (climb(x - fx * 5, y - fy * 5)) v -= 0.8;
      out.push({ x, y, along, v, used: false });
    }
  }
  return out;
}

/** Where they should look when nobody told them: known enemies first, then the way they came, then the other side. */
export function facingFor(b: State, t: Team, at: Vec2): number {
  if (t.order?.facing !== undefined) return t.order.facing;
  let x = 0;
  let y = 0;
  for (const k of b.known[t.side]) {
    const d = dist(k, at);
    if (d > 350 || d < 1 || k.lastSign < 0) continue;
    const w = (k.guess === 'machineGun' || k.guess === 'tank' ? 2 : 1) * (60 / (d + 30)) * (b.tick - k.lastFire < 300 ? 2 : 1);
    x += ((k.x - at.x) / d) * w;
    y += ((k.y - at.y) / d) * w;
  }
  if (Math.hypot(x, y) > 0.2) return Math.atan2(x, y);
  // Nobody known yet: towards the enemy's side of the field, leaning the way they were going.
  const foe = headingTo(at, homeOf(b, t.side === 'allied' ? 'axis' : 'allied'));
  const last = t.track[t.track.length - 1];
  if (!last || !t.order || t.order.kind === 'fallBack') return foe;
  return Math.atan2(Math.sin(foe) + last.dx * 0.6, Math.cos(foe) + last.dy * 0.6);
}

export function retreatPoint(b: State, t: Team): Vec2 {
  const home = homeOf(b, t.side);
  let best: Vec2 = home;
  let top = -Infinity;
  for (let k = 0; k < 16; k++) {
    const a = headingTo(t.centre, home) + ((k % 8) - 3.5) * 0.28;
    const d = Math.min(k < 8 ? 70 : 110, Math.max(20, dist(t.centre, home)));
    const p = { x: clamp(t.centre.x + Math.sin(a) * d, 4, b.world.W - 4), y: clamp(t.centre.y + Math.cos(a) * d, 4, b.world.H - 4) };
    // To where others of ours still hold, and never past a place where the enemy was seen.
    const friends = b.teams.some((o) => o !== t && o.side === t.side && !o.gone && !o.broken && !o.vehicle && teamState(o).able >= 3 && dist(o.centre, p) < 40);
    const foe = b.known[t.side].reduce((w, q) => (q.lastSign < 0 ? w : Math.max(w, 1 - dist(q, p) / 75)), 0);
    const v = -dangerAt(b, t.side, p.x, p.y) * 4 + (b.world.lee[b.world.index(p.x, p.y)] ? 0.7 : 0) - dist(p, home) / 80 - foe * 2.5 + (friends ? 0.6 : 0);
    if (v > top) {
      top = v;
      best = p;
    }
  }
  return best;
}

export const smokeGrenade = (t: Team): string => kits[t.tpl.nation].smoke.find((id) => (t.ammo[id] ?? 0) > 0) ?? '';

/** Height and place to aim at for an order to fire. */
function aimPoint(b: State, t: Team, order: ActiveOrder): { x: number; y: number; z: number; spread: number; wide?: number; ax?: number; ay?: number } {
  const k = order.contact ? b.known[t.side].find((x) => x.id === order.contact) : undefined;
  if (k) {
    const s = likelySpot(b, k, t.centre);
    return { x: s.x, y: s.y, z: s.z, spread: clamp(k.unc * 0.7, 2.5, 9) };
  }
  const p = order.target!;
  const house = b.world.houseAt(p.x, p.y);
  if (house >= 0) {
    const h = b.world.houses[house]!;
    return { x: p.x, y: p.y, z: h.base + 1.4, spread: Math.min(5, h.radius * 0.7) };
  }
  return { x: p.x, y: p.y, z: b.world.ground(p.x, p.y) + 1.1, spread: 2.5, ...frontage(b, t, p) };
}

/** A squad behind a hedge lies along twenty metres of it. So that is what they keep under fire, each man his own piece, and not one bush in the middle. */
const FRONT = 11;
function frontage(b: State, t: Team, p: Vec2): { wide: number; ax: number; ay: number } {
  const d = dist(p, t.centre) || 1;
  let ax = (p.y - t.centre.y) / d;
  let ay = -(p.x - t.centre.x) / d;
  let near = 7;
  for (const s of b.slots.near(p, 7)) {
    const l = Math.hypot(s.nx, s.ny);
    if (l < 0.5 || dist(s, p) >= near) continue;
    near = dist(s, p);
    // The same way round for everybody, so that the man on the left has the left piece.
    const turn = (-s.ny * ax + s.nx * ay) / l < 0 ? -1 : 1;
    ax = (-s.ny / l) * turn;
    ay = (s.nx / l) * turn;
  }
  return { wide: FRONT, ax, ay };
}

// ---------------------------------------------------------------- once a second

export const say = (t: Team, text: string, tone: Team['status']['tone']): void => {
  t.status = { text, tone };
};

export function runTeam(b: State, t: Team): void {
  if (t.gone || manned(t)) return;
  const s = teamState(t);
  if (s.left === 0) {
    t.gone = !t.men.some((m) => fit(m) || m.mood === 'surrendered');
    say(t, t.men.some((m) => m.mood === 'surrendered') ? 'Taken prisoner' : 'Lost', 'lost');
    t.order = null;
    return;
  }
  t.centre = teamCentre(t);
  t.lone = s.left === 1 && t.men.length >= 4 && !t.vehicle;
  if (b.tick - t.lastFire < 40) t.inFight = true;
  else if (b.tick - Math.max(t.lastFire, t.lastFired) > 900) t.inFight = false;
  const out = s.able === 0 ? t.men.find((m) => m.solo) : undefined;
  if (out) {
    // Nobody else is left. They are not broken, he is just not there to take orders.
    say(t, `${out.rec.name} is out there alone`, 'busy');
    return;
  }
  if (s.able === 0 || (t.broken && s.nerve < 0.28)) {
    t.broken = true;
    if (t.order?.kind === 'fallBack') t.regroup = t.order.path[t.order.path.length - 1] ?? null;
    t.order = null;
    t.queue = [];
    t.track = [];
    const running = t.men.some((m) => m.mood === 'fleeing');
    say(t, running ? 'Running away' : 'Broken. They will not move', 'trouble');
    return;
  }
  t.broken = false;
  if (t.riding) {
    t.delay = 0;
    ride(b, t);
    return;
  }
  if (t.order?.board && t.delay <= 0 && boarding(b, t, t.order)) return;
  if (t.order?.join && t.delay <= 0 && joining(b, t, t.order)) return;
  if (t.dozes && t.delay <= 0 && (!t.order || t.phase === 'rest') && nightWatch(b, t)) {
    // A sentry at the command post who is not sure what he heard may light it up. Everybody else sleeps on.
    if (b.rngMen.chance(0.25)) flarePistol(b, t);
    return;
  }
  dare(b, t);
  fetchShells(b, t);
  if (t.tpl.kind === 'mortar') offerFire(b, t);
  else if (t.tpl.kind === 'platoonHq' || t.tpl.kind === 'companyHq') offerGuns(b, t);
  else if (hunts(t)) offerHunt(b, t);
  else offerJoin(b, t);
  watchThem(b, t);
  dig(b, t);
  if (b.light < 0.35) flarePistol(b, t);
  mind(b, t, s.pinned);
  cover(b, t);
  gunner(b, t);
  if (t.delay > 0) {
    t.delay -= 10;
    say(t, 'Passing on the order', 'calm');
    if (t.delay > 0) return;
    start(b, t);
    return;
  }
  if (!t.order && t.queue[0] && !t.queue[0].signal) {
    beginNext(b, t, t.queue.shift()!);
    return;
  }
  if (balk(b, t)) return;
  if (t.ducked ? ducking(b, t) : t.gunned && duck(b, t)) {
    describe(b, t, s);
    return;
  }
  if (t.shelled.length && leaveBarrage(b, t)) return;
  if (hadEnough(b, t, s)) return;
  askLeave(b, t, s);
  if (!t.vehicle) throwBack(b, t);
  if (joinOthers(b, t)) return;
  if (t.back && goBack(b, t)) return;
  if (goForWeapon(b, t)) return;
  const o = t.order;
  if (!o) {
    idle(b, t);
    describe(b, t, s);
    return;
  }
  switch (o.kind) {
    case 'fire': keepFiring(b, t, o); break;
    case 'smoke': if (t.tpl.kind !== 'mortar') throwSmoke(b, t, o); break;
    default:
      if (t.phase === 'rest') idle(b, t);
      else travel(b, t, o, s);
  }
  describe(b, t, s);
}

/** Order understood, now go. */
function start(b: State, t: Team): void {
  const o = t.order;
  t.delay = 0;
  if (!o) return;
  t.phaseSince = b.tick;
  if (o.kind === 'fire' || o.kind === 'smoke') {
    t.phase = 'rest';
    if (o.kind === 'fire') openFire(b, t, o);
    return;
  }
  if (!o.path.length && t.ducked) {
    // They hold it from behind the house, as long as the tank looks into it.
    t.ducked.order = o;
    t.phase = 'rest';
    t.holdFire = o.kind === 'ambush';
    return;
  }
  if (!o.path.length) {
    // Hold or ambush where they are.
    t.phase = 'settling';
    const watched = o.kind === 'ambush' || t.inFight || b.known[t.side].some((k) => dist(k, t.centre) < 350);
    const facing = facingFor(b, t, t.centre);
    // Somebody has just sent them to this very place. Then he wants them here.
    const meant = t.sent !== null && b.tick - t.sent.tick < 1200 && dist(t.sent, t.centre) < 9;
    const hedge = watched && !t.dig && !meant ? betterClose(b, t, facing) : null;
    if (hedge) b.shout(t, 'Nothing to hide behind out here. We take the cover close by', 1, 60);
    // Whoever already lies well stays where he is. Before, every "hold" moved the whole team a few metres.
    const men = t.men.filter(able);
    const rest = men.filter((m) => !(m.inSlot && m.slot && !m.way.length && b.slots.score(m.slot, m.slot, Math.sin(facing), Math.cos(facing), 0) > 0.35));
    const well = !hedge && rest.length <= men.length / 2;
    if (well && !rest.length) return;
    settle(b, t, hedge ?? t.centre, facing, b.tick - t.lastFire < 100 ? hedge ? 'run' : 'crawl' : watched ? 'sneak' : 'walk', well ? rest : undefined);
    return;
  }
  // Worked out a moment ago when the order was given. Only look again if they or the ground have moved.
  const fresh = o.way && o.wayAt && o.wayAt.version === b.world.version && b.tick - o.wayAt.tick < 60 && dist(o.wayAt, t.centre) < 5;
  const way = fresh ? o.way! : findWay(b, t, o);
  if (!way) {
    b.shout(t, 'There is no way to get there', 2);
    t.order = null;
    return;
  }
  dropDig(b, t);
  leaveGun(b, t, o, way);
  t.way = way;
  t.track = makeTrack(b, way);
  if (o.kind === 'assault') shortenForAssault(b, t, o);
  if (o.kind === 'fallBack') {
    if (b.tick - t.lastFire < 300) screen(b, t);
    takeWounded(b, t);
    stayBehind(b, t, t.track[t.track.length - 1] ?? t.centre);
  }
  const contact = b.tick - t.lastFire < 400 || b.known[t.side].some((k) => b.tick - k.lastFire < 600 && dist(k, t.centre) < 300);
  // Falling back: behind the hedge nobody sees them, so they simply run. Only over open ground one half covers the other.
  const watched = t.track.slice(2, 12).filter((p) => dangerAt(b, t.side, p.x, p.y) > 0.3).length >= 3;
  t.phase = o.kind === 'advance' || (o.kind === 'fallBack' && contact && watched) ? 'rush' : 'moving';
  t.half = 0;
  t.halfSince = b.tick;
  t.boundTo = 0;
  for (const m of t.men) {
    if (!able(m) || m.lifts) continue;
    m.halted = false;
    m.track = 0;
    if (t.phase === 'moving') {
      leaveSlot(m);
      m.dash = false;
      m.way = [];
    }
  }
}

/** A gun can be pushed to a better place nearby. It cannot run away, and two men cannot move it. */
function leaveGun(b: State, t: Team, o: ActiveOrder, way: Way): void {
  const m = t.men.find((x) => able(x) && x.weapon.kind === 'atGun');
  if (!m) return;
  const hands = t.men.filter((x) => x !== m && able(x)).length;
  const hurry = o.kind === 'fast' || o.kind === 'fallBack' || o.kind === 'assault' || o.kind === 'sneak';
  if (hands >= 3 && !hurry && way.seconds / gunPace(m.weapon.weightKg) < GUN_PUSH) return;
  const id = m.rec.sidearm && weapons[m.rec.sidearm] ? m.rec.sidearm : kits[t.tpl.nation].gunner;
  m.weapon = weapons[id]!;
  m.mag = Math.min(m.weapon.magazine, t.ammo[id] ?? m.weapon.magazine);
  m.ready = true;
  t.gunLeft = { x: m.x, y: m.y };
  b.shout(t, 'The gun stays behind', 2, 5);
}

function gaitFor(b: State, t: Team, m: Man, o: ActiveOrder): Gait {
  if (o.kind === 'fast') return 'run';
  if (o.kind === 'sneak') return dangerAt(b, t.side, m.x, m.y) > 0.12 && !b.world.lee[b.world.index(m.x, m.y)] ? 'crawl' : 'sneak';
  const d = dangerAt(b, t.side, m.x, m.y);
  if (o.kind === 'assault' && t.holdFire && unseen(b, t)) return 'sneak';
  if (o.kind === 'fallBack' || o.kind === 'assault') return d > 0.1 || t.inFight ? 'run' : 'walk';
  // Even careful men do not stroll over a field they know is watched.
  return d > 0.25 ? 'run' : 'walk';
}

/** Twice a second: gives every walking man his next few steps. */
export function guide(b: State, t: Team): void {
  if (t.gone || manned(t) || t.phase !== 'moving' || !t.order || !t.track.length || t.delay > 0) return;
  const end = t.track.length - 1;
  const file: { m: Man; place: number; first: number }[] = [];
  let k = 0;
  for (const m of t.men) {
    if (!able(m)) continue;
    const place = k++;
    if (m.dash && !m.way.length) m.dash = false;
    if (m.halted || m.dash || m.helps || m.guards) continue;
    // Back on his feet after freezing or helping: he joins where the others are walking.
    if (m.track < 0 && !m.way.length && m.busy === 0) m.track = nearestTrack(t, m);
    if (m.track >= 0) file.push({ m, place, first: m.leads ? 1.5 : place });
  }
  file.sort((p, q) => q.m.track - p.m.track || p.first - q.first);
  file.forEach(({ m, place }, i) => {
    if (m.busy > 0 || m.way.length > 1) return;
    // The next step is ready before the last one ends, so that he walks on without a stop.
    if (m.way.length && Math.hypot(m.way[0]!.x - m.x, m.way[0]!.y - m.y) > (m.gait === 'run' ? 2 : 0.8)) return;
    // Caught in the light of a flare: whoever moves is seen, so they lie still until it is dark again.
    if ((t.order!.kind === 'sneak' || (t.order!.kind === 'assault' && t.holdFire)) && b.flares.some((f) => Math.hypot(f.x - m.x, f.y - m.y) < f.radius)) {
      m.way = [];
      m.pose = 'prone';
      m.up = false;
      return;
    }
    // Two files with four or five metres between men, one file where the ground is narrow. One shell must not catch them all.
    const next = Math.min(end, m.track + 1);
    const p = t.track[next]!;
    const narrow = p.left + p.right < 5;
    const ahead = file.slice(0, i).reverse().find((x) => narrow || (x.place - place) % 2 === 0)?.m;
    const waited = b.tick - Math.max(m.lastMoved, t.phaseSince) - i * 40;
    // The team stays together, but it does not lie in the open for the sake of one exhausted man.
    const eager = t.order!.kind === 'fast' || t.order!.kind === 'assault' || t.order!.kind === 'fallBack';
    const behind = file.slice(i + 1).find((x) => !x.m.hurt && x.m.tired < 0.75)?.m;
    // Just over the bank: a few seconds until the others are over it too, and then on together.
    const gather = t.track[Math.max(0, m.track)]!.over && behind && behind.track < m.track && waited < 60;
    if (gather || (ahead && !p.over && ahead.track <= next && waited < (eager ? 80 : 200)) || (behind && m.track - behind.track > (eager ? 5 : 3) && waited < (eager ? 80 : 200)) || (waited < 150 && crowded(b, m, p.x, p.y))) {
      if (!m.way.length && m.pose === 'stand') m.pose = 'crouch';
      return;
    }
    // Over a bank everybody climbs where he stands.
    const beside = (m.y - p.y) * p.dx - (m.x - p.x) * p.dy;
    const wish = p.over ? beside : place === 0 ? 0 : (place % 2 ? 1 : -1) * (2.2 + Math.floor((place + 1) / 2) * 1.3);
    const here = p.over && Math.abs(beside) < 34 && b.nav.straight(m.x, m.y, p.x - p.dy * beside, p.y + p.dx * beside) < p.over * 1.3 + 2;
    const off = here ? beside : wish > 0 ? Math.min(wish, p.left) : -Math.min(-wish, p.right);
    let x = p.x - p.dy * off;
    let y = p.y + p.dx * off;
    // All the way over, not up onto the top of the bank.
    if (here) for (let k = 0; k < 6 && b.world.walk[b.world.index(x, y)]! > 2.5; k++) { x += p.dx; y += p.dy; }
    const from = m.way[0] ?? m;
    // Free all the way? Walking along inside a bank is as slow as pushing through it.
    const free = (): boolean => m.floor === 0 && b.nav.straight(from.x, from.y, x, y) < (p.over ? p.over * 1.5 + 2 : Math.hypot(x - from.x, y - from.y) * 1.4 + 1.2);
    let direct = free();
    if (!direct) {
      x = p.x;
      y = p.y;
      direct = free();
    }
    if (!direct && m.way.length) return;
    m.track = next;
    if (m.slot) leaveSlot(m);
    m.gait = gaitFor(b, t, m, t.order!);
    if (direct) m.way.push({ x, y, floor: m.floor });
    else send(b, m, x, y, 0, m.gait);
  });
}

/**
 * Is somebody of a team ahead of ours still close to the point where this man wants to step next? Only the team behind waits,
 * so that two teams on one road follow each other instead of mixing and waiting for each other in turn.
 */
function crowded(b: State, m: Man, x: number, y: number): boolean {
  const t = m.team;
  const dx = x - m.x;
  const dy = y - m.y;
  const d = Math.hypot(dx, dy) || 1;
  const room = m.gait === 'run' ? 4.2 : 3.4;
  const goal = t.track[t.track.length - 1]!;
  const left = dist(t.centre, goal);
  for (const o of b.teams) {
    if (o === t || o.side !== t.side || o.gone || o.vehicle || o.phase !== 'moving' || dist(o.centre, t.centre) > 60) continue;
    const theirs = dist(o.centre, goal);
    if (theirs > left + 2 || (theirs > left - 2 && b.teams.indexOf(o) > b.teams.indexOf(t))) continue;
    for (const f of o.men) {
      if (f.inSlot || f.gone || !able(f) || f.halted || Math.hypot(f.x - x, f.y - y) > room) continue;
      const to = f.way[f.way.length - 1];
      if (to && Math.hypot(to.x - x, to.y - y) > room) continue;
      // Whoever comes the other way is let through.
      if ((f.x - m.x) * dx + (f.y - m.y) * dy > -0.4 * d && Math.sin(f.heading) * dx + Math.cos(f.heading) * dy > -0.2 * d) return true;
    }
  }
  return false;
}

/** They may go back, and most of them lie where nobody can hit them. Then they need not wait until it is quiet. */
const creepsAway = (b: State, o: ActiveOrder, men: Man[]): boolean => o.kind === 'fallBack' && men.filter((m) => sheltered(b, m)).length >= men.length * 0.6;

function travel(b: State, t: Team, o: ActiveOrder, s: { able: number; nerve: number; pinned: number }): void {
  const men = t.men.filter(able);
  if (!men.length) return;
  const end = t.track.length - 1;
  if (o.kind === 'assault' && t.holdFire && ((!unseen(b, t) && discovered(b, t, o, men)) || begun(b, t, o, men))) return;
  switch (t.phase) {
    case 'moving': {
      const halted = men.filter((m) => m.halted).length;
      const drive = daringOf(t);
      if (creepsAway(b, o, men)) {
        for (const m of men) if (m.halted && sheltered(b, m)) m.halted = false;
      } else if (o.escape ? s.pinned > 0.85 : halted >= Math.max(1, men.length * (0.4 + 0.22 * drive)) || s.pinned > 0.45 + 0.2 * drive) {
        halt(b, t, men);
        return;
      }
      for (const m of men) if (m.halted && !m.way.length && m.pinned < 0.2) {
        m.halted = false;
        leaveSlot(m);
      }
      if (men.some((m) => m.track >= Math.max(0, end - 3))) arrive(b, t, o);
      return;
    }
    case 'stopped': {
      const waited = b.tick - t.phaseSince;
      const quiet = b.tick - t.lastFire;
      if (waited > 20 && creepsAway(b, o, men)) {
        resume(b, t, men);
        return;
      }
      const eager = (o.kind === 'fast' || o.kind === 'assault' || o.kind === 'fallBack' ? 0.45 : 0.28) + 0.17 * daringOf(t);
      if (waited > 30 && s.pinned < 0.65 && o.kind !== 'sneak' && !o.escape && inThePause(b, t, men)) return;
      if (waited > 50 && s.pinned < 0.6 && o.kind !== 'sneak' && !o.escape && drivenOn(b, t)) {
        for (const m of men) m.pinned *= 0.6;
        resume(b, t, men);
        return;
      }
      if ((s.pinned < 0.12 && quiet > 50 - 25 * daringOf(t)) || (s.pinned < eager && waited > 70)) {
        // Nobody gets up in front of a gun that is still firing, unless he was told to rush.
        // A bold one does it all the same, a careful one waits even when he was told to run.
        const drive = daringOf(t);
        const watched = (o.kind === 'move' ? drive < 0.38 : o.kind === 'fast' && drive < -0.38) && quiet < 250 && stillWatched(b, t, men);
        if (!watched) {
          const l = leaderOf(t);
          if (l && drive >= 0.38 && o.kind === 'move' && quiet < 250 && stillWatched(b, t, men)) b.shout(t, `${l.rec.name} does not wait for better times. Up and across!`, 2, 120, 'bold');
          resume(b, t, men);
          return;
        }
        if (waited > 150) b.shout(t, `${drive < -0.38 && leaderOf(t) ? `${leaderOf(t)!.rec.name} wants it quiet first. ` : ''}We cannot cross here: ${whoFires(b, t)}. ${smokeGrenade(t) ? 'Smoke or covering fire would help' : 'We need smoke or covering fire'}`, 3, 60, 'cross');
        return;
      }
      if (waited > 220 && s.pinned > 0.35) b.shout(t, pinnedBy(b, t, smokeGrenade(t) !== null), 3, 60, 'pinned');
      return;
    }
    case 'rush': {
      // Whoever fetches a wounded man comes after them.
      const free = men.filter((m) => !m.lifts);
      if (s.pinned > 0.4 && creepsAway(b, o, men)) {
        resume(b, t, men);
        return;
      }
      if (free.length) bound(b, t, o, free, s);
      return;
    }
    case 'assault': storm(b, t, o, men, s); return;
    case 'settling': {
      if (lastSteps(b, t, o, men, s)) return;
      if (men.every((m) => !m.way.length && m.busy === 0) || b.tick - t.phaseSince > 900) {
        t.phase = 'rest';
        t.phaseSince = b.tick;
        if (o.kind !== 'hold' && o.kind !== 'ambush') {
          if (o.path.length && !o.escape) t.sent = { x: t.centre.x, y: t.centre.y, tick: b.tick };
          t.order = null;
          t.track = [];
          if (o.kind === 'fallBack' && t.vehicle) b.shout(t, `We are out of it. The ${t.vehicle.def.kind === 'halftrack' ? 'half-track' : 'tank'} stays there`, 1);
          else if (o.kind === 'fallBack') whoIsBack(b, t, o.path[o.path.length - 1] ?? t.centre);
        }
      }
      return;
    }
    default: return;
  }
}

/**
 * Shot at on the last steps, they lie where it happened, some of them behind the last house. When it is quiet again they go on to where they were sent, three times at most.
 * True as long as somebody still has to go.
 */
function lastSteps(b: State, t: Team, o: ActiveOrder, men: Man[], s: { pinned: number }): boolean {
  const end = t.track[t.track.length - 1];
  if (!end || !o.path.length || t.tries >= 3) return false;
  const short = men.filter((m) => m.halted && !m.way.length && !m.helps && !m.carries && !m.guards && dist(m, end) > (m.inSlot ? 11 : 4));
  if (!short.length) return false;
  if (b.tick - t.phaseSince > 900) {
    b.shout(t, `We are not all in position. ${big(whoFires(b, t))}`, 2, 60, 'short');
    return false;
  }
  if (b.tick - t.lastFire < 80 || b.tick - t.lastHit < 120 || s.pinned > 0.2 || short.some((m) => m.busy > 0)) return true;
  t.tries++;
  for (const m of short) m.halted = false;
  settle(b, t, end, facingFor(b, t, end), b.tick - t.lastFire < 600 ? 'sneak' : 'walk', short);
  return true;
}

/**
 * An officer lies down beside a team that is stuck, and gets up first. That is how attacks went on, and why so many officers fell. Not every one does it, not every time, and not when the
 * fire holds him down as well.
 */
function drivenOn(b: State, t: Team): boolean {
  if (b.tick - (t.told['driven on'] ?? -9999) < 450) return false;
  for (const q of b.teams) {
    if (q === t || q.side !== t.side || q.gone || !commands(b, q)) continue;
    const l = q.men.find((m) => m.leads);
    if (!l || !able(l) || l.inside || l.pinned > 0.55 || l.mood !== 'steady' || dist(l, t.centre) > 32) continue;
    if (!b.rngMen.chance(0.15 + 0.35 * l.rec.traits.leadership)) continue;
    t.told['driven on'] = b.tick;
    // He is up for a moment, and everybody can see who gives the orders here.
    l.up = true;
    l.known = Math.min(3, l.known + 0.35);
    if (!l.inSlot) l.pose = 'crouch';
    l.brave++;
    if (!l.notes.includes('got men going who were stuck')) l.notes.push('got men going who were stuck');
    roused(b, l, `got the ${lower(t.tpl.name)} going again when it lay stuck`);
    b.shout(q, `${l.rec.name} gets the ${lower(t.tpl.name)} moving again`, 2, 20, `driven ${t.id}`);
    return true;
  }
  return false;
}

/** Seen on the way in through the dark. Close enough it is all or nothing: up and in before the others have their boots on. */
function discovered(b: State, t: Team, o: ActiveOrder, men: Man[]): boolean {
  t.holdFire = false;
  const goal = o.target!;
  if (t.tries >= 2 || men.filter((m) => dist(m, goal) < 65).length < men.length * 0.5) return false;
  t.phase = 'assault';
  t.phaseSince = b.tick;
  t.tries = 2;
  b.shout(t, 'They have seen us! Run!', 3, 30);
  rushIn(b, t, goal, men);
  return true;
}

/** The others beside them are in it already. Then there is nothing left to creep for, and every second alone costs them men over there. True if they go in at once. */
function begun(b: State, t: Team, o: ActiveOrder, men: Man[]): boolean {
  if (!b.teams.some((x) => x !== t && x.side === t.side && !x.gone && !x.vehicle && dist(x.centre, t.centre) < 75 && x.order?.kind === 'assault' && x.phase === 'assault' && x.tries >= 2)) return false;
  const goal = o.target!;
  t.holdFire = false;
  b.shout(t, 'It has begun! Up, and run!', 2, 60);
  if (men.filter((m) => dist(m, goal) < 65).length >= men.length * 0.5) {
    t.phase = 'assault';
    t.phaseSince = b.tick;
    t.tries = 2;
    rushIn(b, t, goal, men);
    return true;
  }
  for (const m of men) if (m.way.length && (m.gait === 'sneak' || m.gait === 'crawl')) m.gait = 'run';
  return false;
}

/** Everybody runs, and nobody stops halfway. */
function rushIn(b: State, t: Team, goal: Vec2, men: Man[]): void {
  const at = closestKnown(b, t, goal, 26) ?? goal;
  for (const m of men) m.track = -1;
  settle(b, t, at, headingTo(t.centre, at), 'run', undefined, 13);
  for (const m of men) {
    m.halted = false;
    m.dash = m.way.length > 0;
    m.nerve = Math.min(1, m.nerve + 0.08);
  }
}

/** Serious fire: everybody goes for the best place close by and shoots back. */
function halt(b: State, t: Team, men: Man[]): void {
  t.phase = 'stopped';
  t.phaseSince = b.tick;
  t.holdFire = false;
  for (const m of men) {
    if (m.dash || m.inSlot) continue;
    if (m.track >= 0) m.halted = true;
    const ahead = t.track[Math.min(t.track.length - 1, Math.max(0, m.track))];
    if (!takeCover(b, m, 14, ahead ? { x: ahead.dx, y: ahead.dy } : null, 0.3)) drop(b, m);
  }
  b.shout(t, `${big(whoFires(b, t))}! Taking cover`, 2, 40, 'cover');
}

function resume(b: State, t: Team, men: Man[]): void {
  t.phaseSince = b.tick;
  for (const m of men) {
    m.halted = false;
    m.track = nearestTrack(t, m);
  }
  const at = Math.min(...men.map((m) => m.track));
  let danger = 0;
  for (let i = at; i < Math.min(t.track.length, at + 9); i++) danger = Math.max(danger, dangerAt(b, t.side, t.track[i]!.x, t.track[i]!.y));
  // They have been shot at on the way: from now on in short rushes, while the others cover.
  if ((danger > 0.15 || b.tick - t.lastFire < 300) && t.order!.kind !== 'fast' && !creepsAway(b, t.order!, men)) {
    t.phase = 'rush';
    t.boundTo = Math.max(...men.map((m) => m.track));
    t.halfSince = b.tick;
    return;
  }
  t.phase = 'moving';
  for (const m of men) if (!m.dash) leaveSlot(m);
}

/** The guns that hold them down are silent for a moment: all of them run to the next cover on their way, if it is close enough. */
function inThePause(b: State, t: Team, men: Man[]): boolean {
  if (b.tick - (t.told['pause'] ?? -9999) < 130) return false;
  const ticks = lull(b, t);
  if (!ticks) return false;
  const at = Math.min(...men.map((m) => nearestTrack(t, m)));
  const from = t.track[at]!;
  // Up in a second and a half, then running, and the gunner has to find them again before he shoots.
  const far = (ticks + 10) * 0.36;
  let best = -1;
  for (let i = at + 1; i < t.track.length; i++) {
    const p = t.track[i]!;
    const d = dist(p, from);
    // Nobody climbs a bank in five seconds.
    if (p.over || d > far) break;
    if (d > 7 && coverNear(b, t, p) > 0.5) best = i;
  }
  if (best < 0 || !seize(b, t, men)) return false;
  const p = t.track[best]!;
  // There they lie down again and wait for the next one.
  t.phase = 'stopped';
  t.phaseSince = b.tick;
  t.halfSince = b.tick;
  settle(b, t, p, facingFor(b, t, p), 'run', men, 9);
  for (const m of men) {
    m.track = best;
    m.halted = false;
    m.dash = m.way.length > 0;
  }
  return true;
}

/** Open ground ahead in view of an enemy who has fired lately. */
function stillWatched(b: State, t: Team, men: Man[]): boolean {
  const at = Math.min(...men.map((m) => nearestTrack(t, m)));
  let open = 0;
  for (let i = at; i < Math.min(t.track.length, at + 8); i++) if (dangerAt(b, t.side, t.track[i]!.x, t.track[i]!.y) > 0.25) open++;
  return open >= 3 && b.known[t.side].some((k) => b.tick - k.lastFire < 150 && dist(k, t.centre) < 400);
}

function nearestTrack(t: Team, m: Man): number {
  let best = 0;
  let bestD = Infinity;
  t.track.forEach((p, i) => {
    const d = Math.hypot(p.x - m.x, p.y - m.y) - i * 0.15;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

const inHalf = (t: Team, m: Man, men: Man[]): 0 | 1 => {
  // The gun and the man who feeds it stay together and cover first.
  if (m.weapon.kind === 'lmg' || m.weapon.kind === 'mmg' || m.weapon.kind === 'autoRifle' || m.rec.role === 'loader') return 1;
  const guns = t.men.some((x) => able(x) && (x.weapon.kind === 'lmg' || x.weapon.kind === 'mmg' || x.weapon.kind === 'autoRifle'));
  const i = men.indexOf(m);
  return guns ? (i % 3 === 2 ? 1 : 0) : ((i % 2) as 0 | 1);
};

/** One half runs from cover to cover while the other half shoots, then they change. */
function bound(b: State, t: Team, o: ActiveOrder, men: Man[], s: { pinned: number }): void {
  const end = t.track.length - 1;
  if (o.kind === 'advance' && goIn(b, t, o, men)) return;
  const moving = men.filter((m) => men.length < 3 || inHalf(t, m, men) === t.half);
  const waiting = men.filter((m) => !moving.includes(m));
  const underway = moving.some((m) => m.way.length > 0 && !m.halted);
  if (underway && b.tick - t.halfSince < 300) return;
  // Men who know their trade put smoke between themselves and the gun before they cross.
  if (o.kind !== 'fallBack' && b.tick - t.lastFire < 60 && t.fireFrom && b.tick - (t.told['smoke'] ?? -9999) > 350 && smokeGrenade(t) && dangerAt(b, t.side, t.centre.x, t.centre.y) > 0.2 &&
    dist(t.fireFrom, t.centre) > 35 && b.world.smokeAt(t.centre.x, t.centre.y) < 0.02) {
    t.told['smoke'] = b.tick;
    screen(b, t);
  }
  const held = s.pinned > 0.6 || (waiting.length > 0 && waiting.every((m) => m.pinned > 0.6));
  if (held && o.kind !== 'fallBack' && s.pinned < 0.75 && inThePause(b, t, men)) return;
  if (held) {
    if (b.tick - t.halfSince > 80 && s.pinned < 0.85 && o.kind !== 'fallBack' && drivenOn(b, t)) for (const m of men) m.pinned *= 0.6;
    if (b.tick - t.halfSince > 250) b.shout(t, pinnedBy(b, t, false), 3, 60, 'pinned');
    return;
  }
  if (b.tick - t.halfSince < 15) return;
  const front = Math.max(...men.map((m) => m.track));
  if (moving.every((m) => m.track >= end - 1) && waiting.every((m) => m.track >= end - 1)) {
    if (o.kind === 'assault') {
      t.phase = 'assault';
      t.phaseSince = b.tick;
      t.tries = 0;
    } else arrive(b, t, o);
    return;
  }
  // Change over: the half that is behind goes next.
  const back0 = Math.min(...moving.map((m) => m.track));
  const back1 = waiting.length ? Math.min(...waiting.map((m) => m.track)) : Infinity;
  if (back1 < back0) {
    t.half = t.half ? 0 : 1;
    t.halfSince = b.tick - 8;
    return;
  }
  const contact = b.tick - t.lastFire < 300 || dangerAt(b, t.side, t.centre.x, t.centre.y) > 0.1;
  const away = o.kind === 'fallBack';
  const lo = Math.min(end, Math.max(back0 + 2, front + (away ? 3 : contact ? 1 : 3)));
  const hi = Math.min(end, front + (away ? 7 : contact ? 4 : 9));
  let best = hi;
  let top = -Infinity;
  for (let i = lo; i <= hi; i++) {
    const p = t.track[i]!;
    const v = coverNear(b, t, p) - dangerAt(b, t.side, p.x, p.y) * 1.5 + (i - lo) * 0.08;
    if (v > top) {
      top = v;
      best = i;
    }
  }
  // Nobody crosses before the others shoot, as long as there is somebody to shoot at.
  if (contact && !away && waiting.length > 0 && t.fireAt && b.tick - t.halfSince < 90 && !waiting.some((m) => b.tick - m.lastShot < 50)) return;
  const p = t.track[best]!;
  t.boundTo = best;
  t.halfSince = b.tick;
  const facing = o.kind === 'fallBack' ? facingFor(b, t, t.centre) : t.inFight ? facingFor(b, t, p) : Math.atan2(p.dx, p.dy);
  settle(b, t, p, facing, contact || o.kind === 'fallBack' ? 'run' : 'walk', moving, 9);
  for (const m of moving) {
    m.track = best;
    m.halted = false;
    m.dash = contact;
  }
}

/** The way ends at an enemy they know of, and they are at throwing distance. Lying down in front of his hedge is the worst they could do. */
function goIn(b: State, t: Team, o: ActiveOrder, men: Man[]): boolean {
  if (men.length < 3 || men.some((m) => m.dash && m.way.length)) return false;
  const end = t.track[t.track.length - 1]!;
  const foe = closestKnown(b, t, end, 20);
  if (!foe || Math.min(...men.map((m) => dist(m, foe))) > 34) return false;
  o.kind = 'assault';
  o.target = foe;
  t.phase = 'assault';
  t.phaseSince = b.tick;
  t.tries = 1;
  t.fireAt = { ...aimPoint(b, t, o), until: b.tick + 400 };
  b.shout(t, 'Close enough. We go in!', 2, 60);
  return true;
}

function coverNear(b: State, t: Team, p: TrackPoint): number {
  const f = facingFor(b, t, p);
  let n = 0;
  for (const s of b.slots.near(p, 7)) if (!s.owner && (s.nx === 0 && s.ny === 0 ? 0.8 : s.nx * Math.sin(f) + s.ny * Math.cos(f)) > 0.3) n += s.h > 0.5 ? 0.3 : 0.08;
  return Math.min(1.5, n);
}

function arrive(b: State, t: Team, o: ActiveOrder): void {
  if (o.kind === 'assault') {
    t.phase = 'assault';
    t.phaseSince = b.tick;
    t.tries = 0;
    return;
  }
  const last = t.track[t.track.length - 1]!;
  t.phase = 'settling';
  t.phaseSince = b.tick;
  const men = t.men.filter(able);
  const facing = facingFor(b, t, last);
  t.tries = 0;
  for (const m of men) m.halted = false;
  if (men.length) settle(b, t, last, facing, gaitFor(b, t, men[0]!, o));
  t.holdFire = o.kind === 'ambush';
}

// ---------------------------------------------------------------- assault

function shortenForAssault(b: State, t: Team, o: ActiveOrder): void {
  const goal = o.target!;
  if (t.holdFire) {
    // In the dark they line up where no sentry can see them yet, and run from there.
    const i = t.track.findIndex((p) => dist(p, goal) < 58);
    if (i > 0) t.track = t.track.slice(0, i + 1);
    return;
  }
  // The last covered point before the final rush, 12 to 30 metres away.
  for (let i = 0; i < t.track.length; i++) {
    const d = dist(t.track[i]!, goal);
    if (d > 32) continue;
    let cut = i;
    let top = -Infinity;
    for (let j = i; j < t.track.length && dist(t.track[j]!, goal) > 11; j++) {
      const v = coverNear(b, t, t.track[j]!) + (dist(t.track[j]!, goal) < 26 ? 0.3 : 0);
      if (v > top) {
        top = v;
        cut = j;
      }
    }
    t.track = t.track.slice(0, Math.max(1, cut + 1));
    return;
  }
}

/** Fire and grenades from close by, then all together. */
function storm(b: State, t: Team, o: ActiveOrder, men: Man[], s: { nerve: number; pinned: number }): void {
  const goal = o.target!;
  const waited = b.tick - t.phaseSince;
  if (t.tries === 0) {
    if (blowGap(b, t, goal)) {
      t.tries = 9;
      return;
    }
    const last = t.track[t.track.length - 1]!;
    settle(b, t, last, headingTo(last, goal), t.holdFire && unseen(b, t) ? 'sneak' : 'run', undefined, 10);
    t.fireAt = { ...aimPoint(b, t, o), until: b.tick + 400 };
    t.tries = 1;
    return;
  }
  if (t.tries === 9) {
    // The charge is laid. Wait for the bang.
    if (waited > 260) {
      t.order = null;
      t.phase = 'rest';
    }
    return;
  }
  if (t.tries === 1) {
    // Three men are no assault. They wait under cover until most of the others are there.
    // In the dark they have lined up further away, and there they still are when the shooting begins.
    const line = t.track.length ? dist(t.track[t.track.length - 1]!, goal) + 17 : 0;
    const close = men.filter((m) => dist(m, goal) < Math.max(t.holdFire ? 75 : 45, line));
    const drive = daringOf(t);
    const ready = close.filter((m) => !m.way.length && m.pinned < 0.45 + 0.15 * drive).length;
    const coming = men.filter((m) => !close.includes(m) && m.way.length > 0).length;
    const foes = b.men.filter((e) => e.side !== t.side && fit(e) && visibleNow(b, e) && dist(e, goal) < 14);
    const quiet = foes.length === 0 || foes.every((e) => e.pinned > 0.5);
    const late = waited > (t.holdFire ? 1300 : 480) && (men.every((m) => !m.way.length) || waited > 1300);
    const few = (waited > 300 && foes.length === 0 && b.tick - t.lastFire > 100 ? 0.4 : 0.6) - 0.15 * drive;
    const gathered = waited > 45 && ready >= Math.max(1, men.length * few) && (coming === 0 || waited > 260) && (quiet || waited > 110 - 60 * drive);
    // They have waited long enough, most of them are there and nobody holds them down: then now.
    if ((gathered || (late && close.length >= men.length * 0.6 && s.pinned < 0.4 + 0.2 * drive)) && s.nerve > 0.25 - 0.1 * drive) {
      t.tries = 2;
      t.phaseSince = b.tick;
      b.shout(t, t.holdFire ? 'Not a sound. Go!' : 'Going in!', 2);
      t.holdFire = false;
      const lead = leaderOf(t);
      if (lead) {
        lead.brave += 1;
        lead.notes.push('led an assault');
      }
      t.told['charge foes'] = b.men.filter((e) => e.side !== t.side && fit(e) && !e.captured && dist(e, goal) < 20).length;
      t.told['charge men'] = men.length;
      rushIn(b, t, goal, men);
      return;
    }
    if (late && close.length >= men.length * 0.6 && s.pinned < 0.85 && drivenOn(b, t)) {
      // One more try, with him beside them.
      for (const m of men) m.pinned *= 0.5;
      t.phaseSince = b.tick - 280;
      return;
    }
    if (late) {
      b.shout(t, s.pinned >= 0.4 ? 'We cannot get in. They have us pinned' : close.length < men.length * 0.6 ? 'Too few of us got here. We cannot go in' : 'They will not go in', 3);
      t.order = null;
      t.phase = 'rest';
    }
    return;
  }
  t.fireAt = null;
  for (const m of men) if (m.halted) m.halted = false;
  if (t.tries === 2) {
    // Through snow or a wood sixty metres take a minute. A few who are left behind on the way are not waited for.
    const running = men.filter((m) => m.way.length && m.dash && dist(m, goal) > 12).length;
    if (men.some((m) => m.way.length && (m.dash || dist(m, goal) < 40)) && waited < (running > men.length * 0.4 ? 800 : 240)) return;
    t.tries = 3;
    t.phaseSince = b.tick;
    return;
  }
  // Inside. Now along the hedge or from room to room, until nobody is left there: a burst, a grenade, a few steps.
  const foes: { x: number; y: number; house: number; floor: number }[] = b.men.filter((e) => e.side !== t.side && fit(e) && !e.captured && e.mood !== 'surrendered' && visibleNow(b, e) && dist(e, goal) < 34);
  // Nobody in sight, but there was fire from there a moment ago: they go and look.
  if (!foes.length) {
    const at = closestKnown(b, t, t.centre, 30);
    if (at && dist(at, goal) < 34 && !men.some((m) => dist(m, at) < 4)) foes.push({ ...at, house: -1, floor: 0 });
  }
  if (foes.length && waited < 700 && s.pinned < 0.75 && s.nerve > 0.15) {
    for (const m of men) {
      if (m.way.length || m.busy > 0 || m.pinned > 0.6 || b.tick - m.lastMoved < 22 + (m.id % 4) * 5) continue;
      const e = foes.reduce((p, q) => (dist(q, m) < dist(p, m) ? q : p));
      const d = dist(e, m);
      const open = 'rec' in e && canSee(b, m, e as Man) > 0.3;
      if (d > 45 || (d < 12 && open)) continue;
      // Only the bank is between them: a grenade over it, or over it himself.
      if (d < 9 && d > 3 && b.rngMen.chance(0.4) && lob(b, t, m, e)) continue;
      const step = d < 9 ? (d + 0.8) / d : (d < 14 ? d - 4 : 9) / d;
      const p = b.nav.free({ x: m.x + (e.x - m.x) * step + b.rngMen.range(-2.2, 2.2), y: m.y + (e.y - m.y) * step + b.rngMen.range(-2.2, 2.2) }, 3);
      if (!p) continue;
      leaveSlot(m);
      if (send(b, m, p.x, p.y, e.house >= 0 ? e.floor : 0, 'run', 4000)) m.dash = m.way.length > 0;
    }
    return;
  }
  if (!foes.length && waited < 40) return;
  t.order = null;
  t.track = [];
  t.phase = 'rest';
  t.phaseSince = b.tick;
  const at = men.length ? t.centre : goal;
  const fallen = t.men.filter((m) => !able(m) && !m.gone && dist(m, goal) < 60).length;
  if (dist(at, goal) >= 25) b.shout(t, 'We had to stop short of it', 2);
  else if (!foes.length) {
    b.shout(t, fallen >= men.length ? `We are in, but there ${men.length === 1 ? 'is only one' : `are only ${men.length}`} of us left` : 'We are in', 2);
    tookIt(b, t, goal, t.told['charge foes'] ?? 0, Math.max(0, (t.told['charge men'] ?? 0) - men.length), men.length);
  }
  settle(b, t, dist(at, goal) < 25 ? goal : at, facingFor(b, t, goal), foes.length ? 'crawl' : 'sneak');
}

/** A hand grenade over the bank, when none of ours is on the other side. */
function lob(b: State, t: Team, m: Man, e: Vec2): boolean {
  const id = kits[t.tpl.nation].grenade;
  if ((t.ammo[id] ?? 0) <= 0 || !m.up || b.tick - (t.told['lob'] ?? -999) < 30) return false;
  for (const f of b.men) if (f !== m && f.side === m.side && fit(f) && !f.inSlot && dist(f, e) < 5) return false;
  t.told['lob'] = b.tick;
  t.ammo[id]!--;
  m.act = 'throw';
  m.busy = 12;
  const at = { x: e.x, y: e.y };
  m.then = () => throwGrenade(b, m, id, at.x, at.y);
  return true;
}

/** The nearest enemy we know of around a place. That is where the rush must end, not where the finger was on the map. */
function closestKnown(b: State, t: Team, at: Vec2, reach: number): Vec2 | null {
  let best: Known | null = null;
  let top = reach;
  for (const k of b.known[t.side]) {
    if (k.lastSign < 0 || k.unc > 12 || k.team.vehicle || b.tick - Math.max(k.lastFire, k.lastSeen) > 400) continue;
    const d = dist(k, at);
    if (d < top) {
      top = d;
      best = k;
    }
  }
  return best && { x: best.x, y: best.y };
}

// ---------------------------------------------------------------- fire and smoke

function openFire(b: State, t: Team, o: ActiveOrder): void {
  const p = aimPoint(b, t, o);
  t.fireAt = { ...p, until: Infinity, ...(o.contact ? { contact: o.contact } : {}) };
  t.holdFire = false;
  t.facing = headingTo(t.centre, p);
  // Those without a clear shot look for one close by.
  for (const m of t.men) if (able(m) && !reaches(b, m, p.x, p.y, p.z)) betterView(b, m, p, 14);
}

/** Moves a man to a place close by from which his bullets get there. */
function betterView(b: State, m: Man, p: { x: number; y: number; z: number }, reach: number): boolean {
  const facing = headingTo(m, p);
  let best: Slot | null = null;
  let top = 0.4;
  for (const s of b.slots.near(m, reach)) {
    if (s.owner) continue;
    const v = b.slots.score(s, m, Math.sin(facing), Math.cos(facing), 0);
    if (v < top) continue;
    const z = b.slots.floorHeight(s) + b.slots.eye(s);
    const d = dist(s, p) || 1;
    if (b.world.fly(s.x, s.y, z, (p.x - s.x) / d, (p.y - s.y) / d, (p.z - z) / d, d, s.house, 1) < d - 3.2) continue;
    if (b.nav.straight(m.x, m.y, s.x, s.y) > dist(m, s) * 3 + 2 && s.house < 0) continue;
    top = v;
    best = s;
  }
  return best !== null && claim(b, m, best, b.tick - m.team.lastFire < 60 ? 'crawl' : 'run');
}

/** Somebody stopped to look after a friend, or lay under fire, and when he looks up the others are gone. He goes after them. */
function catchUp(b: State, t: Team): void {
  if (b.tick - (t.told['catch up'] ?? -9999) < 40 || b.tick - t.phaseSince < 60) return;
  t.told['catch up'] = b.tick;
  const men = t.men.filter(able);
  if (men.length < 3 && !t.regroup) return;
  const middle = (n: number[]): number => n.sort((p, q) => p - q)[Math.floor(n.length / 2)]!;
  const at = regroup(b, t) ?? { x: middle(men.map((m) => m.x)), y: middle(men.map((m) => m.y)) };
  for (const m of men) {
    if (m.way.length || m.busy > 0 || m.helps || m.guards || m.carries || m.fetch || m.pinned > 0.45 || dist(m, at) < 34) continue;
    m.halted = false;
    settle(b, t, at, t.facing, dangerAt(b, t.side, m.x, m.y) > 0.2 ? 'run' : 'walk', [m]);
    return;
  }
}

/** The team shoots, but this man has only earth in front of him. The machine gun goes first, never more than two at a time. */
function seekField(b: State, t: Team): void {
  const f = t.fireAt;
  if (!f || t.holdFire || b.tick - (t.told['field'] ?? -9999) < 50) return;
  t.told['field'] = b.tick;
  const men = t.men.filter((m) => able(m) && !m.way.length && m.busy === 0 && !m.target && m.pinned < 0.3 && !m.helps && !m.guards && b.tick - m.lastShot > 60 && b.tick - m.lastCover > 150 &&
    m.weapon.kind !== 'mortar' && m.weapon.kind !== 'atGun' && m.weapon.kind !== 'pistol' && (m.weapon.kind !== 'smg' || dist(m, f) < 80));
  men.sort((p, q) => (q.weapon.roundsPerBurst > 2 ? 1 : 0) - (p.weapon.roundsPerBurst > 2 ? 1 : 0));
  let n = 0;
  for (const m of men) {
    if (n >= 2 || reaches(b, m, f.x, f.y, f.z)) continue;
    m.lastCover = b.tick;
    if (betterView(b, m, f, m.weapon.roundsPerBurst > 2 ? 16 : 10)) n++;
  }
}

/** Covering fire has done its work: whoever shot from there a moment ago has his head down. That is the moment the others wait for, and they cannot see it from their ditch. */
function silenced(b: State, t: Team): void {
  const f = t.fireAt;
  if (!f || b.tick - t.phaseSince < 80 || b.tick - t.lastFired > 25 || b.tick - (b.hushed[t.side] ?? -9999) < 1000) return;
  const foes = b.known[t.side].filter((k) => k.lastSign >= 0 && dist(k, f) < 24 + k.unc * 0.5 && b.tick - k.lastFire < 500);
  if (!foes.length || foes.some((k) => k.bursts < 3 || b.tick - k.lastFire < 60) || !foes.some((k) => b.tick - k.lastFire < 160)) return;
  b.hushed[t.side] = b.tick;
  const gun = foes.find((k) => k.guess === 'machineGun');
  b.shout(t, `${gun ? 'Their machine gun has' : 'They have'} gone quiet over there. Now is the time!`, 2, 30, 'silenced');
}

function keepFiring(b: State, t: Team, o: ActiveOrder): void {
  silenced(b, t);
  if (o.contact) {
    const k = b.known[t.side].find((x) => x.id === o.contact);
    if (!k || (b.tick - Math.abs(k.lastSign) > 700 && b.tick - t.phaseSince > 700)) {
      b.shout(t, 'Nothing moves there any more. Holding fire', 1);
      t.order = null;
      t.fireAt = null;
      return;
    }
    const p = aimPoint(b, t, o);
    if (t.fireAt) Object.assign(t.fireAt, p);
    volley(b, t, k);
    return;
  }
  // As long as somebody stirs there they keep at it. Otherwise two minutes are enough, and the last quarter of the ammunition is not for hedges.
  const goal = o.target!;
  const alive = b.known[t.side].some((k) => dist(k, goal) < 28 + k.unc && b.tick - Math.max(k.lastFire, k.lastSeen) < 600);
  const low = share(t) < 0.25;
  if (b.tick - t.phaseSince > 1200 && (!alive || low)) {
    b.shout(t, low ? 'Saving our last ammunition' : 'Nothing stirs there any more. Holding fire', 1);
    t.order = null;
    t.fireAt = null;
  }
}

function throwSmoke(b: State, t: Team, o: ActiveOrder): void {
  const id = smokeGrenade(t);
  const goal = o.target!;
  if (!id || t.tries >= 2) {
    t.order = null;
    return;
  }
  let best: Man | null = null;
  for (const m of t.men) if (able(m) && m.busy === 0 && m.pinned < 0.75 && m.house < 0 && (!best || dist(m, goal) < dist(best, goal))) best = m;
  if (!best) {
    if (b.tick - t.phaseSince > 200) t.order = null;
    return;
  }
  const thrower = best;
  const d = dist(thrower, goal);
  const reach = Math.min(1, 34 / Math.max(1, d));
  const side = t.tries === 0 ? 0 : 6;
  const x = thrower.x + (goal.x - thrower.x) * reach + (side * (goal.y - thrower.y)) / Math.max(1, d);
  const y = thrower.y + (goal.y - thrower.y) * reach - (side * (goal.x - thrower.x)) / Math.max(1, d);
  t.ammo[id]!--;
  t.tries++;
  thrower.way = [];
  thrower.act = 'throw';
  thrower.busy = 14;
  thrower.then = () => throwGrenade(b, thrower, id, x, y);
}

/** Smoke towards the enemy who is shooting at us. */
function screen(b: State, t: Team): void {
  const id = smokeGrenade(t);
  const from = t.fireFrom;
  if (!id || !from) return;
  const m = t.men.find((x) => able(x) && x.busy === 0 && x.pinned < 0.8 && x.house < 0);
  if (!m) return;
  const d = dist(m, from) || 1;
  const reach = Math.min(28, d * 0.55);
  t.ammo[id]!--;
  m.act = 'throw';
  m.busy = 14;
  m.then = () => throwGrenade(b, m, id, m.x + ((from.x - m.x) / d) * reach, m.y + ((from.y - m.y) / d) * reach);
}

// ---------------------------------------------------------------- without being told

/** Where the enemy's ground begins, seen from here. Both sides know the start line. */
function frontOf(b: State, t: Team): Vec2 {
  const c = t.centre;
  let best = homeOf(b, t.side === 'allied' ? 'axis' : 'allied');
  let top = Infinity;
  for (const z of b.map.zones) {
    if ((z.role === 'attacker') === (b.setup.attacker === t.side)) continue;
    z.outline.forEach((p, i) => {
      const q = z.outline[(i + 1) % z.outline.length]!;
      const l = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 || 1;
      const f = clamp(((c.x - p.x) * (q.x - p.x) + (c.y - p.y) * (q.y - p.y)) / l, 0, 1);
      const e = { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f };
      const d = dist(e, c);
      if (d < top && d > 15) {
        top = d;
        best = e;
      }
    });
  }
  return best;
}

/**
 * Can anybody of the team look at the place where they think he is? Without an order nobody shoots through two hedges at a noise. That would only tell
 * the enemy where they are, and it is what makes the fields so quiet.
 */
function inView(b: State, t: Team, k: Known): boolean {
  if (dist(t.centre, k) > b.flashRange()) return false;
  const s = likelySpot(b, k, t.centre);
  let looked = 0;
  for (const m of t.men) {
    if (!able(m) || m.inside) continue;
    if (b.world.clear(m.x, m.y, m.z + (m.inSlot && m.slot ? b.slots.eye(m.slot) : 1.2), s.x, s.y, s.z, m.house, s.house) > 0.06) return true;
    if (++looked >= 4) break;
  }
  return false;
}

/** Shell after shell on the same hedge: whoever has no hole and no order to stay gets out of there. */
function leaveBarrage(b: State, t: Team): boolean {
  t.shelled = t.shelled.filter((x) => b.tick - x < 250);
  const bursts = new Set(t.shelled).size;
  if (b.men.some((e) => e.side !== t.side && fit(e) && visibleNow(b, e) && dist(e, t.centre) < 45)) return false;
  // Under a roof a mortar does little. Whoever runs out into the street is hit.
  const here = t.men.filter(able);
  if (here.filter((m) => m.house >= 0 && b.world.houses[m.house]!.damage < 0.6).length * 2 >= here.length) return false;
  // In a trench or a deep ditch it is safer than anywhere on the way.
  if (here.filter((m) => m.inSlot && (m.slot!.kind === 'trench' || m.slot!.kind === 'ditch' || m.slot!.kind === 'hole') && m.slot!.h > 0.7).length * 2 > here.length) return false;
  const hurt = t.men.some((m) => !fit(m) && b.tick - m.lastNearMiss < 250);
  if (bursts < (hurt ? 2 : 3) || t.dig > 0.25 || t.order || b.tick - (t.told['barrage'] ?? -9999) < 900 || teamState(t).pinned > 0.85) return false;
  t.told['barrage'] = b.tick;
  // Once only. If it starts again as soon as they are back, somebody has that place on his map.
  t.back = b.tick - (t.told['returned'] ?? -9999) > 3000 ? { x: t.centre.x, y: t.centre.y, facing: t.facing, tick: b.tick } : null;
  const home = headingTo(t.centre, homeOf(b, t.side));
  const foe = headingTo(t.centre, frontOf(b, t));
  let best: Vec2 | null = null;
  let top = -Infinity;
  // The nearest enemy they know of: whatever happens, not closer to him.
  const near = b.known[t.side].filter((q) => q.lastSign >= 0 && b.tick - q.lastSign < 3000 && dist(q, t.centre) < 250);
  for (let k = 0; k < 7; k++) {
    const a = home + ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI) / 8;
    const p = b.nav.free({ x: clamp(t.centre.x + Math.sin(a) * 45, 3, b.world.W - 3), y: clamp(t.centre.y + Math.cos(a) * 45, 3, b.world.H - 3) }, 6);
    if (!p) continue;
    const v = -dangerAt(b, t.side, p.x, p.y) * 2 + (b.world.lee[b.world.index(p.x, p.y)] ? 0.8 : 0) - k * 0.06 -
      // Back or slantwise back, never towards the enemy.
      Math.max(0, 0.2 - Math.cos(a - home)) - Math.max(0, Math.cos(a - foe) + 0.1) * 2.2 - (near.some((q) => dist(q, p) < dist(q, t.centre) - 12) ? 0.7 : 0) - (b.teams.some((o) => o !== t && o.side === t.side && !o.gone && dist(o.centre, p) < 18) ? 0.8 : 0);
    if (v > top) {
      top = v;
      best = p;
    }
  }
  if (!best) return false;
  const seen = b.known[t.side].some((k) => k.lastSign >= 0 && b.tick - Math.max(k.lastSeen, k.lastFire) < 600 && dist(k, t.centre) < 350 && b.world.clear(k.x, k.y, b.world.ground(k.x, k.y) + 1.5, t.centre.x, t.centre.y, b.world.ground(t.centre.x, t.centre.y) + 1, -1, -1) > 0.1);
  b.shout(t, seen ? 'They have the range! Out of here' : 'They have the range! Somebody must be watching us. Out of here', 2, 60);
  begin(b, t, { kind: 'fast', path: [best], own: true, escape: true });
  t.delay = Math.min(t.delay, 12);
  return true;
}

/** Half of them are down and the enemy is on top of them. A leader with sense takes the rest out before nobody is left. Only once. */
function hadEnough(b: State, t: Team, s: { able: number; left: number; nerve: number; pinned: number }): boolean {
  const n = t.men.length;
  const drive = daringOf(t);
  if (n < 5 || s.left < 2 || s.left > n * (0.5 - 0.13 * drive) || b.tick - t.lastHit > 200 || s.pinned > 0.7 || t.told['enough'] !== undefined || t.order?.kind === 'fallBack' || t.phase === 'assault' ||
    t.men.some((m) => able(m) && m.book.stood && b.tick - m.lastShot < 200)) return false;
  // Told to hold, they hold a little longer.
  if (s.nerve > (t.order?.kind === 'hold' || t.order?.kind === 'ambush' ? 0.42 : 0.55) - 0.1 * drive) return false;
  let foes = 0;
  for (const e of b.men) if (e.side !== t.side && !e.inside && fit(e) && visibleNow(b, e) && dist(e, t.centre) < 110) foes++;
  if (foes < s.left) return false;
  t.told['enough'] = b.tick;
  t.queue = [];
  b.shout(t, `Only ${s.left} of us left. We are getting out of here`, 3);
  begin(b, t, { kind: 'fallBack', path: [retreatPoint(b, t)], own: true });
  t.delay = Math.min(t.delay, 10);
  return true;
}

/** It has been quiet there for half a minute: back to where they were told to be. */
function goBack(b: State, t: Team): boolean {
  const p = t.back!;
  if (t.order || t.queue.length || b.withdrawing[t.side]) return false;
  if (b.tick - p.tick > 3000) {
    t.back = null;
    return false;
  }
  if (b.tick - p.tick < 400 || b.tick - t.lastFire < 300 || t.shelled.length || b.bursts.some((s) => b.tick - s.tick < 300 && Math.hypot(s.x - p.x, s.y - p.y) < 45)) return false;
  if (b.known[t.side].some((k) => k.lastSign >= 0 && b.tick - k.lastSeen < 600 && dist(k, p) < 40)) return false;
  t.back = null;
  // Not to the place where half of them are lying.
  const there = b.fallen.filter((f) => f.side === t.side && b.tick - f.tick < 6000 && Math.hypot(f.x - p.x, f.y - p.y) < 18).length;
  if (there >= 3 || (there > 0 && t.men.filter(able).length * 2 <= t.men.length)) {
    b.shout(t, 'We are not going back there. Too many of us are lying there already', 2);
    return false;
  }
  const at = b.nav.free(p, 8);
  if (!at) return false;
  t.told['returned'] = b.tick;
  b.shout(t, 'It has stopped. Back to our places', 1, 60);
  begin(b, t, { kind: 'move', path: [at], facing: p.facing, own: true });
  return true;
}

/** A marksman never shoots four times from the same hole. */
function changePlace(b: State, t: Team): void {
  const m = t.men.find((x) => able(x) && x.weapon.kind === 'sniper');
  if (!m || m.way.length || m.busy > 0 || m.pinned > 0.4 || m.shots - (t.told['shots'] ?? 0) < 3 || b.tick - m.lastShot < 25) return;
  t.told['shots'] = m.shots;
  const fx = Math.sin(t.facing);
  const fy = Math.cos(t.facing);
  let best: Slot | null = null;
  let top = 0.5;
  for (const s of b.slots.near(m, 30)) {
    const d = dist(s, m);
    if (s.owner || d < 9 || (s.house >= 0 && s.house !== m.house)) continue;
    const v = b.slots.score(s, m, fx, fy, 2.4) - d / 40 - (b.nav.straight(m.x, m.y, s.x, s.y) > d * 2 + 2 ? 0.8 : 0);
    if (v > top) {
      top = v;
      best = s;
    }
  }
  if (!best || !claim(b, m, best, 'sneak')) return;
  const others = t.men.filter((x) => x !== m && able(x) && !x.way.length);
  if (others.length) settle(b, t, best, t.facing, 'sneak', others, 9);
  b.shout(t, 'Changing place before they find us', 1, 90);
}

/** Half a company in one orchard corner: an old hand sees what a single mortar would do to them, and says so before it happens. */
function packed(b: State, t: Team): void {
  if (b.tick < 600 || b.tick - t.phaseSince < 80 || b.warned.has('crowd ' + t.side) || t.riding) return;
  let near = 0;
  for (const m of b.men) if (m.side === t.side && !m.inside && !m.gone && m.house < 0 && Math.hypot(m.x - t.centre.x, m.y - t.centre.y) < 22 && fit(m)) near++;
  if (near < 19) return;
  b.warned.add('crowd ' + t.side);
  b.shout(t, 'There are too many of us in one place. A single mortar could hit us all', 2);
}

/** Standing somewhere: shoot back, turn to a new danger, straggling men come in. */
function idle(b: State, t: Team): void {
  if (t.phase !== 'rest') {
    t.phase = 'rest';
    t.phaseSince = b.tick;
  }
  catchUp(b, t);
  // Back at the gun they had to leave: somebody takes it again.
  if (t.gunLeft && dist(t.gunLeft, t.centre) < 14) {
    const m = t.men.find((x) => able(x) && x.busy === 0 && !x.helps && !x.guards && x.pinned < 0.5);
    const id = t.tpl.crew.map((c) => c.weapon).find((x) => weapons[x]!.kind === 'atGun');
    if (m && id && dist(m, t.gunLeft) < 1.5) {
      t.gunLeft = null;
      m.act = 'setup';
      m.busy = 60;
      m.then = () => {
        m.weapon = weapons[id]!;
        m.mag = 0;
        m.ready = true;
      };
    } else if (m && !m.way.length) {
      leaveSlot(m);
      send(b, m, t.gunLeft.x, t.gunLeft.y, 0, 'run', 6000);
    }
  }
  seekField(b, t);
  if (!t.vehicle) packed(b, t);
  if (t.tpl.kind === 'sniper' && !t.order) changePlace(b, t);
  for (const m of t.men) {
    if (!able(m) || m.way.length || m.busy > 0 || m.helps || m.guards) continue;
    // Hit from a side his cover does not protect: change place, but not over open ground. A stray bullet is no reason, least of all in an ambush:
    // whoever gets up is seen.
    // Whoever lies in the open with a bank a few steps away does not wait for the next burst.
    const bare = !t.holdFire && !m.inSlot && m.hole < 0.3 && m.house < 0;
    if (b.tick - m.lastNearMiss < (bare ? 70 : 30) && m.fireFrom && b.tick - m.lastCover > (bare ? 70 : 120) && m.pinned > (t.holdFire ? 0.5 : bare ? -1 : 0.15) && m.pinned < 0.85) {
      const d = Math.hypot(m.fireFrom.x - m.x, m.fireFrom.y - m.y) || 1;
      const fx = (m.fireFrom.x - m.x) / d;
      const fy = (m.fireFrom.y - m.y) / d;
      const covered = m.inSlot && m.slot ? (m.slot.nx === 0 && m.slot.ny === 0) || m.slot.nx * fx + m.slot.ny * fy > 0.2 : m.hole > 0.3;
      if (!covered) {
        m.lastCover = b.tick;
        takeCover(b, m, m.inSlot ? 9 : 13, null, 0.7);
      }
    } else if (!m.inSlot && m.hole < 0.3 && b.tick - m.lastCover > 200 && !t.regroup && Math.hypot(m.x - t.centre.x, m.y - t.centre.y) > 32) {
      // Left behind on the way.
      m.lastCover = b.tick;
      settle(b, t, t.centre, t.facing, 'run', [m]);
    }
  }
}

/** Decides if the team shoots at places where it only suspects somebody. */
function mind(b: State, t: Team, pinned: number): void {
  if (t.holdFire) {
    // An ambush is over when somebody shoots at them and hits. Mortar shells may fall anywhere, and a tank puts its shells into every hedge it does not like: they give nothing away.
    const aimed = b.tick - t.lastFire < 60 && b.tick - t.lastBurst > 100 && !(t.gunned && b.tick - t.gunned.tick < 120);
    const found = t.hitBy >= Math.max(1, Math.min(2, t.men.length - 3)) || (aimed && pinned > 0.35);
    if (found && t.order?.kind !== 'sneak') {
      t.holdFire = false;
      if (t.order?.kind === 'ambush') b.shout(t, 'They have found us! Shooting back', 3, 60);
    }
    return;
  }
  if (t.order?.kind === 'fire' || t.tpl.kind === 'mortar' || t.ducked || staysHidden(b, t)) return;
  if (t.fireAt && t.fireAt.until > b.tick) return;
  t.fireAt = null;
  if (t.phase === 'moving' || t.phase === 'settling') return;
  const limit = t.order?.kind === 'hold' && t.order.openFireAt ? t.order.openFireAt : Infinity;
  const share = t.start['total'] ? Object.entries(t.ammo).reduce((a, [, n]) => a + n, 0) / t.start['total'] : 1;
  if (share < 0.3) return;
  const hit = b.tick - t.lastFire < 250;
  let best: Known | null = null;
  let top = 0;
  for (const k of b.known[t.side]) {
    if (k.unc > (hit ? 32 : 22) || k.lastSign < 0 || k.team.vehicle) continue;
    // Men who are shot at fire back at the hedge it came from, even if they see nobody. That is what wins time.
    const gun = k.guess === 'machineGun';
    const quiet = b.tick - Math.max(k.lastFire, k.lastSeen);
    if (quiet > (hit ? (gun ? 350 : 250) : gun ? 200 : 120)) continue;
    const d = dist(k, t.centre);
    if (d > Math.min(limit, 450)) continue;
    // In the dark or in fog nobody shoots past his own people at something he cannot see, unless it is him they shoot at.
    if (d > b.sightRange * (hit ? 2 : 1.1) + 10) continue;
    const v = (gun ? 1.7 : 1) * (110 / (d + 60)) * (1 - k.unc / 55) * (hit ? 1.6 : 1) * (1 - quiet / 700);
    if (v > top && v >= 0.42 && inView(b, t, k)) {
      top = v;
      best = k;
    }
  }
  // Without a reason they keep quiet and save ammunition.
  if (!best || top < 0.42) return;
  const spot = likelySpot(b, best, t.centre);
  t.fireAt = { x: spot.x, y: spot.y, z: spot.z, spread: clamp(best.unc * 0.6, 2, 9), until: b.tick + 90, contact: best.id };
}

/** Is somebody of ours in the open near the place we shoot at? Then every second counts more than every round. */
function cover(b: State, t: Team): void {
  const f = t.fireAt;
  t.rapid = false;
  if (!f || t.holdFire || share(t) < 0.2) return;
  if (t.phase === 'rush') {
    t.rapid = t.men.some((m) => m.dash && m.way.length > 0 && !m.halted);
    return;
  }
  for (const o of b.teams) {
    if (o === t || o.side !== t.side || o.gone || !o.order || o.order.own || (o.phase !== 'rush' && o.phase !== 'assault' && o.phase !== 'moving' && o.phase !== 'stopped')) continue;
    if (dist(o.centre, f) > 130 || dist(o.centre, t.centre) > 260) continue;
    if (!o.men.some((m) => able(m) && !m.inSlot && m.house < 0 && b.tick - m.lastMoved < 25)) continue;
    t.rapid = true;
    return;
  }
}

/** The machine gun must not fall silent because one man fell. */
function gunner(b: State, t: Team): void {
  if (b.tick % 20 > 9) return;
  for (const f of t.men) {
    if (fit(f) && !(f.mood === 'fleeing')) continue;
    if (f.taken || !['lmg', 'mmg', 'autoRifle', 'mortar', 'rocket', 'atGun'].includes(f.weapon.kind)) continue;
    if (t.men.some((m) => m.fetch === f && able(m))) continue;
    // Two men lie beside it already. It can stay there until that eye looks somewhere else.
    if (b.tick - t.lastHit < 600 && deadly(b, t.side, f.x, f.y, 4) >= 2) {
      b.shout(t, `The ${f.weapon.kind === 'lmg' || f.weapon.kind === 'mmg' ? 'machine gun' : gunName(f.weapon.name)} lies where they shoot at us. Nobody gets to it now`, 2, 600, 'gun lies there');
      continue;
    }
    let best: Man | null = null;
    let bestD = 25;
    for (const m of t.men) {
      if (!able(m) || m.fetch || m.busy > 0 || m.pinned > 0.65 || ['lmg', 'mmg', 'autoRifle', 'mortar', 'rocket'].includes(m.weapon.kind)) continue;
      const d = Math.hypot(m.x - f.x, m.y - f.y) - (m.rec.role === 'loader' ? 8 : 0) + (m.leads ? 6 : 0);
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    if (!best) continue;
    const m = best;
    m.fetch = f;
    if (!send(b, m, f.x, f.y, f.floor, m.pinned > 0.3 ? 'crawl' : 'run', 8000)) {
      m.fetch = null;
      f.taken = true;
    }
  }
  for (const m of t.men) {
    const f = m.fetch;
    if (!f || !able(m)) {
      if (f) m.fetch = null;
      continue;
    }
    if (m.way.length || m.busy > 0) continue;
    m.fetch = null;
    if (Math.hypot(m.x - f.x, m.y - f.y) > 2.5) continue;
    f.taken = true;
    const gun = f.weapon;
    m.act = 'setup';
    m.busy = 25;
    m.then = () => {
      m.weapon = gun;
      m.mag = f.mag;
      f.mag = 0;
      m.ready = gun.setupSeconds === 0;
      m.brave += 1;
      m.book.gun = { tick: b.tick, from: f.rec.name, name: gunName(gun.name), where: whereabouts(b, m), shots: m.shots, close: 0 };
      if (gun.kind === 'lmg' || gun.kind === 'mmg' || gun.kind === 'autoRifle') m.notes.push('took over the gun when the gunner fell');
    };
    // The gun has the best place, so he takes that too.
    const near = b.slots.near(f, 2.5).find((x) => !x.owner);
    if (near) {
      leaveSlot(m);
      near.owner = m.rec.id;
      m.slot = near;
      m.inSlot = Math.hypot(near.x - m.x, near.y - m.y) < 0.6 && near.floor === m.floor;
    }
    b.shout(t, `${m.rec.name} takes over the ${gun.kind === 'mortar' ? 'mortar' : gun.kind === 'rocket' ? gunName(gun.name) : 'machine gun'}`, 1, 5);
  }
}

/** At night a commander who hears something fires a flare over it, but never while men of his own would lie in its light out in the open. */
function flarePistol(b: State, t: Team): void {
  if ((t.tpl.kind !== 'platoonHq' && t.tpl.kind !== 'companyHq') || t.holdFire || b.withdrawing[t.side]) return;
  const used = t.told['flares used'] ?? 0;
  if (used >= 4 || b.tick - (t.told['flare'] ?? -9999) < 420) return;
  // Another officer has one in the air already.
  if (b.teams.some((o) => o !== t && o.side === t.side && b.tick - (o.told['flare'] ?? -9999) < 60)) return;
  const man = t.men.find((m) => able(m) && !m.rests && m.busy === 0 && m.pinned < 0.6 && m.house < 0) ?? t.men.find((m) => able(m) && !m.rests && m.busy === 0 && m.pinned < 0.6);
  if (!man) return;
  for (const k of b.known[t.side]) {
    const d = dist(k, t.centre);
    if (k.unc > 45 || d < 35 || d > 170 || b.tick - Math.abs(k.lastSign) > 80) continue;
    if (b.flares.some((f) => Math.hypot(f.x - k.x, f.y - k.y) < f.radius * 0.7)) continue;
    const z = b.world.ground(k.x, k.y) + 1.2;
    const bare = (m: Man): boolean => m.way.length > 0 || (!m.inSlot && m.hole < 0.2 && b.world.clear(k.x, k.y, z, m.x, m.y, m.z + 0.7, -1, -1) > 0.3);
    if (b.men.some((m) => m.side === t.side && fit(m) && !m.inside && m.house < 0 && Math.hypot(m.x - k.x, m.y - k.y) < 110 && bare(m))) continue;
    // Nor over the place where others of ours are just creeping or running to.
    if (b.teams.some((o) => o.side === t.side && !o.gone && o.phase !== 'rest' && o.order?.path.length && MOVES.has(o.order.kind) && Math.min(dist(o.order.path[o.order.path.length - 1]!, k), dist(o.centre, k)) < 115)) continue;
    if (!b.rngMen.chance(0.12)) return;
    t.told['flare'] = b.tick;
    t.told['flares used'] = used + 1;
    man.act = 'throw';
    man.busy = 14;
    const at = { x: k.x + b.wind.x * 4, y: k.y + b.wind.y * 4 };
    man.then = () => {
      b.flares.push({ x: at.x, y: at.y, radius: 85, until: b.tick + 340 });
      b.tell({ type: 'flare', at, seconds: 34 });
    };
    b.shout(t, 'Flare up!', 1, 30);
    return;
  }
}

/** Shovels out. A scrape after three minutes, a foxhole after about twelve. */
function dig(b: State, t: Team): void {
  const still = t.phase === 'rest' && t.men.every((m) => !able(m) || !m.way.length);
  if (!still || (t.order && t.order.kind !== 'hold' && t.order.kind !== 'ambush' && t.order.kind !== 'fire')) return;
  if (t.dig < 0.6 && b.tick - t.lastFire > 100 && b.tick - t.phaseSince > 200) {
    t.dig = Math.min(0.6, t.dig + (t.dig < 0.3 ? 0.0017 : 0.0006) * (t.men.some((m) => m.trade === 'engineer' && able(m)) ? 1.6 : 1));
    for (const m of t.men) if (able(m)) m.tired = Math.min(0.6, m.tired + 0.002);
  }
  if (t.dig > 0.25) for (const m of t.men) if (able(m) && !m.inSlot && m.house < 0 && !m.way.length) m.hole = 0.25 + t.dig * 0.9;
}

/** Leaving the holes. They stay in the ground for whoever comes next. */
export function dropDig(b: State, t: Team): void {
  if (t.dig >= 0.5) {
    for (const m of t.men) {
      if (!able(m) || m.house >= 0 || m.hole < 0.5) continue;
      b.slots.addHole(m.x, m.y, m.hole);
      b.scars.trenches.push([{ x: m.x - 0.6, y: m.y }, { x: m.x + 0.6, y: m.y }]);
    }
  }
  t.dig = 0;
  for (const m of t.men) m.hole = 0;
}

/** One man is no team any more. As soon as nobody shoots at him he slips away to the next one, or back to where the others came from. */
function joinOthers(b: State, t: Team): boolean {
  if (!t.lone || t.order || t.tpl.kind === 'companyHq' || t.tpl.kind === 'platoonHq' || b.withdrawing[t.side]) return false;
  const man = t.men.find((m) => able(m));
  if (!man || man.weapon.kind === 'mortar' || man.weapon.kind === 'atGun' || man.guards || man.helps) return false;
  if (man.pinned > 0.25 || b.tick - man.lastNearMiss < 60) return false;
  let best: Team | null = null;
  let bestD = 220;
  for (const o of b.teams) {
    if (o === t || o.side !== t.side || o.gone || o.vehicle || o.broken || !['rifle', 'machineGun', 'engineer', 'scout'].includes(o.tpl.kind) || teamState(o).able < 2) continue;
    // Not to those who are in the thick of it, if others are nearly as close.
    const d = dist(o.centre, man) + 60 * dangerAt(b, t.side, o.centre.x, o.centre.y);
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  if (!best || dist(best.centre, man) > 14) {
    const goal = best ? best.centre : retreatPoint(b, t);
    if (!best && dangerAt(b, t.side, man.x, man.y) < 0.15) return false;
    if (!man.way.length) send(b, man, goal.x, goal.y, 0, dangerAt(b, t.side, man.x, man.y) > 0.2 ? 'sneak' : 'run');
    say(t, best ? `The last man is on his way to the ${lower(best.tpl.name)}` : 'The last man is slipping away', 'trouble');
    return true;
  }
  t.men = t.men.filter((m) => m !== man);
  best.men.push(man);
  man.team = best;
  man.leads = false;
  man.track = -1;
  man.way = [];
  leaveSlot(man);
  best.ammo[man.weapon.id] = (best.ammo[man.weapon.id] ?? 0) + Math.min(t.ammo[man.weapon.id] ?? 0, man.weapon.magazine * 6);
  settle(b, best, best.centre, best.facing, 'walk', [man]);
  b.shout(best, `${man.rec.name} joins us`, 1, 5);
  return true;
}

// ---------------------------------------------------------------- what they tell the player

function describe(b: State, t: Team, s: { able: number; left: number; nerve: number; pinned: number }): void {
  const o = t.order;
  const ammo = share(t);
  if (o?.kind === 'fallBack' && t.phase === 'moving' && s.pinned > 0.35) return say(t, 'Crawling back', 'trouble');
  if (s.pinned > 0.55) return say(t, 'Pinned down', 'trouble');
  if (s.nerve < 0.25) return say(t, 'Shaken. They need a leader', 'trouble');
  if (ammo < 0.2 && t.men.some((m) => m.errand?.kind === 'shells')) return say(t, `${ammo < 0.03 ? 'No shells left' : 'Few shells left'}. More are on the way`, 'trouble');
  if (ammo < 0.03) return say(t, 'Out of ammunition', 'trouble');
  if (t.ducked) return say(t, t.ducked.by.team.vehicle ? 'Keeping out of the sight of the tank' : 'Keeping out of the sight of the gun', 'trouble');
  const out = t.men.find((m) => m.solo);
  if (out) return say(t, `${out.rec.name} is out there alone`, 'busy');
  if (o) {
    if (t.phase === 'stopped') return say(t, 'Stopped by fire, shooting back', 'trouble');
    if ((o.kind === 'fire' || o.kind === 'smoke') && t.tpl.kind === 'mortar') return say(t, mortarStatus(b, t), 'busy');
    if (o.kind === 'fire') {
      if (!t.men.some((m) => b.tick - m.lastShot < 60)) return say(t, 'Looking for a clear shot', 'busy');
      return say(t, b.tick - t.shifted < 40 ? 'Firing past our own men' : t.rapid ? 'Covering our men, firing fast' : 'Firing', 'busy');
    }
    if (o.kind === 'smoke') return say(t, 'Throwing smoke', 'busy');
    if (t.phase === 'rush') return say(t, t.inFight ? 'Advancing in bounds, one half covers' : 'Advancing in bounds', 'busy');
    if (t.phase === 'assault') return say(t, t.tries < 2 ? 'Getting ready to go in' : 'Going in!', 'busy');
    if (t.phase === 'settling') return say(t, 'Taking up positions', 'calm');
    if (t.phase === 'moving' && o.join) return say(t, `On their way to the ${lower(b.teams.find((x) => x.id === o.join)?.tpl.name ?? 'others')}`, 'calm');
    if (t.phase === 'moving') {
      const text: Partial<Record<OrderKind, string>> = { move: 'Moving carefully', fast: 'Running', sneak: 'Sneaking', assault: 'Moving up for the assault', fallBack: 'Falling back', hold: 'Moving to the position', ambush: 'Moving to the ambush' };
      return say(t, text[o.kind] ?? 'Moving', 'calm');
    }
    if (o.kind === 'ambush') return say(t, t.holdFire ? `In ambush, waiting until ${Math.round(t.openFireAt)} m` : 'Ambush sprung', t.holdFire ? 'calm' : 'busy');
  }
  if (b.tick - (t.told['mines'] ?? -999) < 40) return say(t, 'Clearing mines', 'busy');
  if (b.tick - t.lastFired < 60) return say(t, 'In a firefight', 'busy');
  if (b.tick - t.lastFire < 60) return say(t, 'Under fire', 'trouble');
  if (t.queue[0]?.signal) return say(t, `Ready, waiting for signal ${t.queue[0].signal}`, 'calm');
  if (ammo < 0.2) return say(t, 'Low on ammunition', 'trouble');
  say(t, `${t.dig > 0.55 ? 'Dug in' : t.dig > 0.02 && o ? 'Digging in' : 'Watching'}, facing ${compass(t.facing)}`, 'calm');
}

/** Ammunition for the main weapons, 0 to 1. */
export function share(t: Team): number {
  let have = 0;
  let had = 0;
  // For a mortar, a gun or a tank only the shells count.
  const main = t.vehicle ? [t.vehicle.def.guns[0]!] : t.tpl.crew.map((c) => c.weapon).filter((id) => ['mortar', 'atGun', 'rocket'].includes(weapons[id]!.kind));
  for (const id of new Set(main.length ? main : t.tpl.crew.map((c) => c.weapon))) {
    const n = t.start[id];
    if (!n) continue;
    had += 1;
    let loaded = 0;
    for (const m of t.men) if (fit(m) && m.weapon.id === id) loaded += m.mag;
    have += Math.min(1, ((t.ammo[id] ?? 0) + loaded) / n);
  }
  return had ? have / had : 1;
}
