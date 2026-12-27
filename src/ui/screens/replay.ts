import type { BattleEvent, Vec2 } from '../../shared/index.ts';
import { clamp } from '../../shared/index.ts';
import { audio } from '../../audio/index.ts';
import { render } from '../../render/index.ts';
import type { Screen } from '../app.ts';
import { Marks } from '../battle/marks.ts';
import { everyFrame, h, letGo, setText, wheelTurn } from '../parts/dom.ts';
import { icon } from '../parts/icons.ts';
import type { BattleRun } from '../game/run.ts';
import { settings } from '../game/settings.ts';
import { clock } from '../game/words.ts';
import { nationOn } from '../game/places.ts';
import { settle } from '../battle/settle.ts';
import './replay.css';

export interface Moment { tick: number; at: Vec2; title: string; text: string }

/** One moment of the battle again, on the ground, with both sides visible. It runs from a little before to a little after. */
export async function replayScreen(run: BattleRun, m: Moment, back: () => void): Promise<Screen> {
  const canvas = h<HTMLCanvasElement>('canvas.battlefield');
  const top = h<HTMLCanvasElement>('canvas.marks');
  const time = h('b.num');
  const play = h('button.icon-btn', { type: 'button', 'aria-label': 'Play' });
  const el = h('main.screen.replay', { style: 'visibility:hidden' }, canvas, top,
    h('header.slate', null, h('span.head', null, m.title), h('span', null, m.text), time, play, h('button.btn', { type: 'button', onclick: () => { audio.ui('page'); back(); } }, 'Back to the report')));
  document.body.append(el);
  const { map, startHour } = run.plan.setup;
  audio.between(nationOn(map.id, 'allied'), nationOn(map.id, 'axis'));
  const scene = await render.createBattleScene(canvas, map, settings.quality);
  const marks = new Marks(top, scene, map);
  const base = run.view();
  const from = Math.max(0, m.tick - 90);
  const to = Math.min(run.recorder.length, m.tick + 170);
  let at = from;
  // It waits for its first frames, or the moment would be over before one sees it.
  let playing = false;
  const camera = { centre: { ...m.at }, width: 105 };
  Object.assign(scene.camera, { centre: { ...m.at }, width: 150, tilt: 24 });
  const events = run.recorder.events;
  let next = events.findIndex((e) => e.tick >= from);
  if (next < 0) next = events.length;
  const show = () => { play.replaceChildren(icon(playing ? 'pause' : at >= to ? 'replay' : 'play')); };
  play.addEventListener('click', () => {
    if (!playing && at >= to) { at = from; next = Math.max(0, events.findIndex((e) => e.tick >= from)); }
    playing = !playing;
    show();
  });
  show();
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); camera.width = clamp(camera.width * Math.exp(wheelTurn(e) * 0.0014), 60, 420); }, { passive: false });
  canvas.addEventListener('pointermove', (e) => {
    if (!e.buttons) return;
    const per = scene.camera.width / canvas.clientWidth;
    camera.centre.x = clamp(camera.centre.x - e.movementX * per, 0, map.width);
    camera.centre.y = clamp(camera.centre.y + e.movementY * per, 0, map.height);
  });
  const resize = () => { scene.resize(); marks.resize(); };
  const key = (e: KeyboardEvent) => { if (e.code === 'Escape') back(); else if (e.code === 'Space') { e.preventDefault(); play.click(); } };
  window.addEventListener('resize', resize);
  window.addEventListener('keydown', key);
  let heard = 0;
  const stop = everyFrame((dt) => {
    if (playing) {
      at = Math.min(to, at + dt * 10);
      const now: BattleEvent[] = [];
      while (next < events.length && events[next]!.tick <= at) now.push(events[next++]!);
      if (now.length) { scene.play(now); audio.play(now, { at: camera.centre, width: camera.width }); }
      if (at >= to) { playing = false; show(); }
    }
    const f = 1 - Math.exp(-dt * 6);
    scene.camera.centre.x += (camera.centre.x - scene.camera.centre.x) * f;
    scene.camera.centre.y += (camera.centre.y - scene.camera.centre.y) * f;
    scene.camera.width += (camera.width - scene.camera.width) * f;
    const view = run.recorder.at(at, base);
    scene.blood = settings.blood;
    scene.draw(view, 1, dt);
    marks.draw({ view, selected: new Set(), hover: null, preview: null, sight: null, names: false, quiet: true, zones: [] });
    if ((heard += dt) > 0.25) { heard = 0; audio.follow(view, { at: camera.centre, width: camera.width }, !playing); setText(time, clock(startHour + at / 36000)); }
  });
  await settle();
  playing = true;
  show();
  el.style.visibility = '';
  return { el, mood: null, dispose: () => { stop(); audio.leave(); window.removeEventListener('resize', resize); window.removeEventListener('keydown', key); scene.dispose(); letGo(canvas); el.remove(); } };
}
