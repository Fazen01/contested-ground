import type { Vec2 } from '../shared/index.ts';
import type { World } from './world.ts';

/** A place where one man can fight from: behind a bank, at a window, in a ditch. */
export interface Slot {
  x: number;
  y: number;
  /** Direction it protects against and looks towards. Both 0 = all round. */
  nx: number;
  ny: number;
  /** Height of the protection. Above 1.5 m one can hide there, but not shoot over it. */
  h: number;
  kind: 'bank' | 'wall' | 'hedge' | 'ditch' | 'trench' | 'house' | 'thing' | 'hole';
  house: number;
  floor: number;
  /** How far one can see from here, 0 to 1. Worked out when first asked for. */
  view: number;
  /** Id of the man who has it, or empty. */
  owner: string;
}

const WORTH: Record<Slot['kind'], number> = { trench: 2.6, house: 2.2, bank: 2, wall: 1.9, hole: 1.8, ditch: 1.4, thing: 1.2, hedge: 0.7 };
const CELL = 10;
const SPACING = 2.2;

/** A good place is where a root sticks out or the bank is worn, not every two metres and twenty. Up to 80 cm to one side or the other, always the same for the same spot. */
function uneven(x: number, y: number): number {
  const h = Math.imul((Math.round(x * 10) * 73856093) ^ (Math.round(y * 10) * 19349663), 0x9e3779b1) >>> 8;
  return ((h & 0xffff) / 65536 - 0.5) * 0.72;
}

export class Slots {
  private cols = 0;
  private rows = 0;
  private cells: Slot[][] = [];
  private version = -1;
  private readonly w: World;

  private asked = new WeakMap<Slot, number>();

  /** Houses on fire: nobody looks for a place in there. */
  burning = new Set<number>();

  constructor(world: World) {
    this.w = world;
    this.refresh();
  }

  /**
   * Works the places out again where walls or hedges changed. Everywhere else they stay exactly where they were, so that nobody loses his place
   * because the hedge was opened further along. Close to the change owners are matched by position.
   */
  refresh(): void {
    const w = this.w;
    if (this.version === w.version) return;
    const areas = this.version < 0 ? null : w.changes.filter((c) => c.version > this.version).map((c) => c.area);
    this.version = w.version;
    this.asked = new WeakMap();
    const close = (x0: number, y0: number, x1: number, y1: number, more = 0): boolean => !areas || areas.some((a) => x1 >= a.x0 - more && x0 <= a.x1 + 1 + more && y1 >= a.y0 - more && y0 <= a.y1 + 1 + more);
    const dug = (s: Slot): boolean => s.kind === 'hole' && s.house < 0;
    const owned: Slot[] = [];
    if (!areas) {
      this.cols = Math.ceil(w.W / CELL);
      this.rows = Math.ceil(w.H / CELL);
      this.cells = Array.from({ length: this.cols * this.rows }, () => []);
    } else {
      this.cells.forEach((list, i) => {
        const x = (i % this.cols) * CELL;
        const y = Math.floor(i / this.cols) * CELL;
        if (!close(x, y, x + CELL, y + CELL, 35)) return;
        // What one sees from the places around may have changed.
        for (const s of list) s.view = -1;
        if (!close(x, y, x + CELL, y + CELL)) return;
        this.cells[i] = list.filter((s) => {
          if (dug(s) || !close(s.x, s.y, s.x, s.y)) return true;
          if (s.owner) owned.push(s);
          return false;
        });
      });
    }
    const out: Slot[] = [];
    const add = (x: number, y: number, nx: number, ny: number, h: number, kind: Slot['kind'], house = -1, floor = 0) => {
      if (!w.inside(x, y) || !close(x, y, x, y)) return;
      // The pieces of a hedge are measured anew after a gap. At the edge of the change an old place may already be there.
      if (areas && house < 0 && this.near({ x, y }, 1.4).some((o) => o.kind === kind && o.nx * nx + o.ny * ny > 0.5)) return;
      if (house < 0 && (w.houseAt(x, y) >= 0 || w.walk[w.index(x, y)]! <= 0)) return;
      out.push({ x, y, nx, ny, h, kind, house, floor, view: -1, owner: '' });
    };
    for (const s of w.segs) {
      if (s.building >= 0 || s.kind === 'fence' || !close(Math.min(s.ax, s.bx), Math.min(s.ay, s.by), Math.max(s.ax, s.bx), Math.max(s.ay, s.by), 3)) continue;
      const len = Math.hypot(s.bx - s.ax, s.by - s.ay);
      const dx = (s.bx - s.ax) / len;
      const dy = (s.by - s.ay) / len;
      const off = s.kind === 'bank' ? Math.min(1.05, Math.max(0.7, s.width / 2)) : Math.max(0.65, s.width / 2 + 0.3);
      const n = Math.max(1, Math.floor(len / SPACING));
      for (let k = 0; k < n; k++) {
        for (const side of [1, -1]) {
          const at = ((k + 0.5 + uneven(s.ax * side + k, s.ay)) / n) * len;
          add(s.ax + dx * at - dy * off * side, s.ay + dy * at + dx * off * side, dy * side, -dx * side, s.solid, s.kind === 'bank' ? 'bank' : s.kind === 'wall' ? 'wall' : 'hedge');
        }
      }
    }
    for (const l of w.map.lines) {
      if (l.kind !== 'ditch' && l.kind !== 'sunkenLane' && l.kind !== 'trench' && l.kind !== 'stream') continue;
      const off = l.kind === 'trench' ? 0 : Math.max(0, l.width / 2 - 0.7);
      for (let i = 0; i + 1 < l.points.length; i++) {
        const a = l.points[i]!;
        const b = l.points[i + 1]!;
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (len < 0.5 || !close(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y), l.width)) continue;
        const dx = (b.x - a.x) / len;
        const dy = (b.y - a.y) / len;
        const n = Math.max(1, Math.floor(len / SPACING));
        for (let k = 0; k < n; k++) {
          const at = ((k + 0.5 + uneven(a.x + k, a.y)) / n) * len;
          const x = a.x + dx * at;
          const y = a.y + dy * at;
          if (l.kind === 'trench') {
            add(x, y, 0, 0, l.height, 'trench');
            continue;
          }
          for (const side of [1, -1]) {
            const px = x - dy * off * side;
            const py = y + dx * off * side;
            // The lip, seen from the bottom where he stands.
            const lip = w.ground(x - dy * (l.width / 2 + 1.2) * side, y + dx * (l.width / 2 + 1.2) * side) - w.ground(px, py);
            if (lip > 0.3) add(px, py, -dy * side, dx * side, lip, 'ditch');
          }
        }
      }
    }
    w.houses.forEach((h, house) => {
      if (!close(h.cx - h.radius, h.cy - h.radius, h.cx + h.radius, h.cy + h.radius, 1)) return;
      const b = h.src;
      if (h.damage > 0.75) {
        // A heap of rubble: good cover for a few men, all round.
        for (let k = 0; k < Math.max(3, h.radius); k++) {
          const a = (k / Math.max(3, h.radius)) * Math.PI * 2;
          add(h.cx + Math.cos(a) * h.radius * 0.6, h.cy + Math.sin(a) * h.radius * 0.6, 0, 0, 0.8, 'hole', house, 0);
        }
        return;
      }
      for (const o of b.openings) {
        if (o.kind === 'door' && b.openings.some((q) => q.kind === 'window' && q.storey === o.storey && q.edge === o.edge)) continue;
        if (h.damage > 0.45 && o.storey > 0) continue;
        const p = b.outline[o.edge]!;
        const q = b.outline[(o.edge + 1) % b.outline.length]!;
        const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
        const dx = (q.x - p.x) / len;
        const dy = (q.y - p.y) / len;
        const places = o.kind === 'window' ? (o.width >= 1.7 ? [-0.45, 0.45] : [0]) : [o.width / 2 - 0.15];
        for (const shift of places) {
          add(p.x + dx * (o.at + shift) - dy * 0.55, p.y + dy * (o.at + shift) + dx * 0.55, dy, -dx, o.kind === 'window' ? 0.9 : 0.3, 'house', house, o.storey);
        }
      }
    });
    for (const p of w.props) {
      if (!p.solid || p.solid.height < 0.5) continue;
      for (let k = 0; k < 4; k++) {
        const a = p.heading + (k * Math.PI) / 2;
        const r = p.solid.radius + 0.45;
        add(p.at.x - Math.sin(a) * r, p.at.y - Math.cos(a) * r, Math.sin(a), Math.cos(a), p.solid.height, 'thing');
      }
    }
    for (const s of out) this.cells[this.cell(s.x, s.y)]!.push(s);
    // Whoever lies behind what is still standing keeps his place, even if the pieces are measured from another end now.
    for (const s of owned) {
      const same = this.near(s, 1.2).filter((o) => !o.owner && o.kind === s.kind && o.floor === s.floor && o.house === s.house && (o.nx * s.nx + o.ny * s.ny > 0.5 || (!s.nx && !s.ny)))
        .sort((p, q) => Math.hypot(p.x - s.x, p.y - s.y) - Math.hypot(q.x - s.x, q.y - s.y))[0];
      if (!same) {
        s.owner = '';
        continue;
      }
      const list = this.cells[this.cell(same.x, same.y)]!;
      list.splice(list.indexOf(same), 1);
      s.h = same.h;
      this.cells[this.cell(s.x, s.y)]!.push(s);
    }
  }

  addHole(x: number, y: number, depth: number, owner = ''): Slot {
    const s: Slot = { x, y, nx: 0, ny: 0, h: depth, kind: 'hole', house: -1, floor: 0, view: -1, owner };
    this.cells[this.cell(x, y)]!.push(s);
    return s;
  }

  /** Places behind something large that has come to stand here: a dead tank. */
  addThing(at: Vec2, heading: number, length: number, width: number, height: number): void {
    const s = Math.sin(heading);
    const c = Math.cos(heading);
    for (const side of [-1, 1]) {
      for (const k of [-0.33, 0, 0.33]) {
        const out = width / 2 + 0.45;
        const x = at.x + s * length * k + c * out * side;
        const y = at.y + c * length * k - s * out * side;
        if (!this.w.inside(x, y) || this.w.houseAt(x, y) >= 0 || this.w.walk[this.w.index(x, y)]! <= 0) continue;
        this.cells[this.cell(x, y)]!.push({ x, y, nx: -c * side, ny: s * side, h: height, kind: 'thing', house: -1, floor: 0, view: -1, owner: '' });
      }
    }
  }

  private cell(x: number, y: number): number {
    const c = Math.min(this.cols - 1, Math.max(0, (x / CELL) | 0));
    const r = Math.min(this.rows - 1, Math.max(0, (y / CELL) | 0));
    return r * this.cols + c;
  }
  near(at: Vec2, reach: number): Slot[] {
    const out: Slot[] = [];
    const r0 = Math.max(0, Math.floor((at.y - reach) / CELL));
    const r1 = Math.min(this.rows - 1, Math.floor((at.y + reach) / CELL));
    const c0 = Math.max(0, Math.floor((at.x - reach) / CELL));
    const c1 = Math.min(this.cols - 1, Math.floor((at.x + reach) / CELL));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        for (const s of this.cells[r * this.cols + c]!) if (!(s.house >= 0 && this.burning.has(s.house)) && Math.hypot(s.x - at.x, s.y - at.y) <= reach) out.push(s);
      }
    }
    return out;
  }

  /** Height of the eyes of a man who fights from here, above the floor. */
  eye(s: Slot): number {
    return Math.min(1.6, Math.max(s.h + 0.25, s.kind === 'house' ? 1.4 : 0.4));
  }
  floorHeight(s: Slot): number {
    if (s.house < 0) return this.w.ground(s.x, s.y) - (s.kind === 'hole' ? s.h : 0);
    const h = this.w.houses[s.house]!;
    return h.base + s.floor * h.src.storeyHeight;
  }

  /** How much ground one overlooks from here in a direction: near, middle and far, straight and to both sides. */
  viewTowards(s: Slot, fx: number, fy: number): number {
    if (s.h > 1.5) return 0;
    const z = this.floorHeight(s) + this.eye(s);
    let sum = 0;
    for (const angle of [-0.45, 0, 0.45]) {
      const c = Math.cos(angle);
      const n = Math.sin(angle);
      const dx = fx * c - fy * n;
      const dy = fx * n + fy * c;
      for (const d of [25, 60, 120]) {
        const x = s.x + dx * d;
        const y = s.y + dy * d;
        if (!this.w.inside(x, y)) continue;
        const seen = this.w.clear(s.x, s.y, z, x, y, this.w.ground(x, y) + 1.1, s.house, this.w.houseAt(x, y));
        if (seen < 0.1) break;
        sum += seen;
      }
    }
    return sum / 9;
  }

  /** How good it is for a man who wants to fight in direction f, near a point. Higher is better, below 0 is worse than lying in the grass. */
  score(s: Slot, at: Vec2, fx: number, fy: number, wantView: number, look = false): number {
    const round = s.nx === 0 && s.ny === 0;
    const facing = round ? 0.8 : s.nx * fx + s.ny * fy;
    if (facing < 0.3) return -9;
    const d = Math.hypot(s.x - at.x, s.y - at.y);
    let v = WORTH[s.kind] + facing * 1.2 - d / 7;
    if (s.h > 1.5) v -= 1.2;
    if (wantView > 0) {
      let view = s.view;
      if (view < 0 && look) {
        // Somebody only asks. What he is told is remembered for the next question, not for the battle.
        view = this.asked.get(s) ?? -1;
        if (view < 0) this.asked.set(s, (view = round ? this.viewTowards(s, fx, fy) : this.viewTowards(s, s.nx, s.ny)));
      } else if (view < 0) s.view = view = round ? this.viewTowards(s, fx, fy) : this.viewTowards(s, s.nx, s.ny);
      v += (view - 0.25) * 2.2 * wantView;
    }
    return v;
  }
}
