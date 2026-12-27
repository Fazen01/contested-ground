import { campaign } from '../../campaign/index.ts';
import { mapgen } from '../../mapgen/index.ts';
import { drawArea, drawFront, frontLines, loadArea, regionGrid } from '../area/areaSheet.ts';
import type { SaveHead } from '../game/saves.ts';
import { h } from '../parts/dom.ts';
import { drawSheet } from '../parts/sheet.ts';

/** One after the other: every map has to be built before it can be drawn. */
let queue: Promise<unknown> = Promise.resolve();

/** A piece of the map a saved game stands on: the battlefield, or the front line of a campaign as it was. */
export function savePicture(s: SaveHead): HTMLElement {
  const box = h('div.save-picture');
  queue = queue.then(async () => {
    if (!box.isConnected) return;
    const { map, area } = s.where;
    const wide = Math.round(box.clientWidth * Math.min(devicePixelRatio || 1, 2));
    if (!wide) return;
    if (map) {
      const m = await mapgen.loadMap(map);
      // The middle of the ground, close enough to know it again.
      const sheet = drawSheet(m, { ppm: (wide * 1.5) / m.width, names: false, grid: false });
      // The sheet is kept and handed out again, and one picture cannot hang in two places.
      const copy = h<HTMLCanvasElement>('canvas', { width: sheet.width, height: sheet.height });
      copy.getContext('2d')!.drawImage(sheet, 0, 0);
      box.append(copy);
    } else if (area) {
      const def = campaign.campaigns[area.def];
      if (!def) return;
      const size = Math.round(wide * 1.6);
      const picture = drawArea(def, await loadArea(def), size, size / 60);
      const at = (p: { x: number; y: number }) => ({ x: (p.x / 1000) * size, y: ((1000 - p.y) / 1000) * size });
      drawFront(picture.getContext('2d')!, frontLines(def, regionGrid(def), area.holders).map((l) => l.map(at)), area.player, 1);
      box.append(picture);
    }
  }).catch(() => undefined);
  return box;
}
