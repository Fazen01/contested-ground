import * as THREE from 'three';
import type { BattleEvent, BattleMap, SideView } from '../../shared/index.ts';
import { groundHeight } from '../core/height.ts';
import type { Env } from '../core/light.ts';
import { litMaterial } from '../core/light.ts';
import type { Shadows } from '../core/shadows.ts';
import { depthMaterial } from '../core/shadows.ts';

/**
 * Fighter-bombers that come in low over the trees: two of them, one behind the other, for a second or two, with their shadows racing over the fields.
 * Over Normandy P-47 Thunderbolts with the stripes of the invasion, over the snow of Korsun Ju 87 D in worn whitewash.
 */
type P = [number, number, number];
interface Airframe {
  /** Along the body from nose to tail: z, half width, half height, height of the middle. */
  body: [number, number, number, number][];
  /** From the root to the tip: x, front edge, back edge, height, thickness. */
  wing: [number, number, number, number, number][];
  tail: [number, number, number, number, number][];
  /** Outline of the fin: z and height. */
  fin: [number, number][];
  /** Glass: z, half width, height above the body's middle. */
  glass: [number, number, number][];
  blades: number;
}
const THUNDERBOLT: Airframe = {
  body: [[-4.75, 0.50, 0.55, 0.0], [-4.6, 0.66, 0.74, 0.0], [-3.6, 0.70, 0.84, -0.04], [-2.0, 0.66, 0.90, -0.06], [0.0, 0.60, 0.88, -0.04], [2.0, 0.48, 0.66, 0.02], [4.0, 0.29, 0.42, 0.10], [5.6, 0.12, 0.20, 0.20], [6.15, 0.02, 0.05, 0.24]],
  wing: [[0.45, -2.35, 0.95, -0.42, 0.42], [1.6, -2.28, 0.92, -0.36, 0.36], [3.2, -2.08, 0.72, -0.25, 0.28], [4.6, -1.72, 0.36, -0.14, 0.20], [5.6, -1.28, -0.04, -0.07, 0.13], [6.05, -0.92, -0.32, -0.04, 0.07], [6.2, -0.66, -0.56, -0.03, 0.02]],
  tail: [[0.1, 4.15, 5.75, 0.30, 0.14], [1.2, 4.32, 5.70, 0.30, 0.10], [2.0, 4.62, 5.52, 0.30, 0.06], [2.42, 4.96, 5.26, 0.30, 0.02]],
  fin: [[3.5, 0.45], [4.3, 1.10], [4.9, 1.86], [5.35, 1.98], [5.75, 1.80], [6.1, 0.9], [6.15, 0.25]],
  glass: [[-1.05, 0.18, 0.82], [-0.65, 0.34, 1.16], [0.1, 0.36, 1.24], [0.8, 0.28, 1.06], [1.5, 0.10, 0.80]],
  blades: 1.98,
};
const STUKA: Airframe = {
  body: [[-5.0, 0.10, 0.12, 0.05], [-4.6, 0.40, 0.48, 0.0], [-3.6, 0.50, 0.70, -0.05], [-2.2, 0.56, 0.76, -0.02], [-0.4, 0.56, 0.78, 0.0], [1.6, 0.50, 0.68, 0.04], [3.6, 0.32, 0.44, 0.10], [5.4, 0.15, 0.22, 0.16], [6.2, 0.03, 0.06, 0.18]],
  // Bent like the wings of a gull that glides upside down.
  wing: [[0.45, -2.10, 0.95, -0.40, 0.44], [2.1, -1.95, 0.92, -0.86, 0.38], [2.5, -1.92, 0.90, -0.88, 0.36], [4.6, -1.50, 0.66, -0.50, 0.24], [6.3, -1.12, 0.40, -0.20, 0.14], [7.1, -0.80, 0.22, -0.08, 0.08], [7.4, -0.40, 0.0, -0.04, 0.02]],
  tail: [[0.1, 4.35, 5.85, 0.36, 0.14], [2.3, 4.55, 5.75, 0.36, 0.08], [2.55, 4.70, 5.60, 0.36, 0.02]],
  fin: [[3.9, 0.45], [4.7, 1.30], [5.1, 1.78], [5.7, 1.82], [6.15, 1.5], [6.25, 0.25]],
  glass: [[-1.9, 0.30, 0.78], [-1.4, 0.40, 1.16], [0.2, 0.42, 1.22], [1.5, 0.38, 1.14], [2.3, 0.18, 0.76]],
  blades: 1.7,
};
/** Numbers in the picture: 0 = painted metal, 1 = glass, 2 = the blades in their blur, 3 = dark iron. */
const [METAL, GLASS, BLADES, IRON] = [0, 1, 2, 3];

function build(a: Airframe, spats: boolean): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const what: number[] = [];
  const index: number[] = [];
  /** Rows of points become a smooth skin. out: which way it looks. */
  const skin = (rows: P[][], kind: number, out: (p: P) => P) => {
    const first = pos.length / 3;
    const cols = rows[0]!.length;
    rows.forEach((row, r) => row.forEach((p, c) => {
      const [l, q] = [row[Math.max(0, c - 1)]!, row[Math.min(cols - 1, c + 1)]!];
      const [u, d] = [rows[Math.max(0, r - 1)]![c]!, rows[Math.min(rows.length - 1, r + 1)]![c]!];
      const [e, f] = [new THREE.Vector3(q[0] - l[0], q[1] - l[1], q[2] - l[2]), new THREE.Vector3(d[0] - u[0], d[1] - u[1], d[2] - u[2])];
      const n = e.cross(f);
      const o = new THREE.Vector3(...out(p));
      if (n.lengthSq() < 1e-10) n.copy(o);
      if (n.dot(o) < 0) n.negate();
      n.normalize();
      pos.push(...p); nor.push(n.x, n.y, n.z); what.push(kind);
    }));
    for (let r = 0; r + 1 < rows.length; r++) for (let c = 0; c + 1 < cols; c++) {
      const i = first + r * cols + c;
      index.push(i, i + 1, i + cols, i + 1, i + cols + 1, i + cols);
    }
  };
  const around = (n: number) => Array.from({ length: n + 1 }, (_, k) => (k / n) * Math.PI * 2);
  skin(a.body.map(([z, w, h, y]) => around(14).map((t): P => [Math.sin(t) * w, y + Math.cos(t) * h, z])), METAL, (p) => [p[0], p[1], 0]);
  // From the front edge over the top to the back edge, and back below it.
  const PROFILE = [[0, 0], [0.04, 0.42], [0.16, 0.84], [0.34, 1], [0.66, 0.66], [1, 0], [0.6, -0.35], [0.2, -0.45], [0, 0]] as const;
  for (const list of [a.wing, a.tail]) for (const s of [-1, 1]) {
    for (const half of [PROFILE.slice(0, 6), PROFILE.slice(5)]) {
      const up = half[1]![1] > 0 ? 1 : -1;
      skin(list.map(([x, front, back, y, thick]) => half.map(([t, h]): P => [s * x, y + h * thick * 0.6, front + (back - front) * t])), METAL, () => [0, up, 0]);
    }
  }
  for (const s of [-1, 1]) skin([a.fin.map(([z, y]): P => [s * 0.05 * (y < 1 ? 1.4 : 0.6), y, z]), a.fin.map(([z]): P => [s * 0.07, 0.2, z])], METAL, () => [s, 0.15, 0]);
  skin(a.glass.map(([z, w, y]) => [-1, -0.8, -0.4, 0, 0.4, 0.8, 1].map((k): P => [k * w, 0.5 + (y - 0.5) * Math.sqrt(1 - k * k), z])), GLASS, (p) => [p[0], p[1] - 0.4, 0]);
  const box = (x: number, y: number, z: number, w: number, h: number, l: number, kind: number) => {
    skin([[[x - w, y - h, z - l], [x - w, y + h, z - l], [x + w, y + h, z - l], [x + w, y - h, z - l]], [[x - w, y - h, z + l], [x - w, y + h, z + l], [x + w, y + h, z + l], [x + w, y - h, z + l]]], kind, (p) => [p[0] - x, p[1] - y, 0]);
  };
  // From above a propeller is a thin line of haze.
  box(0, 0, a.body[0]![0] + 0.12, a.blades, 0.05, 0.09, BLADES);
  if (spats) for (const s of [-1, 1]) { box(s * 2.3, -1.5, -1.9, 0.22, 0.62, 0.62, METAL); box(s * 3.6, -0.85, -1.9, 0.05, 0.05, 0.5, IRON); }
  else for (const s of [-1, 1]) for (let k = 0; k < 4; k++) box(s * (2.5 + k * 0.28), -0.24, -2.4 + k * 0.04, 0.025, 0.025, 0.2, IRON);
  // What hangs below: bombs, tanks. They only show in the shadow and at the edges.
  for (const s of [-1, 1]) box(s * (spats ? 4.4 : 2.0), spats ? -0.95 : -0.85, -0.9, 0.2, 0.2, 0.9, IRON);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aWhat', new THREE.Float32BufferAttribute(what, 1));
  g.setIndex(index);
  return g;
}

const VERTEX = /* glsl */ `
in float aWhat;
out vec3 vW; out vec3 vN; out vec3 vP; flat out int vWhat;
void main() {
  vP = position; vWhat = int(aWhat + 0.5);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz; vN = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAGMENT = /* glsl */ `
in vec3 vW; in vec3 vN; in vec3 vP; flat in int vWhat;
uniform float uStuka;
layout(location = 0) out vec4 o;
vec3 K(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
/** Above 0 inside a star with five points and radius 1, one of them towards +y. */
float star(vec2 p) {
  float a = abs(fract(atan(p.x, p.y) / 1.2566371 + 0.5) - 0.5) * 1.2566371, r = length(p);
  return 0.2245 * (1.0 - r * cos(a)) - 0.691 * r * sin(a);
}
void main() {
  if (vWhat == 2 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > 0.4) discard;
  vec3 n = normalize(vN);
  if (dot(n, cameraPosition - vW) < 0.0) n = -n;
  float side = abs(vP.x), dirt = gnoise(vP.xz * vec2(2.1, 0.8)) * 0.6 + gnoise(vP.xz * vec2(7.0, 2.4) + 9.0) * 0.4;
  float top = smoothstep(-0.15, 0.25, n.y);
  bool wing = side > 0.9 && vP.z < 1.4;
  vec3 c;
  if (uStuka > 0.5) {
    // Two greens in splinters, under a wash of chalk that the wind has half taken off again.
    float cut = step(0.0, sin(vP.x * 0.9 + vP.z * 1.3) + sin(vP.x * 1.7 - vP.z * 0.8 + 2.0) * 0.8);
    float thin = gnoise(vP.xz * vec2(1.3, 0.7) + 5.0) * 0.5 + gnoise(vP.xz * vec2(9.0, 2.2)) * 0.32 + gnoise(vP.xz * vec2(23.0, 5.0) + 3.0) * 0.22;
    // Most of it is gone where the crew climbs about, and along the front edges.
    thin -= 0.34 * (1.0 - smoothstep(0.6, 2.2, side)) + 0.2 * smoothstep(-1.3, -1.9, vP.z);
    c = mix(mix(K(56.0, 63.0, 54.0), K(70.0, 75.0, 60.0), cut), K(184.0, 186.0, 182.0), 0.3 + 0.52 * smoothstep(-0.42, 0.2, thin));
    // Yellow for the East: round the tail and at the tips.
    float yellow = side < 0.75 && vP.z > 2.6 && vP.z < 3.3 ? 1.0 : 0.0;
    c = mix(c, K(196.0, 158.0, 54.0), yellow * 0.9);
    // Only the pale outline of the cross was left at that time.
    vec2 q = abs(vec2(side - 5.0, vP.z + 0.42));
    float arm = max(q.x, q.y), slim = min(q.x, q.y);
    if (wing && arm < 0.62 && slim < 0.21) c = slim > 0.13 && arm > 0.13 ? K(226.0, 226.0, 222.0) : K(44.0, 46.0, 44.0);
  } else {
    c = K(82.0, 81.0, 59.0) * (1.0 + dirt * 0.22);
    // Black and white bands for the invasion, laid on with brooms in one night.
    float along = wing && side < 6.0 ? (side - 2.0 + gnoise(vP.zx * 1.7) * 0.05) / 0.46 : side < 0.8 ? (vP.z - 2.25 + gnoise(vP.xz * 3.0) * 0.04) / 0.46 : -1.0;
    if (along > 0.0 && along < 5.0) c = mix(c, mod(floor(along), 2.0) < 0.5 ? K(198.0, 196.0, 186.0) : K(38.0, 38.0, 37.0), 0.9 - 0.35 * smoothstep(0.0, 0.5, dirt));
    // The star, on the left wing only.
    vec2 q = vec2(vP.x + 4.86, -(vP.z + 0.72)) / 0.46;
    if (wing && vP.x < 0.0) {
      if (length(q) < 1.12 || abs(q.x) < 2.1 && abs(q.y) < 0.38) c = K(38.0, 46.0, 66.0);
      if (star(q) > 0.0 || abs(q.x) > 1.0 && abs(q.x) < 1.95 && abs(q.y) < 0.25) c = K(214.0, 212.0, 204.0);
    }
    // A dark panel before the glass, against the glare, and a coloured ring round the nose.
    if (side < 0.42 && vP.z < -1.0 && vP.z > -4.1 && vP.y > 0.4) c = K(46.0, 47.0, 38.0);
    if (vP.z < -4.35) c = K(168.0, 60.0, 44.0);
  }
  // Sheets with their seams, bare metal where boots and fuel hoses go, soot behind the exhausts, oil.
  vec2 seam = abs(fract(vec2(vP.x / 0.92, vP.z / 0.78)) - 0.5);
  c *= 1.0 - 0.22 * smoothstep(0.478, 0.495, max(seam.x, seam.y)) * (1.0 - smoothstep(0.02, 0.06, length(fwidth(vP))));
  c = mix(c, K(146.0, 146.0, 142.0), smoothstep(0.47, 0.56, gnoise(vP.xz * 17.0 + 30.0) * 0.6 + gnoise(vP.xz * 5.0 + 30.0) * 0.35 + 0.22 * (1.0 - smoothstep(0.7, 1.9, side))) * 0.5 * top);
  c *= 1.0 - 0.5 * exp(-pow((side - 0.62) / 0.24, 2.0)) * smoothstep(-3.4, -2.2, vP.z) * (1.0 - smoothstep(0.0, 3.0, vP.z));
  c = mix(K(134.0, 138.0, 136.0), c, top);
  float gloss = 0.16;
  if (vWhat == 1) {
    float frame = smoothstep(0.40, 0.44, abs(fract(vP.z / 0.62) - 0.5)) + step(abs(side - 0.2), 0.02);
    c = mix(K(62.0, 72.0, 78.0) * (0.8 + 0.5 * n.y), c * 0.8, clamp(frame, 0.0, 1.0) * 0.8);
    gloss = 1.0;
  }
  if (vWhat >= 2) c = K(38.0, 38.0, 38.0);
  float sun = sunlit(vW, n);
  vec3 l = lit(c, n, sun, 1.0, vW);
  l += (uSkyCol * 0.05 + uSunCol * sun * 0.6) * gloss * pow(max(dot(n, normalize(normalize(cameraPosition - vW) + uSunDir)), 0.0), 60.0);
  o = vec4(develop(l, vW), 1.0);
}`;

interface Pass { x: number; y: number; heading: number; over: number }
const SPEED = 130;

export class Aircraft {
  private map: BattleMap;
  private env: Env;
  private planes: { seen: THREE.Mesh; dark: THREE.Mesh }[];
  private pass: Pass | null = null;
  private eye: THREE.Camera;
  constructor(map: BattleMap, env: Env, scene: THREE.Scene, shadows: Shadows, eye: THREE.Camera) {
    this.map = map;
    this.env = env;
    this.eye = eye;
    const east = map.season === 'winter' || map.season === 'thaw';
    const shape = build(east ? STUKA : THUNDERBOLT, east);
    const seen = litMaterial(env, { vertex: VERTEX, fragment: FRAGMENT, uniforms: { uStuka: { value: east ? 1 : 0 } }, side: THREE.DoubleSide });
    const dark = depthMaterial('void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }');
    const mesh = (material: THREE.Material, into: THREE.Scene) => {
      const m = new THREE.Mesh(shape, material);
      m.frustumCulled = false;
      m.visible = false;
      m.rotation.order = 'YXZ';
      into.add(m);
      return m;
    };
    this.planes = [0, 1].map(() => ({ seen: mesh(seen, scene), dark: mesh(dark, shadows.moving) }));
  }
  /** They are over the place about a second before the bombs burst there: the bombs have fallen behind them for a while then. */
  come(e: BattleEvent & { type: 'aircraft' }): void {
    this.pass = { x: e.at.x, y: e.at.y, heading: e.heading, over: e.tick + e.ticks - 10 };
  }
  update(view: SideView, blend: number): void {
    const p = this.pass;
    const time = view.tick + blend;
    this.planes.forEach(({ seen, dark }, i) => {
      // The second one half a second behind and to the side.
      const far = p ? ((time - p.over - i * 5) / 10) * SPEED : 1e9;
      const near = p !== null && Math.abs(far) < 650 && this.env.uNight.value < 0.6;
      seen.visible = dark.visible = near;
      if (!near || !p) return;
      const [s, c] = [Math.sin(p.heading), Math.cos(p.heading)];
      const aside = i * 24;
      const [x, y] = [p.x + s * far + c * aside, p.y + c * far - s * aside];
      const ground = groundHeight(this.map, Math.min(Math.max(p.x, 0), this.map.width - 1), Math.min(Math.max(p.y, 0), this.map.height - 1));
      // Down in a shallow dive, up again behind the place.
      const up = 24 + Math.hypot(far, 40) * (far < 0 ? 0.14 : 0.2) + i * 5;
      const sway = Math.sin(time * 0.09 + i * 2) * 0.05;
      for (const m of [seen, dark]) {
        m.position.set(x, ground + up, -y);
        m.rotation.set(far < 0 ? -0.1 : 0.14, -p.heading, sway + (far > 60 ? Math.min((far - 60) / 500, 0.5) * (i ? -1 : 1) : 0));
        m.updateMatrixWorld();
      }
      // Lower than that and he would fly through the eye of the player. The shadow comes all the same.
      if (this.eye.position.y - (ground + up) < (this.eye.position.y - ground) * 0.36 + 3) seen.visible = false;
    });
  }
  /** For the leaves, which must know where shadows may fall. */
  casters(): { x: number; y: number; up: number; tall: number; reach: number }[] {
    return this.planes.filter((p) => p.dark.visible).map(({ dark }) => ({ x: dark.position.x, y: -dark.position.z, up: 20, tall: 26, reach: 8 }));
  }
}
