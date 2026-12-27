import { describe, expect, it } from 'vitest';
import { Beliefs } from '../../src/ai/beliefs.ts';
import { Desk } from '../../src/ai/desk.ts';
import type { Unit } from '../../src/ai/forces.ts';
import { route } from '../../src/ai/paths.ts';
import { appraise } from '../../src/ai/sites.ts';
import { Terrain } from '../../src/ai/terrain.ts';
import type { SideView } from '../../src/shared/index.ts';
import { mapgen } from '../../src/mapgen/index.ts';
import { dist } from '../../src/shared/index.ts';
import { sim } from '../../src/sim/index.ts';
import { VehicleNav } from '../../src/sim/vnav.ts';
import { World } from '../../src/sim/world.ts';
import { bocageGround, ground, laneGround, openGround, ridgeGround } from './grounds.ts';
import type { DrillTeam } from './drill.ts';
import { line, play } from './play.ts';

describe('reading the ground', () => {
  it('knows that a hedge bank hides the field behind it, and that a gate does not', () => {
    const t = new Terrain(laneGround());
    expect(t.sees({ x: 260, y: 30 }, { x: 260, y: 100 })).toBeLessThan(0.05);
    expect(t.sees({ x: 200, y: 30 }, { x: 200, y: 100 })).toBeGreaterThan(0.8);
    // Whoever lies in the hedge looks through it, though not as well as through a gate.
    expect(t.sees({ x: 260, y: 60 }, { x: 260, y: 200 })).toBeGreaterThan(0.5);
  });
  it('knows that the dark and the fog hide what an open field does not, until a flare burns', () => {
    const t = new Terrain(openGround());
    const [a, b] = [{ x: 200, y: 66 }, { x: 200, y: 174 }];
    t.light(12, 'clear');
    expect(t.sees(a, b)).toBeGreaterThan(0.5);
    t.light(7, 'fog');
    expect(t.sees(a, b)).toBe(0);
    t.light(23, 'clear');
    expect(t.sees(a, b)).toBe(0);
    expect(t.sees(a, { x: 200, y: 96 })).toBeGreaterThan(0.5);
    t.light(23, 'clear', [{ at: b, radius: 110 }]);
    expect(t.sees(a, b)).toBeGreaterThan(0.5);
    // The fog has begun to lift. They will see him before he is across.
    t.light(7, 'fog', [], 1);
    expect(t.sees(a, b)).toBe(0);
    t.light(7, 'fog', [], 0.9);
    expect(t.sees(a, b)).toBeGreaterThan(0.2);
  });
  it('finds the tree trunk over the river, but does not send a company over it', () => {
    // A river from edge to edge. At x = 100 a trunk one metre wide, at x = 300 a ford.
    const map = ground({ id: 'river', fields: [['deepWater', 0, 190, 400, 210], ['grass', 100, 188, 101, 212], ['shallowWater', 292, 188, 308, 212]], places: [['mill', 110, 330]] });
    const t = new Terrain(map);
    const alone = route(t, t.index({ x: 100, y: 150 }), t.index({ x: 100, y: 250 }), (i) => t.walk[i]!)!;
    expect(alone.length * 4).toBeLessThan(130);
    const men = Array.from({ length: 6 }, (_, k): DrillTeam => ({ id: `r${k}`, side: 'allied', kind: 'rifle', at: { x: 90 + k * 12, y: 40 } }));
    const { officers } = play({ map, seed: 2, teams: [...men, { id: 'x', side: 'axis', kind: 'rifle', at: { x: 30, y: 390 } }] }, { allied: 'steady' }, 0.3);
    const way = officers.allied!.attack!.main.course!.way.map((c) => t.centre(c));
    expect(way.filter((p) => Math.abs(p.y - 200) < 10).every((p) => p.x > 280)).toBe(true);
  });
  it('knows which gate is wide enough for which tank', () => {
    // A bank from edge to edge. A gate for carts at x = 100, a gap that is a little too narrow for most at x = 300.
    const map = ground({ id: 'gates', lines: [['bocage', [{ x: 0, y: 200 }, { x: 400, y: 200 }], [{ from: 98.4, to: 101.6, kind: 'gate' }, { from: 298.7, to: 301.3, kind: 'gate' }]]], places: [['farm', 300, 330]] });
    const t = new Terrain(map);
    const [from, to] = [t.index({ x: 300, y: 150 }), t.index({ x: 300, y: 250 })];
    const seconds = (type: string) => t.wheels(type).reach([from]).cost[to]!;
    expect(seconds('sherman')).toBeLessThan(60);
    expect(seconds('panzer4')).toBeGreaterThan(130);
    expect(Number.isFinite(seconds('panzer4'))).toBe(true);
    expect(seconds('tiger')).toBe(Infinity);
    const way = t.wheels('panzer4').reach([from]).way(to).map((c) => t.centre(c));
    expect(way.some((p) => dist(p, { x: 100, y: 200 }) < 6)).toBe(true);
    // Engineers open the bank right in front of it.
    t.refresh({ scars: { craters: [], buildings: [], wrecks: [], trenches: [], tracks: [], gaps: [{ lineId: 'l1', from: 298, to: 302 }] }, smoke: [] });
    expect(seconds('tiger')).toBeLessThan(60);
  });
  it('sees the ground as its drivers do', async () => {
    const map = await mapgen.loadMap('villiers');
    const t = new Terrain(map);
    const start = { x: 0, y: 0 };
    const zone = map.zones[0]!.outline;
    for (const p of zone) [start.x, start.y] = [start.x + p.x / zone.length, start.y + p.y / zone.length];
    const def = sim.vehicles.sherman!;
    const drivers = new VehicleNav(new World(map));
    const from = drivers.free(def, start, 40, [], 'large')!;
    const { cost } = t.wheels('sherman').reach([t.index(from)]);
    let same = 0;
    let all = 0;
    for (let i = 7; i < t.size; i += 397) {
      const way = drivers.find(def, from, t.centre(i));
      const there = way !== null && dist(way[way.length - 1]!, t.centre(i)) < 3.5;
      all++;
      if (there === Number.isFinite(cost[i]!)) same++;
    }
    expect(all).toBeGreaterThan(40);
    // Not every square metre, but nobody should be sent to places his driver cannot reach.
    expect(same / all).toBeGreaterThan(0.9);
  });
  it('knows that a ridge hides what is behind it', () => {
    const t = new Terrain(ridgeGround());
    expect(t.sees({ x: 200, y: 70 }, { x: 200, y: 330 })).toBeLessThan(0.05);
    expect(t.sees({ x: 200, y: 235 }, { x: 200, y: 90 })).toBeGreaterThan(0.8);
  });
});

describe('what he believes', () => {
  it('counts a beaten team once, however often it is reported', () => {
    const map = bocageGround();
    const t = new Terrain(map);
    const b = new Beliefs(t, appraise(t), false, 10);
    const total = () => b.unseen.reduce((a, v) => a + v, 0);
    const before = total();
    const at = { x: 250, y: 320 };
    const body = { id: 'd1', health: 'dead', nerve: 'steady', pinned: 0, at };
    const contact = { id: 'd', at, uncertainty: 2, level: 'identified', guess: 'infantry', lastSeenTick: 0, team: { id: 'd', name: 'squad', template: 'deRifle', kind: 'rifle', soldiers: [body] } };
    for (let tick = 0; tick <= 1200; tick += 10) {
      contact.lastSeenTick = tick;
      b.update({ side: 'allied', tick, contacts: [contact], own: [], scars: { craters: [], buildings: [], gaps: [], wrecks: [], trenches: [], tracks: [] }, smoke: [], places: [], support: [] } as unknown as SideView, []);
    }
    expect(total()).toBeGreaterThan(before - 1.5);
    expect(total()).toBeLessThan(before);
  });
});

describe('orders', () => {
  it('do not send men again to the place where they already lie and shoot', () => {
    const t = new Terrain(openGround());
    const desk = new Desk(t);
    const goal = t.index({ x: 202, y: 178 });
    const u = { id: 'r', kind: 'rifle', at: { x: 202, y: 150 }, men: 6, moving: false, view: { order: 'none' } } as unknown as Unit;
    const tell = (tick: number, what: () => void): string[] => {
      desk.open({ tick } as unknown as SideView, [u]);
      what();
      return desk.orders.map((o) => (o.type === 'team' ? o.order : o.type));
    };
    const march = () => void desk.go(u, goal, 'fast', (i) => t.walk[i]!, 0);
    expect(tell(0, march)).toEqual(['fast']);
    // They arrive a few metres beside it, open fire, and the group goes on asking for the same place.
    u.at = { x: 200, y: 171 };
    expect(tell(300, march)).toEqual(['hold']);
    expect(tell(310, () => desk.fire(u, { x: 200, y: 300 }))).toEqual(['fire']);
    for (let tick = 320; tick < 900; tick += 10) expect(tell(tick, march), `${tick / 10} s`).toEqual([]);
    // Somewhere else is another matter.
    expect(tell(900, () => void desk.go(u, t.index({ x: 202, y: 230 }), 'move', (i) => t.walk[i]!, 0))).toEqual(['move']);
  });
});

describe('the commander', () => {
  it('fights the same battle again from the same start', () => {
    const go = () => play({ map: bocageGround(), seed: 4, teams: line(bocageGround(), 4) }, { allied: '', axis: '' }, 6).battle.checksum();
    expect(go()).toBe(go());
  }, 30000);
  it('places a defence with depth: nobody on top of each other, something held back', () => {
    const map = bocageGround();
    for (let seed = 1; seed <= 5; seed++) {
      const own = line(map, seed).filter((x) => x.side === 'axis');
      expect(own.length).toBe(8);
      own.forEach((a, i) => own.slice(i + 1).forEach((b) => expect(dist(a.at, b.at)).toBeGreaterThan(8)));
      const north = own.map((x) => x.at.y).sort((a, b) => a - b);
      expect(north[north.length - 1]! - north[0]!).toBeGreaterThan(70);
    }
  });
});
