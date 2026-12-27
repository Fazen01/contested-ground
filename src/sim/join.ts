import type { OrderReply } from '../shared/index.ts';
import { dist } from '../shared/index.ts';
import { leaveSlot } from './men.ts';
import type { ActiveOrder, State, Team } from './state.ts';
import { able, fit } from './state.ts';
import { begin, settle, stopHere } from './teams.ts';
import { lower } from './words.ts';

/**
 * Two teams of three are worth less than one of six: nobody covers when somebody moves, and after the next shell one man is left over. So a captain puts them together, and he does it on the field, in the first quiet minute.
 * They walk over to the others, their weapons and cartridges come with them, and there is one sergeant less to shout at. When the battle is over everybody goes back to his own squad.
 */

/** More than that nobody leads by voice. */
const MOST = 10;
const no = (reason: string): OrderReply => ({ ok: false, reason });

/** An order to go to an own team on foot means: join them. Null if the id is no such team. */
export function join(b: State, t: Team, id: string, kind: ActiveOrder['kind']): OrderReply | null {
  const host = b.teams.find((x) => x.id === id && x.side === t.side && !x.vehicle && x !== t);
  if (!host) return null;
  if (t.tpl.kind === 'companyHq' || t.tpl.kind === 'platoonHq') return no('The command stays on its own. The others have to know where it is');
  if (t.men.some((m) => able(m) && (m.weapon.kind === 'mortar' || m.weapon.kind === 'atGun'))) return no('They cannot leave their weapon');
  const men = t.men.filter(fit).length;
  const there = host.men.filter(fit).length;
  if (host.gone || !there) return no('Nobody is left there');
  if (host.broken) return no('Those over there have had enough themselves');
  if (men + there > MOST) return no(`Together they would be ${men + there}. One sergeant cannot lead more than ten`);
  t.queue = [];
  begin(b, t, { kind, path: [{ ...host.centre }], join: id });
  return { ok: true, warnings: ['They will be one team until the battle is over'] };
}

/** Once a second. Two or three who are left over think of it themselves, in the first quiet minutes, when others lie close by. They say so once. */
export function offerJoin(b: State, t: Team): void {
  if (t.vehicle || t.phase !== 'rest' || (t.order && t.order.kind !== 'hold') || t.broken || t.told['join'] !== undefined || t.tpl.crew.length < 4 || t.tpl.kind === 'companyHq' || t.tpl.kind === 'platoonHq') return;
  if (b.tick < 600 || b.withdrawing[t.side] || b.tick - t.lastFire < 600 || b.tick - t.lastFired < 300) return;
  const n = t.men.filter(able).length;
  if (n < 2 || n > 3 || n > t.tpl.crew.length * 0.6 || t.men.some((m) => m.weapon.kind === 'mortar' || m.weapon.kind === 'atGun' || m.weapon.kind === 'mmg')) return;
  let best: Team | null = null;
  for (const o of b.teams) {
    if (o === t || o.side !== t.side || o.gone || o.vehicle || o.broken || o.phase !== 'rest' || !['rifle', 'machineGun', 'engineer'].includes(o.tpl.kind)) continue;
    const there = o.men.filter(able).length;
    if (there < 2 || there > 6 || dist(o.centre, t.centre) > 60 || (best && dist(o.centre, t.centre) > dist(best.centre, t.centre))) continue;
    best = o;
  }
  if (best) b.shout(t, `Only ${n === 2 ? 'two' : 'three'} of us are left. We could join the ${lower(best.tpl.name)} beside us`, 1, 9999, 'join', { type: 'team', teams: [t.id], order: 'move', path: [{ ...best.centre }], targetTeam: best.id });
}

/** Once a second while they are on their way. True: this decides what the team does. */
export function joining(b: State, t: Team, o: ActiveOrder): boolean {
  const host = b.teams.find((x) => x.id === o.join);
  if (!host || host.gone || !host.men.some(able) || host.men.filter(fit).length + t.men.filter(fit).length > MOST + 1) {
    b.shout(t, 'There is nobody left to join', 2);
    stopHere(b, t);
    return true;
  }
  const men = t.men.filter(able);
  const still = host.phase === 'rest' || host.phase === 'settling' || host.phase === 'stopped';
  const away = Math.max(...men.map((m) => dist(m, host.centre)));
  if (still && (away < 20 || (t.phase === 'settling' && dist(t.centre, host.centre) < 24))) {
    // Whoever has a wounded man on his back or in his hands finishes that first.
    if (t.men.some((m) => m.helps || m.carries || m.errand || m.solo || m.fetch)) return false;
    merge(b, t, host);
    return true;
  }
  if (t.phase !== 'moving' && t.phase !== 'stopped' && t.phase !== 'rush') {
    // The others have moved on meanwhile. After them, as long as it makes sense.
    if (dist(t.centre, host.centre) > 250 || t.tries > 3) {
      b.shout(t, 'They have gone on without us', 2);
      stopHere(b, t);
      return true;
    }
    const n = t.tries;
    begin(b, t, { ...o, path: [{ ...host.centre }] });
    t.tries = n + 1;
    t.delay = 1;
  }
  return false;
}

function merge(b: State, t: Team, host: Team): void {
  const men = t.men.filter((m) => fit(m) && m.mood !== 'surrendered');
  const chief = men.find((m) => m.leads);
  const led = host.men.some((m) => m.leads && able(m));
  const share: Record<string, number> = {};
  for (const [id, n] of Object.entries(t.ammo)) {
    if (!n) continue;
    const had = host.ammo[id] ?? 0;
    share[id] = n / (n + had);
    host.ammo[id] = had + n;
    host.start[id] = Math.max(host.start[id] ?? 0, had + n);
    t.ammo[id] = 0;
  }
  host.start['total'] = Math.max(host.start['total'] ?? 0, Object.values(host.ammo).reduce((a, n) => a + n, 0));
  t.men = t.men.filter((m) => !men.includes(m));
  for (const m of men) {
    leaveSlot(m);
    Object.assign(m, { team: host, leads: false, track: -1, way: [], target: null });
    host.men.push(m);
  }
  if (!led && chief) {
    for (const m of host.men) m.leads = false;
    chief.leads = true;
  }
  // Six who know that there are six.
  for (const m of host.men) if (fit(m)) m.nerve = Math.min(1, m.nerve + 0.06);
  t.order = null;
  t.queue = [];
  t.gone = true;
  t.joined = { id: host.id, share };
  t.status = { text: `Joined the ${lower(host.tpl.name)}`, tone: 'calm' };
  if (!host.order || host.phase === 'rest') settle(b, host, host.centre, host.facing, 'walk', men);
  b.shout(host, !led && chief ? `${chief.rec.name} and ${men.length > 2 ? 'his men' : 'one more'} join us. He leads now` : men.length === 1 ? `${men[0]!.rec.name} joins us` : `${men[0]!.rec.name} and ${men.length === 2 ? 'one more' : `${men.length - 1} more`} join us`, 1, 5);
}

/** The battle is over. What is left of the cartridges is divided as it came. */
export function partAgain(b: State): void {
  for (const t of [...b.teams].reverse()) {
    if (!t.joined) continue;
    const host = b.teams.find((x) => x.id === t.joined!.id)!;
    for (const [id, part] of Object.entries(t.joined.share)) {
      const back = Math.floor((host.ammo[id] ?? 0) * part);
      host.ammo[id] = (host.ammo[id] ?? 0) - back;
      t.ammo[id] = (t.ammo[id] ?? 0) + back;
    }
  }
}
