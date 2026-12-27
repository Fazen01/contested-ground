/** Something on the screen, by its middle and its size. */
export interface Box { x: number; y: number; w: number; h: number }
/** A sign that wants its name beside it. */
export interface Naming {
  id: string;
  /** The sign with everything that belongs to it. */
  sign: Box;
  /** How wide the whole name is, and the leader's name alone. */
  wide: number;
  short: number;
  /** The middle of the name when it stands above the sign, seen from the middle of the sign. */
  above: number;
  /** Free space to the right of the sign, for what stands there. */
  right: number;
  /** The one the player looks at gets its name whatever is in the way. */
  must: boolean;
}
/** Above, to the right, to the left, below, and the same with the leader's name alone. */
export type Spot = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
export interface Name { x: number; y: number; short: boolean; spot: Spot }

const meets = (a: Box, b: Box, room = 0): boolean => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + room && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + room;

/**
 * Names that do not lie on each other or on another sign. The first in the list choose first. A name keeps its spot (`kept`) as long as
 * that is free, and goes back above its sign only when there is plenty of room, or it would jump to and fro while men walk past each other.
 * `others` = slips of paper that lie there. What finds no room is left out: a sign without a name can be read, two names on one another cannot.
 */
export function placeNames(list: readonly Naming[], tall: number, kept: Map<string, Spot>, others: readonly Box[] = [], screen?: { w: number; h: number }): Map<string, Name> {
  const used: Box[] = [];
  const out = new Map<string, Name>();
  for (const n of list) {
    // A sign without a name only wants its place.
    if (!n.wide) continue;
    const at = (spot: Spot): Box => {
      const w = spot > 3 ? n.short : n.wide;
      const [x, y] = ([[0, n.above], [n.sign.w / 2 + n.right + w / 2, 0], [-n.sign.w / 2 - tall * 0.3 - w / 2, 0], [0, n.sign.h / 2 + tall * 0.6]] as const)[(spot % 4) as 0 | 1 | 2 | 3];
      return { x: n.sign.x + x, y: n.sign.y + y, w, h: tall };
    };
    // A sign at the edge of the screen has its name on the other side.
    const seen = (b: Box) => !screen || n.sign.x < 0 || n.sign.y < 0 || n.sign.x > screen.w || n.sign.y > screen.h || (b.x > b.w / 2 && b.y > b.h / 2 && b.x < screen.w - b.w / 2 && b.y < screen.h - b.h / 2);
    const free = (b: Box, room = 0) => seen(b) && !used.some((u) => meets(b, u, room)) && !others.some((u) => meets(b, u)) && !list.some((o) => o !== n && meets(b, o.sign, room));
    const last = kept.get(n.id);
    let spot: Spot | null = free(at(0), last ? tall * 0.35 : 0) ? 0 : last !== undefined && free(at(last)) ? last : null;
    for (let s = 1; spot === null && s < 8; s++) if (free(at(s as Spot))) spot = s as Spot;
    if (spot === null && n.must) spot = 0;
    if (spot === null) { kept.delete(n.id); continue; }
    kept.set(n.id, spot);
    const box = at(spot);
    used.push(box);
    out.set(n.id, { x: box.x, y: box.y, short: spot > 3, spot });
  }
  return out;
}

/**
 * How far each sign has to move so that none lies on another: always along the shorter way, both half of it. Nobody goes further than
 * `most`, because a sign belongs to its men. In a large crowd some then still touch, but none is hidden.
 */
export function moveApart(signs: readonly Box[], most: number): { x: number; y: number }[] {
  const at = signs.map((s) => ({ ...s }));
  for (let round = 0; round < 10; round++) {
    let quiet = true;
    for (let i = 0; i < at.length; i++) for (let k = i + 1; k < at.length; k++) {
      const [a, b] = [at[i]!, at[k]!];
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const [ox, oy] = [(a.w + b.w) / 2 - Math.abs(dx), (a.h + b.h) / 2 - Math.abs(dy)];
      if (ox <= 0.5 || oy <= 0.5) continue;
      quiet = false;
      if (ox < oy) { const s = (dx < 0 ? -ox : ox) / 2; a.x -= s; b.x += s; } else { const s = (dy < 0 ? -oy : oy) / 2; a.y -= s; b.y += s; }
    }
    if (quiet) break;
  }
  return at.map((s, i) => {
    const [x, y] = [s.x - signs[i]!.x, s.y - signs[i]!.y];
    const far = Math.hypot(x, y);
    return far > most ? { x: (x / far) * most, y: (y / far) * most } : { x, y };
  });
}
