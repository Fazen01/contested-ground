import * as THREE from 'three';
import type { Rng, Tree } from '../../shared/index.ts';
import { createRng } from '../../shared/index.ts';

export type Plant = Tree['kind'] | 'hedge' | 'bramble' | 'weed' | 'reed';

interface Lobe { x: number; y: number; z: number; r: number }
interface Look {
  /** Tiles in leaves.png (4 x 3, counted from the bottom left) and how often each is used. Tiles 8 to 11 are 0 to 3 for the view from far away. */
  tiles: number[];
  /** Colours on a photo: in the shade side and in full light. */
  dark: [number, number, number];
  light: [number, number, number];
  cards: number;
  /** Metres for a crown of 4 m radius. */
  card: number;
  lobes: (rng: Rng) => Lobe[];
  trunk: number;
  limbs?: boolean;
}

const ring = (rng: Rng, n: number, at: number, r: [number, number], y: [number, number], turn = rng.range(0, 6)): Lobe[] =>
  Array.from({ length: n }, (_, i) => {
    const a = turn + ((i + rng.range(-0.28, 0.28)) / n) * Math.PI * 2;
    const d = at * rng.range(0.82, 1.12);
    return { x: Math.cos(a) * d, z: Math.sin(a) * d, y: rng.range(y[0], y[1]), r: rng.range(r[0], r[1]) };
  });

/** Crowns are described in a ball of radius 1. */
export const LOOKS: Record<Plant, Look> = {
  oak: {
    tiles: [0, 0, 1], dark: [42, 57, 26], light: [93, 105, 53], cards: 437, card: 1.24, trunk: 0.085, limbs: true,
    lobes: (g) => [...ring(g, 6, 0.62, [0.34, 0.46], [-0.25, 0.1]), ...ring(g, 4, 0.33, [0.36, 0.46], [0.25, 0.5]), { x: g.range(-0.12, 0.12), z: g.range(-0.12, 0.12), y: 0.62, r: 0.36 }],
  },
  elm: {
    tiles: [1, 1, 0], dark: [39, 55, 27], light: [82, 98, 48], cards: 437, card: 1.16, trunk: 0.075, limbs: true,
    lobes: (g) => [...ring(g, 5, 0.52, [0.34, 0.48], [-0.4, 0]), ...ring(g, 4, 0.42, [0.3, 0.42], [0.2, 0.45]), ...ring(g, 2, 0.16, [0.32, 0.4], [0.6, 0.72])],
  },
  apple: {
    // Old, never pruned: crooked limbs, each with its own bundle of leaves, one or two sides thinner than the others.
    tiles: [2, 2, 1], dark: [52, 66, 35], light: [106, 116, 70], cards: 400, card: 0.86, trunk: 0.07, limbs: true,
    lobes: (g) => {
      const thin = g.range(0, 6.28), odd = g.range(0.1, 0.42);
      const lean = (l: Lobe): Lobe => { const k = 1 - odd * Math.max(0, Math.cos(Math.atan2(l.z, l.x) - thin)); return { x: l.x * k, z: l.z * k, y: l.y, r: l.r * (0.55 + 0.45 * k) }; };
      return [...ring(g, 9, 0.7, [0.17, 0.33], [-0.3, 0.1]), ...ring(g, 5, 0.4, [0.24, 0.36], [0, 0.4]), ...ring(g, 2, 0.14, [0.2, 0.32], [0.35, 0.6])].map(lean);
    },
  },
  poplar: {
    tiles: [1, 2], dark: [45, 63, 28], light: [88, 108, 53], cards: 367, card: 0.92, trunk: 0.12,
    lobes: (g) => Array.from({ length: 9 }, (_, i) => ({ x: g.range(-0.22, 0.22), z: g.range(-0.22, 0.22), y: -0.85 + (i / 8) * 1.7, r: 0.62 - Math.abs(i - 3) * 0.055 })),
  },
  pine: {
    tiles: [4], dark: [30, 45, 30], light: [70, 84, 53], cards: 385, card: 1.00, trunk: 0.07,
    lobes: (g) => [0, 1, 2, 3].flatMap((k) => ring(g, 8 - k, 0.72 - k * 0.19, [0.2, 0.27], [-0.5 + k * 0.35, -0.42 + k * 0.35])).concat({ x: 0, z: 0, y: 0.85, r: 0.2 }),
  },
  birch: {
    tiles: [1, 2], dark: [60, 77, 34], light: [115, 126, 67], cards: 262, card: 0.90, trunk: 0.05,
    lobes: (g) => [...ring(g, 5, 0.48, [0.26, 0.38], [-0.45, 0]), ...ring(g, 4, 0.34, [0.26, 0.36], [0.1, 0.4]), { x: 0, z: 0, y: 0.7, r: 0.3 }],
  },
  willow: {
    tiles: [3], dark: [54, 66, 42], light: [104, 112, 78], cards: 402, card: 1.18, trunk: 0.1, limbs: true,
    lobes: (g) => [...ring(g, 8, 0.66, [0.28, 0.38], [-0.35, 0.05]), ...ring(g, 4, 0.3, [0.34, 0.42], [0.25, 0.5])],
  },
  bush: {
    tiles: [1, 0, 2], dark: [44, 60, 29], light: [93, 105, 54], cards: 140, card: 1.34, trunk: 0,
    lobes: (g) => [...ring(g, 4, 0.5, [0.38, 0.52], [-0.35, 0]), { x: g.range(-0.15, 0.15), z: g.range(-0.15, 0.15), y: 0.3, r: 0.55 }],
  },
  hedge: {
    tiles: [1, 1, 0, 2, 5], dark: [39, 54, 26], light: [88, 101, 51], cards: 129, card: 1.38, trunk: 0,
    lobes: (g) => Array.from({ length: 7 }, (_, i) => ({ x: -0.85 + i * 0.28 + g.range(-0.12, 0.12), z: g.range(-0.42, 0.42), y: g.range(-0.3, 0.5), r: g.range(0.38, 0.56) })),
  },
  bramble: {
    tiles: [5, 1], dark: [46, 62, 29], light: [87, 101, 51], cards: 42, card: 1.20, trunk: 0,
    lobes: (g) => ring(g, 4, 0.6, [0.35, 0.5], [-0.6, -0.1]),
  },
  /** Sedge and rushes at the water. */
  reed: { tiles: [3], dark: [46, 60, 28], light: [98, 106, 58], cards: 30, card: 1.05, trunk: 0, lobes: (g) => ring(g, 3, 0.45, [0.3, 0.5], [-0.2, 0.2]) },
  weed: { tiles: [5, 5, 2], dark: [86, 93, 60], light: [146, 146, 101], cards: 12, card: 1.20, trunk: 0, lobes: (g) => ring(g, 3, 0.4, [0.3, 0.5], [-0.3, 0]) },
  stump: { tiles: [6], dark: [65, 55, 41], light: [117, 105, 81], cards: 0, card: 0.80, trunk: 0.8, lobes: () => [] },
  deadTree: {
    tiles: [6], dark: [57, 50, 41], light: [113, 107, 91], cards: 122, card: 1.28, trunk: 0.075, limbs: true,
    lobes: (g) => [...ring(g, 6, 0.6, [0.3, 0.42], [-0.3, 0.3]), { x: 0, z: 0, y: 0.6, r: 0.35 }],
  },
};

/**
 * A crown made of leaf cards. Attributes: position = middle of the card in the ball, off = corner of the card in card sizes,
 * normal = which way this part of the crown faces, uv = place in leaves.png, data = (open sky, chance, how much it moves, 1 = bark).
 */
export function buildCrown(plant: Plant, variant: number, detail: 0 | 1 | 2, bare: boolean, fine = 1): THREE.BufferGeometry {
  const look = LOOKS[plant];
  const rng = createRng(variant * 977 + plant.length * 131 + plant.charCodeAt(0) * 7 + 5);
  const lobes = look.lobes(rng);
  const small = plant === 'weed' || plant === 'reed';
  const count = Math.max(small ? 5 : 8, Math.round((look.cards * [1, 0.32, 0.11][detail]!) * (bare ? 0.42 : 1) * (detail === 0 && !small ? fine * fine : 1)));
  // Fine crowns have more and smaller sprays: for pictures from close by.
  const size = detail === 0 && !small ? 1 / fine : [1, 1.7, 2.8][detail]!;
  const pos: number[] = [];
  const off: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const data: number[] = [];
  const index: number[] = [];
  const cards: { p: THREE.Vector3; n: THREE.Vector3; ao: number; rnd: number; tile: number; s: number }[] = [];
  // Large cards for the view from far away show a piece of the crown with many small shoots, or one would see single leaves as large as a man.
  const from = (tile: number) => (detail === 0 ? tile : tile < 4 ? tile + 8 : tile === 5 ? 9 : tile);
  const total = lobes.reduce((a, l) => a + l.r * l.r, 0);
  for (let i = 0; look.cards > 0 && i < count; i++) {
    let pick = ((i + 0.5) / count) * total;
    let own = lobes[0]!;
    for (const l of lobes) {
      own = l;
      pick -= l.r * l.r;
      if (pick <= 0) break;
    }
    // Mostly the upper side: that is what we see and what the sun hits.
    const up = 1 - 1.55 * rng.next() ** 1.25;
    const a = rng.range(0, Math.PI * 2);
    const flat = Math.sqrt(Math.max(0, 1 - up * up));
    const n = new THREE.Vector3(Math.cos(a) * flat, up, Math.sin(a) * flat);
    const deep = 1 - 0.3 * rng.next() ** 2;
    const p = new THREE.Vector3(own.x, own.y, own.z).addScaledVector(n, own.r * deep);
    // How much of the sky do the other branches hide?
    let hidden = 0;
    for (const l of lobes) {
      if (l === own) continue;
      const d = Math.hypot(p.x - l.x, p.y - l.y, p.z - l.z);
      hidden += Math.max(0, 1 - d / (l.r * 1.25)) * (l.y > p.y ? 1.2 : 0.5);
    }
    const ao = Math.max(0.12, Math.min(1, 1.02 - hidden * 1.25)) * (0.62 + 0.38 * Math.min(1, Math.max(0, p.y + 0.75)));
    cards.push({ p, n, ao, rnd: rng.next(), tile: bare ? 6 : from(rng.pick(look.tiles)), s: rng.range(0.78, 1.25) * (bare ? 1.35 : 1) });
  }
  // Top cards first: they hide the lower ones and save work.
  cards.sort((a, b) => b.p.y - a.p.y);
  const right = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const face = new THREE.Vector3();
  for (const c of cards) {
    face.copy(c.n).multiplyScalar(0.75).add(new THREE.Vector3(rng.range(-0.55, 0.55), rng.range(0.25, 0.95), rng.range(-0.55, 0.55))).normalize();
    const roll = rng.range(0, Math.PI * 2);
    right.set(Math.cos(roll), 0, Math.sin(roll)).cross(face).normalize();
    fwd.crossVectors(face, right).normalize();
    if (plant === 'reed') {
      // Long narrow leaves that rise from one foot and bend outwards.
      const a = rng.range(0, Math.PI * 2);
      const out = rng.range(0.35, 1.05);
      fwd.set(Math.cos(a) * out, 1, Math.sin(a) * out).normalize().multiplyScalar(1.5);
      right.set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.21);
      c.p.set(Math.cos(a) * out * 0.5, 0.35, Math.sin(a) * out * 0.5);
      c.n.set(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4).normalize();
    }
    const tx = (c.tile % 4) / 4;
    const ty = Math.floor(c.tile / 4) / 3;
    const first = pos.length / 3;
    const n = c.n.clone().multiplyScalar(0.7).add(c.p.clone().multiplyScalar(0.5)).normalize();
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      pos.push(c.p.x, c.p.y, c.p.z);
      off.push((right.x * u + fwd.x * v) * 0.5 * c.s * size, (right.y * u + fwd.y * v) * 0.5 * c.s * size, (right.z * u + fwd.z * v) * 0.5 * c.s * size);
      nor.push(n.x, n.y, n.z);
      uv.push(tx + ((u + 1) / 2) * 0.25, ty + ((v + 1) / 2) / 3);
      data.push(c.ao, c.rnd, 0.35 + 0.65 * Math.min(1, Math.hypot(c.p.x, c.p.z)), 0);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  if (look.trunk > 0 && (detail < 2 || plant === 'stump' || plant === 'deadTree')) {
    const tube = (from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number, sides: number, crown: number) => {
      const dir = to.clone().sub(from).normalize();
      const u = new THREE.Vector3(dir.y, dir.z, -dir.x).cross(dir).normalize();
      const w = new THREE.Vector3().crossVectors(dir, u);
      const first = pos.length / 3;
      for (const [end, r] of [[from, r0], [to, r1]] as const) {
        for (let k = 0; k <= sides; k++) {
          const a = (k / sides) * Math.PI * 2;
          const n = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
          pos.push(end.x, end.y, end.z);
          off.push(n.x * r, n.y * r, n.z * r);
          nor.push(n.x, n.y, n.z);
          uv.push(0.75 + 0.02 + (k / sides) * 0.21, 0.347 + (end === to ? 0.293 : 0));
          data.push(end === from ? 0.85 : 0.65, 0.5, 0, crown);
        }
      }
      for (let k = 0; k < sides; k++) index.push(first + k, first + k + 1, first + sides + 2 + k, first + k, first + sides + 2 + k, first + sides + 1 + k);
      if (plant === 'stump') {
        const mid = pos.length / 3;
        pos.push(to.x, to.y, to.z);
        off.push(0, 0, 0);
        nor.push(0, 1, 0);
        uv.push(0.87, 0.5);
        data.push(1, 1, 0, crown);
        for (let k = 0; k < sides; k++) index.push(mid, first + sides + 1 + k + 1, first + sides + 1 + k);
      }
    };
    // Kind 1 = from the ground (0) up to the middle of the crown (1). Kind 2 = inside the crown ball.
    const lean = new THREE.Vector3(rng.range(-0.06, 0.06), 1, rng.range(-0.06, 0.06));
    tube(new THREE.Vector3(0, 0, 0), lean, look.trunk, look.trunk * (plant === 'stump' ? 0.9 : 0.6), detail === 0 ? 8 : 5, 1);
    if (look.limbs && detail === 0) {
      // Boughs: each bends once on its way out, and a smaller one leaves it there.
      for (const l of lobes) {
        const from = new THREE.Vector3(lean.x, rng.range(-0.42, -0.12), lean.z), to = new THREE.Vector3(l.x * 0.95, l.y * 0.9, l.z * 0.95);
        const bend = from.clone().lerp(to, rng.range(0.4, 0.58)).add(new THREE.Vector3(rng.range(-0.09, 0.09), rng.range(0.02, 0.12), rng.range(-0.09, 0.09)));
        const side = bend.clone().lerp(to, 0.8).add(new THREE.Vector3(-(to.z - bend.z), rng.range(0, 0.2), to.x - bend.x).multiplyScalar(rng.pick([-0.7, 0.7])));
        const thick = look.trunk * rng.range(0.38, 0.55);
        tube(from, bend, thick, thick * 0.62, 5, 2);
        tube(bend, to, thick * 0.62, thick * 0.12, 4, 2);
        tube(bend, side, thick * 0.4, thick * 0.08, 3, 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('off', new THREE.Float32BufferAttribute(off, 3));
  g.setAttribute('normal', new THREE.Int8BufferAttribute(new Int8Array(nor.map((v) => Math.round(v * 127))), 3, true));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('data', new THREE.Uint8BufferAttribute(new Uint8Array(data.map((v, i) => (i % 4 === 3 ? v : Math.round(v * 255)))), 4, false));
  g.setIndex(index);
  return g;
}
