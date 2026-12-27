import type { SoldierView } from '../../shared/index.ts';
import type { Hold } from './model.ts';
import type { Pose } from './solve.ts';
import { K, KEYS, pose } from './solve.ts';

/** Every way a man can hold himself. Start from the closest one and change only what differs. */
const stand = pose({});
/** Ways to stand when nobody shoots: low ready, across the chest, butt on the ground, over the shoulder, on the sling. */
const easy: Pose[] = [
  stand,
  pose({ wx: 0.10, wy: 1.18, wz: -0.235, wyaw: -62, wpitch: 38, sp: -1, hp: 1 }),
  pose({ wx: 0.36, wy: 0.44, wz: -0.17, wyaw: 8, wpitch: 84, lw: 0, rw: 0, rm: 1, lhx: -0.27, lhy: 0.88, lhz: 0.03, rhx: 0.335, rhy: 0.97, rhz: -0.21, lez: 1, lex: -0.8, rez: 0.8, lfx: -0.16, rfx: 0.16, rfyaw: 24, lfyaw: -20, sp: 1, hp: 0 }),
  pose({ wx: 0.20, wy: 1.17, wz: -0.17, wyaw: 176, wpitch: 42, lw: 0, lhx: -0.27, lhy: 0.86, lhz: 0.02, lez: 1, lex: -0.8, sp: 1, rfyaw: 20, hy: -8 }),
  pose({ wx: 0.215, wy: 0.93, wz: 0.205, wyaw: 0, wpitch: 86, lw: 0, rw: 0, lhx: -0.26, lhy: 0.87, lhz: -0.02, lez: 1, lex: -0.7, rhx: 0.188, rhy: 1.225, rhz: -0.165, rex: 0.55, rey: -1, rez: 0.45, sp: 0, rfyaw: 22 }),
];
/**
 * How men stand for a photograph, on the army screen. The first is for whoever has something special to show: across the chest, its side to the camera.
 * Weight on one leg, the other knee loose, shoulders against the hips, elbows bent.
 */
export const portrait: Pose[] = [
  pose({ wx: 0.09, wy: 1.13, wz: -0.25, wyaw: -68, wpitch: 26, px: 0.035, proll: 3, sr: -4, sy: -5, sp: 0, hp: 2, hy: 4, lfx: -0.18, lfz: -0.12, lfyaw: -24, rfx: 0.12, rfz: 0.04, lex: -0.9, ley: -1, lez: 0.2, rex: 1, rey: -1, rez: 0.4 }),
  // Butt on the ground, thumb in the belt.
  pose({ wx: 0.37, wy: 0.44, wz: -0.19, wyaw: 10, wpitch: 83, rm: 1, rw: 0, lw: 0, lhx: -0.17, lhy: 1.02, lhz: -0.155, lex: -1.2, ley: -0.4, lez: 0.5, px: -0.045, proll: -3.5, sr: 4.5, sp: 1, rfx: 0.21, rfz: -0.10, rfyaw: 32, lfx: -0.10, lfz: 0.03, rex: 1, rey: -0.7, rez: 0.5 }),
  // On the sling, the hand on the strap, the other hanging loose. Butt and muzzle stand out beside him, or he would seem to have no weapon.
  pose({ wx: 0.268, wy: 0.985, wz: 0.185, wyaw: 42, wpitch: 79, lw: 0, rw: 0, lhx: -0.29, lhy: 0.90, lhz: -0.07, lex: -0.9, ley: -0.8, lez: 0.8, rhx: 0.188, rhy: 1.225, rhz: -0.165, rex: 0.55, rey: -1, rez: 0.45, px: 0.04, proll: 3.5, sr: -5, sp: 0, sy: 6, lfx: -0.19, lfz: -0.14, lfyaw: -30 }),
  // Both hands on the muzzle, leaning on it a little.
  pose({ wx: 0.02, wy: 0.44, wz: -0.31, wyaw: 0, wpitch: 86, rm: 1, rw: 0, lw: 0, lhx: 0.01, lhy: 1.10, lhz: -0.285, lex: -1, ley: -0.7, lez: 0.2, rex: 1, rey: -0.7, rez: 0.2, sp: -7, hp: 5, lfx: -0.20, rfx: 0.20, lfyaw: -26, rfyaw: 26, lfz: 0.03, rfz: 0.05 }),
  // Hanging in the right hand by its balance.
  pose({ wx: 0.325, wy: 0.80, wz: -0.10, wyaw: 4, wpitch: -7, lw: 0, lhx: -0.21, lhy: 0.985, lhz: -0.10, lex: -1.2, ley: -0.3, lez: 0.6, rex: 0.9, rey: -0.8, rez: 0.8, px: -0.04, proll: -3, sr: 4, sy: -4, sp: -1, rfx: 0.20, rfz: -0.13, rfyaw: 28, lfx: -0.10 }),
  // Over the shoulder like a spade.
  pose({ wx: 0.20, wy: 1.15, wz: -0.19, wyaw: 176, wpitch: 40, lw: 0, lhx: -0.285, lhy: 0.91, lhz: -0.05, lex: -0.9, ley: -0.7, lez: 0.8, px: 0.04, proll: 3, sr: -5, sp: 2, hy: -6, lfx: -0.18, lfz: -0.11, lfyaw: -26, rfyaw: 20 }),
  // Upright against the shoulder, the left hand on the hip.
  pose({ wx: 0.185, wy: 0.93, wz: -0.17, wyaw: 6, wpitch: 80, lw: 0, lhx: -0.225, lhy: 1.03, lhz: 0.03, lex: -1.3, ley: 0.1, lez: 0.5, rex: 1, rey: -0.9, rez: 0.6, px: -0.04, proll: -3, sr: 4, sp: 1, sy: 5, rfx: 0.19, rfz: -0.10, rfyaw: 30, lfx: -0.10 }),
  // Low across the thighs, for a second special weapon beside the first.
  pose({ wx: 0.17, wy: 0.95, wz: -0.25, wyaw: -74, wpitch: -10, px: -0.04, proll: -3, sr: 4, sy: 4, sp: -1, hp: 1, rfx: 0.21, rfz: -0.12, rfyaw: 30, lfx: -0.10, lex: -1, ley: -0.8, lez: 0.4, rex: 1, rey: -0.8, rez: 0.7 }),
];
const aimStand = pose({
  ws: 1, wyaw: 0, wpitch: 0, pyaw: 34, sy: -6, sp: -7, hp: -4, hy: -3, hr: 9, lfx: -0.1, lfz: -0.24, lfyaw: 4, rfx: 0.15, rfz: 0.22, rfyaw: 48, py: 0.905,
  lex: -0.25, ley: -1, lez: 0.05, rex: 0.8, rey: -0.6, rez: 0.35,
});
const crouch = pose({
  px: 0.02, py: 0.50, pz: 0.06, ppitch: -6, sp: -20, hp: -2, lfx: -0.13, lfy: 0.075, lfz: -0.26, lfyaw: -8, rfx: 0.14, rfy: 0.12, rfz: 0.40, rfp: -52, rfyaw: 8,
  lkx: -0.25, lky: 0.4, lkz: -1, rkx: 0.35, rky: -0.6, rkz: -1, wx: 0.12, wy: 0.62, wz: -0.28, wyaw: -36, wpitch: -10,
});
const aimCrouch = pose({
  ws: 1, wyaw: 0, wpitch: 0, pyaw: 32, sy: -2, sp: -16, hp: -3, hy: -3, hr: 9, wx: 0.1, wy: 0.85, wz: -0.3, lfx: -0.12, lfz: -0.32, rfx: 0.20, rfz: 0.36,
  lex: -0.1, ley: -1, lez: 0, rex: 0.8, rey: -0.7, rez: 0.3,
}, crouch);
const prone = pose({
  py: 0.145, pz: 0.12, ppitch: -88, sp: 13, hp: 6, hy: 0, lfx: -0.25, lfy: 0.075, lfz: 1.0, lfyaw: -38, lfp: -112, rfx: 0.28, rfy: 0.075, rfz: 0.95, rfyaw: 40, rfp: -112,
  lkx: -1, lky: -0.15, lkz: 0, rkx: 1, rky: -0.15, rkz: 0, wx: 0.17, wy: 0.13, wz: -0.62, wyaw: -28, wpitch: 0, lex: -1, ley: -0.35, lez: 0.2, rex: 1, rey: -0.35, rez: 0.3,
});
const aimProne = pose({ ws: 1, wyaw: 0, wpitch: 1, ppitch: -88, pyaw: -7, sy: 7, sp: 24, hp: 1, hy: -2, hr: 7, rex: 1, rey: -0.6, rez: 0.1, lex: -0.7, ley: -0.8, lez: 0, lfx: -0.30, rfx: 0.36 }, prone);
const hideProne = pose({ sp: 2, hp: -42, hy: 24, wx: 0.34, wy: 0.06, wz: -0.42, wyaw: 8, lw: 0, rw: 0, lhx: -0.13, lhy: 0.20, lhz: -0.62, rhx: 0.14, rhy: 0.2, rhz: -0.6 }, prone);
const hideCrouch = pose({ py: 0.40, pz: 0.14, sp: -58, hp: -52, wx: 0.1, wy: 0.42, wz: -0.36, wyaw: -62, wpitch: 8, rfz: 0.44 }, crouch);
const run = pose({ py: 0.90, sp: -17, hp: 4, wx: 0.15, wy: 1.06, wz: -0.27, wyaw: -56, wpitch: 20 });
const walkLow = pose({ py: 0.80, sp: -30, hp: 6, wx: 0.13, wy: 0.86, wz: -0.36, wyaw: -30, wpitch: -10 });
const crawl = pose({ py: 0.165, sp: 10, hp: 10, wx: 0.17, wy: 0.15, wz: -0.64, wyaw: -68, wpitch: 2 }, prone);
const kneelWork = pose({ sp: -34, hp: -34, lw: 0, rw: 0, wl: 0, wx: 0.42, wy: 0.05, wz: -0.1, wyaw: 10, wpitch: 0, lhx: -0.14, lhy: 0.30, lhz: -0.52, rhx: 0.16, rhy: 0.30, rhz: -0.52 }, crouch);
const surrender = pose({ lw: 0, rw: 0, wx: 0.5, wy: 0.05, wz: -0.5, wyaw: 60, wpitch: 0, lhx: -0.30, lhy: 1.78, lhz: -0.06, rhx: 0.30, rhy: 1.80, rhz: -0.04, lex: -1, ley: 0.1, lez: 0, rex: 1, rey: 0.1, rez: 0, sp: 1, hp: -8 });
/** Behind a gun on legs. */
const gunnerProne = pose({ wy: 0.3, ws: 0, sp: 26, hp: 2, lhx: -0.1 }, aimProne);
const gunnerSit = pose({ py: 0.24, pz: 0.36, ppitch: 6, sp: -26, hp: -2, lfx: -0.34, lfy: 0.08, lfz: -0.28, rfx: 0.36, rfy: 0.08, rfz: -0.26, rfp: 0, lfyaw: -24, rfyaw: 24, lkx: -0.7, lky: 1, lkz: -0.3, rkx: 0.7, rky: 1, rkz: -0.3, ws: 0 }, crouch);

/** Across the shoulders of a friend, head to the right, arms and legs hanging. */
const load = pose({
  px: -0.30, py: 1.42, pz: 0.10, pyaw: 90, ppitch: -84, proll: 0, sp: -20, hp: -70, hy: 80, lfx: -0.60, lfy: 0.86, lfz: -0.20, lfp: -80, rfx: -0.52, rfy: 0.90, rfz: 0.36, rfp: -80, lkx: -1, lky: 0.6, lkz: 0, rkx: -1, rky: 0.6, rkz: 0,
  lw: 0, rw: 0, wx: 0, wy: -9, wz: 0, lhx: 0.40, lhy: 0.86, lhz: -0.24, rhx: 0.44, rhy: 0.90, rhz: 0.34, lex: 0.3, ley: -1, lez: -0.3, rex: 0.3, rey: -1, rez: 0.3,
});
const bearer = pose({ py: 0.86, sp: -22, hp: 4, lw: 0, rw: 0, wx: 0.24, wy: 0.86, wz: 0.24, wyaw: 0, wpitch: 80, lhx: -0.42, lhy: 1.18, lhz: -0.22, rhx: 0.34, rhy: 1.22, rhz: -0.26, lex: -1, ley: -0.6, lez: 0, rex: 1, rey: -0.6, rez: 0 });

const fallen: Pose[] = [
  // On the back, one knee bent.
  pose({ py: 0.12, pz: 0.05, ppitch: 86, proll: 4, sp: 2, hp: 74, hy: 24, hr: 0, lfx: -0.24, lfy: 0.07, lfz: -0.84, lfp: 58, lfyaw: -30, rfx: 0.24, rfy: 0.07, rfz: -0.52, rfp: 6, rfyaw: 24, lkx: -0.5, lky: 1, lkz: 0, rkx: 0.7, rky: 1, rkz: 0,
    lw: 0, rw: 0, wx: 0.62, wy: 0.05, wz: 0.1, wyaw: 28, wpitch: 0, wroll: 84, lhx: -0.62, lhy: 0.06, lhz: 0.66, rhx: 0.46, rhy: 0.06, rhz: 0.16, lex: -0.4, ley: 0.2, lez: 1, rex: 1, rey: 0.1, rez: 0.4 }),
  // Face down, arms wide.
  pose({ py: 0.12, pz: 0.05, ppitch: -88, proll: -6, sp: -3, hp: -72, hy: 62, lfx: -0.16, lfy: 0.08, lfz: 0.95, lfp: -100, rfx: 0.40, rfy: 0.08, rfz: 0.70, rfp: -100, rfyaw: 34, lkx: -1, lky: 0.1, lkz: 0, rkx: 1, rky: 0.1, rkz: 0,
    lw: 0, rw: 0, wx: -0.20, wy: 0.05, wz: -1.0, wyaw: -52, wpitch: 0, wroll: 86, lhx: -0.44, lhy: 0.05, lhz: -0.92, rhx: 0.60, rhy: 0.05, rhz: -0.42, lex: -1, ley: 0.1, lez: 0.2, rex: 0.4, rey: 0.1, rez: 1 }),
  // On the side, curled up.
  pose({ py: 0.17, pz: 0.05, ppitch: -84, proll: -72, sp: -26, hp: -60, hy: 70, hr: -30, lfx: -0.30, lfy: 0.08, lfz: 0.62, lfp: -80, rfx: -0.02, rfy: 0.12, rfz: 0.80, rfp: -80, lkx: -1, lky: 0, lkz: -0.6, rkx: -1, rky: 0.4, rkz: -0.5,
    lw: 0, rw: 0, wx: 0.42, wy: 0.05, wz: -0.36, wyaw: 118, wpitch: 0, wroll: 88, lhx: -0.44, lhy: 0.06, lhz: -0.42, rhx: -0.32, rhy: 0.12, rhz: -0.16, lex: -1, ley: 0, lez: 0.5, rex: -0.4, rey: 1, rez: 0.6 }),
  // On the back, arm over the chest, legs straight.
  pose({ py: 0.12, pz: 0.02, ppitch: 88, proll: -8, sp: -4, hp: 78, hy: -40, lfx: -0.10, lfy: 0.07, lfz: -0.92, lfp: 52, lfyaw: -44, rfx: 0.20, rfy: 0.07, rfz: -0.92, rfp: 54, rfyaw: 40, lkx: -0.4, lky: 1, lkz: 0, rkx: 0.4, rky: 1, rkz: 0,
    lw: 0, rw: 0, wx: -0.56, wy: 0.05, wz: 0.36, wyaw: -160, wpitch: 0, wroll: 86, lhx: -0.10, lhy: 0.30, lhz: 0.24, rhx: 0.72, rhy: 0.06, rhz: 0.34, lex: -1, ley: 0.5, lez: 0, rex: 0.2, rey: 0.1, rez: 1 }),
];

/** Asleep under a blanket, the weapon within reach: on the side with bent knees, or face down with the head on his arms. */
const asleep: Pose[] = [
  pose({ py: 0.17, pz: 0.05, ppitch: -84, proll: -72, sp: -20, hp: -52, hy: 62, hr: -24, lfx: -0.26, lfy: 0.08, lfz: 0.68, lfp: -80, rfx: -0.06, rfy: 0.12, rfz: 0.82, rfp: -80, lkx: -1, lky: 0, lkz: -0.6, rkx: -1, rky: 0.4, rkz: -0.5,
    lw: 0, rw: 0, wx: 0.62, wy: 0.05, wz: 0.02, wyaw: 4, wpitch: 0, wroll: 88, lhx: -0.30, lhy: 0.07, lhz: -0.46, rhx: -0.22, rhy: 0.13, rhz: -0.34, lex: -1, ley: 0, lez: 0.5, rex: -0.4, rey: 1, rez: 0.6 }),
  pose({ py: 0.13, pz: 0.05, ppitch: -88, proll: -4, sp: 2, hp: -58, hy: 66, lfx: -0.18, lfy: 0.08, lfz: 0.88, lfp: -100, rfx: 0.12, rfy: 0.08, rfz: 0.90, rfp: -100, rfyaw: 20, lkx: -1, lky: 0.1, lkz: 0, rkx: 1, rky: 0.1, rkz: 0,
    lw: 0, rw: 0, wx: 0.64, wy: 0.05, wz: 0.02, wyaw: -5, wpitch: 0, wroll: 86, lhx: -0.20, lhy: 0.07, lhz: -0.66, rhx: 0.16, rhy: 0.07, rhz: -0.64, lex: -1, ley: 0.1, lez: 0.2, rex: 1, rey: 0.1, rez: 0.2 }),
];

export interface Person {
  /** Which way he stands for the photograph (army screen only). */
  portrait?: number;
  /** In a vehicle: what his hands rest on (see `Hands` in the vehicles), or null if there is nothing to hold. */
  hands?: { high: number; far: number; wide: number; loose?: boolean } | null | undefined;
  /** His rifle hangs on the shoulder right now. */
  slung?: boolean;
  view: SoldierView;
  /** 0 to 1, stays the same for a man. */
  luck: number;
  /** Seconds of battle time, and metres walked. */
  time: number;
  walked: number;
  speed: number;
  /** Seconds since the current action began, and since his last shot. */
  since: number;
  sinceShot: number;
  hold: Hold | null;
  /** A wounded man on somebody's shoulders, or the one who carries him. */
  carry: 'load' | 'bearer' | null;
  /** The weapon stands on legs and the man is at it. */
  atGun: boolean;
}

const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const work = new Float32Array(KEYS.length);

/** Feet that really step: a foot on the ground stays where it is while the body moves over it. */
function step(p: Pose, walked: number, stride: number, ground: number, lift: number, wide: number, bob: number, sway: number): void {
  const phase = (walked / stride) % 1;
  for (const [s, x, y, z, fp, offset] of [[-1, K.lfx, K.lfy, K.lfz, K.lfp, 0], [1, K.rfx, K.rfy, K.rfz, K.rfp, 0.5]] as const) {
    const t = (phase + offset) % 1;
    const half = stride * ground * 0.5;
    if (t < ground) {
      const k = t / ground;
      p[z] = -half + k * 2 * half;
      p[y] = 0.075 + Math.max(0, k - 0.68) * 0.16;
      p[fp] = k < 0.12 ? (0.12 - k) * 120 : -Math.max(0, k - 0.62) * 105;
    } else {
      const k = (t - ground) / (1 - ground);
      p[z] = half - smooth(k) * 2 * half;
      p[y] = 0.075 + Math.sin(k * Math.PI) * lift + (1 - k) * 0.05;
      p[fp] = -46 * (1 - smooth(k * 1.4)) + 16 * smooth(k * 2 - 1);
    }
    p[x] = s * wide;
  }
  const beat = Math.sin(phase * Math.PI * 4);
  const swing = Math.sin((phase + 0.08) * Math.PI * 2);
  p[K.py]! += beat * bob;
  p[K.px]! += swing * sway;
  p[K.pyaw]! += swing * 7;
  p[K.sy]! -= swing * 13;
  p[K.wyaw]! -= swing * 5;
  p[K.wx]! += swing * 0.022;
  p[K.wy]! += beat * bob * 1.2;
  p[K.lfyaw] = -6;
  p[K.rfyaw] = 6;
}

/** The pose for this moment. The result is reused, so copy it to keep it. */
export function moment(m: Person): Pose {
  const s = m.view;
  const p = work;
  const t = m.time + m.luck * 50;
  const low = s.posture === 'prone';
  const mid = s.posture === 'crouch';
  const breath = Math.sin(t * (1.6 + s.tired * 2.4)) * (0.6 + s.tired);
  m.slung = false;
  if (m.carry === 'load') {
    p.set(load);
    const swing = Math.sin((m.walked / 0.6) * Math.PI * 2) * 0.025;
    p[K.py]! += Math.abs(swing);
    p[K.lhx]! += swing;
    p[K.rhx]! += swing;
    p[K.lfx]! += swing;
    return p;
  }
  if (m.carry === 'bearer') {
    p.set(bearer);
    step(p, m.walked, 1.2, 0.6, 0.1, 0.13, 0.016, 0.02);
    return p;
  }
  if (s.asleep) {
    p.set(asleep[Math.floor(((m.luck * 37) % 1) * asleep.length)]!);
    p[K.sp]! += Math.sin(t * 0.9) * 1.2;
    return p;
  }
  if (s.health === 'down' || s.health === 'dead') {
    p.set(fallen[Math.floor(m.luck * fallen.length)]!);
    p[K.wyaw]! += (m.luck * 97) % 40;
    if (s.health === 'down') {
      // Alive: he moves a little, and holds the wound.
      const w = Math.sin(t * 0.9) * 0.5 + Math.sin(t * 0.37);
      p[K.rfz]! += w * 0.06;
      p[K.hy]! += w * 12;
      p[K.sp]! += breath * 1.5;
      p[K.lhx] = -0.05;
      p[K.lhy] = 0.29;
      p[K.lhz] = 0.1 + w * 0.03;
    }
    return p;
  }
  if (s.nerve === 'surrendered') {
    p.set(surrender);
    p[K.rhy]! += Math.sin(t * 1.3) * 0.02;
    p[K.sp]! += breath * 0.4;
    return p;
  }
  const act = s.nerve === 'frozen' && s.action !== 'walk' && s.action !== 'run' && s.action !== 'crawl' ? 'hide' : s.action;
  const moving = act === 'walk' || act === 'run' || act === 'crawl';
  if (m.atGun && !moving && act !== 'hide') {
    const ground = m.hold?.ground ?? 0.3;
    p.set(low || ground < 0.3 ? gunnerProne : gunnerSit);
    if (act !== 'aim' && act !== 'fire') p[K.hp]! += 4;
    if (act === 'reload' || act === 'setup') p[K.lw] = 0.5 + 0.5 * Math.sin(t * 5);
    shake(p, m);
    return p;
  }
  switch (act) {
    case 'run':
      p.set(run);
      step(p, m.walked, 1.55 + m.speed * 0.32, 0.36, 0.24, 0.09, 0.035, 0.012);
      if (s.nerve === 'fleeing') { p[K.sp]! -= 10; p[K.hp]! -= 6; }
      break;
    case 'walk':
      p.set(mid || s.pinned > 0.25 ? walkLow : stand);
      if (!mid) { p[K.sp]! -= 7; p[K.py]! -= 0.02; }
      step(p, m.walked, mid ? 1.05 : 1.3, 0.6, 0.11, 0.1, 0.016, 0.02);
      break;
    case 'crawl': {
      p.set(crawl);
      const c = Math.sin((m.walked / 0.85) * Math.PI * 2);
      p[K.lfz]! -= 0.2 * (0.5 + 0.5 * c);
      p[K.rfz]! -= 0.2 * (0.5 - 0.5 * c);
      p[K.lfx]! -= 0.1 * (0.5 + 0.5 * c);
      p[K.rfx]! += 0.1 * (0.5 - 0.5 * c);
      p[K.pyaw]! += c * 7;
      p[K.sy]! -= c * 13;
      p[K.wz]! -= 0.07 * c;
      p[K.wyaw]! += c * 9;
      p[K.py]! += Math.abs(c) * 0.012;
      break;
    }
    case 'throw': {
      // Two seconds: arm back, over the top, and down behind cover.
      const k = Math.min(m.since / 1.5, 1);
      const back = smooth(k / 0.42);
      const over = smooth((k - 0.42) / 0.2);
      const down = smooth((k - 0.66) / 0.34);
      p.set(low ? crouch : mid ? crouch : aimStand);
      const base = p[K.py]!;
      p[K.ws] = 0; p[K.wl] = 1; p[K.rw] = 0; p[K.wyaw] = -30; p[K.wpitch] = 12;
      p[K.lhx] = -0.30 - 0.1 * back; p[K.lhy] = base + 0.12 + 0.22 * back - 0.2 * over; p[K.lhz] = -0.3;
      p[K.rhx] = 0.26 + 0.2 * back - 0.24 * over - 0.1 * down; p[K.rhy] = base + 0.2 + 0.5 * back + 0.2 * over - 0.75 * down; p[K.rhz] = -0.15 + 0.5 * back - 1.05 * over + 0.2 * down;
      p[K.sy]! += 38 * back - 62 * over + 14 * down;
      p[K.sp]! += 14 * back - 34 * over + 6 * down;
      p[K.rex] = 1; p[K.rey] = 0.2; p[K.rez] = 0.6;
      break;
    }
    case 'setup':
    case 'help': {
      p.set(kneelWork);
      const w = Math.sin(t * 4.2);
      p[K.lhx]! += w * 0.05; p[K.lhz]! += Math.cos(t * 3.1) * 0.06; p[K.rhx]! -= w * 0.04; p[K.rhy]! += Math.sin(t * 5.3) * 0.05;
      p[K.sp]! += Math.sin(t * 1.1) * 3;
      break;
    }
    case 'hide':
    case 'fall':
      p.set(low ? hideProne : hideCrouch);
      p[K.sp]! += breath * 1.2;
      if (s.pinned > 0.6) p[K.hp]! += Math.sin(t * 17) * 0.8;
      break;
    case 'aim':
    case 'fire':
    case 'reload': {
      p.set(low ? aimProne : mid ? aimCrouch : aimStand);
      if (act === 'reload') {
        const w = 0.5 + 0.5 * Math.sin(m.since * 4.4);
        p[K.ws] = 0.35;
        p[K.wx] = 0.1; p[K.wy] = p[K.py]! + (low ? 0.02 : 0.2); p[K.wz] = low ? -0.62 : -0.3;
        p[K.wpitch] = low ? 3 : 16; p[K.wyaw] = -16; p[K.wroll] = 14;
        p[K.lw] = w; p[K.lhx] = -0.05; p[K.lhy] = low ? 0.08 : p[K.py]! + 0.1; p[K.lhz] = low ? -0.4 : -0.24;
        p[K.hp]! -= 16;
        p[K.hr] = 0;
      } else {
        p[K.wyaw]! += Math.sin(t * 0.7) * 0.7 + Math.sin(t * 1.9) * 0.3;
        p[K.wpitch]! += breath * 0.35;
        shake(p, m);
      }
      break;
    }
    default: {
      const relaxed = !low && !mid && s.pinned < 0.05 && s.nerve === 'steady' && m.hold && !m.hold.pistol && !m.hold.thrown;
      let way = relaxed ? easy[Math.floor(((m.luck * 23) % 1) * easy.length)]! : stand;
      // Only a long rifle can be rested on the ground and held by the muzzle.
      if (way === easy[2] && Math.abs(m.hold!.muzzle[2] - m.hold!.butt[2]) < 1.02) way = easy[1]!;
      if (relaxed && m.portrait !== undefined) way = portrait[m.portrait]!;
      const rests = way === easy[2] || way === portrait[1] || way === portrait[3];
      m.slung = (way === easy[4] || way === portrait[2]) && !low && !mid;
      p.set(low ? prone : mid ? crouch : way);
      // The butt stands on the ground, whatever its length.
      if (rests && !low && !mid) p[K.wy] = m.hold!.butt[2] * 0.9945 - m.hold!.butt[1] * 0.1045 + 0.012;
      // Machine guns are held at the stock when they fire. For the photograph the left hand lies below the barrel.
      if ((way === portrait[0] || way === portrait[7]) && Math.hypot(m.hold!.left[0], m.hold!.left[2]) < 0.2 + (m.hold!.left[2] > 0 ? 9 : 0)) {
        const [yaw, up] = [(p[K.wyaw]! * Math.PI) / 180, (p[K.wpitch]! * Math.PI) / 180];
        const far = Math.min(0.40, Math.abs(m.hold!.muzzle[2]) * 0.55);
        p[K.lw] = 0;
        p[K.lhx] = p[K.wx]! + Math.sin(yaw) * Math.cos(up) * far;
        p[K.lhy] = p[K.wy]! + Math.sin(up) * far - 0.045;
        p[K.lhz] = p[K.wz]! - Math.cos(yaw) * Math.cos(up) * far;
      }
      if (!m.hold) {
        // Empty hands hang down. In a hatch both lie on the rim in front of him, or only one of them. The elbows stay inside, close to the body.
        const grip = m.hands, crew = grip !== undefined;
        const one = grip?.loose ? Math.floor(((m.luck * 53) % 1) * 4) : 0;
        const left = grip && one !== 1, right = grip && one !== 2;
        p[K.lhx] = left ? -grip.wide : crew ? -0.2 : -0.3; p[K.lhy] = left ? grip.high : crew ? 0.95 : 0.82; p[K.lhz] = left ? -grip.far : -0.06;
        p[K.rhx] = right ? grip.wide : crew ? 0.2 : 0.3; p[K.rhy] = right ? grip.high : crew ? 0.95 : 0.82; p[K.rhz] = right ? -grip.far + 0.005 : -0.06;
        if (crew) {
          p[K.lex] = -0.25; p[K.ley] = -1; p[K.lez] = 0.25;
          p[K.rex] = 0.25; p[K.rey] = -1; p[K.rez] = 0.25;
        }
      }
      // He looks around.
      const look = Math.sin(t * 0.31) + Math.sin(t * 0.83 + 2);
      p[K.hy]! += look * (m.portrait === undefined ? 17 : 6);
      p[K.sp]! += breath * 0.5;
      if (way === stand || way === easy[1]) {
        p[K.wyaw]! += m.luck * 14 - 7;
        p[K.wpitch]! += ((m.luck * 71) % 1) * 10 - 5;
      }
      if (!low && !mid && m.portrait === undefined) {
        // Weight on one leg.
        const lean = ((m.luck * 41) % 1) * 2 - 1;
        p[K.px]! += lean * 0.035;
        p[K.proll]! += lean * 2.6;
        p[K.sr]! -= lean * 3.4;
        p[K.pyaw]! += lean * 7;
        p[K.sy]! -= lean * 5;
        p[K.lfz]! -= lean * 0.05;
        p[K.rfz]! += lean * 0.05;
      }
      if (!low && !mid) p[K.px]! += Math.sin(t * 0.22) * 0.018;
    }
  }
  return p;
}

function shake(p: Pose, m: Person): void {
  if (m.sinceShot > 0.35) return;
  const k = Math.exp(-m.sinceShot * 13);
  const legs = m.atGun ? 0.35 : 1;
  p[K.wpitch]! += k * 3.4 * legs;
  p[K.sp]! += k * 3 * legs;
  p[K.hp]! += k * 2 * legs;
  p[K.wx]! += k * 0.01;
  p[K.wz]! += k * 0.035 * legs;
}
