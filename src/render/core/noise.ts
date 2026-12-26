/** Noise for shaders. Whole-number hashing, so every graphics card gives the same picture. */
export const NOISE_GLSL = /* glsl */ `
uint hashU(uvec2 p) {
  p = p * uvec2(1597334673u, 3812015801u);
  uint n = (p.x ^ p.y) * 1597334673u;
  n ^= n >> 15; n *= 2246822519u; n ^= n >> 13;
  return n;
}
float hash1(vec2 cell) { return float(hashU(uvec2(ivec2(cell) + 32768))) * (1.0 / 4294967295.0); }
vec2 hash2(vec2 cell) {
  uint n = hashU(uvec2(ivec2(cell) + 32768));
  return vec2(float(n & 65535u), float(n >> 16)) * (1.0 / 65535.0);
}
vec3 hash3(vec2 cell) {
  uint n = hashU(uvec2(ivec2(cell) + 32768));
  uint m = n * 3266489917u; m ^= m >> 16;
  return vec3(float(n & 65535u), float(n >> 16), float(m & 65535u)) * (1.0 / 65535.0);
}
/** Smooth noise, 0 to 1. */
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash1(i), hash1(i + vec2(1, 0)), f.x), mix(hash1(i + vec2(0, 1)), hash1(i + vec2(1, 1)), f.x), f.y);
}
/** Gradient noise, about -1 to 1. No blocky look, for shapes that must feel natural. */
float gnoise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 a = hash2(i) * 2.0 - 1.0, b = hash2(i + vec2(1, 0)) * 2.0 - 1.0;
  vec2 c = hash2(i + vec2(0, 1)) * 2.0 - 1.0, d = hash2(i + vec2(1, 1)) * 2.0 - 1.0;
  return 1.15 * mix(mix(dot(a, f), dot(b, f - vec2(1, 0)), u.x), mix(dot(c, f - vec2(0, 1)), dot(d, f - vec2(1, 1)), u.x), u.y);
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
