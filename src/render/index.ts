import type { RenderModule } from '../shared/index.ts';
import { createBattleScene } from './scene.ts';
import { createTeamStage } from './stage.ts';

/** Everything the player sees of the battle, and the team on the army screen (stage.ts). World to Three.js: (x, h, -y). Start reading in scene.ts. */
export const render: RenderModule = {
  createBattleScene,
  createTeamStage,
};
