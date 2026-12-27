import { describe, expect, it } from 'vitest';
import { ai } from '../../src/ai/index.ts';
import { createRng, dist } from '../../src/shared/index.ts';
import { quickSetup, sim } from '../../src/sim/index.ts';
import type { DrillTeam } from './drill.ts';
import { bocageGround, ground, laneGround, openGround } from './grounds.ts';
import { play } from './play.ts';
import { LIMIT, gunAt, often, platoon, riflesAt, shielded } from './situations.ts';

const lane = laneGround();
const open = openGround();
const bocage = bocageGround();

describe('attack', () => {
  it('uses the sunken lane or smoke instead of the open field in front of a machine gun', () => {
    often(10, 9, (seed) => {
      const crossed = new Map<string, boolean>();
      play({ map: lane, seed, teams: [...platoon(125, 45), gunAt(230, 302), riflesAt(190, 302, 'x')] }, { allied: '' }, 18, (b) => {
        const gun = b.pieces.find((p) => p.id === 'gun')!;
        for (const p of b.pieces) {
          if (p.side !== 'allied' || p.men === 0 || p.at.y < 160 || crossed.has(p.id)) continue;
          crossed.set(p.id, b.t.sees(gun.at, p.at) < 0.3 || shielded(b, gun.at, p.at) || gun.men === 0 || gun.pinned > 0.6);
        }
      });
      const all = [...crossed.values()];
      return all.length >= 2 && all.filter(Boolean).length >= all.length * 0.7;
    });
  }, LIMIT);

  it('lays smoke or silences the guns before it crosses open ground without cover', () => {
    often(10, 8, (seed) => {
      const crossed = new Map<string, boolean>();
      play({ map: open, seed, teams: [...platoon(200, 175), gunAt(200, 302), gunAt(290, 302, 'gun2')] }, { allied: '' }, 18, (b) => {
        const guns = b.pieces.filter((p) => p.side === 'axis' && p.men > 0 && p.pinned < 0.6);
        for (const p of b.pieces) {
          if (p.side !== 'allied' || p.men === 0 || p.at.y < 215 || crossed.has(p.id)) continue;
          crossed.set(p.id, guns.filter((g) => b.t.sees(g.at, p.at) > 0.3 && !shielded(b, g.at, p.at)).length < 2);
        }
      });
      return [...crossed.values()].filter(Boolean).length >= crossed.size * 0.6;
    });
  }, LIMIT);

  it('pins a post in the way and takes it from the side', () => {
    // One squad in the last hedge before the farm. There are hedges on both sides to go around by.
    often(8, 6, (seed) => {
      let side = false;
      let front = 0;
      let there = false;
      const { battle } = play({ map: bocage, seed, teams: [...platoon(250, 316), riflesAt(262, 402, 'squad')] }, { allied: 'steady' }, 20, (b, o) => {
        there ||= o.allied?.attack?.stage === 'hold';
        const e = b.pieces.find((p) => p.id === 'squad')!;
        if (e.men === 0 || e.gone) return;
        for (const p of b.pieces) {
          if (p.side !== 'allied' || p.men === 0 || dist(p.at, e.at) > 50) continue;
          // More to the side than in front: he is being taken from the flank while somebody else shoots.
          if (Math.abs(p.at.x - e.at.x) > (e.at.y - p.at.y) * 0.8 && b.pieces.some((q) => q !== p && q.side === 'allied' && b.tick - q.fired < 100)) side = true;
        }
      });
      for (const l of battle.losses) if (l.side === 'allied') front++;
      const squad = battle.pieces.find((p) => p.id === 'squad')!;
      // Or they have gone around him so far that they stand in the farm behind him, and hardly anybody was hit.
      return ((squad.men === 0 || squad.gone || squad.nerve < 0.3 || battle.result()?.winner === 'allied') && side && front <= 12) || (there && front <= 8);
    });
  }, LIMIT);

  it('fires at a hedge where somebody may lie before the first squad crosses the field', () => {
    // Nobody has been seen. But the hedge on the other side is the last one before the farm, and it looks right over the field.
    often(6, 5, (seed) => {
      let before = 0;
      let most = 0;
      let across = false;
      play({ map: bocage, seed, teams: [...platoon(250, 316), riflesAt(262, 402, 'squad')] }, { allied: 'steady' }, 12, (b) => {
        if (across || b.tick % 10 !== 0) return;
        const e = b.pieces.find((p) => p.id === 'squad')!;
        before += b.pieces.filter((p) => p.side === 'allied' && p.aim && p.order === 'fire' && Math.abs(p.aim.y - e.at.y) < 25).length;
        const open = b.pieces.filter((p) => p.side === 'allied' && p.men > 0 && p.at.y > 332 && p.at.y < 392).length;
        most = Math.max(most, open);
        across = b.pieces.some((p) => p.side === 'allied' && p.men > 0 && dist(p.at, e.at) < 45);
      });
      // Half a minute of fire from two teams at least, and never the whole platoon in the open.
      return (!across || before >= 60) && most <= 4;
    });
  }, LIMIT);

  it('does not send teams to and fro on a long quiet march', () => {
    const map = ground({ id: 'long', width: 400, height: 760, lines: [['bocage', [{ x: 0, y: 60 }, { x: 400, y: 60 }], [{ from: 180, to: 186, kind: 'gate' }]], ['hedge', [{ x: 0, y: 690 }, { x: 400, y: 690 }]]],
      places: [['farm', 200, 715]], attacker: [0, 0, 400, 50], defender: [0, 560, 400, 760] });
    const { battle } = play({ map, seed: 3, teams: [...platoon(200, 40), gunAt(20, 745)] }, { allied: 'steady' }, 9);
    const start = new Map(platoon(200, 40).map((p) => [p.id, p.at]));
    // Every order to march must lead further from the start than the one before, apart from small shifts along the hedge.
    for (const [id, from] of start) {
      let far = 0;
      for (const o of battle.orders) {
        if (o.order.type !== 'team' || !o.order.teams.includes(id) || !o.order.path?.length || o.order.order === 'fire' || o.order.order === 'smoke') continue;
        const end = o.order.path[o.order.path.length - 1]!;
        const d = dist(end, from);
        expect(d, `${id} is sent back at ${Math.round(o.tick / 10)} s`).toBeGreaterThan(far - 60);
        far = Math.max(far, d);
      }
      if (id !== 'mg') expect(far, `${id} never left`).toBeGreaterThan(120);
    }
  }, LIMIT);

  it('does not take slow teams for dead ones', () => {
    // Nobody shoots. Two of six teams sink into the mud far behind while the others are on their way.
    const map = ground({ id: 'mud', width: 400, height: 760, lines: [['hedge', [{ x: 0, y: 250 }, { x: 400, y: 250 }]], ['hedge', [{ x: 0, y: 690 }, { x: 400, y: 690 }]]], places: [['farm', 200, 715]], attacker: [0, 0, 400, 50], defender: [0, 560, 400, 760] });
    const teams = Array.from({ length: 6 }, (_, i): DrillTeam => ({ id: `r${i}`, side: 'allied', kind: 'rifle', at: { x: 150 + i * 20, y: 40 } }));
    let mud: string[] = [];
    play({ map, seed: 3, teams: [...teams, gunAt(20, 745)] }, { allied: 'steady' }, 5, (b, o) => {
      const main = o.allied!.attack!.main;
      if (mud.length === 0 && main.phase === 'lead') mud = main.teams.slice(0, 2);
      for (const p of b.pieces) if (mud.includes(p.id)) p.at = { x: 390, y: 10 };
      expect(main.phase, `${Math.round(b.tick / 10)} s`).not.toBe('stuck');
      expect(main.phase).not.toBe('closed');
    });
    expect(mud.length).toBe(2);
  }, LIMIT);

  it('gives up before the company is destroyed', () => {
    often(10, 9, (seed) => {
      const few: DrillTeam[] = [riflesAt(180, 175, 'r1', 'allied'), riflesAt(220, 175, 'r2', 'allied')];
      const wall = [120, 160, 200, 240, 280].map((x, i) => gunAt(x, 302, `gun${i}`));
      const { battle, result } = play({ map: open, seed, teams: [...few, ...wall] }, { allied: '' }, 30);
      return battle.pieces.filter((p) => p.side === 'allied').reduce((a, p) => a + p.men, 0) >= 4 && result?.winner !== 'allied';
    });
  }, LIMIT);

  it('cannot tell where hidden enemies are', () => {
    const go = (x: number) => JSON.stringify(play({ map: bocage, seed: 5, teams: [...platoon(250, 45), gunAt(x, 402)] }, { allied: 'steady' }, 3).battle.orders);
    expect(go(100)).toBe(go(380));
  }, LIMIT);
});

describe('submachine gunners on tanks', () => {
  it('ride behind the riflemen to the last cover, get off there, and do not ride into the village', () => {
    // Open ground, so that the tanks get through. The real battle rules, because only they know how to climb on a tank.
    const map = ground({ id: 'steppe', height: 520, lines: [['hedge', [{ x: 0, y: 260 }, { x: 400, y: 260 }], []], ['hedge', [{ x: 0, y: 380 }, { x: 400, y: 380 }], []]], houses: [[195, 460, 14, 9]],
      places: [['village', 200, 455]], defender: [0, 400, 400, 520] });
    const setup = quickSetup(map, 3, 2);
    const raise = (list: string[], prefix: string) => list.map((x, i) => sim.raiseTeam(x, `${prefix}${i + 1}`, createRng(i + 1)));
    setup.attacker = 'allied';
    setup.startHour = 12;
    setup.weather = 'clear';
    setup.forces = {
      allied: { teams: raise(['suPlatoonHq', 'suRifle', 'suRifle', 'suRifle', 'suRifle', 'suSmg', 'suT34'], 'su'), reserves: [], support: [], morale: 0.8, digIn: 0 },
      axis: { teams: raise(['deRifle', 'deGrenadier', 'deRifle', 'deGrenadier'], 'de'), reserves: [], support: [], morale: 0.8, digIn: 0 },
    };
    for (const side of ['allied', 'axis'] as const) setup.forces[side].placement = ai.deploy!(side, setup, setup.forces[side].teams, sim.templates, createRng(9));
    const b = sim.createBattle(setup);
    const officer = ai.createCommander('allied', setup, createRng(5));
    const rode: number[] = [];
    while (b.tick < 16000 && !b.result()) {
      if (b.tick % 10 === 0) {
        const view = b.view('allied');
        for (const o of officer.think(view)) b.order('allied', o);
        const tank = view.own.find((x) => x.vehicle)!;
        if (view.own.some((x) => x.rides === tank.id)) rode.push(dist(tank.vehicle!.at, map.places[0]!.at));
        else if (rode.length > 0 && rode[rode.length - 1]! < 250) break;
      }
      b.step();
    }
    expect(rode[0]).toBeGreaterThan(300);
    expect(rode[rode.length - 1]).toBeLessThan(200);
    expect(rode[rode.length - 1]).toBeGreaterThan(50);
  }, 30000);
});
