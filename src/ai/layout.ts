import type { Rng, TeamKind, Vec2 } from '../shared/index.ts';
import { dist, headingTo } from '../shared/index.ts';
import { driveable, overlook, traps } from './ambush.ts';
import { isInfantry } from './forces.ts';
import { addFire } from './fields.ts';
import { pickSpots } from './mind.ts';
import { spread, trace } from './paths.ts';
import type { Appraisal, Site } from './sites.ts';
import { centre, open, startAreas, zoneCells } from './sites.ts';
import type { Style } from './styles.ts';
import { STYLES } from './styles.ts';
import { CELL } from './terrain.ts';
import type { Terrain } from './terrain.ts';

export type Duty = 'outpost' | 'line' | 'reserve' | 'rear';
/** One team's place in the defence. */
export interface Post {
  id: string;
  kind: TeamKind;
  duty: Duty;
  cell: number;
  at: Vec2;
  facing: number;
  openFireAt: number;
  /** Where the team goes when this post is given up. */
  second?: number;
  /** A tank that waits beside the way the enemy's tanks must take. */
  trap?: boolean;
}

/**
 * Defence in depth: a few men in front who warn and fall back, a main line whose fields of fire complete each other,
 * a reserve behind the goal, mortars and staff out of sight.
 */
export function layOut(t: Terrain, g: Appraisal, teams: { id: string; kind: TeamKind; at?: Vec2; vehicle?: string }[], style: Style, rng: Rng): Post[] {
  const goal = g.places[0]!.at;
  const zone = new Set(zoneCells(t, 'defender'));
  const taken: Vec2[] = [];
  const posts: Post[] = [];
  const covered = new Map<number, number>();
  const whim = new Map<Site, number>(g.sites.map((s) => [s, 1 + rng.range(-1, 1) * style.whim]));
  const inZone = g.sites.filter((s) => zone.has(s.cell));
  const sites = inZone.length >= teams.length ? inZone : g.sites;

  const add = (id: string, kind: TeamKind, duty: Duty, cell: number, facing: number, openFireAt: number): void => {
    const at = t.centre(cell);
    taken.push(at);
    posts.push({ id, kind, duty, cell, at, facing, openFireAt });
  };
  /** The site that adds most to what is already covered. */
  const best = (fit: (s: Site) => number): Site | undefined => {
    let top = 0;
    let found: Site | undefined;
    for (const s of sites) {
      const f = fit(s);
      if (f <= 0 || taken.some((p) => dist(p, s.at) < 18)) continue;
      let fresh = 0;
      for (const c of s.covers) fresh += c.w * Math.exp(-(covered.get(c.cell) ?? 0) * 0.9);
      const v = f * whim.get(s)! * (t.dug[s.cell] ? 1.35 : 1) * (0.35 * s.score + Math.sqrt(fresh) * 0.09);
      if (v > top) {
        top = v;
        found = s;
      }
    }
    return found;
  };
  const cover = (s: Site, weight: number): void => {
    for (const c of s.covers) covered.set(c.cell, (covered.get(c.cell) ?? 0) + (c.w > 0.2 ? weight : weight * 0.5));
  };

  const foot = teams.filter((x) => isInfantry(x.kind));
  const guns = teams.filter((x) => x.kind === 'machineGun' || x.kind === 'sniper');
  const armour = teams.filter((x) => x.kind === 'vehicle' || x.kind === 'gun' || x.kind === 'antiTank');
  const rest = teams.filter((x) => !foot.includes(x) && !guns.includes(x) && !armour.includes(x));
  const nOut = foot.length >= 5 ? Math.max(1, Math.round(foot.length * style.outposts)) : 0;
  const nBack = foot.length >= 3 ? Math.max(1, Math.round(foot.length * style.reserve)) : 0;
  const order = [...foot].sort((a, b) => (a.kind === 'scout' ? 0 : a.kind === 'rifle' ? 1 : 2) - (b.kind === 'scout' ? 0 : b.kind === 'rifle' ? 1 : 2) || a.id.localeCompare(b.id));
  const outposts = order.slice(0, nOut);
  const reserve = order.slice(order.length - nBack);
  const line = order.slice(nOut, order.length - nBack);

  // A part of the zone that lies on its own, a church or the far bank, gets men of its own before the line is drawn.
  const [, ...apart] = startAreas(t, 'defender');
  for (const area of apart) {
    const here = new Set(area);
    const want = teams.length >= 9 && area.length > 60 ? 2 : 1;
    for (let n = 0; n < want; n++) {
      const u = n === 0 ? line.shift() ?? guns.shift() : guns.length > 1 ? guns.shift() : line.shift();
      if (!u) break;
      const s = best((x) => (here.has(x.cell) ? x.cover + 0.3 : 0));
      const middle = centre(area.map((c) => t.centre(c)));
      const cell = s?.cell ?? pickSpots(t, middle, 90, 1, (i, d) => (here.has(i) ? t.cover[i]! + 0.3 * t.hide[i]! - d * 0.003 : -Infinity), 12, taken)[0];
      if (cell === undefined) (u.kind === 'machineGun' ? guns : line).push(u);
      else {
        if (s) cover(s, 0.6);
        add(u.id, u.kind, 'line', cell, s?.facing ?? g.axis + Math.PI, style.openFire * 0.8);
      }
    }
  }

  // Machine guns first: they are the skeleton of the line. Fire from the side is worth most.
  const depthFit = (s: Site) => Math.exp(-(((s.depth - 70) / 90) ** 2));
  for (const u of guns) {
    const s = best((x) => depthFit(x) * (0.6 + x.flank) * (x.cover + 0.3)) ?? best((x) => x.score + 0.1);
    if (!s) continue;
    cover(s, 1);
    add(u.id, u.kind, 'line', s.cell, s.facing, style.openFire * 1.35);
  }
  for (const u of line) {
    const guard = (x: Site) => (posts.some((p) => p.kind === 'machineGun' && dist(p.at, x.at) < 60) ? 1.15 : 1);
    const s = best((x) => depthFit(x) * (x.cover + 0.3) * guard(x)) ?? best((x) => x.score + 0.1);
    if (!s) continue;
    cover(s, 0.6);
    add(u.id, u.kind, 'line', s.cell, s.facing, style.openFire * 1.1);
  }
  closeTheHoles(t, g, posts, sites, taken);
  const lineDepth = posts.reduce((a, p) => a + g.toGoal.cost[p.cell]!, 0) / Math.max(1, posts.length);
  for (const u of outposts) {
    // A bridge or a street that counts is not left to whoever comes first, even far in front: two men there, who fire and run, are worth more than any hedge.
    const lonely = g.places.slice(1).filter((p) => p.value > 1 && !posts.some((q) => dist(q.at, p.at) < 80));
    // Far enough in front to warn, with a hidden way back.
    const s = best((x) => {
      const ahead = x.depth - lineDepth;
      if (ahead < 40 || g.fromStart.cost[x.cell]! < 60) return 0;
      const place = lonely.some((p) => dist(p.at, x.at) < 45) ? 3 : 0;
      return Math.max(place, Math.exp(-(((ahead - 110) / 70) ** 2))) * (x.cover + 0.2);
    });
    if (!s) {
      line.push(u);
      const l = best((x) => depthFit(x) + 0.05);
      if (l) add(u.id, u.kind, 'line', l.cell, l.facing, style.openFire);
      continue;
    }
    cover(s, 0.2);
    add(u.id, u.kind, 'outpost', s.cell, s.facing, Math.min(100, style.openFire));
  }
  const toEnemy = g.axis + Math.PI;
  const behind = (d: number): Vec2 => ({ x: goal.x + Math.sin(g.axis) * d, y: goal.y + Math.cos(g.axis) * d });
  const hidden = hiddenFromStart(t, g);
  const inMap = (p: Vec2): Vec2 => ({ x: Math.max(10, Math.min(t.map.width - 10, p.x)), y: Math.max(10, Math.min(t.map.height - 10, p.y)) });
  const quiet = (at: Vec2, radius: number, apart = 12): number | undefined =>
    pickSpots(t, inMap(at), radius, 1, (i, d) => (zone.size > 50 && !zone.has(i) ? -Infinity : t.cover[i]! + 0.4 * t.hide[i]! - hidden[i]! * 1.2 - d * 0.004), apart, taken)[0]
    ?? pickSpots(t, inMap(at), radius + 60, 1, (i, d) => t.cover[i]! - hidden[i]! - d * 0.004, 10, taken)[0];
  for (const u of reserve) {
    const c = quiet(behind(25), 60);
    if (c !== undefined) add(u.id, u.kind, 'reserve', c, toEnemy, style.openFire);
  }
  const heavy = armour.filter((x) => x.kind !== 'antiTank').length;
  const trap = heavy > 0 ? traps(t, g, hidden, (i) => (zone.size <= 50 || zone.has(i)) && t.walk[i]! < Infinity) : null;
  const wide = armour.some((x) => x.kind === 'gun') ? overlook(t, g) : null;
  let waiting = 0;
  for (const u of armour) {
    // Where it fits in, and from where it gets out again: not in a field without a gate that is wide enough.
    const heart = u.kind === 'vehicle' ? driveable(t, g, u.vehicle) : -1;
    const near = heart < 0 ? null : t.wheels(u.vehicle).reach([heart]).cost;
    if (u.kind !== 'antiTank' && trap && (u.kind === 'gun' || waiting < Math.max(1, Math.round(heavy * 0.6)))) {
      const c = pickSpots(t, goal, 260, 1, (i) => {
        if (u.kind === 'vehicle' ? near !== null && !Number.isFinite(near[i]!) : t.cover[i]! < 0.4) return -Infinity;
        // The only gun must reach most of the places from which tanks can shoot into the village.
        if (u.kind === 'gun' && wide) return trap.worth[i]! > 0.2 ? trap.worth[i]! + 1.3 * wide[i]! : -Infinity;
        return trap.worth[i]! > 0.55 ? trap.worth[i]! : -Infinity;
      }, 28, taken)[0];
      if (c !== undefined) {
        waiting++;
        add(u.id, u.kind, 'line', c, trap.facing[c]!, u.kind === 'gun' ? 240 : 220);
        posts[posts.length - 1]!.trap = true;
        continue;
      }
    }
    if (u.kind === 'vehicle') {
      const c = pickSpots(t, behind(10), 90, 1, (i, d) => ((near ? Number.isFinite(near[i]!) : t.drive[i]! < 1) ? t.hide[i]! - hidden[i]! - d * 0.004 : -Infinity), 15, taken)[0];
      if (c !== undefined) add(u.id, u.kind, 'reserve', c, toEnemy, 400);
      continue;
    }
    const s = best((x) => depthFit(x) * (x.cover + 0.3) * nearRoad(t, x.at));
    if (s) add(u.id, u.kind, 'line', s.cell, s.facing, u.kind === 'gun' ? 300 : 80);
  }
  for (const u of rest) {
    // Two mortars side by side are one target.
    const c = quiet(behind(u.kind === 'mortar' ? 60 : u.kind === 'platoonHq' ? 5 : 40), u.kind === 'mortar' ? 100 : 60, u.kind === 'mortar' ? 32 : 12);
    if (c !== undefined) add(u.id, u.kind, 'rear', c, toEnemy, 80);
  }
  // A second place for everyone in front: closer to the goal, covering the same ground.
  for (const p of posts) {
    if (p.duty !== 'outpost' && p.duty !== 'line') continue;
    const mine = g.toGoal.cost[p.cell]!;
    const back = sites.filter((s) => s.depth < mine - (p.duty === 'outpost' ? 30 : 15) && dist(s.at, p.at) < (p.duty === 'outpost' ? 190 : 120)
      && !taken.some((q) => dist(q, s.at) < 14)).sort((a, b) => b.score * Math.exp(-dist(b.at, p.at) / 120) - a.score * Math.exp(-dist(a.at, p.at) / 120))[0];
    if (back) {
      p.second = back.cell;
      taken.push(back.at);
    }
  }
  return posts;
}

/**
 * Look at the finished line with the attacker's eyes: which way would he take now? If that way is hardly under fire, the
 * post that matters least moves to where it closes it.
 */
function closeTheHoles(t: Terrain, g: Appraisal, posts: Post[], sites: Site[], taken: Vec2[]): void {
  const start = zoneCells(t, 'attacker');
  const goal = open(t, g.places[0]!.at);
  const moved = new Set<Post>();
  for (let round = 0; round < 3; round++) {
    const fire = new Float32Array(t.size);
    for (const p of posts) addFire(t, fire, p.cell, p.kind === 'machineGun' ? 'machineGun' : 'infantry', 1);
    const danger = (i: number) => fire[i]! * (1 - 0.75 * t.cover[i]!);
    const f = spread(t, start, (i) => t.walk[i]! * t.rim[i]! * (1.25 - 0.25 * t.hide[i]! + 5 * danger(i)));
    const way = trace(f, goal);
    if (!way) return;
    // The last steps are always under fire. What counts is the way up to there.
    const exposed = way.filter((c) => g.toGoal.cost[c]! > 45);
    const risk = exposed.reduce((a, c) => a + danger(c) * CELL * Math.min(6, t.walk[c]!), 0);
    if (risk > 16) return;
    const weakest = posts.filter((p) => !moved.has(p) && p.kind !== 'machineGun').map((p) => {
      const v = t.viewFrom(p.cell);
      let use = 0;
      for (let i = 0; i < t.size; i += 5) if (v[i]! > 60 && g.traffic[i]! > 0.3 && t.gap(i, p.cell) < 200) use += g.traffic[i]!;
      return { p, use };
    }).sort((a, b) => a.use - b.use || a.p.id.localeCompare(b.p.id))[0]?.p;
    if (!weakest) return;
    let best: Site | undefined;
    let top = 0;
    for (const s of sites) {
      if (taken.some((q) => q !== weakest.at && dist(q, s.at) < 18)) continue;
      const v = t.viewFrom(s.cell);
      let sees = 0;
      for (const c of exposed) if (v[c]! > 60 && t.gap(c, s.cell) < 190 && t.gap(c, s.cell) > 15) sees++;
      const w = Math.min(sees, 25) * (s.cover + 0.2) * Math.exp(-(((s.depth - 70) / 110) ** 2)) / (1 + s.answer / 60);
      if (w > top) {
        top = w;
        best = s;
      }
    }
    if (!best) return;
    moved.add(weakest);
    taken.splice(taken.indexOf(weakest.at), 1, best.at);
    weakest.cell = best.cell;
    weakest.at = best.at;
    weakest.facing = best.facing;
  }
}

/** How the other side may have set up, for a commander who has seen nothing yet. */
export function imagine(t: Terrain, g: Appraisal, count: number, rng: Rng): Post[] {
  const kinds: TeamKind[] = ['rifle', 'machineGun', 'rifle', 'rifle', 'platoonHq', 'rifle', 'rifle', 'scout', 'machineGun', 'rifle', 'mortar', 'rifle', 'rifle'];
  const teams = Array.from({ length: Math.max(4, Math.round(count)) }, (_, i) => ({ id: `x${i}`, kind: kinds[i % kinds.length]! }));
  return layOut(t, g, teams, { ...STYLES.steady!, whim: 0.45 }, rng);
}

/** 0 to 1 per cell: how much of the attackers' start area and way in looks at it. */
function hiddenFromStart(t: Terrain, g: Appraisal): Float32Array {
  const out = new Float32Array(t.size);
  const start = zoneCells(t, 'attacker');
  const eyes = [start[start.length >> 1]!, start[Math.floor(start.length * 0.15)]!, start[Math.floor(start.length * 0.85)]!];
  let best = -1;
  let top = 0;
  g.traffic.forEach((v, i) => {
    const s = v * (g.toGoal.cost[i]! > 90 && g.toGoal.cost[i]! < 180 ? 1 : 0);
    if (s > top) {
      top = s;
      best = i;
    }
  });
  if (best >= 0) eyes.push(best);
  for (const e of eyes) {
    const v = t.viewFrom(e, 2);
    for (let i = 0; i < out.length; i++) out[i] = Math.max(out[i]!, v[i]! / 255);
  }
  return out;
}

function nearRoad(t: Terrain, at: Vec2): number {
  let found = 0.5;
  t.around(at, 70, (i) => {
    if (t.drive[i]! < 0.22) found = 1;
  });
  return found;
}

export const faceTo = (t: Terrain, cell: number, at: Vec2): number => headingTo(t.centre(cell), at);
