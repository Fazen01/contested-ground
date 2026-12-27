import type { Vec2 } from '../shared/index.ts';
import { DIRS, World } from './world.ts';

/**
 * Finds ways on foot, one square metre at a time. The unit is seconds for a man who walks one metre a second on grass,
 * so a detour through a gate is weighed honestly against ten seconds of pushing through a hedge.
 */
export interface WayWishes {
  /** Known danger per cell of 8 m, 0 to 1, and how much to fear it. */
  danger?: { grid: Float32Array; cols: number; weight: number };
  /** For one man on a dangerous errand: extra cost for every square metre of the map, row by row. */
  seen?: Float32Array;
  /** Extra cost of walking in the open instead of along hedges and walls. */
  open?: number;
  /** Give up after looking at this many squares. */
  limit?: number;
  /** 1 = the best way. More looks straighter at the goal and is much faster, the way is a few percent worse. */
  haste?: number;
}
export interface Way {
  points: Vec2[];
  /** Walking seconds without the fear. */
  seconds: number;
}

/** Must stay 8: the search below divides by it with a shift. */
export const DANGER_CELL = 8;
const DX = Int8Array.from(DIRS, (d) => d[0]);
const DY = Int8Array.from(DIRS, (d) => d[1]);

export class Nav {
  private readonly w: World;
  private readonly cost: Float32Array;
  private readonly from: Int32Array;
  private readonly mark: Int32Array;
  private readonly done: Int32Array;
  private round = 0;
  private heap: Int32Array;
  private key: Float32Array;
  private size = 0;
  private readonly few = new Int32Array(24000);

  constructor(world: World) {
    this.w = world;
    const n = world.W * world.H;
    this.cost = new Float32Array(n);
    this.from = new Int32Array(n);
    this.mark = new Int32Array(n);
    this.done = new Int32Array(n);
    this.heap = new Int32Array(4096);
    this.key = new Float32Array(4096);
  }

  private push(i: number, k: number): void {
    if (this.size === this.heap.length) {
      const h = new Int32Array(this.size * 2);
      const q = new Float32Array(this.size * 2);
      h.set(this.heap);
      q.set(this.key);
      this.heap = h;
      this.key = q;
    }
    const { heap, key } = this;
    let at = this.size++;
    while (at > 0) {
      const up = (at - 1) >> 1;
      if (key[up]! <= k) break;
      heap[at] = heap[up]!;
      key[at] = key[up]!;
      at = up;
    }
    heap[at] = i;
    key[at] = k;
  }
  private pop(): number {
    const { heap, key } = this;
    const out = heap[0]!;
    const i = heap[--this.size]!;
    const k = key[this.size]!;
    let at = 0;
    for (;;) {
      let c = at * 2 + 1;
      if (c >= this.size) break;
      if (c + 1 < this.size && key[c + 1]! < key[c]!) c++;
      if (key[c]! >= k) break;
      heap[at] = heap[c]!;
      key[at] = key[c]!;
      at = c;
    }
    heap[at] = i;
    key[at] = k;
    return out;
  }

  /** Which squares can be reached from each other at all. An island is noticed at once, not after searching the whole map. */
  private parts(): Int32Array {
    const w = this.w;
    const key = 'parts on foot';
    const old = w.shared.get(key) as Int32Array | undefined;
    if (old) return old;
    const { W, H, walk, walls } = w;
    const part = new Int32Array(W * H);
    const stack = new Int32Array(W * H);
    let id = 0;
    for (let first = 0; first < part.length; first++) {
      if (part[first] || walk[first]! <= 0) continue;
      part[first] = ++id;
      let n = 0;
      stack[n++] = first;
      while (n) {
        const i = stack[--n]!;
        const x = i % W;
        const y = (i / W) | 0;
        for (let k = 0; k < 8; k += 2) {
          if (walls[i]! & (1 << k)) continue;
          const nx = x + DX[k]!;
          const ny = y + DY[k]!;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const j = ny * W + nx;
          if (part[j] || walk[j]! <= 0) continue;
          part[j] = id;
          stack[n++] = j;
        }
      }
    }
    w.shared.set(key, part);
    return part;
  }

  /** A yard with houses all around it: nobody gets in there. Looked at from the inside that takes no time, from the outside one would search the whole town. */
  private shut(g: number, s: number): boolean {
    const { W, H, walk, walls } = this.w;
    const round = ++this.round;
    const { mark } = this;
    const stack = this.few;
    let n = 0;
    let seen = 0;
    stack[n++] = g;
    mark[g] = round;
    while (n) {
      const i = stack[--n]!;
      if (i === s || ++seen > 5000) return false;
      const x = i % W;
      const y = (i / W) | 0;
      for (let k = 0; k < 8; k += 2) {
        if (walls[i]! & (1 << k)) continue;
        const nx = x + DX[k]!;
        const ny = y + DY[k]!;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx;
        if (mark[j] === round || walk[j]! <= 0) continue;
        mark[j] = round;
        stack[n++] = j;
      }
    }
    return true;
  }

  /** What a metre costs on most of this map. Snow is slow, and a search that expects a meadow would look everywhere. */
  private usual(): number {
    const { shared, walk } = this.w;
    const old = shared.get('usual ground') as number | undefined;
    if (old !== undefined) return old;
    const some: number[] = [];
    for (let i = 0; i < walk.length; i += 97) if (walk[i]! > 0) some.push(walk[i]!);
    some.sort((p, q) => p - q);
    const usual = Math.max(1, Math.min(1.25, some[Math.floor(some.length * 0.4)] ?? 1));
    shared.set('usual ground', usual);
    return usual;
  }

  /** The nearest square one can stand on. */
  free(p: Vec2, reach = 12): Vec2 | null {
    const w = this.w;
    const x = Math.min(Math.max(p.x, 0.5), w.W - 0.5);
    const y = Math.min(Math.max(p.y, 0.5), w.H - 0.5);
    if (w.walk[w.index(x, y)]! > 0) return { x, y };
    let best: Vec2 | null = null;
    let bestD = Infinity;
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const d = Math.hypot(dx, dy);
        if (d >= bestD || !w.inside(x + dx, y + dy) || w.walk[w.index(x + dx, y + dy)]! <= 0) continue;
        best = { x: Math.floor(x + dx) + 0.5, y: Math.floor(y + dy) + 0.5 };
        bestD = d;
      }
    }
    return best;
  }

  /** Cost of walking straight, or Infinity if something is in the way. */
  straight(ax: number, ay: number, bx: number, by: number, wishes?: WayWishes): number {
    const w = this.w;
    const d = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.ceil(d / 0.5));
    let sum = 0;
    let nearHouse = false;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const x = ax + (bx - ax) * t;
      const y = ay + (by - ay) * t;
      if (!w.inside(x, y)) return Infinity;
      const i = (y | 0) * w.W + (x | 0);
      const c = w.walk[i]!;
      if (c <= 0) return Infinity;
      if (w.walls[i]) nearHouse = true;
      sum += c * (1 + this.fear(i, x, y, wishes));
    }
    if (nearHouse && w.wallBetween(ax, ay, bx, by)) return Infinity;
    return (sum / n) * d;
  }

  private fear(i: number, x: number, y: number, wishes?: WayWishes): number {
    if (!wishes) return 0;
    let f = wishes.open && !this.w.lee[i] ? wishes.open : 0;
    if (wishes.seen) f += wishes.seen[i]!;
    const d = wishes.danger;
    if (d) f += d.weight * d.grid[((y / DANGER_CELL) | 0) * d.cols + ((x / DANGER_CELL) | 0)]!;
    return f;
  }

  /** `far`: look over the whole map, however long the way around is. */
  find(start: Vec2, goal: Vec2, wishes: WayWishes = {}, far = false): Way | null {
    const w = this.w;
    const a = this.free(start);
    const b = this.free(goal);
    if (!a || !b) return null;
    const { W, H, walk, walls } = w;
    const s = w.index(a.x, a.y);
    const g = w.index(b.x, b.y);
    if (s === g) return { points: [{ ...start }, b], seconds: 0 };
    // Broken walls only ever join pieces, so after the first hole the old answer is no longer safe to use.
    if (w.version === w.cleanVersion) {
      const part = this.parts();
      if (part[s] !== part[g]) return null;
    } else if (this.shut(g, s)) return null;
    const gx = g % W;
    const gy = (g / W) | 0;
    const round = ++this.round;
    this.size = 0;
    this.cost[s] = 0;
    this.from[s] = -1;
    this.mark[s] = round;
    this.push(s, 0);
    const limit = wishes.limit ?? 400000;
    // The usual ground of this map is a fair guess for the rest of the way: a meadow, or snow.
    const guess = 0.92 * this.usual() * (1 + 0.8 * (wishes.open ?? 0)) * (wishes.haste ?? 1);
    let looked = 0;
    let found = false;
    // Written out in full, because this loop runs millions of times.
    const { cost, mark, from, done } = this;
    const lee = w.lee;
    const open = wishes.open ?? 0;
    const grid = wishes.danger?.grid ?? null;
    const cols = wishes.danger?.cols ?? 0;
    const weight = wishes.danger?.weight ?? 0;
    const seen = wishes.seen ?? null;
    // Nobody goes around by a kilometre because of a hundred dangerous metres. Without this limit the search looked at the whole map for a way of a hundred.
    const straight = Math.hypot(b.x - a.x, b.y - a.y);
    const most = far || straight > 260 ? Infinity : Math.max(straight * 2.2, straight + 180);
    const sx = s % W;
    const sy = (s / W) | 0;
    while (this.size > 0) {
      const i = this.pop();
      if (i === g) {
        found = true;
        break;
      }
      if (done[i] === round) continue;
      done[i] = round;
      if (++looked > limit) break;
      const x = i % W;
      const y = (i / W) | 0;
      const base = cost[i]!;
      const here = walk[i]!;
      const closed = walls[i]!;
      for (let k = 0; k < 8; k++) {
        if (closed & (1 << k)) continue;
        const dx = DX[k]!;
        const dy = DY[k]!;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx;
        if (done[j] === round) continue;
        const there = walk[j]!;
        if (there <= 0) continue;
        const diagonal = dx !== 0 && dy !== 0;
        const known = mark[j] === round;
        const step = (diagonal ? 0.7071 : 0.5) * (here + there);
        // Even without any fear it is no improvement: do not look further.
        if (known && cost[j]! <= base + step) continue;
        if (diagonal && (walk[y * W + nx]! <= 0 || walk[ny * W + x]! <= 0)) continue;
        let fear = lee[j] ? 0 : open;
        if (grid) fear += weight * grid[(ny >> 3) * cols + (nx >> 3)]!;
        if (seen) fear += seen[j]!;
        // Rounded like the stored value, otherwise the same way looks a tiny bit better every time it is found.
        const c = Math.fround(base + step * (1 + fear));
        if (known && cost[j]! <= c) continue;
        if (!known && most !== Infinity && Math.sqrt((nx - sx) * (nx - sx) + (ny - sy) * (ny - sy)) + Math.sqrt((nx - gx) * (nx - gx) + (ny - gy) * (ny - gy)) > most) continue;
        mark[j] = round;
        cost[j] = c;
        from[j] = i;
        const ax = nx > gx ? nx - gx : gx - nx;
        const ay = ny > gy ? ny - gy : gy - ny;
        this.push(j, c + guess * (ax > ay ? ax + 0.4142 * ay : ay + 0.4142 * ax));
      }
    }
    if (!found) return most !== Infinity && looked <= limit ? this.find(start, goal, wishes, true) : null;
    const cells: Vec2[] = [];
    for (let i = g; i !== -1; i = this.from[i]!) cells.push({ x: (i % W) + 0.5, y: ((i / W) | 0) + 0.5 });
    cells.reverse();
    if (a.x === start.x && a.y === start.y) cells[0] = { ...start };
    else cells.unshift({ ...start });
    cells[cells.length - 1] = b;
    return { points: this.pull(cells, wishes), seconds: this.cost[g]! };
  }

  /** Pulls the string tight: leaves out corners that are not needed. */
  private pull(cells: Vec2[], wishes: WayWishes): Vec2[] {
    const out = [cells[0]!];
    const along: number[] = [0];
    for (let i = 1; i < cells.length; i++) {
      const a = cells[i - 1]!;
      const b = cells[i]!;
      const c = this.straight(a.x, a.y, b.x, b.y, wishes);
      // Somebody who starts in the water or in a wall has to get out of it first. That step counts like any other.
      along.push(along[i - 1]! + (c < Infinity ? c : 1));
    }
    let i = 0;
    while (i < cells.length - 1) {
      let best = i + 1;
      let step = 2;
      // Look further and further ahead, and stop at the first failure after some successes.
      for (let j = i + 2; j < cells.length; j += step) {
        const c = this.straight(cells[i]!.x, cells[i]!.y, cells[j]!.x, cells[j]!.y, wishes);
        // Never worse than the way that was found: otherwise the string is pulled right through a hedge beside the gate.
        if (c === Infinity || c > along[j]! - along[i]! + 0.2) {
          if (j - best > 8) break;
          continue;
        }
        best = j;
        if (step < 6) step++;
      }
      const last = cells.length - 1;
      if (best < last && this.straight(cells[i]!.x, cells[i]!.y, cells[last]!.x, cells[last]!.y, wishes) <= along[last]! - along[i]! + 0.2) best = last;
      out.push(cells[best]!);
      i = best;
    }
    return out;
  }
}
