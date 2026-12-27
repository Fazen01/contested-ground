import type { BattleMap, SoldierRecord, TeamRecord, TeamStage } from '../../shared/index.ts';
import { render } from '../../render/index.ts';
import { settings } from '../game/settings.ts';
import { h, letGo } from './dom.ts';

/**
 * The photograph on a man's page. It is taken once, on the ground of the army screen (`TeamStage`), alone and from close by, and printed in grey with a white
 * border. One studio serves everybody and closes when nobody has asked for a while, because it needs memory on the graphics card.
 */

/**
 * The first time the graphics card has to learn how to draw a man. Browsers do that beside the page, and the photograph comes a little later. Where they cannot, which is hardly anywhere with a real
 * graphics card, the whole page would stand still for it, so nobody is photographed. (`takePhotos` = do it all the same, for taking pictures on a machine without one.)
 */
let beside: boolean | undefined;
function quietly(): boolean {
  if (beside === undefined) {
    const probe = document.createElement('canvas');
    beside = Boolean(probe.getContext('webgl2')?.getExtension('KHR_parallel_shader_compile')) || 'takePhotos' in globalThis;
    letGo(probe);
  }
  return beside;
}
/** Whether there will be a photograph at all, for pages that keep a place for it only then. */
export const hasCamera = (): boolean => settings.quality !== 'low' && !tooSlow && quietly();
const taken = new Map<string, HTMLCanvasElement>();
let studio: { stage: TeamStage; canvas: HTMLCanvasElement; close: ReturnType<typeof setTimeout> } | null = null;
let last: Promise<unknown> = Promise.resolve();
/** One photograph took so long that the others are not worth it on this computer. */
let tooSlow = false;
const [WIDE, HIGH] = [660, 860];

const nextFrame = (): Promise<void> => new Promise((r) => { requestAnimationFrame(() => r()); });
async function open(): Promise<NonNullable<typeof studio>> {
  if (studio) { clearTimeout(studio.close); return studio; }
  const canvas = h<HTMLCanvasElement>('canvas.studio', { 'aria-hidden': 'true' });
  canvas.style.cssText = `position:fixed;left:-3000px;top:0;width:${WIDE}px;height:${HIGH}px;pointer-events:none`;
  document.body.append(canvas);
  try {
    return (studio = { stage: await render.createTeamStage(canvas), canvas, close: setTimeout(() => undefined, 0) });
  } catch (e) {
    canvas.remove();
    throw e;
  }
}
function closeLater(wait: number): void {
  if (!studio) return;
  clearTimeout(studio.close);
  studio.close = setTimeout(() => {
    studio?.stage.dispose();
    if (studio) { letGo(studio.canvas); studio.canvas.remove(); }
    studio = null;
  }, wait);
}

/** null = no picture on this computer (little detail), or the camera has failed. Then the page keeps its drawing. */
export function photograph(man: SoldierRecord, team: TeamRecord, season: BattleMap['season']): Promise<HTMLCanvasElement | null> {
  const key = `${man.id} ${man.name} ${season}`;
  const old = taken.get(key);
  if (old) return Promise.resolve(old);
  if (!hasCamera()) return Promise.resolve(null);
  const job = last.then(async () => {
    const again = taken.get(key);
    if (again || tooSlow) return again ?? null;
    const began = performance.now();
    const { stage, canvas } = await open();
    try {
      // The dead are photographed as they were.
      stage.show({ ...team, id: `photo-${key}`, soldiers: [{ ...man, health: 'fit' }] }, season);
      // The first time the graphics card has to learn how to draw him, and nothing is drawn until it can.
      while (!(canvas.dataset['ready'] && stage.toScreen?.(man.id)) && performance.now() - began < 90000) await nextFrame();
      stage.mark?.(man.id);
      const from = performance.now();
      // The camera glides to him, and the ground needs a few pictures to be painted.
      for (let i = 0; i < 400 && (i < 14 || performance.now() - from < 900); i++) await nextFrame();
      const head = stage.toScreen?.(man.id);
      if (!head) return null;
      const print = develop(canvas, head);
      taken.set(key, print);
      tooSlow = performance.now() - from > 9000;
      if (taken.size > 60) taken.delete(taken.keys().next().value!);
      return print;
    } finally { closeLater(tooSlow ? 0 : 7000); }
  }).catch((e: unknown) => { console.error(e); return null; });
  last = job;
  return job;
}

/** Head and shoulders, in the greys of an old print, darker towards the edges and with a little grain. Must run in the frame in which the picture was drawn. */
function develop(canvas: HTMLCanvasElement, head: { x: number; y: number }): HTMLCanvasElement {
  const [w, hgt] = [330, 420];
  const out = document.createElement('canvas');
  out.width = w;
  out.height = hgt;
  const ctx = out.getContext('2d')!;
  const k = canvas.width / canvas.clientWidth;
  const cut = { w: WIDE * 0.42, h: WIDE * 0.42 * (hgt / w) };
  ctx.filter = 'grayscale(1) brightness(1.24) contrast(1.04) sepia(.16)';
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, (head.x - cut.w / 2) * k, Math.max(0, head.y + cut.h * 0.1) * k, cut.w * k, cut.h * k, 0, 0, w, hgt);
  ctx.filter = 'none';
  const edge = ctx.createRadialGradient(w / 2, hgt * 0.42, w * 0.34, w / 2, hgt * 0.48, w * 0.86);
  edge.addColorStop(0, 'rgb(20 18 14 / 0)');
  edge.addColorStop(1, 'rgb(20 18 14 / .5)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, w, hgt);
  const image = ctx.getImageData(0, 0, w, hgt);
  for (let i = 0, n = 7; i < image.data.length; i += 4) {
    n = (n * 1103515245 + 12345) & 0x7fffffff;
    const grain = ((n >> 16) % 15) - 7;
    for (let c = 0; c < 3; c++) image.data[i + c] = image.data[i + c]! + grain;
  }
  ctx.putImageData(image, 0, 0);
  return out;
}
