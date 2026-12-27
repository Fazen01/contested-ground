/**
 * What the notes of the maps claim about sight, measured again by the real battle rules. Usage:
 *   node maps/tools/claims.ts [<map>...]
 * Run it after changes to a map, to the map tools or to the rules of sight. It is not part of the tests, because the rules of sight belong to Battle.
 * A wrong line means: change the map if the idea depends on it, otherwise change the words.
 */
import { length, pointAt, vecs } from '../../src/mapgen/geometry.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { Vec2 } from '../../src/shared/index.ts';
import { openEyes } from './eyes.ts';

/** A point and the height of the eyes, or a house, see eyes.ts. */
type Post = [x: number, y: number, eye: number] | string;
/** Words, posts (together), the way (its name in the plan, points, "line:<id of a stream or ditch>" or "place:<id>"), height of the man, least and most share in percent, and which part of the way. */
type Claim = [words: string, posts: Post[], way: string | [number, number][], man: number, least: number, most: number, part?: [from: number, to: number]];

const [STANDING, KNEELING, LYING] = [1.6, 1, 0.3];
const CLAIMS: Record<string, Claim[]> = {
  hill192: [
    ['The loft of la Taille sees the four fields', ['tailleHouse'], [[440, 330], [470, 360], [500, 395], [530, 420]], STANDING, 70, 100],
    ['and hardly anything of the draw', ['tailleHouse'], 'The draw to Cloville', STANDING, 0, 20],
    ['The corner of Dodge Woods looks down the wet fold', [[372, 247, 1.4]], 'Up the wet fold', STANDING, 60, 100],
    ['which is not seen from the loft', ['tailleHouse'], 'Up the wet fold', STANDING, 0, 10],
    ['Neither of them sees into the hollow lane', ['tailleHouse', [372, 247, 1.4]], 'The hollow lane', STANDING, 0, 15],
  ],
  fromond: [
    ['The tannery fires along the river', ['tanneryHouse'], 'From the landing along the river', STANDING, 70, 100],
    ['Hedges hide you from it in the fields', ['tanneryHouse'], 'From the landing through the fields', STANDING, 0, 30],
    ['There the farm in the middle sees two thirds of the way', ['fieldFarm'], 'From the landing through the fields', STANDING, 50, 85],
    ['The bridge has no cover from the house at its end', ['bridgeHouse'], 'Straight over the bridge', STANDING, 70, 100],
    ['The upper windows of that house see the barge', ['bridgeHouse'], [[418, 144], [411, 111]], STANDING, 50, 100],
  ],
  georges: [
    ['The belfry looks down the main road', ['churchTower'], 'Down the main road to the crossroads', STANDING, 60, 100],
    ['but not into the wash-house lane', ['churchTower'], [[118, 380], [127, 366], [118, 276], [123, 214]], STANDING, 0, 25],
    ['The lower end of the lane is swept from the hedge below the gully', [[235, 207, 1.4]], [[118, 276], [123, 214], [150, 200], [240, 205], [290, 200]], STANDING, 45, 100],
    ['The churchyard lies under the windows of the church', ['church'], 'Over the churchyard wall', STANDING, 85, 100],
  ],
  madeleine: [
    ['The southern hedge sees the last 150 metres over the wheat', [[330, 205, 1.6]], 'From the highway over the wheat', STANDING, 80, 100, [0.55, 0.97]],
    ['The wood hides you up to the last fifty metres', [[290, 391, 1.6]], 'Up through the wood', STANDING, 0, 10, [0, 0.8]],
  ],
  hautsvents: [
    ['From the southern ridge a man sees 70% of the bare top', [[500, 68, 1.6]], 'place:crossroads', STANDING, 55, 85],
    ['from the eastern hedge two thirds', [[634, 250, 1.6]], 'place:crossroads', STANDING, 55, 80],
    ['from the windmill nearly all of it', ['windmill'], 'place:crossroads', STANDING, 85, 100],
    ['The western slope is unseen until the last fifty metres', [[500, 68, 1.6], 'windmill', [634, 250, 1.6]], 'Around the west slope and through the wood', STANDING, 0, 15, [0, 0.9]],
  ],
  martinville: [
    ['The brow sees all of the open shoulder', [[466, 195, 1.4]], [[450, 230], [500, 250], [550, 250], [500, 290]], STANDING, 85, 100],
    ['The way through the valley is not seen from there', [[466, 195, 1.4]], 'Down through the valley to the lower hamlet', STANDING, 0, 20, [0.3, 1]],
    ['The houses at the foot see hardly any of the shoulder', ['houses:372,72,60'], [[450, 230], [500, 250], [550, 250], [500, 290]], STANDING, 0, 15],
  ],
  daye: [
    ['The southern hedge sees a crouching man in the ditch on three quarters', [[398, 86, 1.5]], 'line:roadDitch', KNEELING, 60, 90],
    ['and hardly one who crawls', [[398, 86, 1.5], 'forkFarm'], 'line:roadDitch', LYING, 0, 12],
    ['The southern hedge sees the highway', [[398, 86, 1.5]], 'Down the highway', STANDING, 80, 100, [0.4, 0.9]],
  ],
  hill122: [
    ['The sunken path in the east is hidden except for its end', [[520, 420, 1.4], [470, 316, 1.4], [600, 270, 1.4]], 'The sunken path in the east', KNEELING, 0, 10, [0, 0.72]],
    ['Every edge hides you from the next', [[250, 470, 1.4], [326, 398, 1.4]], 'Edge by edge over the fields', KNEELING, 0, 35],
  ],
  dollee: [
    ['The wall sees everybody on the open slope', [[330, 62, 1.5]], [[318, 340], [318, 240]], LYING, 90, 100],
    ['and in the stream a bent man on a seventh of the way', [[330, 62, 1.5]], 'line:dollee', KNEELING, 5, 25],
    ['and hardly one who crawls', [[330, 62, 1.5]], 'line:dollee', LYING, 0, 10],
  ],
  ponthebert: [
    ['The hill on the far bank sees two thirds of the main street', [[629, 179, 1.4]], [[216, 328], [293, 286], [342, 272], [386, 268], [420, 237]], STANDING, 55, 90],
    ['The station sees more than half of the southern slope', ['station'], [[389, 160], [357, 111], [322, 118]], STANDING, 50, 100],
    ['The river road is not seen from the upper street', ['houses:300,330,50'], 'The river road from the north', STANDING, 0, 15],
  ],
  dezert: [
    ['A gun at the first houses sees 300 metres of the highway', [[300, 257, 1.4]], 'Up the highway from the western crossroads', STANDING, 60, 100, [0.3, 0.75]],
  ],
  stlo: [
    ['La Bascule sees nothing of the old street behind its first houses', [[566, 242, 1.6]], [[500, 252], [380, 252], [120, 254]], STANDING, 0, 10],
    ['The end of the tank street sees a kneeling man in it', [[96, 186, 1.6]], [[485, 206], [422, 202], [278, 194], [195, 190], [110, 184]], KNEELING, 60, 100],
    ['A window in the west of the Champ de Mars sees all of it', ['houses:178,366,40'], 'place:mars', STANDING, 85, 100],
  ],
  novobuda: [
    ['The western street sees the dam road', [[182, 330, 1.6]], [[474, 397], [412, 394], [322, 367], [271, 351], [218, 325]], STANDING, 85, 100],
    ['It does not see the way around the head of the ravine', [[182, 330, 1.6]], 'Around the head of the ravine', STANDING, 0, 10, [0, 0.7]],
    ['The southern trench sees every kneeling man on the open slope', [[208, 266, 1.3]], [[450, 300], [410, 296], [360, 290], [320, 286], [290, 284]], KNEELING, 80, 100],
    ['and hardly one in the gully beside it', [[208, 266, 1.3]], [[438, 236], [416, 248], [396, 238], [372, 246], [352, 234], [328, 240], [306, 228], [286, 232]], KNEELING, 0, 20],
    ['The first eighty metres of the snow are dead ground', [[558, 246, 1.3], [556, 392, 1.3]], [[745, 340], [680, 340]], STANDING, 0, 10],
    ['A man who crawls over it is hidden until fifty metres', [[558, 246, 1.3], [556, 392, 1.3]], [[745, 340], [625, 340]], LYING, 0, 20],
  ],
  tikich: [
    ['The spur sees nobody on the willow', [[331, 265, 1.3], [324, 216, 1.3]], [[389, 253.5], [366, 250.6]], KNEELING, 0, 5],
    ['The spur sees half of the last slope to the carts', [[331, 265, 1.3]], [[480, 456], [440, 449], [410, 446], [372, 434]], KNEELING, 40, 70],
    ['and nothing on the plateau', [[331, 265, 1.3]], [[700, 510], [640, 490], [580, 466], [520, 452]], KNEELING, 0, 10],
  ],
  hill239: [
    ['From the fields one sees nothing behind the edge', [[230, 170, 2.4], [300, 356, 2.4]], [[560, 420], [590, 370], [630, 350]], KNEELING, 0, 5],
    ['The top sees the last 150 metres', [[598, 392, 1.6]], [[403, 422], [460, 424], [540, 410]], KNEELING, 75, 100],
    ['and nothing of the slope in the west', [[598, 392, 1.6]], [[250, 200], [330, 240], [390, 290]], STANDING, 0, 5],
    ['The edge of the wood sees half of the meadow', [[389, 566, 1.3]], [[191, 520], [232, 556], [320, 606], [390, 616]], KNEELING, 40, 75],
    ['Nobody on the hill sees the valley', [[598, 392, 1.6], [553, 420, 1.3]], [[232, 556], [320, 606], [420, 624], [500, 594], [560, 536]], STANDING, 0, 5],
  ],
  shanderovka: [
    ['The trench south of the crossroads sees the whole hill', [[120, 457, 1.3]], [[126, 60], [112, 150], [104, 240], [112, 330], [93, 480]], KNEELING, 85, 100],
    ['Hardly anybody outside sees into the full street', [[120, 457, 1.3], [496, 405, 1.3], [322, 618, 1.3]], [[310, 201], [266, 298], [225, 402], [195, 445]], KNEELING, 0, 28],
    ['The trench of the farm sees all of the ice', [[496, 405, 1.3]], [[436, 290], [410, 330], [400, 420], [384, 450]], KNEELING, 85, 100],
  ],
  pochapintsy: [
    ['A tank on the road beside the sag sees nearly all of the trail', [[350, 408, 2.4]], [[420, 736], [404, 690], [384, 600], [366, 500], [352, 408]], KNEELING, 80, 100],
    ['No tank on the road sees into the washout', [[236, 500, 2.4], [350, 408, 2.4], [430, 372, 2.4]], [[372, 652], [352, 630], [347, 602], [320, 576], [313, 542], [290, 514], [295, 482]], KNEELING, 0, 5],
    ['Only the trench behind the sag looks into its end', [[270, 412, 1.3]], [[313, 542], [290, 514], [295, 482], [288, 452]], KNEELING, 25, 100],
    ['A tank at the fork sees less than half of the village street', [[430, 372, 2.4]], [[612, 710], [687, 657], [637, 592], [577, 514], [492, 403], [444, 361]], KNEELING, 5, 50],
  ],
  komarovka: [
    ['The trench at the first lane sees all of it', [[474, 408, 1.3]], [[460, 430], [332, 598]], KNEELING, 85, 100],
    ['and the trenches at the others see theirs', [[536, 418, 1.3]], [[527, 442], [440, 640]], KNEELING, 55, 100],
    ['the third', [[562, 428, 1.3]], [[560, 452], [538, 648]], KNEELING, 80, 100],
    ['the fourth', [[598, 480, 1.3]], [[604, 512], [622, 644]], KNEELING, 80, 100],
    ['In the reeds nobody is seen', [[474, 408, 1.3], [536, 418, 1.3], [562, 428, 1.3], [598, 480, 1.3], [312, 333, 1.3]], [[344, 596], [392, 604], [424, 560], [452, 548]], STANDING, 0, 20],
    ['Nobody sees the way from the road to the reeds', [[474, 408, 1.3], [536, 418, 1.3], [562, 428, 1.3], [598, 480, 1.3], [578, 284, 1.5]], [[230, 590], [300, 612]], STANDING, 0, 10],
  ],
  zhurzhintsy: [
    ['From the edge a gun sees the middle of the hollow', [[388, 290, 1.3]], [[580, 160], [490, 150], [400, 142]], STANDING, 50, 100],
    ['but on the lower half of the slope hardly a man on his knees', [[388, 290, 1.3]], [[540, 180], [490, 206], [450, 236]], KNEELING, 0, 40],
    ['Two steps back it sees nothing of the hollow', [[388, 346, 1.3]], [[706, 214], [580, 160], [490, 150], [400, 142], [300, 156]], STANDING, 0, 5],
    ['Nobody sees into the ravine', [[388, 290, 1.3], [474, 354, 1.3], [364, 404, 1.3]], [[628, 204], [612, 268], [594, 324], [572, 372], [544, 420], [508, 462]], STANDING, 0, 10],
    ['The trench at the church sees the street from the north-east', [[344, 558, 1.3]], [[448, 648], [380, 594], [316, 541]], STANDING, 85, 100],
  ],
  lysyanka: [
    ['The mill sees all of the broken bridge', ['steamMill'], [[366, 135], [397, 149], [429, 158], [459, 168]], STANDING, 80, 100],
    ['and the ford in the south', ['steamMill'], [[372, 54], [410, 46], [446, 55], [464, 77], [488, 94]], STANDING, 60, 100],
    ['It sees hardly anything of the ford under the castle hill', ['steamMill'], [[331, 581], [366, 557], [408, 530], [435, 531]], STANDING, 0, 12],
    ['The bank on the castle hill looks along the washing lane', [[503, 516, 1.3]], [[435, 531], [456, 532], [471, 536], [484, 549], [498, 555], [543, 553]], STANDING, 75, 100],
    ["and not into the potters' ravine", [[503, 516, 1.3]], [[440, 472], [466, 450], [490, 452], [512, 440], [536, 446]], STANDING, 0, 10],
    ['A Panther on the highway covers the mill and most of the edge', [[340, 126, 2.4]], [[448, 180], [470, 188], [486, 214], [474, 262], [470, 300], [472, 340]], KNEELING, 50, 100],
  ],
  airfield: [
    ['Only the upper floor of the control hut sees all of the runway', [[232, 352, 4.3]], [[640, 210], [540, 234], [440, 258], [340, 282], [250, 304]], KNEELING, 90, 100],
    ['From the trenches a kneeling man on the far half is hidden', [[220, 300, 1.3], [272, 382, 1.3], [274, 228, 1.3]], [[640, 210], [540, 234], [440, 258]], KNEELING, 0, 40],
    ['Nobody on the runway, in the hut or in the south sees into the drain', [[220, 300, 1.3], [232, 352, 4.3], [274, 228, 1.3]], [[640, 452], [560, 446], [480, 458], [400, 452], [320, 466], [262, 458]], KNEELING, 0, 20],
    ['but the trench at its end looks along it', [[206, 444, 1.3]], [[640, 452], [560, 446], [480, 458], [400, 452], [320, 466], [262, 458]], KNEELING, 60, 100],
    ['Nobody sees into the gully', [[220, 300, 1.3], [272, 382, 1.3], [206, 444, 1.3], [232, 352, 4.3]], [[250, 560], [214, 574], [186, 562], [150, 580], [120, 576], [92, 600]], KNEELING, 0, 20],
  ],
  khilki: [
    ['A gun on the common sees the street over the nose', [[470, 440, 1.7]], [[466, 694], [471, 567], [474, 548], [440, 526], [429, 513]], STANDING, 60, 100],
    ['and nothing of the valley street', [[470, 440, 1.7]], [[79, 464], [92, 455], [261, 371], [285, 355]], STANDING, 0, 10],
    ['A gun in the middle of the valley street sees both of its ends', [[380, 300, 1.7]], [[261, 371], [285, 355], [308, 326], [362, 300], [442, 299], [472, 311]], STANDING, 60, 100],
    ['The meadow over the bridge covers the southern track', [[460, 250, 1.7]], [[601, 119], [572, 158], [538, 186], [509, 219], [487, 257]], STANDING, 75, 100],
    ['The bell tower sees the pasture behind the nose', ['bellTower'], [[566, 700], [584, 640], [604, 600], [622, 560], [640, 520]], STANDING, 80, 100],
    ['and nobody in the wooded gully', ['bellTower'], 'Down the wooded gully', KNEELING, 0, 5, [0.4, 0.95]],
  ],
};

const wanted = process.argv.slice(2);
let wrong = 0;
for (const id of wanted.length ? wanted : Object.keys(CLAIMS)) {
  const eyes = await openEyes(id);
  const { map } = eyes;
  const { plan } = (await import(`../${id}/map.ts`)) as { plan: MapPlan };
  for (const [words, posts, way, man, least, most, part = [0, 1] as const] of CLAIMS[id] ?? []) {
    const men: Vec2[] = [];
    if (typeof way === 'string' && way.startsWith('place:')) {
      const p = map.places.find((q) => q.id === way.slice(6))!;
      const r = p.radius ?? 25;
      for (let y = -r; y <= r; y += 4) for (let x = -r; x <= r; x += 4) if (Math.hypot(x, y) <= r) men.push({ x: p.at.x + x, y: p.at.y + y });
    } else {
      const line = typeof way === 'string' && way.startsWith('line:') ? map.lines.filter((l) => l.id === way.slice(5) || l.id.startsWith(`${way.slice(5)}.`)).flatMap((l) => l.points)
        : vecs(typeof way === 'string' ? plan.approaches.find((a) => a.name === way)!.path : way);
      const total = length(line);
      for (let s = total * part[0]; s <= total * part[1]; s += 5) men.push(pointAt(line, s).at);
    }
    const all = posts.flatMap((p) => eyes.from(typeof p === 'string' ? p : p.join(',')));
    const share = Math.round((100 * men.filter((p) => all.some((e) => eyes.sees(e, p, man))).length) / men.length);
    const right = share >= least && share <= most;
    if (!right) wrong++;
    console.log(`${right ? '  ok  ' : 'WRONG '} ${id.padEnd(12)} ${words.padEnd(66)} ${String(share).padStart(3)}%  (${least} to ${most})`);
  }
}
console.log(wrong ? `${wrong} claims are not true` : 'Every claim is true');
