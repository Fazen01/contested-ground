import * as THREE from 'three';
import type { BattleMap, SideView, TeamView, Vec2, VehicleView } from '../../shared/index.ts';
import { clamp } from '../../shared/index.ts';
import { groundHeight } from '../core/height.ts';
import type { Env } from '../core/light.ts';
import { litMaterial } from '../core/light.ts';
import { hash01 } from '../core/noise.ts';
import type { Shadows } from '../core/shadows.ts';
import { depthMaterial } from '../core/shadows.ts';
import type { Mark } from '../ground/bake.ts';
import { withBranches, withLid } from './foliage.ts';
import type { Model, V3 } from '../men/model.ts';
import { loadModels } from '../men/model.ts';
import type { Box } from '../plants/plants.ts';

/** What art/vehicles/vehicles.py says about each vehicle. */
/** What a man of the crew holds on to: height above his feet, how far in front of him, half the distance between his hands. loose: one of them may hang down. */
export interface Hands { high: number; far: number; wide: number; loose?: boolean }
/** Where a man of the crew can be seen: his feet, the way he looks, and whether he only ducks when he is shot at, because there is nothing to climb into. */
export interface Post { at: V3; heading: number; hands: Hands | null; open: boolean }
/** Half-tracks: the commander stands at the machine gun. */
const GUNS_ON_TOP = new Set(['halftrack', 'sdkfz251']);
/** The rest of the crew, where no roof hides them: x to the right, forwards, height of the feet. */
const CREW: Record<string, { role: string; at: V3; turret: boolean; hands: Hands | null }[]> = {
  m10: [{ role: 'gunner', at: [-0.46, 0.22, 0.76], turret: true, hands: { high: 1.16, far: 0.34, wide: 0.13 } }, { role: 'loader', at: [-0.42, -0.72, 0.96], turret: true, hands: null }],
  su76: [{ role: 'gunner', at: [-0.46, -0.12, 0.52], turret: false, hands: { high: 1.12, far: 0.32, wide: 0.12 } }, { role: 'loader', at: [0.52, -0.95, 0.74], turret: false, hands: null }],
  halftrack: [{ role: 'driver', at: [-0.52, 0.70, 0.50], turret: false, hands: { high: 1.03, far: 0.36, wide: 0.17 } }],
};
interface Body { pivot: V3; turret: boolean; muzzle: V3; length: number; width: number; gauge?: number; belt?: number; hatch?: V3; gun?: boolean; axis?: boolean; wheels?: boolean; /** Zimmerit, the ridged paste against magnetic mines. */ paste?: boolean; cast?: boolean; /** Soviet green. */ red?: boolean; /** Wheels: how far forward and up in Blender's axes, and radius. */ axles?: V3[]; /** Metres from one track link to the next. */ step?: number }

const VERTEX = /* glsl */ `
in vec2 aPart; in vec4 aPaint;
in vec4 aAt;    // x, height, z, heading
in vec4 aPose;  // turret (from the hull), kick of the gun, pitch, roll
in vec4 aState; // burnt, chance, German (+ 2 when the hatch is shut), gun turned down
in vec2 aRoll;  // metres that the left and the right side have rolled
uniform vec3 uPivot, uPalette[16], uAxle[24];
uniform float uStep, uGreen;
out vec3 vW; out vec3 vN; out vec3 vC; out vec3 vP; out vec3 vM; out vec4 vKind; out float vEdge; flat out vec4 vState;
mat3 turnY(float a) { float c = cos(a), s = -sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
void main() {
  int part = int(aPart.x + 0.5);
  vec3 p = position, n = normal, still = position;
  // Branches: each vehicle has its own, a few or many. Fire leaves none.
  bool lid = aPart.y > 4.5 && aPart.y < 5.5;
  if (lid && aState.z < 1.5) p = vec3(0.0, -1.0, 0.0);
  bool leaf = aPart.y > 13.5 && aPart.y < 14.5;
  if (leaf && (aState.x > 0.2 || fract(aPaint.a * 7.3 + aState.y * 13.1) > uGreen * (0.45 + 0.75 * fract(aState.y * 5.7)))) p = vec3(0.0, -1.0, 0.0);
  if (part >= 70) {
    // Wheels turn. x of the axle = forward, y = up, z = radius.
    vec3 ax = uAxle[part - 70];
    float a = (p.x < 0.0 ? aRoll.x : aRoll.y) / ax.z, c = cos(a), s = sin(a);
    mat2 t = mat2(c, -s, s, c);
    vec2 mid = vec2(ax.y, -ax.x);
    p.yz = t * (p.yz - mid) + mid; n.yz = t * n.yz;
  } else if (part >= 3) {
    // Track links move on by up to one link, then the pattern repeats.
    float a = float(part - 3) * 0.0981748, roll = (p.x < 0.0 ? aRoll.x : aRoll.y) / uStep;
    p.yz += vec2(sin(a), -cos(a)) * (fract(roll + 0.5) - 0.5) * uStep;
    still = p;
  }
  if (part == 2) p.z += aPose.y;
  if (part == 1 || part == 2) {
    mat3 t = turnY(aPose.x);
    if (aState.w > 0.0 && part == 2) { float c = cos(aState.w), s = sin(aState.w); vec3 q = p - vec3(uPivot.x, p.y > 0.0 ? 2.0 : 0.0, uPivot.z); q = vec3(q.x, c * q.y + s * q.z, -s * q.y + c * q.z); p = q + vec3(uPivot.x, 2.0, uPivot.z); }
    p = t * (p - uPivot) + uPivot; n = t * n;
  }
  float cp = cos(aPose.z), sp = sin(aPose.z), cr = cos(aPose.w), sr = sin(aPose.w);
  mat3 tilt = mat3(1.0, 0.0, 0.0, 0.0, cp, sp, 0.0, -sp, cp) * mat3(cr, sr, 0.0, -sr, cr, 0.0, 0.0, 0.0, 1.0);
  mat3 r = turnY(aAt.w) * tilt;
  vW = r * p + aAt.xyz; vN = r * n; vP = still; vM = normal;
  int mat = int(aPart.y + 0.5);
  // No paste against magnetic mines on wheels.
  if (part >= 3 && mat == 8 || lid) mat = 13;
  vC = uPalette[mat] * aPaint.rgb * aPaint.rgb * 4.0;
  bool paint = mat == 8 || mat == 13;
  vKind = vec4(paint ? 1.0 : 0.0, mat == 9 || mat == 6 ? 1.0 : paint ? 0.45 : 0.0, leaf ? 0.85 : aPaint.a, float(mat));
  vState = vec4(aState.xy, mod(aState.z, 2.0), aState.w);
  // Edges of plates are painted a little brighter in the model. Here that means: rubbed.
  vEdge = paint ? smoothstep(1.12, 1.2, aPaint.r * aPaint.r * 4.0) : 0.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const FRAGMENT = /* glsl */ `
in vec3 vW; in vec3 vN; in vec3 vC; in vec3 vP; in vec3 vM; in vec4 vKind; in float vEdge; flat in vec4 vState;
uniform float uWinter, uDetail, uPaste, uCast;
layout(location = 0) out vec4 o;
void main() {
  vec3 n = normalize(vN), face = n;
  // Leaves are thin: both sides get the light from above.
  bool turned = !gl_FrontFacing && vKind.w < 13.5;
  if (turned) n = -n;
  vec3 c = vC;
  float seed = vState.y * 60.0, ao = vKind.z;
  int mat = int(vKind.w + 0.5);
  vec3 q = vP;
  // The plate itself, seen straight on: from above, from the side or from the front. Mixing the axes would draw every grain out along a slant.
  vec3 lie = abs(vM);
  vec2 s = lie.y > max(lie.x, lie.z) * 0.9 ? q.xz : lie.x > lie.z ? q.zy + 7.0 : q.xy + 19.0;
  float big = fbm(q.xz * 0.95 + q.y * 0.7 + seed, 3), fine = noise(s * 21.0);
  float px = max(length(fwidth(vP)), 1e-4), bump = 0.0, bare = 0.0, wall = smoothstep(0.92, 0.66, abs(vM.y));
  // Along the plate and up the plate.
  float along = abs(vM.x) > abs(vM.z) ? q.z : q.x, up = q.y / max(sqrt(1.0 - vM.y * vM.y), 0.3);
  if (vKind.x > 0.5) {
    if (vState.z > 0.5) {
      // Dark yellow with brown and green sprayed over it in the field.
      float green = smoothstep(0.0, 0.13, big + (fine - 0.5) * 0.05), brown = smoothstep(0.0, 0.13, fbm(q.zx * 0.9 + q.y + seed + 40.0, 3) + (fine - 0.5) * 0.05);
      c = mix(c, vec3(0.080, 0.098, 0.052), green * 0.9);
      c = mix(c, vec3(0.115, 0.062, 0.036), brown * (1.0 - green) * 0.88);
    }
    c *= 0.88 + 0.16 * fine + big * 0.12;
    if (uDetail > 0.5) {
      float grain = noise(s * 95.0), blot = noise(s * 6.0 + seed);
      float flake = 0.0;
      if (uPaste > 0.5 && mat == 8 && wall > 0.0) {
        // Rows of ridges drawn with a notched trowel by hand, field by field, and knocked off where the tank has scraped along something.
        float see = clamp(0.021 / px * 0.45 - 0.5, 0.0, 1.0) * wall;
        float hand = noise(vec2(along * 3.1, up * 4.0) + seed);
        vec2 cell = vec2(along / 0.115 + hand * 0.4, up / 0.021 + noise(vec2(along * 13.0, up * 5.0)) * 0.9);
        float ridge = abs(fract(cell.y) - 0.5) * 2.0, cut = smoothstep(0.0, 0.10, abs(fract(cell.x) - 0.5) * 2.0);
        flake = smoothstep(0.77, 0.80, noise(vec2(along * 2.1, up * 2.6) + seed * 1.7) * 0.82 + noise(vec2(along * 19.0, up * 19.0)) * 0.18) * (1.0 - vEdge);
        float body = ridge * mix(0.35, 1.0, cut) * (1.0 - flake);
        bump += body * 0.0042 * see - flake * 0.004;
        c *= mix(1.0, 0.66 + 0.42 * body, see);
        c = mix(c, vec3(0.16, 0.075, 0.045) * (0.7 + 0.6 * grain), flake * 0.8);
      }
      if (uCast > 0.5) bump += (noise(s * 60.0) * 0.6 + noise(s * 27.0 + 5.0) * 1.0) * 0.0012 * clamp(0.03 / px * 0.4, 0.0, 1.0);
      // Rain has washed dirt and rust down the plates.
      float streak = noise(vec2(along * 41.0, up * 1.7 + seed)) * noise(vec2(along * 11.0, up * 0.6));
      c = mix(c, c * vec3(0.66, 0.60, 0.52), smoothstep(0.38, 0.75, streak) * wall * 0.45);
      // Boots, branches and tools rub the edges to the metal, and chip the paint elsewhere.
      float chip = smoothstep(0.80, 0.86, grain * 0.5 + noise(s * 27.0) * 0.5 + (blot - 0.6) * 0.35);
      bare = clamp(max(smoothstep(0.86, 1.12, vEdge * 0.72 + grain * 0.22 + noise(s * 33.0 + 3.0) * 0.26 + (blot - 0.5) * 0.3), chip * 0.6), 0.0, 1.0) * (1.0 - flake);
      c = mix(c, mix(vec3(0.085, 0.082, 0.078), vec3(0.11, 0.064, 0.040), smoothstep(0.62, 0.9, fine)), bare * 0.85);
    } else c *= 0.9 + 0.2 * noise(vec2(q.x * 7.0 + q.z * 7.0, q.y * 1.3));
    if (uWinter > 0.0) c = mix(c, vec3(0.62, 0.64, 0.64), smoothstep(-0.2, 0.25, big + fine * 0.2) * uWinter * 0.8);
  } else if (uDetail > 0.5) {
    if (mat == 10) c *= 0.7 + 0.5 * noise(vec2(q.z * 5.0, q.x * 90.0 + q.y * 90.0));
    else if (mat == 12 || mat == 7) c *= 0.82 + 0.3 * noise(s * 140.0) * 1.0 + big * 0.15;
    else if (mat == 4) {
      // An exhaust: burnt scale, dull rust and soot, never one red.
      float r = noise(s * 13.0 + seed) * 0.6 + noise(s * 47.0) * 0.4;
      c = mix(vec3(0.050, 0.043, 0.038), mix(vec3(0.115, 0.062, 0.038), vec3(0.155, 0.105, 0.072), noise(s * 90.0)), smoothstep(0.30, 0.68, r));
      bump += r * 0.003;
    }
    else if (mat == 6) { float r = noise(s * 31.0); c = mix(c, vec3(0.17, 0.085, 0.045), smoothstep(0.45, 0.8, r) * 0.6); bump += r * 0.002; }
  }
  // Dust settles on flat plates, mud cakes on everything low.
  float clot = noise(s * 7.0 + seed) * 0.6 + noise(s * 23.0 + 11.0) * 0.4;
  float dust = smoothstep(0.35, 0.95, n.y) * (0.04 + 0.2 * noise(q.xz * 2.1 + seed)) + smoothstep(1.2, 0.1, vP.y) * (0.24 + 0.32 * fine) + smoothstep(0.42, 0.62, clot + (0.55 - vP.y) * 0.34) * smoothstep(1.25, 0.75, vP.y) * 0.45;
  if (vKind.w < 13.5) {
    float cake = clamp(dust, 0.0, 0.86) * (1.0 - vState.x);
    c = mix(c, mix(vec3(0.245, 0.19, 0.13), vec3(0.12, 0.088, 0.058), smoothstep(0.35, 0.75, clot)), cake);
    bump += smoothstep(0.42, 0.7, clot) * smoothstep(1.2, 0.6, vP.y) * 0.006 * uDetail;
    bare *= 1.0 - cake;
  }
  if (uDetail > 0.5) {
    // Tilts the normal by the slope of the bump, measured between neighbouring pixels.
    vec3 dx = dFdx(vW), dy = dFdy(vW), r1 = cross(dy, face), r2 = cross(face, dx);
    float det = dot(dx, r1);
    vec3 lean = sign(det) * (dFdx(bump) * r1 + dFdy(bump) * r2);
    vec3 bent = abs(det) * face - lean;
    bent = normalize(length(bent) > 0.0 ? bent : face);
    n = turned ? -bent : bent;
  }
  float burnt = vState.x;
  if (burnt > 0.0) {
    vec3 ash = mix(vec3(0.03, 0.028, 0.027), vec3(0.17, 0.075, 0.04), smoothstep(0.0, 0.35, big + fine * 0.35 - 0.1));
    ash = mix(ash, vec3(0.24, 0.23, 0.22), smoothstep(0.62, 0.9, fine + big * 0.4) * 0.5);
    c = mix(c, ash, burnt * 0.94);
  }
  float sun = sunlit(vW, n);
  vec3 l = lit(c, n, sun, 0.25 + 0.75 * ao, vW);
  vec3 v = normalize(cameraPosition - vW), h = normalize(v + uSunDir);
  float gloss = max(vKind.y * (1.0 - burnt * 0.8), uWet * 0.8);
  l += uSunCol * sun * gloss * pow(max(dot(n, h), 0.0), 30.0) * 0.2 + uSkyCol * gloss * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.22;
  if (uDetail > 0.5 && burnt < 0.5) {
    // Bare metal and glass mirror the sky, the grass and the low sun.
    float metal = mat == 9 ? 0.7 : mat == 6 ? 0.45 : mat == 1 ? 1.2 : bare * 0.7;
    vec3 r = reflect(-v, n);
    vec3 world = mix(vec3(0.05, 0.06, 0.025), vec3(dot(uSkyCol, vec3(0.3, 0.6, 0.1))) * vec3(1.2, 1.25, 1.3) + uHazeCol * 0.35, smoothstep(-0.12, 0.3, r.y)) * (0.35 + 0.65 * ao);
    world += uSunCol * sun * pow(max(dot(r, uSunDir), 0.0), 24.0) * (mat == 9 ? 1.2 : 0.35);
    l += world * metal * (0.05 + 0.3 * pow(1.0 - max(dot(n, v), 0.0), 4.0));
  }
  o = vec4(develop(l, vW), 1.0);
}`;
/** Same order of materials as in the script. */
const US: V3[] = [[0, 0, 0], [150, 152, 142], [12, 12, 12], [70, 74, 50], [84, 56, 40], [0, 0, 0], [66, 58, 50], [92, 92, 62], [66, 69, 45], [46, 48, 52], [112, 84, 54], [40, 39, 38], [92, 88, 64], [66, 69, 45], [70, 80, 50], [186, 184, 172]];
const SU: V3[] = US.map((c, i) => (i === 8 || i === 13 ? [62, 72, 48] : i === 3 ? [74, 82, 58] : i === 7 ? [86, 90, 62] : c));
const DE: V3[] = US.map((c, i) => (i === 8 || i === 13 ? [134, 116, 80] : i === 3 ? [100, 88, 62] : i === 7 ? [104, 100, 72] : c));

interface Mind { x0: number; y0: number; h0: number; t0: number; x1: number; y1: number; h1: number; t1: number; tick: number; kick: number; trail: Vec2[]; luck: number; pitch: number; roll: number; at: V3; heading: number; turret: number; type: string; dust: number; /** Metres rolled by the left and the right track, before and after this step of the rules. */ l0: number; r0: number; l1: number; r1: number }

class Fleet {
  private geometry: THREE.InstancedBufferGeometry[] = [];
  private lists: THREE.InstancedBufferAttribute[] = [];
  private roll = new THREE.InstancedBufferAttribute(new Float32Array(24 * 2), 2);
  private meshes: THREE.Mesh[][] = [];
  count = 0;
  private detail = { value: 0 };
  constructor(model: Model, body: Body, env: Env, scene: THREE.Scene, shade: THREE.Scene, winter: number, roof: boolean) {
    const max = 24;
    this.lists = [4, 4, 4].map((n) => new THREE.InstancedBufferAttribute(new Float32Array(max * n), n));
    const uniforms = { uPivot: { value: new THREE.Vector3(...body.pivot) }, uPalette: { value: (body.axis ? DE : body.red ? SU : US).map((c) => new THREE.Vector3(...c.map((v) => (v / 255) ** 2.2))) }, uWinter: { value: winter }, uDetail: this.detail,
      uAxle: { value: Array.from({ length: 24 }, (_, i) => new THREE.Vector3(...(body.axles?.[i] ?? [0, 0, 1]))) }, uStep: { value: body.step || 1 }, uPaste: { value: body.paste ? 1 : 0 }, uCast: { value: body.cast ? 1 : 0 }, uGreen: { value: winter > 0 || body.gun || body.red ? 0 : body.axis ? 0.85 : 0.22 } };
    const seen = litMaterial(env, { vertex: VERTEX, fragment: FRAGMENT, uniforms, side: THREE.DoubleSide });
    const dark = depthMaterial(VERTEX, uniforms);
    const green = winter > 0 || body.gun || body.red ? 0 : body.axis ? 0.85 : 0.22;
    model.levels.forEach((plain, level) => {
      const leafy = green > 0 && level < 2 ? withBranches(plain, Math.round(body.length * 1000), body.axis ? 32 : 16, body.hatch, level > 0) : plain;
      const shape = roof && body.hatch && level < 2 ? withLid(leafy, body.hatch, body.turret) : leafy;
      const g = new THREE.InstancedBufferGeometry();
      g.index = shape.index;
      for (const [k, a] of Object.entries(shape.attributes)) g.setAttribute(k, a);
      ['aAt', 'aPose', 'aState'].forEach((k, i) => g.setAttribute(k, this.lists[i]!));
      g.setAttribute('aRoll', this.roll);
      this.geometry.push(g);
      this.meshes.push([[scene, seen], [shade, dark]].map(([s, m]) => {
        const mesh = new THREE.Mesh(g, m as THREE.Material);
        mesh.frustumCulled = false;
        mesh.visible = false;
        (s as THREE.Scene).add(mesh);
        return mesh;
      }));
    });
  }
  add(a: number[], b: number[], c: number[], left: number, right: number): void {
    if (this.count >= 24) return;
    [a, b, c].forEach((v, i) => this.lists[i]!.setXYZW(this.count, v[0]!, v[1]!, v[2]!, v[3]!));
    this.roll.setXY(this.count, left, right);
    this.count++;
  }
  done(level: number): void {
    this.detail.value = level === 0 ? 1 : 0;
    this.meshes.forEach(([seen, dark], i) => {
      seen!.visible = this.count > 0 && i === level;
      dark!.visible = this.count > 0 && i === Math.max(1, level);
      this.geometry[i]!.instanceCount = this.count;
    });
    if (this.count) for (const l of [...this.lists, this.roll]) l.needsUpdate = true;
  }
}

let loading: Promise<Record<string, Model>> | null = null;
let eastern: Promise<Record<string, Model>> | null = null;
const loadEast = () => (eastern ??= loadModels(`${import.meta.env.BASE_URL}models/vehicles-east.bin`, 'thing').then((r) => r.models));
/** withEast: T-34, SU-76, Tiger and the Soviet guns too. Otherwise they are fetched when the first of them shows up. */
export async function loadVehicles(withEast = false): Promise<Record<string, Model>> {
  loading ??= loadModels(`${import.meta.env.BASE_URL}models/vehicles.bin`, 'thing').then((r) => r.models);
  return withEast ? { ...(await loading), ...(await loadEast()) } : loading;
}

export class Vehicles {
  /** Where they are now, for marks, the pointer and the leaves. */
  readonly seen: { team: string; own: boolean; x: number; y: number; h: number; length: number }[] = [];
  /** Everybody of a crew who can be seen, by team and role. */
  readonly posts = new Map<string, Post>();
  private fleets = new Map<string, Fleet>();
  private bodies = new Map<string, Body>();
  private minds = new Map<string, Mind>();
  private crew = new Map<string, string>();
  private map: BattleMap;
  private now = 0;
  private marks: Mark[] = [];
  constructor(map: BattleMap, env: Env, scene: THREE.Scene, shadows: Shadows, models: Record<string, Model>) {
    this.map = map;
    this.enlist = (more) => { for (const [name, m] of Object.entries(more)) {
      const body = m.hold as unknown as Body;
      this.bodies.set(name, body);
      this.fleets.set(name, new Fleet(m, body, env, scene, shadows.moving, map.season === 'winter' ? 1 : map.season === 'thaw' ? 0.6 : 0, !(name in CREW) && !GUNS_ON_TOP.has(name)));
    } };
    this.enlist(models);
  }
  private enlist: (models: Record<string, Model>) => void;
  private called = false;
  private callEast(): void {
    if (this.called) return;
    this.called = true;
    void loadEast().then((m) => this.enlist(m));
  }

  /** The gun of this crew has fired. Returns the muzzle. */
  shot(shooter: string, weapon: string): V3 | null {
    const m = this.minds.get(this.crew.get(shooter) ?? '');
    const body = m && this.bodies.get(m.type);
    if (!m || !body) return null;
    const big = /kwk|m3_75|m7_76|m6_37|pak|at57/i.test(weapon);
    if (big) m.kick = this.now;
    const z = big ? body.muzzle[2] : body.muzzle[2] * 0.45;
    const p = body.pivot;
    const c = Math.cos(m.turret);
    const s = Math.sin(m.turret);
    const [lx, lz] = [body.muzzle[0] - p[0] + (big ? 0 : 0.3), z - p[2]];
    const x = p[0] + lx * c - lz * s;
    const q = p[2] + lx * s + lz * c;
    const C = Math.cos(m.heading);
    const S = Math.sin(m.heading);
    return [m.at[0] + x * C - q * S, m.at[1] + body.muzzle[1], m.at[2] + x * S + q * C];
  }

  /** Fresh track marks since the last call. */
  takeMarks(): Mark[] {
    return this.marks.splice(0);
  }

  update(view: SideView, blend: number, metresPerPixel: number, box: Box, dust: (at: Vec2, speed: number) => void): void {
    this.now = (view.tick + blend) / 10;
    this.seen.length = 0;
    this.posts.clear();
    for (const f of this.fleets.values()) f.count = 0;
    const level = metresPerPixel < 0.08 ? 0 : metresPerPixel < 0.2 ? 1 : 2;
    const one = (id: string, team: string, own: boolean, v: VehicleView, crewIds: string[]) => {
      const body = this.bodies.get(v.type);
      const fleet = this.fleets.get(v.type);
      if (!body && /t34|su76|tiger|zis3|m42/.test(v.type)) this.callEast();
      if (!body || !fleet) return;
      const m = this.mind(id, v, view.tick, body);
      for (const c of crewIds) this.crew.set(c, id);
      const lerp = (a: number, b: number) => { let d = b - a; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2; return a + d * blend; };
      const x = m.x0 + (m.x1 - m.x0) * blend;
      const y = m.y0 + (m.y1 - m.y0) * blend;
      m.heading = lerp(m.h0, m.h1);
      const burnt = v.state === 'burning' ? 1 : v.state === 'knockedOut' ? 0.35 : 0;
      m.turret = body.turret ? lerp(m.t0, m.t1) - m.heading : 0;
      const s = Math.sin(m.heading);
      const c = Math.cos(m.heading);
      const g = (f: number, r: number) => groundHeight(this.map, x + s * f + c * r, y + c * f - s * r);
      const l = body.gun ? 0.3 : body.length * 0.36;
      const w = body.width * 0.4;
      const [a, b, d, e] = [g(l, -w), g(l, w), g(-l, -w), g(-l, w)];
      const pitch = Math.atan2((a + b - d - e) / 2, l * 2);
      const roll = Math.atan2((a + d - b - e) / 2, w * 2);
      const h = (a + b + d + e) / 4;
      m.at = [x, h, -y];
      this.seen.push({ team, own, x, y, h, length: body.length });
      if (body.hatch && v.state !== 'burning' && v.state !== 'knockedOut' && v.state !== 'abandoned') {
        const post = (role: string, p: V3, onTurret: boolean, hands: Hands | null, open: boolean) => {
          const T = onTurret && body.turret ? m.turret : 0;
          const [hx, hz] = onTurret ? [p[0] - body.pivot[0], p[2] - body.pivot[2]] : [p[0], p[2]];
          const [px, pz] = onTurret ? [body.pivot[0], body.pivot[2]] : [0, 0];
          const lx = px + hx * Math.cos(T) - hz * Math.sin(T);
          const lz = pz + hx * Math.sin(T) + hz * Math.cos(T);
          this.posts.set(`${id}/${role}`, { at: [x + lx * c - lz * s, h + p[1], -y + lx * s + lz * c], heading: m.heading + T, hands, open });
        };
        const crew = CREW[v.type];
        const [hx, hy, hz] = body.hatch;
        const gun = GUNS_ON_TOP.has(v.type);
        post('vehicleCommander', [hx, hy - 1.3, hz], true, gun ? { high: body.muzzle[1] - hy + 1.3, far: 0.2, wide: 0.05 } : crew ? null : { high: 1.355, far: 0.27, wide: 0.125, loose: true }, !!crew || gun);
        for (const q of crew ?? []) post(q.role, [q.at[0], q.at[2], -q.at[1]], q.turret, q.hands, true);
      }
      if (x < box.x0 - 6 || x > box.x1 + 6 || y < box.y0 - 6 || y > box.y1 + 6) return;
      const speed = Math.hypot(m.x1 - m.x0, m.y1 - m.y0) * 10;
      // The hull nods when the gun fires and when it drives.
      const since = this.now - m.kick;
      const kick = since < 1.2 ? Math.exp(-since * 3.2) * Math.min(1, since * 30) : 0;
      const nod = kick * 0.03 + Math.sin(this.now * 5.1 + m.luck * 9) * 0.004 * Math.min(1, speed / 3);
      const down = v.state === 'knockedOut' || v.state === 'burning' ? 0.05 + m.luck * 0.05 : 0;
      fleet.add([x, h - (burnt ? 0.05 : 0), -y, m.heading], [m.turret + (down ? (m.luck - 0.5) * 0.8 : 0), body.gun ? kick * 0.5 : kick * 0.42, pitch + nod, -roll], [burnt, m.luck, (body.axis ? 1 : 0) + (v.open || v.state === 'abandoned' || v.state === 'burning' || v.state === 'knockedOut' ? 0 : 2), down], m.l0 + (m.l1 - m.l0) * blend, m.r0 + (m.r1 - m.r0) * blend);
      if (speed > 1.2 && this.now - m.dust > 0.12) {
        m.dust = this.now;
        dust({ x: x - s * body.length * 0.45, y: y - c * body.length * 0.45 }, speed);
      }
    };
    const team = (t: TeamView, own: boolean) => {
      if (t.vehicle) one(t.id, t.id, own, t.vehicle, t.soldiers.map((q) => q.id));
      else if (t.kind === 'gun') this.gun(t, own, one);
    };
    for (const t of view.own) team(t, true);
    for (const c of view.contacts) if (c.team) team(c.team, false);
    for (const w of view.scars.wrecks) {
      const live = this.seen.some((q) => Math.hypot(q.x - w.at.x, q.y - w.at.y) < 1.5);
      if (!live) one(`wreck${w.at.x.toFixed(1)},${w.at.y.toFixed(1)}`, '', false, { type: w.vehicle, at: w.at, heading: w.heading, turretHeading: w.heading + 0.5, speed: 0, state: w.burnt ? 'burning' : 'knockedOut' }, []);
    }
    for (const f of this.fleets.values()) f.done(level);
  }

  /** Anti-tank guns are teams without a vehicle: the gun stands where its gunner is. */
  private gun(t: TeamView, own: boolean, one: (id: string, team: string, own: boolean, v: VehicleView, crew: string[]) => void): void {
    const gunner = t.soldiers.find((s) => this.bodies.has(s.weapon));
    const type = gunner?.weapon ?? (t.template.startsWith('de') ? 'pak40' : t.template === 'suGun45' ? 'm42' : t.template.startsWith('su') ? 'zis3' : 'm1at57');
    const man = gunner ?? t.soldiers[0];
    if (!this.bodies.has(type)) this.callEast();
    if (!man || !this.bodies.has(type)) return;
    const s = Math.sin(man.heading);
    const c = Math.cos(man.heading);
    one(t.id, t.id, own, { type, at: { x: man.at.x + s * 0.7 + c * 0.45, y: man.at.y + c * 0.7 - s * 0.45 }, heading: man.heading, turretHeading: man.heading, speed: 0, state: 'ok' }, gunner ? [gunner.id] : []);
  }

  private mind(id: string, v: VehicleView, tick: number, body: Body): Mind {
    let m = this.minds.get(id);
    if (!m) {
      let n = 0;
      for (let i = 0; i < id.length; i++) n = Math.imul(n ^ id.charCodeAt(i), 16777619);
      m = { x0: v.at.x, y0: v.at.y, h0: v.heading, t0: v.turretHeading, x1: v.at.x, y1: v.at.y, h1: v.heading, t1: v.turretHeading, tick, kick: -9, trail: [{ ...v.at }], luck: hash01(n, 5), pitch: 0, roll: 0, at: [0, 0, 0], heading: v.heading, turret: 0, type: v.type, dust: 0, l0: 0, r0: 0, l1: 0, r1: 0 };
      this.minds.set(id, m);
    }
    if (m.tick !== tick) {
      const jump = Math.hypot(v.at.x - m.x1, v.at.y - m.y1) > 6;
      Object.assign(m, jump ? { x0: v.at.x, y0: v.at.y, h0: v.heading, t0: v.turretHeading } : { x0: m.x1, y0: m.y1, h0: m.h1, t0: m.t1 });
      Object.assign(m, { x1: v.at.x, y1: v.at.y, h1: v.heading, t1: v.turretHeading, tick });
      // Turning to the right (clockwise) lets the left track run further.
      let turn = m.h1 - m.h0;
      turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
      const ahead = jump ? 0 : (m.x1 - m.x0) * Math.sin(m.h1) + (m.y1 - m.y0) * Math.cos(m.h1);
      const side = jump ? 0 : (turn * (body.gauge ?? body.width * 0.8)) / 2;
      Object.assign(m, { l0: m.l1, r0: m.r1, l1: m.l1 + ahead + side, r1: m.r1 + ahead - side });
      const last = m.trail[m.trail.length - 1]!;
      if (jump) m.trail = [{ ...v.at }];
      else if (Math.hypot(v.at.x - last.x, v.at.y - last.y) > 0.9) m.trail.push({ ...v.at });
      // Paint the ground now and then, a piece at a time.
      if (m.trail.length >= 5 && body.gauge && body.belt) {
        this.marks.push({ kind: 'tracks', points: m.trail.slice(), width: body.belt, gauge: body.gauge, strength: clamp(0.34 + body.width * 0.07, 0, 0.6) });
        m.trail = m.trail.slice(-1);
      }
    }
    return m;
  }
}
