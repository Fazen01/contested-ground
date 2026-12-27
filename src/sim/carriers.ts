import type { Vec2 } from '../shared/index.ts';
import { dist } from '../shared/index.ts';
import { whereabouts } from './deeds.ts';
import type { Errand } from './errands.ts';
import { dangerAt, homeOf, leaveSlot } from './men.ts';
import type { Man, State, Team } from './state.ts';
import { able, fit } from './state.ts';
import { begin, settle } from './teams.ts';
import { gunName } from './words.ts';

/**
 * A mortar has its shells beside it for ten minutes, a gun for a few more. Then the bearers go back to where the company has put the rest down, and come with as much as a man can carry.
 * That takes them five minutes or more, they are missed at the tube meanwhile, and somebody may see them on the way. A company that came into the battle short of ammunition has nothing lying there.
 */

/** What one man brings, by the weight of the shell. */
const LOAD = { light: 6, heavy: 4, gun: 3 } as const;
/** How far back the shells lie. */
const BACK = 170;

/** The weapon that needs them. */
const tube = (t: Team): Man | undefined => t.men.find((m) => able(m) && (m.weapon.kind === 'mortar' || m.weapon.kind === 'atGun'));

/** Once a second for every team. */
export function fetchShells(b: State, t: Team): void {
  if ((t.tpl.kind !== 'mortar' && t.tpl.kind !== 'gun') || t.phase !== 'rest' || t.dozes || t.broken || t.holdFire || b.withdrawing[t.side] || b.tick < 1200 || t.gunLeft) return;
  if (t.men.some((m) => m.errand?.kind === 'shells')) return;
  const m = tube(t);
  const start = m ? t.start[m.weapon.id] ?? 0 : 0;
  if (!m || !start || (t.ammo[m.weapon.id] ?? 0) + m.mag > start * 0.45) return;
  const full = t.tpl.carried[m.weapon.id] ?? start;
  const trips = t.told['trips'] ?? 0;
  if (trips >= (start >= full * 0.7 ? 2 : start >= full * 0.4 ? 1 : 0) || b.tick - (t.told['trip'] ?? -9999) < 4200) return;
  // Not while shells or bullets come down here, and not the men who work the weapon.
  if (b.tick - t.lastFire < 150) return;
  const hands = t.men.filter((x) => able(x) && !x.rides && !x.helps && !x.guards && !x.carries && !x.fetch && !x.hurt && x.busy === 0 && x.floor === 0 && x.pinned < 0.2);
  const go = hands.filter((x) => x !== m && !x.leads && x.rec.role !== 'loader').sort((p, q) => (q.rec.role === 'ammoBearer' ? 1 : 0) - (p.rec.role === 'ammoBearer' ? 1 : 0) || p.tired - q.tired).slice(0, 2);
  while (go.length && t.men.filter(able).length - go.length < 2) go.pop();
  if (!go.length) return;
  const place = dump(b, t);
  if (!place) return;
  const sent = go.filter((x, i) => {
    leaveSlot(x);
    x.track = -1;
    x.target = null;
    const spot = (i && b.nav.free({ x: place.x + 2, y: place.y - 1 }, 4)) || place;
    if (!walk(b, x, spot)) return false;
    x.errand = { kind: 'shells', phase: 'out', since: b.tick, home: spot, who: null, spared: false, near: 0, lastNear: x.lastNearMiss, kept: [], others: [], where: '', under: '' };
    return true;
  });
  if (!sent.length) return;
  t.told['trips'] = trips + 1;
  t.told['trip'] = b.tick;
  b.shout(t, sent.length > 1 ? `${sent[0]!.rec.name} and ${sent[1]!.rec.name} go back for more shells` : `${sent[0]!.rec.name} goes back for more shells`, 1, 5);
}

/** On the way home, somewhere out of the enemy's sight. */
function dump(b: State, t: Team): Vec2 | null {
  const home = homeOf(b, t.side);
  const d = dist(home, t.centre);
  let best: Vec2 | null = null;
  let top = Infinity;
  for (const side of [0, -0.45, 0.45]) {
    const a = Math.atan2(home.x - t.centre.x, home.y - t.centre.y) + side;
    const far = d < 40 ? 60 : Math.min(d, BACK);
    const p = b.nav.free({ x: Math.min(b.world.W - 3, Math.max(3, t.centre.x + Math.sin(a) * far)), y: Math.min(b.world.H - 3, Math.max(3, t.centre.y + Math.cos(a) * far)) }, 12);
    if (!p || dist(p, t.centre) < 40) continue;
    const v = dangerAt(b, t.side, p.x, p.y) + Math.abs(side) * 0.2;
    if (v < top) {
      top = v;
      best = p;
    }
  }
  return best;
}

function walk(b: State, m: Man, p: Vec2): boolean {
  const found = b.nav.find(m, p, { limit: 20000, haste: 1.2, danger: { grid: b.danger[m.side], cols: b.dangerCols, weight: 6 }, open: 0.4 });
  m.way = found ? found.points.slice(1).map((q) => ({ x: q.x, y: q.y, floor: 0 })) : [];
  return found !== null && m.way.length > 0;
}

/** Two or three times a second for a man who is on his way for them. False: he does nothing else. */
export function carryShells(b: State, m: Man, e: Errand): boolean {
  const t = m.team;
  if (m.pinned > 0.6) {
    if (m.way.length) e.kept = m.way;
    m.way = [];
    m.up = false;
    m.pose = 'prone';
    m.act = 'hide';
    return false;
  }
  if (e.kept.length) {
    if (m.pinned > 0.3) return false;
    m.way = e.kept;
    e.kept = [];
  }
  if (b.withdrawing[m.side] || b.tick - e.since > 9000 || t.gone || !t.men.some((x) => x !== m && fit(x))) {
    m.errand = null;
    return false;
  }
  m.gait = dangerAt(b, m.side, m.x, m.y) > 0.2 ? 'sneak' : 'walk';
  if (m.way.length) return false;
  if (e.phase === 'out') {
    if (dist(m, e.home) > 9 && !e.others.length) {
      // Once more around whatever stood in the way.
      e.others.push(m);
      if (walk(b, m, e.home)) return false;
    }
    m.act = 'help';
    m.pose = 'crouch';
    m.busy = b.rngMen.int(250, 400);
    m.then = () => {
      e.phase = 'back';
      e.others = [];
    };
    return false;
  }
  const at = tube(t) ?? t.men.find((x) => x !== m && fit(x)) ?? m;
  if (dist(m, at) > 5 && e.others.length < 4) {
    e.others.push(m);
    if (walk(b, m, at)) return false;
  }
  m.errand = null;
  settle(b, t, t.centre, t.facing, 'sneak', [m]);
  const w = tube(t)?.weapon;
  if (!w || dist(m, at) > 25) return false;
  const n = w.kind === 'atGun' ? LOAD.gun : w.weightKg > 30 ? LOAD.heavy : LOAD.light;
  t.ammo[w.id] = Math.min(t.start[w.id] ?? n, (t.ammo[w.id] ?? 0) + n);
  b.shout(t, `${m.rec.name} is back with ${n} shells`, 1, 60, 'shells');
  return false;
}

const HEAVY = ['atGun', 'mortar', 'mmg', 'lmg', 'rocket'];
const thing = (m: Man): string => (m.weapon.kind === 'mmg' || m.weapon.kind === 'lmg' ? 'machine gun' : m.weapon.kind === 'atGun' ? 'gun' : gunName(m.weapon.name).toLowerCase().includes('mortar') ? 'mortar' : gunName(m.weapon.name));

/** The weapon this team lives by lies beside the man who carried it, and all the others are somewhere else. */
export function leftWeapon(t: Team): Man | undefined {
  const men = t.men.filter(able);
  if (men.length < 2) return undefined;
  return t.men.find((f) => !fit(f) && !f.gone && !f.taken && HEAVY.includes(f.weapon.kind) && dist(f, t.centre) > 26 && !men.some((m) => m.weapon.kind === f.weapon.kind || m.fetch === f));
}

/**
 * A crew that has run from its mortar is no use to anybody. When it is quiet over there they go back for it by themselves. If they left because they were told to, they ask first. True when they are on their way.
 */
export function goForWeapon(b: State, t: Team): boolean {
  if (b.tick % 50 >= 10 || t.vehicle || t.phase !== 'rest' || (t.order && t.order.kind !== 'hold') || t.queue.length || t.broken || t.ducked || t.dozes || b.withdrawing[t.side]) return false;
  const f = leftWeapon(t);
  if (!f || b.tick - Math.max(t.lastFire, t.lastHit) < 300 || t.men.some((m) => m.mood === 'fleeing')) return false;
  if (b.bursts.some((s) => b.tick - s.tick < 400 && Math.hypot(s.x - f.x, s.y - f.y) < 45) || dangerAt(b, t.side, f.x, f.y) > 0.4) return false;
  if (b.known[t.side].some((k) => k.lastSign >= 0 && b.tick - k.lastSign < 900 && dist(k, f) < 45)) return false;
  const at = b.nav.free(f, 8);
  if (!at) return false;
  if ((t.told['nerve fleeing'] ?? -1) > (t.told['ordered'] ?? 0)) {
    if (b.tick - (t.told['go for it'] ?? -9999) < 1800) return false;
    t.told['go for it'] = b.tick;
    b.shout(t, `The ${thing(f)} still stands ${whereabouts(b, f)}. We go back for it`, 2, 60);
    begin(b, t, { kind: 'move', path: [at], own: true });
    return true;
  }
  b.shout(t, `The ${thing(f)} still stands ${whereabouts(b, f)}. Shall we go and get it?`, 2, 3000, 'left weapon', { type: 'team', teams: [t.id], order: 'move', path: [at] });
  return false;
}
