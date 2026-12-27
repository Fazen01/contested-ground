import type { CampaignState, Side, SoldierRecord } from '../../shared/index.ts';
import { campaign } from '../../campaign/index.ts';
import { other } from '../game/words.ts';

type Holders = Record<string, Side | 'none'>;
interface Fight { region: string; name: string; word: string; tone: 'good' | 'bad' | 'even'; text: string; ours: number; theirs: number }
export interface DayStory { day: number; before: Holders; after: Holders; fights: Fight[] }

/** The campaign told again, day by day, from the battles that were fought. What changed hands without a fight shows on the last day. */
export function tellAgain(state: CampaignState, start: Holders): DayStory[] {
  const def = campaign.campaigns[state.def]!;
  const me = state.player;
  const last = Math.max(1, Math.min(def.days, state.day), ...state.battles.map((b) => b.day));
  let now = { ...start };
  return Array.from({ length: last }, (_, i) => {
    const day = i + 1;
    const before = now;
    now = { ...now };
    const fights = state.battles.filter((b) => b.day === day).map(({ region, result }): Fight => {
      const had = now[region];
      if (result.winner !== 'none') now[region] = result.winner;
      const ours = result.winner === me;
      const lost = (s: Side) => result.losses[s].dead + result.losses[s].wounded + result.losses[s].captured;
      return {
        region, name: def.regions.find((r) => r.id === region)?.name ?? region, text: result.summary, ours: lost(me), theirs: lost(other(me)),
        word: result.winner === 'none' ? 'undecided' : ours ? (had === me ? 'held' : 'taken') : had === me ? 'lost' : 'not taken', tone: result.winner === 'none' ? 'even' : ours ? 'good' : 'bad',
      };
    });
    if (day === last) now = { ...now, ...state.holders };
    return { day, before, after: now, fights };
  });
}
/** Those whose books have most in them, one line of their story each. */
export function remembered(state: CampaignState): { man: SoldierRecord; group: string; where: 'here' | 'hospital' }[] {
  const all = [
    ...state.groups.filter((g) => g.side === state.player).flatMap((g) => g.teams.flatMap((t) => t.soldiers.map((man) => ({ man, group: g.name, where: 'here' as const })))),
    ...(state.hospital ?? []).flatMap((x) => { const g = state.groups.find((q) => q.id === x.group); return g?.side === state.player ? [{ man: x.soldier, group: g.name, where: 'hospital' as const }] : []; }),
  ];
  // What he was given for being hurt says how lucky he was, not what he did.
  const brave = (m: SoldierRecord) => (m.medals ?? []).filter((x) => x.id !== 'purpleHeart' && x.id !== 'woundBadge' && x.day !== '0').length;
  const worth = (m: SoldierRecord) => brave(m) * 20 + (m.deeds?.length ?? 0) * 6 + new Set(m.history.map((e) => e.text)).size * 3 + m.battles;
  return all.filter((x) => x.man.history.length > 1).sort((a, b) => worth(b.man) - worth(a.man) || a.man.id.localeCompare(b.man.id)).slice(0, 5);
}
