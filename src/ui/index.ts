import type { UiModule } from '../shared/index.ts';
import { TICKS_PER_SECOND } from '../shared/index.ts';
import { ai } from '../ai/index.ts';
import { mapgen } from '../mapgen/index.ts';
import { render } from '../render/index.ts';
import { quickSetup, sim } from '../sim/index.ts';
import { createRng } from '../shared/index.ts';

/**
 * PLACEHOLDER so that the game runs from day one. Area E replaces every screen. Keep startApp.
 * Address options used by scripts/shot.ts and by every session: ?map=<id>&view=<name>&seed=1&ticks=600&still
 */
export const ui: UiModule = {
  async startApp(root) {
    const query = new URLSearchParams(location.search);
    const map = await mapgen.loadMap(query.get('map') ?? 'testfield');
    const seed = Number(query.get('seed') ?? 1);
    const setup = quickSetup(map, seed);
    const battle = sim.createBattle(setup);
    const enemy = ai.createCommander('axis', setup, createRng(seed + 1));
    const helper = ai.createCommander('allied', setup, createRng(seed + 2));
    const canvas = document.createElement('canvas');
    canvas.className = 'battlefield';
    const line = document.createElement('div');
    line.className = 'readout';
    root.replaceChildren(canvas, line);
    const scene = await render.createBattleScene(canvas, map, (query.get('quality') as 'low' | 'medium' | 'high' | null) ?? 'medium');
    const view = map.views.find((v) => v.name === query.get('view')) ?? map.views[1] ?? map.views[0];
    if (view) Object.assign(scene.camera, { centre: { ...view.at }, width: view.width });

    const tick = () => {
      if (battle.tick % TICKS_PER_SECOND === 0) {
        for (const o of enemy.think(battle.view('axis'))) battle.order('axis', o);
        for (const o of helper.think(battle.view('allied'))) battle.order('allied', o);
      }
      battle.step();
    };
    for (let i = 0; i < Number(query.get('ticks') ?? 0); i++) tick();

    let speed = query.has('still') ? 0 : 1;
    let owed = 0;
    let last = performance.now();
    window.addEventListener('resize', () => scene.resize());
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') speed = speed ? 0 : 1;
      if (e.key >= '1' && e.key <= '3') speed = [1, 2, 4][Number(e.key) - 1]!;
    });
    canvas.addEventListener('wheel', (e) => {
      scene.camera.width = Math.min(Math.max(scene.camera.width * (1 + Math.sign(e.deltaY) * 0.12), 60), map.width * 1.4);
    }, { passive: true });
    canvas.addEventListener('pointermove', (e) => {
      if (!e.buttons) return;
      const perPixel = scene.camera.width / canvas.clientWidth;
      scene.camera.centre.x -= e.movementX * perPixel;
      scene.camera.centre.y += e.movementY * perPixel;
    });
    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      owed += dt * speed * TICKS_PER_SECOND;
      while (owed >= 1) {
        tick();
        owed--;
      }
      scene.play(battle.events('allied'));
      scene.draw(battle.view('allied'), speed ? owed : 1, dt);
      const s = scene.stats();
      const end = battle.result();
      line.textContent = `${map.name}  ${Math.floor(battle.tick / 600)}:${String(Math.floor(battle.tick / 10) % 60).padStart(2, '0')}  ` +
        `${speed ? `${speed}x` : 'Paused'}  ${Math.round(s.fps)} fps  ${s.drawCalls} draws${end ? `  ${end.summary}` : ''}`;
      document.body.dataset['ready'] = 'yes';
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  },
};
