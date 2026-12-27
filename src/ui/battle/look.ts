import type { Battle, BattleMap, SoldierView, Vec2 } from '../../shared/index.ts';

const step = (from: Vec2, to: Vec2, far: number): Vec2 => {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  return d < far * 1.5 ? from : { x: from.x + ((to.x - from.x) / d) * far, y: from.y + ((to.y - from.y) / d) * far };
};
/**
 * What men at `from` see of `to`. The rules measure from the point itself, and there the bank a man lies behind hides everything. But he goes up to it
 * and looks over it, or out of the window. So when the way is blocked, it is tried again from just in front of him.
 * `him` = there is somebody at `to` who does the same: whoever shoots over a hedge can be seen over it.
 */
export function looks(battle: Pick<Battle, 'sight'>, from: Vec2, to: Vec2, him = false, eye = 1.6): { clear: number; blockedBy?: string } {
  const plain = battle.sight(from, eye, to);
  if (plain.clear > 0.5) return plain;
  let best = plain;
  for (const far of [1.6, 3]) {
    const a = step(from, to, far);
    for (const b of him ? [step(to, from, far), to] : [to]) {
      const s = battle.sight(a, eye, b);
      if (s.clear > 0.5) return s;
      if (s.clear > best.clear) best = s;
    }
  }
  // What stops the eye is the first thing beyond his own cover.
  const next = battle.sight(step(from, to, 3), eye, to);
  return best.clear > plain.clear ? best : next.blockedBy ? { clear: best.clear, blockedBy: next.blockedBy } : best;
}

/** Whether a man at this place would go up to a hedge or a wall. In the open the plain sight is enough, and three times as fast. */
export function byCover(map: BattleMap, at: Vec2): boolean {
  return map.lines.some((l) => l.points.some((a, i) => {
    const b = l.points[i + 1];
    if (!b) return false;
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const k = Math.max(0, Math.min(1, ((at.x - a.x) * dx + (at.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(at.x - a.x - dx * k, at.y - a.y - dy * k) < 4;
  }));
}
/** The best that anybody of a team sees of a place, and from where. Whoever keeps his head down sees nothing. */
export function teamLooks(battle: Pick<Battle, 'sight'>, men: SoldierView[], to: Vec2): { clear: number; from: Vec2 } {
  let best = { clear: -1, from: men[0]?.at ?? to };
  const up = men.filter((s) => s.pinned <= 0.75);
  for (const s of up) {
    const { clear } = battle.sight(s.at, 1.2 + s.lift, to);
    if (clear > best.clear) best = { clear, from: s.at };
  }
  if (best.clear > 0.5) return best;
  // Three men are enough to know whether one can see it over the hedge they lie at.
  for (const s of up.slice(0, 3)) {
    const { clear } = looks(battle, s.at, to, false, 1.6 + s.lift);
    if (clear > best.clear) best = { clear, from: s.at };
  }
  return best.clear < 0 ? { clear: 0, from: best.from } : best;
}
