import type { Vec2 } from '../shared/index.ts';
import type { CampaignPlan, Conditions, Endings, Place, Road } from './plan.ts';
import { build } from './plan.ts';

/**
 * The Road to Saint-Lô, 7 to 19 July 1944. Places lie where they are: 1000 units = 17.5 km, south-west corner 49.092 N, 1.195 W.
 * What is known about units and dates, and what is not, is in NOTES.md beside this file.
 */
const REGIONS: Place[] = [
  { id: 'fromond', name: 'Saint-Fromond bridge', battleMap: 'fromond', at: [440, 818], terrain: 'river', value: 2, note: 'The stone bridge over the Vire. Everything west of the river must cross here.' },
  { id: 'jean', name: 'Saint-Jean-de-Daye', battleMap: 'daye', at: [242, 867], terrain: 'village', value: 2, note: 'Crossroads on the main road to Saint-Lô. Open fields, good for tanks.' },
  { id: 'dezert', name: 'Le Dézert', battleMap: 'dezert', at: [122, 712], terrain: 'bocage', value: 1, note: 'Sunken lanes in the west. Whoever holds it covers the flank of the main road.' },
  { id: 'cavigny', name: 'Cavigny', battleMap: 'cavigny', at: [354, 643], terrain: 'bocage', value: 1, note: 'Orchards along the river road.' },
  { id: 'hautsvents', name: 'Hauts-Vents', battleMap: 'hautsvents', at: [165, 516], terrain: 'ridge', value: 2, note: 'A bare ridge above Pont-Hébert. Seen from everywhere, sees everything.' },
  { id: 'ponthebert', name: 'Pont-Hébert', battleMap: 'ponthebert', at: [242, 484], terrain: 'town', value: 2, note: 'A town on a slope and a bridge over the Vire on the main road.' },
  { id: 'villiers', name: 'Villiers-Fossard', battleMap: 'villiers', at: [560, 411], terrain: 'bocage', value: 1, note: 'The thickest hedgerows of all.' },
  { id: 'georges', name: "Saint-Georges-d'Elle", battleMap: 'georges', at: [933, 359], terrain: 'village', value: 1, note: 'A ruined village where both sides sit in the houses.' },
  { id: 'hill192', name: 'Hill 192', battleMap: 'hill192', at: [845, 291], terrain: 'ridge', value: 3, note: 'From its top one sees every road east of Saint-Lô.' },
  { id: 'martinville', name: 'Martinville ridge', battleMap: 'martinville', at: [640, 195], terrain: 'ridge', value: 2, note: 'The long ridge to Saint-Lô, under fire from both sides.' },
  { id: 'hill122', name: 'Hill 122', battleMap: 'hill122', at: [455, 290], terrain: 'ridge', value: 3, note: 'The key to the town.' },
  { id: 'dollee', name: 'The Dollée valley', battleMap: 'dollee', at: [530, 222], terrain: 'valley', value: 1, note: 'Low, wet ground with little cover.' },
  { id: 'madeleine', name: 'La Madeleine', battleMap: 'madeleine', at: [582, 137], terrain: 'bocage', value: 2, note: 'Where the road from Bayeux reaches the town.' },
  { id: 'saintlo', name: 'Saint-Lô', battleMap: 'stlo', at: [433, 151], terrain: 'town', value: 3, note: 'The town itself. All roads meet here.' },
  { id: 'airel', name: 'Behind the Vire', battleMap: '', at: [640, 868], terrain: 'open', value: 1, base: 'allied', note: 'Depots, guns and bridges in waiting. American supply comes in here.' },
  { id: 'clair', name: "Saint-Clair-sur-l'Elle", battleMap: '', at: [745, 610], terrain: 'open', value: 1, base: 'allied', note: 'The rear of the divisions east of the river. American supply comes in here.' },
  { id: 'gilles', name: 'The road to Coutances', battleMap: '', at: [110, 190], terrain: 'open', value: 1, base: 'axis', note: 'German reserves come from the west along this road.' },
  { id: 'south', name: 'The roads to the south', battleMap: '', at: [560, 28], terrain: 'open', value: 1, base: 'axis', note: 'German supply comes up at night from Vire and Torigni.' },
];
/** The ground of the campaign, inside the sheet. */
const GROUND: Vec2[] = [[8, 60], [60, 8], [940, 8], [992, 70], [992, 560], [930, 700], [900, 860], [820, 985], [60, 985], [8, 930]].map(([x, y]) => ({ x: x!, y: y! }));

const ROADS: Road[] = [
  ['airel', 'fromond', 'bridge'], ['airel', 'jean', 'bridge'], ['airel', 'villiers', 'minor'], ['clair', 'villiers', 'main'], ['clair', 'georges', 'main'], ['clair', 'hill192', 'minor'], ['airel', 'clair', 'main'],
  ['fromond', 'jean', 'main'], ['fromond', 'cavigny', 'main'], ['jean', 'dezert', 'minor'], ['jean', 'hautsvents', 'main'], ['jean', 'cavigny', 'minor'], ['dezert', 'hautsvents', 'minor'],
  ['cavigny', 'ponthebert', 'main'], ['cavigny', 'hautsvents', 'minor'], ['hautsvents', 'ponthebert', 'main'], ['ponthebert', 'hill122', 'bridge'], ['villiers', 'hill122', 'main'], ['villiers', 'dollee', 'minor'],
  ['villiers', 'martinville', 'minor'], ['georges', 'hill192', 'main'], ['hill192', 'martinville', 'main'], ['martinville', 'madeleine', 'main'], ['martinville', 'dollee', 'minor'], ['dollee', 'hill122', 'minor'],
  ['dollee', 'madeleine', 'minor'], ['dollee', 'saintlo', 'minor'], ['hill122', 'saintlo', 'main'], ['madeleine', 'saintlo', 'main'],
  ['gilles', 'dezert', 'minor'], ['gilles', 'hautsvents', 'main'], ['gilles', 'ponthebert', 'main'], ['gilles', 'saintlo', 'main'], ['south', 'saintlo', 'main'], ['south', 'madeleine', 'minor'], ['south', 'martinville', 'minor'],
];

const NORMANDY: Conditions = {
  attacker: 'allied',
  // July 1944 was unusually wet: low clouds on most days, rain on many.
  weather: (roll, phase) => (phase === 'morning' && roll < 0.14 ? 'fog' : roll < 0.45 ? 'overcast' : roll < 0.68 ? 'rain' : 'clear'),
  hours: { morning: 6, afternoon: 14.5, night: 23 },
  batteries: {
    allied: [{ id: 'guns1', kind: 'howitzerBattery', missions: 2, delaySeconds: 90 }, { id: 'guns2', kind: 'howitzerBattery', missions: 2, delaySeconds: 90 },
      { id: 'smoke1', kind: 'smokeBarrage', missions: 2, delaySeconds: 70 }, { id: 'air1', kind: 'airStrike', missions: 1, delaySeconds: 150 }],
    axis: [{ id: 'mortars1', kind: 'mortarBattery', missions: 1, delaySeconds: 80 }, { id: 'guns1de', kind: 'howitzerBattery', missions: 1, delaySeconds: 110 }],
  },
  flares: ['allied'],
  // The American army sent new men every night. The German one had hardly any left.
  men: { allied: [10, 4], axis: [5, 2] },
  tanks: { allied: 0.35, axis: 0.08 },
  strength: { allied: 0.95, axis: 0.68 },
};
const ENDINGS: Endings = {
  won: '{goals} in American hands. It has cost more than anybody at home will understand.',
  half: 'Part of the goal is taken, part of it is not. Both sides are too tired to change it now.',
  lost: '{goals} still in German hands. Time was what they needed, and time is what they got.',
  broken: { title: 'The attack is broken', text: 'There are not enough men left to go on. Another division will have to do it.' },
};

const full: CampaignPlan = {
  def: {
    id: 'saintlo', name: 'The Road to Saint-Lô', startDate: '1944-07-07', days: 13,
    ...build(REGIONS, ROADS, GROUND),
    supply: { allied: ['airel', 'clair'], axis: ['gilles', 'south'] },
    intro: 'July 1944. The beaches are full of men and trucks, and all of them must go through one town. Between us and Saint-Lô lie fifteen kilometres '
      + 'of small fields, each closed by an earth bank and a hedge, and behind every hedge there may be a machine gun. Thirteen days. One field at a time.',
  },
  goals: ['saintlo'],
  conditions: NORMANDY,
  endings: ENDINGS,
  start: { airel: 'allied', clair: 'allied', villiers: 'allied' },
  goalText: {
    allied: 'Hold Saint-Lô on the evening of 19 July. Every hill and bridge counts if the town does not fall.',
    axis: 'Keep them out of Saint-Lô until the evening of 19 July. Ground may be given up, time may not.',
  },
  groups: [
    { id: 'e117', name: 'Company E, 117th Infantry', side: 'allied', region: 'airel', company: 'usAssault', story: 'First across the Vire. 30th Division.' },
    { id: 'b120', name: 'Company B, 120th Infantry', side: 'allied', region: 'airel', company: 'usAssault', story: 'Over the canal towards the crossroads. 30th Division.' },
    { id: 'c119', name: 'Company C, 119th Infantry', side: 'allied', region: 'airel', company: 'usArmour', story: 'Follows over the bridge. 30th Division.', day: 2 },
    { id: 'l134', name: 'Company L, 134th Infantry', side: 'allied', region: 'clair', company: 'usAssault', story: 'New to the war. 35th Division.', day: 5 },
    { id: 'a137', name: 'Company A, 137th Infantry', side: 'allied', region: 'villiers', company: 'usDefence', story: 'Learns what a hedge is. 35th Division.', digIn: 0.4 },
    { id: 'g23', name: 'Company G, 23rd Infantry', side: 'allied', region: 'clair', company: 'usAssault', story: 'A month in front of the same village. 2nd Division.' },
    { id: 'e38', name: 'Company E, 38th Infantry', side: 'allied', region: 'clair', company: 'usArmour', story: 'Has trained with tanks and engineers for one hill. 2nd Division.' },
    { id: 'f116', name: 'Company F, 116th Infantry', side: 'allied', region: 'clair', company: 'usAssault', story: 'Few are left who came ashore on Omaha beach. 29th Division.', day: 4 },
    { id: 'k115', name: 'Company K, 115th Infantry', side: 'allied', region: 'clair', company: 'usAssault', story: 'Tired, stubborn, and close to the town. 29th Division.', day: 7 },
    { id: 'heintz', name: 'Battlegroup Heintz', side: 'axis', region: 'fromond', company: 'deDefence', story: 'Men of the 275th Division from Brittany, thinly spread along the river.', digIn: 0.6 },
    { id: 'gr984', name: '3rd Company, Grenadier Regiment 984', side: 'axis', region: 'jean', company: 'deTank', story: 'Part of the same battlegroup, with one tank hidden beside the road south of the village.', digIn: 0.4 },
    { id: 'gr914', name: '6th Company, Grenadier Regiment 914', side: 'axis', region: 'ponthebert', company: 'deGuns', story: 'What is left of the 352nd Division after Omaha, with one anti-tank gun.', digIn: 0.3, supply: 0.7 },
    { id: 'kentner', name: 'Battlegroup Kentner', side: 'axis', region: 'hill122', company: 'deDefence', story: 'A battlegroup of the 266th Division from Brittany, on the hill that guards the town.', digIn: 0.6 },
    { id: 'gr916', name: '2nd Company, Grenadier Regiment 916', side: 'axis', region: 'dollee', company: 'deDefence', story: '352nd Division, in the low ground between the hills.', digIn: 0.4, supply: 0.7 },
    { id: 'boehm', name: 'Battlegroup Böhm', side: 'axis', region: 'saintlo', company: 'deDefence', story: 'A battlegroup of the 343rd Division, held back in the ruins of the town.', digIn: 0.3 },
    { id: 'fj9', name: '7th Company, Parachute Regiment 9', side: 'axis', region: 'hill192', company: 'deParas', story: 'A month to dig in. 3rd Parachute Division.', digIn: 0.9 },
    { id: 'fj5', name: '11th Company, Parachute Regiment 5', side: 'axis', region: 'georges', company: 'deParas', story: 'They hold the church tower. 3rd Parachute Division.', digIn: 0.7 },
    { id: 'fj8', name: '3rd Company, Parachute Regiment 8', side: 'axis', region: 'martinville', company: 'deParas', story: 'The reserve on the ridge. 3rd Parachute Division.', digIn: 0.3 },
    { id: 'lehr902', name: '5th Company, Panzer-Lehr 902', side: 'axis', region: 'gilles', company: 'deArmour', story: 'On the march from Caen, only at night. Panzer Lehr Division.', day: 4 },
    { id: 'lehr901', name: '2nd Company, Panzer-Lehr 901', side: 'axis', region: 'gilles', company: 'deAssault', story: 'Second part of the same division.', day: 5 },
    { id: 'gr943', name: '4th Company, Grenadier Regiment 943', side: 'axis', region: 'south', company: 'deDefence', story: '353rd Division, thrown in where the line is thinnest.', day: 8, supply: 0.8 },
  ],
};

/** Four maps, five days. The first campaign to play. */
const SHORT = ['fromond', 'ponthebert', 'georges', 'hill192', 'airel', 'clair', 'saintlo'];
const short: CampaignPlan = {
  def: {
    id: 'firstfive', name: 'One River, One Hill', startDate: '1944-07-07', days: 6,
    ...build(SHORT.map((id): Place => ({ ...REGIONS.find((r) => r.id === id)!, ...(id === 'saintlo' ? { battleMap: '', base: 'axis', note: 'Too far for now. German supply and reserves come through the town.' } : {}) })), [
      ['airel', 'fromond', 'bridge'], ['fromond', 'ponthebert', 'main'], ['ponthebert', 'saintlo', 'main'], ['airel', 'clair', 'main'], ['clair', 'georges', 'main'], ['clair', 'hill192', 'minor'], ['georges', 'hill192', 'main'],
      ['hill192', 'saintlo', 'main'],
    ], GROUND),
    supply: { allied: ['airel', 'clair'], axis: ['saintlo'] },
    intro: 'Two ways lead to Saint-Lô. One crosses the Vire at Saint-Fromond and follows the river to Pont-Hébert. The other goes over Hill 192, '
      + 'from which the enemy has watched us for a month. There are not enough men and shells for both at once. Six days.',
  },
  goals: ['hill192', 'ponthebert'],
  conditions: NORMANDY,
  endings: ENDINGS,
  start: { airel: 'allied', clair: 'allied' },
  goalText: {
    allied: 'Hold Hill 192 and Pont-Hébert on the evening of 12 July.',
    axis: 'Keep Hill 192 or Pont-Hébert until the evening of 12 July.',
  },
  groups: [
    { id: 'e117', name: 'Company E, 117th Infantry', side: 'allied', region: 'airel', company: 'usAssault', story: 'First across the Vire. 30th Division.' },
    { id: 'c119', name: 'Company C, 119th Infantry', side: 'allied', region: 'airel', company: 'usArmour', story: 'Follows over the bridge. 30th Division.' },
    { id: 'g23', name: 'Company G, 23rd Infantry', side: 'allied', region: 'clair', company: 'usAssault', story: 'A month in front of the same village. 2nd Division.' },
    { id: 'e38', name: 'Company E, 38th Infantry', side: 'allied', region: 'clair', company: 'usArmour', story: 'Has trained with tanks and engineers for one hill. 2nd Division.' },
    { id: 'b38', name: 'Company B, 38th Infantry', side: 'allied', region: 'clair', company: 'usAssault', story: 'In reserve, and it will be needed. 2nd Division.', day: 4 },
    { id: 'heintz', name: 'Battlegroup Heintz', side: 'axis', region: 'fromond', company: 'deDefence', story: 'Men of the 275th Division from Brittany, thinly spread along the river.', digIn: 0.4 },
    { id: 'gr914', name: '6th Company, Grenadier Regiment 914', side: 'axis', region: 'ponthebert', company: 'deGuns', story: 'What is left of the 352nd Division after Omaha, with one anti-tank gun.', digIn: 0.3, supply: 0.7 },
    { id: 'fj9', name: '7th Company, Parachute Regiment 9', side: 'axis', region: 'hill192', company: 'deParas', story: 'A month to dig in. 3rd Parachute Division.', digIn: 0.7 },
    { id: 'fj5', name: '11th Company, Parachute Regiment 5', side: 'axis', region: 'georges', company: 'deParas', story: 'They hold the church tower. 3rd Parachute Division.', digIn: 0.5 },
    { id: 'lehr902', name: '5th Company, Panzer-Lehr 902', side: 'axis', region: 'saintlo', company: 'deArmour', story: 'On the march from Caen, only at night. Panzer Lehr Division.', day: 4 },
  ],
};

export const NORMANDY_PLANS: CampaignPlan[] = [short, full];
