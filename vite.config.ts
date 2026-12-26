import { existsSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vite';

/** Tells the page which sound files exist, so that a new file in public/sounds/ is used without touching code. */
const soundFiles = {
  name: 'sound-files',
  transformIndexHtml: () => {
    const dir = 'public/sounds';
    const files = existsSync(dir) ? readdirSync(dir).filter((f) => /\.(ogg|mp3|wav|m4a|webm|opus)$/.test(f)) : [];
    return [{ tag: 'script', children: `globalThis.SOUND_FILES=${JSON.stringify(files)}`, injectTo: 'head' as const }];
  },
};

export default defineConfig({
  base: './',
  server: { port: 5173 },
  plugins: [soundFiles],
  build: { target: 'es2023', chunkSizeWarningLimit: 2000 },
});
