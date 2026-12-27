import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** All style sheets end up on one page, so a general name in one screen can change another. It has happened with .field, .kinds and .row. */
const SHARED = ['base.css', 'sheets.css', 'soldier.css'];
/** The pause menu shows the settings page and says how it fits in. */
const ON_PURPOSE = ['pause'];
const files = (readdirSync('src/ui', { recursive: true }) as string[]).filter((f) => f.endsWith('.css'));
const sheets = files.map((f) => {
  const css = readFileSync(`src/ui/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const selectors = [...css.matchAll(/([^{}]+)\{/g)].flatMap((m) => m[1]!.split(',').map((s) => s.trim()));
  return {
    name: f.split(/[\\/]/).at(-1)!,
    opens: new Set(selectors.flatMap((s) => /^\.([a-zA-Z][\w-]*)/.exec(s)?.[1] ?? [])),
    names: new Set(selectors.flatMap((s) => [...s.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]!))),
  };
});

describe('style sheets', () => {
  it('do not reach into the screens of other sheets by accident', () => {
    const common = new Set(sheets.filter((s) => SHARED.includes(s.name)).flatMap((s) => [...s.opens]));
    const clashes = sheets.filter((s) => !SHARED.includes(s.name)).flatMap((a) => sheets.filter((b) => b !== a && !SHARED.includes(b.name))
      .flatMap((b) => [...a.opens].filter((c) => b.names.has(c) && !common.has(c) && !ON_PURPOSE.includes(c)).map((c) => `.${c} of ${a.name} is also used in ${b.name}`)));
    expect(clashes).toEqual([]);
  });
});
