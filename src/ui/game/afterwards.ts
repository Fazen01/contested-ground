import { dist, headingTo } from '../../shared/index.ts';
import type { BattleEvent, SideView, Vec2 } from '../../shared/index.ts';
import { sim } from '../../sim/index.ts';
import { besideLine, blowOf, struckBy } from './causes.ts';
import type { Blow } from './causes.ts';
import type { BattleRun } from './run.ts';
import { SUPPORT_NAME, count, kindOf, listed, smokeLeft, teamLabel } from './words.ts';

/** One thing the sergeant says after the battle: what cost men, or what saved them. `tick` and `at` = the moment to look at again, and where it was. */
export interface Remark { text: string; tone: 'bad' | 'good'; weight: number; tick?: number; at?: Vec2 }
type Fall = Extract<BattleEvent, { type: 'casualty' }>;
type Shot = Extract<BattleEvent, { type: 'shot' }>;

const MOVING = new Set(['walk', 'run', 'crawl']);
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const number = (n: number): string => NUMBERS[n] ?? String(n);
const Big = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const men = (n: number): string => (n === 1 ? 'One man' : `${Big(number(n))} men`);
const ENOUGH = 3;

/** Works out from the recording what decided the battle for the player. Only what really happened, and never more than the few most important things. */
export function afterwards(run: BattleRun, most = 4): Remark[] {
  const { recorder: rec, player: me } = run;
  const base = run.view();
  const { events } = rec;
  const own = new Map(base.own.map((t) => [t.id, t]));
  const mine = new Set(run.plan.setup.forces[me].teams.flatMap((t) => t.soldiers.map((s) => s.id)));
  const teamOf = new Map(run.plan.setup.forces[me].teams.flatMap((t) => t.soldiers.map((s) => [s.id, t.id] as const)));
  const name = (id: string): string => { const t = own.get(id); return t ? teamLabel(t) : 'A team'; };
  const shots = events.filter((e): e is Shot & BattleEvent => e.type === 'shot') as (BattleEvent & Shot)[];
  const blows = events.map(blowOf).filter((b): b is Blow => b !== null);
  const near = (tick: number): Blow[] => blows.filter((b) => Math.abs(b.tick - tick) <= 12);
  const first = new Set<string>();
  const falls = events.filter((e): e is BattleEvent & Fall => e.type === 'casualty' && !first.has(e.soldier) && Boolean(first.add(e.soldier)));
  const views = new Map<number, SideView>();
  const at = (tick: number): SideView => { const k = Math.max(0, tick); let v = views.get(k); if (!v) views.set(k, (v = rec.at(k, base))); return v; };
  const out: Remark[] = [];
  const byTick = new Map<number, (BattleEvent & Shot)[]>();
  for (const s of shots) if (s.hit) { const list = byTick.get(s.tick); if (list) list.push(s); else byTick.set(s.tick, [s]); }
  /** The burst that hit a man. It is written down with its last bullet, so another one may have found him beside that line. */
  const burst = (f: { tick: number; at: Vec2 }): (BattleEvent & Shot) | undefined => {
    const off = (s: Shot): number => (dist(s.to, f.at) < 3 ? 0 : besideLine(s.from, s.to, f.at));
    return [...(byTick.get(f.tick) ?? [])].sort((a, b) => off(a) - off(b)).find((s) => off(s) < 7);
  };

  // ---- men who fell on the way, and nobody was shooting at the one who hit them
  let shotAt = 0;
  let walking = 0;
  const alone = new Map<string, { tick: number; at: Vec2; by: Blow }[]>();
  const shelled = new Map<string, { tick: number; at: Vec2 }[]>();
  for (const f of falls) {
    if (f.side !== me) continue;
    const blow = struckBy(near(f.tick), f.at, f.tick);
    if (!blow) continue;
    if (!blow.from) { if (blow.group !== 'Grenades') push(shelled, f.team, { tick: f.tick, at: f.at }); continue; }
    const man = at(f.tick - 5).own.find((t) => t.id === f.team)?.soldiers.find((s) => s.id === f.soldier);
    shotAt++;
    if (!man || !MOVING.has(man.action)) continue;
    walking++;
    const help = shots.filter((s) => s.tick <= f.tick && s.tick > f.tick - 100 && mine.has(s.shooter) && teamOf.get(s.shooter) !== f.team && dist(s.to, blow.from!) < 32).length;
    if (help < 3) push(alone, f.team, { tick: f.tick, at: f.at, by: blow });
  }
  for (const [team, list] of alone) {
    const best = cluster(list, 900);
    if (best.length < ENOUGH) continue;
    const gun = best.filter((x) => x.by.group === 'Machine guns').length * 2 >= best.length;
    out.push({ tone: 'bad', weight: best.length * 2, tick: best[0]!.tick, at: middle(best), text: `${name(team)} went over open ground ${gun ? 'in front of a machine gun, and nobody kept it busy' : 'under fire, and nobody fired back'}. ${men(best.length)} fell.` });
  }

  // ---- shells: too close together, or too long in one place
  for (const e of events) {
    if (e.type !== 'explosion' || e.size === 'grenade' || e.size === 'charge') continue;
    const hit = falls.filter((f) => f.side === me && f.tick >= e.tick && f.tick - e.tick <= 3 && dist(f.at, e.at) < 25);
    const team = mostOf(hit.map((f) => f.team));
    if (hit.length >= ENOUGH) out.push({ tone: 'bad', weight: hit.length * 1.6, tick: e.tick, at: e.at, text: `One shell hit ${number(hit.length)} men${team ? ` of ${name(team)}` : ''}. They were too close together.` });
  }
  for (const [team, list] of shelled) {
    const best = cluster(list, 3600);
    const long = best.length ? best.at(-1)!.tick - best[0]!.tick : 0;
    if (best.length >= ENOUGH && long > 450 && dist(best[0]!.at, best.at(-1)!.at) < 22) {
      const minutes = Math.max(1, Math.round(long / 600));
      out.push({ tone: 'bad', weight: best.length * 1.7, tick: best[0]!.tick, at: middle(best), text: `${name(team)} stayed where the shells fell for ${minutes === 1 ? 'a minute' : `${number(minutes)} minutes`}. ${men(best.length)} hit. Get out of there after the first one.` });
    }
  }

  // ---- help that nobody used
  const lost = falls.filter((f) => f.side === me).length;
  const costly = lost >= Math.max(5, mine.size * 0.12);
  const unused = base.support.filter((s) => s.asset.missions > 0 && s.state !== 'used' && !s.asset.kind.startsWith('smoke') && s.asset.kind !== 'flares');
  const called = events.some((e) => e.type === 'shout' && e.side === me && /called/.test(e.text));
  if (costly && unused.length && !called) out.push({ tone: 'bad', weight: 5, text: `Nobody called the ${SUPPORT_NAME[unused[0]!.asset.kind].toLowerCase()}. ${unused[0]!.asset.missions === 1 ? 'The shells are' : 'All the shells are'} still there.` });
  const smoke = smokeLeft(base.own.filter((t) => t.stock && kindOf(t) !== 'mortar')) ?? 0;
  if (alone.size && smoke >= 4 && [...alone.values()].flat().length >= ENOUGH && !events.some((e) => e.type === 'smoke' && base.own.some((t) => dist(t.at, e.at) < 400))) out.push({ tone: 'bad', weight: 4, text: `No smoke all day, and the company still carries ${count(smoke, 'smoke grenade')}.` });
  const fired = new Set(shots.map((s) => teamOf.get(s.shooter)));
  const start = at(0).own;
  const idle = base.own.filter((t) => !fired.has(t.id) && !/command/i.test(t.name) && t.soldiers.length > 0 && dist(start.find((x) => x.id === t.id)?.at ?? t.at, t.at) < 40);
  if (costly && idle.length && idle.length <= base.own.length / 2) out.push({ tone: 'bad', weight: 2 + idle.length, text: `${listed(idle.slice(0, 3).map(teamLabel))}${idle.length > 3 ? ` and ${number(idle.length - 3)} more` : ''} never fired a shot, and never moved. They could have helped.` });

  // Said only when nothing more exact can be said about it.
  if (walking >= 5 && walking >= shotAt * 0.55 && !out.some((x) => x.text.includes('open ground'))) out.push({ tone: 'bad', weight: 3, text: `${walking > 12 ? walking : Big(number(walking))} of the ${walking > 12 ? shotAt : number(shotAt)} men hit by bullets were on their feet and walking. First somebody shoots, then somebody walks.` });

  // ---- our own fire
  const mishap = falls.filter((f) => { const s = f.side === me ? burst(f) : undefined; return s && mine.has(s.shooter) && dist(s.to, f.at) < 3; });
  if (mishap.length) out.push({ tone: 'bad', weight: 3 + mishap.length * 2, tick: mishap[0]!.tick, at: mishap[0]!.at, text: `${men(mishap.length)} hit by our own fire. Look who lies behind the target.` });

  // ---- what went well: from the side, and let them come
  const flank = new Map<string, { tick: number; at: Vec2 }[]>();
  const close = new Map<string, { tick: number; at: Vec2; metres: number }[]>();
  for (const f of falls) {
    if (f.side === me) continue;
    const shot = burst(f);
    if (!shot || !mine.has(shot.shooter)) continue;
    const team = teamOf.get(shot.shooter)!;
    const man = at(f.tick - 10).contacts.flatMap((c) => c.team?.soldiers ?? []).find((s) => s.id === f.soldier);
    if (man && !MOVING.has(man.action)) { const turn = Math.abs(((headingTo(f.at, shot.from) - man.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (turn > 1.15) push(flank, team, { tick: f.tick, at: f.at }); }
    if (man && MOVING.has(man.action)) push(close, team, { tick: f.tick, at: f.at, metres: dist(shot.from, f.at) });
  }
  for (const [team, list] of flank) {
    const best = cluster(list, 900);
    if (best.length >= ENOUGH) out.push({ tone: 'good', weight: best.length * 1.5, tick: best[0]!.tick, at: middle(best), text: `${name(team)} hit them from the side. ${Big(number(best.length))} fell before they could turn round.` });
  }
  for (const [team, list] of close) {
    const best = cluster(list, 250);
    if (best.length >= ENOUGH) out.push({ tone: 'good', weight: best.length * 1.3, tick: best[0]!.tick, at: middle(best), text: `${name(team)} caught them in the open at ${Math.round(best.reduce((n, x) => n + x.metres, 0) / best.length / 5) * 5} metres. ${Big(number(best.length))} fell within half a minute.` });
  }
  const work = new Map<string, number>();
  for (const f of falls) { const s = f.side === me ? undefined : burst(f); if (s && mine.has(s.shooter)) { const t = teamOf.get(s.shooter)!; work.set(t, (work.get(t) ?? 0) + 1); } }
  const [hero, n] = [...work].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
  if (n >= 5) out.push({ tone: 'good', weight: 2.5 + n / 10, text: `${name(hero)} did most of the work: ${number(n)} of the ${number(falls.filter((f) => f.side !== me).length)} they lost.` });
  const r = run.battle.result();
  const won = r && (r.winner === me || (r.winner === 'none' && run.plan.setup.attacker !== me));
  if (won && lost <= Math.max(2, mine.size * 0.07)) out.push({ tone: 'good', weight: 6, text: lost === 0 ? 'Nobody was hit. I have never seen that before.' : `${men(lost)} hit, and it is done. That is how it should always be.` });

  // One remark about each team is enough, and the worst comes first.
  const said = new Set<string>();
  return out.sort((a, b) => b.weight - a.weight).filter((x) => { const who = base.own.find((t) => x.text.includes(teamLabel(t)))?.id ?? x.text; if (said.has(who)) return false; said.add(who); return true; }).slice(0, most);
}

function push<T>(m: Map<string, T[]>, key: string, v: T): void {
  const list = m.get(key);
  if (list) list.push(v); else m.set(key, [v]);
}
/** The largest number of things that happened within `span` ticks. */
function cluster<T extends { tick: number }>(list: T[], span: number): T[] {
  let best: T[] = [];
  for (const a of list) { const g = list.filter((b) => b.tick >= a.tick && b.tick <= a.tick + span); if (g.length > best.length) best = g; }
  return best;
}
const middle = (list: { at: Vec2 }[]): Vec2 => ({ x: list.reduce((n, p) => n + p.at.x, 0) / list.length, y: list.reduce((n, p) => n + p.at.y, 0) / list.length });
/** The team most of them belong to, or null when they are mixed. */
function mostOf(ids: string[]): string | null {
  const id = [...new Set(ids)].sort((a, b) => ids.filter((x) => x === b).length - ids.filter((x) => x === a).length)[0];
  return id && ids.filter((x) => x === id).length >= Math.max(2, ids.length * 0.6) ? id : null;
}
