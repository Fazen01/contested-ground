/**
 * Walks through the whole game with a real mouse and keyboard, and fails on any error in the page, and on anything that runs out of its
 * frame or the window at three sizes.
 * Usage: npm run walk            everything, about a minute
 *        npm run walk -- quick   only one part: menu, quick, save, campaign, pocket
 *        npm run walk -- quick shots   also saves a picture of every screen in that folder
 * Without a graphics card drawing is slow, so the picture is only drawn when it is needed, and battle time is stepped directly.
 */
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import type { Page } from 'playwright-core';
import { createServer } from 'vite';

const [part = 'all', folder] = process.argv.slice(2);
const cache = process.env['PLAYWRIGHT_BROWSERS_PATH'] ?? join(process.env['HOME'] ?? '', '.cache/ms-playwright');
const cached = existsSync(cache) ? readdirSync(cache).flatMap((d) => ['chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome'].map((p) => join(cache, d, p))) : [];
const browserPath = [process.env['CHROME_PATH'] ?? '', ...cached, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && existsSync(p));
if (!browserPath) throw new Error('No browser found. Set CHROME_PATH to a Chrome or Chromium program.');

const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ executablePath: browserPath, args: ['--use-angle=default', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const faults: string[] = [];
/** A fault made by this script, to see what the player gets then. */
const ON_PURPOSE = 'made on purpose';

/** What the running battle offers in development. See the end of battleScreen() in src/ui/battle/screen.ts. */
interface Handle { battleScreen: { scene: { draw: (...a: unknown[]) => void }; run: { step(): void; order(o: unknown): unknown; battle: { tick: number; checksum(): number; result(): unknown }; view(): { own: { id: string; at: { x: number; y: number } }[] } }; fight(speed: number): void } }

async function open(name: string): Promise<{ page: Page; see: (what: string) => Promise<void> }> {
  const context = await browser.newContext({ viewport: { width: 1536, height: 960 } });
  const page = await context.newPage();
  // Without a graphics card, preparing the programs for one picture of a battle can take most of a minute.
  page.setDefaultTimeout(90_000);
  page.on('pageerror', (e) => faults.push(`${name}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes(ON_PURPOSE)) faults.push(`${name}: ${m.text().slice(0, 300)}`); });
  await page.goto(`${base}?sounds`);
  await page.evaluate(() => {
    localStorage.setItem('contested-ground.settings', JSON.stringify({ quality: 'low', stage: false }));
    localStorage.setItem('contested-ground.quick2', JSON.stringify({ map: 'testfield' }));
  });
  await page.goto(base);
  await page.waitForSelector('.big-menu');
  let n = 0;
  return { page, see: async (what) => {
    console.log(`${name}: ${what}`);
    // The last one is what everything else is tested with. Before it: the largest letters.
    for (const [width, height, letters] of [[1280, 720, 1], [1920, 1080, 1], [1536, 960, 1.25], [1536, 960, 1]] as const) {
      await page.setViewportSize({ width, height });
      await page.evaluate((x) => { document.documentElement.style.setProperty('--scale', String(x)); }, letters);
      await page.waitForTimeout(150);
      for (const fault of await page.evaluate(untidy)) faults.push(`${name}, ${what}, ${width} x ${height}${letters > 1 ? ', large letters' : ''}: ${fault}`);
      if (folder && letters > 1) { mkdirSync(folder, { recursive: true }); await page.screenshot({ path: join(folder, `${name}-${n + 1}-large.png`) }); }
    }
    if (!folder) return;
    mkdirSync(folder, { recursive: true });
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(folder, `${name}-${++n}.png`) });
  } };
}
/** Runs in the page. What lies outside the window, runs out of its frame, or is wider than its button. */
function untidy(): string[] {
  const bad = new Set<string>();
  const word = (e: Element) => `<${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? `.${e.className.split(' ').join('.')}` : ''}> ${(e.textContent ?? '').trim().slice(0, 30)}`;
  const clipped = (e: Element) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p); if (o.overflowX !== 'visible' || o.overflowY !== 'visible') return true; } return false; };
  const page = document.documentElement;
  if (page.scrollWidth > innerWidth + 1 || page.scrollHeight > innerHeight + 1) bad.add('the page is larger than the window');
  for (const e of document.querySelectorAll('button, h1, h2, h3, p, figure, canvas, input')) {
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    if (!clipped(e) && (r.left < -2 || r.top < -2 || r.right > innerWidth + 2 || r.bottom > innerHeight + 2)) bad.add(`outside the window: ${word(e)}`);
    const f = e.parentElement!.getBoundingClientRect();
    if (e.tagName === 'CANVAS' && (r.right > f.right + 2 || r.bottom > f.bottom + 2)) bad.add(`out of its frame: ${word(e)}`);
    if (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 2) bad.add(`text wider than its button: ${word(e)}`);
  }
  return [...bad].slice(0, 5);
}
/** Waits for the battle, then lets the picture be drawn only a few times. */
async function battle(page: Page): Promise<void> {
  await page.waitForFunction(() => Boolean((globalThis as unknown as Handle).battleScreen));
  await page.evaluate(() => {
    const { scene } = (globalThis as unknown as Handle).battleScreen;
    const real = scene.draw.bind(scene);
    let left = 4;
    scene.draw = (...a) => { if (left-- > 0) real(...a); };
  });
}
const step = (page: Page, ticks: number) => page.evaluate((n) => {
  const { run } = (globalThis as unknown as Handle).battleScreen;
  for (let i = 0; i < n && !run.battle.result(); i++) run.step();
  return { tick: run.battle.tick, sum: run.battle.checksum(), over: Boolean(run.battle.result()) };
}, ticks);
const forget = (page: Page) => page.evaluate(() => { (globalThis as { battleScreen?: unknown }).battleScreen = undefined; });

/** Plays a minute, saves, leaves, and goes on. It must be the very same battle. */
async function leaveAndContinue(page: Page): Promise<void> {
  await page.click('.brief .btn');
  await page.keyboard.press('Space');
  const before = await step(page, 600);
  for (let i = 0; i < 4 && !(await page.$('.pause')); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); }
  await page.click('text=Save and leave');
  await page.waitForSelector('.big-menu');
  await forget(page);
  await page.click('text=Continue');
  await battle(page);
  const after = await step(page, 0);
  if (after.sum !== before.sum || after.tick !== before.tick) throw new Error(`A saved battle went on differently: ${JSON.stringify({ before, after })}`);
}

const parts: Record<string, () => Promise<void>> = {
  async menu() {
    const { page, see } = await open('menu');
    await see('main menu');
    for (const name of ['Field manual', 'Saved games', 'Settings', 'Credits']) {
      await page.click(`text=${name}`);
      await page.waitForSelector('.page-screen');
      await see(name);
      await page.click('.page > header .btn');
      await page.waitForSelector('.big-menu');
    }
    // The bench of whoever makes the sounds: one sound, then a small fight.
    await page.goto(`${base}?sounds`);
    await page.click('.sound[data-name=bar-near]');
    await page.waitForSelector('.sound-card h2:text-is("bar-near")');
    await page.click('.sound-scene >> nth=0');
    await page.waitForSelector('.sound-chips button');
    await see('the sound bench');
    await page.goto(base);
    await page.click('text=The first hedge');
    await battle(page);
    await page.waitForSelector('.guide');
    await see('the first battle');
    // A browser that keeps nothing says so, and still plays.
    await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get() { throw new DOMException('no', 'SecurityError'); } }); });
    await page.goto(page.url().split('?')[0]!);
    await page.waitForSelector('.not-kept');
    await see('nothing can be kept');
  },
  async quick() {
    const { page, see } = await open('quick');
    await page.click('text=Quick battle');
    await page.click('text=Choose your men');
    await page.waitForSelector('.army');
    await see('army');
    await page.click('text=His page');
    await page.waitForSelector('.soldier');
    await see('the page of a man');
    await page.keyboard.press('Escape');
    // One team less, a look back at the place, and the company must still be the same.
    const names = () => page.locator('.company-list').innerText();
    await page.click('.company-list button >> nth=1');
    await page.click('text=Leave them behind');
    const chosen = await names();
    await page.click('.army-head .icon-btn');
    await page.click('text=Choose your men');
    await page.waitForSelector('.army');
    if ((await names()) !== chosen) throw new Error('A look back at the place has cost the player his company');
    await page.click('text=To the ground');
    await battle(page);
    await see('placing');
    await page.click('.brief .btn');
    await page.keyboard.press('Space');
    await page.click('.team >> nth=1');
    await page.keyboard.press('KeyM');
    await page.mouse.click(900, 420);
    await page.keyboard.press('KeyI');
    await see('the men');
    await page.click('.man >> nth=0');
    await page.waitForSelector('.soldier');
    await page.keyboard.press('Escape');
    if (await page.$('.soldier, .pause')) throw new Error('Esc closes more or less than the page of the man');
    await see('an order');
    let end = await step(page, 400);
    await page.evaluate(() => { (globalThis as unknown as Handle).battleScreen.run.order({ type: 'withdraw' }); });
    for (let i = 0; i < 60 && !end.over; i++) end = await step(page, 500);
    if (!end.over) throw new Error('The battle did not end after a withdrawal');
    await page.click('.ending .btn');
    await page.waitForSelector('.result-screen');
    await see('result');
    await page.click('.his-name >> nth=0');
    await page.waitForSelector('.soldier');
    await page.click('.soldier-sheet > .btn');
    await page.click('.moments .link >> nth=0');
    await page.waitForSelector('.replay header');
    await see('a moment again');
    await page.click('text=Back to the report');
    // The same place from the other side.
    await page.click('text=Change sides');
    await page.waitForSelector('.brief .btn.main');
    await see('from the other side');
  },
  async save() {
    const { page, see } = await open('save');
    await page.click('text=Quick battle');
    await page.click('text=Choose your men');
    await page.click('text=To the ground');
    await battle(page);
    await leaveAndContinue(page);
    await see('continued exactly where it was');
    // The same battle again has other chances, and can be kept as well.
    await page.evaluate(() => { (globalThis as unknown as Handle).battleScreen.run.order({ type: 'withdraw' }); });
    let end = await step(page, 500);
    for (let i = 0; i < 60 && !end.over; i++) end = await step(page, 500);
    await page.click('.ending .btn');
    await forget(page);
    await page.click('text=Fight it again');
    await battle(page);
    await leaveAndContinue(page);
    await see('fought again, and continued');
    // The rules fail in the middle of it: there must be a way on.
    const before = (await step(page, 900)).tick;
    await page.evaluate((word) => { (globalThis as unknown as Handle).battleScreen.run.step = () => { throw new Error(word); }; }, ON_PURPOSE);
    await page.keyboard.press('Digit1');
    await page.waitForSelector('.stuck');
    await see('the rules have failed');
    await forget(page);
    await page.click('.stuck .btn.main');
    await battle(page);
    const after = await step(page, 100);
    if (after.tick !== before - 500) faults.push(`save: after a fault the battle went on at ${after.tick}, not a minute before ${before}`);
    await see('and went on a minute earlier');
  },
  async pocket() {
    const { page, see } = await open('pocket');
    await page.click('text=The Way out of the Pocket');
    await page.waitForSelector('.first-page');
    await see('the first page');
    await page.click('text=Lead the Germans');
    await page.click('.orders-page .btn.main');
    await page.waitForSelector('.order-line', { timeout: 60_000 });
    await see('area map with the way out');
    await page.click('.order-line:has-text("Attacks")');
    await page.click('.orders-page .main');
    await page.waitForSelector('text=Lead them yourself');
    await see('before a battle in the snow');
  },
  async campaign() {
    const { page, see } = await open('campaign');
    await page.click('text=One River, One Hill');
    await page.waitForSelector('.first-page');
    await see('the first page');
    await page.click('text=Lead the Germans');
    await page.click('text=Lead the Americans');
    await page.click('.orders-page .btn.main');
    await page.waitForSelector('.order-line');
    await see('area map');
    await page.click('text=Meet the men');
    await see('the book');
    await page.click('text=Close the book');
    await page.click('.order-line:has-text("Attacks")');
    // Somebody closes the page in the middle of his orders. They still stand on the map when he comes back.
    await page.goto(page.url().split('?')[0]!);
    await page.click('.big-menu >> text=Continue');
    await page.waitForSelector('.order-line[aria-pressed=true]:has-text("Attacks")');
    await page.click('.orders-page .main');
    for (let i = 0; i < 12 && !(await page.$('.orders-page')); i++) {
      if (await page.$('text=Let the officers lead')) {
        await see('before a battle');
        await page.click('text=Let the officers lead');
        await page.waitForSelector('.result-screen');
        await see('report');
      }
      await page.click('.outcome .main');
      await page.waitForTimeout(200);
      while (await page.$('.honours')) { await see('what came with the post'); await page.click('.honours footer .main'); await page.waitForTimeout(200); }
    }
    await page.waitForSelector('.orders-page');
    await see('the next phase');
  },
};

const wanted = part === 'all' ? Object.keys(parts) : [part];
for (const name of wanted) if (!parts[name]) throw new Error(`Unknown part: ${name}. Choose one of ${Object.keys(parts).join(', ')}`);
// Two at a time, so that a small machine is not overloaded.
const queue = [...wanted];
await Promise.all([0, 1].map(async () => {
  for (let name = queue.shift(); name; name = queue.shift()) await parts[name]!().catch((e: unknown) => { faults.push(`${name}: ${e instanceof Error ? e.message.split('\n').slice(0, 3).join(' ') : String(e)}`); });
}));
await browser.close();
await server.close();
if (faults.length) console.error(`\nFAULTS\n${faults.join('\n')}`);
else console.log('\nThe whole way works.');
process.exit(faults.length ? 1 : 0);
