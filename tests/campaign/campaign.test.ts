import { beforeAll, describe, expect, it } from 'vitest';
import { advanceBoth, campaign, loadCampaign } from '../../src/campaign/index.ts';
import { Terrain } from '../../src/ai/terrain.ts';
import { startAreas } from '../../src/ai/sites.ts';
import { fieldFor } from '../../src/campaign/field.ts';
import { tear } from '../../src/campaign/settle.ts';
import { advance } from '../../src/campaign/turn.ts';
import { mapgen } from '../../src/mapgen/index.ts';
import { sim } from '../../src/sim/index.ts';
import type { BattleMap, CampaignOrder, CampaignState, LineFeature, MapScars, Side, Vec2 } from '../../src/shared/index.ts';

const ids = Object.keys(campaign.campaigns);
const none: Record<Side, CampaignOrder[]> = { allied: [], axis: [] };
const area = (p: Vec2[]): number => Math.abs(p.reduce((a, q, i) => a + q.x * p[(i + 1) % p.length]!.y - p[(i + 1) % p.length]!.x * q.y, 0)) / 2;
const inside = (p: Vec2, o: Vec2[]): boolean => o.reduce((hit, a, i) => {
  const b = o[(i + 1) % o.length]!;
  return a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x ? !hit : hit;
}, false);

beforeAll(async () => {
  for (const id of ids) await loadCampaign(id);
}, 120000);

describe.each(ids)('the map of %s', (id) => {
  const def = campaign.campaigns[id]!;
  it('has regions around their centres that cover the ground without overlapping', () => {
    for (const r of def.regions) expect(inside(r.centre, r.outline), r.name).toBe(true);
    const sum = def.regions.reduce((a, r) => a + area(r.outline), 0);
    for (let x = 100; x < 900; x += 50) for (let y = 150; y < 850; y += 50) expect(def.regions.filter((r) => inside({ x: x + 0.37, y: y + 0.21 }, r.outline)).length, `${x},${y}`).toBeLessThanOrEqual(2);
    expect(sum).toBeGreaterThan(800000);
  });
  it('fights every battle on its own map', () => {
    for (const r of def.regions) if (!r.base) expect(mapgen.mapIds(), r.name).toContain(r.battleMap);
  });
  it('has roads between places that exist, and a way from every region to both supply bases', () => {
    const known = new Set(def.regions.map((r) => r.id));
    for (const r of def.roads) expect(known.has(r.a) && known.has(r.b), `${r.a}-${r.b}`).toBe(true);
    for (const side of ['allied', 'axis'] as Side[]) {
      for (const b of def.supply[side]) expect(def.regions.find((r) => r.id === b)?.base).toBe(side);
    }
  });
});

function check(s: CampaignState): void {
  const def = campaign.campaigns[s.def]!;
  const men = new Set<string>();
  for (const r of def.regions) {
    const here = s.groups.filter((g) => g.region === r.id);
    expect(new Set(here.map((g) => g.side)).size, `both sides in ${r.name}`).toBeLessThanOrEqual(1);
    if (here.length > 0 && !r.base) expect(s.holders[r.id], r.name).toBe(here[0]!.side);
    if (!r.base) expect(here.length, r.name).toBeLessThanOrEqual(2);
  }
  for (const g of s.groups) {
    expect(def.regions.some((r) => r.id === g.region)).toBe(true);
    expect(g.supply).toBeGreaterThanOrEqual(0);
    expect(g.supply).toBeLessThanOrEqual(1);
    for (const t of g.teams) {
      if (sim.templates[t.template]!.crew.some((c) => c.role === 'leader')) expect(t.soldiers.filter((m) => m.role === 'leader').length, `${t.id} has somebody in charge`).toBeGreaterThan(0);
      if (t.soldiers.some((m) => m.role === 'leader')) expect(t.soldiers[0]!.role, `the leader of ${t.id} stands first`).toBe('leader');
      for (const m of t.soldiers) {
        expect(men.has(m.id), `${m.name} is in two places`).toBe(false);
        men.add(m.id);
        expect(['fit', 'lightWound']).toContain(m.health);
      }
    }
  }
  for (const h of s.hospital ?? []) expect(men.has(h.soldier.id), 'in hospital and at the front').toBe(false);
}
function playOut(id: string, seed: number, each?: (s: CampaignState) => void): CampaignState {
  let s = campaign.start(id, 'allied', seed);
  for (let i = 0; i < 60 && !s.outcome; i++) {
    const r = advanceBoth(s);
    s = r.state;
    for (const b of r.battles) s = campaign.finish(s, b, campaign.settle!(s, b));
    each?.(s);
  }
  return s;
}

describe('the way out of the pocket', () => {
  const chainOf = (held: string[], phases: number, day = 3): CampaignState => {
    let s = campaign.start('korsun', 'axis', 5);
    for (const r of campaign.campaigns.korsun!.regions) if (!r.base) s.holders[r.id] = held.includes(r.id) ? 'axis' : 'allied';
    // Everybody stands far behind the front, nobody moves.
    for (const g of s.groups) g.region = g.side === 'axis' ? 'pocket' : 'morintsy';
    s.coming = s.coming!.map((c) => ({ ...c, day: 99 }));
    s.day = day;
    for (let i = 0; i < phases; i++) s = advance(s, none).state;
    return s;
  };
  it('is open when the chain has no gap, and has to stay open', () => {
    const way = ['shanderovka', 'komarovka', 'pochapintsy', 'hill239', 'lysyanka'];
    const once = chainOf(way, 1);
    expect(once.open).toBe(1);
    expect(once.outcome).toBeUndefined();
    expect(once.diary.some((d) => /is open/.test(d.text))).toBe(true);
    const twice = chainOf(way, 2);
    expect(twice.outcome?.winner).toBe('axis');
  });
  it('is closed when one place is missing, and then many come out only through the river', () => {
    const gap = ['shanderovka', 'komarovka', 'hill239', 'lysyanka'];
    expect(chainOf(gap, 3).outcome).toBeUndefined();
    expect(chainOf(gap, 3).open).toBe(0);
    const end = chainOf(gap, 3, 6);
    expect(end.outcome?.winner).toBe('none');
    expect(chainOf(['shanderovka'], 3, 6).outcome?.winner).toBe('allied');
  });
  it('is not decided before it begins', () => {
    const ends = [1, 2, 3, 4].map((seed) => playOut('korsun', seed).outcome!.winner);
    expect(new Set(ends).size, ends.join(' ')).toBeGreaterThan(1);
  }, 40000);
});

describe('a whole campaign', () => {
  it('comes to an end, with everybody in one place at a time', () => {
    for (const seed of [1, 2, 3]) {
      const s = playOut('firstfive', seed, check);
      expect(s.outcome).toBeDefined();
      expect(s.battles.length).toBeGreaterThan(4);
      // Every report from a battle that nobody played says something else.
      const told = s.battles.map((b) => b.result.summary);
      expect(told.join(' ')).not.toMatch(/undefined|null|\bthe The\b/);
      expect(new Set(told).size).toBeGreaterThan(told.length * 0.75);
      expect(JSON.stringify(s).length).toBeLessThan(1.5e6);
    }
  }, 60000);
  it('tells the same story again from the same start', () => {
    expect(JSON.stringify(playOut('firstfive', 7).diary)).toBe(JSON.stringify(playOut('firstfive', 7).diary));
  }, 60000);
});

describe('what makes the choices matter', () => {
  it('starves a group that is cut off from the road', () => {
    let s = campaign.start('firstfive', 'allied', 1);
    s.groups.find((g) => g.id === 'c119')!.region = 'ponthebert';
    s.groups = s.groups.filter((g) => g.id !== 'gr914' && g.id !== 'e117');
    s.holders.ponthebert = 'allied';
    expect(campaign.supplyLine!(s, 'c119')).toBeNull();
    expect(campaign.supplyLine!(s, 'g23')).toEqual(['clair']);
    for (let i = 0; i < 3; i++) s = advance(s, none).state;
    expect(s.groups.find((g) => g.id === 'c119')!.supply).toBeLessThan(0.75);
    expect(s.groups.find((g) => g.id === 'g23')!.supply).toBeGreaterThan(0.9);
  });
  it('keeps the damage for the next battle on the same ground', () => {
    const s = campaign.start('firstfive', 'allied', 3);
    const first = advance(s, { allied: [{ type: 'move', group: 'e38', to: 'hill192' }], axis: [] });
    expect(first.battles.length).toBe(1);
    const after = campaign.finish(first.state, first.battles[0]!, campaign.settle!(first.state, first.battles[0]!));
    expect(after.scars.hill192!.craters.length).toBeGreaterThan(20);
    const g = after.groups.find((x) => x.id === 'g23')!;
    const again = advance(after, { allied: after.holders.hill192 === 'allied' ? [] : [{ type: 'move', group: g.id, to: 'hill192' }], axis: after.holders.hill192 === 'allied' ? [{ type: 'move', group: 'fj5', to: 'hill192' }] : [] });
    expect(again.battles[0]?.setup.scars?.craters.length).toBe(after.scars.hill192!.craters.length);
  });
  it('leaves no hedge or fence standing over a big hole', () => {
    const row = (kind: LineFeature['kind'], y: number): LineFeature => ({ id: kind, kind, points: [{ x: 0, y }, { x: 60, y }, { x: 100, y }], width: 1, height: 1.5, gaps: [] });
    const map = { lines: [row('fence', 10), row('hedge', 30), row('bocage', 50)] } as unknown as BattleMap;
    const scars: MapScars = { craters: [], buildings: [], gaps: [], wrecks: [], trenches: [], tracks: [] };
    for (const y of [10, 30, 50]) for (const radius of [0.8, 1.2, 1.7]) tear(map, scars, { x: 80, y: y + 0.5 }, radius);
    // The fence goes with the middle one, the hedge only with the biggest, the bank of the bocage stays. And nothing is torn twice.
    expect(scars.gaps.map((g) => g.lineId)).toEqual(['fence', 'hedge']);
    expect(scars.gaps[1]!.from).toBeCloseTo(80 - 1.6, 0);
    tear(map, scars, { x: 20, y: 34 }, 1.7);
    expect(scars.gaps.length).toBe(2);
  });
  it('says in the diary why an order came to nothing', () => {
    const s = campaign.start('korsun', 'axis', 7);
    const r = advance(s, { axis: [{ type: 'move', group: 'kab', to: 'komarovka' }], allied: [{ type: 'move', group: 'gvd5', to: 'novobuda' }, { type: 'move', group: 'gvd7', to: 'shanderovka' }] });
    expect(r.battles.some((b) => b.region === 'komarovka')).toBe(false);
    expect(r.state.diary.map((d) => d.text)).toContain('Corps Detachment B did not get to Komarovka. The enemy struck first at Shanderovka.');
  });
  it('does not send tanks without riflemen when another company goes with them', () => {
    const s = campaign.start('korsun', 'allied', 7);
    const { setup } = advance(s, { allied: [], axis: [{ type: 'move', group: 'baeke', to: 'lysyanka' }, { type: 'move', group: 'pz1', to: 'lysyanka' }] }).battles[0]!;
    const men = (vehicle: boolean) => setup.forces.axis.teams.filter((t) => (sim.templates[t.template]!.kind === 'vehicle') === vehicle).reduce((n, t) => n + t.soldiers.length, 0);
    expect(men(true)).toBeGreaterThan(8);
    expect(men(false)).toBeGreaterThan(40);
    expect(setup.forces.axis.teams.length).toBeLessThanOrEqual(16);
  });
  it('remembers whom he fought', () => {
    let s = campaign.start('firstfive', 'allied', 3);
    const r = advance(s, { allied: [{ type: 'move', group: 'g23', to: 'hill192' }], axis: [] });
    s = campaign.finish(r.state, r.battles[0]!, campaign.settle!(r.state, r.battles[0]!));
    const foes = r.battles[0]!.groups;
    for (const id of foes.axis) if (s.groups.some((g) => g.id === id)) expect(s.intel.allied.find((i) => i.group === id)?.confidence).toBeGreaterThan(0.8);
    for (const id of foes.allied) if (s.groups.some((g) => g.id === id && g.region === 'hill192')) expect(s.intel.axis.find((i) => i.group === id)?.confidence).toBeGreaterThan(0.8);
  });
  it('rewards rest, digging in and patrols', () => {
    const s = campaign.start('firstfive', 'allied', 5);
    for (const t of s.groups.find((g) => g.id === 'e38')!.teams) t.fatigue = 0.8;
    const night = { ...s, phase: 'night' as const };
    const r = advance(night, { allied: [{ type: 'stance', group: 'e38', stance: 'rest' }, { type: 'stance', group: 'g23', stance: 'scout', target: 'hill192' }], axis: [] }).state;
    expect(Math.max(...r.groups.find((g) => g.id === 'e38')!.teams.map((t) => t.fatigue))).toBeLessThan(0.45);
    expect(r.groups.find((g) => g.id === 'fj5')!.digIn).toBeGreaterThan(s.groups.find((g) => g.id === 'fj5')!.digIn + 0.15);
    expect(r.diary.some((d) => /patrol/i.test(d.text))).toBe(true);
  });
  it('lets a neighbour send help and a fresh group take over', () => {
    const s = campaign.start('firstfive', 'allied', 2);
    s.groups.find((g) => g.id === 'e38')!.region = 'georges';
    s.groups = s.groups.filter((g) => g.id !== 'fj5');
    s.holders.georges = 'allied';
    const helped = advance(s, { allied: [{ type: 'stance', group: 'g23', stance: 'support', target: 'georges' }], axis: [{ type: 'move', group: 'fj9', to: 'georges' }] });
    expect(helped.battles[0]!.setup.forces.allied.reserves.length).toBe(1);
    const swapped = advance(s, { allied: [{ type: 'relieve', group: 'g23', other: 'e38' }], axis: [] }).state;
    expect(swapped.groups.find((g) => g.id === 'g23')!.region).toBe('georges');
    expect(swapped.groups.find((g) => g.id === 'e38')!.region).toBe('clair');
  });
  it('keeps the defenders awake at night where there was a fight a few hours before', () => {
    const attack = (region: string) => {
      const s: CampaignState = { ...campaign.start('firstfive', 'allied', 3), phase: 'night' };
      s.battles = [{ day: 1, phase: 'afternoon', region, result: {} as never }];
      return advance(s, { allied: [{ type: 'move', group: 'e38', to: 'hill192' }], axis: [] }).battles[0]!.setup.forces;
    };
    expect(attack('hill192').axis.standTo).toBe(true);
    expect(attack('hill192').allied.standTo).toBeUndefined();
    expect(attack('georges').axis.standTo).toBeUndefined();
  });
  it('gives the other side more or fewer men and shells, as chosen at the start, and leaves ours alone', () => {
    const [weak, even, strong] = [0.8, 1, 1.25].map((odds) => campaign.start('firstfive', 'allied', 3, odds)) as [CampaignState, CampaignState, CampaignState];
    const teams = (s: CampaignState, side: Side): number => s.groups.filter((g) => g.side === side).reduce((a, g) => a + g.teams.length, 0);
    expect(teams(weak, 'axis')).toBeLessThan(teams(even, 'axis'));
    expect(teams(strong, 'axis')).toBeGreaterThan(teams(even, 'axis'));
    for (const s of [weak, strong]) expect(teams(s, 'allied')).toBe(teams(even, 'allied'));
    expect(campaign.start('firstfive', 'allied', 3)).toEqual(even);
  });
  it('gives a reason for every order it refuses, and allows what it lists', () => {
    const s = campaign.start('firstfive', 'allied', 1);
    for (const o of campaign.allowed(s, 'allied')) expect(campaign.explain!(s, o), JSON.stringify(o)).toBeNull();
    expect(campaign.explain!(s, { type: 'move', group: 'e117', to: 'hill192' })).toMatch(/road/);
    expect(campaign.explain!(s, { type: 'move', group: 'heintz', to: 'airel' })).toMatch(/orders/);
  });
});

describe('counter-attacks', () => {
  it('come from the other side of the same ground, with room to stand', async () => {
    // Every map takes a second to build, so only the most different ones: hills, streets, narrow and wide, and both German attacks.
    for (const id of ['hill122', 'stlo', 'dollee', 'fromond', 'dezert', 'madeleine']) {
      const map = await mapgen.loadMap(id);
      for (const side of ['allied', 'axis'] as Side[]) {
        const field = new Terrain(fieldFor(map, side));
        for (const role of ['attacker', 'defender'] as const) expect(startAreas(field, role).flat().length, `${id} ${side} ${role}`).toBeGreaterThan(120);
      }
      const near = (z: Vec2[]) => Math.min(...z.map((p) => Math.hypot(p.x - goal.x, p.y - goal.y)));
      const goal = [...map.places].sort((a, b) => b.value - a.value)[0]!.at;
      const usual = fieldFor(map, 'allied') === map ? 'axis' : 'allied';
      expect(near(fieldFor(map, usual).zones[0]!.outline), id).toBeGreaterThan(40);
    }
  }, 30000);
});

describe('the opponent', () => {
  it('plans only with what his patrols have told him', () => {
    const s = campaign.start('saintlo', 'allied', 4);
    s.intel.axis = [];
    const moved = structuredClone(s);
    for (const g of moved.groups) if (g.side === 'allied') g.region = g.region === 'airel' ? 'clair' : 'airel';
    expect(JSON.stringify(campaign.plan!(moved, 'axis'))).toBe(JSON.stringify(campaign.plan!(s, 'axis')));
  }, 30000);
  it('gives only orders that are allowed', () => {
    for (const side of ['allied', 'axis'] as Side[]) {
      const s = campaign.start('firstfive', side, 6);
      const ok = new Set(campaign.allowed(s, side).map((o) => JSON.stringify(o)));
      for (const o of campaign.plan!(s, side)) expect(ok.has(JSON.stringify(o)) || o.type === 'assignSupport', JSON.stringify(o)).toBe(true);
    }
  });
});
