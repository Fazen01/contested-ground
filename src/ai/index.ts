import type { AiModule } from '../shared/index.ts';
import { Officer, deploy } from './commander.ts';

/** The enemy commander. It only ever gets a SideView, so it cannot know more than the player would in its place. */
export const ai: AiModule = {
  createCommander: (side, setup, rng, style) => new Officer(side, setup, rng, style),
  deploy,
};
