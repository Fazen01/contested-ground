import type { BattleSetup, CampaignState, Phase, Place, Rng, Side, SupportAsset } from '../shared/index.ts';
import { dist, startZones } from '../shared/index.ts';
import { sim } from '../sim/index.ts';

/** What an adjutant writes about a battle that nobody played. Everything in it is so in this battle: the places, the weather, the guns, who came to help. */

const UNTIL: Record<Phase, string> = { morning: 'noon', afternoon: 'evening', night: 'first light' };
const inText = (place: string): string => place.replace(/^The /, 'the ');

export function told(s: CampaignState, setup: BattleSetup, place: string, wins: boolean, ratio: number, rng: Rng): string {
  const a = setup.attacker;
  const d: Side = a === 'allied' ? 'axis' : 'allied';
  const f = setup.forces;
  const { map, weather } = setup;
  const places = [...map.places].sort((x, y) => y.value - x.value);
  // Where the best place has the name of the whole region, the region is not named twice in one sentence.
  const best = places[0]?.name ?? '';
  const goal = best === '' || best === place ? (/^Hill/.test(place) ? 'the top' : 'the village') : inText(best);
  const first = foremost(setup, places.filter((p) => p.value < places[0]!.value));
  const halfway = first ? inText(first.name) : null;
  const has = (side: Side, kind: SupportAsset['kind']) => f[side].support.some((x) => x.kind === kind && x.missions > 0);
  const guns = f[d].teams.filter((t) => sim.templates[t.template]?.kind === 'machineGun').length;
  const deep = (f[d].digIn ?? 0) > 0.55;
  const until = UNTIL[s.phase];
  const some: (string | false)[] = wins ? (ratio > 1.4 ? [
    halfway !== null && `The attackers had reached ${halfway} within the hour, and from there it went on from field to field.`,
    has(a, 'howitzerBattery') && `The guns had done their work. Hardly anybody shot any more when the first platoon came over the last bank.`,
    has(a, 'airStrike') && weather === 'clear' && `After the aircraft had gone nobody was left at the edge of ${goal}.`,
    weather === 'fog' && `The first platoon stood in front of ${goal} before anybody had seen it in the fog.`,
    s.phase === 'night' && `The attackers were among the houses before the alarm was given.`,
    (f[a].scouted ?? 0) > 0.5 && `The patrols had found the gap, and the attack went through it.`,
    `The attack went as planned, and reached ${goal} before ${until}.`,
  ] : [
    halfway !== null && `${cap(halfway)} changed hands twice before ${goal} fell.`,
    f[d].reserves.length > 0 && `Help was on the way to the defenders, but it came too late.`,
    f[a].reserves.length > 0 && `It stood on the edge of a knife until the others came up from behind.`,
    deep && `The defenders had to be dug out hole by hole, and it took until ${until}.`,
    `After hours of close fighting the defenders gave way.`,
    `Towards ${until} the fire from ${goal} grew weaker, and then they pulled out.`,
    guns > 0 && `The last machine gun fell silent shortly before ${until}.`,
  ]) : (ratio < 0.7 ? [
    deep && `The defenders lay deep in their holes, and no shell had reached them. Nobody got past the first hundred metres.`,
    weather === 'fog' && `In the fog the platoons lost each other, and the machine guns found them one by one.`,
    (weather === 'rain' || weather === 'snow') && `The attack stuck in the ${weather === 'rain' ? 'mud' : 'snow'} of the first field, right in front of the machine guns.`,
    has(d, 'howitzerBattery') && `The defenders' guns had the starting line, and the attack was over before it had begun.`,
    s.phase === 'night' && `A flare went up while they were still in the open. After that nobody got any further.`,
    `The attack never got past the first field.`,
    `Those who led were hit in the first minutes, and nobody was there to say what came next.`,
    guns >= 2 && `Two machine guns had the whole field in front of ${halfway ?? goal}. Those who came back came back crawling.`,
  ] : [
    halfway !== null && `The attackers were thrown out of ${halfway} again after an hour.`,
    halfway !== null && `The attack got as far as ${halfway}. Nobody was left who could have gone on from there.`,
    f[d].reserves.length > 0 && `The attackers were already in front of ${goal} when help came for the defenders.`,
    weather === 'fog' && `When the fog lifted the first platoon lay in the open in front of ${goal}.`,
    `The attackers came within sight of ${goal}, and no further.`,
    guns > 0 && `Three times they got up, and three times the same machine gun sent them down again.`,
    `The first platoon was in. Nobody could get through to it, and it had to come back before ${until}.`,
    `Towards ${until} they were back behind the hedge from which they had started.`,
    `The attack came close, and stopped.`,
  ]);
  const all = some.filter((x): x is string => x !== false);
  const fresh = all.filter((x) => !s.diary.slice(-60).some((e) => e.text.includes(x)));
  return rng.pick(fresh.length > 0 ? fresh : all);
}
const cap = (x: string): string => x[0]!.toUpperCase() + x.slice(1);

/** The place that the attackers reach first. */
function foremost(setup: BattleSetup, places: Place[]): Place | undefined {
  const from = startZones(setup.map, 'attacker').flatMap((z) => z.outline);
  const far = (p: Place): number => Math.min(...from.map((q) => dist(q, p.at)));
  return from.length === 0 ? places[0] : [...places].sort((x, y) => far(x) - far(y))[0];
}
