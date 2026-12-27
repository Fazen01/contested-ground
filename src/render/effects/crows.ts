import * as THREE from 'three';
import type { BattleMap, SideView, Vec2 } from '../../shared/index.ts';
import { SURFACES, clamp, createRng } from '../../shared/index.ts';
import { groundHeight } from '../core/height.ts';
import type { Env } from '../core/light.ts';
import { litMaterial } from '../core/light.ts';
import type { Shadows } from '../core/shadows.ts';
import { depthMaterial } from '../core/shadows.ts';
import type { Box } from '../plants/plants.ts';

/**
 * Crows that feed in the fields. They fly up when somebody comes near or a shell lands, circle, and come down where it is quiet.
 * Only for the eye: they know nothing that the player does not know, and the rules know nothing of them.
 */
const VERTEX = /* glsl */ `
in vec2 aWing;  // how far out on the wing (0 to 1), how far back
in vec4 aAt;    // x, height, z, heading
in vec4 aFly;   // wing angle, folded, bank, pitch
out vec3 vW; out vec3 vN; out float vOut;
void main() {
  vec3 p = position;
  float side = sign(p.x), t = aWing.x;
  // Folded wings lie along the back, open ones bend at the wrist.
  vec3 open = vec3(p.x, p.y, p.z);
  float a = aFly.x * (0.6 + 0.9 * t);
  if (t > 0.0) { float r = abs(p.x) - 0.045; open.x = side * (0.045 + r * cos(a)); open.y += r * sin(a); }
  vec3 shut = t > 0.0 ? vec3(side * (0.082 - 0.03 * t), 0.045 - 0.02 * t, p.z * 0.45 + 0.03 + t * 0.17) : p;
  p = mix(open, shut, aFly.y);
  vec3 n = normalize(vec3(-side * sin(a) * step(0.001, t) * (1.0 - aFly.y) + p.x * 4.0 * step(t, 0.0), 1.0, 0.0));
  float cp = cos(aFly.w), sp = sin(aFly.w), cb = cos(aFly.z), sb = sin(aFly.z), c = cos(aAt.w), s = -sin(aAt.w);
  mat3 m = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c) * mat3(1.0, 0.0, 0.0, 0.0, cp, sp, 0.0, -sp, cp) * mat3(cb, sb, 0.0, -sb, cb, 0.0, 0.0, 0.0, 1.0);
  vW = m * p + aAt.xyz; vN = m * n; vOut = t;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const FRAGMENT = /* glsl */ `
in vec3 vW; in vec3 vN; in float vOut;
layout(location = 0) out vec4 o;
void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  float sun = sunlit(vW, n);
  vec3 l = lit(vec3(0.011, 0.011, 0.012), n, sun, 1.0, vW);
  // Black feathers shine blue against the light.
  l += (uSkyCol * vec3(0.03, 0.034, 0.045) + uSunCol * sun * 0.03) * pow(max(dot(n, normalize(normalize(cameraPosition - vW) + uSunDir)), 0.0), 26.0);
  o = vec4(develop(l, vW), 1.0);
}`;

/** Seen from above: beak, head, body, fan of the tail, and wings with fingers. About 40 triangles. Looks along -z. */
function shape(): THREE.InstancedBufferGeometry {
  const pos: number[] = [];
  const wing: number[] = [];
  const index: number[] = [];
  const point = (x: number, y: number, z: number, t = 0) => { pos.push(x, y, z); wing.push(t, 0); return pos.length / 3 - 1; };
  const body = [[-0.27, 0.004, 0.0], [-0.22, 0.013, 0.012], [-0.19, 0.028, 0.03], [-0.15, 0.03, 0.035], [-0.11, 0.036, 0.03], [-0.03, 0.058, 0.05], [0.06, 0.05, 0.045], [0.13, 0.03, 0.03], [0.24, 0.055, 0.02], [0.27, 0.04, 0.018]] as const;
  let last: number[] | null = null;
  for (const [z, w, y] of body) {
    const ring = [point(-w, 0, z), point(0, y, z), point(w, 0, z)];
    if (last) for (let k = 0; k < 2; k++) index.push(last[k]!, ring[k]!, last[k + 1]!, last[k + 1]!, ring[k]!, ring[k + 1]!);
    last = ring;
  }
  for (const s of [-1, 1]) {
    // Leading edge, trailing edge, then four fingers.
    const front = [[0.045, -0.075, 0], [0.19, -0.115, 0.32], [0.30, -0.085, 0.6]] as const;
    const back = [[0.045, 0.085, 0], [0.19, 0.075, 0.32], [0.30, 0.075, 0.6]] as const;
    const f = front.map(([x, z, t]) => point(s * x, 0.02, z, Math.max(t, 0.001)));
    const b = back.map(([x, z, t]) => point(s * x, 0.02, z, Math.max(t, 0.001)));
    for (let k = 0; k < 2; k++) index.push(f[k]!, b[k]!, f[k + 1]!, f[k + 1]!, b[k]!, b[k + 1]!);
    for (const [x, z, z0, z1] of [[0.475, -0.055, -0.085, -0.04], [0.485, 0.0, -0.042, 0.0], [0.46, 0.055, 0.0, 0.04], [0.40, 0.095, 0.036, 0.075]] as const) index.push(point(s * 0.30, 0.02, z0, 0.6), point(s * 0.30, 0.02, z1, 0.6), point(s * x, 0.02, z, 1));
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 2));
  g.setIndex(index);
  return g;
}

interface Crow { x: number; y: number; up: number; heading: number; speed: number; beat: number; bank: number; pitch: number; flying: boolean; wait: number; off: Vec2; luck: number; rest: number }
interface Flock { birds: Crow[]; goal: Vec2; until: number; circling: boolean }
const FLOCKS = 3;
const EACH = 8;

export class Crows {
  private map: BattleMap;
  private env: Env;
  private at: THREE.InstancedBufferAttribute;
  private fly: THREE.InstancedBufferAttribute;
  private geometry = shape();
  private meshes: THREE.Mesh[];
  private flocks: Flock[] = [];
  private rng: ReturnType<typeof createRng>;
  private now = -1;
  private quiet: Set<number>;
  constructor(map: BattleMap, env: Env, scene: THREE.Scene, shadows: Shadows) {
    this.map = map;
    this.env = env;
    this.rng = createRng(map.seed).fork('crows');
    this.quiet = new Set(['grass', 'stubble', 'ploughed', 'snow', 'crops', 'deepSnow'].map((n) => (SURFACES as readonly string[]).indexOf(n)));
    [this.at, this.fly] = [4, 4].map((n) => new THREE.InstancedBufferAttribute(new Float32Array(FLOCKS * EACH * n), n)) as [THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute];
    this.geometry.setAttribute('aAt', this.at);
    this.geometry.setAttribute('aFly', this.fly);
    const seen = litMaterial(env, { vertex: VERTEX, fragment: FRAGMENT, uniforms: {}, side: THREE.DoubleSide });
    this.meshes = [[scene, seen], [shadows.moving, depthMaterial(VERTEX, {})]].map(([s, m]) => {
      const mesh = new THREE.Mesh(this.geometry, m as THREE.Material);
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      mesh.visible = false;
      (s as THREE.Scene).add(mesh);
      return mesh;
    });
  }

  /** Open ground near the camera, away from everybody the player can see. */
  private place(box: Box, people: Vec2[], from?: Vec2): Vec2 {
    const { width: w, height: h, surface } = this.map;
    const wide = Math.max(30, (box.x1 - box.x0) * 0.5);
    let best = { x: w / 2, y: h / 2 };
    let score = -Infinity;
    for (let k = 0; k < 24; k++) {
      const p = { x: clamp((box.x0 + box.x1) / 2 + this.rng.range(-wide, wide), 12, w - 12), y: clamp((box.y0 + box.y1) / 2 + this.rng.range(-wide, wide) * 0.8, 12, h - 12) };
      let open = 0;
      for (const [dx, dy] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]] as const) if (this.quiet.has(surface[Math.floor(p.y + dy) * w + Math.floor(p.x + dx)]!)) open++;
      const near = people.reduce((d, q) => Math.min(d, Math.hypot(q.x - p.x, q.y - p.y)), 90);
      const v = open * 14 + Math.min(near, 90) + (from ? Math.min(Math.hypot(p.x - from.x, p.y - from.y), 60) * 0.5 : 0) + this.rng.range(0, 20);
      if (v > score) [score, best] = [v, p];
    }
    return best;
  }
  /** Something loud or somebody too close. */
  scare(at: Vec2, reach: number): void {
    for (const f of this.flocks) {
      const b = f.birds[0]!;
      if (f.circling || Math.hypot(b.x - at.x, b.y - at.y) > reach) continue;
      f.circling = true;
      f.until = this.now + this.rng.range(14, 40);
      const away = Math.atan2(b.x - at.x, b.y - at.y);
      f.goal = { x: b.x + Math.sin(away) * 45, y: b.y + Math.cos(away) * 45 };
      for (const c of f.birds) { c.wait = this.rng.range(0, 0.9); c.heading = away + this.rng.range(-0.9, 0.9); }
    }
  }

  casters(): { x: number; y: number; up: number; tall: number; reach: number }[] {
    return this.meshes[0]?.visible ? this.flocks.flatMap((f) => f.birds.map((c) => ({ x: c.x, y: c.y, up: c.up, tall: 0.4, reach: 0.6 }))) : [];
  }
  update(view: SideView, blend: number, box: Box, metresPerPixel: number): void {
    const time = (view.tick + blend) / 10;
    const day = this.env.uNight.value < 0.5 && view.weather !== 'rain';
    const show = day && metresPerPixel < 0.24;
    for (const m of this.meshes) m.visible = show;
    if (!show) { this.now = time; return; }
    const people: Vec2[] = [];
    for (const t of view.own) for (const s of t.soldiers) people.push(s.at);
    for (const c of view.contacts) people.push(c.at);
    if (!this.flocks.length) {
      for (let k = 0; k < FLOCKS; k++) {
        const goal = this.place(box, people);
        this.flocks.push({ goal, until: 0, circling: false, birds: Array.from({ length: EACH }, () => {
          const off = { x: this.rng.range(-7, 7), y: this.rng.range(-6, 6) };
          return { x: goal.x + off.x, y: goal.y + off.y, up: 0, heading: this.rng.range(0, 6.28), speed: 0, beat: this.rng.range(0, 6), bank: 0, pitch: 0, flying: false, wait: 0, off, luck: this.rng.next(), rest: this.rng.range(0, 3) };
        }) });
      }
      this.now = time;
    }
    const passed = clamp(time - this.now, 0, 1.2);
    // A saved battle that begins again earlier.
    if (time < this.now - 1) for (const f of this.flocks) f.until = time;
    this.now = time;
    for (const f of this.flocks) {
      const b = f.birds[0]!;
      if (!f.circling) {
        for (const p of people) if (Math.hypot(p.x - b.x, p.y - b.y) < 24) { this.scare(p, 30); break; }
        // Far from the picture nobody sees them: they feed closer by.
        if (!f.circling && Math.hypot(b.x - (box.x0 + box.x1) / 2, b.y - (box.y0 + box.y1) / 2) > (box.x1 - box.x0) * 1.6 + 60) { f.circling = true; f.until = time; }
      } else if (time > f.until) {
        f.goal = this.place(box, people, b);
        f.circling = false;
      }
      for (let left = passed; left > 1e-4; left -= 0.1) for (const c of f.birds) this.move(c, f, Math.min(left, 0.1), time);
    }
    let i = 0;
    for (const f of this.flocks) for (const c of f.birds) {
      this.at.setXYZW(i, c.x, groundHeight(this.map, c.x, c.y) + c.up + 0.1, -c.y, c.heading);
      const glide = Math.sin(c.luck * 40 + time * 0.55) > 0.35 && c.pitch < 0.1;
      const flap = c.flying ? (glide ? 0.16 : Math.sin(c.beat) * 0.62 + 0.12) : 0;
      const peck = c.flying ? c.pitch : -0.5 * Math.max(0, Math.sin(time * 2.1 + c.luck * 60)) ** 3;
      this.fly.setXYZW(i, flap, c.flying ? clamp(1 - c.up * 1.5, 0, 0.6) * 0.3 : 1, c.bank, peck);
      i++;
    }
    this.geometry.instanceCount = i;
    this.at.needsUpdate = this.fly.needsUpdate = true;
  }

  private move(c: Crow, f: Flock, dt: number, time: number): void {
    if (c.wait > 0) { c.wait -= dt; return; }
    const spot = { x: f.goal.x + c.off.x, y: f.goal.y + c.off.y };
    const far = Math.hypot(spot.x - c.x, spot.y - c.y);
    if (!c.flying) {
      if (f.circling || far > 9) { c.flying = true; c.speed = 3; c.pitch = 0.5; return; }
      // A few steps, a look around, a peck.
      c.rest -= dt;
      if (c.rest < 0) { c.rest = this.rng.range(1.2, 5); c.heading += this.rng.range(-1.4, 1.4); c.speed = this.rng.range(0, 0.5); }
      const go = c.rest < 0.7 ? c.speed : 0;
      if (far < 4 || go * Math.sin(c.heading - Math.atan2(spot.x - c.x, spot.y - c.y)) > 0) { c.x += Math.sin(c.heading) * go * dt; c.y += Math.cos(c.heading) * go * dt; }
      c.bank = 0;
      return;
    }
    // In the air: round and round the goal, everyone a little differently, or straight down to the own spot.
    let want: number;
    let high: number;
    if (f.circling) {
      const round = Math.atan2(c.x - f.goal.x, c.y - f.goal.y);
      const r = Math.hypot(c.x - f.goal.x, c.y - f.goal.y);
      const own = 16 + c.luck * 22;
      want = round + Math.PI / 2 + clamp((r - own) / 14, -1, 1) * 1.1 + Math.sin(time * 0.8 + c.luck * 30) * 0.35;
      high = 13 + c.luck * 13 + Math.sin(time * 0.3 + c.luck * 9) * 3;
    } else {
      want = Math.atan2(spot.x - c.x, spot.y - c.y);
      high = Math.min(20, far * 0.42);
    }
    let turn = want - c.heading;
    turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
    const rate = clamp(turn * 2.2, -1.9, 1.9);
    c.heading += rate * dt;
    c.bank += (clamp(rate * 0.45, -0.75, 0.75) - c.bank) * Math.min(1, dt * 4);
    const fast = !f.circling && far < 12 ? 2 + far * 0.6 : 9.5 + c.luck * 2.5;
    c.speed += (fast - c.speed) * Math.min(1, dt * 1.8);
    const climb = clamp((high - c.up) * 0.8, -5, 4.2);
    c.up = Math.max(0, c.up + climb * dt);
    c.pitch += (clamp(climb * 0.09, -0.35, 0.45) - c.pitch) * Math.min(1, dt * 3);
    c.beat += dt * (climb > 0.5 || c.speed < 6 ? 30 : 21);
    c.x += Math.sin(c.heading) * c.speed * dt;
    c.y += Math.cos(c.heading) * c.speed * dt;
    if (!f.circling && far < 1.3 && c.up < 0.9) { c.flying = false; c.up = 0; c.speed = 0; c.rest = this.rng.range(0.5, 3); c.bank = 0; }
  }
}
