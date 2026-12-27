import type { Contact, Rng, SideView, Vec2 } from '../shared/index.ts';
import { TICKS_PER_SECOND, clamp, createRng, dist } from '../shared/index.ts';
import type { Unit } from './forces.ts';
import { addFire } from './fields.ts';
import { canFight, kindOf } from './forces.ts';
import { imagine } from './layout.ts';
import type { Appraisal } from './sites.ts';
import { centre, startAreas } from './sites.ts';
import { CELL, TALL } from './terrain.ts';
import type { Terrain } from './terrain.ts';

/** An enemy team that someone has noticed, kept in mind after it is out of sight. */
export interface Track {
  id: string;
  at: Vec2;
  loose: number;
  guess: Contact['guess'];
  level: Contact['level'];
  /** 0 to 1: is it still there? */
  sure: number;
  seenTick: number;
  firstTick: number;
  /** 0 to 1, as far as anyone can tell. */
  strength: number;
  pinned: number;
  /** Running away or giving up. */
  beaten: boolean;
  /** Metres per second. */
  drift: Vec2;
  /** The most men anyone has counted there. 0 = nobody has seen them. */
  men: number;
  /** Where a tank points its front, when somebody can see it. */
  heading?: number;
  /** The tick in which he last did us harm: somebody he can see was hit, or had to throw himself down. */
  hot?: number;
}

/**
 * Ground where own men were hit. That is a fact, whatever the commander thinks who can see it from where. Nobody is sent there again until the reason is gone:
 * by = the known enemies who may have done it. Nobody known = it was somebody whom nobody has seen.
 */
export interface KillingGround { at: Vec2; radius: number; weight: number; tick: number; by: string[]; live: number; view?: Uint8Array }

/** Squares of 20 metres for thinking about enemies nobody has seen. */
export const SQUARE = 5;

export class Beliefs {
  readonly t: Terrain;
  readonly ground: Appraisal;
  tracks: Track[] = [];
  /** Expected number of unseen enemy teams per square. */
  readonly unseen: Float32Array;
  readonly cols: number;
  readonly rows: number;
  /** The most likely hiding place in every square. */
  readonly spot: Int32Array;
  private readonly sx: Float32Array;
  private readonly sy: Float32Array;
  killing: KillingGround[] = [];
  /** Danger from enemies that someone has noticed, per cell. 1 = in front of a machine gun. */
  readonly known: Float32Array;
  /** Danger from enemies that only might be there. */
  readonly guess: Float32Array;
  /** Both for men who walk upright. A bank that hides whoever lies behind it shows him as soon as he gets up and goes. */
  readonly tall: Float32Array;
  readonly tallGuess: Float32Array;
  tick = 0;
  /** Where enemy shells have come down lately. The first two are for finding the range: a warning. */
  shells: { at: Vec2; tick: number }[] = [];
  /** The ground that is being beaten right now: 1 where the shells come down. Null as long as fewer than two have fallen. */
  beaten: Float32Array | null = null;
  /** Where own mortars and guns were told to shoot, so that nobody runs from his own shells. */
  ownFire: { at: Vec2; tick: number; radius: number }[] = [];
  /** How much dearer ground is because of mines: known fields, and after the first find every gate in front of them. Null = no mines known. */
  mined: Float32Array | null = null;
  private mineKey = '';
  private craters = -1;
  /** How many enemy teams we reckon with, seen and unseen. */
  expected: number;
  readonly defending: boolean;
  /** How many of them must still be somewhere, because nobody has seen them yet. */
  private hidden: number;
  private counted = new Set<string>();
  private hurt: Float32Array | null = null;
  /** Where each team stood when it last looked round. */
  private looked = new Map<string, Vec2>();
  private last = new Map<string, { men: number; pinned: number; at: Vec2 }>();
  private dangerTick = -1e9;
  private dangerKey = '';
  private driftTick = 0;

  constructor(t: Terrain, ground: Appraisal, defending: boolean, expected: number, rng?: Rng) {
    this.t = t;
    this.ground = ground;
    this.defending = defending;
    this.expected = expected;
    this.hidden = expected;
    this.cols = Math.ceil(t.cols / SQUARE);
    this.rows = Math.ceil(t.rows / SQUARE);
    this.unseen = new Float32Array(this.cols * this.rows);
    this.spot = new Int32Array(this.cols * this.rows);
    this.known = new Float32Array(t.size);
    this.guess = new Float32Array(t.size);
    this.tall = new Float32Array(t.size);
    this.tallGuess = new Float32Array(t.size);
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        let best = -1;
        let top = -1;
        for (let y = r * SQUARE; y < Math.min(t.rows, (r + 1) * SQUARE); y++) {
          for (let x = c * SQUARE; x < Math.min(t.cols, (c + 1) * SQUARE); x++) {
            const i = y * t.cols + x;
            const s = t.cover[i]! + t.hide[i]! * 0.5 + (Number.isFinite(t.walk[i]!) ? 0.1 : -1);
            if (s > top) {
              top = s;
              best = i;
            }
          }
        }
        this.spot[r * this.cols + c] = best;
      }
    }
    this.sx = Float32Array.from(this.spot, (c) => t.centre(c).x);
    this.sy = Float32Array.from(this.spot, (c) => t.centre(c).y);
    this.assume(rng);
  }

  square(p: Vec2): number {
    const i = this.t.index(p);
    return Math.floor(Math.floor(i / this.t.cols) / SQUARE) * this.cols + Math.floor((i % this.t.cols) / SQUARE);
  }

  /** Before the first contact: where would a sensible enemy be? Two officers never quite agree about that. */
  private assume(rng?: Rng): void {
    if (this.defending) {
      // A small landing on this side of the river counts for more than its size.
      const areas = startAreas(this.t, 'attacker');
      const all = areas.reduce((n, c) => n + Math.sqrt(c.length), 0);
      for (const cells of areas) {
        for (const c of cells) {
          const s = this.square(this.t.centre(c));
          this.unseen[s] = this.unseen[s]! + (this.expected * Math.sqrt(cells.length)) / all / cells.length;
        }
      }
      return;
    }
    // He would place his men much as we would. Imagine it a few times, and spread the doubt around each guess.
    const guesses = rng ? 3 : 1;
    for (let n = 0; n < guesses; n++) {
      for (const p of imagine(this.t, this.ground, this.expected, rng ?? createRng(n + 1))) {
        const w = p.duty === 'rear' ? 0.3 : p.duty === 'reserve' ? 0.6 : 1;
        for (let s = 0; s < this.unseen.length; s++) {
          const d = Math.hypot(this.sx[s]! - p.at.x, this.sy[s]! - p.at.y);
          if (d < 60) this.unseen[s] = this.unseen[s]! + w * Math.exp(-((d / 24) ** 2)) * (0.15 + this.t.cover[this.spot[s]!]!);
        }
      }
    }
    for (const site of this.ground.sites) {
      const s = this.square(site.at);
      this.unseen[s] = Math.max(this.unseen[s]!, site.score ** 3 * 0.25);
    }
    this.normalise(this.expected);
  }
  private normalise(total: number): void {
    let sum = 0;
    for (const v of this.unseen) sum += v;
    if (sum <= 0) return;
    for (let i = 0; i < this.unseen.length; i++) this.unseen[i] = (this.unseen[i]! * total) / sum;
  }

  /** Call about once a second. */
  update(view: SideView, units: Unit[]): void {
    const dt = clamp((view.tick - this.tick) / TICKS_PER_SECOND, 0, 10);
    this.tick = view.tick;
    this.follow(view, dt);
    this.count(view);
    this.mines(view);
    this.feel(units);
    this.look(units, dt);
    this.missing();
    if (view.tick - this.driftTick >= 10 * TICKS_PER_SECOND) {
      this.driftTick = view.tick;
      this.wander();
    }
    this.reasons(view);
    for (const k of this.killing) k.weight *= Math.exp(-dt / 900);
    this.killing = this.killing.filter((k) => k.weight > 0.15);
  }

  /**
   * Whoever is not in one hedge is in another. A company does not vanish because somebody has looked at an empty field for five
   * minutes: what is ruled out here becomes likelier there, and most of all where nobody has looked yet.
   */
  private missing(): void {
    if (this.defending) return;
    let sum = 0;
    for (const v of this.unseen) sum += v;
    // How many there were at the start is a guess as well. Whether the last three exist at all, nobody knows.
    const most = Math.min(this.hidden * 0.8, (this.hidden - 3) * 1.4);
    if (sum <= 0.01 || sum >= most) return;
    const f = most / sum;
    for (let s = 0; s < this.unseen.length; s++) this.unseen[s] = Math.min(Math.max(1, this.unseen[s]!), this.unseen[s]! * f);
  }

  private mines(view: SideView): void {
    const all = view.mines ?? [];
    const key = all.map((f) => `${Math.round(f.at.x)},${Math.round(f.at.y)}`).join();
    if (key === this.mineKey) return;
    this.mineKey = key;
    if (all.length === 0) {
      this.mined = null;
      return;
    }
    const cost = new Float32Array(this.t.size).fill(1);
    // Who has mined one gate has mined others. Pushing through the hedge takes longer and is safer.
    if (all.some((f) => !f.own)) for (let i = 0; i < cost.length; i++) if (this.t.gate[i] && this.ground.toGoal.cost[i]! > 25 && this.ground.toGoal.cost[i]! < 260) cost[i] = 5;
    for (const f of all) this.t.around(f.at, f.radius + 3.5, (i) => (cost[i] = 14));
    this.mined = cost;
  }

  private count(view: SideView): void {
    const all = view.scars.craters;
    if (this.craters < 0) this.craters = all.length;
    this.ownFire = this.ownFire.filter((f) => view.tick - f.tick < 1500);
    for (let i = this.craters; i < all.length; i++) {
      const c = all[i]!;
      // Our own shells, unless they come down among our own men. Then it does not matter whose they are.
      if (this.ownFire.some((f) => dist(f.at, c.at) < f.radius) && !view.own.some((u) => dist(u.at, c.at) < 22)) continue;
      this.shells.push({ at: { ...c.at }, tick: view.tick });
    }
    this.craters = all.length;
    this.shells = this.shells.filter((s) => view.tick - s.tick < 900);
    const now = this.shells.filter((s) => view.tick - s.tick < 500);
    this.beaten = now.length < 2 ? null : new Float32Array(this.t.size);
    if (this.beaten) for (const s of now) this.t.around(s.at, 32, (i, d) => { this.beaten![i] = Math.max(this.beaten![i]!, 1 - d / 45); });
  }
  /** 0 = quiet, 1 = shells are falling right here. */
  shelling(p: Vec2, seconds = 45): number {
    let w = 0;
    for (const s of this.shells) {
      const age = (this.tick - s.tick) / TICKS_PER_SECOND;
      const d = dist(s.at, p);
      if (age < seconds && d < 55) w = Math.max(w, 1 - d / 70);
    }
    return w;
  }

  private follow(view: SideView, dt: number): void {
    for (const tr of this.tracks) {
      const mobile = !this.defending ? 420 : 150;
      const life = tr.level === 'sound' ? 60 : tr.guess === 'gun' ? 900 : mobile;
      if (tr.seenTick < view.tick) {
        tr.sure *= Math.exp(-dt / life);
        tr.loose = Math.min(80, tr.loose + dt * (this.defending ? 0.25 : 0.08));
        tr.pinned *= Math.exp(-dt / 25);
      }
      // Our men stand there and see nobody: he is gone.
    }
    for (const c of view.contacts) {
      let tr = this.tracks.find((x) => x.id === c.id);
      const fresh = c.lastSeenTick >= view.tick - 2 * TICKS_PER_SECOND;
      if (!tr) {
        if (!fresh && view.tick - c.lastSeenTick > 120 * TICKS_PER_SECOND) continue;
        tr = { id: c.id, at: { ...c.at }, loose: c.uncertainty, guess: c.guess, level: c.level, sure: 0.9, seenTick: c.lastSeenTick,
          firstTick: view.tick, strength: 1, pinned: 0, beaten: false, drift: { x: 0, y: 0 }, men: 0 };
        this.tracks.push(tr);
        // Each of them only once. A beaten team is reported again every second, and is still only one team less.
        if (!this.counted.has(c.id)) {
          this.counted.add(c.id);
          this.absorb(c.at, Math.max(25, c.uncertainty));
        }
      }
      if (c.lastSeenTick <= tr.seenTick && tr.firstTick !== view.tick) continue;
      const gone = (c.lastSeenTick - tr.seenTick) / TICKS_PER_SECOND;
      if (gone > 0.5 && gone < 15) {
        const f = clamp(gone / 6, 0.1, 1);
        tr.drift.x += ((c.at.x - tr.at.x) / gone - tr.drift.x) * f;
        tr.drift.y += ((c.at.y - tr.at.y) / gone - tr.drift.y) * f;
      }
      tr.at = { ...c.at };
      tr.loose = c.uncertainty;
      tr.level = c.level;
      if (c.guess !== 'unknown') tr.guess = c.guess;
      tr.seenTick = c.lastSeenTick;
      tr.sure = c.level === 'sound' ? 0.5 : c.level === 'suspected' ? 0.75 : 1;
      if (c.team) {
        const able = c.team.soldiers.filter(canFight);
        tr.strength = c.team.vehicle && c.team.vehicle.state !== 'ok' && c.team.vehicle.state !== 'immobilised'
          ? 0 : able.length / Math.max(1, c.team.soldiers.length);
        tr.pinned = able.reduce((a, s) => a + s.pinned, 0) / Math.max(1, able.length);
        tr.beaten = able.length === 0;
        tr.men = Math.max(tr.men, able.length);
        if (c.team.vehicle) tr.heading = c.team.vehicle.heading;
        if (tr.guess === 'unknown') tr.guess = guessOf(kindOf(c.team));
      }
    }
    // Lost from sight without having been beaten: he is somewhere again.
    for (const x of this.tracks) {
      if (x.sure > 0.08 || x.strength <= 0 || x.beaten || x.level === 'sound' || !this.counted.has(x.id)) continue;
      this.counted.delete(x.id);
      this.hidden += 1;
    }
    this.tracks = this.tracks.filter((x) => x.sure > 0.08 && x.strength > 0 && !(x.beaten && x.strength < 0.2));
  }

  /** A team that was only a suspicion is now a fact: take it out of the unseen. */
  private absorb(at: Vec2, radius: number): void {
    this.hidden = Math.max(1, this.hidden - 1);
    let left = 1;
    const order: { s: number; d: number }[] = [];
    for (let s = 0; s < this.unseen.length; s++) {
      const d = dist(this.t.centre(this.spot[s]!), at);
      if (d < radius + 60 && this.unseen[s]! > 0) order.push({ s, d });
    }
    order.sort((a, b) => a.d - b.d);
    for (const o of order) {
      const take = Math.min(left, this.unseen[o.s]!);
      this.unseen[o.s] = this.unseen[o.s]! - take;
      left -= take;
      if (left <= 0) return;
    }
    // Nobody expected him here. Then there are fewer left elsewhere, but never none.
    let sum = 0;
    for (const v of this.unseen) sum += v;
    if (sum > 1) this.normalise(Math.max(1, sum - left * 0.7));
  }

  /** Own men are hit or pinned: remember the place, and suspect every hiding place that looks at it. */
  private feel(units: Unit[]): void {
    for (const u of units) {
      // They have gone over to another team, all alive.
      if (u.view.joined) {
        this.last.delete(u.id);
        continue;
      }
      const was = this.last.get(u.id);
      this.last.set(u.id, { men: u.men, pinned: u.pinned, at: { ...u.at } });
      if (!was) continue;
      const lost = Math.max(0, was.men - u.men);
      const shock = Math.max(0, u.pinned - was.pinned);
      if (lost === 0 && shock < 0.12) continue;
      if (lost > 0) this.markKilling(u.at, lost * 0.35);
      const by = this.tracks.filter((tr) => tr.sure > 0.4 && !tr.beaten && dist(tr.at, u.at) < 400 && this.t.viewOf(tr.at)[this.t.index(u.at)]! > 38);
      for (const tr of by) tr.hot = this.tick;
      if (by.length > 0) continue;
      const seen = this.t.viewAt(u.at);
      const evidence = clamp(lost * 0.6 + shock, 0, 1.5);
      let sum = 0;
      const heat: number[] = [];
      for (let s = 0; s < this.unseen.length; s++) {
        const cell = this.spot[s]!;
        const d = dist(this.t.centre(cell), u.at);
        const v = d < 420 ? (seen[cell]! / 255) * this.t.cover[cell]! * Math.exp(-d / 200) : 0;
        heat.push(v);
        sum += v;
      }
      if (sum < 0.01) continue;
      for (let s = 0; s < heat.length; s++) this.unseen[s] = Math.min(1.5, this.unseen[s]! * (1 + heat[s]! * evidence) + (heat[s]! / sum) * 0.35 * evidence);
    }
  }
  markKilling(at: Vec2, weight: number): void {
    const near = this.killing.find((k) => dist(k.at, at) < 30);
    delete near?.view;
    if (near) {
      near.weight = Math.min(3, near.weight + weight);
      near.tick = this.tick;
      near.at = { x: (near.at.x * 2 + at.x) / 3, y: (near.at.y * 2 + at.y) / 3 };
    } else this.killing.push({ at: { ...at }, radius: 40, weight, tick: this.tick, by: [], live: 1 });
    this.paint();
  }

  /** Looking at a hedge for a while without seeing anyone makes it less suspicious, but never quite safe. */
  private look(units: Unit[], step: number): void {
    // One half of the teams reports in this second, the other half in the next.
    const turn = Math.floor(this.tick / TICKS_PER_SECOND) % 2;
    const dt = step * 2;
    for (const [k, u] of units.entries()) {
      if (k % 2 !== turn || u.men === 0 || u.broken) continue;
      // On the march nobody looks round at every step.
      const old = this.looked.get(u.id);
      const from = u.moving && old && dist(old, u.at) < 11 ? old : u.at;
      if (from !== old) this.looked.set(u.id, { ...u.at });
      const v = this.t.viewAt(from);
      for (let s = 0; s < this.unseen.length; s++) {
        if (this.unseen[s]! < 0.004) continue;
        const cell = this.spot[s]!;
        const dx = this.sx[s]! - u.at.x;
        const dy = this.sy[s]! - u.at.y;
        if (dx * dx + dy * dy > 350 * 350) continue;
        const d = Math.sqrt(dx * dx + dy * dy);
        const seen = d < 12 ? 1 : v[cell]! / 255;
        if (seen < 0.1) continue;
        const rate = d < 25 ? 0.2 : 0.035 * Math.exp(-d / 130) * (1 - 0.65 * this.t.hide[cell]!);
        this.unseen[s] = this.unseen[s]! * Math.exp(-rate * seen * dt * (1 - u.pinned));
      }
      for (const tr of this.tracks) {
        const d = dist(tr.at, u.at);
        if (tr.seenTick < this.tick - 50 && d < 30 + tr.loose * 0.3 && this.t.sees(u.at, tr.at) > 0.4) tr.sure *= Math.exp(-dt / 12);
      }
    }
  }

  /** Unseen enemies move: attackers towards the goal, defenders hardly at all. */
  private wander(): void {
    const next = new Float32Array(this.unseen);
    const { cost } = this.ground.toGoal;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const s = r * this.cols + c;
        const mass = this.unseen[s]!;
        if (mass < 0.002) continue;
        const here = cost[this.spot[s]!]!;
        const ways: { s: number; w: number }[] = [];
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if ((dr === 0 && dc === 0) || c + dc < 0 || r + dr < 0 || c + dc >= this.cols || r + dr >= this.rows) continue;
            const j = s + dr * this.cols + dc;
            const cell = this.spot[j]!;
            const gain = here - cost[cell]!;
            if (!Number.isFinite(gain) && Number.isFinite(here)) continue;
            const pull = this.defending ? Math.max(0.05, gain / 15) : 0.3;
            ways.push({ s: j, w: pull * (0.3 + this.t.hide[cell]!) });
          }
        }
        const sum = ways.reduce((a, w) => a + w.w, 0);
        if (sum <= 0) continue;
        const share = this.defending ? 0.16 : 0.012;
        next[s] = next[s]! - mass * share;
        for (const w of ways) next[w.s] = next[w.s]! + (mass * share * w.w) / sum;
      }
    }
    this.unseen.set(next);
  }

  /** Works out both danger maps. Costly, so it is only done when something changed or time has passed. */
  assess(force = false): void {
    const key = this.tracks.map((x) => `${x.id}:${this.t.index(x.at)}:${Math.round(x.sure * 4)}:${Math.round(x.pinned * 3)}`).join();
    if (!force && this.tick - this.dangerTick < (key === this.dangerKey ? 120 : 40)) return;
    this.dangerTick = this.tick;
    this.dangerKey = key;
    this.known.fill(0);
    this.guess.fill(0);
    this.tall.fill(0);
    this.tallGuess.fill(0);
    for (const tr of this.tracks) {
      if (tr.beaten) continue;
      const w = tr.sure * (0.3 + 0.7 * tr.strength) * (1 - 0.7 * tr.pinned);
      this.shine(this.known, tr.at, tr.guess, w, tr.loose);
      this.shine(this.tall, tr.at, tr.guess, w, tr.loose, TALL);
    }
    const hot = this.suspects(14);
    for (const s of hot) {
      this.shine(this.guess, s.at, 'machineGun', Math.min(1, s.p) * 0.8, 0);
      this.shine(this.tallGuess, s.at, 'machineGun', Math.min(1, s.p) * 0.8, 0, TALL);
    }
  }

  /** Shells have fallen there: whoever was there is hurt, gone, or lies at the bottom of his hole. */
  soften(at: Vec2, radius: number): void {
    for (let s = 0; s < this.unseen.length; s++) if (Math.hypot(this.sx[s]! - at.x, this.sy[s]! - at.y) < radius) {
      this.hidden -= this.unseen[s]! * 0.5;
      this.unseen[s] = this.unseen[s]! * 0.5;
    }
  }

  /** The squares that most likely hide someone. */
  suspects(count: number, least = 0.05): { at: Vec2; p: number; s: number }[] {
    const all: { at: Vec2; p: number; s: number }[] = [];
    for (let s = 0; s < this.unseen.length; s++) if (this.unseen[s]! > least) all.push({ at: this.t.centre(this.spot[s]!), p: this.unseen[s]!, s });
    return all.sort((a, b) => b.p - a.p || a.s - b.s).slice(0, count);
  }

  /** Thinks something through as if these enemies were kept down: their fire counts for a fifth, and those who might be somewhere else for less than half. */
  heldDown<T>(down: Track[], think: () => T): T {
    const maps = [this.known, this.guess, this.tall, this.tallGuess];
    const before = maps.map((x) => x.slice());
    const his = new Float32Array(this.known.length);
    const upright = new Float32Array(this.known.length);
    for (const tr of down) {
      const w = 0.8 * tr.sure * (0.3 + 0.7 * tr.strength) * (1 - 0.7 * tr.pinned);
      this.shine(his, tr.at, tr.guess, w, tr.loose);
      this.shine(upright, tr.at, tr.guess, w, tr.loose, TALL);
    }
    for (let i = 0; i < his.length; i++) {
      if (his[i]! > 0) this.known[i] = Math.max(0, this.known[i]! - his[i]!);
      if (upright[i]! > 0) this.tall[i] = Math.max(0, this.tall[i]! - upright[i]!);
      this.guess[i] = this.guess[i]! * 0.4;
      this.tallGuess[i] = this.tallGuess[i]! * 0.4;
    }
    const out = think();
    maps.forEach((x, k) => x.set(before[k]!));
    return out;
  }

  private shine(out: Float32Array, at: Vec2, kind: Contact['guess'], weight: number, loose: number, top?: number): void {
    if (weight < 0.03) return;
    // Someone we only heard is most likely in the best cover close by.
    let cell = this.t.index(at);
    if (loose > 6) {
      let top = -1;
      this.t.around(at, Math.min(loose, 40), (i, d) => {
        const s = this.t.cover[i]! + this.t.hide[i]! * 0.4 - d * 0.004;
        if (s > top) {
          top = s;
          cell = i;
        }
      });
    }
    // A squad lies along a stretch of hedge, a gun or a tank stands in one place.
    addFire(this.t, out, cell, kind, weight, loose > 0 && loose < 4 ? at : undefined, kind !== 'tank' && kind !== 'gun' && kind !== 'mortar', top);
  }

  /** For men on the move. The bank beside which they walk is hardly any cover for them. */
  walking(i: number): number {
    return (this.tall[i]! + this.tallGuess[i]! * 0.6) * (1 - 0.4 * this.t.cover[i]!);
  }
  /** Expected danger in a cell for somebody who lies there, with the cover taken into account. */
  danger(i: number): number {
    return (this.known[i]! + this.guess[i]! * 0.6) * (1 - 0.75 * this.t.cover[i]!);
  }
  /** Who shoots at each of these places, and is he still able to? Smoke in front of him or his head down will do for a while. */
  private reasons(view: SideView): void {
    for (const k of this.killing) {
      if (this.tick - k.tick < 600) {
        for (const x of this.tracks) if (!x.beaten && x.sure > 0.4 && x.guess !== 'mortar' && !k.by.includes(x.id) && dist(x.at, k.at) < 330) k.by.push(x.id);
      }
      let live = 0;
      for (const id of k.by) {
        const x = this.tracks.find((q) => q.id === id);
        if (!x || x.beaten || x.strength < 0.2) continue;
        const blind = view.smoke.some((c) => c.density > 0.3 && dist(c.at, x.at) < c.radius + 6);
        live = Math.max(live, (1 - 0.8 * x.pinned) * (blind ? 0.25 : 1));
      }
      // Nobody seen, or he has gone somewhere else since: after some minutes it is worth another look.
      k.live = k.by.length > 0 && live > 0 ? live : k.by.length > 0 ? 0 : Math.exp(-(this.tick - k.tick) / 3000);
      k.view ??= this.t.viewFrom(this.t.index(k.at));
    }
    this.paint();
  }
  /** The map that `killingAt` reads. Ways are asked for it a hundred thousand times in a second. */
  private paint(): void {
    if (this.killing.length === 0) {
      this.hurt = null;
      return;
    }
    const hurt = (this.hurt ??= new Float32Array(this.t.size));
    hurt.fill(0);
    for (const k of this.killing) {
      this.t.around(k.at, k.radius, (i, d) => {
        const w = k.weight * k.live * (1 - (0.5 * d) / k.radius) * (d < 6 ? 1 : (k.view?.[i] ?? 255) / 255);
        if (w > hurt[i]!) hurt[i] = w;
      });
    }
  }
  /** How badly own men fared here. Dead ground a few steps away is not part of it: only cells that lie in view of the place where they were hit. */
  killingAt(i: number): number {
    return this.hurt === null ? 0 : this.hurt[i]!;
  }

  /** Enemy teams reckoned to be within the radius, seen and unseen. */
  enemyNear(at: Vec2, radius: number): number {
    let sum = 0;
    for (const tr of this.tracks) if (!tr.beaten && dist(tr.at, at) < radius + tr.loose * 0.5) sum += tr.sure * (0.4 + 0.6 * tr.strength);
    for (let s = 0; s < this.unseen.length; s++) {
      if (this.unseen[s]! > 0.01 && Math.abs(this.sx[s]! - at.x) < radius && Math.hypot(this.sx[s]! - at.x, this.sy[s]! - at.y) < radius) sum += this.unseen[s]!;
    }
    return sum;
  }
  /** The middle of everything known about the enemy. */
  weight(): Vec2 | null {
    const sure = this.tracks.filter((x) => x.sure > 0.3 && !x.beaten);
    return sure.length > 0 ? centre(sure.map((x) => x.at)) : null;
  }
}

const guessOf = (k: ReturnType<typeof kindOf>): Contact['guess'] =>
  k === 'machineGun' ? 'machineGun' : k === 'mortar' ? 'mortar' : k === 'gun' ? 'gun' : k === 'vehicle' ? 'tank' : 'infantry';
