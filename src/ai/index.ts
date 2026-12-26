import type { AiModule, Order } from '../shared/index.ts';

/** PLACEHOLDER. Area D replaces this with a commander that plans (docs/REALISM.md). Keep the export. */
export const ai: AiModule = {
  createCommander(side, setup) {
    const goal = [...setup.map.places].sort((a, b) => b.value - a.value)[0];
    const attacking = setup.attacker === side;
    let sent = false;
    return {
      think(view): Order[] {
        if (sent || !attacking || !goal) return [];
        sent = true;
        return view.own.map((t, i) => ({
          type: 'team', teams: [t.id], order: 'move', path: [{ x: goal.at.x + (i - 1.5) * 14, y: goal.at.y - 12 }],
        }));
      },
      explain: () => ({ intent: attacking ? 'Take the farm' : 'Hold', plan: [], beliefs: [] }),
    };
  },
};
