import type { Nation, Side, TeamKind, Weather } from '../../shared/index.ts';

/** Words for each battle map: what the ground is like and what each side is there to do. Facts from maps/<id>/NOTES.md. */
export interface PlaceText {
  title: string;
  where: string;
  when: string;
  hour: number;
  /** The sky to begin with, where the battle depends on it. Without it: whatever was chosen last. */
  weather?: Weather;
  /** Who attacked in reality. */
  attacker: Side;
  /** The army that fights the Germans here. Without it: the Americans. */
  against?: Nation;
  /** Snow and frost: other weather to choose from. */
  winter?: true;
  /** What a side no longer has here: kinds of teams, and all guns behind the front. `why` is written on the army screen. */
  gone?: Partial<Record<Side, { kinds: TeamKind[]; why: string }>>;
  /** A place for tanks: the size of force to begin with, and the teams that officers take before all others. */
  armour?: { size: number; first: Record<Side, string[]> };
  /** What the defender may spend, as a share of the attacker's points. Two thirds, unless battles on this ground have shown that he needs more. */
  share?: number;
  ground: string;
  attack: Record<Side, string>;
  defend: Record<Side, string>;
  /** Who the enemy is, when both sides do what they did in reality. */
  enemy: Record<Side, string>;
  /** The same with the roles turned: the defenders come back. No directions here, because the start areas change. */
  turned?: Record<Side, string>;
}
const FALLBACK: PlaceText = {
  title: 'Practice ground', where: 'Normandy', when: 'July 1944', hour: 6, attacker: 'allied',
  ground: 'A lane, two hedges and one farm.',
  attack: { allied: 'Take the farm and hold it.', axis: 'Take the farm and hold it.' },
  defend: { allied: 'Keep the farm.', axis: 'Keep the farm.' },
  enemy: { allied: 'German infantry, somewhere behind the second hedge.', axis: 'American infantry in the lane to the south.' },
};
const PLACES: Record<string, PlaceText> = {
  testfield: FALLBACK,
  hill192: {
    title: 'Hill 192', where: 'East of Saint-Lô', when: '11 July 1944', hour: 6.25, attacker: 'allied',
    ground: 'A gentle slope cut into small fields by earth banks and hedges. From the top you can see into the far half of every field. There is always a hidden way, and it is always longer.',
    attack: {
      allied: 'Climb the hill one hedge at a time, clear Cloville, and take the top. Where they can see you, their mortars will follow.',
      axis: 'Win back the hill before they have dug in on it.',
    },
    defend: {
      allied: 'Keep the top. If it falls, they see every road behind us.',
      axis: 'Hold the top. Give up fields if you must, but make each one cost them time and men.',
    },
    enemy: {
      allied: 'Paratroopers of the 3rd Parachute Division. They have had a month to dig into the banks. Expect machine guns in the far corners of the fields, and mortars on the middle.',
      axis: 'Infantry of the 2nd Division with engineers and some Shermans. Heavy artillery behind them.',
    },
    turned: {
      allied: 'Paratroopers, coming back for their hill. They know every bank of it, and they built half of the holes.',
      axis: 'Infantry of the 2nd Division. They have just taken this hill, and they are digging as if they mean to stay.',
    },
  },
  fromond: {
    title: 'Saint-Fromond bridge', where: 'North of Saint-Lô, on the Vire', when: '7 July 1944', hour: 4.75, attacker: 'allied',
    ground: 'A stone bridge over a cold, brown river, mist in the meadows, and a village on both banks. The houses at the western end see the whole bridge. The hill with the tile works sees everything else.',
    attack: {
      allied: 'Take the bridge whole and hold the crossroads behind it. The first boats are across north of the village. Reach the houses before they understand how few of us there are.',
      axis: 'Throw them back into the river and win the bridge back.',
    },
    defend: {
      allied: 'Keep the bridge. Every truck of the division waits behind you.',
      axis: 'Hold the houses at the western end. As long as we see the bridge, nobody drives over it.',
    },
    enemy: {
      allied: 'A German battlegroup in the houses by the bridge, in the tannery on the river and in the old tile works on the hill.',
      axis: 'The 117th Infantry, coming over in boats, with engineers and a footbridge behind them.',
    },
    turned: {
      allied: 'Germans who want the bridge back before anything heavy has crossed it.',
      axis: 'The 117th Infantry, across the river with what they could carry. Their tanks are still waiting for the bridge.',
    },
  },
  georges: {
    title: "Saint-Georges-d'Elle", where: 'East of Saint-Lô', when: 'June and July 1944', hour: 6.25, attacker: 'allied',
    ground: 'A small village that has been shelled for a month. There is no front line here. Their houses stand between ours, and the church tower sees every street.',
    attack: {
      allied: 'Take the church, open the way to the platoon that is cut off in the school, and clear the houses south of the crossroads.',
      axis: 'Clear the last Americans out of the village and keep the church.',
    },
    defend: {
      allied: 'Hold our houses and keep the way to the school open.',
      axis: 'Keep the church and its tower. Whoever sits there owns the village.',
    },
    enemy: {
      allied: 'Paratroopers, close enough to hear at night. Machine guns in cellars and in the tower, and a farm above the gully in the south.',
      axis: 'The 23rd Infantry, in the northern houses and in the school. They have more shells than we have men.',
    },
    turned: {
      allied: 'Paratroopers. They have been through these cellars before, and they do not need maps.',
      axis: 'The 23rd Infantry, some of them cut off in the school. They have more shells than we have men.',
    },
  },
  ponthebert: {
    title: 'Pont-Hébert', where: 'North-west of Saint-Lô, on the Vire', when: '14 July 1944', hour: 6.25, attacker: 'allied',
    ground: 'The street winds down through the town to the river, and the bridge at the bottom is broken, but men can still climb across it. Guns on the other bank look into every street that points at them.',
    attack: {
      allied: 'Take the steps, the church and the bridge. Stay on the near side of the houses.',
      axis: 'Push them back up the slope and open the street to the bridge again.',
    },
    defend: {
      allied: 'Keep the town. Nothing may cross the river at night.',
      axis: 'Hold the way down to the bridge. As long as it is ours, help can come across.',
    },
    enemy: {
      allied: 'A German battlegroup in the houses and the church, with guns on the other bank.',
      axis: 'The 119th Infantry. They have been stuck above the town for four days, and they are angry about it.',
    },
    turned: {
      allied: 'A German battlegroup that wants the street and the bridge back.',
      axis: 'The 119th Infantry. They needed four days for this street and will not give it back for less.',
    },
  },
  dezert: {
    title: 'Le Dézert', where: 'North-west of Saint-Lô', when: '11 July 1944', hour: 4, attacker: 'axis',
    ground: 'A village square, a church, and three lanes that lead to it between high hedges. Everything we eat and shoot comes down the road behind the church.',
    attack: {
      allied: 'Win back the square and push them down the lanes they came by.',
      axis: 'Come through the lanes before it is light, take the square, and cut the road behind the church.',
    },
    defend: {
      allied: 'Hold the square, and do not let them get behind you. Two guns are up. There are three lanes.',
      axis: 'Hold the square until the tanks have turned round.',
    },
    enemy: {
      allied: 'Tracks, many of them, somewhere in the south. Nobody can say how many, or on which road.',
      axis: 'The 39th Infantry around the church, with a gap of a thousand yards beside them.',
    },
    turned: {
      allied: 'The rest of the tank division, caught in the village with hedges on all sides.',
      axis: 'The 39th Infantry, awake now, with tank destroyers on the way.',
    },
  },
  hautsvents: {
    title: 'Les Hauts-Vents', where: 'North-west of Pont-Hébert', when: '11 July 1944', hour: 13, attacker: 'allied',
    ground: 'A bare top with a crossroads, and behind it a higher ridge that looks down on it. Whoever stands up there is seen from three sides.',
    attack: {
      allied: 'Take the crossroads, and know beforehand where your men will lie ten minutes later. Do not stay where you can see far.',
      axis: 'They are on the top and have nowhere to hide. Throw them off before they have dug in.',
    },
    defend: {
      allied: 'Keep the crossroads. Taking it cost an hour, keeping it can cost the company.',
      axis: 'Let them have the top if you must. From the ridge behind it we count them one by one.',
    },
    enemy: {
      allied: 'Infantry around the crossroads, and eyes, mortars and guns on the ridge behind it.',
      axis: 'Combat Command B, with tanks. They have been up here twice, and twice they went down again.',
    },
    turned: {
      allied: 'Infantry from the ridge, with mortars that have had the crossroads measured for days.',
      axis: 'Combat Command B. They are on a bare top, their tanks can be seen for miles, and they know it.',
    },
  },
  madeleine: {
    title: 'La Madeleine', where: 'East of Saint-Lô', when: '16 July 1944', hour: 6.25, attacker: 'axis',
    ground: 'A crossroads, a few farmhouses and one ring of hedges around them. There is no front here and no rear. They can come from any side.',
    attack: {
      allied: 'Break through to the men who are cut off.',
      axis: 'They went too far and are alone. Find the weak side of the ring and break it before help comes.',
    },
    defend: {
      allied: 'Hold the ring until help arrives. Decide early what you keep back in the middle.',
      axis: 'Keep the ring closed. Nobody gets in, nobody gets out.',
    },
    enemy: {
      allied: 'Germans on the road we came by, and probably on all the others. Our mortars have five shells each.',
      axis: 'A battalion of the 116th Infantry, tired, short of shells, and with many wounded.',
    },
    turned: {
      allied: 'Germans who came through in the night and now sit across our road.',
      axis: 'The 116th Infantry, tired and short of shells, but there is another battalion trying to reach them.',
    },
  },
  cavigny: {
    title: 'Cavigny', where: 'East of the Vire, north of Saint-Lô', when: 'July 1944', hour: 6.25, attacker: 'allied',
    ground: 'Old cider orchards whose branches hang down to a man\'s chest. Whoever walks sees leaves. Whoever kneels sees between the trunks.',
    attack: {
      allied: 'Take the village and the old cider press by the river. Do not walk upright where you can crawl.',
      axis: 'Take back the cider press and the lane beside it before they feel at home there.',
    },
    defend: {
      allied: 'Hold the village and the press. Let them come to you under the trees.',
      axis: 'Hold the press and the lane. Kneel, wait, and let them walk.',
    },
    enemy: {
      allied: 'Somewhere under the trees. Last night\'s patrol heard them talk and never saw one.',
      axis: 'The 119th Infantry, coming over the brook from the north. They will come slowly if they have learned anything.',
    },
    turned: {
      allied: 'The men we pushed out this morning. They left by ways we have not found yet.',
      axis: 'The 119th Infantry, spread along hedges they do not know, and getting wet.',
    },
  },
  daye: {
    title: 'Saint-Jean-de-Daye', where: 'North of Saint-Lô, at the crossroads', when: '9 July 1944', hour: 13, attacker: 'allied',
    ground: 'A village, and behind it the first open ground of the campaign: a plain with a road straight as a ruler, and two dark lanes that open onto it from the side.',
    attack: {
      allied: 'Take the crossroads, cross the plain and take the fork. Two German tanks were seen by the farm there. They fired once, missed, and drove back slowly.',
      axis: 'Win back the crossroads and close the road to the south.',
    },
    defend: {
      allied: 'Hold the crossroads. Whoever wants it must come over the open ground.',
      axis: 'Hold the fork. Let them come out onto the plain before you show them everything you have.',
    },
    enemy: {
      allied: 'Two Mark IVs far down the road, standing where everybody can see them. Nothing else has been seen.',
      axis: 'The 120th Infantry with tanks of the 743rd. The tankers are glad to see open ground at last.',
    },
    turned: {
      allied: 'A few tanks and whoever could be found to walk beside them.',
      axis: 'The 120th Infantry with tanks of the 743rd, pleased with themselves and out in the open.',
    },
  },
  martinville: {
    title: 'Martinville ridge', where: 'East of Saint-Lô', when: '15 July 1944', hour: 4.75, attacker: 'allied',
    ground: 'Three ways lead west, side by side: open fields in the south, a deep road on the crest, and closed fields in the north. Only a few gates lead from one into the next.',
    attack: {
      allied: 'Take Martinville, the farm on the crest and the crossroads. Decide early where your strength goes, because changing sides takes time.',
      axis: 'Push them back along the ridge, away from the town.',
    },
    defend: {
      allied: 'Hold what four days have cost us.',
      axis: 'Hold the ridge. It is the last one before Saint-Lô.',
    },
    enemy: {
      allied: 'Paratroopers. On the left they see us, on the right we see nothing at all.',
      axis: 'The 116th Infantry, with tanks that can only use the road on the crest.',
    },
    turned: {
      allied: 'Paratroopers from the slopes on both sides of the crest.',
      axis: 'The 116th Infantry, along a road where nobody can hide.',
    },
  },
  villiers: {
    title: 'Villiers-Fossard', where: 'North-east of Saint-Lô', when: '29 June 1944', hour: 9, attacker: 'allied',
    ground: 'Every field is a small room with walls of earth, and its gate opens to a lane that somebody is watching. You can go where the gates lead, or make your own door.',
    attack: {
      allied: 'It is six hundred yards to the church. Count your charges: you will need one for nearly every field, and everybody hears it.',
      axis: 'Take back the fields they have opened, and close the holes with fire.',
    },
    defend: {
      allied: 'Hold the fields we have opened. The holes let them in as well.',
      axis: 'Hold the fields before the church. Watch the gates, and listen for explosives.',
    },
    enemy: {
      allied: 'Infantry in the banks, with machine guns on the gates and lanes. They have been here for weeks.',
      axis: 'Combat Command A with tanks and engineers. It is their first day.',
    },
    turned: {
      allied: 'Infantry coming back through banks they have lived in for weeks.',
      axis: 'Combat Command A. Their first day is behind them, and their tanks stand in the lanes they cut.',
    },
  },
  hill122: {
    title: 'Hill 122', where: 'North of Saint-Lô', when: '15 July 1944', hour: 19.5, attacker: 'allied',
    ground: 'A flight of low plateaus that does not look like a hill. You think you are on top, and beyond the next hedge lies the next edge. From the last one you see the towers of Saint-Lô.',
    attack: {
      allied: 'Climb to the last edge. Do not stand on any of them: look over it lying down, bring up the guns, and only then cross it.',
      axis: 'Throw them back down before they have seen the town.',
    },
    defend: {
      allied: 'Keep the edges we have taken, and stay below them.',
      axis: 'Do not hold the edges. Hold the hedges behind them, and wait until he stands against the sky.',
    },
    enemy: {
      allied: 'A German battlegroup in the hedges behind the edges. You will see them late.',
      axis: 'The 134th Infantry, coming up from Emélie.',
    },
    turned: {
      allied: 'What could be scraped together behind the hill. It is the last height before the town, and they know it.',
      axis: 'The 134th Infantry, on the last height before the town. They can already see the towers.',
    },
  },
  dollee: {
    title: 'The Dollée valley', where: 'At the northern edge of Saint-Lô', when: '18 July 1944', hour: 19.5, attacker: 'allied',
    ground: 'A steep, bare slope down, a wet bottom, a steep, bare slope up. The only cover in the whole valley is the bed of the stream: a man who stands in the water with his back bent is hidden.',
    attack: {
      allied: 'Get across the water, get up to the cemetery, and hold it as the way in for all who come after.',
      axis: 'Take back the northern slope and close the road into the town.',
    },
    defend: {
      allied: 'Hold the slope and the road behind it.',
      axis: 'Hold the cemetery. Its wall sees everything that moves in the valley, except in the stream.',
    },
    enemy: {
      allied: 'They hold the cemetery on the other side, and a gun covers the highway.',
      axis: 'Americans who have looked at this town for five weeks and want to be in it before dark.',
    },
    turned: {
      allied: 'They want the valley back, and they have a gun left to help them.',
      axis: 'Americans who have come within sight of the town and will not be moved easily.',
    },
  },
  stlo: {
    title: 'Saint-Lô', where: 'The town itself', when: '18 July 1944', hour: 19.5, attacker: 'allied',
    ground: 'Two streets lead from the crossroads into the town. The old one is a row of hills now, made of the fronts of its houses. The newer one is open, straight, and ends at a gun.',
    attack: {
      allied: 'Take Sainte-Croix, then the rue du Neufbourg, house by house. That street decides the town, and no tank can get into it. The tanks can only use the open one. Do not stand still at the crossroads.',
      axis: 'Win back the crossroads before the rest of them are in the town.',
    },
    defend: {
      allied: 'Hold what we have of the town. They know every stone that is left.',
      axis: 'Hold the town for one more day. The gun has the open street, and the men have the ruins in the rue du Neufbourg.',
    },
    enemy: {
      allied: 'What is left of the defenders, in the ruins on both sides. Their guns have the crossroads measured to the metre.',
      axis: 'Task Force C, tanks and infantry together, from the cemetery in the north-east.',
    },
    turned: {
      allied: 'What is left of the defenders. Nobody expected them to come back, and here they are.',
      axis: 'Task Force C with tanks, in the ruins. They have the crossroads and want the rest.',
    },
  },
  novobuda: {
    title: 'Novo-Buda', where: 'Ukraine, west of Korsun', when: '12 February 1944', hour: 4.5, attacker: 'axis', against: 'su', winter: true,
    ground: 'Two streets of clay houses under thatch, and between them a ravine fifteen metres deep with one dam across. In the east nothing but snow, and it climbs.',
    attack: {
      allied: 'Take the village back. As long as they sit in it, their way out of the pocket is open.',
      axis: 'No shot before the word is given. Through the first street before anybody finds his boots, then over the ravine, before the other one is awake.',
    },
    defend: {
      allied: 'Hold both streets. If the first one falls, hold the rim of the ravine and let nobody over the dam.',
      axis: 'Hold the village. The whole pocket has to come through here.',
    },
    enemy: {
      allied: 'The sentries in the east report nothing. It has been too quiet for an hour.',
      axis: 'They sleep, and their sentries look the other way. Nobody knows how many there are in the second street.',
    },
    turned: {
      allied: 'Grenadiers, hungry and frozen, with nothing behind them but more of the pocket. They will not leave houses with stoves for nothing.',
      axis: 'Rifle regiments, and more every hour. They have mortars, and they do not wait for the weather.',
    },
  },
  hill239: {
    title: 'Hill 239', where: 'Ukraine, east of Lysyanka', when: '16 February 1944', hour: 10, attacker: 'axis', against: 'su', winter: true,
    armour: { size: 280, first: { axis: ['dePlatoonHq', 'dePanther', 'dePanther', 'dePzGrenadier', 'dePanzer4', 'dePzGrenadier', 'deRifle'], allied: ['suPlatoonHq', 'suT34', 'suT34', 'suRifle', 'suSmg', 'suMg'] } },
    ground: 'Half a kilometre of open snow, and then an edge. From below nobody sees what stands behind it, and up there nobody sees much further than two hundred metres. In the north a valley goes around, for men on foot.',
    attack: {
      allied: 'Throw them off the hill before the pocket comes out to them.',
      axis: 'Take the hill. Fifteen kilometres behind it they are waiting for us, and tonight they come to us up there. So we have to be up there.',
    },
    defend: {
      allied: 'Hold the hill. Let them drive. Up here you need only one shot, and you know where they will come over.',
      axis: 'Hold the hill until the men from the pocket are through.',
    },
    enemy: {
      allied: 'Panthers. In the open they are better than you, and they shoot twice as far. They will come over the edge one after the other.',
      axis: 'T-34s behind the crest, close together, and riflemen in between. Whoever drives over the edge first gets it in the belly.',
    },
    turned: {
      allied: 'A few Panthers that have come a long way through the mud, and tired riflemen. In the open they are better than you.',
      axis: 'A tank brigade that knows every hollow here, with men riding on the tanks.',
    },
  },
  shanderovka: {
    title: 'Shanderovka', where: 'Ukraine, in the pocket', when: '16 February 1944', hour: 17.5, attacker: 'allied', against: 'su', winter: true,
    gone: { axis: { kinds: ['mortar'], why: 'The shells for the mortars are spent, and no battery is left that could fire.' } },
    ground: 'A burning village at dusk. In its main street an army stands and waits to leave: carts, horses, guns, three hundred metres of them. For a tank that street is a wall. For a man it is the best cover far and wide.',
    attack: {
      allied: 'Take the crossroads before it is dark. Then they stay where they are.',
      axis: 'Get the crossroads back. Without it nobody marches tonight.',
    },
    defend: {
      allied: 'Hold the crossroads until morning. Whatever stands in the street stays there.',
      axis: 'Hold the crossroads until eleven. Then everybody marches. Get behind the carts.',
    },
    enemy: {
      allied: 'Grenadiers who know that this village is the last one before the way out. An assault gun, machine guns, and no more shells for mortars.',
      axis: 'Rifle companies from the south, with tanks behind them that will not come through the street. There is light for half an hour. After that every cart looks like a man.',
    },
    turned: {
      allied: 'Men who have to get out of here tonight, and know it.',
      axis: 'A rifle company that has only just dug in, and tanks that came around by the ponds.',
    },
  },
  khilki: {
    title: 'Khilki', where: 'Ukraine, in the pocket', when: '15 February 1944', hour: 16.25, attacker: 'allied', against: 'su', winter: true,
    armour: { size: 280, first: { allied: ['suPlatoonHq', 'suT34', 'suT34', 'suRifle', 'suSmg', 'suRifle', 'suSmg', 'suRifle', 'suMg', 'suSapper', 'suPlatoonHq', 'suMg', 'suRifle', 'suScout', 'suSmg'], axis: ['dePlatoonHq', 'deStug3', 'deStug3', 'deGrenadier', 'deGrenadier', 'deHmg', 'deRifle', 'deRifle', 'deHmg', 'deRifle'] } },
    ground: 'A village at the bottom of a bowl. From the heights around it one looks down into every yard. Four ways lead down for a tank: over the nose with the church, along the valley, from the southern rim, and behind the nose.',
    attack: {
      allied: 'Take back what they took from us last night. The tanks have four ways down, and our scouts have counted two guns. One of them stands in the wrong place, whatever they do. Find out which one.',
      axis: 'Get the village back, and quickly. Without it nobody gathers for the way out.',
    },
    defend: {
      allied: 'Hold the village. Whoever comes down into the bowl is seen from every side.',
      axis: 'Hold the village until it is dark. They have as many ways down as they like, and we have two guns that only look straight ahead. Do not ask where the best place is. Ask which hole you can leave open.',
    },
    enemy: {
      allied: 'A regiment that is down to its last reserves, and two assault guns without a turret. Behind them there is nobody any more, only the wounded in Shanderovka.',
      axis: 'A rifle company with two T-34. Everybody up there can see us light a cigarette.',
    },
    turned: {
      allied: 'Grenadiers and two assault guns. They have lost this village once and they know every yard of it.',
      axis: 'Riflemen in the houses, and two T-34 that can turn their guns wherever they like.',
    },
  },
  komarovka: {
    title: 'Komarovka', where: 'Ukraine, in the pocket', when: '15 February 1944', hour: 6.92, attacker: 'allied', against: 'su', winter: true,
    share: 0.44,
    armour: { size: 280, first: { allied: ['suPlatoonHq', 'suT34', 'suRifle', 'suSmg', 'suRifle', 'suSmg', 'suMg', 'suSapper', 'suRifle', 'suSmg', 'suPlatoonHq', 'suMg', 'suRifle', 'suSmg', 'suScout', 'suMortar82'], axis: ['dePlatoonHq', 'deHmg', 'dePak40', 'deHmg', 'deGrenadier', 'deRifle', 'deRifle', 'deRifle'] } },
    ground: 'Between the road and the village lies a frozen bog, and in it stand reeds, taller than a man. Whoever goes in is gone. But all winter they have cut their thatch here: four lanes, fourteen metres wide, straight out from the village.',
    attack: {
      allied: 'Four hundred metres of reeds, then you stand in their gardens. Inside you do not see your own hand, so stay together. At every lane you must decide: one after the other, or all at once. The tank takes the causeway. It may not get far, but they will look at it.',
      axis: 'Get the village back. In the reeds nobody sees you, and in the lanes everybody does. Cross them together, and quickly.',
    },
    defend: {
      allied: 'Hold the village. You will hear them in the reeds long before you see them. In a lane you have four seconds.',
      axis: 'Hold the village. The bog talks: the ice cracks, and the reeds rustle without any wind. There are more lanes than machine guns. Think about which one you leave open.',
    },
    enemy: {
      allied: 'Grenadiers from the pocket, few and tired. At the head of a lane lies somebody behind a machine gun and has stared down it since midnight. And somewhere behind them stands an anti-tank gun.',
      axis: 'A rifle company with many submachine guns, and one tank that can only come over the causeway. You will see neither of them before it is late.',
    },
    turned: {
      allied: 'Grenadiers who want their last warm rooms back. They have watched these reeds for days, and know where the ice is thick.',
      axis: 'Riflemen who have only just moved in, with a tank between the houses.',
    },
  },
  zhurzhintsy: {
    title: 'Zhurzhintsy', where: 'Ukraine, above the hollow', when: '17 February 1944', hour: 6.42, attacker: 'axis', against: 'su', winter: true,
    gone: {
      axis: { kinds: ['mortar', 'gun', 'vehicle'], why: 'No guns, no mortars and no vehicles any more. What they have, they carry.' },
      allied: { kinds: [], why: '' },
    },
    share: 0.64,
    armour: { size: 200, first: { axis: ['dePlatoonHq', 'dePlatoonHq', 'deGrenadier', 'deRifle', 'deGrenadier', 'deRifle', 'deGrenadier', 'deRifle', 'deGrenadier', 'deScout', 'dePioneer', 'deHmg', 'deGrenadier', 'deRifle', 'deRifle', 'deHmg'], allied: ['suPlatoonHq', 'suZis3', 'suRifle', 'suZis3', 'suMg', 'suRifle', 'suSmg'] } },
    ground: 'A battery stands on a spur and fires down into the hollow, through which thousands want to pass. Behind it lies the village, three streets around a church. There is no behind here: every side of the battery is a front.',
    attack: {
      allied: 'Get the spur back. Whoever has it decides who passes below.',
      axis: 'Up to the guns. As long as they fire, nobody gets through the hollow. Some of us are in the village already, on the far side, two hundred metres behind them. Soon it will be light. Until then they only know where we were.',
    },
    defend: {
      allied: 'Hold the guns. They come up from below, and out of the village at your back. A small ring holds longer, but it gives away the edge, and with the edge the reason to be here.',
      axis: 'Hold the spur. As long as you stand here, nobody fires into the hollow.',
    },
    enemy: {
      allied: 'Men from the pocket, many of them and without a single shell. Some are down in the hollow, some in the houses behind you. The ones do not see the others.',
      axis: 'Two guns, and around them everybody who can hold a rifle: drivers, cooks, the clerk. They have been looking down into the hollow since four.',
    },
    turned: {
      allied: 'Grenadiers in the empty gun pits. They have gone two nights without sleep to get here, and will not go back down.',
      axis: 'Riflemen who come back for their guns, from below and through the streets at the same time.',
    },
  },
  pochapintsy: {
    title: 'Pochapintsy', where: 'Ukraine, the road from Zhurzhintsy', when: '17 February 1944', hour: 6, attacker: 'axis', against: 'su', winter: true,
    gone: {
      axis: { kinds: ['mortar', 'gun', 'vehicle'], why: 'Everything that rolls has been left behind. What they have, they carry.' },
      allied: { kinds: ['mortar'], why: 'The batteries wait for daylight.' },
    },
    share: 0.93,
    armour: { size: 200, first: { axis: ['dePlatoonHq', 'deGrenadier', 'deGrenadier', 'dePanzerschreck', 'deHmg', 'deGrenadier', 'deRifle', 'deRifle', 'dePanzerschreck', 'dePioneer', 'deScout'], allied: ['suPlatoonHq', 'suT34', 'suT34', 'suRifle', 'suMg', 'suGun45', 'suRifle', 'suMg'] } },
    ground: 'A road runs over a bare height, and behind it the ground falls away to the river. North of it everything is flat and white. A washout goes under the road in a sag, as deep as a man.',
    attack: {
      allied: 'Push them down from the road before more of them come out of the wood.',
      axis: 'Get over the road and down into the ravine behind it. No fire, no cigarette, no word. Within the hour it will be light, and then nobody crosses this field any more.',
    },
    defend: {
      allied: 'Hold the road until it is light. A tank is blind in the dark, so keep a few men beside it. After that nobody comes over.',
      axis: 'Hold the ravine behind the road, so that the others can come after us.',
    },
    enemy: {
      allied: 'Men from the pocket, on foot, without guns and without a sound. You will hear steps, and it is always only the wind.',
      axis: 'Tanks that have been standing there since midnight with their engines off. They do not see us as long as it is dark and nobody shoots.',
    },
    turned: {
      allied: 'Men who crossed the road in the dark and lie in the snow behind it. They have rifles, and rockets for your tanks.',
      axis: 'The tanks have turned around, and riflemen come along the road from the village.',
    },
  },
  airfield: {
    title: 'Korsun airfield', where: 'Ukraine, in the pocket', when: '13 February 1944', hour: 8, weather: 'fog', attacker: 'allied', against: 'su', winter: true,
    gone: { axis: { kinds: ['vehicle', 'mortar'], why: 'The tanks and the artillery have left. This is the rear guard.' } },
    share: 0.34,
    armour: { size: 280, first: { allied: ['suPlatoonHq', 'suPlatoonHq', 'suT34', 'suRifle', 'suSmg', 'suRifle', 'suSmg', 'suRifle', 'suSmg', 'suSapper', 'suT34', 'suScout', 'suMg', 'suMg', 'suMortar82'], axis: ['dePlatoonHq', 'deRifle', 'deHmg', 'deRifle', 'dePak40', 'deRifle', 'deHmg'] } },
    ground: 'It thaws. The runway is the only firm ground for miles, and the fog lies on it. Beside it a man sinks in to the ankle and a tank to the hull. Between the banks of old snow lie the aircraft that will not fly any more.',
    attack: {
      allied: 'Take the western end, where the stores are and the road leads out of the town. Down the runway it is short, and there is nothing to lie behind. Along the drain or through the gully nobody sees you, but every minute in the mud is a minute of fog. Nobody knows how many there are.',
      axis: 'Get the stores back while the fog lasts. Nobody over there knows how many you are.',
    },
    defend: {
      allied: 'Hold the stores. They will come out of the grey, and they will be close when you see them.',
      axis: 'Hold the western end until noon, says the note. The carts with the last stores left at five and have not come far. In the fog the gun must stand at the runway, and it has one shot. When it clears, it would be better almost anywhere else. Whoever moves in time wins.',
    },
    enemy: {
      allied: 'A few men who still loaded crates yesterday, with a gun and a machine gun or two. They aim down the runway even when they see nothing. The last aircraft took off three days ago.',
      axis: 'A rifle company, many submachine guns, two tanks. Somewhere out there an engine is running. In fog nobody can tell where.',
    },
    turned: {
      allied: 'Grenadiers who come back for what they left here. They have worked on this field for two weeks and find their way without seeing it.',
      axis: 'Riflemen between the crates. They have only just arrived, and have not looked into every shed yet.',
    },
  },
  lysyanka: {
    title: 'Lysyanka', where: 'Ukraine, on the Gniloy Tikich', when: '13 February 1944', hour: 14, attacker: 'axis', against: 'su', winter: true,
    gone: { allied: { kinds: [], why: '' } },
    share: 0.47,
    armour: { size: 280, first: { axis: ['dePlatoonHq', 'dePlatoonHq', 'dePanther', 'dePzGrenadier', 'dePzGrenadier', 'dePioneer', 'dePzGrenadier', 'dePanther', 'dePzGrenadier', 'deHmg', 'deScout'], allied: ['suPlatoonHq', 'suT34', 'suZis3', 'suRifle', 'suMg', 'suSmg', 'suRifle'] } },
    ground: 'A town on a high bank, and in front of it a river in flood that carries ice. The bridge has been blown up. A man can still climb over its girders, a tank cannot. For tanks there are two fords, one below the castle hill and one behind the bend in the south.',
    attack: {
      allied: 'Take the town on the high bank. Whoever has it cuts the only road by which help can come to the pocket.',
      axis: 'Into the town, and in three hours it is dark. The grenadiers go over the girders, the tanks through the water. Whoever is across first is alone until the others come. Seventeen kilometres behind these houses fifty thousand men are waiting.',
    },
    defend: {
      allied: 'Hold the town. Nobody drives over that bridge any more, so they will come through the water. A tank that climbs out of a river stands still for a moment, with its nose in the air. That is your moment. Somebody must watch the south, somebody the hill, somebody the mill, and there are not many of you.',
      axis: 'Hold the town until the men from the pocket have come through.',
    },
    enemy: {
      allied: 'Panthers, and armoured grenadiers who will not wait for them. They have walked up and down the bank all morning with poles.',
      axis: 'Riflemen with one tank and one gun. Somebody sits in the steam mill at the bridge and sees the girders and the southern ford. No place over there sees both fords.',
    },
    turned: {
      allied: 'Panthers between the houses with hardly any fuel left, and grenadiers around them. They have nowhere else to go.',
      axis: 'Riflemen who know every garden here, and tanks that are looking for the same fords as we were.',
    },
  },
  tikich: {
    title: 'The Gniloy Tikich', where: 'Ukraine, east of Lysyanka', when: '17 February 1944', hour: 7, attacker: 'axis', against: 'su', winter: true,
    gone: {
      axis: { kinds: ['mortar', 'gun', 'vehicle'], why: 'The guns, the mortars and the vehicles stayed behind in the hills.' },
      allied: { kinds: [], why: '' },
    },
    ground: 'A river, ten steps wide and too deep to stand in, and four bad ways over it. A slope without a bush goes down to it. In the bend on the far side lies a low spur, and from there one sees them all.',
    attack: {
      allied: 'Get back over the river and take the spur. Whoever has it closes the last way out.',
      axis: 'Get over, by whichever way holds. Then take the spur in the bend. Behind it is Lysyanka, and there are our tanks.',
    },
    defend: {
      allied: 'Hold the spur in the bend. If they get a foothold there, nobody will ever count how many went through.',
      axis: 'Hold the spur until the last of us are over.',
    },
    enemy: {
      allied: 'They come out of the hills in the north-east, thousands of them. They have left their guns behind, but there are more of them than you have cartridges.',
      axis: 'One machine gun on a rise you can hardly see from here, and rarely does one stand alone.',
    },
    turned: {
      allied: 'Men who swam an icy river this morning. They have rifles and what they carried over, and nothing else.',
      axis: 'Rifle companies and mortars. They thought it was over, and now they come to finish it.',
    },
  },
};
export const placeText = (id: string, name?: string): PlaceText => PLACES[id] ?? { ...FALLBACK, title: name ?? id.charAt(0).toUpperCase() + id.slice(1), ground: '' };
/** What is said about the enemy, by whether the player attacks. */
export const enemyText = (t: PlaceText, player: Side, attack: boolean): string => ((t.attacker === player) === attack ? t.enemy : t.turned ?? t.enemy)[player];
/** Set for places where tanks decide. */
export const shareAt = (map: string): number => PLACES[map]?.share ?? 0.67;
export const armourAt = (map: string) => PLACES[map]?.armour;
export const goneAt = (map: string, side: Side) => PLACES[map]?.gone?.[side];
/** Which army a side is on this map. */
export const nationOn = (map: string, side: Side): Nation => (side === 'axis' ? 'de' : PLACES[map]?.against ?? 'us');
