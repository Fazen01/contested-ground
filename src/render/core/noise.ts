import * as THREE from 'three';

/**
 * Chance numbers for shaders come from a small picture (256 x 256) instead of being worked out. A hash needs whole-number multiplications, which
 * Radeon chips do at a quarter of their speed, and which make Windows take very long to prepare a shader. One texel holds the numbers of the
 * four corners of a cell, two bytes for each, so one look is enough for any kind of noise. It repeats after 256 cells.
 */
const SIDE = 256;
let table: THREE.DataTexture | null = null;
export function lattice(): THREE.DataTexture {
  if (table) return table;
  const own = new Uint16Array(SIDE * SIDE);
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) own[y * SIDE + x] = Math.floor(hash01(x, y, 77) * 65536);
  const data = new Uint16Array(SIDE * SIDE * 4);
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([dx, dy], k) => { data[(y * SIDE + x) * 4 + k] = own[((y + dy!) % SIDE) * SIDE + ((x + dx!) % SIDE)]!; });
  }
  table = new THREE.DataTexture(data, SIDE, SIDE, THREE.RGBAIntegerFormat, THREE.UnsignedShortType);
  table.internalFormat = 'RGBA16UI';
  table.minFilter = table.magFilter = THREE.NearestFilter;
  table.needsUpdate = true;
  return table;
}

/** Noise for shaders. Every material that uses it needs uLattice: { value: lattice() }. */
export const NOISE_GLSL = /* glsl */ `
uniform highp usampler2D uLattice;
uvec4 corners(vec2 cell) { return texelFetch(uLattice, ivec2(cell) & ${SIDE - 1}, 0); }
float hash1(vec2 cell) { return float(corners(cell).r) * (1.0 / 65535.0); }
vec2 hash2(vec2 cell) { uint n = corners(cell).r; return vec2(float(n & 255u), float(n >> 8)) * (1.0 / 255.0); }
vec3 hash3(vec2 cell) { uvec4 n = corners(cell); return vec3(float(n.r & 255u), float(n.r >> 8), float(n.a & 255u)) * (1.0 / 255.0); }
/** Smooth noise, 0 to 1. */
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec4 v = vec4(corners(i));
  vec2 m = mix(v.xz, v.yw, f.x);
  return mix(m.x, m.y, f.y) * (1.0 / 65535.0);
}
/** Gradient noise, about -1 to 1. No blocky look, for shapes that must feel natural. */
float gnoise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  uvec4 n = corners(i);
  vec4 gx = vec4(n & 255u) * (1.0 / 127.5) - 1.0, gy = vec4(n >> 8) * (1.0 / 127.5) - 1.0;
  vec4 d = gx * vec4(f.x, f.x - 1.0, f.x, f.x - 1.0) + gy * vec4(f.y, f.y, f.y - 1.0, f.y - 1.0);
  vec2 m = mix(d.xz, d.yw, u.x);
  return 1.15 * mix(m.x, m.y, u.y);
}
const mat2 TURN = mat2(0.8, 0.6, -0.6, 0.8);
float fbm(vec2 p, int octaves) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < octaves; i++) { s += a * gnoise(p); p = TURN * p * 2.03 + 17.3; a *= 0.5; }
  return s;
}
/** Nearest point in a scattered grid: x = distance, y = second distance, zw = its random numbers. */
vec4 cells(vec2 p, float jitter) {
  vec2 i = floor(p), f = p - i;
  vec4 best = vec4(9.0, 9.0, 0.0, 0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y);
    vec3 r = hash3(i + g);
    vec2 d = g + 0.5 + (r.xy - 0.5) * jitter - f;
    float l = dot(d, d);
    if (l < best.x) best = vec4(l, best.x, r.z, r.x); else if (l < best.y) best.y = l;
  }
  best.xy = sqrt(best.xy);
  return best;
}
`;

/** The same kind of noise on the processor, for placing things. */
export function hash01(x: number, y: number, seed = 0): number {
  let n = Math.imul(x | 0, 1597334673) ^ Math.imul(y | 0, 3812015801 | 0) ^ Math.imul(seed | 0, 2654435761 | 0);
  n = Math.imul(n ^ (n >>> 15), 2246822519 | 0);
  n = Math.imul(n ^ (n >>> 13), 3266489917 | 0);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function noise01(x: number, y: number, seed = 0): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let fx = x - ix;
  let fy = y - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = hash01(ix, iy, seed);
  const b = hash01(ix + 1, iy, seed);
  const c = hash01(ix, iy + 1, seed);
  const d = hash01(ix + 1, iy + 1, seed);
  return a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy;
}

/** Works out colours written as K(r, g, b) here, once, instead of leaving a power function to the shader compiler hundreds of times. */
export const folded = (glsl: string): string =>
  glsl.replace(/\bK\((\d+\.\d*), (\d+\.\d*), (\d+\.\d*)\)/g, (_, ...c: string[]) => `vec3(${c.slice(0, 3).map((v) => ((Number(v) / 255) ** 2.2).toFixed(5)).join(', ')})`);
