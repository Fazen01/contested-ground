import type { Quality } from '../../shared/index.ts';
import { audio } from '../../audio/index.ts';
import { choice, h, slider } from '../parts/dom.ts';
import { canFill, fill, isFull } from '../parts/fullscreen.ts';
import { saveSettings, settings } from '../game/settings.ts';
import './paper.css';

const yesNo = (value: boolean, set: (v: boolean) => void) => choice([{ id: 'y', label: 'Yes' }, { id: 'n', label: 'No' }], value ? 'y' : 'n', (v) => { set(v === 'y'); saveSettings(); audio.ui('click'); });
const line = (label: string, control: HTMLElement, note?: string) => h('div.setting', null, h('span', null, label, note ? h('small.quiet', null, note) : null), control);

/** All settings on one page. The same page is used from the menu and in the middle of a battle. */
export function settingsPage(inBattle: boolean): HTMLElement {
  const volumes: [keyof typeof settings.volume, string][] = [['master', 'All sound'], ['battle', 'Weapons'], ['voices', 'Voices'], ['ambient', 'Wind and birds'], ['ui', 'Paper and pencil']];
  return h('div.settings', null,
    h('section', null, h('h3', null, 'While you play'),
      line('Slow down when something important happens', yesNo(settings.slowDown, (v) => { settings.slowDown = v; })),
      line('Pause at the first sight of the enemy', yesNo(settings.pauseOnContact, (v) => { settings.pauseOnContact = v; })),
      line('Notes for new players', yesNo(settings.advice, (v) => { settings.advice = v; settings.told = []; }), 'A word from the sergeant or the staff when something is new. Each comes once, and Yes brings them all back'),
      line('Notes that pop up on the map', choice<'all' | 'asked' | 'none'>([{ id: 'all', label: 'All' }, { id: 'asked', label: 'Only questions' }, { id: 'none', label: 'None' }], settings.notes, (v) => { settings.notes = v; saveSettings(); audio.ui('click'); }), 'What your men report in a battle. The list of reports (J) always has everything'),
      line('Names of teams on the map', yesNo(settings.names, (v) => { settings.names = v; })),
      line('Move the view at the edge of the screen', yesNo(settings.edgeScroll, (v) => { settings.edgeScroll = v; })),
      line('Two fingers on a touchpad', choice<'zoom' | 'move'>([{ id: 'zoom', label: 'Zoom' }, { id: 'move', label: 'Move the view' }], settings.fingers, (v) => { settings.fingers = v; saveSettings(); audio.ui('click'); }), 'Pinching always zooms. With a mouse, leave it at Zoom')),
    h('section', null, h('h3', null, 'Picture'),
      line('Detail', choice<Quality>([{ id: 'low', label: 'Low' }, { id: 'medium', label: 'Medium' }, { id: 'high', label: 'High' }], settings.quality, (v) => { settings.quality = v; saveSettings(); audio.ui('click'); }), inBattle ? 'Changes when you go back to the battle' : 'Medium is made for a new laptop, high for a gaming card. If the picture stays slow, the game offers less by itself'),
      line('Blood', yesNo(settings.blood, (v) => { settings.blood = v; }), 'Dark stains where men were hit'),
      canFill() ? line('Fill the whole screen', choice([{ id: 'y', label: 'Yes' }, { id: 'n', label: 'No' }], isFull() ? 'y' : 'n', (v) => { audio.ui('click'); void fill(v === 'y'); }), 'The best way to play. The browser and its keys stay out of the way') : null,
      line('Show the speed of the picture', yesNo(settings.fps, (v) => { settings.fps = v; })),
      line('Size of text and panels', choice([{ id: 0.88, label: 'Small' }, { id: 1, label: 'Normal' }, { id: 1.12, label: 'Large' }, { id: 1.25, label: 'Larger' }], settings.scale, (v) => { settings.scale = v; saveSettings(); audio.ui('click'); window.dispatchEvent(new Event('resize')); }))),
    h('section', null, h('h3', null, 'Sound'),
      volumes.map(([id, label]) => line(label, slider(settings.volume[id], (v) => { settings.volume[id] = v; audio.setVolume(id, v); saveSettings(); if (id === 'ui') audio.ui('click'); }, 0, 1, 0.01, label))), import.meta.env.DEV && !inBattle ? line('Your own recordings', h('button.btn', { type: 'button', onclick: () => location.assign('?sounds') }, 'The sound bench'), 'Hear every sound of the game, and put your own in its place') : null));
}
