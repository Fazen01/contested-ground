import { audio } from '../../audio/index.ts';
import { h } from '../parts/dom.ts';
import { exportSave, importSave, isAuto, listSaves, readSave, removeSave } from '../game/saves.ts';
import type { Save } from '../game/saves.ts';
import { savePicture } from './savePicture.ts';
import './paper.css';

const when = (t: number): string => new Date(t).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

/** Saved games: go on, keep as a file, bring in a file, throw away. */
export function savesPage(load: (save: Save) => void): HTMLElement {
  const list = h('div.saves');
  const word = h('p.word', { role: 'status' });
  const draw = async () => {
    try {
      const all = await listSaves();
      list.replaceChildren(...(all.length ? all.map((s) => {
        const act = (run: (save: Save) => void) => async () => { const full = await readSave(s.id); if (full) run(full); };
        const gone = h('button.link', { type: 'button', onclick: () => {
          if (gone.textContent === 'Throw away') { gone.textContent = 'Sure?'; setTimeout(() => { gone.textContent = 'Throw away'; }, 2500); return; }
          void removeSave(s.id).then(draw);
        } }, 'Throw away');
        return h('div.save', null, savePicture(s), h('div', null, h('b', null, s.name), h('span.quiet', null, `${s.about}. ${when(s.when)}${isAuto(s.id) ? '. Kept by itself' : ''}`)),
          h('div.act', null, isAuto(s.id) ? null : gone, h('button.link', { type: 'button', onclick: act(exportSave) }, 'Keep as a file'), h('button.btn.main', { type: 'button', onclick: act((full) => { audio.ui('page'); load(full); }) }, 'Continue')));
      }) : [h('p.quiet', null, 'Nothing saved yet. The game keeps your last battle by itself while you play.')]));
    } catch (e) {
      list.replaceChildren(h('p', null, e instanceof Error ? e.message : String(e)));
    }
  };
  const pick = h<HTMLInputElement>('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => {
    const f = pick.files?.[0];
    pick.value = '';
    if (!f) return;
    try { const s = await importSave(f); word.textContent = `Brought in: ${s.name}`; audio.ui('confirm'); await draw(); } catch (e) { word.textContent = e instanceof Error ? e.message : String(e); audio.ui('refuse'); }
  } });
  void draw();
  return h('div.saves-page', null, list, h('div.bring', null, h('button.btn', { type: 'button', onclick: () => pick.click() }, 'Bring in a file'), word, pick));
}

/** A single sheet of paper on the table, for settings, saved games and credits. */
export function paperPage(title: string, body: HTMLElement, back: () => void): HTMLElement {
  return h('main.screen.table.page-screen.scroll', null, h('article.page.paper', null, h('header', null, h('h1.map-title', null, title), h('button.btn', { type: 'button', 'data-back': '', tip: 'Esc', onclick: () => { audio.ui('page'); back(); } }, 'Back')), body));
}
