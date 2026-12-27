import type { P } from './shape.ts';
import { STUFF, Shape } from './shape.ts';

/**
 * The Junkers Ju 52 of the airlift to Korsun: 18.9 m long, 29.3 m from tip to tip, skin of corrugated metal, three radial engines, and behind each wing a second
 * narrow one with a gap between them. Own space: x = right, y = up from the axis of the fuselage, z = forward from its middle.
 */
type Random = (a: number, b: number) => number;
/** What the skin is there, in the hue of the stuff: whitewash (0 = none, 0.18 = fresh), then single colours. */
const HUE = { metal: 0.202, black: 0.238, white: 0.272, glass: 0.308, yellow: 0.343, burnt: 0.378, rust: 0.418 } as const;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Reads a table of [place, value, value ...], ordered by falling or rising place. */
function read(table: readonly (readonly number[])[], at: number): number[] {
  const up = table[0]![0]! < table[table.length - 1]![0]!;
  const i = Math.max(1, table.findIndex((r) => (up ? r[0]! >= at : r[0]! <= at)));
  const [a, b] = [table[i - 1]!, table[i] ?? table[table.length - 1]!];
  const t = a[0] === b[0] ? 0 : Math.min(1, Math.max(0, (at - a[0]!) / (b[0]! - a[0]!)));
  return a.map((v, k) => lerp(v, b[k]!, t));
}
/** Fuselage from nose to tail: z, half width, top, bottom. */
const BODY = [[8.0, 0.60, 0.58, -0.70], [7.2, 0.78, 0.72, -0.92], [6.35, 0.94, 0.86, -1.04], [5.72, 0.99, 1.40, -1.10], [4.6, 1.03, 1.44, -1.12], [3.0, 1.04, 1.38, -1.12], [-1.5, 1.04, 1.32, -1.10], [-4.6, 0.86, 1.14, -0.86], [-7.0, 0.52, 0.88, -0.42], [-8.9, 0.17, 0.60, 0.05]] as const;
/** Section of the fuselage: from below on the left over the back to below on the right. */
const SECTION = [[-0.90, -1], [-1, -0.55], [-1, 0.30], [-0.97, 0.66], [-0.76, 0.90], [-0.40, 0.985], [0, 1], [0.40, 0.985], [0.76, 0.90], [0.97, 0.66], [1, 0.30], [1, -0.55], [0.90, -1]] as const;
/** Wing: distance from the middle, front edge, back edge, thickness. */
const WING = [[0.9, 4.35, -0.20, 0.92], [3.9, 4.05, -0.20, 0.80], [8.5, 2.92, -0.18, 0.52], [13.4, 1.72, -0.16, 0.30], [14.25, 1.42, -0.12, 0.22], [14.62, 0.92, 0.05, 0.10]] as const;
/** How the upper side of a wing curves from its front edge to the back: share of the depth, share of the thickness. */
const CURVE = [[0, -0.45], [0.004, -0.10], [0.03, 0.18], [0.10, 0.42], [0.22, 0.58], [0.38, 0.60], [0.58, 0.47], [0.80, 0.24], [1, 0.02]] as const;
const LOW = -0.78;
const RISE = 0.112;

export function buildJunkers(shape: Shape, at: (x: number, y: number, z: number) => P, ground: (x: number, z: number) => number, burnt: boolean, r: Random): void {
  const wash = burnt ? r(0.01, 0.07) : r(0.07, 0.15);
  // It stands on its wheels and the tail. One wheel has sunk into the mud.
  const roll = burnt ? r(-0.05, 0.05) : r(0.025, 0.06) * (r(0, 1) < 0.5 ? -1 : 1);
  const pitch = burnt ? 0.03 : 0.115;
  const high = burnt ? 1.05 : 2.42;
  const stand = (p: P): P => {
    const [x, y, z] = p;
    const up = y + x * roll;
    return [x - y * roll, high + up * Math.cos(pitch) + z * Math.sin(pitch), z * Math.cos(pitch) - up * Math.sin(pitch)];
  };
  const put = (p: P): P => at(...stand(p));
  const hue = (h: number) => { shape.hue = h; };
  const sheet = (rows: P[][], uv: (r: number, c: number) => [number, number]) => { if (rows.length > 1) shape.sheet(rows.map((l) => l.map(put)), STUFF.skin, uv); };
  const quad = (a: P, b: P, c: P, d: P, uv?: [number, number][]) => shape.quad(put(a), put(b), put(c), put(d), STUFF.skin, uv);
  const bar = (a: P, b: P, w: number) => shape.bar(put(a), put(b), w, STUFF.skin);

  // ------------------------------------------------------------ fuselage
  const body = (from: number, to: number, h: number, step = 0.75) => {
    hue(h);
    const n = Math.max(1, Math.ceil((from - to) / step));
    const rows = Array.from({ length: n + 1 }, (_, i) => {
      const z = lerp(from, to, i / n);
      const [, w, top, low] = read(BODY, z) as [number, number, number, number];
      return SECTION.map(([x, y]): P => [x * w, y > 0 ? y * top : -y * low, z]);
    });
    sheet(rows, (i, c) => [c * 0.42, lerp(from, to, i / n)]);
  };
  const around = (z: number, k: number, out = 0.015): P => {
    const [, w, top, low] = read(BODY, z) as [number, number, number, number];
    const [i, t] = [Math.min(SECTION.length - 2, Math.floor(k)), k - Math.min(SECTION.length - 2, Math.floor(k))];
    const [a, b] = [SECTION[i]!, SECTION[i + 1]!];
    const [x, y] = [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
    const l = Math.hypot(x, Math.max(y, 0)) || 1;
    return [x * w + (x / l) * out, (y > 0 ? y * top : -y * low) + (Math.max(y, 0) / l) * out, z];
  };
  /** A plate that lies on the skin: from and to along the body, and around it in steps of the section. */
  const plate = (z0: number, z1: number, k0: number, k1: number, h: number, out = 0.02) => {
    hue(h);
    quad(around(z0, k0, out), around(z0, k1, out), around(z1, k1, out), around(z1, k0, out));
  };
  if (!burnt) {
    body(8.0, 6.35, wash * 0.6);
    body(6.35, 5.72, wash);
    body(5.72, -5.0, wash);
    // The yellow band that aircraft wore in the East.
    body(-5.0, -5.6, HUE.yellow);
    body(-5.6, -8.9, wash);
    // Cockpit: panes in front and at the sides with frames between them.
    for (const [k0, k1] of [[2.7, 3.55], [3.62, 4.35], [4.42, 5.2], [5.27, 5.95], [6.05, 6.73], [6.8, 7.58], [7.65, 8.38], [8.45, 9.3]] as const) plate(6.27, 5.80, k0, k1, HUE.glass);
    for (const [z0, z1] of [[5.62, 5.16], [5.08, 4.62]] as const) for (const [k0, k1] of [[2.55, 3.35], [3.45, 4.1], [7.9, 8.55], [8.65, 9.45]] as const) plate(z0, z1, k0, k1, HUE.glass);
    for (const side of [2.3, 9.7]) for (let k = 0; k < 7; k++) plate(3.3 - k * 0.98, 2.78 - k * 0.98, side - 0.28, side + 0.28, HUE.glass, 0.012);
    // Hatch in the roof, the open place of the gunner behind it, the mast.
    plate(1.6, 0.4, 5.1, 6.9, wash * 0.7, 0.03);
    plate(-2.45, -3.65, 5.05, 6.95, HUE.black, 0.025);
    hue(HUE.metal);
    const ring = Array.from({ length: 13 }, (_, k): P => { const a = (k / 12) * Math.PI * 2; const [, , top] = read(BODY, -3.05) as [number, number, number]; return [Math.cos(a) * 0.46, top + 0.07, -3.05 + Math.sin(a) * 0.62]; });
    for (let k = 0; k < 12; k++) bar(ring[k]!, ring[k + 1]!, 0.035);
    const aim = r(-0.8, 0.8);
    bar([0, 1.42, -3.3], [Math.sin(aim) * 0.9, 1.78, -3.3 - Math.cos(aim) * 0.9], 0.03);
    bar([0, 1.4, 3.4], [0, 2.25, 3.3], 0.025);
    bar([0, 2.2, 3.3], [0, 2.62, -8.35], 0.006);
    // The large door on the left stands open, black behind it.
    plate(-1.35, -2.75, 0.95, 2.05, HUE.black, 0.02);
    hue(wash);
    quad([-1.06, 0.30, -2.75], [-1.95, 0.16, -2.95], [-2.0, -0.95, -2.98], [-1.06, -0.85, -2.75]);
  } else {
    // Magnesium and aluminium burn away. The hoops are left, some of them bent, and here and there a rag of skin.
    hue(HUE.burnt);
    for (let k = 0; k < 15; k++) {
      const z = 5.6 - k * 0.82;
      if (r(0, 1) < 0.16) continue;
      const [lean, sink, open] = [r(-0.35, 0.35), r(0, 0.35), r(0, 1) < 0.4 ? Math.round(r(4, 8)) : 13];
      const p = SECTION.map((_, i) => { const q = around(z, i, 0); return [q[0] * r(0.96, 1.05), q[1] * (1 - sink * 0.6) - sink * 0.3, q[2] + lean * (q[1] + 1)] as P; });
      for (let i = 0; i + 1 < p.length; i++) if (i !== open) bar(p[i]!, p[i + 1]!, 0.035);
    }
    for (const k of [2, 4, 6, 8, 10]) for (let i = 0; i < 5; i++) if (r(0, 1) < 0.6) bar(around(5.4 - i * 2.3, k, 0), around(3.6 - i * 2.3, k + r(-0.2, 0.2), 0), 0.03);
    for (let k = 0; k < 7; k++) { const [z, a] = [r(-5, 5), r(0.5, 10)]; plate(z, z - r(0.4, 1.1), a, a + r(0.6, 1.4), HUE.burnt, 0.03); }
    body(-6.1, -8.9, wash);
  }

  // ------------------------------------------------------------ wings
  // The place on a wing: from the middle outwards, and back from its front edge. Beyond the break a wing hangs down to the ground.
  const broken = burnt ? 0 : r(0, 1) < 0.45 ? (r(0, 1) < 0.5 ? -1 : 1) : 0;
  const snap = r(7.2, 9.4);
  const on = (side: number, s: number, y: number, z: number): P => {
    let h = LOW + (s - 0.9) * RISE + y;
    let x = s;
    if (side === broken && s > snap) {
      const a = 0.36;
      h = LOW + (snap - 0.9) * RISE + y - (s - snap) * Math.sin(a);
      x = snap + (s - snap) * Math.cos(a);
    }
    return [side * x, h, z];
  };
  const top = (s: number, z: number): number => {
    const [, front, back, thick] = read(WING, s) as [number, number, number, number];
    return read(CURVE, (front - z) / (front - back))[1]! * thick;
  };
  for (const side of [-1, 1]) {
    const first = burnt ? r(4.8, 6.6) : 0.9;
    // A burnt aircraft has dropped its outer wings where they were: flat on the ground.
    const lie = (p: P): P => {
      if (!burnt) return stand(p);
      const t = Math.abs(p[0]) - first;
      return [p[0] + side * 0.4, ground(p[0], p[2]) + 0.25 + (p[1] - LOW - (Math.abs(p[0]) - 0.9) * RISE) * 0.9 + 0.35 + t * 0.03, p[2] - 0.5];
    };
    const lay = (rows: P[][], uv: (i: number, c: number) => [number, number]) => shape.sheet(rows.map((l) => l.map((p) => at(...lie(p)))), STUFF.skin, uv);
    const span = (from: number, to: number, h: number) => {
      hue(h);
      const n = Math.max(1, Math.ceil((to - from) / 1.05));
      const places = Array.from({ length: n + 1 }, (_, i) => lerp(from, to, i / n));
      lay(places.map((s) => { const [, front, back, thick] = read(WING, s) as [number, number, number, number]; return CURVE.map(([d, y]) => on(side, s, y * thick, lerp(front, back, d))); }), (i, c) => [places[i]!, CURVE[c]![0] * 4]);
      // The second, narrow wing behind the gap.
      lay(places.map((s) => { const [, front, back, thick] = read(WING, s) as [number, number, number, number]; const deep = (front - back) * 0.10 + 0.34; return ([[0, -0.10], [0.12, 0.05], [0.45, 0.04], [1, -0.10]] as const).map(([d, y]) => on(side, s, y * (0.6 + thick) - thick * 0.12, back - 0.13 - d * deep)); }), (i, c) => [places[i]!, 5 + c * 0.3]);
    };
    if (burnt) { span(first, first + 1.4, HUE.burnt); span(first + 1.4, 13.4, wash); } else if (side === broken) { span(0.9, snap - 0.06, wash); span(snap + 0.06, 13.4, wash); } else span(0.9, 13.4, wash);
    span(13.4, 14.25, HUE.yellow);
    span(14.25, 14.62, wash);
    // The cross on the wing: black arms, white edges.
    const patch = (s0: number, s1: number, z0: number, z1: number, h: number, up: number) => {
      hue(h);
      const n = 4;
      lay(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, k) => { const [s, z] = [lerp(s0, s1, i / n), lerp(z0, z1, k / n)]; return on(side, s, top(s, z) + up, z); })), (i, k) => [i, k]);
    };
    const [cs, cz] = [10.9, 0.95];
    for (const [a, b, h, up] of [[0.70, 0.27, HUE.white, 0.022], [0.705, 0.15, HUE.black, 0.036]] as const) { patch(cs - a, cs + a, cz + b, cz - b, h, up); patch(cs - b, cs + b, cz + a, cz - a, h, up); }
    if (!burnt) {
      // Walkway beside the fuselage, tank covers, and soot from the exhaust.
      patch(1.12, 1.70, 2.6, 0.2, wash * 0.25, 0.02);
      for (const s of [5.2, 6.4, 7.6]) patch(s - 0.16, s + 0.16, 1.75, 1.43, HUE.metal, 0.02);
    }
    // Jagged ribs where it broke.
    if (side === broken || burnt) {
      hue(burnt ? HUE.rust : HUE.metal);
      const s = burnt ? first : snap;
      const [, front, back] = read(WING, s) as [number, number, number];
      for (let k = 0; k < 9; k++) { const z = lerp(front - 0.2, back + 0.1, k / 8); const [p, q] = [on(side, s + 0.1, top(s, z) - 0.12, z), on(side, s - r(0.2, 0.9), top(s, z) - r(0.1, 0.5), z + r(-0.2, 0.2))]; shape.bar(at(...lie(p)), at(...lie(q)), 0.03, STUFF.skin); }
    }
  }

  // ------------------------------------------------------------ engines
  const engine = (cx: number, cy: number, front: number, long: number, toe: number, kind: 'ring' | 'cowl') => {
    const [c, s] = [Math.cos(toe), Math.sin(toe)];
    const place = (x: number, y: number, z: number): P => {
      const p: P = [cx + x * c + (z - front) * s, cy + y, front + (z - front) * c - x * s];
      return p;
    };
    const fix = (p: P): P => (burnt ? at(p[0], ground(p[0], p[2]) + 0.62 + (p[1] - cy) * 0.95, p[2]) : put(p));
    const lathe = (profile: readonly (readonly [number, number])[], h: number, sides = 18) => {
      hue(h);
      for (let l = 0; l + 1 < profile.length; l++) for (let k = 0; k < sides; k++) {
        const q = (i: number, [rad, z]: readonly [number, number]): P => fix(place(Math.cos((i / sides) * Math.PI * 2) * rad, Math.sin((i / sides) * Math.PI * 2) * rad, front - z));
        shape.quad(q(k, profile[l]!), q(k + 1, profile[l]!), q(k + 1, profile[l + 1]!), q(k, profile[l + 1]!), STUFF.skin, [[k * 0.25, profile[l]![1]], [k * 0.25 + 0.25, profile[l]![1]], [k * 0.25 + 0.25, profile[l + 1]![1]], [k * 0.25, profile[l + 1]![1]]]);
      }
    };
    // Nine cylinders around the crankcase, inside a cowling or a ring.
    lathe([[0.02, 0.02], [0.24, 0.05], [0.30, 0.22], [0.34, 0.6]], burnt ? HUE.rust : HUE.metal, 12);
    hue(burnt ? HUE.rust : HUE.black);
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; const [x, y] = [Math.cos(a), Math.sin(a)]; shape.bar(fix(place(x * 0.26, y * 0.26, front - 0.36)), fix(place(x * 0.62, y * 0.62, front - 0.36)), 0.085, STUFF.skin); }
    if (!burnt) {
      if (kind === 'ring') lathe([[0.66, 0.16], [0.735, 0.14], [0.75, 0.42], [0.70, 0.72], [0.62, 0.74], [0.60, 1.12]], wash);
      else lathe([[0.55, 0.10], [0.66, 0.06], [0.73, 0.20], [0.745, 0.7], [0.70, 1.1], [0.60, long * 0.72], [0.38, long * 0.9], [0.10, long]], wash);
      lathe([[0.02, 0.66], [0.66, 0.68]], HUE.black, 14);
    } else for (let k = 0; k < 4; k++) { const a = r(0, 6.3); hue(HUE.burnt); shape.bar(fix(place(Math.cos(a) * 0.7, Math.sin(a) * 0.5, front - 0.2)), fix(place(Math.cos(a) * 0.72, Math.sin(a) * 0.5, front - r(0.6, 1.2))), 0.05, STUFF.skin); }
    // The propeller: two blades, stopped anywhere. Where the nose has come down they are bent back.
    const a = r(0, Math.PI);
    hue(burnt ? HUE.burnt : HUE.metal);
    for (const way of [0, Math.PI]) {
      const [x, y] = [Math.cos(a + way), Math.sin(a + way)];
      const bend = burnt ? r(0.2, 0.7) : 0;
      const w = 0.105;
      const blade = ([[0.12, 0.45], [0.5, 1], [1.0, 0.95], [1.42, 0.5]] as const).map(([d, k]) => [place(x * d - y * w * k, y * d + x * w * k, front + 0.12 - bend * d * d * 0.5 + 0.03), place(x * d + y * w * k, y * d - x * w * k, front + 0.12 - bend * d * d * 0.5 - 0.03)] as const);
      for (let k = 0; k + 1 < blade.length; k++) shape.quad(fix(blade[k]![0]), fix(blade[k]![1]), fix(blade[k + 1]![1]), fix(blade[k + 1]![0]), STUFF.skin);
    }
    lathe([[0.02, -0.26], [0.10, -0.2], [0.12, 0.0]], burnt ? HUE.rust : HUE.metal, 8);
  };
  engine(0, 0, 9.05, 1.2, 0, 'ring');
  for (const side of [-1, 1]) engine(side * 3.9, LOW + 3.0 * RISE + 0.12, 5.95, 3.7, side * 0.10, 'cowl');

  // ------------------------------------------------------------ tail
  for (const side of [-1, 1]) {
    hue(wash);
    const rows = [0.25, 1.4, 2.7, 3.9, 4.25].map((s, i) => { const [f, b, th] = [[-6.85, -8.25, 0.2], [-7.0, -8.25, 0.18], [-7.18, -8.25, 0.14], [-7.36, -8.25, 0.1], [-7.7, -8.2, 0.04]][i] as [number, number, number]; return ([[0, -0.4], [0.05, 0.2], [0.3, 0.55], [0.7, 0.35], [1, 0]] as const).map(([d, y]): P => [side * s, 0.52 + y * th, lerp(f, b, d)]); });
    sheet(rows, (i, c) => [i * 1.2, c * 0.4]);
    // Rudders are hung behind a gap as well, and stand out beyond the tip.
    const tilt = r(-0.05, 0.22);
    sheet([0.3, 2.2, 4.3, 4.75].map((s, i) => ([0, 0.35, 1] as const).map((d): P => [side * s, 0.50 - d * tilt, -8.33 - d * (i === 3 ? 0.55 : 0.72)])), (i, c) => [i * 1.6, 4 + c * 0.3]);
  }
  for (const side of [-1, 1]) {
    hue(wash);
    const x = (y: number) => side * (0.075 - y * 0.015);
    const edge = ([[0.6, -6.95, -8.30], [1.5, -7.45, -8.36], [2.45, -7.92, -8.40]] as const).map(([y, f, b]): P[] => [[0, y, f], [x(y), y, f - 0.25], [x(y), y, b]]);
    const swing = side * 0.01 + 0.12;
    for (let k = 0; k < 2; k++) for (let i = 0; i < 2; i++) quad(edge[k]![i]!, edge[k]![i + 1]!, edge[k + 1]![i + 1]!, edge[k + 1]![i]!, [[k, i], [k, i + 1], [k + 1, i + 1], [k + 1, i]]);
    quad([x(1) * 0.8, 0.25, -8.40], [swing, 0.35, -9.42], [swing, 2.55, -9.30], [x(1) * 0.8, 2.72, -8.44], [[0, 0], [0, 1], [2, 1], [2, 0]]);
  }

  // ------------------------------------------------------------ below
  if (!burnt) {
    for (const side of [-1, 1]) {
      hue(HUE.metal);
      const deep = side * roll < 0 ? 0.28 : 0.08;
      const [wx, wz] = [side * 2.05, 3.55];
      const foot = ground(wx, wz) + 0.60 - deep;
      const raw = (x: number, y: number, z: number): P => at(x, y, z);
      shape.bar(put([side * 1.9, LOW - 0.1, 3.3]), raw(wx, foot, wz), 0.07, STUFF.skin);
      shape.bar(put([side * 0.95, LOW - 0.2, 3.4]), raw(wx - side * 0.2, foot, wz), 0.045, STUFF.skin);
      hue(HUE.black);
      for (let k = 0; k < 14; k++) { const p = (i: number): P => raw(wx, foot + Math.sin((i / 14) * Math.PI * 2) * 0.46, wz + Math.cos((i / 14) * Math.PI * 2) * 0.46); shape.bar(p(k), p(k + 1), 0.14, STUFF.skin); }
    }
  } else {
    // Ash and molten metal on the ground, out to a ragged edge (spot above 50: distance from the middle, 1 = where it ends).
    hue(HUE.rust);
    const n = 26;
    const rings = [0.001, 0.35, 0.7, 1.12];
    const rows = rings.map((q) => Array.from({ length: n + 1 }, (_, k): P => { const a = (k / n) * Math.PI * 2; const [x, z] = [Math.sin(a) * q * 5.4, 0.8 + Math.cos(a) * q * 8.6]; return [x, ground(x, z) + 0.05 - q * 0.02, z]; }));
    shape.sheet(rows.map((l) => l.map((p) => at(...p))), STUFF.skin, (i, k) => [rings[i]!, 60 + k * 0.4]);
    hue(HUE.burnt);
    for (let k = 0; k < 26; k++) { const [a, q] = [r(0, 6.3), r(0.1, 0.85)]; const [x, z] = [Math.sin(a) * q * 4.2, 0.5 + Math.cos(a) * q * 7]; const w = r(0.15, 0.6); const y = ground(x, z) + r(0.06, 0.3); const c = r(0, 3); shape.quad(at(x, y, z), at(x + Math.cos(c) * w, y + r(-0.05, 0.12), z + Math.sin(c) * w), at(x + Math.cos(c + 1) * w * 1.3, y + r(0, 0.15), z + Math.sin(c + 1) * w), at(x - Math.sin(c) * w * 0.7, y, z + Math.cos(c) * w), STUFF.skin); }
  }
  hue(0);
}
