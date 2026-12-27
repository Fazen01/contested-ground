export type Corner = 'top-left' | 'top-right' | 'bottom-right' | 'bottom-left';
/** Something on the sheet that should stay in sight: where, how much it is worth, and how far its name reaches to both sides. */
export interface OnSheet { x: number; y: number; worth: number; wide: number }

/** The corner of a square sheet where a slip of paper hides least. The first one wins when it makes no difference, so that a slip has its usual place. */
export function freeCorner(things: OnSheet[], slip: { w: number; h: number }, size: number, edge: number, taken: Corner[] = []): Corner {
  const hides = (c: Corner): number => {
    const x = c.endsWith('left') ? edge : size - edge - slip.w;
    const y = c.startsWith('top') ? edge : size - edge - slip.h;
    return things.reduce((n, t) => n + (t.x + t.wide > x && t.x - t.wide < x + slip.w && t.y > y - edge && t.y < y + slip.h + edge ? t.worth : 0), 0);
  };
  return (['top-left', 'top-right', 'bottom-right', 'bottom-left'] as const).filter((c) => !taken.includes(c)).map((c) => ({ c, n: hides(c) })).reduce((a, b) => (b.n < a.n ? b : a)).c;
}
