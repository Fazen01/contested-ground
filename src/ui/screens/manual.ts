import type { OrderKind } from '../../shared/index.ts';
import { h } from '../parts/dom.ts';
import { keyCap } from '../parts/keys.ts';
import type { Child } from '../parts/dom.ts';
import { orderIcon, teamSymbol } from '../parts/icons.ts';
import { KIND_NAME, ORDERS, ORDER_ROW } from '../game/words.ts';
import './manual.css';

const key = keyCap;
const part = (title: string, ...body: Child[]) => h('section', null, h('h2', null, title), body);
const p = (...c: Child[]) => h('p', null, c);

/** Small drawings with the same marks as on the map. */
const figure = (markup: string, caption: string): HTMLElement => {
  const f = h('figure', null, h('figcaption', null, caption));
  f.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 220 120" aria-hidden="true">${markup}</svg>`);
  return f;
};
const HEDGE = (y: number, from = 8, to = 212) => `<path d="M${from} ${y}H${to}" stroke="#6b8748" stroke-width="9" stroke-linecap="round" stroke-dasharray="1 7"/><path d="M${from} ${y}H${to}" stroke="#8aa565" stroke-width="6" stroke-linecap="round" stroke-dasharray="1 7" stroke-dashoffset="3"/>`;
const TEAM = (x: number, y: number) => `<g transform="translate(${x - 13} ${y - 8.500})"><path d="M0 0h26v17H0z" fill="#29599c"/><path d="M0 0l26 17M26 0L0 17" stroke="#fff" stroke-width="1.5"/></g>`;
const FOE = (x: number, y: number) => `<path d="M${x} ${y - 11}l11 11-11 11-11-11z" fill="#ae3526"/>`;

/** Measured with the rules themselves: one rifle team of six against a squad behind a hedge, a hundred metres of field between them. See "What has been measured" in src/sim/README.md. */
const TRIES: [string, number, string][] = [['Straight across the field', 0, '4 men lost'], ['After a minute of covering fire', 8, '3 men lost'], ['With a mortar on them as well', 13, '1 man lost'], ['Around the side, then in', 16, 'hardly anybody']];
const tries = (): HTMLElement => h('div.tries', null, h('p', null, 'One team against a squad behind a hedge, with a hundred metres of field between them. Out of sixteen tries they got in:'),
  h('ul', null, TRIES.map(([way, n, lost]) => h('li', null, h('span', null, way), h('span.strokes', { 'aria-hidden': 'true' }, Array.from({ length: 16 }, (_, i) => h(i < n ? 'i.on' : 'i'))), h('b.num', null, n ? `${n} times` : 'never'), h('small', null, lost)))));

/** The rules on two pages, in the words the game itself uses. */
export function manualPage(): HTMLElement {
  return h('div.manual', null,
    h('p.lead', null, 'Find them, pin them, go around them, finish it. Nearly everything below is about doing that with fewer men lost.'),
    h('div.columns', null,
      part('Fire and movement',
        figure(`${HEDGE(44, 8, 146)}${HEDGE(84, 8, 212)}${FOE(62, 26)}${TEAM(56, 102)}<path d="M57 90L61 42" stroke="#20261f" stroke-width="1.5" stroke-dasharray="2 4"/>${TEAM(128, 102)}<path d="M144 98Q186 90 184 54Q180 24 90 26" fill="none" stroke="#8f6708" stroke-width="3"/><path d="M101 19L87 26L101 33" fill="none" stroke="#8f6708" stroke-width="3"/>`, 'One team fires, the other goes around.'),
        p('Most bullets hit nobody. They keep heads down, and a man with his face in the ground neither shoots nor moves. Pin them from the front with one team, and send another to the side, where their hedge does not help them.'),
        tries(),
        p('Never cross open ground in front of a machine gun that nobody is shooting at. If you must cross, use smoke, and put it on their hedge. In the middle of the field it hides them from your own covering fire. A single machine gun has to stop for a new barrel after some two hundred rounds, and good men use those seconds. Two that cover each other never stop.')),
      part('What a man carries inside',
        p(h('b', null, 'Pinned'), ' comes from bullets and shells close by. It goes away in seconds when the fire stops.'),
        p(h('b', null, 'Nerve'), ' lasts the whole battle. It falls when friends are hit, when fire comes from the side or from behind, and when a man is alone. It rises near a good leader and in good cover. When it is gone he freezes, runs or gives up.'),
        p(h('b', null, 'Tired'), ' men aim badly and react slowly. Running and fear both use up strength.')),
      part('Bold and careful', p('Some leaders go on when others lie down, and it costs men. Some bring everybody back, but do not hurry. Most are neither. The word stands behind the name when you choose your company. Send the one across the open field, and let the other hold the hedge.')),
      part('Seeing and being seen',
        figure(`${HEDGE(74)}<circle cx="70" cy="52" r="26" fill="none" stroke="#ae3526" stroke-width="2" stroke-dasharray="2 7"/><circle cx="156" cy="52" r="15" fill="none" stroke="#ae3526" stroke-width="2" stroke-dasharray="8 5"/>${FOE(156, 52)}<text x="70" y="104" text-anchor="middle">heard</text><text x="156" y="104" text-anchor="middle">probably here</text><text x="70" y="58" text-anchor="middle" fill="#ae3526" style="font-size:17px;font-weight:700">?</text>`, 'The ring gets smaller as your men learn more.'),
        p('You rarely see who shoots at you. A dotted ring is a sound, a broken ring is a guess, a filled diamond is an enemy your men can see. You can fire at a ring without seeing anybody. Rest the pointer on a red sign to read what is known about him, and which of your teams can hit him.'),
        p('Hold ', key('L'), ' to see what can be seen from a place. A line tells how far, and what is in the way.'),
        p('Smoke from a chimney means that somebody is still at home. Americans and the Red Army hear from those people where the enemy has dug in, when they have the house and a quiet minute. To the Germans nobody has seen anything. A prisoner may talk as well, once he is behind your line.')),
      part('The colour of a path',
        figure('<path d="M14 92C52 92 58 70 84 66" fill="none" stroke="#9db58a" stroke-width="5"/><path d="M84 66C112 62 118 58 138 48" fill="none" stroke="#d8a92a" stroke-width="5"/><path d="M138 48C160 38 172 34 200 28" fill="none" stroke="#c9503a" stroke-width="5"/><text x="34" y="112">covered</text><text x="98" y="92">open</text><text x="146" y="74">seen by them</text>', 'Before you confirm, the path shows its danger.'),
        p('At its end there is a dot for every man, where he would lie: full when something solid is in front of him, a red ring when there is only grass.'),
        p('The danger is what you know, not what is true. A pale path past a hedge nobody has looked behind is a guess.')),
      part('Moving the view', p(key('W'), ' ', key('A'), ' ', key('S'), ' ', key('D'), ' or the arrows move it, the wheel brings you closer to where the pointer is, and a click on the small map takes you there. ', key('E'), ' takes you to where something has just happened.'),
        p('You can also push the ground with the middle button, or with the right one while nobody is chosen. On a touchpad you zoom by pinching. In the settings, two fingers can push the view instead of zooming. ', key('U'), ' takes everything away but the ground, and brings it back.')),
      part('Orders', h('dl.orders', null, ORDER_ROW.map((k: OrderKind) => h('div', null, h('dt', null, orderIcon(k), h('b', null, ORDERS[k].name), key(ORDERS[k].key)), h('dd', null, ORDERS[k].does)))),
        p('A right click sends them there. Keep the button down to see the way and its danger first, and let go to confirm. Pull it to choose another order around the pointer. ', key('Shift'), ' adds points on the way, and ', key('Ctrl'), ' puts an order after the one they have: move to the hedge, then hold. If a team refuses, it says why, and usually what would help.'),
        p('Now and then a team has an idea of its own: a mortar that can reach them, a covered way to the side of a tank. Rest the pointer on the slip and the map shows what is meant. Say yes with a click, or with ', key('Y'), '. Nobody minds if you do not.')),
      part('Signals', p('With an order chosen, click a signal (', key('F1'), ' to ', key('F3'), '). The teams wait. The button says who is ready and who is still on the way. When all are ready it turns yellow: click it again and they start together: smoke, covering fire and the men who cross, at the same moment.')),
      part('Command', p('Teams near their platoon leader react faster, recover faster and accept harder orders. Out of touch they use their own judgement. When nobody is left of a platoon command, a sergeant takes the platoon after a while: his sign carries a pennant.'),
        p('Three men cannot cover each other. A team that has become small can go to another one close by (', key('K'), '), up to ten men together, and brings its weapons and cartridges. They stay one team until the battle is over.')),
      part('Shells', p('Mortars and artillery need somebody who can see where the shells land, and the first ones miss. An officer can also call them by the map, on a place nobody sees. Then they may fall eighty metres off.'),
        p('Of seven men under one mortar four are hit in the open, two behind a bank, and hardly one in a foxhole. So do not rest in the field, nor with three teams in one corner. A heavy shell tears a gap into a fence, a hedge or a field stone wall, and the hole it leaves is cover.')),
      part('Mines', p('Whoever had time to dig in may have mined the gates and the tracks in front of him. Engineers find mines before the others step on them, and clear them when they rest close by and nobody shoots. A red path tells you that it leads through mines you know. It is silent about those you do not know.')),
      part('Holding ground', p('The platoon leaders suggest places before the battle. A second hedge is often better than the first: the enemy stands against the sky when you see him, and his shells fall in front of you. Let him come: who opens fire at two hundred metres is found and shelled, who waits in ambush for ninety is not seen before he shoots. Keep somebody back. Press ', key('4'), ' and time runs until something happens.')),
      part('Tanks', p('A tank sees badly and infantry sees well. Alone near hedges and houses it dies. Show the enemy the front, and hit his from the side. Rifles and machine guns do not hurt a tank, but its crew shuts the hatches, and then it sees ahead and little else: the moment to go close from the side. Earth banks stop tanks until engineers blow a way through. Men on foot can ride: choose them and right-click the tank or the half-track. They jump off when somebody shoots.')),
      part('Night, fog and snow', p('In the dark your men hear more than they see, and a flash gives away whoever fires. A flare lights the field for both sides. Fog and snowfall let you come close, and hide the other one just as well. White coats vanish on snow and shine in front of a dark wall. Ice carries men and half-tracks, but no tank. Reeds hide a standing man, and he sees as little as you do. But they rustle.')),
      part('Ammunition', p('Wild fire has a price later in the same battle. Teams start saving when they run low, share with neighbours, and take from the fallen. A mortar or a gun that runs low sends two men back for more shells when nobody shoots at it. That takes some minutes, so leave it where it stands. They can do it twice.')),
      part('Leaving', p('A beaten company that leaves in time can fight tomorrow. Fall back with smoke and a rear guard, or withdraw everyone from the menu.')),
      part('What the panels say',
        p('Along the lower edge stands the company, one tile for each team: its sign, its men and the name of its leader. A short red stroke is a man with his face in the ground, a stump is a man who has fallen. ', h('b', null, 'A red name'), ' means trouble. A red line under it means hardly any ammunition, and a yellow number that they wait for this signal.'),
        p('Press ', key('I'), ' for every man of the chosen team, ', key('J'), ' for all reports, also when you have turned off the notes on the map in the settings, and ', key('N'), ' for a larger map. On the small map blue is ours, a full red sign has been seen, and a hollow one is a guess. A ring is a place that counts, in the colour of whoever holds it, and the ring with a point in it decides the battle.')),
      part('Signs on the map', h('ul.signs', null, (['rifle', 'autoRifle', 'machineGun', 'mortar', 'antiTank', 'gun', 'engineer', 'scout', 'sniper', 'platoonHq', 'companyHq', 'medic', 'vehicle'] as const).map((k) => h('li', null, teamSymbol(k), k === 'autoRifle' ? 'Automatic rifles' : KIND_NAME[k]))))));
}
