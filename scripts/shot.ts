/**
 * Screenshots to look at. Usage: npm run shot -- "<address options>" <file.png> [more pairs...]
 * Example: npm run shot -- "map=testfield&view=close&ticks=600&still" shots/close.png
 * Starts its own server. Uses CHROME_PATH, or an installed Chrome, Edge or Chromium.
 */
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

function findBrowser(): string {
  const cache = process.env['PLAYWRIGHT_BROWSERS_PATH'] ?? join(process.env['HOME'] ?? '', '.cache/ms-playwright');
  const cached = existsSync(cache)
    ? readdirSync(cache).flatMap((d) => ['chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome'].map((p) => join(cache, d, p)))
    : [];
  const found = [
    process.env['CHROME_PATH'] ?? '', ...cached, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find((p) => p && existsSync(p));
  if (!found) throw new Error('No browser found. Set CHROME_PATH to a Chrome or Chromium program.');
  return found;
}

const args = process.argv.slice(2);
if (args.length < 2) throw new Error('Give pairs: "<address options>" <file.png>');
const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ executablePath: findBrowser(), args: ['--use-angle=default', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = false;
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1200 } });
  page.on('pageerror', (e) => { failed = true; console.error('page error:', e.message); });
  page.on('console', (m) => { if (m.type() === 'error') { failed = true; console.error('console error:', m.text()); } });
  for (let i = 0; i + 1 < args.length; i += 2) {
    await page.goto(`${base}?${args[i]}`);
    await page.waitForSelector('body[data-ready=yes]', { timeout: 60_000, state: 'attached' });
    await page.waitForTimeout(600);
    mkdirSync(dirname(args[i + 1]!), { recursive: true });
    await page.screenshot({ path: args[i + 1]! });
    console.log('saved', args[i + 1]);
  }
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
