import type { Vec2 } from '../../shared/index.ts';

/** The words and the places of the slips on the battle map (messages.ts). A fight is watched, not read: one short line each, and beside the team that speaks. */

export interface Box { x: number; y: number; w: number; h: number }

/** So many letters are one short line. */
const SHORT = 48;

/** What is said in one short line. The whole of it is there when the pointer rests on the slip. */
export function brief(text: string): string {
  const parts = text.match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];
  const last = parts.at(-1)!;
  // A question is what matters. One word of it ("Grenades?") says nothing without what came before, and stands on the button.
  let line = last.endsWith('?') && last.includes(' ') ? last : last.endsWith('?') ? parts.reduce((a, b) => (b.length > a.length ? b : a)) : parts[0]!;
  // "Shells! Taking cover": a cry alone is not a message.
  if (line === parts[0] && parts[1] && line.split(' ').length < 3 && line.length + parts[1].length < SHORT) line = `${line} ${parts[1]}`;
  line = line.replace(/\.$/, '');
  if (line.length <= SHORT) return line;
  // Where exactly is on the map.
  const before = line.search(/ \d+ m /);
  if (before > 12 && before <= SHORT) return line.slice(0, before);
  const cut = [...line.matchAll(/[:,]/g)].map((m) => m.index).filter((i) => i > 12 && i <= SHORT).at(-1);
  if (cut) return line.slice(0, cut);
  const word = line.lastIndexOf(' ', SHORT - 1);
  return `${line.slice(0, word > 12 ? word : SHORT - 1)}…`;
}

/** Work that goes on as it should, and what the map shows anyway. It stands in the reports and needs no slip. */
export const ROUTINE = /^fire for effect|^laying a charge|^understood\. we stay|^we are not all in position|moving again$|^listen\. |goes nowhere any more|^the gun stays behind|^our riders are off|half our shells left|has brought .+ in$|gone quiet over there/i;

export interface Losses { killed: number; hit: number }
/** "1 killed, 3 hit". */
export const lossWords = ({ killed, hit }: Losses): string => [killed ? `${killed} killed` : '', hit ? `${hit} hit` : ''].filter(Boolean).join(', ');

/** How far two boxes are from each other, edge to edge. */
export function apartBy(a: Box, b: Box): number {
  const x = Math.max(0, b.x - a.x - a.w, a.x - b.x - b.w);
  const y = Math.max(0, b.y - a.y - a.h, a.y - b.y - b.h);
  return Math.hypot(x, y);
}
/** Further than that from its team, and a thin line has to say whose slip it is. */
export const TOUCHES = 15;

export interface Free { left: number; top: number; right: number; bottom: number }
export interface Seat { x: number; y: number; cost: number }

/**
 * The place of a slip: right beside the sign of its team, on the side where nothing lies under it, and never closer to somebody else's sign than to its own when there is a choice.
 * `mine` = the sign, `signs` = all others, `papers` = slips and panels that are there already.
 */
export function seatsAround(mine: Box, w: number, h: number, free: Free, signs: Box[], papers: Box[]): Seat[] {
  const [cx, cy] = [mine.x + mine.w / 2, mine.y + mine.h / 2];
  const near = 10;
  // The strokes of the men hang below a sign, and its name stands above it.
  const [up, down] = [30, 18];
  const at: [number, number][] = [
    [mine.x + mine.w + near, cy - h / 2], [mine.x - near - w, cy - h / 2], [cx - w / 2, mine.y + mine.h + down], [cx - w / 2, mine.y - up - h],
    [mine.x + mine.w + near, mine.y + mine.h + 2], [mine.x - near - w, mine.y + mine.h + 2], [mine.x + mine.w + near, mine.y - h - 2], [mine.x - near - w, mine.y - h - 2],
  ];
  for (const r of [70, 120, 180]) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const [dx, dy] = [Math.cos(a), Math.sin(a)]; at.push([cx + dx * (r + w / 2) - w / 2, cy + dy * (r + h / 2) - h / 2]); }
  const over = (a: Box, b: Box, by = 0) => a.x < b.x + b.w + by && a.x + a.w > b.x - by && a.y < b.y + b.h + by && a.y + a.h > b.y - by;
  return at.map(([px, py]) => {
    const x = Math.max(free.left, Math.min(px, free.right - w));
    const y = Math.max(free.top, Math.min(py, free.bottom - h));
    const box = { x, y, w, h };
    const own = apartBy(box, mine);
    let cost = own / 40 + (over(box, mine) ? 20 : 0);
    for (const p of papers) if (over(box, p, 4)) cost += 50;
    let closer = false;
    for (const s of signs) {
      if (over(box, { x: s.x, y: s.y - 4, w: s.w, h: s.h + 16 })) cost += 12;
      else if (apartBy(box, s) < own - 2) closer = true;
    }
    // A line that runs through somebody else's sign points at him.
    if (own > TOUCHES) {
      const { from, to } = leadTo(box, mine);
      for (let i = 1; i < 6; i++) {
        const q = { x: from.x + ((to.x - from.x) * i) / 6, y: from.y + ((to.y - from.y) * i) / 6, w: 0, h: 0 };
        if (signs.some((s) => over(q, s, 2))) { cost += 5; break; }
      }
    }
    return { x, y, cost: cost + (closer ? 3 : 0) };
  });
}
/** The line from a slip to its team: from its nearest edge to the edge of the sign. */
export function leadTo(slip: Box, sign: Box): { from: Vec2; to: Vec2 } {
  const c = { x: sign.x + sign.w / 2, y: sign.y + sign.h / 2 };
  const from = { x: Math.max(slip.x, Math.min(c.x, slip.x + slip.w)), y: Math.max(slip.y, Math.min(c.y, slip.y + slip.h)) };
  return { from, to: { x: Math.max(sign.x, Math.min(from.x, sign.x + sign.w)), y: Math.max(sign.y, Math.min(from.y, sign.y + sign.h)) } };
}
