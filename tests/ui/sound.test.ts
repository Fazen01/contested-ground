import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { audio } from '../../src/audio/index.ts';
import { SOUNDS, VOICE_LINES, WEAPON_SOUND } from '../../src/audio/sounds.ts';
import type { BattleEvent, BattleMap, Contact, SideView } from '../../src/shared/index.ts';

/** Nobody can listen here, so the parts that speak to the browser are replaced, and what would be heard is written down. */
type Heard = { name: string; at?: { x: number; y: number }; until?: number; gain?: number };
const inside = audio as unknown as { ctx: { state: string; currentTime: number }; out: Record<string, unknown>; emit: (name: string, o?: Heard) => boolean; loop: (key: string, w: Heard) => void };
let heard: Heard[] = [];
let lasting: Map<string, Heard>;
const names = () => heard.map((x) => x.name);
const listener = { at: { x: 100, y: 100 }, width: 150 };
const map = {
  id: 'x', width: 200, height: 200, season: 'summer', surface: new Uint8Array(200 * 200), views: [], places: [], zones: [], trees: [], props: [],
  buildings: [{ id: 'b', walls: 'stone', outline: [{ x: 120, y: 100 }, { x: 130, y: 100 }, { x: 130, y: 110 }, { x: 120, y: 110 }] }],
  lines: [{ id: 'hedge', kind: 'bocage', points: [{ x: 0, y: 150 }, { x: 200, y: 150 }] }, { id: 'wall', kind: 'stoneWall', points: [{ x: 60, y: 0 }, { x: 60, y: 200 }] }],
} as unknown as BattleMap;
const look = (tick: number, contacts: Partial<Contact>[] = []): SideView => ({ side: 'allied', tick, hour: 12, weather: 'clear', map, own: [], contacts, places: [], support: [], smoke: [], fires: [], scars: { wrecks: [] } }) as unknown as SideView;

beforeEach(() => {
  audio.leave();
  heard = [];
  lasting = new Map();
  const gain = { gain: { setTargetAtTime: () => undefined } };
  inside.ctx = { state: 'running', currentTime: (inside.ctx?.currentTime ?? 0) + 1000 };
  inside.out = { battle: gain, voices: gain, ambient: gain, ui: gain };
  inside.emit = (name, o) => { if (!name.startsWith('once-')) heard.push({ ...o, name }); return true; };
  inside.loop = (key, w) => { lasting.set(key, w); };
});

describe('what is heard', () => {
  it('a tank nobody sees, from where the men believe it is, until it has been quiet for a while', () => {
    const tank = { id: 'a1', at: { x: 180, y: 190 }, guess: 'vehicle', level: 'sound', lastSeenTick: 500, uncertainty: 40 } as const;
    audio.follow(look(520, [tank]), listener, false);
    expect(lasting.get('heard-a1')).toMatchObject({ name: 'engine-de', at: { x: 180, y: 190 } });
    lasting.clear();
    audio.follow(look(700, [tank]), listener, false);
    expect(lasting.has('heard-a1')).toBe(false);
  });
  it('somebody in the dark: one small noise each time our men notice him, and none in a firefight', () => {
    const man = { id: 'a2', at: { x: 90, y: 140 }, guess: 'unknown', level: 'sound', lastSeenTick: 500, uncertainty: 20 } as const;
    audio.follow(look(505, [man]), listener, false);
    audio.follow(look(508, [man]), listener, false);
    expect(names()).toEqual(['noise-men']);
    inside.ctx.currentTime += 10;
    audio.play([{ type: 'shot', tick: 600, at: { x: 0, y: 0 }, weapon: 'm1', from: { x: 100, y: 90 }, to: { x: 0, y: 0 }, fromLift: 1, toLift: 1, hit: false, shooter: 's' }], listener);
    heard = [];
    audio.follow(look(605, [{ ...man, lastSeenTick: 600 }]), listener, false);
    expect(names()).toEqual([]);
  });
  it('after the last shot: first nothing but wind, then slowly the birds, and within a minute something is alive again', () => {
    const shot: BattleEvent = { type: 'shot', tick: 600, at: { x: 0, y: 0 }, weapon: 'm1', from: { x: 100, y: 90 }, to: { x: 0, y: 0 }, fromLift: 1, toLift: 1, hit: false, shooter: 's' };
    audio.follow(look(1), listener, false);
    audio.play([shot], listener);
    const alive: string[] = [];
    inside.emit = (name) => { alive.push(name); return true; };
    audio.over();
    const birds: number[] = [];
    for (let s = 0; s < 60; s++) { audio.follow(look(700 + s * 10), listener, false); birds.push(lasting.get('birds')!.gain!); inside.ctx.currentTime += 1; }
    expect(birds[3]).toBeLessThan(0.1);
    expect(birds[50]).toBeGreaterThan(birds[15]! * 2);
    expect(alive.some((n) => n.startsWith('once-'))).toBe(true);
  });
  it('a shell ends its whistle when it lands, also when time runs fast, and one for somebody else passes overhead', () => {
    const shell = (x: number): BattleEvent => ({ type: 'incoming', tick: 1, at: { x, y: 100 }, size: 'heavy', ticks: 12 });
    audio.play([shell(120)], { ...listener, pace: 2 });
    expect(heard).toMatchObject([{ name: 'incoming', until: 0.6 }]);
    heard = [];
    audio.play([shell(400), shell(410)], listener);
    expect(names()).toEqual(['overhead']);
  });
  it('a man who bleeds is heard until somebody is with him, but not between shots', () => {
    const man = (bleeding?: string) => ({ ...look(1), own: [{ id: 't', side: 'allied', at: { x: 100, y: 100 }, status: { text: '' }, soldiers: [{ id: 's', health: 'down', at: { x: 100, y: 100 }, ...(bleeding && { bleeding }) }] }] }) as never;
    const minute = (v: never) => { heard = []; for (let s = 0; s < 60; s++) { inside.ctx.currentTime += 1; audio.follow(v, listener, false); } return names().filter((n) => n === 'groan').length; };
    expect(minute(man('bad'))).toBeGreaterThan(3);
    expect(minute(man('bad'))).toBeLessThan(6);
    expect(minute(man())).toBe(0);
  });
  it('somebody who whispers behind the hedge is heard from there', () => {
    audio.play([{ type: 'shout', tick: 1, at: { x: 100, y: 300 }, team: 't', side: 'allied', importance: 3, text: 'Earl Hughes raises his hand. Somebody is whispering in German on the other side of the hedge, to the east. Fifteen metres. Grenades?' }], listener);
    expect(heard).toMatchObject([{ name: 'whisper', at: { x: 115 } }]);
  });
  it('aircraft are over the place a moment before their bombs', () => {
    audio.play([{ type: 'aircraft', tick: 1, at: { x: 100, y: 300 }, ticks: 110, heading: 0 }], listener);
    expect(heard).toMatchObject([{ name: 'aircraft', until: 13.8 }]);
  });
  it('a tank in a hedge, a wall that falls, and nothing twice when it was blown open', () => {
    audio.follow(look(1), listener, false);
    const broken = (line: string): BattleEvent => ({ type: 'lineBroken', tick: 1, at: { x: 90, y: 150 }, line, from: 0, to: 4 });
    audio.play([broken('hedge'), broken('wall')], listener);
    expect(names()).toEqual(['hedge-break', 'collapse']);
    heard = [];
    audio.play([{ type: 'explosion', tick: 1, at: { x: 91, y: 150 }, size: 'charge' }, broken('hedge')], listener);
    expect(names()).not.toContain('hedge-break');
  });
  it('the cry of one of theirs comes from their side, in their language', () => {
    audio.play([{ type: 'shout', tick: 1, at: { x: 100, y: 100 }, team: 't', side: 'allied', text: '"Sanitäter!" Somebody to the north calls for help. We have hit one', importance: 1 }], listener);
    expect(heard).toMatchObject([{ name: 'voice-de-hit' }]);
    expect(heard[0]!.at!.y).toBeGreaterThan(140);
  });
  it('close to the shooting the wind goes, and it comes back slowly afterwards', () => {
    const asked: number[] = [];
    inside.out['ambient'] = { gain: { setTargetAtTime: (v?: number) => { asked.push(v!); } } } as never;
    audio.follow(look(1), listener, false);
    audio.play([{ type: 'shot', tick: 1, at: { x: 0, y: 0 }, weapon: 'm1', from: { x: 100, y: 90 }, to: { x: 0, y: 0 }, fromLift: 1, toLift: 1, hit: false, shooter: 's' }], listener);
    audio.follow(look(2), listener, false);
    inside.ctx.currentTime += 4;
    audio.follow(look(42), listener, false);
    expect(asked[1]!).toBeLessThan(asked[0]! / 2);
    expect(asked[2]).toBe(asked[0]);
  });
  it('a man who is hit cries out first, and then somebody calls for help', () => {
    const luck = vi.spyOn(Math, 'random').mockReturnValue(0.3);
    audio.play([{ type: 'casualty', tick: 1, at: { x: 100, y: 100 }, side: 'allied', team: 't', soldier: 's', health: 'down' }], listener);
    luck.mockRestore();
    expect(names()).toEqual(['voice-us-pain', 'voice-us-hit']);
  });
  it('men answer an order, call out what they see and throw, and keep their mouths shut at night until the first shot', () => {
    const tanks = { ...look(1), own: [{ id: 't', at: { x: 100, y: 100 }, soldiers: [{ id: 's', health: 'fit', action: 'idle' }], status: { text: '' } }] } as unknown as SideView;
    const seen: BattleEvent = { type: 'contact', tick: 1, at: { x: 100, y: 190 }, side: 'allied', contact: 'a1', level: 'seen' };
    audio.follow(tanks, listener, false);
    audio.answer(true, 'move', { x: 100, y: 100 }, listener);
    inside.ctx.currentTime += 2;
    audio.play([seen], listener);
    expect(names()).toEqual(['voice-us-yes', 'voice-us-contact']);
    heard = [];
    audio.leave();
    inside.ctx.currentTime += 100;
    audio.follow({ ...tanks, hour: 1 }, listener, false);
    audio.answer(true, 'move', { x: 100, y: 100 }, listener);
    audio.play([seen], listener);
    expect(names()).toEqual([]);
  });
  it('bullets ring on stone', () => {
    audio.follow(look(1), listener, false);
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) audio.play([{ type: 'shot', tick: i, at: { x: 0, y: 0 }, weapon: 'm1', from: { x: 100, y: 20 }, to: { x: 120, y: 105 }, fromLift: 1, toLift: 1, hit: false, shooter: 's' }], listener);
    for (const n of names()) seen.add(n);
    expect(seen).toContain('hit-stone');
    expect(seen).not.toContain('hit-earth');
  });
  it('every sound on the list is played by somebody, so nobody records one for nothing', () => {
    const text = readFileSync('src/audio/index.ts', 'utf8') + JSON.stringify(WEAPON_SOUND);
    const made = /^(voice|engine|blast|ui|kit|steps)-/;
    const said = new Set([...readFileSync('src/audio/lines.ts', 'utf8').matchAll(/, '([a-z]+)'\]/g), ...text.matchAll(/voice\([^;]*?'([a-z]+)'/g), ...text.matchAll(/(?:shaken|frozen|fleeing|surrendered): '([a-z]+)'/g)].map((m) => m[1]!));
    expect(Object.keys(VOICE_LINES).filter((v) => !said.has(v))).toEqual([]);
    expect(SOUNDS.map((d) => d.name).filter((n) => !made.test(n) && ![n, n.replace(/-(near|far)$/, '')].some((x) => text.includes(`'${x}'`) || text.includes(`"${x}"`)))).toEqual([]);
  });
});
