import type { RenderModule } from '../shared/index.ts';
import { createBattleScene } from './scene.ts';

/** Everything the player sees of the battle. World to Three.js: (x, h, -y). Start reading in scene.ts. */
export const render: RenderModule = {
  createBattleScene,
  async createTeamStage() {
    return { show() {}, showWeapon() {}, pick: () => null, dispose() {} };
  },
};
