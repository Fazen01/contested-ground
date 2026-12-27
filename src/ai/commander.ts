import type { BattleSetup, Commander, Order, Placement, Rng, Side, SideView, TeamRecord, TeamTemplate, Vec2 } from '../shared/index.ts';
import { clamp, createRng, dist, headingTo } from '../shared/index.ts';
import { Attack, shareOut } from './attack.ts';
import { driveable } from './ambush.ts';
import { Beliefs } from './beliefs.ts';
import { Defence } from './defend.ts';
import { Desk } from './desk.ts';
import type { Unit } from './forces.ts';
import { canFight, firepower, readUnit } from './forces.ts';
import { layOut } from './layout.ts';
import type { Mind } from './mind.ts';
import { carefully, legRisk, minutes, pickSpots } from './mind.ts';
import { route } from './paths.ts';
import { Remnants } from './remnants.ts';
import type { Course } from './mover.ts';
import { Planner, secondCourse } from './planner.ts';
import { appraise, centre, startAreas, zoneCells } from './sites.ts';
import type { Style } from './styles.ts';
import { habits, nationOf, pickStyle } from './styles.ts';
import { CELL, TALL, Terrain } from './terrain.ts';

type Setup = Omit<BattleSetup, 'forces'>;

/** The officer who places the teams is the same one who leads them afterwards: same style, same hunches, same plan. */
const head = (setup: Setup, side: Side, what: string): Rng => createRng(setup.seed).fork(`${side} ${what}`);

/** The officer on the other side. Sees only what his men see, and decides like one. */
export class Officer implements Commander {
  readonly side: Side;
  readonly attacking: boolean;
  style: Style;
  mind: Mind | null = null;
  attack: Attack | null = null;
  private readonly remnants = new Remnants();
  /** Own men a moment ago, and when the last one was hit. */
  private count = 0;
  private hitAt = -1e9;
  defence: Defence | null = null;
  /** He has decided to leave. */
  leaving = false;
  private asked = false;
  private readonly setup: Setup;
  private readonly rng: Rng;
  private readonly full = new Map<string, number>();
  private log: string[] = [];

  constructor(side: Side, setup: Setup, rng: Rng, style?: string) {
    this.side = side;
    this.setup = setup;
    this.rng = rng;
    this.attacking = setup.attacker === side;
    this.style = pickStyle(head(setup, side, 'style'), style);
  }

  private start(view: SideView): Mind {
    this.style = habits(this.style, nationOf(view.own));
    const t = new Terrain(view.map, view.scars);
    t.light(view.hour, view.weather, view.flares);
    const ground = appraise(t);
    const expected = view.own.length * (this.attacking ? 0.7 : 1.3);
    return { t, ground, beliefs: new Beliefs(t, ground, !this.attacking, expected, head(this.setup, this.side, 'hunches')), desk: new Desk(t), style: this.style, rng: head(this.setup, this.side, 'plan'),
      setup: this.setup, view, units: new Map(), notes: [], hurry: 0 };
  }

  think(view: SideView): Order[] {
    const m = (this.mind ??= this.start(view));
    m.view = view;
    m.t.refresh(view);
    m.units = this.muster(view);
    m.desk.open(view, m.units.values());
    if (this.leaving) return [];
    m.beliefs.update(view, [...m.units.values()]);
    m.beliefs.assess();
    if (this.beaten(m)) {
      this.leaving = true;
      m.notes.push('Enough. We pull out');
      this.keep(m);
      return [{ type: 'withdraw' }];
    }
    this.truce(m);
    m.desk.gate = this.attacking && !m.silent ? this.traffic(m) : null;
    if (this.attacking) (this.attack ??= new Attack(m)).think(m);
    else {
      if (!this.defence) {
        this.defence = new Defence(m);
        this.defence.adopt(m);
      }
      this.defence.think(m);
    }
    this.caught(m);
    if (this.attacking) {
      this.halt(m);
      this.evade(m);
    }
    this.remnants.think(m, this.attack?.closing ?? []);
    this.keep(m);
    return m.desk.orders;
  }

  /**
   * A truce to bring in the wounded. An attacker who has given up asks for one, once. Whoever is asked agrees when he has
   * more to lose than to win: the attacker who is stuck, the defender who has hardly anybody left.
   */
  private truce(m: Mind): void {
    const s = this.strength(m);
    if (m.view.truceOffered) {
      const stuck = this.attacking && (this.attack?.stage === 'done' || (this.attack?.failures ?? 0) >= 2);
      const winning = !this.attacking && m.view.enemyMood === 'breaking';
      m.desk.say({ type: 'answerTruce', accept: !winning && (s < 0.6 || (stuck && s < 0.8)) });
      return;
    }
    if (this.asked || !this.attacking || this.attack?.stage !== 'done' || s > 0.8 || m.view.enemyMood === 'breaking') return;
    this.asked = true;
    m.notes.push('Asking for a truce');
    m.desk.say({ type: 'offerTruce' });
  }

  /**
   * Nobody gets up in front of a gun that is known and has its head up. First it is kept down or blinded, then somebody goes, and the others when he is there.
   * What the Battle session never does when it plays by hand, and what this officer did all the time: more than one squad in the open before the gun is silent.
   */
  private traffic(m: Mind): (u: Unit, cells: number[]) => string | null {
    const { t, beliefs: b } = m;
    const guns = b.tracks.filter((x) => !x.beaten && x.sure > 0.5 && x.pinned < 0.4 && x.strength > 0.25 && x.loose < 16 && x.level !== 'sound' && x.guess !== 'mortar'
      && !m.view.smoke.some((c) => c.density > 0.3 && dist(c.at, x.at) < c.radius + 6)).map((x) => ({ x, v: t.viewOf(x.at, TALL) }));
    const hot = this.fresh(m);
    return (u, cells) => {
      if ((guns.length === 0 && !hot) || u.kind === 'vehicle') return null;
      const here = t.index(u.at);
      if (hot && b.killingAt(here) < 0.1 && cells.filter((c) => b.killingAt(c) > 0.12).length >= 3) return 'ground';
      for (const { x, v } of guns) {
        // Whoever lies in the open in front of him has to get away from there.
        if (v[here]! > 60 && t.cover[here]! < 0.4) return null;
        let open = 0;
        for (let k = 1; k < cells.length; k++) if (v[cells[k]!]! > 60 && dist(t.centre(cells[k]!), x.at) < 230) open += CELL;
        if (open > 14) return x.id;
      }
      return null;
    };
  }

  /** Has somebody been hit in the last minute and a half by a man who can still shoot? */
  private fresh(m: Mind): boolean {
    return m.beliefs.killing.some((k) => m.beliefs.tick - k.tick < 900 && k.weight * k.live > 0.15);
  }
  /**
   * Somebody has just been hit further along this way. Whoever comes behind stops in the next cover, instead of walking into the same line of fire: one squad after the other went
   * down in the same lane while everybody was still looking for the man who shot at them.
   */
  private halt(m: Mind): void {
    if (!this.fresh(m)) return;
    const { t, beliefs: b, desk } = m;
    const busy = this.attack?.closing ?? [];
    for (const u of m.units.values()) {
      const j = desk.job(u.id);
      if (!u.moving || u.kind === 'vehicle' || u.broken || !j?.to || j.kind === 'assault' || j.kind === 'fallBack' || desk.bold.has(u.id) || desk.away(u) || busy.includes(u.id)) continue;
      const here = t.index(u.at);
      if (b.killingAt(here) > 0.1) continue;
      const way = desk.rest(u);
      const first = way.findIndex((c) => b.killingAt(c) > 0.12);
      if (first < 0 || first * CELL > 110 || way.filter((c) => b.killingAt(c) > 0.12).length < 3) continue;
      const near = b.killing.reduce((p, k) => (dist(k.at, u.at) < dist(p.at, u.at) ? k : p));
      const cell = t.cover[here]! > 0.4 ? here : (pickSpots(t, u.at, 30, 1, (i, d) => t.cover[i]! + 0.4 * t.hide[i]! - d * 0.02 - 2 * b.killingAt(i) - b.known[i]!)[0] ?? here);
      if (t.gap(cell, here) < 6) desk.hold(u, headingTo(u.at, near.at), undefined, 'hold', true);
      else desk.go(u, cell, 'fast', carefully(m), headingTo(u.at, near.at), undefined, true);
    }
  }

  /** Teams on the march that walk into somebody's line of fire. */
  private caught(m: Mind): void {
    const { t, beliefs: b, desk } = m;
    for (const u of m.units.values()) {
      const j = desk.job(u.id);
      if (!u.moving || u.kind === 'vehicle' || u.broken || !j?.to || (j.kind !== 'move' && j.kind !== 'advance')) continue;
      const here = t.index(u.at);
      const next = u.view.path[0];
      const ahead = next ? t.index({ x: u.at.x + clamp(next.x - u.at.x, -9, 9), y: u.at.y + clamp(next.y - u.at.y, -9, 9) }) : here;
      const hot = Math.max(b.known[here]! * (1 - t.cover[here]!), b.known[ahead]! * (1 - t.cover[ahead]!));
      if (hot > 0.35 && (j.kind === 'move' || u.pinned > 0.3)) desk.hurry(u, carefully(m));
    }
  }

  /**
   * Two shells close by, and the third one will hit. Whoever lies in a hedge without a hole gets out of the beaten ground at once, to a place that the man who
   * directs the fire cannot see. At Le Dézert a company once lay under two small mortars for four minutes, waiting for its turn, and lost twenty men.
   */
  private evade(m: Mind): void {
    const { t, beliefs: b, desk } = m;
    if (b.shells.length < 2) return;
    const busy = this.attack?.closing ?? [];
    for (const u of m.units.values()) {
      if (u.kind === 'vehicle' || u.men === 0 || u.broken || u.moving || desk.away(u) || busy.includes(u.id) || (u.view.dugIn ?? 0) >= 0.4) continue;
      if (b.shells.filter((s) => b.tick - s.tick < 400 && dist(s.at, u.at) < 27).length < 2) continue;
      // With the enemy at forty metres the shells are the smaller danger.
      if (b.tracks.some((x) => !x.beaten && x.sure > 0.5 && dist(x.at, u.at) < 45 && t.sees(x.at, u.at) > 0.1)) continue;
      const others = [...m.units.values()].filter((o) => o !== u && o.men > 0).map((o) => desk.job(o.id)?.to ?? o.at);
      const here = m.ground.toGoal.cost[t.index(u.at)]!;
      const cell = pickSpots(t, u.at, 95, 1, (i, d) => {
        if (t.cover[i]! + t.hide[i]! < 0.5) return -Infinity;
        const p = t.centre(i);
        let near = Infinity;
        for (const s of b.shells) near = Math.min(near, dist(s.at, p));
        const front = here - m.ground.toGoal.cost[i]!;
        return 0.6 * t.cover[i]! + 0.4 * t.hide[i]! - Math.max(0, 40 - near) * 0.05 - 1.4 * b.known[i]! - 0.4 * b.guess[i]! - b.killingAt(i) * 0.5 - d * 0.007 - (front > 10 ? (front - 10) * 0.03 : 0);
      }, 13, others)[0];
      if (cell === undefined || t.gap(cell, t.index(u.at)) < 24) continue;
      const way = route(t, t.index(u.at), cell, carefully(m));
      if (!way || legRisk(m, way, 1.6) > 2.5 * m.style.risk) continue;
      desk.leave(u, cell, carefully(m), headingTo(t.centre(cell), m.ground.places[0]!.at));
    }
  }

  private muster(view: SideView): Map<string, Unit> {
    const out = new Map<string, Unit>();
    for (const t of view.own) {
      if (!this.full.has(t.id)) this.full.set(t.id, Math.max(1, t.soldiers.filter(canFight).length));
      out.set(t.id, readUnit(t, this.full.get(t.id)!));
    }
    return out;
  }
  private strength(m: Mind): number {
    let now = 0;
    let all = 0;
    for (const [id, n] of this.full) {
      all += n;
      const u = m.units.get(id);
      if (u && !u.broken) now += u.men;
    }
    return now / Math.max(1, all);
  }

  /** Time to save the men for tomorrow? */
  /**
   * Time to go? Of 117 attacks between two computers, those that had not succeeded when a fifth of the men were gone were won once in seven, and going on cost another 21 men.
   * At a third it was once in twelve. So he goes on when he is nearly there or when the others are about to run, and otherwise he keeps his men for tomorrow.
   */
  private beaten(m: Mind): boolean {
    const s = this.strength(m);
    if (minutes(m) < 2) return false;
    if (m.view.ownMorale < 0.22) return true;
    if (!this.attacking) return s < this.style.holdOut;
    const a = this.attack;
    const close = a?.stage === 'hold' || (a?.main.course && a.main.at > a.main.course.way.length * 0.85);
    const late = !close && minutes(m) > this.setup.minutes * 0.8;
    // Nobody who bars the way, and nobody hit for two minutes: whoever is through does not turn round. The column out of the pocket once gave up with the whole line behind it.
    const men = [...m.units.values()].reduce((n, u) => n + u.men, 0);
    if (men < this.count) this.hitAt = m.view.tick;
    this.count = men;
    const rest = a?.main.course?.way.slice(a.main.at).filter((_, k) => k % 5 === 0) ?? [];
    const barred = m.view.tick - this.hitAt < 1200 || rest.length === 0 || m.beliefs.tracks.some((x) => !x.beaten && x.sure > 0.3 && x.guess !== 'mortar' && rest.some((c) => dist(m.t.centre(c), x.at) < 170));
    const mood = m.view.enemyMood;
    // As long as all his tanks are whole and nobody over there has shown anything against them, he has the better cards.
    const tanks = [...m.units.values()].filter((u) => u.kind === 'vehicle' && !/half|sdkfz/i.test(u.view.vehicle?.type ?? ''));
    const armour = tanks.length > 0 && tanks.every((u) => u.men > 0 && !u.broken) && !m.beliefs.tracks.some((x) => !x.beaten && x.sure > 0.4 && (x.guess === 'tank' || x.guess === 'gun'));
    if (s < this.style.giveUp - (close ? 0.1 : 0) - (armour ? 0.08 : 0) - (barred ? 0 : 0.2) - (mood === 'breaking' ? 0.12 : mood === 'wavering' ? 0.03 : 0) + (late ? 0.05 : 0)) return true;
    return a?.stage === 'done' && (s < 0.8 || minutes(m) > this.setup.minutes * 0.8);
  }

  private keep(m: Mind): void {
    for (const n of m.notes) this.log.push(`${Math.floor(minutes(m))}:${String(Math.floor(m.view.tick / 10) % 60).padStart(2, '0')} ${n}`);
    m.notes.length = 0;
    if (this.log.length > 60) this.log.splice(0, this.log.length - 60);
  }

  explain(): { intent: string; plan: string[]; beliefs: string[] } {
    const m = this.mind;
    if (!m) return { intent: 'Waiting', plan: [], beliefs: [] };
    const goal = this.attack?.goal ?? m.ground.places[0]!;
    const plan = this.attack ? [`${this.attack.stage}: ${this.attack.plan}`, `Main body: ${this.attack.main.phase}`] : [this.defence?.plan ?? ''];
    const known = m.beliefs.tracks.filter((x) => x.sure > 0.3);
    return {
      intent: `${this.leaving ? 'Pull out from' : this.attacking ? 'Take' : 'Hold'} ${goal.name} (${this.style.name.toLowerCase()} commander)`,
      plan: [...plan, ...this.log.slice(-8)],
      beliefs: [`${known.length} enemy teams known, about ${m.beliefs.unseen.reduce((a, b) => a + b, 0).toFixed(1)} more expected`,
        ...known.slice(0, 6).map((x) => `${x.guess} at ${Math.round(x.at.x)}, ${Math.round(x.at.y)}${x.pinned > 0.5 ? ', pinned' : ''}`),
        ...m.beliefs.killing.map((k) => `Killing ground at ${Math.round(k.at.x)}, ${Math.round(k.at.y)}`)],
    };
  }
}

/** Start positions. The defender lays out his defence, the attacker lines up behind cover near the good ways in. */
export function deploy(side: Side, setup: Setup, teams: TeamRecord[], templates: Record<string, TeamTemplate>, rng: Rng, style?: string): Record<string, Placement> {
  const t = new Terrain(setup.map, setup.scars ?? setup.map.before);
  t.light(setup.startHour, setup.weather);
  const ground = appraise(t);
  const list = teams.map((x) => {
    const own = templates[x.template];
    return { id: x.id, kind: own?.kind ?? ('rifle' as const), ...(own?.vehicle ? { vehicle: own.vehicle } : {}) };
  });
  const nation = teams.map((x) => templates[x.template]?.nation).find((n) => n) ?? 'us';
  const out: Record<string, Placement> = {};
  if (setup.attacker !== side) {
    const s = habits(pickStyle(head(setup, side, 'style'), style), nation);
    for (const p of layOut(t, ground, list, s, rng.fork('posts'))) out[p.id] = { at: p.at, facing: p.facing };
    return out;
  }
  // Plan first, then line up for the plan: the main body where its way begins, the others where theirs do.
  const officer = habits(pickStyle(head(setup, side, 'style'), style), nation);
  const beliefs = new Beliefs(t, ground, false, teams.length * 0.7, head(setup, side, 'hunches'));
  beliefs.assess(true);
  const m: Mind = { t, ground, beliefs, desk: new Desk(t), style: officer, rng: head(setup, side, 'plan'), setup, view: null as unknown as SideView, units: new Map(), notes: [], hurry: 0 };
  const zone = zoneCells(t, 'attacker');
  const planner = new Planner(m, ground.places[0]!, zone.filter((_, k) => k % 7 === 0).map((c) => t.centre(c)), '', 5);
  let courses: Course[] | null = null;
  while (!courses) courses = planner.step(m);
  const best = courses[0];
  if (!best) return out;
  const second = secondCourse(m, courses);
  const roles = shareOut(list, m, best, second);
  const free = new Set(zone);
  // Good places for a post close to the start, whether anybody is expected there or not. Nobody lines up in a meadow in plain view of a churchyard wall.
  const bare = new Float32Array(t.size);
  for (const at of [...ground.sites.filter((x) => x.score > 0.25).map((x) => x.at), ...setup.map.places.filter((x) => x.value > 1).map((x) => x.at)]) {
    const near = zone.filter((i) => dist(t.centre(i), at) < 130);
    if (near.length === 0) continue;
    const v = t.viewFrom(t.index(at));
    for (const i of near) bare[i] = Math.max(bare[i]!, (v[i]! / 255) * (1 - dist(t.centre(i), at) / 260));
  }
  const seen = (i: number) => beliefs.guess[i]! * 1.5 + ground.watched[i]! * 0.8 + 1.5 * bare[i]! * (1 - 0.6 * t.cover[i]!);
  const taken: Vec2[] = [];
  const line = (ids: string[], c: Course, far: number, size: number, least = 13): void => {
    const p = t.centre(c.way[0]!);
    // Along a hedge they lie side by side. In an open field a company that stands on fifty metres is a present for the first mortar.
    let hedged = 0;
    let all = 0;
    t.around(p, 40, (i) => { if (free.has(i)) { all++; if (t.cover[i]! > 0.3) hedged++; } });
    const wide = hedged < all * 0.12;
    const apart = wide ? Math.max(least, 24) : least;
    const radius = wide ? size * 1.7 : size;
    const at = { x: p.x - Math.sin(ground.axis) * far, y: p.y - Math.cos(ground.axis) * far };
    for (const r of [radius, radius * 2, 1500]) {
      const left = ids.filter((id) => !out[id]);
      if (left.length === 0) return;
      const cells = pickSpots(t, at, r, left.length, (i, d) => (free.has(i) ? t.cover[i]! * 0.3 + t.hide[i]! * 0.3 - seen(i) - d * 0.012 : -Infinity), r > 1000 ? least : apart, taken);
      cells.forEach((cell, k) => {
        taken.push(t.centre(cell));
        out[left[k]!] = { at: t.centre(cell), facing: ground.axis };
      });
    }
  };
  line(roles.scouts, best, 0, 30);
  line(roles.main, best, 8, 45);
  line(roles.pin, second, 5, 40);
  // Machine guns go where they see the most of what matters, also on another bank or another side of the village.
  const eyes = [...beliefs.suspects(9, 0.1).map((x) => ({ at: x.at, w: x.p })), { at: ground.places[0]!.at, w: 0.7 }].map((x) => ({ ...x, v: t.viewFrom(t.index(x.at)) }));
  for (const id of roles.base) {
    const kind = list.find((x) => x.id === id)!.kind;
    let top = 0.35;
    let spot = -1;
    if (kind === 'machineGun' || kind === 'gun' || kind === 'sniper') {
      for (const i of zone) {
        const p = t.centre(i);
        if (t.cover[i]! < 0.4 || taken.some((q) => dist(q, p) < 15)) continue;
        let v = t.cover[i]! * 0.5 - ground.watched[i]! * 0.2 - bare[i]! * (1 - 0.6 * t.cover[i]!) - Math.max(0, t.gap(i, best.way[0]!) - 60) * 0.003;
        for (const e of eyes) v += e.w * (e.v[i]! / 255) * firepower(kind, dist(p, e.at));
        if (v > top + 0.5) [top, spot] = [v - 0.5, i];
      }
    }
    if (spot < 0) continue;
    taken.push(t.centre(spot));
    out[id] = { at: t.centre(spot), facing: headingTo(t.centre(spot), ground.places[0]!.at) };
  }
  // Tanks where a way leads out to the front, or they stand in their field until the battle is over. And on firm ground, not in the mud.
  for (const id of roles.base) {
    const type = list.find((x) => x.id === id)!.vehicle;
    const heart = type ? driveable(t, ground, type) : -1;
    if (heart < 0) continue;
    const { cost } = t.wheels(type).reach([heart]);
    const { price } = t.wheels(type);
    const p = t.centre(best.way[0]!);
    const cell = pickSpots(t, p, 1500, 1, (i, d) => (free.has(i) && Number.isFinite(cost[i]!) ? t.hide[i]! * 0.3 - seen(i) - d * 0.008 - cost[i]! * 0.004 - Math.max(0, price[i]! - 0.5) * 3 : -Infinity), 18, taken)[0];
    if (cell === undefined) continue;
    taken.push(t.centre(cell));
    out[id] = { at: t.centre(cell), facing: ground.axis };
  }
  line(roles.base.filter((id) => !out[id]), best, 10, 80);
  line(roles.reserve, best, 45, 60);
  line(roles.rear, best, 70, 90, 40);
  // Men who start cut off from the others are there whether the plan needs them or not. Two teams together can hold something down,
  // one alone is lost.
  const lend = [...roles.pin, ...roles.reserve, ...roles.base.filter((id) => list.find((x) => x.id === id)!.kind === 'machineGun').slice(1), ...roles.main.slice(4)];
  for (const area of startAreas(t, 'attacker')) {
    const here = new Set(area);
    const want = (list.length >= 12 ? 2 : 1) - Object.values(out).filter((p) => here.has(t.index(p.at))).length;
    const cells = want > 0 ? pickSpots(t, centre(area.map((c) => t.centre(c))), 120, want, (i, d) => (here.has(i) ? t.cover[i]! + 0.3 * t.hide[i]! - bare[i]! - d * 0.004 : -Infinity), 12, taken) : [];
    for (const cell of cells) {
      const id = lend.shift();
      if (!id || !out[id]) continue;
      taken.push(t.centre(cell));
      out[id] = { at: t.centre(cell), facing: headingTo(t.centre(cell), ground.places[0]!.at) };
    }
  }
  return out;
}
