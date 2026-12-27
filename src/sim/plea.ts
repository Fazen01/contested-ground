import type { Vec2 } from '../shared/index.ts';
import { dist } from '../shared/index.ts';
import type { State, Team } from './state.ts';
import { able, fit, leaderOf } from './state.ts';
import { COUNT } from './story.ts';
import { retreatPoint } from './teams.ts';

/**
 * A squad that is shot to pieces in its place asks if it may go back. It is a question, and somebody has to answer it. Yes: they go, and the place is open. "You stay": they know now that it matters, and that somebody has thought of them, and that holds them for a while longer.
 * No answer: they stay as long as they can bear it, and then they go without having been told.
 */
export function askLeave(b: State, t: Team, s: { able: number; left: number; nerve: number }): void {
  const k = t.tpl.kind;
  if (t.vehicle || k === 'companyHq' || k === 'platoonHq' || k === 'gun' || k === 'mortar' || t.order?.kind === 'fallBack' || t.ducked || b.withdrawing[t.side]) return;
  if (t.phase === 'moving' || t.phase === 'rush' || t.phase === 'assault') return;
  const n = t.men.length;
  const lost = n - s.left;
  if (n < 5 || lost < 2 || lost < n * 0.3 || s.able < 2 || s.nerve > (n < 6 ? 0.48 : 0.6)) return;
  // One after the other. Three slips at once help nobody.
  if (b.teams.some((o) => o.side === t.side && b.tick - (o.told['plea'] ?? -9999) < 450)) return;
  if (b.tick - t.lastFire > 100 || b.tick - t.lastHit > 700 || b.tick - (t.told['plea'] ?? -9999) < 3000) return;
  // Only against something that is stronger than they are.
  let against = 0;
  for (const q of b.known[t.side]) if (q.lastSign >= 0 && q.unc < 35 && b.tick - q.lastSign < 900 && dist(q, t.centre) < 350) against += q.guess === 'tank' ? 2.5 : q.guess === 'machineGun' || q.guess === 'gun' ? 1.5 : 1;
  if (against < 2) return;
  const to = retreatPoint(b, t);
  if (dist(to, t.centre) < 20) return;
  const many = cap(COUNT[lost] ?? String(lost));
  b.shout(t, `${many} of ${COUNT[n] ?? n} are hit. We cannot hold this much longer. May we go back?`, 3, 300, 'plea', { type: 'team', teams: [t.id], order: 'fallBack', path: [to] });
}

/** The captain has heard them and says no. */
export function toldToStay(b: State, t: Team): void {
  const asked = t.told['plea'];
  if (asked === undefined || b.tick - asked > 600 || t.told['stays'] === asked) return;
  t.told['stays'] = asked;
  const l = leaderOf(t);
  for (const m of t.men) if (fit(m)) m.nerve = Math.min(m.base, m.nerve + 0.06 + 0.08 * (l?.rec.traits.leadership ?? 0.3));
  b.shout(t, 'Understood. We stay', 2, 5);
}

const BACK = 32;

/** They have gone back. Some of them may still lie where they were, because nothing in the world gets them up now, and that is what the captain has to know. */
export function whoIsBack(b: State, t: Team, end: Vec2): void {
  const men = t.men.filter((m) => fit(m) && m.mood !== 'surrendered' && !m.inside);
  const away = men.filter((m) => dist(m, end) > BACK);
  const here = men.length - away.length;
  if (!away.length) {
    b.shout(t, 'We are back in position', 1);
    return;
  }
  t.regroup = { x: end.x, y: end.y, who: away.map((m) => m.id) };
  if (!here) return;
  const one = away.length === 1 ? away[0]!.rec.name : '';
  b.shout(t, one ? `We are back, but ${one} is still lying over there` : `Only ${COUNT[here] ?? here} of us got back. ${cap(COUNT[away.length] ?? String(away.length))} are still lying over there and do not come`, 2, 5);
}

/** Where the last ones have to go, as long as somebody is missing. */
export function regroup(b: State, t: Team): Vec2 | null {
  const at = t.regroup;
  if (!at) return null;
  const away = t.men.filter((m) => fit(m) && m.mood !== 'surrendered' && !m.inside && dist(m, at) > BACK);
  if (away.length) return at;
  t.regroup = null;
  // Those who have been hit or taken in the meantime do not come any more.
  if (at.who?.length && at.who.every((id) => fit(b.men[id]!) && b.men[id]!.mood !== 'surrendered') && t.men.filter(able).length > 1) b.shout(t, 'The last ones have come in. We are all here again', 1, 30);
  return at;
}

const cap = (s: string): string => s[0]!.toUpperCase() + s.slice(1);
