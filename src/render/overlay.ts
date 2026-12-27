import * as THREE from 'three';
import type { BattleMap, BattleScene, Vec2 } from '../shared/index.ts';
import { clamp } from '../shared/index.ts';
import { groundHeight } from './core/height.ts';
import type { Env } from './core/light.ts';
import { litMaterial } from './core/light.ts';
import type { Seen } from './men/men.ts';

const SPOT_VERTEX = /* glsl */ `
in vec4 aSpot;  // x, height, z, size
in vec2 aLook;  // 0 = shade, 1 = chosen; strength
in vec4 aRiseA, aRiseB; // how much higher the ground is at the rim: east, north-east, north ... round to south-east
in vec4 aWay;   // for this corner of the disc: which two of the eight, and how much of the second; how far out
out vec2 vQ; out vec3 vW; flat out vec2 vLook;
void main() {
  vec2 q = position.xy * aSpot.w;
  vQ = position.xy; vLook = aLook;
  int a = int(aWay.x), b = int(aWay.y);
  float rise = mix(a < 4 ? aRiseA[a] : aRiseB[a - 4], b < 4 ? aRiseA[b] : aRiseB[b - 4], aWay.z) * aWay.w;
  vW = vec3(aSpot.x + q.x, aSpot.y + 0.05 + rise, aSpot.z - q.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const SPOT_FRAGMENT = /* glsl */ `
in vec2 vQ; in vec3 vW; flat in vec2 vLook;
layout(location = 0) out vec4 o;
void main() {
  float r = length(vQ);
  if (vLook.x < 0.5) {
    // The soft dark below a body, which ties him to the ground.
    o = vec4(0.0, 0.0, 0.0, vLook.y * smoothstep(1.0, 0.15, r));
    return;
  }
  float px = fwidth(r);
  float ring = smoothstep(0.86 - px, 0.86, r) * (1.0 - smoothstep(0.93, 0.93 + px, r));
  float glow = smoothstep(1.0, 0.72, r) * smoothstep(0.3, 0.86, r);
  o = vec4(vec3(0.99, 0.94, 0.80), (ring * 0.70 + glow * 0.16) * vLook.y);
}`;
const ZONE_VERTEX = /* glsl */ `
in vec2 aIn; in vec3 aTone;
out vec2 vIn; out vec3 vTone; out vec3 vW;
void main() { vIn = aIn; vTone = aTone; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const ZONE_FRAGMENT = /* glsl */ `
in vec2 vIn; in vec3 vTone; in vec3 vW;
layout(location = 0) out vec4 o;
void main() {
  // Chalk line on the ground that fades inwards.
  float chalk = 0.75 + 0.5 * noise(vW.xz * 2.3);
  float line = smoothstep(0.075, 0.03, vIn.x) * 0.75;
  float soft = pow(1.0 - vIn.x, 2.2) * 0.34;
  o = vec4(vTone, (line + soft) * chalk * vIn.y);
}`;

const TONES = { own: [0.62, 0.78, 0.94], enemy: [0.92, 0.42, 0.30], neutral: [0.93, 0.87, 0.66] } as const;
const SIDE = 160;
const AROUND = Array.from({ length: 8 }, (_, k): [number, number] => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]);

/** Marks that lie on the ground: shade below men, who is chosen, zones, and what can be seen from a spot. */
export class Overlay {
  private map: BattleMap;
  private env: Env;
  private spot: THREE.InstancedBufferAttribute;
  private look: THREE.InstancedBufferAttribute;
  private rises: [THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute];
  private spots = new THREE.InstancedBufferGeometry();
  private zones: THREE.Mesh;
  private zoneKey = '';
  private light = new Uint8Array(SIDE * SIDE);
  private work = new Uint8Array(SIDE * SIDE);
  private texture: THREE.DataTexture;
  private sightKey = '';
  private step = 0;
  private fine = false;
  private box = { x: 0, y: 0, size: 640 };

  constructor(map: BattleMap, env: Env, scene: THREE.Scene) {
    this.map = map;
    this.env = env;
    // A disc of sixteen slices that can bend over a bank.
    const [pos, way, index]: [number[], number[], number[]] = [[0, 0, 0], [0, 0, 0, 0], []];
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const out = 1 / Math.cos(Math.PI / 16);
      pos.push(Math.cos(a) * out, Math.sin(a) * out, 0);
      way.push(k >> 1, ((k >> 1) + 1) % 8, (k % 2) / 2, out);
      index.push(0, k + 1, ((k + 1) % 16) + 1);
    }
    this.spots.setIndex(index);
    this.spots.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.spots.setAttribute('aWay', new THREE.Float32BufferAttribute(way, 4));
    this.spot = new THREE.InstancedBufferAttribute(new Float32Array(1024 * 4), 4);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(1024 * 2), 2);
    this.rises = [new THREE.InstancedBufferAttribute(new Float32Array(1024 * 4), 4), new THREE.InstancedBufferAttribute(new Float32Array(1024 * 4), 4)];
    this.spots.setAttribute('aRiseA', this.rises[0]);
    this.spots.setAttribute('aRiseB', this.rises[1]);
    this.spots.setAttribute('aSpot', this.spot);
    this.spots.setAttribute('aLook', this.look);
    const flat = { transparent: true, depthWrite: false, polygonOffset: -4 };
    const mesh = new THREE.Mesh(this.spots, litMaterial(env, { vertex: SPOT_VERTEX, fragment: SPOT_FRAGMENT, ...flat }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    this.zones = new THREE.Mesh(new THREE.BufferGeometry(), litMaterial(env, { vertex: ZONE_VERTEX, fragment: ZONE_FRAGMENT, side: THREE.DoubleSide, ...flat }));
    this.zones.frustumCulled = false;
    this.zones.visible = false;
    this.zones.renderOrder = 1;
    scene.add(this.zones, mesh);
    this.texture = new THREE.DataTexture(this.light, SIDE, SIDE, THREE.RedFormat);
    this.texture.minFilter = this.texture.magFilter = THREE.LinearFilter;
    env.uSightTex.value = this.texture;
  }

  /** foot: how high a man stands at a place, on the ground or on a bank. */
  update(foot: (x: number, y: number) => number, want: BattleScene['overlay'], men: Seen[], vehicles: { team: string; own: boolean; x: number; y: number; h: number; length: number }[], metresPerPixel: number, dt: number): void {
    const chosen = new Set(want.selected);
    let n = 0;
    const put = (m: { x: number; y: number; h: number; level?: boolean }, kind: number, size: number, strength: number) => {
      if (n >= 1024) return;
      this.spot.setXYZW(n, m.x, m.h, -m.y, size);
      this.look.setXY(n, kind, strength);
      const here = m.level ? 0 : foot(m.x, m.y);
      for (let k = 0; k < 8; k++) this.rises[k >> 2]!.setComponent(n, k & 3, m.level ? 0 : foot(m.x + AROUND[k]![0] * size, m.y + AROUND[k]![1] * size) - here);
      n++;
    };
    for (const m of men) put(m, 0, Math.min(0.62 + metresPerPixel * 6.5, 2.3), 0.42 + clamp((metresPerPixel - 0.04) * 3, 0, 0.14));
    if (chosen.size) for (const m of men) if (m.own && chosen.has(m.team)) put(m, 1, Math.max(0.78, metresPerPixel * 9.5), 1);
    for (const v of vehicles) {
      put(v, 0, v.length * 0.62, 0.5);
      if (v.own && chosen.has(v.team)) put(v, 1, v.length * 0.66, 0.9);
    }
    this.spots.instanceCount = n;
    this.spot.needsUpdate = this.look.needsUpdate = this.rises[0].needsUpdate = this.rises[1].needsUpdate = true;
    this.zone(want.zones);
    this.sight(want.sight, dt);
  }

  private zone(zones: BattleScene['overlay']['zones']): void {
    const key = zones.map((z) => z.tone + z.outline.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join()).join('|');
    if (key === this.zoneKey) return;
    this.zoneKey = key;
    this.zones.visible = zones.length > 0;
    const pos: number[] = [];
    const inn: number[] = [];
    const tone: number[] = [];
    const index: number[] = [];
    for (const z of zones) {
      const area = z.outline.reduce((a, p, i) => { const q = z.outline[(i + 1) % z.outline.length]!; return a + p.x * q.y - q.x * p.y; }, 0);
      const turn = area > 0 ? 1 : -1;
      z.outline.forEach((p, i) => {
        const q = z.outline[(i + 1) % z.outline.length]!;
        const l = Math.hypot(q.x - p.x, q.y - p.y);
        if (l < 0.01) return;
        const nx = (-(q.y - p.y) / l) * turn;
        const ny = ((q.x - p.x) / l) * turn;
        const steps = Math.max(1, Math.ceil(l / 3));
        // No line along the edge of the map: nobody can go there anyway.
        const rim = (a: Vec2) => a.x < 1 || a.y < 1 || a.x > this.map.width - 1 || a.y > this.map.height - 1;
        const edge = rim(p) && rim(q) && (Math.abs(p.x - q.x) < 1 || Math.abs(p.y - q.y) < 1) ? 0 : 1;
        for (let k = 0; k <= steps; k++) {
          const x = p.x + ((q.x - p.x) * k) / steps;
          const y = p.y + ((q.y - p.y) * k) / steps;
          for (const d of [0, 1.5, 6]) {
            const a = { x: x + nx * d, y: y + ny * d };
            pos.push(a.x, groundHeight(this.map, a.x, a.y) + 0.12, -a.y);
            inn.push(d / 6, edge);
            tone.push(...TONES[z.tone]);
          }
          if (k > 0) {
            const b = pos.length / 3 - 6;
            for (const r of [0, 1]) index.push(b + r, b + r + 1, b + r + 4, b + r, b + r + 4, b + r + 3);
          }
        }
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aIn', new THREE.Float32BufferAttribute(inn, 2));
    g.setAttribute('aTone', new THREE.Float32BufferAttribute(tone, 3));
    g.setIndex(index);
    this.zones.geometry.dispose();
    this.zones.geometry = g;
  }

  /** Asks the rules what can be seen, a little in every frame: first a rough picture, then a fine one. */
  private sight(want: BattleScene['overlay']['sight'], dt: number): void {
    const on = this.env.uSightOn;
    if (!want) {
      on.value = Math.max(0, on.value - dt * 5);
      this.sightKey = '';
      return;
    }
    const key = `${want.from.x.toFixed(1)},${want.from.y.toFixed(1)},${want.eyeHeight}`;
    if (key !== this.sightKey) {
      this.sightKey = key;
      this.step = 0;
      this.fine = false;
    }
    if (this.step < 0) { on.value = Math.min(1, on.value + dt * 6); return; }
    if (this.step === 0 && !this.fine) this.box = { x: want.from.x - this.box.size / 2, y: want.from.y - this.box.size / 2, size: Math.min(640, Math.max(this.map.width, this.map.height)) };
    const cell = this.box.size / SIDE;
    const jump = this.fine ? 1 : 4;
    const across = SIDE / jump;
    const until = performance.now() + 5;
    const b = { x: want.from.x - this.box.size / 2, y: want.from.y - this.box.size / 2 };
    while (this.step < across * across) {
      const i = (this.step % across) * jump;
      const j = Math.floor(this.step / across) * jump;
      const at = { x: b.x + (i + jump / 2) * cell, y: b.y + (j + jump / 2) * cell };
      const inside = at.x > 0 && at.y > 0 && at.x < this.map.width && at.y < this.map.height;
      const v = inside ? Math.round(Math.min(1, Math.max(0, want.clear(at))) * 255) : 0;
      // The picture counts from the north, because z grows to the south.
      for (let y = 0; y < jump; y++) for (let x = 0; x < jump; x++) this.work[(SIDE - 1 - j - y) * SIDE + i + x] = v;
      this.step++;
      if (this.step % 24 === 0 && performance.now() > until) return;
    }
    this.light.set(this.work);
    this.texture.needsUpdate = true;
    this.env.uSightBox.value.set(b.x, -(b.y + this.box.size), this.box.size, this.box.size);
    on.value = Math.min(1, on.value + dt * 6 + 0.15);
    if (this.fine) this.step = -1;
    else {
      this.fine = true;
      this.step = 0;
    }
  }
}
