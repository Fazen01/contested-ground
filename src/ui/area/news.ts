/** More than that nobody reads on a slip. The diary has everything. */
const LINES = 7;

/** The lines of the diary for the slip on the map, after half a day. Each result stands right behind the line that says who attacked whom, and who sent help to a fight that is told is left out. */
export function whatHappened(diary: string[]): string[] {
  const place = (line: string): string | undefined => /^([^:]+): /.exec(line)?.[1];
  const fought = new Set(diary.flatMap((line) => place(line) ?? []));
  const out: string[] = [];
  // "The Gniloy Tikich: ...", but "attacks the Gniloy Tikich."
  const names = (line: string, words: string, p: string) => line.toLowerCase().endsWith(`${words}${p.toLowerCase()}.`);
  for (const line of diary) {
    if ([...fought].some((p) => (names(line, ' sends help to ', p) || names(line, ' send help to ', p)))) continue;
    const at = place(line);
    const start = at ? out.findIndex((x) => / attacks? /.test(x) && names(x, ' ', at)) : -1;
    if (start >= 0) out.splice(start + 1, 0, line);
    else out.push(line);
  }
  return out.slice(-LINES);
}
