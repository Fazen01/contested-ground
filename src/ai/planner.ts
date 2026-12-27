import type { Place, Vec2 } from '../shared/index.ts';
import { dist, headingTo } from '../shared/index.ts';
import type { Mind } from './mind.ts';
import { carefully, legRisk, seconds } from './mind.ts';
import type { Course } from './mover.ts';
import { spread, trace } from './paths.ts';
import { centre, open } from './sites.ts';
import { CELL, PLANK } from './terrain.ts';

/** Works out several ways to the goal, one per call, so that the game never stutters while the commander thinks. */
export class Planner {
  readonly goal: Place;
  readonly why: string;
  /** Cells the attack may start from. Each course picks the one that suits it. */
  private readonly from: number[];
  private readonly middle: Vec2;
  private readonly count: number;
  private readonly used: Float32Array;
  private readonly found: Course[] = [];
  private readonly ahead: Float32Array;
  /** How much the officer's mood counts. */
  private readonly mood: number;

  constructor(m: Mind, goal: Place, from: Vec2[], why: string, count = 6, mood = 1) {
    this.mood = mood;
    this.goal = goal;
    this.from = [...new Set(from.map((p) => open(m.t, p)))];
    this.middle = centre(from);
    this.why = why;
    this.count = count;
    this.used = new Float32Array(m.t.size);
    // A hundred men in single file over one tree trunk are a target, not an attack. Only when there is no other way over.
    const wide = spread(m.t, [open(m.t, goal.at)], (i) => (m.t.walk[i]! === PLANK ? Infinity : m.t.walk[i]!)).cost;
    m.trunk = !this.from.some((i) => Number.isFinite(wide[i]!));
    this.ahead = !m.trunk ? wide : spread(m.t, [open(m.t, goal.at)], (i) => m.t.walk[i]!).cost;
  }
  /** Returns the courses when all are done. */
  step(m: Mind): Course[] | null {
    const { t, beliefs: b } = m;
    const n = this.found.length;
    const price = carefully(m, 0.6 + 0.3 * (n % 3));
    const field = spread(t, [open(t, this.goal.at)], (i) => price(i) * (1 + this.used[i]!));
    // Where the start is free, take the cheapest one that is not too far from the rest of the company.
    const pull = this.from.length > 1 ? 0.35 : 0;
    const start = this.from.reduce((a, c) => (field.cost[c]! + pull * dist(t.centre(c), this.middle) < field.cost[a]! + pull * dist(t.centre(a), this.middle) ? c : a), this.from[0]!);
    const back = trace(field, start);
    if (!back) return this.found.length > 0 ? this.rank(m) : [];
    const way = back.reverse();
    way.forEach((c, k) => {
      if (k % 3 !== 0 || k * CELL < 35 || (way.length - k) * CELL < 45) return;
      t.around(t.centre(c), 52, (i, d) => {
        this.used[i] = Math.max(this.used[i]!, 1.8 * (1 - d / 70));
      });
    });
    let time = 0;
    for (const c of way) time += CELL * Math.min(8, t.walk[c]!);
    const risk = legRisk(m, way, 1.4);
    let enemies = 0;
    const seen = new Set<number>();
    for (let k = 0; k < way.length - 8; k += 4) {
      t.around(t.centre(way[k]!), 40, (i) => {
        const s = b.square(t.centre(i));
        if (!seen.has(s)) {
          seen.add(s);
          enemies += b.unseen[s]!;
        }
      });
    }
    for (const tr of b.tracks) if (!tr.beaten && way.some((c) => dist(t.centre(c), tr.at) < 45)) enemies += tr.sure;
    this.found.push({ id: n, way, field, ahead: this.ahead, risk, time, enemies, score: 0, words: '' });
    return this.found.length >= this.count ? this.rank(m) : null;
  }
  private rank(m: Mind): Course[] {
    // What is left of the day, and the quickest way there is. A company once set out on a walk of 1600 metres around the whole map when it met somebody on its way, with half an hour to go.
    const left = m.view ? m.setup.minutes * 60 - seconds(m) : m.setup.minutes * 60;
    const quickest = Math.min(...this.found.map((c) => c.time));
    for (const c of this.found) {
      c.score = -c.risk / (9 * m.style.risk) - (c.time / 420) * (1 + 1.5 * m.hurry) - c.enemies * 0.35 + m.rng.range(-1, 1) * m.style.whim * 4 * this.mood;
      c.score -= Math.max(0, c.time * 1.9 - left) / 90 + Math.max(0, c.time / quickest - 1.7) * 2.5;
      const mid = m.t.centre(c.way[c.way.length >> 1]!);
      const line = headingTo(this.middle, this.goal.at);
      const off = (mid.x - this.middle.x) * Math.cos(line) - (mid.y - this.middle.y) * Math.sin(line);
      c.words = `${off < -35 ? 'left' : off > 35 ? 'right' : 'centre'}, danger ${c.risk.toFixed(0)}, ${Math.round(c.time / 60)} min`;
    }
    return this.found.sort((a, b) => b.score - a.score);
  }
}

/** The course for those who pin: another way, best where the enemy expects the attack. */
export function secondCourse(m: Mind, courses: Course[]): Course {
  const best = courses[0]!;
  const mid = (c: Course) => m.t.centre(c.way[c.way.length >> 1]!);
  return courses.slice(1).filter((c) => dist(mid(c), mid(best)) > 45).sort((a, b) => a.time - b.time)[0] ?? courses[1] ?? best;
}
