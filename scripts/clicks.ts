/**
 * Somebody who clicks on everything: random buttons, keys and orders on every screen, from the menu through battles and campaigns and back, with a reload now and then. Finds errors in the page and dead ends.
 * The 3D picture is replaced by a flat one (flatRender.ts), so that thousands of clicks fit into a minute.
 * Usage: npm run clicks             four players, a minute
 *        npm run clicks -- 7 300    seeds 7 to 10, five minutes
 * A fault comes with the last things that were done before it.
 */
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import type { Page } from 'playwright-core';
import { createServer } from 'vite';
import { createRng } from '../src/shared/index.ts';
import { browserPath } from './browser.ts';

const [first = '1', seconds = '60'] = process.argv.slice(2);
const flat = fileURLToPath(new URL('./flatRender.ts', import.meta.url));
const server = await createServer({
  server: { port: 0 }, logLevel: 'error', cacheDir: 'node_modules/.vite-clicks',
  plugins: [{ name: 'flat-render', enforce: 'pre', resolveId: (id, from) => (/(^|\/)render\/index\.ts$/.test(id) && from?.includes('/src/ui/') ? flat : null) }],
});
await server.listen();
const base = server.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ executablePath: browserPath, args: ['--autoplay-policy=no-user-gesture-required'] });

const KEYS = ['w', 'a', 's', 'd', 'm', 'r', 'c', 'v', 'f', 't', 'g', 'h', 'b', 'x', 'z', 'i', 'j', 'n', 'u', 'e', 'l', ' ', '1', '2', '3', '4', 'F1', 'F2', 'F3', 'Tab', 'Escape', 'Escape', 'Enter', 'ArrowUp', 'ArrowDown', 'Shift+1', 'Shift+4'];

/** Runs in the page. Everything that can be clicked where it is, by kind: a hundred names in a list count as one kind. */
function offers(): Record<string, { x: number; y: number; text: string }[]> {
  const out: Record<string, { x: number; y: number; text: string }[]> = {};
  for (const e of document.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input, .big-menu > *')) {
    const r = e.getBoundingClientRect();
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    if (r.width < 3 || x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
    const top = document.elementFromPoint(x, y);
    if (!top || !(e.contains(top) || top.contains(e))) continue;
    (out[`${e.tagName} ${e.className || e.textContent?.slice(0, 20)}`] ??= []).push({ x, y, text: (e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40) });
  }
  return out;
}

/** Clicking alone would take hours to see everything, so somebody opens a door for him now and then. */
const DOORS = ['', '', '?go=quick', '?go=army&map=khilki', '?go=army&map=stlo&side=german&defend', '?go=battle&map=testfield', '?go=battle&map=komarovka&side=german', '?go=lesson', '?go=campaign&id=firstfive', '?go=campaign&id=korsun&side=german',
  '?go=campaign&id=saintlo', '?go=result&map=testfield', '?sounds'];

interface Handle { battleScreen?: { phase: string; run: { step(): void; battle: { result(): unknown } } } }

async function play(seed: number): Promise<{ clicks: number; seen: Set<string>; faults: string[] }> {
  const rng = createRng(seed);
  const any = <T>(l: T[]): T => l[rng.int(0, l.length - 1)]!;
  const page: Page = await (await browser.newContext({ viewport: any([{ width: 1280, height: 720 }, { width: 1536, height: 960 }, { width: 1920, height: 1200 }]) })).newPage();
  page.setDefaultTimeout(20_000);
  const faults: string[] = [];
  const trail: string[] = [];
  const seen = new Set<string>();
  const fault = (what: string) => { if (faults.length < 6) faults.push(`seed ${seed}, click ${clicks}: ${what}\n    before it: ${trail.slice(-9).join(' > ')}`); };
  let clicks = 0;
  page.on('pageerror', (e) => fault(`${e.message} ${(e.stack ?? '').split('\n').slice(1, 3).map((l) => l.trim().replace(base, '')).join(' ')}`));
  page.on('console', (m) => { if (m.type() === 'error') fault(m.text().slice(0, 300)); });
  page.on('dialog', (d) => void d.accept());
  await page.goto(base);
  await page.evaluate(() => { localStorage.setItem('contested-ground.settings', JSON.stringify({ quality: 'medium' })); });
  await page.reload();
  // The very first time the server has to translate everything.
  await page.waitForSelector('.big-menu', { timeout: 120_000 });
  const end = Date.now() + Number(seconds) * 1000;
  let idle = 0;
  let door = rng.int(20, 90);
  while (Date.now() < end && !page.isClosed()) {
    clicks++;
    const luck = rng.next();
    try {
      const here = await page.evaluate(() => document.querySelector('#app > *')?.className ?? '');
      seen.add(here.split(' ').filter((c) => !/^(screen|table|paper|scroll)$/.test(c)).join('.'));
      if (luck < 0.006) { trail.push('reload'); await page.reload(); continue; }
      if (--door < 0) { door = rng.int(40, 220); const to = any(DOORS); trail.push(`opens ${to || 'the menu'}`); await page.goto(base + to); continue; }
      const battle = here.includes('battle');
      if (battle && luck < 0.3) {
        // Time passes, faster than the eye would like.
        trail.push('time');
        await page.evaluate((n) => { const s = (globalThis as unknown as Handle).battleScreen; for (let i = 0; i < n && s?.phase === 'fighting' && !s.run.battle.result(); i++) s.run.step(); }, rng.chance(0.12) ? 40_000 : rng.int(50, 900));
      } else if (battle && luck < 0.55) {
        const size = page.viewportSize()!;
        const [x, y] = [rng.range(5, size.width - 5), rng.range(5, size.height - 5)];
        const button = rng.chance(0.5) ? 'right' as const : 'left' as const;
        trail.push(`${button} at ${Math.round(x)},${Math.round(y)}`);
        await page.mouse.move(x, y);
        await page.mouse.down({ button });
        if (rng.chance(0.4)) await page.mouse.move(x + rng.range(-160, 160), y + rng.range(-160, 160), { steps: 2 });
        await page.mouse.up({ button });
      } else if (luck < 0.66) {
        const key = any(KEYS);
        trail.push(`key ${key}`);
        await page.keyboard.press(key);
      } else {
        const all = await page.evaluate(offers);
        const kinds = Object.keys(all);
        if (!kinds.length) {
          // A page that builds something has nothing to click for a while. Longer than that is a dead end.
          if (++idle > 160) { fault(`nothing to click for a long time on "${here}", ${page.url().replace(base, '')} ${await page.evaluate(() => `${document.readyState} ${document.body.innerText.slice(0, 80)}`)}`); idle = 0; await page.goto(base); }
          await page.waitForTimeout(150);
          continue;
        }
        idle = 0;
        const one = any(all[any(kinds)]!);
        trail.push(one.text || any(kinds));
        await page.mouse.click(one.x, one.y, rng.chance(0.06) ? { clickCount: 2 } : {});
      }
    } catch (e) {
      const text = e instanceof Error ? e.message : String(e);
      // Another page has come in the middle of a question.
      if (!/context was destroyed|navigation|Target closed|interrupted/i.test(text)) { fault(text.split('\n')[0]!); await page.goto(base).catch(() => undefined); }
    }
  }
  await page.context().close();
  return { clicks, seen, faults };
}

const all = await Promise.all([0, 1, 2, 3].map((i) => play(Number(first) + i)));
await browser.close();
await server.close();
const faults = all.flatMap((a) => a.faults);
console.log(`${all.reduce((n, a) => n + a.clicks, 0)} clicks. Screens seen: ${[...new Set(all.flatMap((a) => [...a.seen]))].filter(Boolean).sort().join(', ')}`);
console.log(faults.length ? `\nFAULTS\n${faults.join('\n')}` : 'Nothing broke.');
process.exit(faults.length ? 1 : 0);
