import type { CampaignModule } from '../shared/index.ts';

/** PLACEHOLDER. Area D builds the campaign here. Keep the export. */
const notYet = (): never => {
  throw new Error('The campaign is not built yet');
};
export const campaign: CampaignModule = { campaigns: {}, start: notYet, allowed: () => [], advance: notYet, finish: notYet };
