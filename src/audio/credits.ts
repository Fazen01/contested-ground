/** Keeps the lines about sounds in docs/CREDITS.md. Used by the dev server for the sound bench, never by the game. */
const row = (files: string[], source: string, licence: string): string => `| Sounds: ${files.join(', ')} | \`public/sounds/\` | ${source} | ${licence} |`;
const ROW = /^\| Sounds: ([^|]+?) \| `public\/sounds\/` \| ([^|]+?) \| ([^|]+?) \|$/;
const clean = (text: string): string => text.replace(/[|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);

/** Files from one source stand in one line. `source` = null: the file has been put aside. */
export function credit(text: string, file: string, source: string | null, licence = ''): string {
  const lines = text.split('\n').flatMap((l) => {
    const m = ROW.exec(l);
    if (!m) return [l];
    const files = m[1]!.split(', ').filter((f) => f !== file);
    return files.length ? [row(files, m[2]!, m[3]!)] : [];
  });
  if (source !== null) {
    const [from, free] = [clean(source) || 'Unknown', clean(licence) || 'Unknown'];
    const same = lines.findIndex((l) => { const m = ROW.exec(l); return m?.[2] === from && m[3] === free; });
    if (same >= 0) lines[same] = row([...ROW.exec(lines[same]!)![1]!.split(', '), file].sort(), from, free);
    else lines.splice(lines.findLastIndex((l) => l.startsWith('|')) + 1, 0, row([file], from, free));
  }
  return lines.join('\n');
}
