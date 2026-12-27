import type { CampaignState } from '../../shared/index.ts';

/** Orders that stand on the area map in pencil: given, but the half-day has not ended yet. They stay when the player goes to the menu or closes the page. */
const KEY = 'contested-ground.pencil';
type Draft = { at: string; keys: string[] };
const moment = (s: CampaignState): string => `${s.player} ${s.seed} ${s.day} ${s.phase}`;
const all = (): Record<string, Draft> => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Draft>; } catch { return {}; }
};
export function keepDraft(state: CampaignState, keys: string[]): void {
  try { localStorage.setItem(KEY, JSON.stringify({ ...all(), [state.def]: { at: moment(state), keys } })); } catch { /* Then they are given again. */ }
}
/** Null when nothing has been written down for this half-day. */
export function draftOf(state: CampaignState): string[] | null {
  const d = all()[state.def];
  return d?.at === moment(state) && Array.isArray(d.keys) ? d.keys : null;
}
