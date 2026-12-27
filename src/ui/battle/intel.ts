import type { Battle, Contact, SideView, TeamView, VehicleDef } from '../../shared/index.ts';
import { dist, headingTo } from '../../shared/index.ts';
import { sim } from '../../sim/index.ts';
import { h } from '../parts/dom.ts';
import { looks } from './look.ts';
import { GUESS_WORDS } from '../parts/icons.ts';
import { ago, count, eyesOf, standing, teamLabel } from '../game/words.ts';
import { throughArmour } from '../parts/vehicles.ts';

/** One own team that could shoot at an enemy from where it is. */
export interface Reach { id: string; name: string; from: { x: number; y: number }; metres: number; how: string; worth: number }
export interface Known { title: string; sure: string; doing: string; reach: Reach[] }

const DOES: Record<string, string> = { fire: 'firing', aim: 'aiming', walk: 'moving', run: 'running', crawl: 'crawling', reload: 'reloading', setup: 'setting up a weapon', throw: 'throwing grenades', help: 'helping the wounded', hide: 'keeping down', idle: 'waiting' };

/** Everything the player's side knows about one enemy, and nothing more. `news` = the tick when something was last learned. */
export function knownAbout(c: Contact, view: SideView, news: number, battle: Pick<Battle, 'sight'>): Known {
  const age = Math.max(0, view.tick - news) / 10;
  const when = age < 8 ? 'just now' : ago(age);
  const seen = c.level === 'sound' ? `Heard ${when}.` : c.level === 'suspected' ? `Something moved there ${when}.` : age < 3 ? 'In sight now.' : `Last seen ${ago(age)}.`;
  const place = c.uncertainty > 8 ? ` Somewhere within ${Math.round(c.uncertainty / 5) * 5} metres of here.` : '';
  const title = c.team ? (c.team.vehicle ? sim.vehicles[c.team.vehicle.type]?.name : undefined) ?? c.team.name : GUESS_WORDS[c.guess];
  return { title, sure: `${seen}${place}${c.level === 'suspected' || c.level === 'seen' ? ' What it is remains a guess.' : ''}`, doing: c.team ? doing(c.team) + (age < 3 && c.team.vehicle ? ` ${eyesOf(c.team.vehicle)?.theirs ?? ''}`.trimEnd() : '') : '', reach: reach(c, view, battle) };
}
function doing(t: TeamView): string {
  if (t.vehicle) return { ok: t.vehicle.speed > 0.5 ? 'Moving.' : 'Standing still.', immobilised: 'It cannot move any more.', gunDisabled: 'Its gun is broken.', abandoned: 'The crew has left it.', knockedOut: 'Knocked out.', burning: 'Burning.' }[t.vehicle.state];
  const up = t.soldiers.filter(standing);
  const down = t.soldiers.length - up.length;
  if (!up.length) return 'Nobody of them moves.';
  const tally = new Map<string, number>();
  for (const s of up) tally.set(s.action, (tally.get(s.action) ?? 0) + (s.action === 'idle' ? 0.5 : 1));
  const most = [...tally].sort((a, b) => b[1] - a[1])[0]![0];
  return `${count(up.length, 'man', 'men')} seen${up.some((s) => s.inBuilding) ? ', in a house' : ''}, ${up.some((s) => s.pinned > 0.6) ? 'pinned' : DOES[most] ?? 'waiting'}.${down ? ` ${down} hit.` : ''}`;
}

/** Which own teams could fire at him right now, the most promising first. */
function reach(c: Contact, view: SideView, battle: Pick<Battle, 'sight'>): Reach[] {
  const steel = c.team?.vehicle ? sim.vehicles[c.team.vehicle.type] : undefined;
  const hard = Boolean(steel) || c.guess === 'tank';
  const out: Reach[] = [];
  for (const t of view.own) {
    if (t.rides) continue;
    const metres = dist(t.at, c.at);
    // One man for each kind of weapon is enough to know.
    const arms = new Map(t.soldiers.filter(standing).map((s) => [s.weapon, s]));
    let best: Reach | null = null;
    for (const [id, s] of arms) {
      const w = sim.weapons[id];
      if (!w || (t.stock && (t.stock[id] ?? 0) <= 0) || metres > w.range.max || metres < w.range.min) continue;
      const over = w.kind === 'mortar';
      if (over ? hard : ['pistol', 'grenade', 'smokeGrenade', 'rifleGrenade', 'demolition'].includes(w.kind)) continue;
      const pierce = hard ? steelWords(w.penetration, metres, steel, c, t) : null;
      if (hard && !pierce) continue;
      if (!over && looks(battle, t.vehicle ? t.at : s.at, c.at, true, (t.vehicle ? 2 : 1.6) + s.lift).clear < 0.35) continue;
      const near = metres <= w.range.effective;
      const how = pierce?.text ?? (over ? 'can drop shells there' : near ? 'good range' : 'long range');
      const worth = (pierce?.worth ?? (near ? 1 : 0.5)) * (w.suppression + 0.5) * (over ? 0.6 : 1);
      if (!best || worth > best.worth) best = { id: t.id, name: teamLabel(t), from: t.at, metres, how, worth };
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => b.worth - a.worth);
}
/** What a shell from there would do to a tank, by the side it shows. */
function steelWords(table: { at: number; mm: number }[], metres: number, v: VehicleDef | undefined, c: Contact, from: TeamView): { text: string; worth: number } | null {
  if (!table.length) return null;
  const i = table.findIndex((p) => p.at >= metres);
  const [a, b] = i < 0 ? [table.at(-1)!, table.at(-1)!] : i === 0 ? [table[0]!, table[0]!] : [table[i - 1]!, table[i]!];
  const mm = a === b ? a.mm : a.mm + ((b.mm - a.mm) * (metres - a.at)) / (b.at - a.at);
  if (mm < 25) return null;
  if (!v || !c.team?.vehicle) return { text: mm > 90 ? 'can stop a tank' : 'only from the side', worth: mm / 100 };
  const turn = Math.abs(((headingTo(c.at, from.at) - c.team.vehicle.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  const [side, plate] = turn < 0.85 ? ['front', v.armour.hullFront] as const : turn > 2.3 ? ['rear', v.armour.hullRear] as const : ['side', v.armour.hullSide] as const;
  const need = throughArmour(plate);
  return mm > need * 1.12 ? { text: `goes through its ${side}`, worth: 1.5 } : mm > need * 0.88 ? { text: `may go through its ${side}`, worth: 0.8 } : { text: `bounces off its ${side}`, worth: 0.1 };
}

/** The slip beside an enemy sign under the pointer. */
export function enemySlip(k: Known): HTMLElement[] {
  const few = k.reach.slice(0, 4);
  return [h('h3', null, k.title), h('p', null, k.sure), k.doing ? h('p', null, k.doing) : null,
    few.length ? h('dl', null, few.map((r) => h('div', null, h('dt', null, r.name), h('dd', null, `${Math.round(r.metres)} m, ${r.how}`)))) : h('p.none', null, 'None of our teams can hit it from where they are.'),
    k.reach.length > few.length ? h('p.quiet', null, `and ${k.reach.length - few.length} more`) : null].filter((x) => x !== null);
}
