import type { Quality, UiModule } from '../shared/index.ts';
import { mapgen } from '../mapgen/index.ts';
import { quickSetup } from '../sim/index.ts';
import type { Screen } from './app.ts';
import { battleScreen } from './battle/screen.ts';
import { hideTip } from './parts/dom.ts';
import { installTextures } from './parts/textures.ts';
import { applySettings } from './game/settings.ts';

/**
 * Address options used by scripts/shot.ts and by every session:
 * ?map=<id>&view=<name>&seed=1&ticks=600&still   a computer battle without panels, for judging the look
 * &hud                                           the same with the player's interface
 */
export const ui: UiModule = {
  async startApp(root) {
    const query = new URLSearchParams(location.search);
    installTextures();
    applySettings();
    await Promise.all(['400 16px Overpass', '700 16px Overpass', "400 16px 'Old Standard'", "italic 400 16px 'Old Standard'", '400 16px Hand'].map((f) => document.fonts.load(f))).catch(() => undefined);
    let now: Screen | null = null;
    const go = (next: Screen) => {
      hideTip();
      now?.dispose?.();
      root.replaceChildren(next.el);
      now = next;
    };
    const id = query.get('map') ?? 'testfield';
    const map = await mapgen.loadMap(id);
    const setup = quickSetup(map, Number(query.get('seed') ?? 1));
    const auto = query.has('map') && !query.has('play');
    const screen = await battleScreen({
      setup, player: 'allied', title: map.name,
      briefing: { ground: 'A lane, two hedges and one farm.', goal: 'Take the farm before half past six.', enemy: 'About a platoon, dug in around the farm.' },
    }, {
      auto, still: query.has('still'), view: query.get('view') ?? undefined, quality: (query.get('quality') as Quality | null) ?? undefined!,
      ...(query.has('ticks') && { ticks: Number(query.get('ticks')) }), leave: () => location.reload(), over: () => location.reload(),
    });
    if (auto && !query.has('hud')) screen.el.classList.add('bare');
    go(screen);
  },
};
