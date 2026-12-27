import * as THREE from 'three';
import type { BattleMap } from '../../shared/index.ts';
import { createRng } from '../../shared/index.ts';
import { groundHeight } from '../core/height.ts';
import type { Env } from '../core/light.ts';
import { litMaterial } from '../core/light.ts';

/** Real blades of grass, for pictures taken at eye level. From the air the painted ground is better. */
export function grassBlades(map: BattleMap, env: Env, at: { x: number; y: number }, reach: number, count: number, winter: boolean): THREE.Mesh {
  const rng = createRng(77);
  const pos: number[] = [];
  const base: number[] = [];
  const index: number[] = [];
  // One tuft: a dozen bent blades.
  for (let k = 0; k < 13; k++) {
    const a = rng.range(0, 6.283);
    const r = rng.range(0, 0.055);
    const h = rng.range(0.05, 0.15) * (k % 5 === 0 ? 1.7 : 1);
    const w = rng.range(0.0022, 0.0045);
    const lean = rng.range(0.2, 0.9) * h;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const n = pos.length / 3;
    const p = (l: number, up: number, side: number) => pos.push(c * (r + l) - s * side, up, s * (r + l) + c * side);
    p(0, 0, -w); p(0, 0, w); p(lean * 0.4, h * 0.62, w * 0.75); p(lean * 0.4, h * 0.62, -w * 0.75); p(lean, h, 0);
    const t = rng.next();
    for (const v of [0, 0, 0.6, 0.6, 1]) base.push(v, t);
    index.push(n, n + 1, n + 2, n, n + 2, n + 3, n + 3, n + 2, n + 4);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aBase', new THREE.Float32BufferAttribute(base, 2));
  g.setIndex(index);
  const spots = new Float32Array(count * 4);
  const looks = new Float32Array(count * 2);
  let n = 0;
  while (n < count) {
    // Thicker where the camera looks.
    const r = reach * rng.next() ** 0.72;
    const a = rng.range(0, 6.283);
    const x = at.x + Math.cos(a) * r;
    const y = at.y + Math.sin(a) * r;
    spots.set([x, groundHeight(map, x, y), -y, rng.range(0, 6.283)], n * 4);
    looks.set([rng.range(0.7, 1.35) * (r > 9 ? 1.4 : 1), rng.next()], n * 2);
    n++;
  }
  g.setAttribute('aSpot', new THREE.InstancedBufferAttribute(spots, 4));
  g.setAttribute('aLook', new THREE.InstancedBufferAttribute(looks, 2));
  g.instanceCount = count;
  const mesh = new THREE.Mesh(g, litMaterial(env, {
    side: THREE.DoubleSide,
    uniforms: { uCold: { value: winter ? 1 : 0 } },
    vertex: `in vec2 aBase; in vec4 aSpot; in vec2 aLook; out vec3 vW; out vec3 vK;
      void main() {
        float c = cos(aSpot.w), s = sin(aSpot.w);
        vec3 p = position * aLook.x;
        p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
        p.xz += uWind * aBase.x * aBase.x * (0.012 + 0.010 * sin(uTime * 2.1 + aSpot.x * 1.7 + aSpot.z * 1.1));
        vW = p + aSpot.xyz; vK = vec3(aBase, aLook.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
      }`,
    fragment: `in vec3 vW; in vec3 vK; uniform float uCold; layout(location = 0) out vec4 o;
      void main() {
        vec3 c = mix(vec3(0.050, 0.070, 0.022), vec3(0.135, 0.158, 0.055), vK.x * 0.8 + vK.y * 0.3);
        c = mix(c, vec3(0.30, 0.26, 0.13), step(0.8, vK.y) * vK.x * 0.8);
        c *= 0.8 + 0.4 * vK.z;
        c = mix(c, vec3(0.30, 0.25, 0.17), uCold * 0.8);
        float sun = sunlit(vW, vec3(0.0, 1.0, 0.0));
        vec3 l = uSunCol * sun * (0.30 + 0.45 * vK.x) + uSkyCol * (0.3 + 0.6 * vK.x) + uBounce * 0.5;
        o = vec4(develop(c * l, vW), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}
