import type { Vec2 } from '../shared/index.ts';
import { mapgen } from '../mapgen/index.ts';
import type { CampaignPlan, Place, Road } from './plan.ts';
import { build } from './plan.ts';

/**
 * The way out of the Korsun pocket, 12 to 17 February 1944. Places lie where they are: 1000 units = 21 km, south-west corner 49.225 N,
 * 30.79 E. This time the Germans must get somewhere, and the Red Army must stop them. What is known and what is not: NOTES.md.
 */
/** Its own map as soon as it is in the lists, until then the one that is most like it. */
const own = (map: string, like: string): string => (mapgen.mapIds().includes(map) ? map : like);
const PLACES: Place[] = [
  { id: 'shanderovka', name: 'Shanderovka', battleMap: 'shanderovka', at: [798, 617], terrain: 'village', value: 3, note: 'The only village with a road out of the pocket. Everybody has to come through its one street.' },
  { id: 'novobuda', name: 'Novo-Buda', battleMap: 'novobuda', at: [865, 424], terrain: 'village', value: 2, note: 'High up, with a view over the southern way. A slope without any cover leads up to it.' },
  { id: 'khilki', name: 'Khilki', battleMap: own('khilki', 'shanderovka'), at: [612, 600], terrain: 'village', value: 2, note: 'The last village before the open snow. From here on there is nothing to hide behind.' },
  { id: 'komarovka', name: 'Komarovka', battleMap: own('komarovka', 'novobuda'), at: [645, 447], terrain: 'village', value: 2, note: 'A frozen bog lies in front of it, with reeds taller than a man and four lanes of ice.' },
  { id: 'zhurzhintsy', name: 'Zhurzhintsy', battleMap: own('zhurzhintsy', 'hill239'), at: [300, 458], terrain: 'ridge', value: 2, note: 'Three streets on a spur. Whoever has guns up there fires down into the hollow that everybody must go through.' },
  { id: 'pochapintsy', name: 'Pochapintsy', battleMap: own('pochapintsy', 'novobuda'), at: [473, 250], terrain: 'village', value: 2, note: 'A long village on the southern way. The road goes on to the river.' },
  { id: 'hill239', name: 'Hill 239', battleMap: 'hill239', at: [255, 274], terrain: 'ridge', value: 3, note: 'Whoever stands up there sees both: the relief force, and those who are coming to it.' },
  { id: 'tikich', name: 'The Gniloy Tikich', battleMap: 'tikich', at: [345, 190], terrain: 'river', value: 2, note: 'Thirty metres of black water, two metres deep, with ice at the banks. On the other side they are waiting.' },
  { id: 'pocket', name: 'The pocket', battleMap: '', at: [940, 800], terrain: 'open', value: 1, base: 'axis', note: 'Fifty thousand men, their wounded and their carts in the mud. A few aircraft bring ammunition as long as the airfield at Korsun holds.' },
  { id: 'lysyanka', name: 'Lysyanka', battleMap: 'lysyanka', at: [150, 168], terrain: 'town', value: 2, note: 'A town on a hill with the river around it on three sides. The bridge blew up in front of the first tank. There must be a ford somewhere.' },
  { id: 'relief', name: 'The relief force', battleMap: '', at: [44, 48], terrain: 'open', value: 1, base: 'axis', note: 'So far the tanks have come from the south-west. They have fuel for one more day, every day.' },
  { id: 'sidorovka', name: 'The north', battleMap: '', at: [628, 927], terrain: 'open', value: 1, base: 'allied', note: 'The Soviet 27th Army presses on the pocket from here.' },
  { id: 'morintsy', name: 'Morintsy', battleMap: '', at: [775, 161], terrain: 'open', value: 1, base: 'allied', note: 'The supply of the 4th Guards Army. Carts, sledges, and every villager who can carry a shell.' },
  { id: 'khizhintsy', name: 'Khizhintsy', battleMap: '', at: [100, 561], terrain: 'open', value: 1, base: 'allied', note: 'Behind this village the tank corps fill up.' },
];
const GROUND: Vec2[] = [[8, 60], [60, 8], [940, 8], [992, 70], [992, 930], [930, 992], [60, 992], [8, 930]].map(([x, y]) => ({ x: x!, y: y! }));
const ROADS: Road[] = [
  ['pocket', 'shanderovka', 'main'], ['pocket', 'novobuda', 'minor'], ['shanderovka', 'novobuda', 'minor'], ['shanderovka', 'khilki', 'main'], ['shanderovka', 'komarovka', 'minor'], ['novobuda', 'komarovka', 'main'],
  ['khilki', 'komarovka', 'minor'], ['khilki', 'zhurzhintsy', 'minor'], ['khilki', 'pochapintsy', 'minor'], ['komarovka', 'pochapintsy', 'main'], ['zhurzhintsy', 'hill239', 'main'], ['zhurzhintsy', 'pochapintsy', 'minor'],
  ['pochapintsy', 'hill239', 'main'], ['pochapintsy', 'tikich', 'main'], ['hill239', 'tikich', 'minor'], ['hill239', 'lysyanka', 'main'], ['tikich', 'lysyanka', 'bridge'], ['relief', 'lysyanka', 'bridge'],
  ['sidorovka', 'shanderovka', 'main'], ['sidorovka', 'khilki', 'main'], ['morintsy', 'novobuda', 'main'], ['morintsy', 'komarovka', 'main'], ['morintsy', 'pochapintsy', 'main'], ['khizhintsy', 'zhurzhintsy', 'main'],
  ['khizhintsy', 'hill239', 'minor'], ['khizhintsy', 'sidorovka', 'minor'],
];

const pocket: CampaignPlan = {
  def: {
    id: 'korsun', name: 'The Way out of the Pocket', startDate: '1944-02-12', days: 6,
    ...build(PLACES, ROADS, GROUND),
    supply: { allied: ['sidorovka', 'morintsy', 'khizhintsy'], axis: ['pocket', 'relief'] },
    intro: 'February 1944, west of the Dnieper. Two German corps are surrounded around Korsun, more than fifty thousand men. It thaws and it freezes, and the mud takes the boots off your feet. From the south-west tanks are '
      + 'coming to get them out. In between lie twenty kilometres of bare hills, a few villages and a river.\nOne side has six days to open a way. The other has six days to keep it shut. Nobody here has slept in a warm place '
      + 'for weeks, except the people of these villages, and their houses are what both sides fight for.',
  },
  goals: ['shanderovka', 'hill239'],
  corridor: { from: 'pocket', to: 'relief', phases: 2 },
  start: { shanderovka: 'axis', novobuda: 'axis', khilki: 'allied', komarovka: 'allied', zhurzhintsy: 'allied', pochapintsy: 'allied', hill239: 'allied', tikich: 'allied', lysyanka: 'allied' },
  goalText: {
    allied: 'Keep the ring closed until the evening of 17 February. They need an unbroken chain of places from the pocket to their relief force. Take one link out of it.',
    axis: 'Open a way from the pocket to the relief force, place by place, and keep it open for a day. After 17 February nobody comes out any more.',
  },
  endings: {
    won: 'The way was never open. More than fifty thousand men went into the pocket, and those who are left lay down their arms in the snow.',
    half: 'One place was missing. In the last night they go on foot, without their guns and without most of the wounded, through the gap and through the river. Many get out. Many do not. Both sides will call it a victory.',
    lost: 'The way is open. All night they come through, on foot, on carts, holding on to tanks. Behind them they leave everything that cannot walk.',
    broken: { title: 'The ring breaks', text: 'There are not enough men left to hold it. By morning the road to Lysyanka is full of people.' },
    titles: { won: 'The ring holds', half: 'Through the river', lost: 'The road is open' },
  },
  conditions: {
    attacker: 'axis',
    // Thaw and frost in turns: mud by day, ice by night, and a snowstorm in the night of the breakout.
    weather: (roll, phase) => (phase === 'morning' && roll < 0.2 ? 'fog' : roll < 0.42 ? 'snow' : roll < 0.5 ? 'rain' : roll < 0.82 ? 'overcast' : 'clear'),
    hours: { morning: 7, afternoon: 13.5, night: 23 },
    batteries: {
      allied: [{ id: 'guns1su', kind: 'howitzerBattery', missions: 2, delaySeconds: 110 }, { id: 'mortars1su', kind: 'mortarBattery', missions: 2, delaySeconds: 90 }, { id: 'mortars2su', kind: 'mortarBattery', missions: 2, delaySeconds: 90 }],
      axis: [{ id: 'mortars1de', kind: 'mortarBattery', missions: 1, delaySeconds: 90 }, { id: 'guns1de', kind: 'howitzerBattery', missions: 1, delaySeconds: 110 }, { id: 'guns2de', kind: 'howitzerBattery', missions: 1, delaySeconds: 110 }],
    },
    flares: ['allied', 'axis'],
    // Men of the freed villages were put into the ranks as they stood. Into the pocket nobody came any more.
    men: { allied: [4, 2], axis: [3, 1] },
    tanks: { allied: 0.25, axis: 0.05 },
    strength: { allied: 0.9, axis: 0.9 },
    lean: { pocket: 0.85, sidorovka: 0.65, morintsy: 0.65, khizhintsy: 0.6 },
  },
  groups: [
    { id: 'gr105', name: 'Grenadier Regiment 105', side: 'axis', region: 'novobuda', company: 'dePocket', story: 'Major Kästner leads them. Last night they crept up to this village without a shot. 72nd Division.', digIn: 0.1, supply: 0.7 },
    { id: 'gr266', name: 'Grenadier Regiment 266', side: 'axis', region: 'pocket', company: 'dePocket', story: 'The second wave of the same division, with every man who can still walk.', supply: 0.8 },
    { id: 'kab', name: 'Corps Detachment B', side: 'axis', region: 'shanderovka', company: 'deVillage', story: 'What is left of three divisions, under one name.', digIn: 0.2, supply: 0.8 },
    { id: 'stug', name: 'Assault guns', side: 'axis', region: 'shanderovka', company: 'dePocketGuns', story: 'Everything in the pocket that still has fuel.', supply: 0.9 },
    { id: 'gr217', name: 'Grenadier Regiment 217', side: 'axis', region: 'pocket', company: 'dePocket', story: 'Has held the eastern side until now. 57th Division.', supply: 0.7, day: 2 },
    { id: 'pz1', name: 'Battlegroup of the 1st Panzer Division', side: 'axis', region: 'relief', company: 'deTown', story: 'First at the river, with tanks that nobody can tow away when they break down.', supply: 0.9 },
    { id: 'baeke', name: 'Heavy Tank Regiment Bäke', side: 'axis', region: 'relief', company: 'deHeavy', story: 'Tigers and Panthers thrown together for this one road.', supply: 0.9 },
    { id: 'pz16', name: 'Battlegroup of the 16th Panzer Division', side: 'axis', region: 'relief', company: 'deHalftracks', story: 'Armoured infantry who have come from the other end of the front, with half-tracks up to the axles in mud.', supply: 0.9, day: 2 },
    { id: 'pz17', name: 'Battlegroup of the 17th Panzer Division', side: 'axis', region: 'relief', company: 'deRelief', story: 'They were to guard the flank. Now everybody who can drive is sent forward.', supply: 0.8 },
    { id: 'gvd5', name: '5th Guards Airborne Division', side: 'allied', region: 'komarovka', company: 'suDefence', story: 'Paratroopers who have never jumped, in the last warm houses.', digIn: 0.2 },
    { id: 'rd180', name: '180th Rifle Division', side: 'allied', region: 'khilki', company: 'suDefence', story: 'From the 27th Army, thin after three weeks of fighting.', digIn: 0.3, supply: 0.8 },
    { id: 'cav11', name: '11th Guards Cavalry Division', side: 'allied', region: 'morintsy', company: 'suDefence', story: 'Riders who fight on foot. The horses stand in the ravine. 5th Guards Cavalry Corps.', day: 6 },
    { id: 'gvd7', name: '7th Guards Airborne Division', side: 'allied', region: 'sidorovka', company: 'suAssault', story: 'From the 4th Guards Army, with two tanks. They are here to attack.' },
    { id: 'town', name: 'The garrison of Lysyanka', side: 'allied', region: 'lysyanka', company: 'suTown', story: 'Riflemen, a gun and one tank. Nobody has written down which regiment they came from.', supply: 0.6 },
    { id: 'tk20', name: '20th Tank Corps', side: 'allied', region: 'hill239', company: 'suHill', story: 'T-34s behind the crest. 5th Guards Tank Army.', digIn: 0.3 },
    { id: 'tk29', name: '29th Tank Corps', side: 'allied', region: 'khizhintsy', company: 'suAssault', story: 'The fist that waits. Submachine gunners ride on its tanks. 5th Guards Tank Army.', day: 2 },
    { id: 'river', name: '41st Guards Rifle Division', side: 'allied', region: 'morintsy', company: 'suRiver', story: 'On the march through the mud. They are told to dig in where the river is deepest. 4th Guards Army.', day: 5 },
  ],
};

export const UKRAINE_PLANS: CampaignPlan[] = [pocket];
