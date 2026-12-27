import type { BattleMap, CampaignDef, Region, Side } from '../../shared/index.ts';
import type { PlaceText } from '../game/places.ts';
import { enemyText, placeText } from '../game/places.ts';

/**
 * Words for the places of the Korsun campaign. In a quick battle a map tells of one day that really was. Here either side can attack any place at any hour,
 * and some villages borrow the ground of another one, so they need words of their own.
 */
type Words = Pick<PlaceText, 'ground' | 'attack' | 'defend'> & { names?: Record<string, string> };
const HERE: Record<string, Words> = {
  shanderovka: {
    ground: 'A village in a hollow, and in its long street stand the carts, horses and guns of an army that wants to leave. For a tank that street is a wall. For a man it is the best cover far and wide.',
    attack: { allied: 'Take the crossroads. Whoever has Shanderovka has shut the door of the pocket.', axis: 'Get the crossroads back. There is no other road out of the pocket.' },
    defend: { allied: 'Hold the crossroads. As long as you stand here, nobody marches.', axis: 'Hold the crossroads. Everybody who wants to get out has to come through here.' },
  },
  novobuda: {
    ground: 'Two streets of clay houses under thatch, and between them a ravine fifteen metres deep with one dam across. In the east nothing but snow, and it climbs.',
    attack: { allied: 'Take both streets back. From up here one can fire on the southern way out.', axis: 'Take the first street, then get over the ravine. Whoever is up here keeps the southern way open.' },
    defend: { allied: 'Hold both streets. If the first one falls, hold the rim of the ravine and let nobody over the dam.', axis: 'Hold the village. It covers the southern way out of the pocket.' },
  },
  khilki: {
    ground: 'The last village before the open snow. One long street, blocked by carts that somebody has left behind, a brook with frozen ponds, and a hill that looks into it from the south.',
    attack: { allied: 'Take Khilki back. Without it they have no place to gather before the open snow.', axis: 'Take Khilki. Behind it there are only hills, and at the end of them the relief force.' },
    defend: { allied: 'Hold Khilki. It is the last warm place on their way.', axis: 'Hold Khilki. The columns form up behind it.' },
    names: { 'The full street': 'The long street' },
  },
  komarovka: {
    ground: 'Two rows of clay houses along a ravine, and one dam across it. Whoever stands on the rim sees everybody who climbs up to the other side.',
    attack: { allied: 'Take Komarovka back. The southern way goes right through it.', axis: 'Take Komarovka. The southern way goes right through it.' },
    defend: { allied: 'Hold Komarovka. If they get through here, they are half way.', axis: 'Hold Komarovka. Without it the southern way is cut in the middle.' },
  },
  pochapintsy: {
    ground: 'A long village on both sides of a ravine, with one dam across. Behind it the road goes on to the river.',
    attack: { allied: 'Take Pochapintsy back. Whoever comes out of the pocket to the south has to pass here.', axis: 'Take Pochapintsy. From here it is one more march to the river.' },
    defend: { allied: 'Hold Pochapintsy, and the road to the river stays shut.', axis: 'Hold Pochapintsy until the last of them are past.' },
  },
  'khilki on khilki': {
    ground: 'The last village before the open snow, at the bottom of a bowl. From the heights around it one looks down into every yard, and four ways lead down for a tank.',
    attack: { allied: 'Take Khilki back. Without it they have no place to gather before the open snow.', axis: 'Take Khilki. Behind it there are only hills, and at the end of them the relief force.' },
    defend: { allied: 'Hold Khilki. It is the last warm place on their way.', axis: 'Hold Khilki. The columns form up behind it.' },
  },
  'komarovka on komarovka': {
    ground: 'A village beside a frozen bog. In the bog stand reeds, taller than a man, and through them run four lanes, straight towards the houses. In the reeds nobody sees you, in the lanes everybody does.',
    attack: { allied: 'Take Komarovka back. The southern way goes right through it.', axis: 'Take Komarovka. The southern way goes right through it.' },
    defend: { allied: 'Hold Komarovka. If they get through here, they are half way.', axis: 'Hold Komarovka. Without it the southern way is cut in the middle.' },
  },
  'pochapintsy on pochapintsy': {
    ground: 'A road over a bare height, a village at its end, and behind both the ravine that leads down to the river. A washout goes under the road in a sag, as deep as a man.',
    attack: { allied: 'Take the road back. Whoever comes out of the pocket to the south has to cross it.', axis: 'Get over the road and into the ravine behind it. From there it is one more march to the river.' },
    defend: { allied: 'Hold the road, and nobody gets down to the river.', axis: 'Hold the ravine until the last of them are past.' },
  },
  'zhurzhintsy on zhurzhintsy': {
    ground: 'A spur above a hollow, and a place for guns on it. Whoever marches past below marches under them. Behind it three streets meet at a church, so that every side of it is a front.',
    attack: { allied: 'Take the spur back. Whoever has guns up there decides who passes below.', axis: 'Take the spur. As long as somebody fires down from it, nobody marches past below.' },
    defend: { allied: 'Hold the spur. Everybody who wants to get out has to pass below it.', axis: 'Hold the spur, so that nobody fires into the columns from here.' },
  },
  zhurzhintsy: {
    ground: 'Open snow, and then an edge. From below nobody sees what stands behind it. In the north a valley goes around, for men on foot.',
    attack: { allied: 'Throw them off the height. From up there one can drive into the flank of everybody who marches past.', axis: 'Take the height. As long as their tanks wait up there, nobody marches past below.' },
    defend: { allied: 'Hold the height. Let them come over the edge one by one.', axis: 'Hold the height, so that nobody fires into the columns from here.' },
    names: { 'Hill 239': 'The top', 'The last houses of Oktyabr': 'The last houses' },
  },
  hill239: {
    ground: 'Half a kilometre of open snow, and then an edge. From below nobody sees what stands behind it, and up there nobody sees much further than two hundred metres. In the north a valley goes around, for men on foot.',
    attack: { allied: 'Throw them off the hill before the pocket comes out to them.', axis: 'Take the hill. From up there one sees both: the relief force, and those who are coming to it.' },
    defend: { allied: 'Hold the hill. Let them drive. Up here you need only one shot, and you know where they will come over.', axis: 'Hold the hill until the men from the pocket are through.' },
  },
  lysyanka: {
    ground: 'A town on a high bank, and in front of it a river in flood that carries ice. The bridge has been blown up. A man can still climb over its girders, a tank cannot. For tanks there are two fords, one below the castle hill and one behind the bend in the south.',
    attack: { allied: 'Take the town back. The relief force has only this one way over the river.', axis: 'Into the town. The grenadiers go over the girders, the tanks through the water, and whoever is across first is alone until the others come. Behind these houses the way to the pocket begins.' },
    defend: { allied: 'Hold the town, and the relief force stays on the wrong bank. They will come through the water. A tank that climbs out of a river stands still for a moment, with its nose in the air.', axis: 'Hold the town. The men from the pocket have to come through it, and there is no other bridge or ford behind them.' },
  },
  tikich: {
    ground: 'A river, ten steps wide and too deep to stand in, and four bad ways over it. In the bend on the far side lies a low spur, and from there one sees them all.',
    attack: { allied: 'Get over the river and take the spur. Whoever has it closes the last way out.', axis: 'Get over, by whichever way holds. Then take the spur in the bend.' },
    defend: { allied: 'Hold the spur in the bend. If they get a foothold there, nobody will ever count how many went through.', axis: 'Hold the spur until the last of them are over.' },
  },
};
const ENEMY: Record<'attack' | 'defend', Record<Side, string>> = {
  attack: {
    allied: 'Germans who have not slept in a bed for weeks. Those from the pocket have rifles and little else, those of the relief force have tanks. All of them know what this place means.',
    axis: 'Rifle regiments in shallow holes. The ground is too hard to dig deep, so they sit in the houses, and behind them wait anti-tank guns.',
  },
  defend: {
    allied: 'Germans who want to get through, not to win. That makes them dangerous. If they come from the south-west, they bring tanks.',
    axis: 'Rifle regiments, with submachine gunners in front. Behind them come T-34s, if the mud lets them through.',
  },
};

/** What is said before a battle at this place. The words of the campaign, or those of the map where it has none of its own. */
export function wordsAt(def: CampaignDef, region: string, map: BattleMap): PlaceText {
  const text = placeText(map.id, map.name);
  // A village that has got ground of its own needs other words than the ground it had borrowed.
  const own = def.id === 'korsun' ? HERE[`${region} on ${map.id}`] ?? HERE[region] : undefined;
  // Who attacks changes from day to day, so the text about the enemy goes by the task and not by history.
  return own ? { ...text, ...own, title: def.regions.find((r) => r.id === region)?.name ?? text.title, enemy: ENEMY.attack, turned: ENEMY.defend } : text;
}
/** Which text about the enemy fits: `enemyText` asks who attacked in reality, here it is only the task. */
export const enemyAt = (text: PlaceText, side: Side, attack: boolean): string => (text.enemy === ENEMY.attack ? ENEMY[attack ? 'attack' : 'defend'][side] : enemyText(text, side, attack));

/** The easiest way through for the Germans, by what everybody can see: who holds which place. `cut` = the places on it that they do not hold. */
export interface WayOut { places: string[]; cut: string[] }
export function wayOut(def: CampaignDef, holders: Record<string, Side | 'none'>, ends: { from: string; to: string }): WayOut {
  const spot = new Map(def.regions.map((r) => [r.id, r]));
  const cost = new Map<string, { c: number; from: string | null; done: boolean }>([[ends.from, { c: 0, from: null, done: false }]]);
  for (;;) {
    const here = [...cost].filter(([, x]) => !x.done).sort((a, b) => a[1].c - b[1].c)[0]?.[0];
    if (!here || here === ends.to) break;
    const mine = cost.get(here)!;
    mine.done = true;
    for (const road of def.roads) {
      const to = road.a === here ? road.b : road.b === here ? road.a : null;
      const r = to ? spot.get(to) : undefined;
      if (!to || !r || (r.base && to !== ends.to)) continue;
      const a = spot.get(here)!.centre;
      // Every place that is missing weighs more than any detour.
      const c = mine.c + Math.hypot(r.centre.x - a.x, r.centre.y - a.y) / 10_000 + (!r.base && holders[to] !== 'axis' ? 1 : 0);
      if (c < (cost.get(to)?.c ?? Infinity)) cost.set(to, { c, from: here, done: false });
    }
  }
  const places: string[] = [];
  for (let r: string | null = cost.has(ends.to) ? ends.to : null; r; r = cost.get(r)!.from) places.push(r);
  places.reverse();
  return { places, cut: places.filter((id) => !spot.get(id)!.base && holders[id] !== 'axis') };
}

const grounds = new Map<string, BattleMap>();
/** The ground of a region. A village that borrows its map gets names that are true there. */
export function groundOf(region: Pick<Region, 'id' | 'name'>, map: BattleMap): BattleMap {
  const names = HERE[region.id]?.names;
  if (!names) return map;
  let own = grounds.get(region.id);
  if (!own) grounds.set(region.id, (own = { ...map, name: region.name, places: map.places.map((p) => ({ ...p, name: names[p.name] ?? p.name })) }));
  return own;
}
