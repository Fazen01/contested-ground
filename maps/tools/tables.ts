/**
 * Measures the sight tables in the notes again by the real battle rules and writes them there. Usage:
 *   node maps/tools/tables.ts [<map>...] [--dry]
 * Run it after changes to houses, hedges or heights, and read the words around the tables afterwards. --dry only prints.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { length, pointAt, vecs } from '../../src/mapgen/geometry.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { Vec2 } from '../../src/shared/index.ts';
import { openEyes } from './eyes.ts';

type Points = [number, number][];
interface Table {
  /** The first cell of the table. It says which one in the notes is meant. */
  head: string;
  /** Height of the man who is looked for. */
  man: number;
  /** Words, x, y, height of the eyes. */
  posts: [words: string, x: number, y: number, eye: number][];
  /** Words and points. Or 'end' and the name of a way to attack: its last 420 metres but not the very last 40. */
  ways: [words: string, points: Points | string][];
}

const TABLES: Record<string, Table[]> = {
  novobuda: [{
    head: 'From', man: 1,
    posts: [['The western street', 182, 330, 1.4], ['The trench on the rim, south', 208, 266, 1.3], ['The trench on the rim, north', 218, 376, 1.3]],
    ways: [['The dam road', [[474, 397], [412, 394], [322, 367], [271, 351], [218, 325]]], ['The open slope', [[430, 300], [380, 290], [330, 280], [290, 280]]],
      ['The gully in the middle', [[438, 236], [416, 248], [396, 238], [372, 246], [352, 234], [328, 240], [306, 228], [286, 232]]], ['The gully north of the road', [[412, 458], [390, 446], [368, 456], [346, 444], [322, 448], [300, 440], [284, 444]]]],
  }],
  tikich: [{
    head: 'From', man: 1,
    posts: [['The spur, north', 331, 265, 1.3], ['The spur, south', 324, 216, 1.3], ['Above the mill', 332, 582, 1.3], ['The bank of the road', 131, 336, 1.4], ['Above the ford', 610, 192, 1.3]],
    ways: [['Plateau', [[700, 510], [640, 490], [580, 466], [520, 452]]], ['Last slope to the carts', [[480, 456], [440, 449], [410, 446], [372, 434]]], ['Meadow behind the carts', [[352, 408], [330, 390], [306, 340], [312, 300]]],
      ['Northern ravine', [[610, 566], [560, 540], [520, 528], [486, 506], [452, 502], [420, 476], [392, 462]]], ['Southern ravine', [[712, 366], [660, 348], [606, 342], [562, 314], [524, 318], [486, 288], [452, 294], [428, 268], [404, 263]]],
      ['On the willow', [[389, 253.5], [366, 250.6]]], ['Ford', [[600, 130], [552, 114], [518, 106]]], ['Meadow behind the ford', [[518, 106], [440, 104], [380, 130], [340, 190]]], ['Mill dam', [[330, 590], [300, 604], [262, 578], [232, 574], [202, 580]]]],
  }],
  hill239: [{
    head: 'From', man: 1,
    posts: [['The top', 598, 392, 1.6], ['Trench on the shoulder', 496, 424, 1.3], ['Corner of the wood', 420, 470, 1.3], ['Edge of the wood', 389, 566, 1.3], ['The grove', 686, 112, 1.3], ['T-34 behind the crest', 650, 350, 2.4], ['T-34 on the eastern bank', 700, 250, 2.4]],
    ways: [['Slope in the west', [[230, 170], [330, 240], [390, 290]]], ['Hollow road', [[291, 348], [327, 379], [368, 403]]], ['Washout beside it', [[250, 430], [300, 446], [350, 440], [400, 452]]], ['Shoulder to the top', [[403, 422], [460, 424], [540, 410]]],
      ['Dell', [[280, 20], [350, 60], [404, 120], [440, 190], [486, 244]]], ['Dell to the top', [[486, 244], [520, 300], [560, 350]]], ['High road, first half', [[296, -3], [352, 48], [420, 86], [484, 144]]], ['High road, second half', [[484, 144], [544, 180], [604, 236], [640, 262]]],
      ['Meadow', [[191, 520], [232, 556], [320, 606], [390, 616]]], ['Dip in the meadow', [[170, 610], [240, 650], [310, 634], [380, 646]]], ['Climb', [[560, 536], [596, 470], [600, 420]]]],
  }],
  shanderovka: [{
    head: 'From', man: 1,
    posts: [['Trench south of the crossroads', 120, 457, 1.3], ['Trench at the western houses', 68, 441, 1.3], ['Upper window of the shop', 128, 509, 4.3], ['Foot of the hill', 142, 299, 1.3], ['Trench in the full street', 296, 219, 1.3], ['Trench of the farm', 496, 405, 1.3],
      ['Trench at the dam', 322, 618, 1.3], ['Church', 196, 518, 1.6]],
    ways: [['Hill, upper half', [[126, 60], [112, 150], [104, 240]]], ['Hill, lower half', [[104, 240], [112, 330], [100, 400], [93, 480]]], ['Street, start', [[376, 97], [345, 139], [310, 201]]], ['Full street', [[310, 201], [266, 298], [225, 402], [195, 445]]],
      ['Path at the first pond', [[436, 106], [446, 140], [450, 240], [436, 290]]], ['Ice', [[436, 290], [410, 330], [400, 420], [384, 450]]], ['Meadow behind the houses', [[384, 450], [340, 500], [270, 510], [210, 500]]], ['Eastern street', [[690, 190], [700, 324], [625, 419]]],
      ['Past the farm', [[605, 460], [564, 562], [523, 664]]], ['Dam road', [[523, 664], [460, 640], [391, 612], [360, 598]]]],
  }],
  pochapintsy: [{
    head: 'From', man: 1,
    posts: [['Tank on the road, west of the sag', 236, 500, 2.4], ['Tank on the road, east of the sag', 350, 408, 2.4], ['Tank at the fork', 430, 372, 2.4], ['Tank on the road to Zhurzhintsy', 130, 560, 2.4], ['Trench behind the sag', 270, 412, 1.3], ['Trench above the ravine', 384, 254, 1.3],
      ['Trench by the gardens', 492, 262, 1.3]],
    ways: [['The trail, to the road', [[420, 736], [404, 690], [384, 600], [366, 500], [352, 408]]], ['The washout', [[372, 652], [352, 630], [347, 602], [320, 576], [313, 542], [290, 514], [295, 482], [288, 452]]],
      ['Its end behind the road', [[302, 392], [303, 366], [328, 347], [336, 320], [362, 299], [371, 270], [397, 246]]], ['Between road and ravine', [[352, 400], [368, 330], [400, 262]]], ['The village street', [[612, 710], [687, 657], [637, 592], [577, 514], [492, 403], [444, 361]]],
      ['The way around the west', [[120, 700], [80, 604], [60, 500], [66, 352]]]],
  }],
  komarovka: [{
    head: 'From', man: 1,
    posts: [['Trench at the first lane', 474, 408, 1.3], ['Trench at the second lane', 536, 418, 1.3], ['Trench at the third lane', 562, 428, 1.3], ['Trench at the fourth lane', 598, 480, 1.3], ['The church', 578, 284, 1.5], ['Trench at the causeway', 312, 333, 1.3]],
    ways: [['First lane', [[460, 430], [332, 598]]], ['Second lane', [[527, 442], [440, 640]]], ['Third lane', [[560, 452], [538, 648]]], ['Fourth lane', [[604, 512], [622, 644]]],
      ['Through the reeds', [[344, 596], [392, 604], [424, 560], [452, 548], [470, 500], [500, 490], [524, 480]]], ['The causeway', [[149, 448], [222, 398], [281, 349]]]],
  }],
  zhurzhintsy: [{
    head: 'From', man: 1.6,
    posts: [['Gun pit at the edge', 388, 290, 1.3], ['Trench above the western washout', 274, 298, 1.3], ['Trench above the ravine', 474, 354, 1.3], ['Trench at the church', 344, 558, 1.3], ['Trench inside the ring', 364, 404, 1.3], ['Among the limbers', 388, 346, 1.3]],
    ways: [['The hollow, east', [[706, 214], [650, 178], [580, 160]]], ['The hollow, middle', [[580, 160], [490, 150], [400, 142]]], ['The hollow, west', [[400, 142], [300, 156], [180, 170]]], ['The slope, lower half', [[540, 180], [490, 206], [450, 236]]], ['The slope, last steps', [[450, 236], [430, 264], [420, 290]]],
      ['The washout', [[378, 156], [372, 178], [352, 196], [350, 222], [330, 240], [322, 264], [334, 286]]], ['The ravine', [[628, 204], [612, 268], [594, 324], [572, 372], [544, 420], [508, 462], [486, 478]]], ['Behind the eastern street', [[486, 478], [440, 470], [400, 438]]],
      ['The street from the north-east', [[448, 648], [380, 594], [316, 541]]], ['The common in the west', [[140, 338], [170, 390], [230, 440]]]],
  }],
  lysyanka: [{
    head: 'From', man: 1.6,
    posts: [['The steam mill, second floor', 465.5, 215, 8.9], ['The trench at the bridge', 468, 188, 1.3], ['The trench on the edge', 473, 328, 1.3], ['The bank on the castle hill', 503, 516, 1.3], ['The trench in the north', 470, 712, 1.3], ['The trench in the south', 566, 149, 1.3], ['The school, upstairs', 590.5, 434, 4.6]],
    ways: [['The broken bridge', [[366, 135], [397, 149], [429, 158], [459, 168]]], ['The way to the castle ford', [[331, 581], [366, 557], [386, 541], [408, 530], [435, 531]]], ['The washing lane', [[435, 531], [456, 532], [471, 536], [484, 549], [498, 555], [543, 553]]], ['The cattle ford', [[372, 54], [410, 46], [446, 55], [464, 77], [488, 94]]],
      ['The southern lane', [[520, 116], [548, 132], [564, 130], [625, 129], [667, 137], [713, 148]]], ["The potters' ravine", [[440, 472], [466, 450], [490, 452], [512, 440], [536, 446]]], ['The ice jam', [[340, 704], [384, 712], [410, 717], [436, 716], [462, 700]]], ['The main street, first half', [[574, 245], [600, 268], [624, 290], [659, 332]]], ['The main street, second half', [[664, 356], [656, 400], [642, 460]]]],
  }, {
    head: 'A Panther stands', man: 1.3,
    posts: [['on the highway before the bridge', 340, 126, 2.4], ['in the meadow', 350, 320, 2.4], ['on the lane to the castle ford', 336, 578, 2.4], ['at the last house in the west', 306, 440, 2.4]],
    ways: [['Around the mill', [[448, 180], [470, 188], [486, 214], [480, 240]]], ['The edge of the high bank', [[474, 262], [470, 300], [472, 340], [474, 390], [478, 430]]], ['The castle hill', [[504, 486], [502, 516], [508, 540]]], ['The slope below it', [[440, 500], [460, 510], [480, 516]]], ['The edge in the north', [[474, 640], [470, 690], [472, 740]]]],
  }],
  airfield: [{
    head: 'From', man: 1,
    posts: [['The trench in the runway', 220, 300, 1.3], ['The control hut, upstairs', 232, 352, 4.3], ['The northern trench', 272, 382, 1.3], ['The southern trench', 274, 228, 1.3], ['The trench at the end of the drain', 206, 444, 1.3], ['The flak pit', 362, 336, 1.3]],
    ways: [['The runway, near half', [[440, 258], [340, 282], [250, 304]]], ['The runway, far half', [[640, 210], [540, 234], [440, 258]]], ['Behind the northern bank', [[580, 262], [480, 286], [380, 310], [300, 330], [270, 338]]], ['The drain', [[640, 452], [560, 446], [480, 458], [400, 452], [320, 466], [262, 458], [222, 444]]],
      ['Between the wrecks', [[640, 122], [560, 142], [500, 180], [440, 196], [360, 210], [300, 230]]], ['The gully', [[250, 560], [214, 574], [186, 562], [150, 580], [120, 576], [92, 600]]], ['The old ditch', [[36, 530], [50, 500], [64, 470], [66, 440], [60, 408], [66, 384], [74, 366]]]],
  }],
  khilki: [{
    head: 'The gun stands', man: 2,
    posts: [['on the common between the two streets', 470, 440, 1.7], ['in the middle of the valley street', 380, 300, 1.7], ['on the pasture beside the church', 560, 610, 1.7], ['over the brook, where the gully ends', 410, 280, 1.7], ['over the bridge, on the open slope', 460, 250, 1.7],
      ['far out on the slope in the south-east', 700, 210, 1.7]],
    ways: [['Down the nose', 'Down the nose'], ['Along the valley', 'Along the valley'], ['Over the southern rim', 'Over the southern rim'], ['Behind the nose', 'Behind the nose']],
  }],
};

const args = process.argv.slice(2);
const wanted = args.filter((a) => !a.startsWith('--'));
for (const id of wanted.length ? wanted : Object.keys(TABLES)) {
  const eyes = await openEyes(id);
  const { plan } = (await import(`../${id}/map.ts`)) as { plan: MapPlan };
  const file = new URL(`../${id}/NOTES.md`, import.meta.url);
  let notes = readFileSync(file, 'utf8');
  for (const t of TABLES[id] ?? []) {
    const ways = t.ways.map(([, points]) => {
      const line = vecs(typeof points === 'string' ? plan.approaches.find((a) => a.name === points)!.path : points);
      const total = length(line);
      const men: Vec2[] = [];
      const [from, to, step] = typeof points === 'string' ? [Math.max(0, total - 420), total - 40, 8] : [0, total, 5];
      for (let s = from; s < to; s += step) men.push(pointAt(line, s).at);
      return men;
    });
    const rows = t.posts.map(([words, x, y, up]) => {
      const [eye] = eyes.from(`${x},${y},${up}`);
      const cells = ways.map((men) => `${Math.round((100 * men.filter((p) => (typeof t.ways[0]![1] !== 'string' || Math.hypot(p.x - x, p.y - y) > 30) && eyes.sees(eye!, p, t.man)).length) / men.length)}%`);
      return `| ${words} (${x}, ${y}) | ${cells.join(' | ')} |`;
    });
    const table = [`| ${t.head} | ${t.ways.map(([w]) => w).join(' | ')} |`, `|---|${t.ways.map(() => '---|').join('')}`, ...rows].join('\n');
    const start = notes.indexOf(`| ${t.head} |`);
    if (start < 0) throw new Error(`${id}: no table "${t.head}" in the notes`);
    let end = notes.indexOf('\n\n', start);
    if (end < 0) end = notes.length;
    if (notes.slice(start, end) !== table) console.log(`${id}\n${notes.slice(start, end)}\nis now\n${table}\n`);
    else console.log(`${id}: nothing has changed`);
    notes = notes.slice(0, start) + table + notes.slice(end);
  }
  if (!args.includes('--dry')) writeFileSync(file, notes);
}
