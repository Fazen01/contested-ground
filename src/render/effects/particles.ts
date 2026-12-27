import * as THREE from 'three';
import type { Env } from '../core/light.ts';
import { litMaterial } from '../core/light.ts';

/** Kinds of flying things. The first group covers what is behind it, the second glows. */
export const PUFF = { smoke: 0, dust: 1, black: 2, clod: 3, leaf: 4, spark: 10, flash: 11, fire: 12, glow: 13, tracer: 14 } as const;
export type PuffKind = (typeof PUFF)[keyof typeof PUFF];

export interface Puff {
  kind: PuffKind;
  /** Three.js axes. */
  x: number; y: number; z: number;
  vx?: number; vy?: number; vz?: number;
  /** Seconds. */
  life: number;
  delay?: number;
  from: number;
  to: number;
  /** Strength, 0 to 1. */
  alpha?: number;
  /** Metres per second squared downwards. */
  fall?: number;
  /** How quickly the air stops it. */
  drag?: number;
  /** How much the wind takes it. */
  wind?: number;
  tint?: number;
}

/**
 * Everything is worked out on the graphics card from where and when a particle began, so thousands cost the processor nothing, and
 * a paused battle has paused smoke.
 */
const MOVE_GLSL = /* glsl */ `
in vec4 aFrom;   // place, birth
in vec4 aSpeed;  // speed, life
in vec4 aSize;   // from, to, alpha, kind
in vec4 aAir;    // fall, drag, wind, tint
uniform float uBattle;
uniform vec2 uDrift;
out vec2 vQ; out vec3 vW; out vec4 vLook; out vec3 vTint; out float vSun;
flat out int vKind; flat out vec4 vTurn;
float h1(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
void main() {
  float age = uBattle - aFrom.w, life = aSpeed.w, t = age / life;
  vKind = int(aSize.w + 0.5);
  vQ = position.xy; vW = aFrom.xyz; vLook = vec4(0.0); vTint = vec3(aAir.w); vSun = 1.0; vTurn = vec4(1.0, 0.0, 0.0, 0.0);
  if (age < 0.0 || t > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float d = max(aAir.y, 0.001);
  float gone = (1.0 - exp(-d * age)) / d;
  vec3 p = aFrom.xyz + aSpeed.xyz * gone;
  p.y -= 0.5 * aAir.x * age * age;
  p.xz += uDrift * aAir.z * max(age - 0.4 * gone, 0.0);
  // Speed and size count too: everything from one burst begins at the same place and time.
  float seed = h1(fract(aFrom.x * 0.37 + aFrom.z * 0.61 + aFrom.w * 0.83) + fract(aSpeed.x * 1.31 + aSpeed.y * 2.17 + aSpeed.z * 3.71 + aSpeed.w * 5.3 + aSize.y * 7.9));
  float grow = vKind <= 2 ? 1.0 - pow(1.0 - t, 2.4) : t;
  float size = mix(aSize.x, aSize.y, grow);
  float a = seed * 6.2831 + (seed - 0.5) * age * (vKind <= 2 ? 0.25 : 9.0);
  vTurn = vec4(cos(a), sin(a), seed, t);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  if (vKind == 14) {
    // Tracer: a streak along its way.
    vec3 dir = normalize(aSpeed.xyz);
    vec3 eye = normalize(cameraPosition - p);
    vec3 side = normalize(cross(dir, eye));
    p += dir * position.y * aSize.y + side * position.x * aSize.x;
    vLook = vec4(aSize.z);
  } else if (vKind == 12 || vKind == 11 && dot(aSpeed.xyz, aSpeed.xyz) > 0.0) {
    // Flames lean with the wind, a muzzle flash points where the barrel points.
    vec2 w = normalize(uDrift + vec2(0.001, 0.0));
    vec3 along = vKind == 11 ? normalize(aSpeed.xyz) : normalize(vec3(w.x, 0.8, w.y) + (vec3(seed, h1(seed + 3.0), h1(seed + 5.0)) - 0.5) * vec3(1.3, 0.4, 1.3));
    vec3 side = normalize(cross(along, normalize(cameraPosition - p)));
    p += (side * position.x * (vKind == 11 ? 0.55 : 0.8) + along * (position.y + (vKind == 11 ? 0.6 : 0.4)) * 1.35) * size;
    vLook = vec4(aSize.z * (1.0 - t * t));
  } else {
    p += (right * position.x + up * position.y) * size;
    float fade = vKind == 0 || vKind == 1 || vKind == 2 ? smoothstep(0.0, 0.06, t) * pow(1.0 - t, 1.35) : vKind == 3 || vKind == 4 ? 1.0 : 1.0 - t * t;
    vLook = vec4(aSize.z * fade);
    // So faint that every point of it would be thrown away.
    if (vKind <= 2 && vLook.x * 1.2 < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  }
  vW = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  // Flames lick around what burns, so they are judged as if they were a little closer. Otherwise a roof cuts them off in a straight line.
  // Light lies on everything around it, also where the ground rises.
  // Clouds too, or the slope of the ground cuts them off.
  if (vKind == 12 || vKind == 13 || vKind <= 2) { vec4 q = projectionMatrix * viewMatrix * vec4(p + normalize(cameraPosition - p) * (vKind == 13 ? size * 0.8 + 1.0 : vKind <= 2 ? size * 0.9 + 0.35 : 2.2), 1.0); gl_Position.z = q.z / q.w * gl_Position.w; }
}`;
const FRAGMENT = /* glsl */ `
in vec2 vQ; in vec3 vW; in vec4 vLook; in vec3 vTint; in float vSun;
flat in int vKind; flat in vec4 vTurn;
uniform sampler2D uPuffs;
layout(location = 0) out vec4 o;
void main() {
  float r = length(vQ), alpha = vLook.x;
  // Outside the circle there is nothing: said before any work is done. Only flames, tracers and clods have another shape.
  if (r >= 1.0 && (vKind < 3 || vKind == 10 || vKind == 11 || vKind == 13)) discard;
  if (vKind >= 10) {
    vec3 c = vec3(1.0, 0.62, 0.22);
    float g;
    if (vKind == 11) {
      // Torn gas: uneven tongues, white hot in the middle.
      float a = atan(vQ.y, vQ.x);
      vec2 way = vec2(cos(a), sin(a));
      float torn = 0.3 + 0.7 * smoothstep(0.2, 0.8, noise(way * 2.3 + vTurn.z * 40.0) * 0.7 + noise(way * 6.0 + vTurn.z * 70.0) * 0.3);
      g = smoothstep(torn, 0.0, r) * 2.0;
      c = mix(c, vec3(1.0, 0.93, 0.74), smoothstep(0.7, 0.0, r));
    } else if (vKind == 13) { g = pow(max(1.0 - r, 0.0), 1.7) * 1.15; c = vec3(1.0, 0.68, 0.38); }
    else if (vKind == 14) { g = smoothstep(1.0, 0.0, abs(vQ.x)) * pow(vQ.y * 0.5 + 0.5, 2.2) * smoothstep(1.0, 0.92, vQ.y) * 1.7; c = mix(vec3(1.0, 0.45, 0.16), vec3(1.0, 0.92, 0.6), smoothstep(0.6, 0.0, abs(vQ.x))); c = mix(c, mix(c.grb * vec3(0.8, 1.0, 0.5), vec3(1.0, 1.0, 0.7), 0.45), step(0.5, vTint.x)); }
    else if (vKind == 12) {
      // A tongue: broad and yellow at the root, red and ragged at the tip.
      float up = vQ.y * 0.5 + 0.5;
      vec2 q = vec2(vQ.x / (1.05 - up * 0.6), vQ.y);
      float n = noise(vec2(vQ.x * 3.2, vQ.y * 2.2 - vTurn.w * 4.0) + vTurn.z * 40.0) * 0.62 + noise(vec2(vQ.x * 7.0, vQ.y * 5.0 - vTurn.w * 7.0) + vTurn.z * 80.0) * 0.38;
      float body = n * 1.15 + 0.62 - length(q) * 1.25 - up * 0.22;
      g = smoothstep(0.0, 0.5, body) * 0.95;
      c = mix(vec3(0.8, 0.17, 0.03), vec3(1.0, 0.56, 0.16), smoothstep(0.1, 0.6, body));
      c = mix(c, vec3(1.0, 0.86, 0.5), smoothstep(0.55, 1.0, body + (1.0 - up) * 0.2));
    } else { g = smoothstep(1.0, 0.2, r) * 1.5; }
    // Added to the picture, so alpha must be 1: the card multiplies by it.
    o = vec4(c * g * alpha, 1.0);
    return;
  }
  if (vKind >= 3) {
    if (r > 0.35 + 0.65 * noise(vQ * 1.6 + vTurn.z * 30.0)) discard;
    vec3 c = vKind == 3 ? vec3(0.055, 0.038, 0.024) * (0.6 + vTurn.z) : vec3(0.05, 0.068, 0.024) * (0.5 + vTurn.z);
    if (vTint.x > 0.0) c = mix(c, vec3(0.15, 0.135, 0.11), vTint.x);
    vec3 n = normalize(vec3(vQ.x, 0.8, -vQ.y));
    o = vec4(develop(lit(c, n, 1.0, 0.8, vW), vW), alpha);
    return;
  }
  int tile = int(vTurn.z * 3.99);
  vec2 q = mat2(vTurn.x, -vTurn.y, vTurn.y, vTurn.x) * vQ;
  // Bent and stretched, each its own way, or a row of puffs looks like a string of balls.
  q *= vec2(1.0 + (vTurn.z - 0.5) * 0.7, 1.0 - (vTurn.z - 0.5) * 0.5) * 1.12;
  q += (vec2(noise(q * 1.7 + vTurn.z * 50.0), noise(q * 1.7 + vTurn.z * 50.0 + 20.0)) - 0.5) * 0.85;
  float rim = smoothstep(1.0, 0.8, max(abs(q.x), abs(q.y))) * smoothstep(1.0, 0.72, r);
  if (rim <= 0.0) discard;
  vec4 t = texture(uPuffs, (q * 0.5 + 0.5 + vec2(tile % 2, tile / 2)) * 0.5);
  float body = t.a * rim * min(alpha * 1.2, 1.0);
  if (body < 0.004) discard;
  // Smoke does not only fade, it tears. Into grains and threads, not into scraps with an edge of their own.
  float torn = noise(q * 2.7 + vTurn.z * 60.0) * 0.36 + noise(q * 7.3 + vTurn.z * 90.0) * 0.27 + noise(q * 17.0 + vTurn.z * 30.0) * 0.18 + t.a * 0.40 * (1.0 - r * 0.45);
  float a = body * smoothstep(vTurn.w * 0.72 - 0.10, vTurn.w * 0.72 + 0.50, torn);
  if (a < 0.004) discard;
  vec2 f = (t.xy * 2.0 - 1.0) * mat2(vTurn.x, -vTurn.y, vTurn.y, vTurn.x);
  vec3 n = normalize(vec3(f.x, 0.75, -f.y));
  vec3 c = vKind == 0 ? vec3(0.52, 0.52, 0.51) : vKind == 1 ? vec3(0.235, 0.178, 0.112) : vec3(0.035, 0.032, 0.03);
  // From 2 on: smoke right above a fire, which lights it from below.
  bool fire = vTint.x > 1.5;
  c = mix(c, vKind == 1 ? vec3(0.070, 0.050, 0.031) : c * 0.45, fire ? vTint.x - 2.0 : vTint.x); // Below 0: whiter, for snow.
  float d = dot(n, uSunDir);
  vec3 l = uSunCol * clamp(d * 0.55 + 0.35, 0.0, 1.0) * (0.35 + 0.65 * t.z) + uSkyCol * (0.55 + 0.35 * t.z) + uBounce * 0.4;
  if (uFlares > 0.0) l += flareLight(vW, n, 1.0);
  vec3 seen = c * l;
  if (fire) seen += vec3(1.5, 0.37, 0.05) * (0.08 + 0.30 * uNight) * exp(-vTurn.w * 10.0) * (0.25 + 1.1 * smoothstep(0.35, 0.85, torn));
  o = vec4(develop(seen, vW), a);
}`;

/** Room for each kind: what covers, what shines, and light that falls on the ground. */
const ROOM = [6000, 3000, 600] as const;
const MAX = 9600;

export class Particles {
  private from: THREE.InstancedBufferAttribute;
  private speed: THREE.InstancedBufferAttribute;
  private size: THREE.InstancedBufferAttribute;
  private air: THREE.InstancedBufferAttribute;
  private parts: THREE.InstancedBufferGeometry[];
  private banks: { next: number; used: number; first: number; max: number; dirty: [number, number] }[];
  private battle = { value: 0 };
  private drift = { value: new THREE.Vector2(1.2, -0.5) };
  private ends = new Float32Array(MAX);
  constructor(env: Env, scene: THREE.Scene, puffs: THREE.Texture) {
    const quad = new THREE.PlaneGeometry(2, 2);
    const make = (n: number) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    this.from = make(4);
    this.speed = make(4);
    this.size = make(4);
    this.air = make(4);
    for (let i = 0; i < MAX; i++) this.from.setW(i, -1e6), this.speed.setW(i, 1);
    let first = 0;
    this.banks = ROOM.map((max) => {
      const b = { next: 0, used: 0, first, max, dirty: [MAX, 0] as [number, number] };
      first += max;
      return b;
    });
    const uniforms = { uPuffs: { value: puffs }, uBattle: this.battle, uDrift: this.drift };
    this.parts = this.banks.map((b, k) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = quad.index;
      g.setAttribute('position', quad.getAttribute('position'));
      for (const [name, all] of [['aFrom', this.from], ['aSpeed', this.speed], ['aSize', this.size], ['aAir', this.air]] as const) {
        const part = new THREE.InstancedBufferAttribute((all.array as Float32Array).subarray(b.first * 4, (b.first + b.max) * 4), 4);
        part.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(name, part);
      }
      const material = litMaterial(env, { vertex: MOVE_GLSL, fragment: FRAGMENT, uniforms, transparent: true, depthWrite: false, blending: ([THREE.NormalBlending, THREE.AdditiveBlending, THREE.CustomBlending] as const)[k]! });
      // Light multiplies what is there, so grass stays grass when a shell lights it up.
      if (k === 2) Object.assign(material, { blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor });
      const mesh = new THREE.Mesh(g, material);
      mesh.renderOrder = [10, 12, 11][k]!;
      mesh.frustumCulled = false;
      scene.add(mesh);
      return g;
    });
  }

  add(p: Puff): void {
    const b = this.banks[p.kind === PUFF.glow ? 2 : p.kind >= 10 ? 1 : 0]!;
    const i = b.first + b.next;
    b.next = (b.next + 1) % b.max;
    b.used = Math.max(b.used, i - b.first + 1);
    const born = this.battle.value + (p.delay ?? 0);
    this.from.setXYZW(i, p.x, p.y, p.z, born);
    this.speed.setXYZW(i, p.vx ?? 0, p.vy ?? 0, p.vz ?? 0, p.life);
    this.size.setXYZW(i, p.from, p.to, p.alpha ?? 1, p.kind);
    this.air.setXYZW(i, p.fall ?? 0, p.drag ?? 0, p.wind ?? 0, p.tint ?? 0);
    this.ends[i] = born + p.life;
    b.dirty[0] = Math.min(b.dirty[0], i - b.first);
    b.dirty[1] = Math.max(b.dirty[1], i - b.first + 1);
  }

  /** Time = seconds of battle. Wind in metres per second, x east, y north. */
  update(time: number, wind: { x: number; y: number }): void {
    this.battle.value = time;
    this.drift.value.set(wind.x, -wind.y);
    this.banks.forEach((b, k) => {
      const g = this.parts[k]!;
      if (b.dirty[1] > b.dirty[0]) {
        for (const name of ['aFrom', 'aSpeed', 'aSize', 'aAir']) {
          const a = g.getAttribute(name) as THREE.InstancedBufferAttribute;
          a.clearUpdateRanges();
          a.addUpdateRange(b.dirty[0] * 4, (b.dirty[1] - b.dirty[0]) * 4);
          a.needsUpdate = true;
        }
        b.dirty = [MAX, 0];
      }
      // Forget the tail when it has died out.
      while (b.used > 0 && this.ends[b.first + b.used - 1]! < time) b.used--;
      if (b.used === 0) b.next = 0;
      g.instanceCount = b.used;
    });
  }
  get now(): number {
    return this.battle.value;
  }
}
