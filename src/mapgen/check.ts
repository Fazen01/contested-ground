import type { BattleMap, LineFeature, Vec2 } from '../shared/index.ts';
import { SURFACES, startZones } from '../shared/index.ts';
import type { Composed } from './compose.ts';
import { bounds, dist, inside, length, nearest, pointAt, toEdge, vec, vecs } from './geometry.ts';
import { crossings } from './crossings.ts';
import type { MapPlan } from './plan.ts';
import { under } from './shells.ts';
import { createSight } from './sight.ts';
import type { Sight } from './sight.ts';

/** What is wrong or worth knowing about a map. The list in PLAN.md section 6 as far as a machine can judge it. */
export interface Report {
  /** Must be fixed. */
  faults: string[];
  /** Worth a look. */
  notes: string[];
  numbers: Record<string, number>;
  approaches: { name: string; metres: number; banks: number; seenShare: number; longestSeen: number; worst: string }[];
}

const CLOSED = ['bocage', 'hedge', 'stoneWall'];
const at = (p: Vec2): string => `(${Math.round(p.x)}, ${Math.round(p.y)})`;

export function check(plan: MapPlan, made: Composed): Report {
  const { map, fields, roads } = made;
  const { width: W, height: H } = map;
  const r: Report = { faults: [], notes: [], numbers: {}, approaches: [] };
  const sight = createSight(map);
  shape(map, r);
  for (const [i, l] of plan.lines.entries()) {
    const id = l.id ?? `line${i + 1}`;
    if (!map.lines.some((k) => k.id === id || k.id.startsWith(`${id}.`))) r.faults.push(`${id} is described but nothing of it is left on the map`);
  }
  const walk = walkable(map);
  reach(plan, made, walk, r);
  drive(plan, map, roads, r);
  views(plan, map, sight, walk, r);
  cover(plan, map, walk, r);
  ways(plan, map, sight, walk, r);
  r.numbers['fields'] = fields.length;
  r.numbers['hedge metres'] = Math.round(map.lines.filter((l) => l.kind === 'bocage' || l.kind === 'hedge').reduce((s, l) => s + length(l.points), 0));
  r.numbers['trees'] = map.trees.length;
  let [low, high] = [Infinity, -Infinity];
  for (const h of map.ground.h) [low, high] = [Math.min(low, h), Math.max(high, h)];
  r.numbers['highest minus lowest'] = Math.round(high - low);
  r.numbers['square metres'] = W * H;
  return r;
}

/** Everything lies where it can lie. */
function shape(map: BattleMap, r: Report): void {
  const ids = new Set<string>();
  for (const x of [...map.lines, ...map.buildings, ...map.places]) {
    if (ids.has(x.id)) r.faults.push(`The id ${x.id} is used twice`);
    ids.add(x.id);
  }
  const outside = (p: Vec2): boolean => p.x < 0 || p.y < 0 || p.x > map.width || p.y > map.height;
  for (const l of map.lines) {
    const total = length(l.points);
    for (const g of l.gaps) if (g.from < 0 || g.to > total + 0.1 || g.to <= g.from) r.faults.push(`${l.id}: opening ${g.from} to ${g.to} is outside its ${total.toFixed(0)} m`);
    if (l.points.some(outside) && !['sunkenLane'].includes(l.kind)) r.faults.push(`${l.id} leaves the map`);
  }
  for (const t of map.trees) if (outside(t.at)) r.faults.push(`A tree stands outside the map at ${at(t.at)}`);
  // Two hedges side by side with ten metres between them: no farmer leaves room for that.
  const green = map.lines.filter((l) => l.kind === 'bocage' || l.kind === 'hedge');
  for (const l of green.filter((k) => k.id.startsWith('field-'))) {
    const total = length(l.points);
    let [close, all] = [0, 0];
    for (let d = 6; d < total - 6; d += 2) {
      all++;
      const { at: p } = pointAt(l.points, d);
      if (green.some((o) => o !== l && nearest(o.points, p).d < 12)) close++;
    }
    if (all > 3 && close > all * 0.9) r.faults.push(`${l.id} runs right beside another hedge from end to end`);
  }
  const torn = map.lines.map((l) => ({ ...l, gaps: [...l.gaps, ...(map.before?.gaps ?? []).filter((g) => g.lineId === l.id).map((g) => ({ ...g, kind: 'hole' as const }))] }));
  const boxes = torn.map((l) => bounds(l.points));
  for (const c of map.before?.craters ?? []) {
    const hedge = under(c, torn, boxes);
    if (hedge) r.faults.push(`${hedge.line.id} still stands over a crater at ${at(c.at)}`);
  }
  for (const [i, b] of map.buildings.entries()) {
    if (b.outline.some(outside)) r.faults.push(`${b.id} is partly outside the map`);
    for (const o of map.buildings.slice(i + 1)) {
      if (b.outline.some((p) => inside(o.outline, p)) || o.outline.some((p) => inside(b.outline, p))) r.faults.push(`${b.id} and ${o.id} overlap`);
    }
    for (const l of map.lines) {
      if (l.kind === 'trench' || l.kind === 'sunkenLane') continue;
      for (let s = 0, t = length(l.points); s < t; s += 1) {
        const p = pointAt(l.points, s).at;
        if (toEdge(b.outline, p) < Math.min(0.3, l.width / 2 - 1.2)) {
          r.faults.push(`${l.id} runs through ${b.id} at ${at(p)}`);
          break;
        }
      }
    }
    if (!b.openings.some((o) => o.kind !== 'window' && o.storey === 0)) r.faults.push(`${b.id} has no door`);
  }
  for (const p of map.props) {
    if (outside(p.at)) r.faults.push(`${p.kind} stands outside the map at ${at(p.at)}`);
    const hit = map.buildings.find((b) => toEdge(b.outline, p.at) < (p.solid?.radius ?? 0) * 0.7);
    // Stone lies on stone where a house has fallen in.
    if (hit && p.kind !== 'ladder' && !(p.kind === 'rubblePile' && hit.damage > 0.6)) r.faults.push(`${p.kind} at ${at(p.at)} stands in ${hit.id}`);
    const line = p.solid && map.lines.find((l) => CLOSED.includes(l.kind) && nearest(l.points, p.at).d < l.width / 2 && !l.gaps.length);
    if (line) r.notes.push(`${p.kind} at ${at(p.at)} stands in ${line.id}`);
  }
  for (const n of ['far', 'normal', 'close']) if (!map.views.some((v) => v.name === n)) r.faults.push(`There is no view called ${n}`);
}

/** 0 = closed, 1 = open ground, 2 = can be crossed slowly (through a hedge). */
function walkable(map: BattleMap): Uint8Array {
  const { width: W, height: H } = map;
  const out = new Uint8Array(W * H).fill(1);
  const deep = SURFACES.indexOf('deepWater');
  for (let i = 0; i < out.length; i++) if (map.surface[i] === deep) out[i] = 0;
  const stamp = (p: Vec2, rad: number, v: number): void => {
    for (let y = Math.max(0, Math.floor(p.y - rad)); y <= Math.min(H - 1, p.y + rad); y++) {
      for (let x = Math.max(0, Math.floor(p.x - rad)); x <= Math.min(W - 1, p.x + rad); x++) if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) <= rad && out[y * W + x] !== 0) out[y * W + x] = v;
    }
  };
  for (const l of map.lines) {
    if (!CLOSED.includes(l.kind)) continue;
    for (let s = 0, t = length(l.points); s <= t; s += 0.4) if (!l.gaps.some((g) => s > g.from + 0.2 && s < g.to - 0.2)) stamp(pointAt(l.points, s).at, 0.8, 2);
  }
  for (const b of map.buildings) {
    const xs = b.outline.map((p) => p.x);
    const ys = b.outline.map((p) => p.y);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) {
      if (x >= 0 && y >= 0 && x < W && y < H && inside(b.outline, { x: x + 0.5, y: y + 0.5 })) out[y * W + x] = 0;
    }
  }
  return out;
}

/** Men can get everywhere through gates and gaps alone. */
function reach(plan: MapPlan, made: Composed, walk: Uint8Array, r: Report): void {
  const { map, fields } = made;
  const { width: W, height: H } = map;
  const seen = new Uint8Array(W * H);
  const start = map.zones.find((z) => z.role === 'attacker')!;
  const from = start.outline.reduce((s, p) => ({ x: s.x + p.x / start.outline.length, y: s.y + p.y / start.outline.length }), { x: 0, y: 0 });
  let first = Math.floor(from.y) * W + Math.floor(from.x);
  while (walk[first] !== 1) first++;
  const queue = [first];
  seen[first] = 1;
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k]!;
    const x = i % W;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
      if (j >= 0 && j < seen.length && !seen[j] && walk[j] === 1) {
        seen[j] = 1;
        queue.push(j);
      }
    }
  }
  const near = (p: Vec2): boolean => {
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (seen[(Math.floor(p.y) + y) * W + Math.floor(p.x) + x]) return true;
    return false;
  };
  for (const p of map.places) if (!near(p.at)) r.faults.push(`${p.name} cannot be reached through gates and gaps`);
  for (const f of fields) if (f.cells.length > 300 && f.cells.filter((i) => seen[i]).length < f.cells.length * 0.5) r.faults.push(`The field at ${at(f.centre)} (${f.cells.length} m²) has no way in`);
  for (const [i, p] of plan.fields.entries()) if (!fields.some((f) => f.cells.includes(Math.floor(p.at[1]) * W + Math.floor(p.at[0])))) r.notes.push(`Field description ${i + 1} at (${p.at.join(', ')}) hits no field`);
}

/** Tanks fit on every road that is meant for them, and roads hang together. */
function drive(plan: MapPlan, map: BattleMap, roads: Composed['roads'], r: Report): void {
  const half = 1.65;
  const linked = roads.map((_, i) => i);
  const find = (i: number): number => (linked[i] === i ? i : (linked[i] = find(linked[i]!)));
  roads.forEach((road, i) => {
    for (let s = 0, end = length(road.line); s <= end; s += 1.5) {
      const { at: p } = pointAt(road.line, s);
      const b = map.buildings.find((x) => toEdge(x.outline, p) < road.width / 2 - 0.4);
      if (b) {
        r.faults.push(`${road.id} runs through ${b.id} at ${at(p)}`);
        break;
      }
    }
    if (!road.vehicles) return;
    const total = length(road.line);
    const hits = new Set<string>();
    for (let s = 0; s <= total; s += 1.5) {
      const { at: p, dir } = pointAt(road.line, s);
      if (p.x < 2 || p.y < 2 || p.x > map.width - 2 || p.y > map.height - 2) continue;
      for (const l of map.lines) {
        if (!CLOSED.includes(l.kind)) continue;
        const n = nearest(l.points, p);
        if (n.d < half + l.width / 2 - 0.35 && !l.gaps.some((g) => n.along > g.from && n.along < g.to)) hits.add(`${l.id} at ${at(p)}`);
      }
      for (const b of map.buildings) if (toEdge(b.outline, p) < half) hits.add(`${b.id} at ${at(p)}`);
      for (const t of map.trees) if (t.kind !== 'bush' && dist(t.at, p) < half + 0.4) hits.add(`a tree at ${at(p)}`);
      for (const q of map.props) if (q.solid && dist(q.at, p) < half + q.solid.radius) hits.add(`${q.kind} at ${at(p)}`);
      // Bends tighter than a tank likes. Tracked vehicles can turn on the spot, so only a note.
      if (s > 6 && s < total - 6) {
        const b = pointAt(road.line, s + 6).dir;
        const turn = Math.abs(Math.atan2(dir.x * b.y - dir.y * b.x, dir.x * b.x + dir.y * b.y));
        if (turn > 1.25) hits.add(`a sharp bend at ${at(p)}`);
      }
    }
    if (hits.size) r.faults.push(`${road.id} is blocked: ${[...hits].slice(0, 4).join('; ')}`);
    for (const end of [road.line[0]!, road.line[road.line.length - 1]!]) {
      roads.forEach((o, k) => { if (k !== i && o.vehicles && nearest(o.line, end).d < o.width / 2 + 2.5) linked[find(i)] = find(k); });
    }
  });
  const groups = new Set(roads.map((x, i) => [x, i] as const).filter(([x]) => x.vehicles).map(([, i]) => find(i)));
  // A ruined bridge parts the roads of the two banks.
  const parted = 1 + (plan.bridges ?? []).filter((b) => b.kind === 'ruined').length;
  if (groups.size > parted) r.faults.push(`Roads fall into ${groups.size} separate nets: ${[...groups].map((g) => roads[g]!.id).join(', ')}`);
}

/** Long views exist only where the description says so. */
function views(plan: MapPlan, map: BattleMap, sight: Sight, walk: Uint8Array, r: Report): void {
  const all: number[] = [];
  const long: { from: Vec2; d: number; to: Vec2 }[] = [];
  const meant = plan.longViews.map((v) => ({ ...v, c: vec(v.from) }));
  const n = 48;
  for (let y = 12; y < map.height; y += 22) {
    for (let x = 12; x < map.width; x += 22) {
      if (walk[y * map.width + x] !== 1) continue;
      let best = 0;
      let dir = 0;
      let wide = 0;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const d = sight.far({ x, y }, 1.6, Math.cos(a), Math.sin(a), 1);
        all.push(d);
        if (d > 230) wide++;
        if (d > best) [best, dir] = [d, a];
      }
      const p = { x, y };
      const to = { x: x + Math.cos(dir) * best, y: y + Math.sin(dir) * best };
      if (wide >= 3 && !meant.some((m) => dist(m.c, p) < m.radius || dist(m.c, to) < m.radius)) long.push({ from: p, d: best, to });
    }
  }
  // One or two directions are only a glimpse through a gap. From three (of 48) on it is a field of fire.
  all.sort((a, b) => a - b);
  r.numbers['middle view m'] = Math.round(all[Math.floor(all.length / 2)]!);
  r.numbers['long view m (1 in 20)'] = Math.round(all[Math.floor(all.length * 0.95)]!);
  r.numbers['longest view m'] = Math.round(all[all.length - 1]!);
  long.sort((a, b) => b.d - a.d);
  r.numbers['long views nobody planned'] = long.length;
  const told: Vec2[] = [];
  for (const l of long) {
    if (told.length >= 10 || told.some((t) => dist(t, l.from) < 60)) continue;
    told.push(l.from);
    r.notes.push(`Unplanned long view: ${Math.round(l.d)} m from ${at(l.from)} to ${at(l.to)}`);
  }
}

/** Nowhere is far from something to hide behind. */
function cover(plan: MapPlan, map: BattleMap, walk: Uint8Array, r: Report): void {
  const { width: W, height: H } = map;
  const far = new Float32Array(W * H).fill(1e6);
  const put = (p: Vec2): void => {
    const x = Math.floor(p.x);
    const y = Math.floor(p.y);
    if (x >= 0 && y >= 0 && x < W && y < H) far[y * W + x] = 0;
  };
  for (const l of map.lines as LineFeature[]) if (l.kind !== 'fence' && l.kind !== 'wire') for (let s = 0, t = length(l.points); s <= t; s += 0.8) put(pointAt(l.points, s).at);
  // A narrow gully hides a man as well as a ditch does. Its last metres at both ends are too shallow.
  for (const f of plan.ground.folds ?? []) if (f.depth >= 2 && f.width <= 24) {
    const bed = vecs(f.path);
    for (let s = f.width * 0.7, t = length(bed) - f.width * 0.7; s <= t; s += 0.8) put(pointAt(bed, s).at);
  }
  // Reeds stop no bullet, but nobody knows where to shoot.
  const reeds = SURFACES.indexOf('reeds');
  map.surface.forEach((s, i) => { if (s === reeds) far[i] = 0; });
  for (const b of map.buildings) for (const p of b.outline) put(p);
  for (const c of map.before?.craters ?? []) if (c.radius > 1) put(c.at);
  for (const p of map.props) if (p.solid) put(p.at);
  for (const t of map.trees) if (t.kind !== 'bush' && t.kind !== 'apple') put(t.at);
  // Beyond the edge the country goes on.
  for (let x = 0; x < W; x++) far[x] = far[(H - 1) * W + x] = Math.min(25, far[x]!);
  for (let y = 0; y < H; y++) far[y * W] = far[y * W + W - 1] = Math.min(25, far[y * W]!);
  // Two sweeps give the distance to the nearest cover, close enough.
  const go = (i: number, j: number, d: number): void => { if (far[j]! + d < far[i]!) far[i] = far[j]! + d; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (x > 0) go(i, i - 1, 1);
    if (y > 0) go(i, i - W, 1);
    if (x > 0 && y > 0) go(i, i - W - 1, 1.414);
    if (x < W - 1 && y > 0) go(i, i - W + 1, 1.414);
  }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const i = y * W + x;
    if (x < W - 1) go(i, i + 1, 1);
    if (y < H - 1) go(i, i + W, 1);
    if (x < W - 1 && y < H - 1) go(i, i + W + 1, 1.414);
    if (x > 0 && y < H - 1) go(i, i + W - 1, 1.414);
  }
  const bare = (plan.bare ?? []).map((b) => vecs(b.outline));
  let worst = 0;
  let where = 0;
  let sum = 0;
  let n = 0;
  for (let i = 0; i < far.length; i++) {
    if (walk[i] !== 1) continue;
    if (far[i]! > 55 && bare.some((o) => inside(o, { x: i % W, y: Math.floor(i / W) }))) continue;
    sum += far[i]!;
    n++;
    if (far[i]! > worst) [worst, where] = [far[i]!, i];
  }
  r.numbers['mean distance to cover m'] = +(sum / n).toFixed(1);
  r.numbers['largest empty radius m'] = Math.round(worst);
  r.notes.push(`Emptiest spot: ${Math.round(worst)} m to cover at ${at({ x: where % W, y: Math.floor(where / W) })}`);
  if (worst > 55) r.faults.push(`Empty ground: ${Math.round(worst)} m to the nearest cover at ${at({ x: where % W, y: Math.floor(where / W) })}`);
}

/** Every way to attack: how long, and how much of it the places in enemy hands can see (up to 350 m, further away nobody notices a man). */
function ways(plan: MapPlan, map: BattleMap, sight: Sight, walk: Uint8Array, r: Report): void {
  const starts = (role: 'attacker' | 'defender'): Vec2[][] => startZones(map, role).map((z) => z.outline);
  // The two main zones must leave room for a plan before the first shot.
  const [mine] = starts('attacker');
  const [theirs] = starts('defender');
  let apart = Infinity;
  if (mine && theirs) for (const p of mine) apart = Math.min(apart, Math.max(0, toEdge(theirs, p)));
  if (mine && theirs) for (const p of theirs) apart = Math.min(apart, Math.max(0, toEdge(mine, p)));
  r.numbers['metres between the start zones'] = Math.round(apart);
  if (apart < 45) r.faults.push(`The start zones are only ${Math.round(apart)} m apart`);
  if (plan.approaches.length < 3) r.faults.push(`Only ${plan.approaches.length} ways to attack are described, at least three are needed`);
  const eyes = plan.longViews.flatMap((v) => (v.eye ? [{ name: v.name, at: vec(v.from), eye: v.eye }] : []));
  const held = map.zones.filter((z) => z.role === 'defender');
  for (const p of map.places) if (held.some((z) => inside(z.outline, p.at))) eyes.push({ name: p.name, at: p.at, eye: 1.6 });
  for (const a of plan.approaches) {
    if (!a.drawback) r.faults.push(`"${a.name}" has no drawback`);
    const line = vecs(a.path);
    const total = length(line);
    let seen = 0;
    let steps = 0;
    let run = 0;
    let longest = 0;
    let shut = 0;
    const banks = crossings(map.lines, line).length;
    if (banks && !a.closed) r.faults.push(`"${a.name}" crosses ${banks} closed hedges or walls`);
    const by = new Map<string, number>();
    for (let s = 0; s <= total; s += 4) {
      const p = pointAt(line, s).at;
      if (walk[Math.floor(p.y) * map.width + Math.floor(p.x)] === 0) shut++;
      steps++;
      const who = eyes.filter((e) => dist(e.at, p) > 12 && dist(e.at, p) < 350 && sight.clear(e.at, e.eye, p, 1.1));
      for (const e of who) by.set(e.name, (by.get(e.name) ?? 0) + 1);
      run = who.length ? run + 4 : 0;
      longest = Math.max(longest, run);
      if (who.length) seen++;
    }
    if (shut > 1) r.notes.push(`"${a.name}" runs through a building or deep water`);
    const worst = [...by].sort((x, y) => y[1] - x[1])[0];
    r.approaches.push({ name: a.name, metres: Math.round(total), banks, seenShare: +(seen / steps).toFixed(2), longestSeen: longest, worst: worst ? `${worst[0]} (${worst[1] * 4} m)` : 'nobody' });
  }
}
