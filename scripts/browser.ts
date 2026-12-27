/** Finds a Chrome or Chromium on this computer. CHROME_PATH comes first. */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const cache = process.env['PLAYWRIGHT_BROWSERS_PATH'] ?? join(process.env['HOME'] ?? '', '.cache/ms-playwright');
const cached = existsSync(cache) ? readdirSync(cache).flatMap((d) => ['chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome'].map((p) => join(cache, d, p))) : [];
const found = [process.env['CHROME_PATH'] ?? '', ...cached, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && existsSync(p));
if (!found) throw new Error('No browser found. Set CHROME_PATH to a Chrome or Chromium program.');
export const browserPath: string = found;
