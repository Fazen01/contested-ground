import { expect, it } from 'vitest';
import type { Order, OrderKind } from '../../src/shared/index.ts';
import { createRng } from '../../src/shared/index.ts';
import { duel, run, sure } from './duel.ts';
import { bocage, field, house, line } from './ground.ts';

/** A player who has no idea: hundreds of senseless orders. Nothing may break, and nobody may end up in an impossible state. */
const KINDS: OrderKind[] = ['move', 'fast', 'sneak', 'advance', 'fire', 'smoke', 'hold', 'ambush', 'assault', 'fallBack', 'cancel'];

it('random orders never break a battle', () => {
  for (const seed of [1, 2, 3]) {
    const r = createRng(seed * 31);
    const map = field({
      lines: [bocage('h', 200, 0, 300, [{ from: 40, to: 45, kind: 'gate' }]), bocage('g', 100, 0, 300, [{ from: 200, to: 205, kind: 'gate' }]), line('w', 'stoneWall', [{ x: 150, y: 100 }, { x: 150, y: 200 }], 0.5, 1.2)],
      buildings: [house('b', 180, 140), house('c', 90, 215)], hill: (x) => x / 40,
    });
    const { battle, b } = duel(map, seed,
      [['usPlatoonHq', { x: 60, y: 40 }], ['usRifle', { x: 80, y: 60 }], ['usBar', { x: 120, y: 60 }], ['usEngineer', { x: 200, y: 60 }], ['usMortar60', { x: 100, y: 20 }], ['usSherman', { x: 180, y: 50 }], ['usHalftrack', { x: 220, y: 40 }], ['usSniper', { x: 20, y: 60 }]],
      [['dePlatoonHq', { x: 200, y: 260 }], ['deGrenadier', { x: 150, y: 240 }], ['deRifle', { x: 95, y: 220 }], ['dePak40', { x: 240, y: 230 }], ['deStug3', { x: 40, y: 250 }], ['deHmg', { x: 185, y: 145 }], ['deSdkfz251', { x: 270, y: 260 }]],
      {
        startHour: seed % 2 ? 1 : 11, digIn: 0.6,
        support: [{ id: 'a', kind: 'howitzerBattery', missions: 2, delaySeconds: 20 }, { id: 'b', kind: 'smokeBarrage', missions: 2, delaySeconds: 20 }, { id: 'c', kind: 'airStrike', missions: 1, delaySeconds: 30 }],
      });
    run(battle, 200, (tick) => {
      if (tick % 9) return;
      const side = r.chance(0.5) ? 'allied' : 'axis';
      const view = battle.view(side);
      const team = r.pick(view.own);
      const at = () => (r.chance(0.8) ? { x: team.at.x + r.range(-60, 60), y: team.at.y + r.range(-60, 60) } : { x: r.range(-9, 309), y: r.range(-9, 309) });
      const roll = r.next();
      let order: Order = { type: 'team', teams: r.chance(0.2) ? view.own.map((t) => t.id) : [team.id], order: r.pick(KINDS) };
      if (r.chance(0.85)) order.path = Array.from({ length: r.int(1, 3) }, at);
      if (r.chance(0.2)) order.queue = true;
      if (r.chance(0.1)) order.signal = r.pick([1, 2, 3] as const);
      if (r.chance(0.2)) order.facing = r.range(-7, 7);
      if (r.chance(0.2)) order.targetTeam = view.contacts.length && r.chance(0.5) ? r.pick(view.contacts).id : r.pick(view.own).id;
      if (roll < 0.03) order = { type: 'signal', signal: r.pick([1, 2, 3] as const) };
      else if (roll < 0.07) order = { type: 'support', asset: r.pick(['a', 'b', 'c', 'x']), at: at(), spotter: team.id, radius: 30 };
      const reply = battle.order(side, order);
      if (!reply.ok) expect(reply.reason.length).toBeGreaterThan(3);
      for (const m of b.men) {
        sure(Number.isFinite(m.x + m.y + m.z + m.nerve + m.pinned + m.tired + m.heading), () => `${m.rec.id} ${tick}`);
        sure(m.gone || b.world.inside(m.x, m.y), () => `${m.rec.id} at ${m.x}, ${m.y}`);
        sure(!m.slot || m.slot.owner === m.rec.id, () => `${m.rec.id} and ${m.slot?.owner} in one place`);
      }
      for (const t of b.teams) for (const [id, n] of Object.entries(t.ammo)) sure(n >= 0, () => `${t.id} ${id} ${n}`);
    });
  }
});
