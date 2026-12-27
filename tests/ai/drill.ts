import { Terrain } from '../../src/ai/terrain.ts';
import type {
  Battle, BattleMap, BattleResult, BattleSetup, Contact, Order, OrderReply, Rng, Side, SideView, SoldierView, TeamKind, TeamOrder,
  TeamView, Vec2,
} from '../../src/shared/index.ts';
import { clamp, createRng, dist } from '../../src/shared/index.ts';

/**
 * The drill field: a battle with teams as pieces, simple but honest rules, and very fast. It lets the commander be
 * tested on made-up situations hundreds of times while the real battle rules change. Not a copy of src/sim.
 */
export interface DrillTeam { id: string; side: Side; kind: TeamKind; at: Vec2; men?: number; facing?: number; order?: 'ambush' | 'hold'; openFireAt?: number }
export interface DrillSetup { map: BattleMap; seed: number; attacker?: Side; minutes?: number; teams: DrillTeam[]; hour?: number; /** One battery for the attacker. */ guns?: number }

interface Piece {
  id: string; side: Side; kind: TeamKind; at: Vec2; men: number; full: number; pinned: number; nerve: number; rounds: number; smoke: number;
  path: Vec2[]; order: TeamView['order']; queue: TeamOrder[]; aim: Vec2 | null; openFireAt: number; signal: number;
  fired: number; moved: number; gone: boolean; lastHit: number; setup: number; facing: number;
}
interface Eye { level: number; at: Vec2; loose: number; seen: number }

const POWER: Partial<Record<TeamKind, number>> = { machineGun: 1, vehicle: 1.3, rifle: 0.45, engineer: 0.45, scout: 0.3, platoonHq: 0.3, antiTank: 0.2, sniper: 0.25, gun: 0.6 };
const REACH: Partial<Record<TeamKind, number>> = { machineGun: 450, vehicle: 450, gun: 500, sniper: 400, scout: 180, antiTank: 100 };
const SPEED: Partial<Record<TeamOrder['order'], number>> = { move: 1.2, fast: 3, sneak: 0.4, advance: 0.75, assault: 2.2, fallBack: 2 };
const other = (s: Side): Side => (s === 'allied' ? 'axis' : 'allied');

export class Drill implements Battle {
  tick = 0;
  readonly t: Terrain;
  readonly pieces: Piece[];
  /** Everything that was ordered, for tests that ask what the commander did. */
  readonly orders: { tick: number; side: Side; order: Order }[] = [];
  readonly losses: { tick: number; at: Vec2; side: Side; team: string; men: number }[] = [];
  smoke: { at: Vec2; radius: number; density: number; until: number }[] = [];
  private readonly setup: DrillSetup;
  private readonly attacker: Side;
  private readonly rng: Rng;
  private readonly eyes: Record<Side, Map<string, Eye>> = { allied: new Map(), axis: new Map() };
  private shells: { tick: number; at: Vec2; smoke: boolean; by: string }[] = [];
  private held = 0;
  /** When and where the battery fires. */
  readonly missions: { called: number; from: number; until: number; at: Vec2 }[] = [];
  private done: BattleResult | null = null;

  constructor(setup: DrillSetup) {
    this.setup = setup;
    this.t = new Terrain(setup.map);
    this.attacker = setup.attacker ?? 'allied';
    this.rng = createRng(setup.seed);
    this.pieces = setup.teams.map((d) => {
      const men = d.men ?? (d.kind === 'rifle' || d.kind === 'engineer' ? 6 : d.kind === 'machineGun' ? 5 : d.kind === 'platoonHq' ? 4 : 3);
      return { id: d.id, side: d.side, kind: d.kind, at: { ...d.at }, men, full: men, pinned: 0, nerve: 0.75 + this.rng.range(0, 0.25), rounds: 1,
        smoke: d.kind === 'mortar' ? 6 : d.kind === 'rifle' || d.kind === 'engineer' || d.kind === 'platoonHq' ? 2 : 0, path: [], order: d.order ?? 'none', queue: [],
        aim: null, openFireAt: d.openFireAt ?? Infinity, signal: 0, fired: -999, moved: -999, gone: false, lastHit: -999, setup: 0, facing: d.facing ?? 0 };
    });
  }

  private live(side?: Side): Piece[] {
    return this.pieces.filter((p) => !p.gone && p.men > 0 && (!side || p.side === side));
  }

  step(): void {
    if (this.done) return;
    this.tick++;
    if (this.tick % 5 !== 0) return;
    const dt = 0.5;
    if (this.smoke.some((s) => s.until < this.tick)) this.smoke = this.smoke.filter((s) => s.until >= this.tick);
    this.t.refresh({ scars: NOTHING, smoke: this.smoke });
    for (const p of this.live()) this.move(p, dt);
    for (const side of ['allied', 'axis'] as Side[]) this.watch(side, dt);
    for (const p of this.live()) this.shoot(p, dt);
    this.burst();
    for (const p of this.live()) {
      p.pinned = Math.max(0, p.pinned - dt * 0.05);
      const near = this.live(p.side).filter((o) => o !== p && dist(o.at, p.at) < 60).length;
      p.nerve = Math.min(0.9, p.nerve + dt * (near > 0 ? 0.0012 : 0.0004));
      if (p.nerve < 0.25 && p.order !== 'fallBack') this.run(p);
    }
    this.judge();
  }

  private run(p: Piece): void {
    const down = p.side === this.attacker ? 'attacker' : 'defender';
    const z = this.setup.map.zones.find((x) => x.role === down)!.outline;
    const y = down === 'attacker' ? Math.min(...z.map((q) => q.y)) + 5 : Math.max(...z.map((q) => q.y)) - 5;
    p.order = 'fallBack';
    p.queue = [];
    p.path = [{ x: p.at.x, y }];
  }

  private move(p: Piece, dt: number): void {
    const to = p.path[0];
    if (!to || p.signal) {
      const next = p.queue.shift();
      if (next && !p.signal) this.begin(p, next);
      return;
    }
    if (p.kind === 'mortar' || p.kind === 'machineGun') p.setup = 8;
    const i = this.t.index(p.at);
    const down = p.pinned > 0.65 && p.order !== 'fallBack';
    // Men in the open do not stay there: they crawl on. Men in cover stay down.
    if (down && this.t.cover[i]! > 0.3) return;
    const price = (p.kind === 'vehicle' ? this.t.drive[i]! : this.t.walk[i]!);
    const slow = Number.isFinite(price) ? clamp(price * (p.kind === 'vehicle' ? 3 : 1.3), 0.5, 6) : 5;
    let left = ((SPEED[p.order as TeamOrder['order']] ?? 1.2) * (p.kind === 'vehicle' ? 2 : 1) * (p.kind === 'machineGun' || p.kind === 'mortar' ? 0.8 : 1) * (down ? 0.35 : 1) * dt) / slow;
    p.moved = this.tick;
    while (left > 0 && p.path.length > 0) {
      const g = p.path[0]!;
      const d = dist(p.at, g);
      if (d <= left) {
        p.at = { ...g };
        left -= d;
        p.path.shift();
      } else {
        p.at = { x: p.at.x + ((g.x - p.at.x) * left) / d, y: p.at.y + ((g.y - p.at.y) * left) / d };
        left = 0;
      }
    }
    if (p.path.length === 0) {
      if (p.order === 'fallBack' && p.nerve < 0.3) p.gone = p.nerve < 0.15 || this.rng.chance(0.5);
      p.order = 'none';
    }
  }

  private seen(a: Piece, b: Piece): number {
    return this.t.viewFrom(this.t.index(a.at))[this.t.index(b.at)]! / 255;
  }

  private watch(side: Side, dt: number): void {
    const known = this.eyes[side];
    for (const e of this.live(other(side))) {
      const i = this.t.index(e.at);
      let gain = 0;
      for (const p of this.live(side)) {
        const d = dist(p.at, e.at);
        const v = d < 10 ? 1 : this.seen(p, e);
        const firing = this.tick - e.fired < 20;
        if (v < 0.1) {
          if (firing && d < 300) gain = Math.max(gain, 0.05);
          continue;
        }
        const moving = this.tick - e.moved < 10;
        const plain = (1 - this.t.hide[i]! * (firing ? 0.45 : moving ? 0.8 : 0.93)) * (e.order === 'sneak' ? 0.3 : 1);
        gain = Math.max(gain, v * plain * Math.exp(-d / 160) * (firing ? 1.6 : moving ? 0.9 : 0.25) * (1 - p.pinned * 0.7));
      }
      const eye = known.get(e.id) ?? { level: 0, at: { ...e.at }, loose: 60, seen: -1 };
      eye.level = clamp(eye.level + (gain > 0.004 ? gain * dt * 1.2 : -dt * 0.05), 0, 1.2);
      if (gain > 0.02 && eye.level > 0.25) {
        eye.loose = eye.level > 0.9 ? 0 : (1 - eye.level) * 45;
        const a = (this.rng.next() * 2 - 1) * eye.loose * 0.7;
        const b = (this.rng.next() * 2 - 1) * eye.loose * 0.7;
        if (eye.loose === 0 || this.tick - eye.seen > 30) {
          eye.at = { x: e.at.x + a, y: e.at.y + b };
          eye.seen = this.tick;
        }
      }
      known.set(e.id, eye);
    }
  }

  private shoot(p: Piece, dt: number): void {
    if (p.setup > 0 && p.path.length === 0) p.setup -= dt;
    if (p.rounds <= 0 || p.pinned > 0.85 || p.setup > 0) return;
    const running = p.path.length > 0 && !p.signal;
    if (running && p.order !== 'advance' && p.order !== 'assault') return;
    if (p.kind === 'mortar') {
      if (p.aim && this.tick % 50 === 0) {
        this.shells.push({ tick: this.tick + 80, at: { x: p.aim.x + this.rng.range(-14, 14), y: p.aim.y + this.rng.range(-14, 14) }, smoke: false, by: p.id });
        p.rounds -= 1 / 60;
        p.fired = this.tick;
      }
      return;
    }
    const reach = REACH[p.kind] ?? 300;
    const limit = p.order === 'ambush' || p.order === 'hold' ? Math.min(reach, p.openFireAt) : reach;
    const foes = this.live(other(p.side)).map((e) => ({ e, d: dist(e.at, p.at), eye: this.eyes[p.side].get(e.id) }))
      .filter(({ e, d, eye }) => d <= limit && eye && eye.level > 0.6 && (d < 10 || this.seen(p, e) > 0.15));
    const wake = this.tick - p.lastHit < 100;
    if (p.order === 'ambush' && foes.length === 0 && !wake) return;
    foes.sort((x, y) => (x.d + (this.tick - x.e.moved < 20 ? 0 : 60)) - (y.d + (this.tick - y.e.moved < 20 ? 0 : 60)));
    const power = (POWER[p.kind] ?? 0.2) * (p.men / p.full) * (1 - p.pinned) * (running ? 0.4 : 1);
    const best = foes[0];
    if (best && !(p.aim && best.d > 60)) {
      this.hurt(best.e, p, power, best.d, best.d < 10 ? 1 : this.seen(p, best.e), dt);
      return;
    }
    if (p.aim && dist(p.at, p.aim) <= reach) {
      p.fired = this.tick;
      p.rounds -= dt / 500;
      for (const e of this.live(other(p.side))) {
        const off = dist(e.at, p.aim);
        if (off < 16 && this.seen(p, e) > 0.1) this.hurt(e, p, power * 0.6 * (1 - off / 24), dist(e.at, p.at), this.seen(p, e), dt);
      }
    }
  }

  private hurt(e: Piece, by: Piece, power: number, d: number, view: number, dt: number): void {
    by.fired = this.tick;
    by.rounds -= dt / 400;
    // Whoever stands at the edge of the hole is no longer stopped by it.
    const cover = this.t.cover[this.t.index(e.at)]! * (e.path.length > 0 ? 0.6 : 1) * (d < 14 ? 0.35 : 1);
    if (d < 10 && e.pinned > 0.8 && by.pinned < 0.5 && e.kind !== 'vehicle' && this.rng.chance(dt * 0.15)) {
      this.losses.push({ tick: this.tick, at: { ...e.at }, side: e.side, team: e.id, men: e.men });
      e.men = 0;
      e.nerve = 0;
      return;
    }
    const range = d < 15 ? 3 : d < 80 ? 1.4 : d < 250 ? 1 : 0.55;
    e.pinned = Math.min(1, e.pinned + power * range * dt * 0.28 * (1 - 0.35 * cover));
    e.lastHit = this.tick;
    const run = e.path.length > 0 ? (e.order === 'sneak' ? 0.5 : 1) : 0.45;
    const armour = e.kind === 'vehicle' ? (by.kind === 'antiTank' || by.kind === 'gun' || by.kind === 'vehicle' ? 0.5 : 0) : 1;
    this.lose(e, power * range * view * dt * 0.2 * (1 - cover) ** 1.3 * run * armour);
  }

  private lose(e: Piece, expected: number): void {
    if (!this.rng.chance(clamp(expected, 0, 0.9))) return;
    const n = e.kind === 'vehicle' ? e.men : 1;
    e.men -= n;
    e.nerve -= 0.16 + this.rng.range(0, 0.1);
    this.losses.push({ tick: this.tick, at: { ...e.at }, side: e.side, team: e.id, men: n });
    for (const f of this.live(e.side)) if (f !== e && dist(f.at, e.at) < 50) f.nerve -= 0.025;
  }

  private burst(): void {
    for (const s of this.shells.filter((x) => x.tick <= this.tick)) {
      if (s.smoke) this.smoke.push({ at: s.at, radius: 14, density: 0.95, until: this.tick + 900 });
      else {
        for (const e of this.live()) {
          const d = dist(e.at, s.at);
          if (d > 25) continue;
          e.pinned = Math.min(1, e.pinned + 0.3 * (1 - d / 30));
          e.lastHit = this.tick;
          if (d < 12) this.lose(e, 0.35 * (1 - d / 14) * (1 - 0.75 * this.t.cover[this.t.index(e.at)]!) * (e.kind === 'vehicle' ? 0 : 1));
        }
      }
    }
    this.shells = this.shells.filter((x) => x.tick > this.tick);
  }

  private judge(): void {
    const main = [...this.setup.map.places].sort((a, b) => b.value - a.value)[0]!;
    const near = (s: Side) => this.live(s).filter((p) => dist(p.at, main.at) < main.radius + 10 && p.nerve > 0.25).length;
    this.held = near(this.attacker) > 0 && near(other(this.attacker)) === 0 ? this.held + 0.5 : 0;
    const share = (s: Side) => this.live(s).filter((p) => p.nerve > 0.25).reduce((n, p) => n + p.men, 0) / Math.max(1, this.pieces.filter((p) => p.side === s).reduce((n, p) => n + p.full, 0));
    if (this.held >= 90) this.end(this.attacker, 'groundTaken');
    else if (share('allied') < 0.4) this.end('axis', 'withdrawal');
    else if (share('axis') < 0.4) this.end('allied', 'withdrawal');
    else if (this.tick >= (this.setup.minutes ?? 30) * 600) this.end(other(this.attacker), 'exhausted');
  }
  private end(winner: Side, how: BattleResult['how']): void {
    const loss = (s: Side) => ({ dead: this.pieces.filter((p) => p.side === s).reduce((n, p) => n + p.full - Math.max(0, p.men), 0), wounded: 0, captured: 0, vehicles: 0 });
    this.done = { winner, how, summary: '', durationTicks: this.tick, teams: { allied: [], axis: [] }, losses: { allied: loss('allied'), axis: loss('axis') },
      places: [], scars: NOTHING, highlights: [] };
  }

  private begin(p: Piece, o: TeamOrder): void {
    p.order = o.order === 'cancel' ? 'none' : o.order;
    p.openFireAt = o.openFireAt ?? Infinity;
    p.signal = o.signal ?? 0;
    if (o.facing !== undefined) p.facing = o.facing;
    p.aim = null;
    if (o.order === 'fire') {
      const target = o.targetTeam ? this.pieces.find((x) => x.id === o.targetTeam) : undefined;
      p.aim = target ? { ...(this.eyes[p.side].get(target.id)?.at ?? target.at) } : o.path?.[0] ?? null;
      p.path = [];
    } else if (o.order === 'smoke') {
      p.path = [];
      const at = o.path?.[0];
      if (at && p.smoke > 0 && dist(at, p.at) <= (p.kind === 'mortar' ? 600 : 40)) {
        p.smoke--;
        this.shells.push({ tick: this.tick + (p.kind === 'mortar' ? 100 : 30), at: { ...at }, smoke: true, by: p.id });
        p.order = 'none';
      }
    } else if (o.order !== 'hold' && o.order !== 'ambush') p.path = (o.path ?? []).map((q) => ({ ...q }));
  }

  order(side: Side, order: Order): OrderReply {
    this.orders.push({ tick: this.tick, side, order });
    if (order.type === 'withdraw') {
      this.end(other(side), 'withdrawal');
      return { ok: true, warnings: [] };
    }
    if (order.type === 'signal') {
      for (const p of this.live(side)) if (p.signal === order.signal) p.signal = 0;
      return { ok: true, warnings: [] };
    }
    if (order.type === 'support') {
      if (side !== this.attacker || this.missions.length >= (this.setup.guns ?? 0) || this.busyGuns()) return { ok: false, reason: 'Nothing left there' };
      // Somebody who sees the place corrects the first shells. Otherwise they come by the map, and sooner.
      const eye = this.live(side).find((p) => p.id === order.spotter);
      const from = this.tick + 900 + (eye && this.t.sees(eye.at, order.at) > 0.3 ? 460 : 0);
      this.missions.push({ called: this.tick, from, until: from + 450, at: { ...order.at } });
      for (let i = 0; i < 20; i++) this.shells.push({ tick: from + i * 22, at: { x: order.at.x + this.rng.range(-1, 1) * 28, y: order.at.y + this.rng.range(-1, 1) * 28 }, smoke: false, by: 'guns' });
      return { ok: true, warnings: [] };
    }
    if (order.type !== 'team') return { ok: false, reason: 'Not on the drill field' };
    for (const id of order.teams) {
      const p = this.live(side).find((x) => x.id === id);
      if (!p || p.nerve < 0.25) return { ok: false, reason: 'They do not answer' };
      if (order.queue && (p.path.length > 0 || p.queue.length > 0)) p.queue.push(order);
      else {
        p.queue = [];
        this.begin(p, order);
      }
    }
    return { ok: true, warnings: [] };
  }

  private busyGuns(): boolean {
    return this.missions.some((x) => this.tick < x.until);
  }

  private teamView(p: Piece): TeamView {
    const men = Math.max(0, p.men);
    const soldiers: SoldierView[] = Array.from({ length: p.full }, (_, k) => ({
      id: `${p.id}-${k}`, name: `${k}`, role: k === 0 ? 'leader' : 'rifleman', weapon: p.kind, at: { x: p.at.x + (k % 3), y: p.at.y + Math.floor(k / 3) }, lift: 0,
      heading: p.facing, posture: 'crouch', action: 'idle', health: k < men ? 'fit' : 'down',
      nerve: p.nerve < 0.25 ? 'fleeing' : p.nerve < 0.45 ? 'shaken' : 'steady', pinned: p.pinned, tired: 0, rounds: Math.round(p.rounds * 80),
    }));
    return { id: p.id, template: p.kind, kind: p.kind, name: p.kind, side: p.side, at: { ...p.at }, soldiers, order: p.order, path: p.path.map((q) => ({ ...q })),
      status: { text: '', tone: 'calm' }, ammo: Math.max(0, p.rounds), inCommand: true,
      ...(p.kind === 'vehicle' ? { vehicle: { type: 'tank', at: { ...p.at }, heading: p.facing, turretHeading: p.facing, speed: 0, state: 'ok' as const } } : {}) };
  }

  view(side: Side): SideView {
    const contacts: Contact[] = [];
    for (const e of this.pieces.filter((p) => p.side !== side)) {
      const eye = this.eyes[side].get(e.id);
      if (!eye || eye.seen < 0 || this.tick - eye.seen > 3000 || e.men <= 0 || e.gone) continue;
      const now = this.tick - eye.seen < 15 && eye.level > 0.9;
      contacts.push({ id: `c-${e.id}`, at: { ...eye.at }, uncertainty: eye.loose, level: eye.level > 0.9 ? 'identified' : eye.level > 0.6 ? 'seen' : 'suspected',
        guess: eye.level < 0.5 ? 'unknown' : e.kind === 'machineGun' ? 'machineGun' : e.kind === 'vehicle' ? 'tank' : 'infantry', lastSeenTick: eye.seen,
        ...(now ? { team: this.teamView(e) } : {}) });
    }
    const mine = this.pieces.filter((p) => p.side === side && !p.gone);
    return {
      side, tick: this.tick, hour: this.setup.hour ?? 9, weather: 'clear', map: this.setup.map, own: mine.map((p) => this.teamView(p)), contacts,
      places: this.setup.map.places.map((p) => ({ id: p.id, holder: 'none' })),
      support: side === this.attacker && this.setup.guns ? [{ asset: { id: 'guns', kind: 'howitzerBattery', missions: this.setup.guns - this.missions.length, delaySeconds: 90 },
        state: this.busyGuns() ? 'coming' : this.missions.length < this.setup.guns ? 'ready' : 'used' }] : [],
      ownMorale: mine.reduce((a, p) => a + (p.men > 0 ? Math.max(0, p.nerve) : 0), 0) / Math.max(1, mine.length), enemyMood: 'unknown', truceOffered: false, scars: NOTHING,
      smoke: this.smoke.map((s) => ({ at: s.at, radius: s.radius, density: s.density })),
    };
  }
  events(): [] {
    return [];
  }
  sight(from: Vec2, _eye: number, to: Vec2): { clear: number } {
    return { clear: this.t.sees(from, to) };
  }
  danger(_side: Side, path: Vec2[]): number[] {
    return path.map(() => 0);
  }
  result(): BattleResult | null {
    return this.done;
  }
  checksum(): number {
    return this.pieces.reduce((c, p) => (Math.imul(c, 31) + Math.round(p.at.x * 100) + p.men * 7 + Math.round(p.at.y * 100)) | 0, this.rng.getState());
  }
}

const NOTHING = { craters: [], buildings: [], gaps: [], wrecks: [], trenches: [], tracks: [] };

export function drillSetup(d: DrillSetup): Omit<BattleSetup, 'forces'> {
  return { seed: d.seed, map: d.map, startHour: d.hour ?? 9, weather: 'clear', minutes: d.minutes ?? 30, attacker: d.attacker ?? 'allied' };
}
