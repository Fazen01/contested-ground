import { describe, expect, it } from 'vitest';
import { layOut } from '../../src/ai/layout.ts';
import { appraise } from '../../src/ai/sites.ts';
import type { Mind } from '../../src/ai/mind.ts';
import { STYLES } from '../../src/ai/styles.ts';
import { Support } from '../../src/ai/support.ts';
import { Terrain } from '../../src/ai/terrain.ts';
import { createRng, dist } from '../../src/shared/index.ts';
import { bocageGround, ground, openGround, ridgeGround } from './grounds.ts';
import { line, play } from './play.ts';
import { LIMIT, gunAt, often, riflesAt, teamOrders } from './situations.ts';

describe('defence', () => {
  it('holds its fire until the enemy is close', () => {
    // Three squads walk up to the farm without a shot. When they shoot first, or their mortars, it is another matter.
    const map = openGround();
    often(6, 5, (seed) => {
      let first = Infinity;
      play({ map, seed, teams: line(map, seed, ['rifle', 'rifle', 'rifle']) }, { axis: '' }, 8, (b) => {
        const walkers = b.pieces.filter((p) => p.side === 'allied');
        if (b.tick === 0) for (const p of walkers) b.order('allied', { type: 'team', teams: [p.id], order: 'move', path: [{ x: p.at.x, y: 170 }, { ...map.places[0]!.at }] });
        if (first < Infinity || b.pieces.some((p) => p.side === 'axis' && p.lastHit > 0)) return;
        for (const p of b.pieces) if (p.side === 'axis' && p.kind !== 'mortar' && b.tick - p.fired <= 10 && p.fired > 0) first = Math.min(first, ...walkers.filter((q) => q.men > 0).map((q) => dist(q.at, p.at)));
      });
      return first < 175;
    });
  }, LIMIT);
  it('defends a ridge mostly from behind it', () => {
    const map = ridgeGround();
    often(10, 9, (seed) => {
      const own = line(map, seed).filter((x) => x.side === 'axis');
      return own.filter((x) => x.at.y < 262).length <= own.length / 2;
    });
  });
  it('lets tanks wait beside the road, not at the end of it', () => {
    // One straight road through three fields. From the farm a gun would see all of it, and be seen by all who come.
    const map = ground({ id: 'road', width: 400, height: 500, fields: [['pavedRoad', 196, 0, 204, 460]], places: [['farm', 200, 450]], attacker: [0, 0, 400, 50], defender: [0, 200, 400, 500],
      lines: [150, 240, 330, 410].map((y) => ['bocage', [{ x: 0, y }, { x: 400, y }], [60, 130, 270, 340].map((x) => ({ from: x, to: x + 6, kind: 'gate' as const })).concat({ from: 194, to: 206, kind: 'gate' as const })]) });
    const t = new Terrain(map);
    const g = appraise(t);
    for (let seed = 1; seed <= 4; seed++) {
      const posts = layOut(t, g, [{ id: 'tank', kind: 'vehicle' }, ...['a', 'b', 'c', 'd'].map((id) => ({ id, kind: 'rifle' as const }))], STYLES.steady!, createRng(seed));
      const tank = posts.find((p) => p.id === 'tank')!;
      expect(tank.trap, `seed ${seed}`).toBe(true);
      expect(Math.abs(Math.sin(tank.facing)), `seed ${seed} looks along the road`).toBeGreaterThan(0.55);
      expect(t.sees({ x: 200, y: 30 }, tank.at)).toBeLessThan(0.1);
    }
  });
  it('sends somebody to look when it stays quiet, and he comes back', () => {
    const map = bocageGround();
    often(4, 4, (seed) => {
      const own = line(map, seed).filter((x) => x.side === 'axis');
      const start = new Map<string, { x: number; y: number }>();
      const out = new Set<string>();
      let back = false;
      // Nobody attacks at all. One man sits in the far corner, so that the battle goes on.
      const { battle } = play({ map, seed, teams: [...own, { id: 'x', side: 'allied', kind: 'rifle', men: 1, at: { x: 6, y: 6 } }] }, { axis: 'steady' }, 30, (b) => {
        const posts = b.pieces.filter((p) => p.side === 'axis');
        // Where they have settled down after two minutes.
        if (b.tick === 1200) for (const p of posts) start.set(p.id, { ...p.at });
        if (b.tick <= 1200) return;
        for (const p of posts) {
          const d = dist(start.get(p.id)!, p.at);
          if (d > 50) out.add(p.id);
          if (d < 25 && out.has(p.id)) back = true;
        }
      });
      return battle.losses.length === 0 && back;
    });
  }, LIMIT);
  it('opens with its mortars at a time that nobody can guess', () => {
    const first: number[] = [];
    for (let seed = 1; seed <= 30; seed++) {
      const support = new Support();
      let at = Infinity;
      for (let tick = 0; tick < 9000 && at === Infinity; tick += 10) {
        if (support.mayFire({ view: { tick }, rng: createRng(seed), units: new Map(), beliefs: { defending: true, tracks: [] } } as unknown as Mind)) at = tick / 10;
      }
      first.push(at);
    }
    const some = first.filter((x) => x < Infinity).sort((x, y) => x - y);
    expect(some[0]).toBeGreaterThanOrEqual(120);
    expect(some[some.length - 1]! - some[0]!).toBeGreaterThan(200);
    // Now and then they keep silent until the attack itself.
    expect(first.length - some.length).toBeGreaterThan(2);
    expect(first.length - some.length).toBeLessThan(18);
  });
  it('destroys a squad that has slipped in, but does not charge a platoon that is ready for it', () => {
    const map = bocageGround();
    const at = { x: 262, y: 396 };
    const inside = (seed: number, foes: ReturnType<typeof riflesAt>[], minutes: number) => {
      const own = line(map, seed, ['rifle']).filter((x) => x.side === 'axis' && foes.every((f) => dist(f.at, x.at) > 25));
      return play({ map, seed, teams: [...own, ...foes] }, { axis: 'steady' }, minutes).battle;
    };
    const lost = (b: ReturnType<typeof inside>, side: string) => b.losses.filter((l) => l.side === side).reduce((a, l) => a + l.men, 0);
    often(6, 5, (seed) => {
      const b = inside(seed, [{ ...riflesAt(at.x, at.y, 'r', 'allied'), men: 4 }], 6);
      return lost(b, 'allied') >= 3 && lost(b, 'axis') <= 4;
    });
    often(3, 3, (seed) => {
      const many = [-45, -15, 15, 45].map((d) => riflesAt(at.x + d, at.y, `r${d}`, 'allied'));
      const guns = [0, 30].map((d) => ({ ...gunAt(at.x + d, at.y + 4, `mg${d}`), side: 'allied' as const, facing: 0 }));
      return !teamOrders(inside(seed, [...many, ...guns], 3), 'axis').some((o) => o.order === 'assault');
    });
  }, LIMIT);
});
