import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { examine, lengthOf, split, tidy } from '../../src/audio/check.ts';
import type { Take } from '../../src/audio/check.ts';
import { fromNear } from '../../src/audio/far.ts';
import { BATTLE } from '../../src/audio/index.ts';
import { losesOnSmall, withOvertones } from '../../src/audio/small.ts';
import { loudness, weigh } from '../../src/audio/loud.ts';
import { credit } from '../../src/audio/credits.ts';
import { ruleFor } from '../../src/audio/lines.ts';
import { box, wav } from '../../src/audio/ogg.ts';
import { SCENE_LIST, makeScene } from '../../src/audio/scenes.ts';
import { SOUNDS, WEAPON_SOUND, belongs } from '../../src/audio/sounds.ts';
import { synth } from '../../src/audio/synth.ts';

const RATE = 48000;
const sound = (name: string) => SOUNDS.find((s) => s.name === name)!;
const quiet = (s: number) => new Float32Array(Math.round(s * RATE));
/** A shot: loud at once, then dying away. */
const shot = (loud: number, long = 0.6) => quiet(long).map((_, i) => loud * Math.exp((-i / RATE) * 9) * Math.sin(i * 0.7));
const join = (...p: Float32Array[]) => { const out = new Float32Array(p.reduce((a, x) => a + x.length, 0)); p.reduce((at, x) => { out.set(x, at); return at + x.length; }, 0); return out; };
const take = (...parts: Float32Array[]): Take => ({ parts, rate: RATE });
const said = (t: Take, name: string) => examine(t, sound(name)).map((r) => r.text).join(' | ');
const peak = (t: Take) => Math.max(...t.parts.map((p) => p.reduce((a, v) => Math.max(a, Math.abs(v)), 0)));

describe('sound bench', () => {
  it('says what is wrong with a recording and mends it', () => {
    const t = take(join(quiet(0.3), shot(0.2), quiet(0.8)), join(quiet(0.3), shot(0.1), quiet(0.8)));
    expect(said(t, 'm1-near')).toMatch(/Starts 300 ms late.*silence at the end.*Two channels.*Quiet, its loudest moment is −14 dB/);
    const good = tidy(t, sound('m1-near'));
    expect(good.parts.length).toBe(1);
    expect(good.parts[0]!.findIndex((v) => Math.abs(v) > 0.1) / RATE).toBeLessThan(0.005);
    expect(lengthOf(good)).toBeLessThan(0.7);
    expect(peak(good)).toBeCloseTo(0.89, 2);
    expect(examine(good, sound('m1-near'))).toEqual([]);
  });
  it('says what only the one who records can mend', () => {
    expect(said(take(shot(2.5).map((v) => Math.max(-1, Math.min(1, v)))), 'm1-near')).toMatch(/cut off flat/);
    expect(said(take(quiet(4).map((_, i) => 0.8 * Math.sin(i * 0.1))), 'm1-near')).toBe('4 s long, and the game would like 0.4 to 1 s');
    expect(said(take(quiet(1)), 'm1-near')).toBe('There is nothing to hear in it');
  });
  it('cuts several shots in one recording apart', () => {
    const four = take(join(quiet(0.4), shot(0.3), quiet(0.5), shot(0.25), quiet(0.5), shot(0.3), quiet(0.5), shot(0.28), quiet(0.4)));
    const pieces = split(four, sound('m1-near'));
    expect(pieces.length).toBe(4);
    for (const p of pieces) expect(lengthOf(tidy(p, sound('m1-near')))).toBeGreaterThan(0.4);
    // One long shout is one shout, and a loop is never cut.
    expect(split(take(shot(0.9, 1)), sound('m1-near')).length).toBe(1);
    expect(split(four, sound('engine-us')).length).toBe(1);
  });
  it('joins a loop', () => {
    const rising = take(quiet(8).map((_, i) => (0.1 + 0.4 * (i / RATE / 8)) * Math.sin(i * 0.0073)));
    expect(said(rising, 'engine-us')).toMatch(/where the end meets the beginning/);
    const good = tidy(rising, sound('engine-us'));
    const p = good.parts[0]!;
    expect(Math.abs(p[0]! - p.at(-1)!)).toBeLessThan(0.02);
    expect(examine(good, sound('engine-us'))).toEqual([]);
  });
  it('knows where a file belongs', () => {
    expect(['M1_near 03.wav', 'm1-near.ogg', 'engine-us-idle-1.mp3', 'Voice DE Halt.wav', 'gunshot final.wav'].map((f) => belongs(f)?.name)).toEqual(['m1-near', 'm1-near', 'engine-us-idle', 'voice-de-halt', undefined]);
    // Whatever somebody has put there by hand has a name the game knows.
    expect(readdirSync('public/sounds').filter((f) => !f.endsWith('.txt') && !belongs(f))).toEqual([]);
  });
  it('packs files the way they must be', () => {
    const w = new DataView(wav(take(shot(0.5, 0.1), shot(0.5, 0.1))).buffer);
    expect([w.getUint16(22, true), w.getUint32(24, true), w.getUint32(40, true)]).toEqual([2, RATE, 4800 * 4]);
    const head = new Uint8Array(19);
    head[10] = 0x38; head[11] = 1;
    const file = box(head, Array.from({ length: 60 }, (_, i) => ({ data: new Uint8Array(300).fill(i), samples: 960 })), 55000);
    const v = new DataView(file.buffer);
    let [at, last, number] = [0, 0, 0];
    while (at < file.length) {
      expect(String.fromCharCode(...file.slice(at, at + 4))).toBe('OggS');
      expect(v.getUint32(at + 18, true)).toBe(number++);
      last = v.getUint32(at + 6, true);
      const lacing = file.slice(at + 27, at + 27 + file[at + 26]!);
      at += 27 + lacing.length + lacing.reduce((a, b) => a + b, 0);
    }
    // The time on the last page cuts the silence at the end off again.
    expect([at, last]).toEqual([file.length, 312 + 55000]);
  });
  it('notes where a file comes from, one line for each source', () => {
    const before = '# Credits\n\n| Asset | Where | Source | Licence |\n|---|---|---|---|\n| A font | x | y | z |\n\nMore words.\n';
    let text = credit(before, 'm1-near-2.ogg', 'Recorded for this game', 'Our own work');
    text = credit(text, 'm1-near-1.ogg', 'Recorded for this game', 'Our own work');
    text = credit(text, 'mg42-far-1.ogg', 'A | strange\nname', 'CC0');
    expect(text.split('\n').slice(4, 8)).toEqual(['| A font | x | y | z |', '| Sounds: m1-near-1.ogg, m1-near-2.ogg | `public/sounds/` | Recorded for this game | Our own work |', '| Sounds: mg42-far-1.ogg | `public/sounds/` | A strange name | CC0 |', '']);
    for (const f of ['m1-near-1.ogg', 'm1-near-2.ogg', 'mg42-far-1.ogg']) text = credit(text, f, null);
    expect(text).toBe(before);
  });
  it('only plays small fights with weapons and shouts that have a sound', () => {
    SCENE_LIST.forEach((_, i) => {
      const { moments } = makeScene(i);
      expect(moments.length).toBeGreaterThan(4);
      expect(moments.at(-1)!.after).toBeLessThan(13);
      for (const { e } of moments) {
        if (e.type === 'shot') expect(WEAPON_SOUND[e.weapon], e.weapon).toBeDefined();
        if (e.type === 'shout') expect(ruleFor(e.text), e.text).toBeTruthy();
      }
    });
  });
});

/** The temporary sounds have their own rate. */
const MADE = 24000;
describe('the balance of finished sounds', () => {
  const rifle = sound('kar98k-near');
  /** One of every kind, and every weapon close by. */
  const some = SOUNDS.filter((s, i) => SOUNDS.findIndex((x) => x.temp.of === s.temp.of) === i || (s.temp.of === 'shot' && s.heard === 'near'));
  const made = (name: string) => synth(sound(name).temp, Boolean(sound(name).loop), 0);
  it('plays every file as loud as its place asks for', () => {
    const x = made('kar98k-near');
    const quiet = x.map((v) => v * 0.4);
    const [same, up] = [weigh({ name: rifle.name, parts: [x], rate: MADE })[0]!, weigh({ name: rifle.name, parts: [quiet], rate: MADE })[0]!];
    expect(same).toBeCloseTo(1, 2);
    expect(up).toBeCloseTo(2.5, 1);
  });
  it('makes nothing so loud that it is cut off, and nothing four times louder than it is', () => {
    for (const s of some) {
      const x = made(s.name).map((v) => v * 0.05);
      expect(weigh({ name: s.name, parts: [x], rate: MADE })[0]!).toBeLessThanOrEqual(4);
      // A single tick at full height has no loudness at all, and still must not be driven over the top.
      const tick = new Float32Array(MADE / 4);
      tick[10] = 0.9;
      expect(weigh({ name: s.name, parts: [tick], rate: MADE })[0]! * 0.9 * s.level).toBeLessThanOrEqual(1.001);
    }
  });
  it('knows a click from a shot', () => {
    const click = new Float32Array(MADE / 2).map((_, i) => 0.9 * Math.sin(i * 1.1) * Math.exp(-i / (MADE * 0.002)));
    expect(said({ parts: [click], rate: MADE }, 'kar98k-near')).toMatch(/click and not as a shot/);
    for (const s of some) expect(said({ parts: [made(s.name)], rate: MADE }, s.name), s.name).not.toMatch(/click and not|too thin/i);
  });
});

describe('a far shot made from a near one', () => {
  it('is duller and longer than the shot itself, and starts at once', () => {
    const x = synth(sound('m1-near').temp, false, 0);
    const y = fromNear(x, MADE);
    const steps = (p: Float32Array) => { let [a, b] = [0, 0]; for (let i = 1; i < p.length; i++) { a += Math.abs(p[i]! - p[i - 1]!); b += Math.abs(p[i]!); } return a / b; };
    expect(steps(y)).toBeLessThan(steps(x) * 0.6);
    expect(y.length).toBeGreaterThan(x.length);
    expect(Math.max(...y)).toBeLessThanOrEqual(0.9);
    expect(y.findIndex((v) => Math.abs(v) > 0.05) / MADE).toBeLessThan(0.005);
  });
});

describe('the mix', () => {
  /** How loud the game plays it to somebody beside it, for an ear. Finished recordings are brought to the same (loud.ts). */
  const heard = (name: string) => { const d = sound(name); return loudness(synth(d.temp, Boolean(d.loop), 0), MADE, Boolean(d.loop)) + 20 * Math.log10(d.level * (d.channel === 'battle' ? BATTLE : 1)); };
  it('keeps the order things have out there', () => {
    const order = ['blast-shell-near', 'blast-mortar-near', 'blast-grenade-near', 'm1-near', 'carbine-near', 'mp40-near', 'crack', 'hit-earth', 'steps-run', 'steps-walk', 'crawl'];
    for (let i = 1; i < order.length; i++) expect(heard(order[i]!), `${order[i]} against ${order[i - 1]}`).toBeLessThan(heard(order[i - 1]!));
    // A shout is heard over the wind and through a pause, but no louder than a rifle by more than an ear forgives.
    expect(heard('voice-us-hit')).toBeLessThan(heard('m1-near') + 2);
    expect(heard('voice-us-hit')).toBeGreaterThan(heard('amb-wind') + 8);
    // The front beyond the hills is only just there.
    expect(heard('amb-front')).toBeLessThan(heard('amb-wind'));
  });
});

describe('small speakers', () => {
  it('hear a deep shell by its overtones, and nothing else is touched', () => {
    // Nothing but forty and sixty hertz, dying away.
    const deep = new Float32Array(MADE).map((_, i) => 0.8 * Math.exp((-i / MADE) * 6) * (0.6 * Math.sin((i / MADE) * 2 * Math.PI * 41) + 0.4 * Math.sin((i / MADE) * 2 * Math.PI * 63)));
    const rich = withOvertones(deep, MADE)!;
    expect(losesOnSmall(deep, MADE)).toBeGreaterThan(12);
    expect(losesOnSmall(rich, MADE)).toBeLessThan(losesOnSmall(deep, MADE) - 6);
    expect(Math.max(...rich.map(Math.abs))).toBeLessThanOrEqual(1);
    // It dies away as before.
    const late = (x: Float32Array) => Math.max(...x.subarray(MADE * 0.8).map(Math.abs));
    expect(late(rich)).toBeLessThan(0.05);
    expect(withOvertones(synth(sound('m1-near').temp, false, 0), MADE)).toBeNull();
  });
});
