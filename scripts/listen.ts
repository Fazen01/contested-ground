/**
 * For those who cannot hear: plays single things of a battle at known distances through the mixing desk of the game, with the real files, and says how
 * loud each of them comes out for an ear, how high its peak is, and how quiet it was before. After changes to levels or new recordings.
 * Usage: npm run listen
 * What to expect: about -40 in the quiet, a rifle beside you near -18, a bomb near -15, a shout between them, and no peak above 1.
 */
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { browserPath } from './browser.ts';

const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ executablePath: browserPath });
const page = await browser.newPage();
await page.goto(`${server.resolvedUrls!.local[0]!}?sounds`);
await page.waitForSelector('.sound');
const lines = await page.evaluate(async () => {
  const RATE = 48000;
  /** Seconds for each thing. */
  const EACH = 5;
  const at = (y: number) => ({ x: 0, y });
  const shot = (weapon: string, d: number) => ({ type: 'shot', tick: 1, at: at(d), weapon, from: at(d), to: { x: 900, y: 900 }, fromLift: 1, toLift: 1, hit: false, shooter: 's' });
  const boom = (size: string, d: number) => ({ type: 'explosion', tick: 1, at: at(d), size });
  type Thing = ReturnType<typeof shot> | ReturnType<typeof boom> | { voice: string; d: number } | { groan: number } | { type: 'shout'; text: string; tick: number; at: { x: number; y: number }; team: string; side: string; importance: number } | null;
  const list: [string, Thing][] = [
    ['wind and birds', null], ['M1, 20 m', shot('m1', 20)], ['M1, 100 m', shot('m1', 100)], ['Karabiner, 200 m', shot('kar98k', 200)], ['BAR, 30 m', shot('bar', 30)], ['MP 40, 40 m', shot('mp40', 40)], ['MG 42, 60 m', shot('mg42', 60)],
    ['MG 42, 220 m', shot('mg42', 220)], ['MG 42, 400 m', shot('mg42', 400)], ['grenade, 25 m', boom('grenade', 25)], ['mortar bomb, 30 m', boom('mortar', 30)], ['mortar bomb, 150 m', boom('mortar', 150)], ['shell, 50 m', boom('shell', 50)],
    ['shell, 400 m', boom('shell', 400)], ['heavy shell, 80 m', boom('heavy', 80)], ['heavy shell, 600 m', boom('heavy', 600)], ['a shout, 25 m', { voice: 'hit', d: 25 }], ['a cry, 60 m', { voice: 'pain', d: 60 }],
    ['a wounded man, 15 m', { groan: 15 }],
    ['whispering, 15 m', { type: 'shout', tick: 1, at: at(0), team: 't', side: 'allied', importance: 3, text: 'X raises his hand. Somebody is whispering in German close by, to the north. Fifteen metres. Grenades?' }],
  ];
  const off = new OfflineAudioContext(2, RATE * list.length * EACH, RATE);
  // The game asks whether its sound is running. This one runs as fast as it can be calculated, with a stop for every quarter of a second.
  Object.defineProperty(off, 'state', { get: () => 'running' });
  (window as unknown as { AudioContext: unknown }).AudioContext = function AudioContext() { return off; };
  const from = (path: string): Promise<Record<string, never>> => import(/* @vite-ignore */ path) as Promise<Record<string, never>>;
  const audio = (await from('/src/audio/index.ts'))['audio'] as unknown as { start(): Promise<void>; mood(m: null): void; follow(...a: unknown[]): void; play(...a: unknown[]): void; voice(...a: unknown[]): void; emit(...a: unknown[]): void };
  const loudness = (await from('/src/audio/loud.ts'))['loudness'] as unknown as (x: Float32Array, rate: number, loop: boolean) => number;
  await audio.start();
  audio.mood(null);
  // The files are loaded, weighed and given their overtones in other threads.
  await new Promise((r) => { setTimeout(r, 15000); });
  const ear = { at: { x: 0, y: 0 }, width: 150 };
  const scars = { wrecks: [], craters: [], gaps: [], trenches: [], tracks: [], buildings: [] };
  const map = { season: 'summer', lines: [], buildings: [], width: 1, height: 1, surface: [0] };
  for (let i = 0; i < list.length * EACH * 4; i++) {
    void off.suspend((Math.round(((i + 0.5) * 0.25 * RATE) / 128) * 128) / RATE).then(() => {
      audio.follow({ map, scars, side: 'allied', hour: 11, weather: 'clear', own: [], contacts: [], tick: i * 2.5, fires: [], places: [], smoke: [], mines: [] }, ear, false);
      const thing = i % (EACH * 4) === 4 ? list[Math.floor(i / (EACH * 4))]![1] : null;
      if (thing && 'voice' in thing) audio.voice('allied', thing.voice, at(thing.d), ear, 0);
      else if (thing && 'groan' in thing) audio.emit('groan', { at: at(thing.groan), listener: ear, keep: true });
      else if (thing) audio.play([thing], ear);
      void off.resume();
    });
  }
  const out = await off.startRendering();
  const [l, r] = [out.getChannelData(0), out.getChannelData(1)];
  const both = l.map((v, i) => (v + r[i]!) / 2);
  return list.map(([name], i) => {
    const [a, b, c] = [i * EACH + 0.2, i * EACH + 0.9, (i + 1) * EACH].map((s) => Math.round(s * RATE)) as [number, number, number];
    let peak = 0;
    for (let k = b; k < c; k++) peak = Math.max(peak, Math.abs(l[k]!), Math.abs(r[k]!));
    return `${name.padEnd(20)} ${loudness(both.slice(b, c), RATE, false).toFixed(1).padStart(6)}   peak ${peak.toFixed(2)}   before it ${loudness(both.slice(a, b), RATE, true).toFixed(1)}`;
  });
});
console.log(lines.join('\n'));
await browser.close();
await server.close();
