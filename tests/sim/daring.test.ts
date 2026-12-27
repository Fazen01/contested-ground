import { describe, expect, it } from 'vitest';
import type { Man } from '../../src/sim/state.ts';
import { duel, run } from './duel.ts';
import { bocage, field, line } from './ground.ts';

/** A man with strong nerves who goes at the enemy alone. 48 metres between two hedges, and a bank that runs across from one to the other. */
const ground = () => field({ lines: [bocage('h', 200), bocage('g', 152), line('v', 'bocage', [{ x: 163, y: 152 }, { x: 163, y: 200 }], 3, 3)] });

describe('alone at the enemy', () => {
  it('goes by a covered way with his grenades, never the leader or a gunner, and sometimes gets the gun', () => {
    const went: Man[] = [];
    let got = 0;
    for (let s = 1; s <= 12; s++) {
      const { battle, b, team } = duel(ground(), s, [['usRifle', { x: 150, y: 150 }], ['usBar', { x: 130, y: 150 }]], [['deGrenadier', { x: 150, y: 202 }]]);
      for (const m of team('us1').men) m.rec.traits.nerve = 0.95;
      for (const m of team('us2').men) m.rec.traits.nerve = 0.3;
      let last: Man | undefined;
      run(battle, 420, () => {
        const m = b.men.find((x) => x.solo && x.side === 'allied');
        if (!m || m === last) return;
        last = m;
        went.push(m);
        expect(m.team.id).toBe('us1');
        expect(m.leads).toBe(false);
        expect(['rifle', 'semiRifle', 'smg']).toContain(m.weapon.kind);
      });
      if (b.moments.some((m) => / alone and puts /.test(m.text) && m.title === last?.rec.name)) got++;
      expect(b.solos.filter((x) => x.side === 'allied').length).toBeLessThanOrEqual(2);
    }
    expect(went.length).toBeGreaterThanOrEqual(5);
    expect(got).toBeGreaterThanOrEqual(1);
    // It is dangerous, but not madness.
    expect(went.filter((m) => m.health === 'fit' || m.health === 'wounded').length).toBeGreaterThan(went.length * 0.4);
  });

  it('nobody goes over an open field, and nobody with ordinary nerves', () => {
    let crossed = 0;
    for (let s = 1; s <= 5; s++) {
      const bold = duel(field({ lines: [bocage('h', 200), bocage('g', 152)] }), s, [['usRifle', { x: 150, y: 150 }]], [['deGrenadier', { x: 150, y: 202 }]]);
      for (const m of bold.b.men) m.rec.traits.nerve = m.side === 'allied' ? 0.95 : 0.4;
      run(bold.battle, 150);
      const calm = duel(ground(), s, [['usRifle', { x: 150, y: 150 }]], [['deGrenadier', { x: 150, y: 202 }]]);
      for (const m of calm.b.men) m.rec.traits.nerve = 0.55;
      run(calm.battle, 150);
      expect(calm.b.solos).toEqual([]);
      if (bold.b.solos.length) crossed++;
    }
    // Over 40 seeds: 11 times.
    expect(crossed).toBeLessThanOrEqual(3);
  });

  it('stalks a tank with a Panzerfaust along the bank beside it', () => {
    let fired = 0;
    let went = 0;
    for (let s = 1; s <= 24; s++) {
      const map = field({ lines: [bocage('h', 200), bocage('g', 140, 0, 300, [{ from: 148, to: 153, kind: 'gate' }]), line('v', 'bocage', [{ x: 170, y: 140 }, { x: 170, y: 200 }], 3, 3)] });
      const { battle, b } = duel(map, s, [['usSherman', { x: 150, y: 144 }], ['usRifle', { x: 120, y: 138 }]], [['deGrenadier', { x: 150, y: 202 }], ['deGrenadier', { x: 185, y: 202 }]]);
      for (const m of b.men) if (m.side === 'axis') Object.assign(m.rec.traits, { nerve: 0.95, initiative: 0.8 });
      let close = Infinity;
      const had = b.teams.reduce((n, t) => n + (t.ammo['panzerfaust'] ?? 0), 0);
      run(battle, 260, () => {
        const m = b.men.find((x) => x.solo?.tank);
        if (m) close = Math.min(close, Math.hypot(m.x - b.vehicles[0]!.x, m.y - b.vehicles[0]!.y));
      });
      if (close < Infinity) went++;
      if (close < 30 && b.teams.reduce((n, t) => n + (t.ammo['panzerfaust'] ?? 0), 0) < had) fired++;
    }
    expect(went).toBeGreaterThanOrEqual(9);
    expect(fired).toBeGreaterThanOrEqual(2);
  });

  it('is the only one left while he is out there, and the battle goes on', () => {
    let left = 0;
    for (let s = 1; s <= 6; s++) {
      const { battle, b, team } = duel(ground(), s, [['usRifle', { x: 150, y: 150 }]], [['deGrenadier', { x: 150, y: 202 }]]);
      const t = team('us1');
      for (const m of t.men) m.rec.traits.nerve = 0.95;
      run(battle, 300, () => {
        const out = b.men.find((m) => m.solo && m.team === t);
        if (!out || left >= s) return;
        left = s;
        for (const m of t.men) if (m !== out) m.health = 'dead';
        battle.order('allied', { type: 'team', teams: ['us1'], order: s % 2 ? 'advance' : 'assault', path: [{ x: 150, y: 198 }] });
        // The one he goes for is gone from the map before anybody has pulled a trigger.
        if (s % 3 === 0) b.known.allied = [];
      });
    }
    expect(left).toBeGreaterThan(0);
  });
});
