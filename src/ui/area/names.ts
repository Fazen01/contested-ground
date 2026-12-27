/** What a marker says: "E/117" for Company E, 117th Infantry, "Heintz" for Battlegroup Heintz. */
export function shortGroup(name: string): string {
  const letter = name.match(/^Company (\w+), (\d+)/) ?? name.match(/^(\d+)\w* Company, .*?(\d+)$/);
  return letter ? `${letter[1]}/${letter[2]}` : name.replace(/^(Battlegroup|Kampfgruppe) /, '');
}
