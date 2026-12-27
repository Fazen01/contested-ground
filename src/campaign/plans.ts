import { UKRAINE_PLANS } from './korsun.ts';
import type { CampaignPlan } from './plan.ts';
import { NORMANDY_PLANS } from './saintlo.ts';

/** Every campaign, in the order in which the menu shows them. */
export const PLANS: Record<string, CampaignPlan> = Object.fromEntries([...NORMANDY_PLANS, ...UKRAINE_PLANS].map((p) => [p.def.id, p]));
export const planOf = (id: string): CampaignPlan => {
  const p = PLANS[id];
  if (!p) throw new Error(`Unknown campaign: ${id}`);
  return p;
};
