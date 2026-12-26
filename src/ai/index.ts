import type { AiModule } from '../shared/index.ts';
import { Officer, deploy } from './commander.ts';
import { STYLES } from './styles.ts';

/** The enemy commander. It only ever gets a SideView, so it cannot know more than the player would in its place. */
export const ai: AiModule = {
  createCommander: (side, setup, rng, style) => new Officer(side, setup, rng, style),
  deploy,
};

/** For choosing an opponent. The id is the `style` argument of createCommander and deploy. */
export const commanderStyles = Object.values(STYLES).map(({ id, name, words }) => ({ id, name, words }));
