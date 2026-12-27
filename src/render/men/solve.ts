import type { Hold, Skeleton, V3 } from './model.ts';

/**
 * Turns a handful of numbers into a whole body. The numbers say where hips, feet, weapon and gaze are. Arms and legs follow by
 * themselves (they are bent so that hands and feet reach their goal), so hands always stay on the weapon, whatever it is.
 * Space: the man stands at the origin, looks along -z, x is his right, y is up. Angles in degrees: yaw to the right, pitch up, roll right.
 */
export const KEYS = [
  'px', 'py', 'pz', 'pyaw', 'ppitch', 'proll', 'sp', 'sy', 'sr', 'hp', 'hy', 'hr',
  'lfx', 'lfy', 'lfz', 'lfyaw', 'lfp', 'rfx', 'rfy', 'rfz', 'rfyaw', 'rfp', 'lkx', 'lky', 'lkz', 'rkx', 'rky', 'rkz',
  'wx', 'wy', 'wz', 'wyaw', 'wpitch', 'wroll', 'ws', 'wl', 'lw', 'lhx', 'lhy', 'lhz', 'rw', 'rhx', 'rhy', 'rhz', 'lex', 'ley', 'lez', 'rex', 'rey', 'rez', 'rm',
] as const;
export type Key = (typeof KEYS)[number];
export type Pose = Float32Array;
export const K = Object.fromEntries(KEYS.map((k, i) => [k, i])) as Record<Key, number>;

/** wl: the weapon hangs in the left hand (1) instead of lying in the right (0). ws: butt in the shoulder. lw, rw: hand on the weapon.
 *  rm: right hand around the barrel just below the muzzle. */
const STANDARD: Record<Key, number> = {
  px: 0, py: 0.925, pz: 0, pyaw: 0, ppitch: 0, proll: 0, sp: -4, sy: 0, sr: 0, hp: 0, hy: 0, hr: 0,
  lfx: -0.115, lfy: 0.075, lfz: -0.02, lfyaw: -12, lfp: 0, rfx: 0.125, rfy: 0.075, rfz: 0.05, rfyaw: 16, rfp: 0,
  lkx: -0.15, lky: 0, lkz: -1, rkx: 0.15, rky: 0, rkz: -1,
  wx: 0.13, wy: 1.04, wz: -0.2, wyaw: -38, wpitch: -24, wroll: 0, ws: 0, wl: 0, lw: 1, lhx: -0.3, lhy: 0.85, lhz: -0.1, rw: 1, rhx: 0.3, rhy: 0.85, rhz: -0.1,
  lex: -0.5, ley: -1, lez: 0.35, rex: 0.6, rey: -1, rez: 0.5, rm: 0,
};
export function pose(changes: Partial<Record<Key, number>>, from?: Pose): Pose {
  const p = from ? new Float32Array(from) : new Float32Array(KEYS.map((k) => STANDARD[k]));
  for (const [k, v] of Object.entries(changes)) p[K[k as Key]] = v;
  return p;
}

// ---------------------------------------------------------------- small maths on plain arrays (rows of 3x3)
type M3 = Float64Array;
const D = Math.PI / 180;
const m3 = (): M3 => new Float64Array(9);
function euler(out: M3, yaw: number, pitch: number, roll: number): M3 {
  const cy = Math.cos(yaw * D), sy = -Math.sin(yaw * D), cx = Math.cos(pitch * D), sx = Math.sin(pitch * D), cz = Math.cos(roll * D), sz = -Math.sin(roll * D);
  // Y(yaw) * X(pitch) * Z(roll)
  out[0] = cy * cz + sy * sx * sz; out[1] = -cy * sz + sy * sx * cz; out[2] = sy * cx;
  out[3] = cx * sz; out[4] = cx * cz; out[5] = -sx;
  out[6] = -sy * cz + cy * sx * sz; out[7] = sy * sz + cy * sx * cz; out[8] = cy * cx;
  return out;
}
function mul(out: M3, a: M3, b: M3): M3 {
  for (let r = 0; r < 3; r++) {
    const x = a[r * 3]!, y = a[r * 3 + 1]!, z = a[r * 3 + 2]!;
    for (let c = 0; c < 3; c++) out[r * 3 + c] = x * b[c]! + y * b[3 + c]! + z * b[6 + c]!;
  }
  return out;
}
/** a * transpose(b) */
function mulT(out: M3, a: M3, b: M3): M3 {
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) out[r * 3 + c] = a[r * 3]! * b[c * 3]! + a[r * 3 + 1]! * b[c * 3 + 1]! + a[r * 3 + 2]! * b[c * 3 + 2]!;
  return out;
}
const apply = (m: M3, x: number, y: number, z: number): V3 => [m[0]! * x + m[1]! * y + m[2]! * z, m[3]! * x + m[4]! * y + m[5]! * z, m[6]! * x + m[7]! * y + m[8]! * z];
const unit = (x: number, y: number, z: number): V3 => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Columns: first direction, then the second made square to it, then the third. */
function frame(out: M3, a: V3, b: V3): M3 {
  const x = unit(...a);
  const k = dot(x, b);
  let y = unit(b[0] - x[0] * k, b[1] - x[1] * k, b[2] - x[2] * k);
  if (Math.hypot(...y) < 0.5) y = unit(x[1], -x[0], 0.01);
  const z = cross(x, y);
  out[0] = x[0]; out[3] = x[1]; out[6] = x[2]; out[1] = y[0]; out[4] = y[1]; out[7] = y[2]; out[2] = z[0]; out[5] = z[1]; out[8] = z[2];
  return out;
}
function mixTurn(out: M3, a: M3, b: M3, t: number): M3 {
  if (t <= 0) { out.set(a); return out; }
  if (t >= 1) { out.set(b); return out; }
  const col = (m: M3, c: number): V3 => [m[c]!, m[c + 3]!, m[c + 6]!];
  const ax = col(a, 0), bx = col(b, 0), ay = col(a, 1), by = col(b, 1);
  return frame(out, [ax[0] + (bx[0] - ax[0]) * t, ax[1] + (bx[1] - ax[1]) * t, ax[2] + (bx[2] - ax[2]) * t], [ay[0] + (by[0] - ay[0]) * t, ay[1] + (by[1] - ay[1]) * t, ay[2] + (by[2] - ay[2]) * t]);
}

export const BONES = 22;
/** Rows in the picture that carries the bones: the skeleton, then the weapon, then what the other hand holds. */
export const SLOT_WEAPON = 22;
export const SLOT_OTHER = 23;
export const SLOTS = 24;

export class Solver {
  private s: Skeleton;
  private id: Record<string, number>;
  readonly turn: M3[] = Array.from({ length: SLOTS }, m3);
  readonly at: V3[] = Array.from({ length: SLOTS }, () => [0, 0, 0]);
  private a = m3();
  private b = m3();
  private c = m3();
  private handRest: Record<'l' | 'r', M3>;
  private limbs: Record<string, { root: number; mid: number; end: number; d1: V3; d2: V3; n: V3; l1: number; l2: number; f1: M3; f2: M3 }>;
  constructor(s: Skeleton) {
    this.s = s;
    this.id = Object.fromEntries(s.names.map((n, i) => [n, i]));
    this.handRest = { l: frame(m3(), s.grips.l.axis, s.grips.l.palm), r: frame(m3(), s.grips.r.axis, s.grips.r.palm) };
    const limb = (root: string, mid: string, end: string) => {
      const [i, j, k] = [this.id[root]!, this.id[mid]!, this.id[end]!];
      const [p, q, r] = [s.at[i]!, s.at[j]!, s.at[k]!];
      const d1: V3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const d2: V3 = [r[0] - q[0], r[1] - q[1], r[2] - q[2]];
      const all = unit(r[0] - p[0], r[1] - p[1], r[2] - p[2]);
      const off = dot(d1, all);
      // The knee or elbow side at rest.
      let pole = unit(d1[0] - all[0] * off, d1[1] - all[1] * off, d1[2] - all[2] * off);
      if (root.startsWith('thigh')) pole = [0, 0, -1];
      const n = unit(...cross(all, pole));
      return { root: i, mid: j, end: k, d1, d2, n, l1: Math.hypot(...d1), l2: Math.hypot(...d2), f1: frame(m3(), d1, n), f2: frame(m3(), d2, n) };
    };
    this.limbs = {
      la: limb('upperarm_l', 'lowerarm_l', 'hand_l'), ra: limb('upperarm_r', 'lowerarm_r', 'hand_r'),
      ll: limb('thigh_l', 'calf_l', 'foot_l'), rl: limb('thigh_r', 'calf_r', 'foot_r'),
    };
  }

  /** Bends a limb so that its end reaches the goal. The pole says to which side knee or elbow points. */
  private reach(name: 'la' | 'ra' | 'll' | 'rl', goal: V3, pole: V3): void {
    const l = this.limbs[name]!;
    const p = this.at[l.root]!;
    let d: V3 = [goal[0] - p[0], goal[1] - p[1], goal[2] - p[2]];
    let far = Math.hypot(...d);
    const max = (l.l1 + l.l2) * 0.998;
    const min = Math.abs(l.l1 - l.l2) + 0.06;
    d = unit(...d);
    if (far > max) far = max;
    if (far < min) far = min;
    const k = dot(d, pole);
    let side = unit(pole[0] - d[0] * k, pole[1] - d[1] * k, pole[2] - d[2] * k);
    if (Math.abs(k) > 0.999 * Math.hypot(...pole)) side = unit(d[1], -d[0], d[2]);
    const x = (l.l1 * l.l1 - l.l2 * l.l2 + far * far) / (2 * far);
    const y = Math.sqrt(Math.max(l.l1 * l.l1 - x * x, 0));
    const mid: V3 = [p[0] + d[0] * x + side[0] * y, p[1] + d[1] * x + side[1] * y, p[2] + d[2] * x + side[2] * y];
    const end: V3 = [p[0] + d[0] * far, p[1] + d[1] * far, p[2] + d[2] * far];
    const n = unit(...cross(d, side));
    mulT(this.turn[l.root]!, frame(this.a, [mid[0] - p[0], mid[1] - p[1], mid[2] - p[2]], n), l.f1);
    mulT(this.turn[l.mid]!, frame(this.a, [end[0] - mid[0], end[1] - mid[1], end[2] - mid[2]], n), l.f2);
    this.at[l.mid] = mid;
    this.at[l.end] = end;
  }

  private child(name: string, parent: string): V3 {
    const j = this.id[name]!;
    const i = this.id[parent]!;
    const r = this.s.at;
    const q = apply(this.turn[i]!, r[j]![0] - r[i]![0], r[j]![1] - r[i]![1], r[j]![2] - r[i]![2]);
    const p = this.at[i]!;
    return (this.at[j] = [p[0] + q[0], p[1] + q[1], p[2] + q[2]]);
  }

  solve(p: Pose, hold: Hold | null): void {
    const v = (k: Key) => p[K[k]]!;
    const T = this.turn;
    const id = this.id;
    // Hips and back.
    const hips = id['pelvis']!;
    euler(T[hips]!, v('pyaw'), v('ppitch'), v('proll'));
    this.at[hips] = [v('px'), v('py'), v('pz')];
    let parent = 'pelvis';
    for (const [name, share] of [['spine_01', 0.3], ['spine_02', 0.35], ['spine_03', 0.35]] as const) {
      euler(this.a, v('sy') * share, v('sp') * share, v('sr') * share);
      mul(T[id[name]!]!, T[id[parent]!]!, this.a);
      this.child(name, parent);
      parent = name;
    }
    const chest = T[id['spine_03']!]!;
    // Head looks where it wants, the neck goes half the way.
    const head = euler(T[id['head']!]!, v('hy'), v('hp'), v('hr'));
    mixTurn(T[id['neck_01']!]!, chest, head, 0.5);
    this.child('neck_01', 'spine_03');
    this.child('head', 'neck_01');
    // Legs.
    for (const [s, n] of [['l', 'll'], ['r', 'rl']] as const) {
      this.child(`thigh_${s}`, 'pelvis');
      const g: V3 = s === 'l' ? [v('lfx'), v('lfy'), v('lfz')] : [v('rfx'), v('rfy'), v('rfz')];
      this.reach(n, g, s === 'l' ? [v('lkx'), v('lky'), v('lkz')] : [v('rkx'), v('rky'), v('rkz')]);
      const [yaw, pitch] = s === 'l' ? [v('lfyaw'), v('lfp')] : [v('rfyaw'), v('rfp')];
      const foot = T[id[`foot_${s}`]!]!;
      // Toes that point down and back: he lies. Then the foot does not stand on anything. It hangs from the shin, stretched, and falls to the side the knee looks to.
      const lies = Math.min(1, Math.max(0, (-68 - pitch) / 10));
      if (lies < 1) euler(foot, yaw, pitch, 0);
      if (lies > 0) {
        mul(this.b, T[id[`calf_${s}`]!]!, euler(this.a, 0, -42, 0));
        if (lies < 1) this.c.set(foot);
        mixTurn(foot, lies < 1 ? this.c : this.b, this.b, lies);
      }
      T[id[`ball_${s}`]!]!.set(T[id[`foot_${s}`]!]!);
      this.child(`ball_${s}`, `foot_${s}`);
    }
    // Shoulders.
    for (const s of ['l', 'r'] as const) {
      T[id[`clavicle_${s}`]!]!.set(chest);
      this.child(`clavicle_${s}`, 'spine_03');
      this.child(`upperarm_${s}`, `clavicle_${s}`);
    }
    // The weapon: free in space, or with the butt in the right shoulder.
    const W = euler(T[SLOT_WEAPON]!, v('wyaw'), v('wpitch'), v('wroll'));
    let w: V3 = [v('wx'), v('wy'), v('wz')];
    if (hold) {
      const ws = v('ws');
      if (ws > 0) {
        const sh = this.at[id['upperarm_r']!]!;
        const back = hold.shoulder !== undefined ? apply(W, 0, -hold.shoulder, 0.02) : hold.pistol ? null : apply(W, ...hold.butt);
        const inward = apply(chest, -0.045, -0.045, -0.075);
        const q: V3 = back
          ? hold.shoulder !== undefined
            ? [sh[0] + inward[0] * 0.2 + back[0] - W[2]! * 0.16, sh[1] + 0.085 + back[1] - W[5]! * 0.16, sh[2] + back[2] - W[8]! * 0.16]
            : [sh[0] + inward[0] - back[0], sh[1] + inward[1] - back[1], sh[2] + inward[2] - back[2]]
          : [sh[0] - 0.14 - W[2]! * 0.5, sh[1] + 0.05 - W[5]! * 0.5, sh[2] - W[8]! * 0.5];
        w = [w[0] + (q[0] - w[0]) * ws, w[1] + (q[1] - w[1]) * ws, w[2] + (q[2] - w[2]) * ws];
      }
      const wl = v('wl');
      if (wl > 0) {
        // Carried by the fore-end in the left hand.
        const g = apply(W, ...hold.left);
        w = [w[0] + (v('lhx') - g[0] - w[0]) * wl, w[1] + (v('lhy') - g[1] - w[1]) * wl, w[2] + (v('lhz') - g[2] - w[2]) * wl];
      }
    }
    this.at[SLOT_WEAPON] = w;
    // Hands.
    this.hand('r', p, hold, w, W);
    this.hand('l', p, hold, w, W);
  }

  private hand(s: 'l' | 'r', p: Pose, hold: Hold | null, w: V3, W: M3): void {
    const v = (k: Key) => p[K[k]]!;
    const id = this.id;
    const T = this.turn;
    const right = s === 'r';
    const on = hold && !(hold.thrown && !right) ? (right ? v('rw') : v('lw')) : 0;
    const free: V3 = right ? [v('rhx'), v('rhy'), v('rhz')] : [v('lhx'), v('lhy'), v('lhz')];
    const pole: V3 = right ? [v('rex'), v('rey'), v('rez')] : [v('lex'), v('ley'), v('lez')];
    const wrist = this.s.at[id[`hand_${s}`]!]!;
    const g = this.s.grips[s].at;
    const arm: V3 = [g[0] - wrist[0], g[1] - wrist[1], g[2] - wrist[2]];
    const target = this.b;
    let goal = free;
    // Butt on the ground: the right hand closes around the barrel, a hand's width below the muzzle.
    const top = hold && right ? v('rm') : 0;
    if (hold && top > 0) {
      const z = hold.muzzle[2] + 0.17;
      const q = apply(W, hold.muzzle[0] + 0.012, hold.muzzle[1], z);
      goal = [free[0] + (w[0] + q[0] - free[0]) * top, free[1] + (w[1] + q[1] - free[1]) * top, free[2] + (w[2] + q[2] - free[2]) * top];
      mulT(target, frame(this.a, apply(W, 0, 0, -1), apply(W, -0.9, -0.35, 0)), this.handRest[s]);
    }
    if (hold && on > 0) {
      const grip: V3 = right ? [0, hold.thrown ? 0 : -0.028, 0] : hold.left;
      const q = apply(W, ...grip);
      goal = [free[0] + (w[0] + q[0] - free[0]) * on, free[1] + (w[1] + q[1] - free[1]) * on, free[2] + (w[2] + q[2] - free[2]) * on];
      const steep = hold.pistol || (hold.butt[1] < -0.05 && right) ? 0.9 : 0.55;
      const axis = right ? apply(W, 0, hold.thrown ? 1 : steep, hold.thrown ? 0 : -Math.sqrt(1 - steep * steep)) : hold.pistol ? apply(W, 0.1, 0.9, -0.4) : apply(W, 0.12, 0.1, -1);
      const palm = right ? apply(W, -1, 0.06, 0) : hold.pistol ? apply(W, 0.9, 0.1, 0.3) : apply(W, 0.35, 0.94, 0);
      mulT(target, frame(this.a, axis, palm), this.handRest[s]);
    }
    const held = Math.max(on, top);
    const limb = right ? 'ra' : 'la';
    const hand = T[id[`hand_${s}`]!]!;
    // First guess with the hand in line with the forearm, then with its real direction.
    this.reach(limb, goal, pole);
    const fore = T[id[`lowerarm_${s}`]!]!;
    for (let round = 0; round < 2; round++) {
      mixTurn(hand, fore, target, held);
      const o = apply(hand, ...arm);
      this.reach(limb, [goal[0] - o[0], goal[1] - o[1], goal[2] - o[2]], pole);
    }
    mixTurn(hand, fore, target, held);
    // The forearm shares the twist of the wrist.
    if (held > 0) {
      const l = this.limbs[limb]!;
      const e = this.at[l.end]!;
      const m = this.at[l.mid]!;
      const along: V3 = [e[0] - m[0], e[1] - m[1], e[2] - m[2]];
      const hx = apply(hand, ...l.n);
      const fx = apply(fore, ...l.n);
      mulT(fore, frame(this.a, along, [hx[0] * 0.5 + fx[0] * 0.5, hx[1] * 0.5 + fx[1] * 0.5, hx[2] * 0.5 + fx[2] * 0.5]), l.f2);
    }
  }

  /** How this man differs: head width, length and depth, and how broad he is. 1 = average. */
  readonly build = { headX: 1, headY: 1, headZ: 1, broad: 1 };

  /** Writes all bones as 3 rows of 4 numbers, moved to their place in the world. */
  write(out: Float32Array, start: number, world: M3, x: number, y: number, z: number, scale: number): void {
    const head = this.id['head']!;
    const b = this.build;
    const m = this.c;
    for (let i = 0; i < SLOTS; i++) {
      mul(m, world, this.turn[i]!);
      const [sx, sy, sz] = i === head ? [b.headX, b.headY, b.headZ] : i <= 3 || (i >= 14 && i < BONES) ? [b.broad, 1, b.broad] : [1, 1, 1];
      if (sx !== 1 || sy !== 1 || sz !== 1) for (let row = 0; row < 3; row++) { m[row * 3]! *= sx; m[row * 3 + 1]! *= sy; m[row * 3 + 2]! *= sz; }
      const p = this.at[i]!;
      const r: V3 = i < BONES ? this.s.at[i]! : [0, 0, 0];
      // Turn around the joint: at + R * (point - rest)
      const o = apply(m, ...r);
      const q = apply(world, ...p);
      const k = start + i * 12;
      for (let row = 0; row < 3; row++) {
        out[k + row * 4] = m[row * 3]! * scale;
        out[k + row * 4 + 1] = m[row * 3 + 1]! * scale;
        out[k + row * 4 + 2] = m[row * 3 + 2]! * scale;
      }
      out[k + 3] = (q[0] - o[0]) * scale + x;
      out[k + 7] = (q[1] - o[1]) * scale + y;
      out[k + 11] = (q[2] - o[2]) * scale + z;
    }
  }
}
export { euler, m3, mul, apply };
export type { M3 };
