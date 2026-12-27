import type { CampaignModule, CampaignOrder, CampaignState, Side } from '../shared/index.ts';
import { legal, other, refuse, supplyLine } from './board.ts';
import { plan } from './opponent.ts';
import { PLANS } from './plans.ts';
import { settle } from './settle.ts';
import { advance, board, finish, loadMaps, start } from './turn.ts';

/**
 * The map of the whole area. One phase: `allowed` lists what the player may order, `advance` moves both sides at the same time and
 * returns the battles, `finish` puts each battle back. After the last one the clock moves on. Call `loadCampaign` once before.
 */
export const campaign: CampaignModule = {
  campaigns: Object.fromEntries(Object.values(PLANS).map((p) => [p.def.id, p.def])),
  start,
  allowed: (state, side) => [
    ...legal(board(state), side),
    ...state.support[side].filter((a) => a.missions > 0).flatMap((a) => state.groups.filter((g) => g.side === side).flatMap((g) => near(state, g.region)).filter((r, i, l) => l.indexOf(r) === i)
      .map((region): CampaignOrder => ({ type: 'assignSupport', asset: a.id, region }))),
  ],
  explain: (state, order) => refuse(board(state), state.player, order, state.support[state.player].filter((a) => a.missions > 0).map((a) => a.id)),
  plan,
  settle,
  supplyLine: (state, group) => {
    const g = state.groups.find((x) => x.id === group);
    return g ? supplyLine(board(state), g) : null;
  },
  advance: (state, orders) => {
    const foe = other(state.player);
    return advance(state, { [state.player]: orders, [foe]: plan(state, foe) } as Record<Side, CampaignOrder[]>);
  },
  finish,
};

export { minutesFor } from './field.ts';
/** The names of the medals by id, and what each is for. */
export { MEDALS } from './honours.ts';
/** Loads the battle maps of a campaign. Needed before `advance`, also after loading a saved game. */
export const loadCampaign = loadMaps;
/** Both sides by the computer, for tests and balance. */
export const advanceBoth = (state: CampaignState): ReturnType<typeof advance> => advance(state, { allied: plan(state, 'allied'), axis: plan(state, 'axis') });
/** For a campaign about a way out: the two ends of the chain of places, and how many phases it must stay open. */
export const corridorOf = (def: string): { from: string; to: string; phases: number } | undefined => PLANS[def]!.corridor;
export const goalsOf = (def: string): { regions: string[]; text: Record<Side, string> } => ({ regions: PLANS[def]!.goals, text: PLANS[def]!.goalText });

function near(state: CampaignState, region: string): string[] {
  const def = PLANS[state.def]!.def;
  return [region, ...def.roads.flatMap((r) => (r.a === region ? [r.b] : r.b === region ? [r.a] : []))].filter((id) => !def.regions.find((r) => r.id === id)?.base);
}
