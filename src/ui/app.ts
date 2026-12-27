import type { Mood } from '../audio/index.ts';

export interface Screen {
  el: HTMLElement;
  dispose?: () => void;
  /** What one hears behind the screen. Left out = an early summer morning. null = the screen makes its own sound. */
  mood?: Mood | null;
}
