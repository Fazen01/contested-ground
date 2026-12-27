import { describe, expect, it } from 'vitest';
import { mapgen } from '../../src/mapgen/index.ts';
import { campaign, loadCampaign } from '../../src/campaign/index.ts';
import { quickSetup, sim } from '../../src/sim/index.ts';
import { remembered, tellAgain } from '../../src/ui/area/retell.ts';
import { shortGroup } from '../../src/ui/area/names.ts';
import { frontLines, regionAt, regionGrid } from '../../src/ui/area/areaSheet.ts';
import { NATION, pointsFor, raise, suggestForce } from '../../src/ui/game/forces.ts';
import { lessonPlan } from '../../src/ui/game/lesson.ts';
import { countCauses } from '../../src/ui/game/causes.ts';
import { expected, inside } from '../../src/ui/game/expected.ts';
import { placeText } from '../../src/ui/game/places.ts';
import { startZones } from '../../src/shared/index.ts';
import { BattleRun } from '../../src/ui/game/run.ts';
import { SOUNDS, WEAPON_SOUND } from '../../src/audio/sounds.ts';

const plan = async (seed: number) => {
  const setup = quickSetup(await mapgen.loadMap('testfield'), seed);
  return { setup, player: 'allied' as const, title: 'Test', briefing: { ground: '', goal: '', enemy: '' } };
};

describe('a battle on the screen', () => {
  it('goes on exactly where it was saved', async () => {
    const a = new BattleRun(await plan(4));
    const team = a.view().own[0]!;
    a.order({ type: 'team', teams: [team.id], order: 'move', path: [{ x: team.at.x, y: team.at.y + 30 }] });
    for (let i = 0; i < 240; i++) a.step();
    a.order({ type: 'team', teams: [team.id], order: 'hold', facing: 0 });
    for (let i = 0; i < 60; i++) a.step();
    const saved = JSON.parse(JSON.stringify(a.snapshot())) as ReturnType<BattleRun['snapshot']>;
    const b = new BattleRun(await plan(4));
    expect(await b.resume(saved, () => undefined)).toBe(true);
    expect(b.battle.tick).toBe(300);
  });

  it('is remembered for the review, with everybody where they were', async () => {
    const run = new BattleRun(await plan(6), true);
    for (let i = 0; i < 200; i++) run.step();
    const now = [...run.battle.view('allied').own, ...run.battle.view('axis').own].flatMap((t) => t.soldiers);
    const again = run.recorder.at(200, run.view());
    const seen = [...again.own, ...again.contacts.flatMap((c) => (c.team ? [c.team] : []))].flatMap((t) => t.soldiers);
    expect(seen.length).toBe(now.length);
    for (const s of now) {
      const m = seen.find((x) => x.id === s.id)!;
      expect(Math.hypot(m.at.x - s.at.x, m.at.y - s.at.y)).toBeLessThan(0.05);
      expect([m.health, m.posture, m.nerve]).toEqual([s.health, s.posture, s.nerve]);
    }
  });
});

describe('the first battle', () => {
  it('is quiet until the men come to the hedge', async () => {
    const run = new BattleRun(await lessonPlan());
    const [bar, rifles] = run.view().own;
    run.order({ type: 'team', teams: [bar!.id], order: 'move', path: [{ x: 58, y: 65 }] });
    run.order({ type: 'team', teams: [rifles!.id], order: 'move', path: [{ x: 84, y: 64 }] });
    let met = 0;
    for (let i = 0; i < 1500 && !met; i++) { run.step(); if (run.view().contacts.length) met = run.battle.tick; }
    expect(met).toBeGreaterThan(150);
    expect(met).toBeLessThan(1500);
  });
});

describe('forces', () => {
  it.each([['allied', true], ['allied', false], ['axis', true], ['axis', false]] as const)('officers of %s stay within their points (attack: %s)', (side, attack) => {
    for (const size of [110, 200, 280]) {
      const points = pointsFor(size, attack);
      const ids = suggestForce(NATION[side], attack, points);
      expect(ids.reduce((n, id) => n + sim.templates[id]!.cost, 0)).toBeLessThanOrEqual(points);
      expect(ids.length).toBeGreaterThan(4);
      const leaders = raise(ids, 'x', 5).map((t) => t.soldiers[0]!.name.split(' ').at(-1));
      expect(new Set(leaders).size).toBe(leaders.length);
    }
  });
});

describe('the area map', () => {
  it.each(Object.keys(campaign.campaigns))('%s has a front line without gaps, and every place is in its own region', (id) => {
    const def = campaign.campaigns[id]!;
    const grid = regionGrid(def);
    def.regions.forEach((r, i) => expect(regionAt(grid, r.centre), r.name).toBe(i));
    const state = campaign.start(id, 'allied', 1);
    const lines = frontLines(def, grid, state.holders);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.length).toBeLessThan(5);
    for (const l of lines) for (let i = 1; i < l.length; i++) expect(Math.hypot(l[i]!.x - l[i - 1]!.x, l[i]!.y - l[i - 1]!.y)).toBeLessThan(12);
  });
});

describe('names on the area map', () => {
  it('are short and tell the groups apart', () => {
    expect(shortGroup('Company E, 117th Infantry')).toBe('E/117');
    expect(shortGroup('3rd Company, Grenadier Regiment 984')).toBe('3/984');
    expect(shortGroup('Battlegroup Heintz')).toBe('Heintz');
    for (const id of Object.keys(campaign.campaigns)) {
      const names = campaign.start(id, 'allied', 1).groups.map((g) => shortGroup(g.name));
      expect(new Set(names).size).toBe(names.length);
    }
  });
});

describe('sounds', () => {
  it('has a sound for every weapon in the game', () => {
    const names = new Set(SOUNDS.map((s) => s.name));
    for (const id of Object.keys(sim.weapons)) {
      const sound = WEAPON_SOUND[id]?.sound;
      expect(sound, id).toBeDefined();
      expect(names.has(sound!) || (names.has(`${sound}-near`) && names.has(`${sound}-far`)), id).toBe(true);
    }
  });
});

describe('what hit them', () => {
  it('counts every man once, by the nearest thing that struck', () => {
    const at = { x: 10, y: 10 };
    const fall = (tick: number, soldier: string, side: 'allied' | 'axis', health: 'wounded' | 'dead', x = 10) => ({ tick, type: 'casualty' as const, at: { x, y: 10 }, soldier, team: 't', side, health });
    const shot = (tick: number, weapon: string, x: number, hit = true) => ({ tick, type: 'shot' as const, at, weapon, from: { x: 90, y: 90 }, to: { x, y: 10 }, fromLift: 1, toLift: 1, hit, shooter: 's' });
    const causes = countCauses([
      shot(5, 'mg42', 10), fall(5, 'a', 'allied', 'wounded'), shot(9, 'kar98k', 10), fall(9, 'a', 'allied', 'dead'),
      { tick: 100, type: 'explosion', at: { x: 30, y: 10 }, size: 'mortar' }, fall(101, 'b', 'allied', 'dead', 25), fall(103, 'c', 'axis', 'wounded', 36), shot(300, 'm1', 10, false), fall(301, 'd', 'axis', 'wounded'),
    ]);
    expect(Object.fromEntries(causes.map((c) => [c.group, [c.hit.allied, c.hit.axis]]))).toEqual({ Mortars: [1, 1], 'Machine guns': [1, 0], 'Something else': [0, 1] });
    expect(causes.at(-1)!.group).toBe('Something else');
  });
});

describe('what is said before a battle', () => {
  it('has words for every map, also with the roles turned', () => {
    for (const id of mapgen.mapIds().filter((x) => x !== 'testfield')) {
      expect(placeText(id).ground, id).not.toBe('');
      expect(placeText(id).turned, id).toBeDefined();
    }
  });
  it('points at the own line with an arrow that does not cover it', async () => {
    // Fromond has two start areas.
    for (const id of ['testfield', 'fromond']) {
      const map = await mapgen.loadMap(id);
      const own = startZones(map, 'defender').map((z) => z.outline);
      const wait = expected(map, false);
      expect(wait.comes.length, id).toBe(startZones(map, 'attacker').length);
      expect(wait.words, id).toMatch(/^They come from the /);
      for (const a of wait.comes) expect(own.some((o) => inside(a.to, o)), id).toBe(false);
      expect(expected(map, true).holds.length, id).toBe(own.length);
    }
  });
});

describe('the last page of a campaign', () => {
  it('tells every battle once and ends with the front where it stands', async () => {
    await loadCampaign('firstfive');
    const start = campaign.start('firstfive', 'allied', 4);
    let s = start;
    // Two days are enough, a whole campaign would keep everybody waiting.
    for (let i = 0; i < 6; i++) {
      const next = campaign.advance(s, campaign.plan!(s, 'allied'));
      s = next.state;
      for (const b of next.battles) s = campaign.finish(s, b, campaign.settle!(s, b));
    }
    expect(s.battles.length).toBeGreaterThan(0);
    const days = tellAgain(s, start.holders);
    expect(days.flatMap((d) => d.fights).length).toBe(s.battles.length);
    expect(days[0]!.before).toEqual(start.holders);
    expect(days.at(-1)!.after).toMatchObject(s.holders);
    for (const f of days.flatMap((d) => d.fights)) expect(['taken', 'not taken', 'held', 'lost', 'undecided']).toContain(f.word);
    expect(new Set(remembered(s).map((x) => x.man.id)).size).toBe(remembered(s).length);
  });
});
