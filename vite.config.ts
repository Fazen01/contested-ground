import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig } from 'vite';
import { credit } from './src/audio/credits.ts';
import { SOUNDS } from './src/audio/sounds.ts';

const DIR = 'public/sounds';
const ASIDE = 'sounds-aside';
const CREDITS = 'docs/CREDITS.md';
/** Every file has a line that says where it comes from. */
const note = (file: string, source: string | null, licence?: string) => writeFileSync(CREDITS, credit(readFileSync(CREDITS, 'utf8'), file, source, licence));

/**
 * Tells the page which sound files exist, so that a new file in public/sounds/ is used without touching code.
 * While `npm run dev` runs, the sound bench (?sounds) may also add files there, or put one aside. Nothing is ever overwritten or deleted.
 */
const soundFiles = {
  name: 'sound-files',
  transformIndexHtml: () => {
    const files = existsSync(DIR) ? readdirSync(DIR).filter((f) => /\.(ogg|mp3|wav|m4a|webm|opus)$/.test(f)) : [];
    return [{ tag: 'script', children: `globalThis.SOUND_FILES=${JSON.stringify(files)}`, injectTo: 'head' as const }];
  },
  configureServer(server: { middlewares: { use(path: string, handler: (req: IncomingMessage, res: ServerResponse) => void): void } }) {
    server.middlewares.use('/sound-bench/', (req, res) => {
      const answer = (code: number, text: string) => { res.statusCode = code; res.end(text); };
      // Only this page itself may do that. A foreign page cannot send this header without being asked first.
      const host = req.headers.host ?? '';
      if (req.headers['x-sound-bench'] !== '1' || (req.headers.origin && new URL(req.headers.origin).host !== host)) return answer(403, 'Only the sound bench may do this');
      const file = decodeURIComponent((req.url ?? '').replace(/^\//, ''));
      const known = /^([a-z0-9-]+)-\d{1,3}\.(ogg|mp3|wav|m4a|opus)$/.exec(file);
      if (!known || !SOUNDS.some((s) => s.name === known[1])) return answer(400, 'No sound of the game has this name');
      if (req.method === 'DELETE') {
        if (!existsSync(`${DIR}/${file}`)) return answer(404, 'There is no such file');
        mkdirSync(ASIDE, { recursive: true });
        renameSync(`${DIR}/${file}`, `${ASIDE}/${new Date().toISOString().replace(/[:.]/g, '-')}-${file}`);
        note(file, null);
        return answer(200, ASIDE);
      }
      if (req.method !== 'PUT') return answer(405, 'Not like this');
      const parts: Buffer[] = [];
      let size = 0;
      req.on('data', (d: Buffer) => { size += d.length; if (size < 3e7) parts.push(d); });
      req.on('end', () => {
        if (size >= 3e7) return answer(413, 'More than 30 MB');
        mkdirSync(DIR, { recursive: true });
        try { writeFileSync(`${DIR}/${file}`, Buffer.concat(parts), { flag: 'wx' }); } catch { return answer(409, 'There is a file with this name already'); }
        const said = (name: string) => decodeURIComponent(String(req.headers[name] ?? ''));
        note(file, said('x-source'), said('x-licence'));
        answer(200, 'kept');
      });
    });
  },
};

export default defineConfig({
  base: './',
  server: { port: 5173 },
  plugins: [soundFiles],
  // Battle maps are built in other threads (src/ui/game/mapThreads.ts).
  worker: { format: 'es' },
  build: { target: 'es2023', chunkSizeWarningLimit: 2000 },
});
