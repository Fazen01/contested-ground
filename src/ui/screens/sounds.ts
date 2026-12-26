import { SOUNDS, audio, filesFor } from '../../audio/index.ts';
import type { Screen } from '../app.ts';
import { h } from '../parts/dom.ts';
import './sounds.css';

/** ?sounds: hear every sound, and see which ones are real files and which are still temporary. */
export function soundsScreen(): Screen {
  const groups = [...new Set(SOUNDS.map((s) => s.group))];
  const real = SOUNDS.filter((s) => filesFor(s.name).length).length;
  const el = h('main.screen.table.sound-page.scroll', null,
    h('header', null, h('h1.map-title', null, 'Sounds'), h('p.quiet', null, `${real} of ${SOUNDS.length} have real files. The others are temporary. Files go in public/sounds, described in docs/SOUNDS.md.`)),
    groups.map((g) => h('section.paper', null, h('h2.head', null, g), SOUNDS.filter((s) => s.group === g).map((s) => {
      const n = filesFor(s.name).length;
      return h('button.sound', { type: 'button', onclick: () => audio.test(s.name) },
        h('b', null, s.name), h('span', null, s.like), h('span.num', null, n ? `${n} of ${s.variants} files` : 'temporary'), h('span', null, s.first === 1 ? 'first' : ''));
    }))));
  return { el };
}
