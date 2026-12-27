/** What a marker says: "E/117" for Company E, 117th Infantry, "Heintz" for Battlegroup Heintz. */
export function shortGroup(name: string): string {
  const letter = name.match(/^Company (\w+), (\d+)/) ?? name.match(/^(\d+)\w* Company, .*?(\d+)$/);
  return letter ? `${letter[1]}/${letter[2]}` : name.replace(/^(Battlegroup|Kampfgruppe) /, '');
}

/** Day 1 is the first day of the campaign. */
export function dateOf(startDate: string, day: number): string {
  const d = new Date(`${startDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + day - 1);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
}
