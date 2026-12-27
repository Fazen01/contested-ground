import * as THREE from 'three';
import type { BattleMap, MapScars, Quality, Vec2 } from '../../shared/index.ts';
import { SURFACES, clamp, createRng } from '../../shared/index.ts';
import { BIG, SMALL, felled } from '../buildings/torn.ts';
import { groundHeight, slice, solidParts, walk } from '../core/height.ts';
import type { Env } from '../core/light.ts';
import { litMaterial } from '../core/light.ts';
import { noise01 } from '../core/noise.ts';
import type { Shadows } from '../core/shadows.ts';
import { depthMaterial } from '../core/shadows.ts';
import { dustOf } from '../ground/paint.ts';
import { buildBare, canBeBare } from './bare.ts';
import type { Plant } from './crowns.ts';
import { LOOKS, buildCrown } from './crowns.ts';

/** Where the ground is: x, height, y. Crown: radius, half height, middle above ground. */
interface Placed {
  x: number; h: number; y: number; turn: number; rx: number; ry: number; rz: number; up: number; tone: number; warm: number;
  /** Which hedge it belongs to, and how far along. */
  line?: string; along?: number;
  /** The trunk of a tree, which only a big shell removes. */
  trunk?: boolean;
}
/** Room for boughs that shells throw about. */
const SPARE = 160;

const PLACE_GLSL = /* glsl */ `
in vec3 off;
in vec4 data;
in vec4 aAt;    // x, height, z, turn
in vec4 aBall;  // radius along x, half height, radius along z, middle above ground
in vec2 aTone;
uniform sampler2D uOpen;
uniform vec4 uOpenBox;
uniform float uCard;
vec3 place(out vec3 n, out float ao, float open) {
  float c = cos(aAt.w), s = sin(aAt.w);
  mat3 r = mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c);
  vec3 p;
  // Openings take away whole sprays, one here and one there, so that what is left still looks like leaves.
  float size = uCard * (0.42 + 0.145 * max(aBall.x, aBall.z)) * smoothstep(open - 0.1, open, data.y / 255.0 + 0.001);
  if (data.w < 0.5) p = position * aBall.xyz * (1.0 + open * 0.05) + vec3(0.0, aBall.w, 0.0) + off * size;
  else if (data.w < 1.5) p = vec3(position.x * aBall.x, position.y * aBall.w, position.z * aBall.z) + off * aBall.x;
  else if (data.w > 2.5) p = position * aBall.xyz + vec3(0.0, aBall.w, 0.0);
  else p = (position * vec3(1.0 - 0.62 * min(open, 1.0)) + off * (1.0 - 0.3 * min(open, 1.0))) * aBall.xyz + vec3(0.0, aBall.w, 0.0);
  n = r * normalize(normal / max(aBall.xyz, vec3(0.3)));
  ao = data.x / 255.0;
  return r * p;
}
/** A bare branch is a line. Gives how far this side of it lies from its middle, at least half a point of the picture, and in faint how much of that it really fills. */
vec3 widen(vec3 at, vec3 back, float point, float open, out float faint) {
  float c = cos(aAt.w), s = sin(aAt.w);
  vec3 way = mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c) * (off * aBall.xyz);
  float thick = length(off) * (0.5 * (aBall.x + aBall.z) * 0.62 + 1.5), rnd = data.y / 255.0;
  float half1 = max(thick, 0.55 * point);
  faint = thick / half1;
  // Too faint to be drawn at all: then some of them are drawn clearly and the others not.
  if (faint < 0.34) { half1 *= step(fract(rnd * 37.0), faint / 0.34); faint = 0.34; }
  // Near a man most of the twigs draw back.
  half1 *= step(open * 0.9, rnd);
  vec3 across = cross(way, back);
  return across / max(length(across), 1e-6) * half1 * uv.x;
}`;

const VERTEX = /* glsl */ `
${PLACE_GLSL}
out vec3 vW; out vec3 vN; out vec2 vUv; out vec4 vData;
flat out vec2 vTone; out float vFaint;
uniform vec2 uScreen;
void main() {
  vec3 n; float ao, open = 0.0;
  if (data.w < 0.5 || data.w > 1.5) {
    // Only what really stands between the camera and a man draws back: follow the line of sight down to the height of his chest.
    float c = cos(aAt.w), s = sin(aAt.w);
    vec3 mid = position * aBall.xyz + vec3(0.0, aBall.w, 0.0);
    mid = vec3(c * mid.x - s * mid.z, mid.y, s * mid.x + c * mid.z) + aAt.xyz;
    mid += (mid - cameraPosition) * max(mid.y - aAt.y - 0.8, 0.0) / max(cameraPosition.y - mid.y, 1.0);
    open = min(texture(uOpen, (mid.xz - uOpenBox.xy) * uOpenBox.zw).r * 1.4, 1.1);
    // Where the middle of a crown is open, the last leaves around it thin out as well: no single spray hangs in the air.
    vec3 core = aAt.xyz + vec3(0.0, aBall.w, 0.0);
    core += (core - cameraPosition) * max(aBall.w - 0.8, 0.0) / max(cameraPosition.y - core.y, 1.0);
    open = max(open, texture(uOpen, (core.xz - uOpenBox.xy) * uOpenBox.zw).r * 0.55);
  }
  vec3 p = place(n, ao, open);
  // Wind: the whole crown leans, single branches answer in their own time.
  float flex = data.z / 255.0, rnd = data.y / 255.0;
  float gust = 0.55 + 0.45 * sin(uTime * 0.7 + aAt.x * 0.045 + aAt.z * 0.03);
  float beat = sin(uTime * (1.5 + rnd) + aAt.x * 1.3 + rnd * 17.0);
  p.xz += uWind * flex * gust * (0.018 + 0.016 * beat) * min(aBall.y, 3.0);
  p.y += flex * gust * sin(uTime * 2.3 + rnd * 40.0) * 0.012;
  vW = p + aAt.xyz; vN = n; vUv = uv; vTone = aTone; vFaint = 1.0;
  if (data.w > 2.5) {
    vec3 eye = cameraPosition - vW;
    vW += widen(vW, eye, 2.0 * length(eye) / (projectionMatrix[1][1] * uScreen.y), open, vFaint);
    vUv = vec2(0.87, 0.4 + rnd * 0.2);
  }
  vData = vec4(ao, rnd, data.w, clamp(p.y / max(aBall.w + aBall.y, 0.1), 0.0, 1.0));
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;

const FRAGMENT = /* glsl */ `
in vec3 vW; in vec3 vN; in vec2 vUv; in vec4 vData;
flat in vec2 vTone; in float vFaint;
uniform sampler2D uLeaves;
uniform vec3 uDark, uLight;
uniform float uSnow, uBare, uRough, uDust, uPale;
layout(location = 0) out vec4 o;
void main() {
  vec4 t = texture(uLeaves, vUv, -0.4);
  bool wood = vData.z > 0.5, twig = vData.z > 2.5;
  // Keeps leaves crisp at every distance.
  float a = wood ? vFaint : clamp((t.a - 0.42) / max(fwidth(t.a), 0.08) + 0.5, 0.0, 1.0);
  if (twig && uRough > 0.5 && a < fract(52.9829189 * fract(dot(gl_FragCoord.xy + vData.y * 97.0, vec2(0.06711056, 0.00583715))))) discard;
  // Bare twigs are too thin for that: they stay airy, as thick as they are on average.
  if (!wood && uBare > 0.5) {
    a = clamp(t.a * 1.15 - 0.03, 0.0, 1.0);
    // Without edge smoothing (low detail) a point is there or not, more often the thicker the twigs are.
    if (uRough > 0.5 && a < fract(52.9829189 * fract(dot(gl_FragCoord.xy + vData.y * 97.0, vec2(0.06711056, 0.00583715))))) discard;
  }
  if (a < (uBare > 0.5 ? 0.06 : 0.3)) discard;
  vec3 dpx = dFdx(vW), dpy = dFdy(vW);
  vec2 dux = dFdx(vUv), duy = dFdy(vUv);
  float det = dux.x * duy.y - dux.y * duy.x;
  vec3 tu = (dpx * duy.y - dpy * dux.y) * sign(det), tv = (dpy * dux.x - dpx * duy.x) * sign(det);
  vec3 n = normalize(vN);
  // Round, however thin: always some of it looks at the sun.
  if (twig) n = normalize(n + uSunDir * 0.7);
  vec2 leaf = t.gb * 2.0 - 1.0;
  n = normalize(n + (tu / max(length(tu), 1e-5) * leaf.x + tv / max(length(tv), 1e-5) * leaf.y) * 0.62);
  float ao = vData.x;
  vec3 c;
  if (twig) c = mix(uDark, uLight, 0.25 + 0.6 * vData.y) * (1.0 + vTone.x * 0.2);
  else if (wood) {
    // Grey-brown bark in long ridges, moss and green dust on the side away from the sun and low down.
    float ridge = gnoise(vec2((vW.x + vW.z) * 9.0, vW.y * 1.6)) * 0.6 + gnoise(vec2((vW.x - vW.z) * 17.0, vW.y * 3.0 + 7.0)) * 0.4;
    c = mix(vec3(0.082, 0.062, 0.043), vec3(0.235, 0.192, 0.142), clamp(t.r * 0.7 + ridge * 0.45 + 0.12, 0.0, 1.0)) * (0.75 + vData.y * 0.5);
    c = mix(c, vec3(0.085, 0.10, 0.042), smoothstep(0.05, 0.5, gnoise(vW.xz * 2.3 + vW.y * 1.1) * 0.7 + n.z * -0.25 + 0.05) * 0.5 * (1.0 - uDust));
  }
  // The bark of birches: white, with black scars.
  if (wood && !twig && uPale > 0.5) c = mix(vec3(0.05), vec3(0.60, 0.58, 0.53), smoothstep(-0.25, 0.0, gnoise(vec2(vW.x + vW.z, vW.y * 5.0) * 1.7) + gnoise(vec2(vW.x - vW.z, vW.y * 3.0) * 6.0) * 0.4 + 0.12)) * (0.8 + 0.3 * t.r);
  else if (!wood || uBare > 0.5) {
    // Light and dark run through the crown in clouds, not from spray to spray, or each spray would look like one large leaf.
    float b = clamp(0.5 + (t.r - 0.46) * 2.1 + (vData.y - 0.5) * 0.10 + gnoise(vW.xz * 1.9 + vW.y * 1.3) * 0.20 + gnoise(vW.xz * 0.62 + vW.y * 0.5 + 20.0) * 0.12 - 0.02, 0.0, 1.0);
    c = mix(uDark, uLight, b * (0.45 + 0.55 * ao));
    c *= vec3(1.0 + vTone.y * 0.12, 1.0 + vTone.y * 0.02, 1.0 - vTone.y * 0.12) * (1.0 + vTone.x * 0.2);
    // Seen from the air a tree is darker and greyer than the meadow around it: half of what one looks at is the shade between its leaves.
    c = mix(dot(c, vec3(0.3, 0.6, 0.1)) * mix(vec3(1.0), vec3(1.35, 1.14, 0.86), uDust), c, 0.84 - uDust) * (uBare > 0.5 ? 1.0 : 0.76);
  }
  c *= 1.0 - uWet * 0.2;
  if (uSnow > 0.0) c = mix(c, vec3(0.78, 0.82, 0.88), smoothstep(0.35, 0.8, n.y + (t.r - 0.5) * 0.6) * uSnow * (twig ? 0.0 : wood ? 0.42 : uBare > 0.5 ? 0.12 : 0.55));
  // Only boughs throw shadows on each other. The shade of single sprays is in the picture of the leaves: with hard edges they would look like huge leaves.
  float sun = wood && !twig ? sunlitStill(vW, normalize(vN)) : sunlitStill(vW + uSunDir * 1.1, vec3(0.0));
  float d = dot(n, uSunDir);
  vec3 l = uSunCol * cloudShade(vW) * sun * (clamp(d * 0.85 + 0.15, 0.0, 1.0) * (0.12 + 0.88 * ao));
  // Light through the leaves.
  if (!wood && uBare < 0.5) l += uSunCol * vec3(0.85, 1.0, 0.35) * sun * clamp(-d + 0.15, 0.0, 1.0) * 0.26 * ao;
  // Light from the sky, brighter towards the sun. Among leaves it is filtered green.
  l += uSkyCol * (wood ? vec3(1.0) : mix(vec3(0.92, 1.03, 0.76), vec3(1.0), uBare)) * (n.y * 0.4 + 0.6 + dot(n.xz, uSunDir.xz) * uGlow * 1.25) * ao * (0.35 + 0.65 * ao) * 1.02 + uBounce * ao * 0.7;
  if (uFlares > 0.0) l += flareLight(vW, n, sun) * ao;
  o = vec4(develop(c * l, vW), a);
}`;

/** Twigs in winter, in the shade and in the light: willows yellow, birches nearly purple, apples red-brown. */
const BARK: Partial<Record<Plant, [[number, number, number], [number, number, number]]>> = {
  oak: [[48, 43, 37], [106, 95, 80]], elm: [[46, 40, 36], [98, 86, 76]], apple: [[48, 40, 36], [102, 88, 78]], birch: [[50, 41, 39], [96, 82, 77]],
  poplar: [[54, 48, 38], [122, 110, 88]], willow: [[62, 52, 36], [126, 109, 78]], bush: [[52, 43, 36], [106, 91, 76]],
};
const photo = (c: [number, number, number]) => new THREE.Vector3(...c.map((v) => (v / 255) ** 2.2));

/** All plants of one kind and shape. Each frame only those near the screen are handed to the graphics card. */
class Bed {
  readonly plant: Plant;
  items: Placed[] = [];
  /** Everything that grew here before the first shot. */
  readonly all: Placed[];
  /** The same, as it is now. */
  readonly now: (Placed | null)[];
  private seen: Drawn[] = [];
  private shade: Drawn;
  constructor(plant: Plant, variant: number, bare: boolean, material: THREE.Material, dark: THREE.Material, scene: THREE.Scene, shadeScene: THREE.Scene, items: Placed[], fine: number) {
    this.plant = plant;
    this.items = this.all = items;
    this.now = items.slice();
    const room = items.length + (plant === 'bramble' ? SPARE : 0);
    // As close as the player can go, close, normal, zoomed out, whole map.
    const thin = (bare || plant === 'deadTree') && canBeBare(plant);
    const shapes = thin ? ([0, 2, 2, 3, 4] as const).map((d) => buildBare(plant, variant, d)) : [buildCrown(plant, variant, 0, bare, Math.max(fine, 2.2)), buildCrown(plant, variant, 0, bare, fine), ...([0, 1, 2] as const).map((d) => buildCrown(plant, variant, d, bare))];
    this.seen = shapes.map((g) => new Drawn(g, room, material, scene));
    this.shade = new Drawn(shapes[thin ? 2 : 3]!, room, dark, shadeScene);
  }
  show(level: number, box: Box, pad: number): void {
    this.seen.forEach((d, i) => (i === level ? d.fill(this.items, box, pad) : d.clear()));
  }
  shadow(box: Box): void {
    this.shade.fill(this.items, box, 6);
  }
}
class Drawn {
  private mesh: THREE.Mesh;
  private geometry = new THREE.InstancedBufferGeometry();
  private at: THREE.InstancedBufferAttribute;
  private ball: THREE.InstancedBufferAttribute;
  private tone: THREE.InstancedBufferAttribute;
  constructor(shape: THREE.BufferGeometry, max: number, material: THREE.Material, scene: THREE.Scene) {
    this.geometry.index = shape.index;
    for (const name of Object.keys(shape.attributes)) this.geometry.setAttribute(name, shape.getAttribute(name));
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.ball = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.tone = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
    for (const a of [this.at, this.ball, this.tone]) a.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('aAt', this.at);
    this.geometry.setAttribute('aBall', this.ball);
    this.geometry.setAttribute('aTone', this.tone);
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.matrixAutoUpdate = false;
    scene.add(this.mesh);
  }
  clear(): void {
    this.mesh.visible = false;
  }
  fill(items: Placed[], box: Box, pad: number): void {
    let n = 0;
    for (const p of items) {
      const r = Math.max(p.rx, p.rz) + pad + p.up * 0.35;
      if (p.x + r < box.x0 || p.x - r > box.x1 || p.y + r < box.y0 || p.y - r > box.y1) continue;
      this.at.setXYZW(n, p.x, p.h, -p.y, p.turn);
      this.ball.setXYZW(n, p.rx, p.ry, p.rz, p.up);
      this.tone.setXY(n, p.tone, p.warm);
      n++;
    }
    this.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    for (const [a, size] of [[this.at, 4], [this.ball, 4], [this.tone, 2]] as const) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * size);
      a.needsUpdate = true;
    }
  }
}
export interface Box { x0: number; y0: number; x1: number; y1: number }

/** A place that must stay visible. reach: metres around it, 2.2 for a man. */
export interface Spot extends Vec2 { reach?: number }

/** Something that moves and throws a shadow. up: metres of air below it, tall: its height, reach: half its size. */
export interface Caster extends Vec2 { up: number; tall: number; reach: number }

/** Leaves draw back above these spots, so that men and vehicles below stay visible. The picture covers what the camera sees. */
class Openings {
  readonly texture: THREE.DataTexture;
  readonly box = new THREE.Vector4(0, 0, 1, 1);
  private readonly n = 288;
  private data = new Uint8Array(this.n * this.n * 4);
  private goal = new Float32Array(this.n * this.n);
  private now = new Float32Array(this.n * this.n);
  private spare = new Float32Array(this.n * this.n);
  /** 1 where a tree or bush throws its shade straight down, on a grid of 2 m. */
  private leafy: Uint8Array;
  private lw: number;
  private lh: number;
  /** Metres per cell, and the first cell of the picture counted from the corner of the map. */
  private cell = 0;
  private x0 = 0;
  private y0 = 0;
  constructor(map: BattleMap) {
    this.lw = Math.ceil(map.width / 2);
    this.lh = Math.ceil(map.height / 2);
    this.leafy = new Uint8Array(this.lw * this.lh);
    this.texture = new THREE.DataTexture(this.data, this.n, this.n, THREE.RGBAFormat);
    this.texture.minFilter = this.texture.magFilter = THREE.LinearFilter;
  }
  clear(): void { this.leafy.fill(0); this.stale = true; }
  grow(x: number, y: number, r: number): void {
    for (let j = Math.max(0, Math.floor((y - r) / 2)); j <= Math.min(this.lh - 1, (y + r) / 2); j++) {
      for (let i = Math.max(0, Math.floor((x - r) / 2)); i <= Math.min(this.lw - 1, (x + r) / 2); i++) {
        if (Math.hypot(i * 2 + 1 - x, j * 2 + 1 - y) < r + 0.8) this.leafy[j * this.lw + i] = 1;
      }
    }
  }
  /** Follows the camera in whole cells, so that openings that are half done stay where they are. */
  private follow(view: Box): boolean {
    const n = this.n;
    const need = Math.max(view.x1 - view.x0, view.y1 - view.y0) + 16;
    const cell = [0.4, 0.6, 0.9, 1.4, 2.1, 3.2].find((c) => c * n >= need) ?? 5;
    const x0 = Math.floor(((view.x0 + view.x1) / 2) / cell - n / 2);
    const y0 = Math.floor(((view.y0 + view.y1) / 2) / cell - n / 2);
    if (cell === this.cell && x0 === this.x0 && y0 === this.y0) return false;
    const same = cell === this.cell;
    if (same) {
      const [dx, dy] = [x0 - this.x0, y0 - this.y0];
      this.spare.fill(0);
      for (let j = Math.max(0, -dy); j < Math.min(n, n - dy); j++) {
        const from = (j + dy) * n + Math.max(0, dx);
        const count = n - Math.abs(dx);
        if (count > 0) this.spare.set(this.now.subarray(from, from + count), j * n + Math.max(0, -dx));
      }
      [this.now, this.spare] = [this.spare, this.now];
    }
    Object.assign(this, { cell, x0, y0 });
    this.box.set(x0 * cell, -(y0 + n) * cell, 1 / (n * cell), 1 / (n * cell));
    return !same;
  }
  /** Rows in which something is open, opens or closes. All others are left alone. */
  private busy = new Uint8Array(this.n);
  /** Cells that were marked for moving shadows last time. */
  private marked = new Int32Array(4096);
  private marks = 0;
  /** The tree cell below each column of the picture. */
  private below = new Int32Array(this.n);
  private lastSpots = NaN;
  /** much: 1 = open all the way, 0 = closed. From far away an opening would only look like a trench. */
  update(spots: Spot[], casters: Caster[], sun: THREE.Vector3, view: Box, dt: number, much: number): void {
    const [ox, oy, oc] = [this.x0, this.y0, this.cell];
    const jump = this.follow(view);
    const { n, cell: c, x0, y0, goal, now, data, busy, below, leafy } = this;
    const shifted = jump || this.stale || ox !== x0 || oy !== y0 || oc !== c;
    this.stale = false;
    // Nobody has moved and everything has come to rest: the picture is still right.
    let sum = much * 7.13 + sun.x * 311 + sun.z * 173 + spots.length * 0.61 + casters.length * 0.37;
    for (let i = 0; i < spots.length; i++) sum = sum * 0.9973 + spots[i]!.x * (i + 1.3) + spots[i]!.y * (i * 0.7 + 2.1);
    for (let i = 0; i < casters.length; i++) sum = sum * 0.9971 + casters[i]!.x * (i + 1.7) + casters[i]!.y * (i * 0.9 + 1.1) + casters[i]!.up * 3.3 + casters[i]!.tall;
    const still = sum === this.lastSpots && !shifted;
    this.lastSpots = sum;
    if (still && this.rested) return;
    for (let y = 0; y < n; y++) if (busy[y] || shifted) goal.fill(0, y * n, y * n + n);
    if (much > 0) for (const s of spots) {
      const r = (s.reach ?? 2.2) + c * 0.3;
      const [xa, xb] = [Math.max(0, Math.floor((s.x - r) / c) - x0), Math.min(n - 1, (s.x + r) / c - x0)];
      for (let y = Math.max(0, Math.floor((s.y - r) / c) - y0); y <= Math.min(n - 1, (s.y + r) / c - y0); y++) {
        const dy = (y + y0 + 0.5) * c - s.y;
        if (xa <= xb) busy[y] = 1;
        for (let x = xa; x <= xb; x++) {
          const dx = (x + x0 + 0.5) * c - s.x;
          const v = Math.min(1, r - Math.sqrt(dx * dx + dy * dy)) * much;
          const i = y * n + x;
          if (v > goal[i]!) goal[i] = v;
        }
      }
    }
    const k = dt > 0 && !jump ? Math.min(1, dt * 3) : 1;
    // Marks of shadows that have moved on.
    if (!shifted) for (let i = 0; i < this.marks; i++) data[this.marked[i]!] = 255;
    for (let x = 0; x < n; x++) below[x] = clamp(Math.floor(((x + x0 + 0.5) * c) / 2), 0, this.lw - 1);
    let resting = true;
    for (let y = 0; y < n; y++) {
      if (!shifted && !busy[y]) continue;
      const row = clamp(Math.floor(((y + y0 + 0.5) * c) / 2), 0, this.lh - 1) * this.lw;
      let open = 0;
      // Rows of the picture run from north to south.
      for (let x = 0, i = y * n, o = (n - 1 - y) * n * 4; x < n; x++, i++, o += 4) {
        const g = goal[i]!, w = now[i]!;
        // At rest, and written long ago.
        if (g === w && !shifted) { if (w > 0) open = 1; continue; }
        let v = w;
        if (g !== w) {
          v = w + (g - w) * k;
          // Less than the picture can show.
          if (Math.abs(g - v) < 0.0008) v = g; else resting = false;
          now[i] = v;
        }
        if (v > 0 || g > 0) open = 1;
        data[o] = v * 255;
        data[o + 2] = 255;
        data[o + 1] = v > 0.004 ? leafy[row + below[x]!]! * v * 255 : 0;
      }
      busy[y] = open;
    }
    this.rested = resting;
    // Where shadows of men and vehicles may fall: along a line away from the sun, longer when the ground drops away.
    const low = Math.max(sun.y, 0.2), sx = -sun.x / low, sy = sun.z / low;
    this.marks = 0;
    for (const s of casters) {
      const a = s.up * 0.8, b = (s.up + s.tall) * 1.3, r = s.reach + c * 1.5;
      const ax = s.x + sx * a, ay = s.y + sy * a, bx = s.x + sx * b, by = s.y + sy * b, dx = bx - ax, dy = by - ay;
      const long = Math.max(dx * dx + dy * dy, 1e-6);
      const xa = Math.max(0, Math.floor((Math.min(ax, bx) - r) / c) - x0), xb = Math.min(n - 1, (Math.max(ax, bx) + r) / c - x0);
      for (let y = Math.max(0, Math.floor((Math.min(ay, by) - r) / c) - y0); y <= Math.min(n - 1, (Math.max(ay, by) + r) / c - y0); y++) {
        const py = (y + y0 + 0.5) * c - ay;
        for (let x = xa; x <= xb; x++) {
          const px = (x + x0 + 0.5) * c - ax;
          const t = clamp((px * dx + py * dy) / long, 0, 1), ex = px - dx * t, ey = py - dy * t;
          if (ex * ex + ey * ey >= r * r) continue;
          const o = ((n - 1 - y) * n + x) * 4 + 2;
          if (data[o] === 0) continue;
          data[o] = 0;
          if (this.marks === this.marked.length) { const more = new Int32Array(this.marks * 2); more.set(this.marked); this.marked = more; }
          this.marked[this.marks++] = o;
        }
      }
    }
    this.texture.needsUpdate = true;
  }
  private rested = false;
  /** Every row has to be written again. */
  private stale = true;
}

export class Plants {
  private beds: Bed[] = [];
  private openings: Openings;
  private map: BattleMap;
  private lastView = '';
  private shadows: Shadows;
  private sun: THREE.Vector3;
  private coarser: number;
  constructor(map: BattleMap, env: Env, scene: THREE.Scene, shadows: Shadows, leaves: THREE.Texture, fine = 1.3, quality: Quality = 'high') {
    // The normal view (7 cm for each pixel) gets the second finest crowns on high, and the lighter ones on medium.
    this.coarser = { low: 1.8, medium: 1, high: 0.75 }[quality];
    this.map = map;
    this.shadows = shadows;
    this.openings = new Openings(map);
    this.sun = env.uSunDir.value;
    const winter = map.season === 'winter' || map.season === 'thaw';
    const lists = new Map<string, Placed[]>();
    const rng = createRng(map.seed).fork('plants');
    const add = (plant: Plant, p: Omit<Placed, 'turn' | 'tone' | 'warm' | 'h'> & { turn?: number; h?: number; warm?: number }, variants = 3) => {
      const key = `${plant}:${rng.int(0, variants - 1)}`;
      const list = lists.get(key) ?? [];
      lists.set(key, list);
      list.push({
        ...p, h: p.h ?? groundHeight(map, p.x, p.y), turn: p.turn ?? rng.range(0, 6.283),
        tone: rng.range(-1, 1) * 0.6 + (noise01(p.x / 40, p.y / 40, 3) - 0.5), warm: p.warm ?? rng.range(-0.8, 1),
      });
    };
    for (const t of map.trees) {
      const tall = t.kind === 'poplar' ? t.height * 0.45 : t.kind === 'pine' || t.kind === 'birch' ? Math.min(t.height * 0.42, t.crown * 1.7) : Math.min(t.height * 0.42, t.crown * 0.85);
      const at = { x: t.at.x, y: t.at.y };
      if (t.kind === 'stump') add('stump', { ...at, rx: t.crown, rz: t.crown, ry: 0.1, up: Math.max(0.35, t.height), trunk: true });
      else {
        // No two trees of an orchard are alike, even if they were planted on the same day.
        const own = t.kind === 'apple' ? rng.range(0.86, 1.14) : 1;
        add(t.kind, { ...at, rx: t.crown * own, rz: t.crown * own * rng.range(0.88, 1.12), ry: tall, up: t.kind === 'bush' ? tall * 0.7 : t.height - tall, trunk: true }, t.kind === 'apple' ? 5 : 3);
      }
    }
    for (const line of map.lines) {
      if (line.kind !== 'bocage' && line.kind !== 'hedge') continue;
      const wild = line.kind === 'bocage';
      const bank = wild ? Math.min(1.5, line.height * 0.4) : 0;
      const step = wild ? 1.35 : 1.05;
      for (const part of solidParts(line)) {
        for (const p of walk(part.points, step)) {
          const along = part.from + p.along;
          const n = noise01(along / 7 + line.points[0]!.x, along / 23, 1);
          const high = (line.height - bank) * (wild ? 0.62 + n * 0.62 + rng.range(-0.14, 0.2) : 0.95 + rng.range(-0.07, 0.07));
          const wide = line.width * (wild ? 0.5 + n * 0.16 + rng.range(-0.06, 0.08) : 0.5);
          const side = wild ? rng.range(-0.2, 0.2) * line.width : 0;
          const x = p.x - p.dy * side;
          const y = p.y + p.dx * side;
          // The rotation turns the long side of the clump along the line.
          add('hedge', {
            x, y, h: groundHeight(map, x, y) + bank * 0.75, turn: -Math.atan2(p.dy, p.dx) + rng.range(-0.3, 0.3) + (rng.chance(0.5) ? Math.PI : 0),
            rx: step * rng.range(0.85, 1.15), rz: wide, ry: high * 0.5, up: high * 0.48, warm: (noise01(along / 11, line.points[0]!.y, 7) - 0.4) * 1.8 + rng.range(-0.4, 0.4), line: line.id, along,
          }, 4);
          if (wild && rng.chance(0.62)) {
            const s = rng.chance(0.5) ? 1 : -1;
            const d = line.width * 0.5 + rng.range(-0.1, 0.65);
            const bx = p.x - p.dy * d * s;
            const by = p.y + p.dx * d * s;
            add('bramble', { x: bx, y: by, rx: rng.range(0.6, 1.2), rz: rng.range(0.5, 0.8), ry: rng.range(0.35, 0.75), up: 0.3, line: line.id, along });
          }
        }
      }
    }
    this.scatter(map, add, winter);
    // The light needs to know the openings too: sun falls in where the leaves draw back.
    env.uOpen.value = this.openings.texture;
    env.uOpenBox.value = this.openings.box;
    const uniforms = { uDust: { value: dustOf(map) }, uLeaves: { value: leaves }, uRough: { value: quality === 'low' ? 1 : 0 }, uDots: { value: quality === 'low' ? 2048 : 4096 } };
    const materials = new Map<Plant, [THREE.Material, THREE.Material]>();
    for (const [key, items] of lists) {
      const [plant, variant] = key.split(':') as [Plant, string];
      const look = LOOKS[plant];
      const bare = winter && plant !== 'pine';
      if (!materials.has(plant)) {
        const own = {
          ...uniforms, uCard: { value: look.card }, uSnow: { value: map.season === 'winter' ? 1 : 0 }, uBare: { value: bare || plant === 'deadTree' ? 1 : 0 }, uPale: { value: plant === 'birch' ? 1 : 0 },
          uDark: { value: photo(bare ? BARK[plant]?.[0] ?? [44, 38, 32] : look.dark) }, uLight: { value: photo(bare ? BARK[plant]?.[1] ?? [98, 85, 69] : look.light) },
        };
        materials.set(plant, [
          litMaterial(env, { vertex: VERTEX, fragment: FRAGMENT, uniforms: own, side: THREE.DoubleSide, alphaToCoverage: true }),
          depthMaterial(
            `${PLACE_GLSL} out vec2 vUv; flat out float vWood; uniform float uDots;
            void main() {
              vec3 n; float ao; vec3 p = place(n, ao, 0.0) + aAt.xyz; vUv = uv; vWood = data.w;
              // In the picture of the shadows a line is one point wide as well, and of the thinnest ones only as many are drawn as make up their shade.
              if (data.w > 2.5) { float faint; p += widen(p, vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]), 2.0 / (projectionMatrix[0][0] * uDots), 0.0, faint); }
              gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
            }`,
            own, 'in vec2 vUv; flat in float vWood; uniform sampler2D uLeaves; uniform float uBare; void main() { if (vWood < 0.5 && texture(uLeaves, vUv).a < (uBare > 0.5 ? 0.15 + 0.8 * fract(sin(dot(gl_FragCoord.xy, vec2(127.1, 311.7))) * 43758.5453) : 0.45)) discard; }'),
        ]);
      }
      const [material, dark] = materials.get(plant)!;
      this.beds.push(new Bed(plant, Number(variant), bare, material, dark, scene, shadows.still, items, fine));
    }
    this.shade();
    shadows.onStill.push((box) => {
      for (const b of this.beds) b.shadow(box);
    });
  }

  private gapped = 0;
  private holed = 0;
  /** What the war has done: no leaves above an opened hedge or in a big hole, thin ones beside a smaller one. True when something has changed. */
  hurt(scars: MapScars): boolean {
    if (scars.gaps.length === this.gapped && scars.craters.length === this.holed) return false;
    const [fresh, torn] = [scars.craters.slice(this.holed), new Set(scars.gaps.slice(this.gapped).map((g) => g.lineId))];
    this.gapped = scars.gaps.length;
    this.holed = scars.craters.length;
    const gaps = new Map<string, { from: number; to: number }[]>();
    for (const g of scars.gaps) (gaps.get(g.lineId) ?? gaps.set(g.lineId, []).get(g.lineId)!).push(g);
    // Craters by squares of 8 m.
    const grid = new Map<number, MapScars['craters']>();
    const square = (x: number, y: number) => Math.floor(x / 8) * 4096 + Math.floor(y / 8);
    for (const c of scars.craters) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const k = square(c.at.x + i * 8, c.at.y + j * 8);
      (grid.get(k) ?? grid.set(k, []).get(k)!).push(c);
    }
    const after = (p: Placed): Placed | null => {
      const open = p.line === undefined ? undefined : gaps.get(p.line);
      if (open?.some((g) => p.along! > g.from - 0.25 && p.along! < g.to + 0.25)) return null;
      let left = 1;
      let [mx, my] = [0, 0];
      // The leaves at the ends of a gap are torn as well.
      for (const g of open ?? []) { const d = Math.max(g.from - p.along!, p.along! - g.to); if (d < 1.7) left *= 0.62 + d * 0.18; }
      for (const c of grid.get(square(p.x, p.y)) ?? []) {
        const d = Math.hypot(c.at.x - p.x, c.at.y - p.y);
        if (p.trunk) { if (c.radius >= BIG && d < c.radius * 0.95) return null; continue; }
        // Nothing small grows in a hole that has just been dug.
        if (p.line === undefined) { if (d < c.radius * 1.05) return null; continue; }
        const reach = c.radius * 1.5 + 0.9;
        if (c.radius < SMALL || d > reach) continue;
        const k = 1 - d / reach;
        left *= 1 - 0.42 * k;
        mx += ((p.x - c.at.x) / (d || 1)) * k * 0.35;
        my += ((p.y - c.at.y) / (d || 1)) * k * 0.35;
      }
      left = Math.max(left, 0.5);
      return left === 1 ? p : { ...p, x: p.x + mx, y: p.y + my, rx: p.rx * (0.4 + 0.6 * left), rz: p.rz * left, ry: p.ry * (0.35 + 0.65 * left), up: p.up * (0.45 + 0.55 * left), warm: p.warm + (1 - left) * 1.2, tone: p.tone - (1 - left) * 0.5 };
    };
    // Only what stands near something new can have changed.
    let [changed, fell] = [false, false];
    for (const b of this.beds) for (let i = 0; i < b.all.length; i++) {
      const p = b.all[i]!;
      if (!(p.line !== undefined && torn.has(p.line)) && !fresh.some((c) => Math.abs(c.at.x - p.x) < 7 && Math.abs(c.at.y - p.y) < 7)) continue;
      const now = after(p);
      if (now === b.now[i]) continue;
      if (!now && b.now[i]) fell = true;
      b.now[i] = now;
      changed = true;
      this.shadows.touch(p.x, p.y, 10);
    }
    if (!changed) return false;
    for (const b of this.beds) b.items = b.now.filter((p) => p !== null);
    this.throwAbout(scars);
    if (fell) this.shade();
    this.lastView = '';
    return true;
  }
  /** Where leaves hang over the ground. */
  private shade(): void {
    this.openings.clear();
    for (const b of this.beds) if (!/^(weed|reed|bramble|stump)$/.test(b.plant)) for (const i of b.items) this.openings.grow(i.x, i.y, Math.max(i.rx, i.rz));
  }
  /** Boughs with their leaves still on, flat on the ground beside an opened hedge and along a fallen tree. */
  private throwAbout(scars: MapScars): void {
    const beds = this.beds.filter((b) => b.plant === 'bramble');
    if (!beds.length) return;
    const own = new Map(beds.map((b) => [b, b.items.slice()]));
    const lines = new Map(this.map.lines.map((l) => [l.id, l]));
    let n = 0;
    const big = scars.craters.filter((c) => c.radius >= BIG);
    const lay = (x: number, y: number, r: number, rng: ReturnType<typeof createRng>) => {
      // Not in the water of the hole, but on its rim.
      const c = big.find((q) => Math.hypot(q.at.x - x, q.at.y - y) < q.radius * 0.95);
      if (c) { const [a, d] = [Math.atan2(y - c.at.y, x - c.at.x), c.radius * rng.range(1, 1.45)]; [x, y] = [c.at.x + Math.cos(a) * d, c.at.y + Math.sin(a) * d]; }
      const bed = beds[n++ % beds.length]!;
      const list = own.get(bed)!;
      if (list.length >= bed.all.length + SPARE) return;
      list.push({ x, y, h: groundHeight(this.map, x, y), turn: rng.range(0, 6.283), rx: r * rng.range(0.9, 1.5), rz: r * rng.range(0.5, 0.8), ry: r * 0.32, up: 0.08, tone: rng.range(-0.7, 0.1), warm: rng.range(0.2, 1.4) });
    };
    for (const g of scars.gaps) {
      const line = lines.get(g.lineId);
      if (!line || line.kind !== 'bocage' && line.kind !== 'hedge') continue;
      const rng = createRng(this.map.seed).fork(`thrown ${g.lineId} ${Math.round(g.from * 2)}`);
      for (const p of walk(slice(line.points, g.from, g.to), 1.5)) for (const side of [-1, 1]) if (rng.chance(0.7)) {
        const d = side * (line.width * 0.5 + 0.5 + 2.6 * rng.next() ** 1.4);
        lay(p.x - p.dy * d + rng.range(-0.7, 0.7), p.y + p.dx * d + rng.range(-0.7, 0.7), rng.range(0.28, 0.7), rng);
      }
    }
    for (const { tree, crater } of felled(this.map, scars)) {
      if (tree.kind === 'stump' || tree.kind === 'deadTree') continue;
      const rng = createRng(this.map.seed).fork(`boughs ${tree.at.x.toFixed(1)}`);
      const a = Math.atan2(tree.at.y - crater.at.y, tree.at.x - crater.at.x);
      const long = tree.kind === 'bush' ? 1.5 : Math.min(tree.height * 0.7, 9);
      for (let k = 0; k < (tree.kind === 'bush' ? 2 : 9); k++) { const [t, s] = [crater.radius * 0.8 + long * rng.range(0.4, 1.05), rng.range(-1, 1) * long * 0.22]; lay(crater.at.x + Math.cos(a) * t - Math.sin(a) * s, crater.at.y + Math.sin(a) * t + Math.cos(a) * s, rng.range(0.6, 1.2), rng); }
    }
    for (const [bed, items] of own) bed.items = items;
  }

  /** Nettles, ferns and rough tufts in long grass, ditches and forgotten corners. */
  private scatter(map: BattleMap, add: (plant: Plant, p: { x: number; y: number; rx: number; rz: number; ry: number; up: number; h?: number; warm?: number }, variants?: number) => void, winter: boolean): void {
    const rng = createRng(map.seed).fork('scatter');
    const chance: Record<string, number> = { tallGrass: 0.02, forestFloor: 0.05, marsh: 0.08, orchardFloor: 0.003, grass: 0.0022, rubble: 0.012 };
    const odds = SURFACES.map((s) => (chance[s] ?? 0) * (winter ? 0.3 : 1));
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const p = odds[map.surface[y * map.width + x]!]!;
        if (p <= 0 || !rng.chance(p * 5.5 * noise01(x / 11, y / 11, 5) ** 3)) continue;
        // Many small ones and a few large.
        const r = 0.13 + 0.52 * rng.next() ** 2.4;
        // Thistles grey, ragwort yellowish, docks with their seeds red-brown: neighbours are mostly of one kind.
        const kind = noise01(x / 17, y / 17, 6) + rng.range(-0.16, 0.16);
        add('weed', { x: x + rng.next(), y: y + rng.next(), rx: r, rz: r * rng.range(0.7, 1), ry: r * rng.range(0.5, 0.9), up: 0.2, warm: kind < 0.42 ? rng.range(-0.5, 0.4) : kind < 0.58 ? rng.range(0.3, 1.4) : rng.range(2, 4) }, 3);
      }
    }
    // Nettles, docks and willow-herb lean over every ditch.
    for (const line of map.lines) {
      if (line.kind !== 'ditch') continue;
      for (const part of solidParts(line)) for (const p of walk(part.points, 0.6)) for (const side of [-1, 1]) {
        const group = noise01((part.from + p.along) / 3.6 + line.points[0]!.y, side * 5 + line.points[0]!.x, 10);
        if (!rng.chance((group - 0.42) * (winter ? 0.6 : 1.7))) continue;
        const d = line.width * 0.5 * rng.range(0.5, 1.25) * side;
        const r = rng.range(0.22, 0.6);
        add('weed', { x: p.x - p.dy * d, y: p.y + p.dx * d, rx: r, rz: r * rng.range(0.7, 1), ry: r * rng.range(0.6, 1), up: 0.12 }, 3);
      }
    }
    // Rushes stand in groups along brooks, and hang over the water.
    for (const line of map.lines) {
      if (line.kind !== 'stream') continue;
      for (const part of solidParts(line)) for (const p of walk(part.points, 0.5)) for (const side of [-1, 1]) {
        const group = noise01((part.from + p.along) / 4.5 + line.points[0]!.x, side * 7 + line.points[0]!.y, 9);
        if (!rng.chance((group - 0.38) * (winter ? 0.8 : 1.7))) continue;
        const d = line.width * 0.5 * rng.range(0.72, 1.12) * side;
        const r = rng.range(0.22, 0.55);
        const x = p.x - p.dy * d;
        const y = p.y + p.dx * d;
        add('reed', { x, y, h: groundHeight(map, x, y) - 0.25, rx: r, rz: r * rng.range(0.7, 1), ry: r * rng.range(0.8, 1.3), up: 0.3 }, 3);
      }
    }
    // And in broken rows along rivers and ponds, but not at quays and bridges.
    const wet = new Set(['shallowWater', 'deepWater'].map((n) => SURFACES.indexOf(n as (typeof SURFACES)[number])));
    const green = new Set(['grass', 'tallGrass', 'marsh', 'mud', 'forestFloor', 'orchardFloor'].map((n) => SURFACES.indexOf(n as (typeof SURFACES)[number])));
    for (let y = 1; y < map.height - 1; y++) for (let x = 1; x < map.width - 1; x++) {
      if (!wet.has(map.surface[y * map.width + x]!)) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (!green.has(map.surface[(y + dy) * map.width + x + dx]!)) continue;
        const group = noise01(x / 6.5, y / 6.5, 14) + noise01(x / 2.1, y / 2.1, 15) * 0.35;
        for (let i = 0; i < 5; i++) {
          if (!rng.chance((group - 0.6) * (winter ? 0.8 : 2.4))) continue;
          const at = { x: x + 0.5 + dx * rng.range(-0.5, 0.75) + dy * rng.range(-0.5, 0.5), y: y + 0.5 + dy * rng.range(-0.5, 0.75) + dx * rng.range(-0.5, 0.5) };
          const r = rng.range(0.35, 0.85);
          add('reed', { ...at, h: groundHeight(map, at.x, at.y) - 0.1, rx: r, rz: r * rng.range(0.7, 1), ry: r * rng.range(0.9, 1.4), up: 0.35 }, 3);
        }
      }
    }
  }

  update(box: Box, metresPerPixel: number, men: Spot[], casters: Caster[], dt: number): void {
    this.openings.update(men, casters, this.sun, box, dt, clamp((0.2 - metresPerPixel) / 0.085, 0, 1));
    const m = metresPerPixel * this.coarser;
    const level = m < 0.044 ? 0 : m < 0.060 ? 1 : m < 0.070 ? 2 : m < 0.26 ? 3 : 4;
    const key = [box.x0, box.y0, box.x1, box.y1].map((v) => v.toFixed(2)).join() + level;
    if (key === this.lastView) return;
    this.lastView = key;
    for (const b of this.beds) {
      if ((b.plant === 'weed' || b.plant === 'reed') && level === 4) b.show(4, { x0: 1e9, x1: 1e9, y0: 1e9, y1: 1e9 }, 0);
      else b.show(level, box, 2);
    }
  }
}
