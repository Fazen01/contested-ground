import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { mapgen } from '../../src/mapgen/index.ts';
import { campaign } from '../../src/campaign/index.ts';
import { quickSetup, sim } from '../../src/sim/index.ts';
import { remembered, tellAgain } from '../../src/ui/area/retell.ts';
import { freeCorner } from '../../src/ui/area/corner.ts';
import { whatHappened } from '../../src/ui/area/news.ts';
import { shortGroup } from '../../src/ui/area/names.ts';
import { newHonours } from '../../src/ui/area/honours.ts';
import { frontLines, regionAt, regionGrid } from '../../src/ui/area/areaSheet.ts';
import { fits } from '../../src/ui/game/kept.ts';
import { looks, teamLooks } from '../../src/ui/battle/look.ts';
import { knownAbout } from '../../src/ui/battle/intel.ts';
import { STAFF_NOTES, nextNote } from '../../src/ui/area/staff.ts';
import type { Desk } from '../../src/ui/area/staff.ts';
import { isWon } from '../../src/ui/game/record.ts';
import { afterwards } from '../../src/ui/game/afterwards.ts';
import { EnemyDiary } from '../../src/ui/game/enemyplan.ts';
import { pointsFor, raise, suggestForce, supportFor, templatesAt } from '../../src/ui/game/forces.ts';
import { lessonPlan } from '../../src/ui/game/lesson.ts';
import { causeIn, countCauses } from '../../src/ui/game/causes.ts';
import { expected, inside } from '../../src/ui/game/expected.ts';
import { placeText } from '../../src/ui/game/places.ts';
import { SURFACES, startZones } from '../../src/shared/index.ts';
import { BattleRun } from '../../src/ui/game/run.ts';
import { eyesOf, manState, needsHelp, teamLabel, tellApart } from '../../src/ui/game/words.ts';
import { ADVICE, nextAdvice } from '../../src/ui/battle/sergeant.ts';
import type { Watch } from '../../src/ui/battle/sergeant.ts';
import type { Post, SideView, SoldierView, TeamView, VehicleView } from '../../src/shared/index.ts';
import { placeWords } from '../../src/ui/battle/posts.ts';
import { apart, better, hostOf, others } from '../../src/ui/game/together.ts';
import { quickPlan } from '../../src/ui/game/quick.ts';
import { watchCard } from '../../src/ui/battle/settle.ts';
import { SOUNDS, WEAPON_SOUND } from '../../src/audio/sounds.ts';

const plan = async (seed: number) => {
  const setup = quickSetup(await mapgen.loadMap('testfield'), seed);
  return { setup, player: 'allied' as const, title: 'Test', briefing: { ground: '', goal: '', enemy: '' } };
};

describe('the wounded', () => {
  const man = (name: string, bleeding?: 'slow' | 'bad'): SoldierView => ({ id: name, name, role: 'rifleman', weapon: 'garand', at: { x: 0, y: 0 }, lift: 0, heading: 0, posture: 'prone', action: 'idle', health: 'down', nerve: 'steady', pinned: 0, tired: 0, rounds: 0, ...(bleeding && { bleeding }) });
  it('says who must be helped first', () => {
    expect(manState(man('Carl Olsen', 'bad')).text).toBe('Bleeds badly');
    expect(manState(man('Carl Olsen')).text).toBe('Badly hurt');
    expect(needsHelp([man('Carl Olsen', 'slow'), man('Joe Reed')])).toBeNull();
    expect(needsHelp([man('Carl Olsen', 'bad'), man('Joe Reed')])!.word).toBe('Olsen is bleeding');
    expect(needsHelp([man('Carl Olsen', 'bad'), man('Joe Reed', 'bad')])!.says).toMatch(/^Olsen and Reed will not last/);
  });
});

describe('a tank', () => {
  const tank = (more: Partial<VehicleView>): VehicleView => ({ type: 'sherman', at: { x: 0, y: 0 }, heading: 0, turretHeading: 0, speed: 0, state: 'ok', ...more });
  it('says when its crew sees little', () => {
    expect(eyesOf(tank({ open: true }))!.word).toBe('');
    expect(eyesOf(tank({}))!.word).toBe('Hatches shut');
    expect(eyesOf(tank({ type: Object.values(sim.vehicles).find((v) => v.armour.top.mm === 0)!.id }))!.word).toBe('Heads down');
    expect(eyesOf(tank({ state: 'burning' }))).toBeNull();
  });
});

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

  it('has the enemy somewhere else when it is fought again', async () => {
    const choice = { map: 'testfield', player: 'allied' as const, attack: true, hour: 6, weather: 'clear' as const, points: 200, odds: 1, style: 'steady', seed: 9 };
    const where = async (seed: number) => {
      const p = await quickPlan({ ...choice, seed }, raise(suggestForce(choice.map, 'allied', true, 200), 'o', 9));
      new BattleRun(p);
      return Object.values(p.setup.forces.axis.placement!).map((x) => x.at);
    };
    const first = await where(9);
    expect(await where(9)).toEqual(first);
    expect(await where(10)).not.toEqual(first);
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

describe('what is known about an enemy', () => {
  it('tells who could hit him, and only what our men know', async () => {
    const run = new BattleRun(await lessonPlan());
    const [bar, rifles] = run.view().own;
    run.order({ type: 'team', teams: [bar!.id], order: 'move', path: [{ x: 58, y: 65 }] });
    run.order({ type: 'team', teams: [rifles!.id], order: 'move', path: [{ x: 84, y: 64 }] });
    // Until somebody is clearly seen, and one of ours has him in his line of fire.
    const seen = () => { const v = run.view(); const c = v.contacts.find((x) => x.level === 'identified'); return c && { view: v, c, k: knownAbout(c, v, v.tick, run.battle) }; };
    let now = seen();
    for (let i = 0; i < 2500 && !now?.k.reach.length; i++) { run.step(); if (i % 5 === 0) now = seen(); }
    const { view, c, k } = now!;
    expect(k.title).toContain('rifle');
    expect(k.reach.length).toBeGreaterThan(0);
    for (const r of k.reach) { expect(view.own.some((t) => t.id === r.id)).toBe(true); expect(r.metres).toBeLessThan(200); }
    // Men at the first hedge look over it, and not at it.
    const far = { x: view.own[0]!.at.x, y: 100 };
    expect(teamLooks(run.battle, view.own[0]!.soldiers, far).clear).toBeGreaterThan(0.5);
    expect(looks(run.battle, view.own[0]!.at, { x: far.x, y: 160 }).clear).toBeLessThan(0.5);
    // Later, when nobody sees him: only the guess is left, and it says how old it is.
    const old = knownAbout({ ...c, team: undefined, level: 'suspected', uncertainty: 24 } as never, view, view.tick - 900, run.battle);
    expect(old.title).toBe('Infantry');
    expect(old.sure).toContain('2 min ago');
    expect(old.sure).toContain('within 25 metres');
  });
});

describe('forces', () => {
  // One ordinary place, one of the other front, and one where a side has lost its guns.
  const cases = ['hill192', 'novobuda', 'tikich', 'hill239', 'shanderovka', 'khilki', 'komarovka', 'zhurzhintsy', 'pochapintsy', 'airfield', 'lysyanka'].flatMap((map) => (['allied', 'axis'] as const).flatMap((side) => [[map, side, true], [map, side, false]] as const));
  it.each(cases)('on %s the officers of the %s stay within their points (attack: %s)', (map, side, attack) => {
    const there = templatesAt(map, side).map((t) => t.id);
    for (const size of [110, 200, 280]) {
      const points = pointsFor(map, size, attack);
      const ids = suggestForce(map, side, attack, points);
      expect(ids.filter((id) => !there.includes(id))).toEqual([]);
      expect(ids.reduce((n, id) => n + sim.templates[id]!.cost, 0)).toBeLessThanOrEqual(points);
      expect(ids.length).toBeGreaterThan(4);
      const leaders = raise(ids, 'x', 5).map((t) => t.soldiers[0]!.name.split(' ').at(-1));
      expect(new Set(leaders).size).toBe(leaders.length);
    }
  });
});

describe('what he had in mind', () => {
  it('tells his notes in plain words, with names instead of numbers, and repeats only the time', () => {
    const d = new EnemyDiary([{ id: 'c', name: 'The church', at: { x: 100, y: 100 }, radius: 20, value: 1 }]);
    const hear = (tick: number, ...plan: string[]) => d.listen(tick, { intent: `Hold The church (bold commander)`, plan, beliefs: [] });
    hear(600, '1:00 Shells on 120, 90 before the attack', '1:05 A team changes position');
    hear(1200, '2:00 Machine gun changes position');
    d.listen(6000, { intent: 'Pull out from The church (bold commander)', plan: ['9:00 Machine gun changes position', '10:00 Something quite new'], beliefs: [] });
    expect(d.who).toBe('A bold commander. His aim was to hold the church.');
    expect(d.notes.map((n) => n.text)).toEqual(['Has the ground near the church shelled before he attacks.', 'Moves a machine gun before we can silence it.', 'Something quite new.']);
    expect(d.notes[1]!.again).toEqual([5400]);
  });
});

describe('what comes with the post', () => {
  it('is told once: medals first, those of the dead before the others, then new ranks, and nothing that is still on its way or not ours', () => {
    const before = campaign.start('firstfive', 'allied', 3);
    const now = structuredClone(before);
    const mine = now.groups.find((g) => g.side === 'allied')!;
    const [a, b, c] = mine.teams[1]!.soldiers;
    const medal = { id: 'bronzeStar', day: '2', place: 'Hill 192', text: 'For bravery.' } as const;
    const honour = (m: typeof a, more: object) => ({ soldier: m!.id, name: m!.name, rank: m!.rank, group: mine.name, side: 'allied' as const, day: 4, given: true, ...more });
    // Medals for wounds are only on the man himself.
    b!.medals = [{ ...medal, id: 'purpleHeart' }];
    now.honours = [honour(b, { promoted: 'Sergeant' }), honour(a, { medal }), honour(c, { medal, posthumous: true }), honour(a, { medal: { ...medal, id: 'silverStar' }, given: false }), honour(a, { medal, side: 'axis' })];
    mine.teams[1]!.soldiers.splice(2, 1);
    const news = newHonours(before, now);
    expect(news.map((x) => [x.of.name, x.of.medal?.id ?? x.of.promoted, Boolean(x.man)])).toEqual([[c!.name, 'bronzeStar', false], [a!.name, 'bronzeStar', true], [b!.name, 'Sergeant', true]]);
    expect(newHonours(now, now)).toEqual([]);
  });
});

describe('the bar on the loading page', () => {
  it('follows the programs of the graphics card, never goes back, and gives the canvas back as it was', () => {
    vi.useFakeTimers();
    const ready = new Set<number>();
    const gl = { getExtension: () => ({ COMPLETION_STATUS_KHR: 1 }), linkProgram: () => undefined, getProgramParameter: (p: number) => ready.has(p) };
    const canvas = Object.create({ getContext: () => gl }) as HTMLCanvasElement;
    const told: number[] = [];
    const end = watchCard(canvas, (x) => told.push(x));
    const got = canvas.getContext('webgl2')!;
    for (let i = 1; i <= 8; i++) { got.linkProgram(i as unknown as WebGLProgram); if (i <= 4) ready.add(i); }
    vi.advanceTimersByTime(250);
    for (let i = 9; i <= 16; i++) got.linkProgram(i as unknown as WebGLProgram);
    vi.advanceTimersByTime(250);
    for (let i = 5; i <= 16; i++) ready.add(i);
    vi.advanceTimersByTime(250);
    end();
    vi.useRealTimers();
    expect(told).toEqual([0.5, 1]);
    expect(Object.hasOwn(canvas, 'getContext')).toBe(false);
  });
});

describe('the notes of the enemy commander', () => {
  /** Every text that `notes.push(...)` in src/ai can make: 5 for a number, one line for each branch. */
  const notes = readdirSync('src/ai').filter((f) => f.endsWith('.ts')).flatMap((f) => [...readFileSync(`src/ai/${f}`, 'utf8').matchAll(/notes\.push\((.+)\);/g)].flatMap((call) => {
    const arg = call[1]!;
    if (!arg.includes('`')) return [...arg.matchAll(/'([^']+)'/g)].map((m) => m[1]!);
    const text = arg.slice(arg.indexOf('`') + 1, arg.lastIndexOf('`'));
    const branch = (n: 1 | 2) => text.replace(/\$\{[^}]*\? '([^']*)' : '([^']*)'\}/g, (...m: string[]) => m[n]!).replace(/\$\{[^}]*\}/g, '5');
    return [branch(1), branch(2)];
  }));
  it('all have a sentence of their own', () => {
    const d = new EnemyDiary([]);
    expect(notes.length).toBeGreaterThan(30);
    expect(notes.filter((n) => d.known(n) === undefined)).toEqual([]);
  });
});

describe('the staff officer on the area map', () => {
  const desk: Desk = { given: 0, free: 4, attacks: [], guns: 0, chain: false, hungry: null, worn: null, phase: 'morning' };
  it('says what is missing, one thing at a time and each only once', () => {
    expect(nextNote(desk, [])?.id).toBe('area-orders');
    const attack = { ...desk, given: 1, attacks: [{ name: 'Hill 192', shells: false, helper: 'Company C' }], guns: 2 };
    expect(nextNote(attack, ['area-orders'])?.say(attack)).toContain('Hill 192');
    expect(nextNote(attack, ['area-orders', 'area-shells'])?.id).toBe('area-help');
    expect(nextNote(attack, STAFF_NOTES.map((n) => n.id))).toBeUndefined();
    expect(STAFF_NOTES.find((n) => n.id === 'area-shells')!.done({ ...attack, attacks: [{ ...attack.attacks[0]!, shells: true }] })).toBe(true);
  });
});

describe('what the sergeant says afterwards', () => {
  it('points at things that really happened, with a place and a moment, and at most four', async () => {
    const run = new BattleRun(await plan(5), true);
    while (!run.battle.result() && run.battle.tick < 18000) run.step();
    const said = afterwards(run);
    expect(said.length).toBeLessThanOrEqual(4);
    const { width, height } = run.plan.setup.map;
    for (const x of said) {
      expect(x.text).toMatch(/\.$/);
      if (x.tick === undefined) continue;
      expect(x.tick).toBeLessThanOrEqual(run.battle.tick);
      expect(x.at!.x > 0 && x.at!.x < width && x.at!.y > 0 && x.at!.y < height).toBe(true);
    }
  });
});

describe('who was where', () => {
  it('no Tiger near Saint-Lô, and no guns left at the river', () => {
    const has = (map: string, id: string) => templatesAt(map, id.startsWith('de') ? 'axis' : 'allied').some((t) => t.id === id);
    expect(has('hill192', 'deTiger') || has('hill192', 'suRifle') || has('novobuda', 'usRifle') || has('novobuda', 'deFallschirm')).toBe(false);
    expect(has('novobuda', 'deTiger') && has('hill192', 'deFallschirm') && has('novobuda', 'suT34')).toBe(true);
    expect(has('tikich', 'deMortar80') || has('tikich', 'deStug3')).toBe(false);
    expect(supportFor('tikich', 'axis', true, 200)).toEqual([]);
  });
});

describe('battles won at a place', () => {
  it('whoever defends has won when nobody has', () => {
    expect(isWon({ player: 'allied', attack: false }, { winner: 'none' })).toBe(true);
    expect(isWon({ player: 'allied', attack: true }, { winner: 'none' })).toBe(false);
    expect(isWon({ player: 'axis', attack: true }, { winner: 'axis' })).toBe(true);
    expect(isWon({ player: 'axis', attack: false }, { winner: 'allied' })).toBe(false);
  });
});

describe('a force that is remembered', () => {
  it('is only offered as long as it fits', () => {
    expect(fits([['usRifle', 0], ['usMg', 3]], 25)).toBe(true);
    expect(fits([['usRifle', 0], ['usMg', 3]], 24)).toBe(false);
    expect(fits([['notThereAnyMore', 0]], 100)).toBe(false);
    expect(fits([], 100)).toBe(false);
    expect(fits(Array.from({ length: 17 }, () => ['usScout', 0] as [string, number]), 1000)).toBe(false);
  });
});

describe('what has happened since then', () => {
  it('says who attacked whom, and leaves out what the result says anyway', () => {
    const day = ['The enemy attacks Grenadier Regiment 105 at Novo-Buda.', 'Heavy Tank Regiment Bäke sends help to Lysyanka.', 'The assault guns send help to Lysyanka.', 'Corps Detachment B sends help to Khilki.', 'Battlegroup of the 1st Panzer Division attacks Lysyanka.',
      'Novo-Buda: The attack came close, and stopped. We lost 39 men, they lost about 45.', 'Lysyanka: The attack came close, and stopped. We lost 36 men, they lost about 10.'];
    expect(whatHappened(day)).toEqual([day[0], day[5], day[3], day[4], day[6]]);
    const river = ['Tanks attack the Gniloy Tikich.', 'Patrols found nobody.', 'The Gniloy Tikich: They are across.'];
    expect(whatHappened(river)).toEqual([river[0], river[2], river[1]]);
    expect(whatHappened(Array.from({ length: 12 }, (_, i) => `${i} new men join Company A.`)).length).toBe(7);
  });
});

describe('a slip on the sheet', () => {
  it('lies in the corner where it hides least, and in its usual one when that makes no difference', () => {
    const slip = { w: 400, h: 200 };
    const thing = (x: number, y: number, worth: number) => ({ x, y, worth, wide: 40 });
    expect(freeCorner([], slip, 1000, 20)).toBe('top-left');
    expect(freeCorner([thing(200, 100, 4), thing(800, 100, 1), thing(800, 900, 2)], slip, 1000, 20)).toBe('bottom-left');
    expect(freeCorner([thing(200, 100, 4), thing(800, 100, 1), thing(800, 900, 2)], slip, 1000, 20, 'top-left', ['bottom-left'])).toBe('top-right');
    expect(freeCorner([], slip, 1000, 20, 'bottom-left')).toBe('bottom-left');
    // A name that reaches under the slip counts as well.
    expect(freeCorner([thing(450, 100, 1)], slip, 1000, 20)).toBe('top-right');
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
    expect(['badly wounded by a bullet from an MP 40', 'killed by machine-gun fire', 'Hit 2 men, slightly wounded by the fire', 'killed by a bullet from a Karabiner 98k', 'Looked after a friend', 'badly wounded by a bullet from a Satchel charge', 'killed by a 3 kg charge'].map(causeIn))
      .toEqual(['Submachine guns', 'Machine guns', 'Burning fields', 'Rifles', null, 'Explosives', 'Explosives']);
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
  it('tells every battle once, in words from our side, and ends with the front where it stands', () => {
    const start = campaign.start('firstfive', 'allied', 4);
    const theirs = campaign.campaigns['firstfive']!.regions.filter((r) => !r.base && start.holders[r.id] === 'axis').map((r) => r.id);
    const [a, b] = [theirs[0]!, theirs[1]!];
    const losses = { dead: 2, wounded: 3, captured: 1, vehicles: 0 };
    const fight = (day: number, region: string, winner: 'allied' | 'axis' | 'none') => ({ day, phase: 'morning' as const, region, result: {
      winner, how: 'withdrawal' as const, summary: 'It was hard.', durationTicks: 9000, teams: { allied: [], axis: [] }, losses: { allied: losses, axis: { ...losses, dead: 5 } }, places: [], highlights: [],
      scars: { craters: [], buildings: [], gaps: [], wrecks: [], trenches: [], tracks: [] } } });
    const end = { ...start, day: 5, holders: { ...start.holders, [a]: 'axis' as const, [b]: 'allied' as const }, battles: [fight(1, a, 'axis'), fight(2, a, 'allied'), fight(2, b, 'none'), fight(3, a, 'allied'), fight(4, a, 'axis')] };
    const days = tellAgain(end, start.holders);
    expect(days.map((d) => d.fights.map((f) => f.word))).toEqual([['not taken'], ['taken', 'undecided'], ['held'], ['lost'], []]);
    expect(days[0]!.before).toEqual(start.holders);
    expect(days[2]!.after[a]).toBe('allied');
    expect(days.at(-1)!.after).toMatchObject(end.holders);
    expect(days[1]!.fights[0]).toMatchObject({ ours: 6, theirs: 9, tone: 'good' });
  });
  it('remembers those with the most in their books, each once', () => {
    const s = structuredClone(campaign.start('firstfive', 'allied', 4));
    const men = s.groups.filter((g) => g.side === 'allied').flatMap((g) => g.teams.flatMap((t) => t.soldiers));
    const deed = (text: string) => ({ day: '2', place: 'Hill 192', text });
    men[7]!.history.push(deed('Hit 4 men'), deed('Took over the team'), deed('Brought in a prisoner'));
    men[3]!.history.push(deed('Hit, but stayed with the company'), deed('Hit, but stayed with the company'));
    expect(remembered(s).map((x) => x.man.id)).toEqual([men[7]!.id, men[3]!.id]);
  });
});

describe('names of teams', () => {
  const team = (id: string, ...names: string[]) => ({ id, name: 'Rifle team', soldiers: names.map((name) => ({ name })) }) as unknown as TeamView;
  it('stay when the leader is gone, and tell two leaders of one name apart', () => {
    const teams = [team('a', 'Harold Tobin', 'Carl Romano'), team('b', 'Earl Hughes'), team('c', 'Roy Hughes')];
    tellApart(teams);
    expect(teams.map(teamLabel)).toEqual(['Rifles Tobin', 'Rifles E. Hughes', 'Rifles R. Hughes']);
    expect(teamLabel(team('a', 'Carl Romano'))).toBe('Rifles Tobin');
    tellApart([]);
    expect(teamLabel(team('b', 'Earl Hughes'))).toBe('Rifles Hughes');
  });
});

describe('the place at the end of the way', () => {
  const post = (behind: Post['behind'], cover = behind === 'open' ? 0.1 : 0.8): Post => ({ at: { x: 0, y: 0 }, behind, cover });
  it('is told in a few words', () => {
    expect(placeWords([])).toBeNull();
    expect(placeWords([post('bank'), post('bank'), post('bank')])).toEqual({ text: 'All behind the bank', bad: false });
    expect(placeWords([post('bank'), post('bank'), post('open')])).toEqual({ text: '2 of 3 behind the bank', bad: false });
    expect(placeWords([post('bank'), post('wall'), post('hole'), post('open')])).toEqual({ text: '3 of 4 in cover', bad: false });
    expect(placeWords([post('bank'), post('open'), post('open'), post('open')])).toEqual({ text: '1 of 4 behind the bank', bad: true });
    expect(placeWords([post('hedge', 0.2), post('open')])).toEqual({ text: 'Nothing to lie behind there', bad: true });
    expect(placeWords([post('house')])?.text).toBe('In the house');
  });
});

describe('two small teams', () => {
  const man = (health = 'fit', weapon = 'm1garand') => ({ health, nerve: 'steady', weapon });
  const team = (id: string, x: number, men: ReturnType<typeof man>[], more: object = {}) => ({ id, name: 'Rifle team', template: 'usRifle', kind: 'rifle', at: { x, y: 0 }, soldiers: men, ...more }) as unknown as TeamView;
  const three = [man(), man(), man(), man('dead'), man('down')];
  const mortar = Object.values(sim.weapons).find((w) => w.kind === 'mortar')!.id;
  it('may become one, as long as a sergeant can lead them', () => {
    const [a, b, big] = [team('a', 0, three), team('b', 40, three), team('big', 10, Array.from({ length: 8 }, () => man()))];
    expect(apart(a, b)).toBeNull();
    expect(apart(a, big)).toBe('11 men are too many for one sergeant');
    expect(others(a, [a, big, b])).toEqual([b]);
    expect(better(a, [a, b])).toBe(true);
    // Nobody close by, nobody lost, a crew with its mortar, the command: no button.
    expect(better(a, [a, team('b', 400, three)])).toBe(false);
    expect(better(team('a', 0, [man(), man()]), [b])).toBe(false);
    expect(better(team('a', 0, [man('fit', mortar), man('dead')]), [b])).toBe(false);
    expect(better(team('a', 0, three, { kind: 'platoonHq' }), [b])).toBe(false);
  });
  it('whoever has joined others is found where he is now', () => {
    const [a, b, c] = [team('a', 0, three, { joined: 'b' }), team('b', 5, three, { joined: 'c' }), team('c', 9, three)];
    expect(hostOf(a, [a, b, c])).toBe(c);
    expect(others(c, [a, b, c])).toEqual([]);
  });
});

describe('the sergeant', () => {
  const team = (o: object) => ({ id: 'a', at: { x: 0, y: 0 }, ammo: 1, inCommand: true, soldiers: [{ health: 'fit', nerve: 'steady', pinned: 0 }], ...o }) as unknown as TeamView;
  const watch = (own: TeamView[], o: object = {}): Watch => ({ view: { own, contacts: [], tick: 100 } as unknown as SideView, speed: 1, quiet: 0, selected: [], orders: 0, signals: false, guns: { waiting: false, used: false }, morale: 0.9, ...o });
  const calm = { shells: 0, down: false };
  it('is silent as long as nothing is new', () => {
    expect(nextAdvice(watch([team({})]), calm, [])).toBeUndefined();
  });
  it('says the pressing thing first, and nothing twice', () => {
    const w = watch([team({ soldiers: [{ health: 'fit', nerve: 'steady', pinned: 0.9 }], ammo: 0.1 })]);
    expect(nextAdvice(w, { shells: 2, down: false }, [])?.id).toBe('shells');
    expect(nextAdvice(w, { shells: 2, down: false }, ['shells'])?.id).toBe('pinned');
    expect(nextAdvice(w, calm, ['pinned'])?.id).toBe('ammo');
    expect(nextAdvice(w, calm, ADVICE.map((a) => a.id))).toBeUndefined();
  });
  it('explains an offer while it is there, and what a small team can do', () => {
    expect(nextAdvice(watch([team({})]), { ...calm, offer: true }, [])?.id).toBe('offer');
    const hit = (id: string, x: number) => team({ id, template: 'usRifle', at: { x, y: 0 }, soldiers: [{ health: 'fit', nerve: 'steady', pinned: 0, weapon: 'm1' }, { health: 'dead' }] });
    expect(nextAdvice(watch([hit('a', 0), hit('b', 30)]), calm, [])?.id).toBe('join');
  });
  it('has names that do not repeat', () => {
    expect(new Set(ADVICE.map((a) => a.id)).size).toBe(ADVICE.length);
  });
});

describe('maps on paper', () => {
  it('draw every kind of ground there is', () => {
    const sheet = readFileSync('src/ui/parts/sheet.ts', 'utf8');
    const pocket = readFileSync('src/ui/parts/pocket.ts', 'utf8');
    expect(SURFACES.filter((s) => s !== 'grass' && !sheet.includes(`'${s}'`))).toEqual([]);
    // The small map leaves out what is no different from its surroundings, but never what hides somebody.
    expect(['wheat', 'tallGrass', 'orchardFloor', 'reeds'].filter((s) => (pocket.match(new RegExp(`${s}: \\[`, 'g')) ?? []).length !== 2)).toEqual([]);
  });
});
