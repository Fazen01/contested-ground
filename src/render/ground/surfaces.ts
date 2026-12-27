/**
 * What the ground is made of, seen from an aeroplane. World metres in, colour, height and wetness out.
 * Colours are written as they look on a photo (sRGB) and turned into light values by K().
 */
export const SURFACES_GLSL = /* glsl */ `
struct Mat { vec3 c; float h; float g; };
uniform float uTexel, uWinter;
/** 1 where a side road runs out into the main road: no ruts there, the wheels turn every way. */
float gOut = 0.0;
float gBig, gMid, gSm, gFine;

float vis(float size) { return clamp(size / uTexel * 0.42 - 0.6, 0.0, 1.0); }
vec3 K(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
float sq(float x) { return x * x; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float combed(vec2 p, float k, float wide, float along) {
  vec2 q = rot(k * 0.31416) * p + k * 7.3;
  return gnoise(vec2(q.x / along, q.y / wide)) * 0.65 + gnoise(vec2(q.x / along * 1.7 + 9.0, q.y / wide * 1.9)) * 0.5;
}
/**
 * Hair-like texture: grass and straw lying in direction a. Turning the pattern itself by an angle that changes from
 * place to place would bend it into rings, so it fades between a few straight combings instead.
 */
float strands(vec2 p, float a, float wide, float along) {
  float v = vis(wide * 2.2);
  if (v <= 0.0) return 0.0;
  float k = a / 0.31416, w = smoothstep(0.2, 0.8, fract(k));
  return v * (combed(p, floor(k), wide, along) * (1.0 - w) + combed(p, floor(k) + 1.0, wide, along) * w) / sqrt(w * w + (1.0 - w) * (1.0 - w));
}
float flow(vec2 p) { return gnoise(p / 5.5 + 3.7) * 2.4 + gnoise(p / 1.7) * 0.9; }

Mat grass(vec2 p, vec4 f, float lushness) {
  float dry = 0.36 + gBig * 0.85 + gMid * 0.62 + (f.z - 0.5) * 0.7 - lushness;
  vec3 c = mix(K(64.0, 75.0, 44.0), K(88.0, 93.0, 58.0), smoothstep(0.0, 0.45, dry));
  c = mix(c, K(124.0, 116.0, 80.0), smoothstep(0.5, 1.1, dry));
  c = mix(c, c * vec3(0.9, 1.04, 0.86), f.w);
  // Tussocks that the cows leave: in patches, of very different size.
  float rough = smoothstep(-0.12, 0.35, gnoise(p / 7.5 + 12.0) + gSm * 0.25 + f.w * 0.3 - 0.15);
  vec4 t = cells(p * 0.9 + vec2(gSm, gFine) * 0.5, 1.0);
  float tuft = (1.0 - smoothstep(0.0, 0.25 + t.w * 0.45, t.x + gFine * 0.12)) * smoothstep(0.35, 1.0, t.z) * smoothstep(0.0, 0.12, t.y - t.x) * vis(0.9) * rough;
  float h = tuft * 0.15 + gSm * 0.04;
  c = mix(c, mix(c * vec3(0.82, 0.88, 0.74), K(122.0, 122.0, 74.0), step(0.55, t.w) * 0.8), tuft * 0.55);
  vec4 d = cells(p / 6.3 + 40.0, 0.9);
  float ring = step(0.6, d.z) * exp(-sq(d.x * 6.3 / (0.45 + d.w * 0.5)));
  c = mix(c, K(56.0, 72.0, 36.0), ring * 0.65);
  h += ring * 0.08;
  // Grazed unevenly: cropped lawns beside rougher, darker growth. Only the rough parts are lumpy, or the whole field would look like a towel.
  float graze = gnoise(p / 4.3 + 71.0) * 0.6 + gnoise(p / 1.9 + 13.0) * 0.45 + gFine * 0.2;
  float shaggy = 0.10 + 0.9 * smoothstep(0.12, -0.38, graze + gnoise(p / 9.0 + 5.0) * 0.55);
  float m = (gnoise(p * 3.1 + 5.0) * vis(0.32) * 0.6 + gnoise(p * 1.45 + 25.0) * vis(0.7) * 0.5) * shaggy;
  Look b = grass_(p, uTexel);
  float s = b.h * 9.0;
  c *= mix(vec3(1.0), b.c, 0.92) * (1.0 + m * 0.34);
  c *= 1.0 + graze * 0.24;
  c = mix(c, c * vec3(1.16, 1.06, 0.92), smoothstep(0.1, 0.6, graze) * 0.6);
  h += max(-graze, 0.0) * 0.05;
  // Narrow ways that cattle have trodden, a line here and there that starts and ends in the grass.
  float way = gnoise(rot(f.w * 3.0) * p / vec2(58.0, 19.0) + vec2(gMid, gBig) * 0.35 + f.zw * 40.0);
  float cow = (1.0 - smoothstep(0.004, 0.015, abs(way) + gFine * 0.003)) * smoothstep(0.0, 0.35, gnoise(p / 26.0 + f.wz * 30.0 + 7.0)) * vis(0.35);
  c = mix(c, K(130.0, 119.0, 84.0) * (1.0 + s * 0.3), cow * 0.42);
  h -= cow * 0.04;
  // Bare, trodden spots and yellowed grass.
  float thin = smoothstep(0.42, 0.75, gnoise(p / 1.3 + 33.0) + gMid * 0.7 + m * 0.35);
  c = mix(c, K(132.0, 114.0, 82.0) * (1.0 + s * 0.4), thin * 0.42);
  h += b.h * (0.55 + 0.3 * shaggy) * (1.0 - thin * 0.5) + m * 0.09 - thin * 0.02;
  // Daisies and buttercups.
  float fl = smoothstep(0.93, 0.98, noise(p * 13.0)) * smoothstep(0.05, 0.4, gnoise(p / 3.8 + 60.0)) * vis(0.09);
  c = mix(c, mix(K(222.0, 218.0, 200.0), K(205.0, 176.0, 62.0), step(0.62, f.w + gBig * 0.5)), fl * 0.75);
  return Mat(c, h, 0.05);
}
/** Plants that stand in clumps: x = height of the clump from 0 to 1, y and z = chance numbers of the clump. */
vec3 clumps(vec2 p, float size) {
  vec4 t = cells(p / size + gnoise2(p / size * 1.3) * 0.35, 1.0);
  return vec3((1.0 - smoothstep(0.1, 0.85, t.x)) * (0.55 + t.z * 0.45) * vis(size), t.z, t.w);
}
Mat meadow(vec2 p, vec4 f) {
  float n = 0.5 + gMid * 0.75 + gSm * 0.28 + (f.z - 0.5) * 0.45;
  vec3 c = mix(K(96.0, 104.0, 54.0), K(138.0, 130.0, 78.0), smoothstep(0.15, 0.95, n));
  c = mix(c, K(158.0, 141.0, 98.0), smoothstep(0.75, 1.25, n + gFine * 0.2) * 0.8);
  Look b = meadow_(p, uTexel);
  // Clumps, thick in some places and hardly there in others.
  vec3 k = clumps(p + 31.0, 0.95);
  float rough = smoothstep(-0.35, 0.3, gnoise(p / 5.3 + 17.0) + gSm * 0.35);
  k.x *= 0.2 + 0.6 * rough;
  c *= 1.0 + (k.y - 0.5) * 0.36 * k.x;
  c = mix(c, c * vec3(1.18, 1.1, 0.98), step(0.7, k.z) * k.x);
  c *= mix(vec3(1.0), b.c, 0.95) * (1.0 + gnoise(p * 1.7) * 0.16);
  // Docks and thistles, darker than the grass.
  vec4 t = cells(p * 0.62 + 5.0, 1.0);
  float patchy = gnoise(p / 8.7 + 41.0) + gSm * 0.3;
  float weed = step(0.97 - smoothstep(-0.1, 0.5, patchy) * 0.4, t.z) * (1.0 - smoothstep(0.05, 0.14 + t.w * 0.34, t.x + gFine * 0.1 + gSm * 0.05));
  c = mix(c, mix(K(76.0, 90.0, 46.0), K(112.0, 112.0, 62.0), fract(t.z * 23.0)) * b.c, weed * 0.62);
  // July: the seed heads have ripened, the green below them is no longer fresh.
  c = mix(dot(c, vec3(0.3, 0.6, 0.1)) * vec3(1.16, 1.0, 0.66), c, 0.62);
  // Wind and rain have combed it in long sweeps, all much the same way, and laid it flat in places: pale and smooth, with a darker edge where it still stands.
  vec2 w = rot(0.62) * (p + gnoise2(p / 19.0 + 3.0) * 5.0 + gnoise2(p / 5.0) * 0.8);
  float comb = gnoise(w / vec2(7.0, 2.6) + 5.0) * 0.6 + gnoise(w / vec2(2.6, 0.9) + 50.0) * 0.4 * vis(0.6);
  float laid = smoothstep(0.16, 0.36, gnoise(w / vec2(13.0, 7.0) + 80.0) * 0.8 + comb * 0.3 + gSm * 0.12), rim = laid * (1.0 - laid) * 4.0;
  c *= 1.0 + comb * 0.17 - rim * 0.1;
  c = mix(c, c * vec3(1.17, 1.12, 1.02), laid);
  return Mat(c, 0.24 + (k.x * 0.10 + b.h * 0.32) * (1.0 - laid * 0.6) + comb * 0.02 + gSm * 0.06 + weed * 0.12 - laid * 0.12, 0.04);
}
/** Tufts of long grass, close together or not, with the short meadow showing between them. */
Mat tufty(vec2 p, vec4 f) {
  Mat g = grass(p, f, 0.03), m = meadow(p, f);
  // Soft patches, never a sheet with holes in it.
  float k = smoothstep(-0.12, 0.34, gnoise(p / 2.1 + 77.0) * 0.8 + gnoise(p / 0.75 + 33.0) * 0.5 + gFine * 0.35 + 0.04);
  // Same grass as around it, only longer: a little paler at the tips.
  vec3 c = mix(g.c, m.c * vec3(0.86, 0.95, 0.80), 0.72);
  return Mat(mix(g.c, c, k), mix(g.h, m.h * 0.45, k), mix(g.g, m.g, k));
}
/** What grows where nobody mows: nettles, long grass, cow parsley. */
Mat verge(vec2 p, vec4 f) {
  Mat m = meadow(p, f);
  vec3 k = clumps(p + 9.0, 0.62);
  float leaf = (noise(p * 11.0) - 0.5) * vis(0.1) * 1.3 + (noise(p * 5.5 + 7.0) - 0.5) * vis(0.2);
  float nettle = k.x * smoothstep(0.35, 0.6, k.z + gSm * 0.5 + gMid * 0.4);
  m.c *= vec3(0.86, 0.95, 0.78);
  m.c = mix(m.c, mix(K(58.0, 76.0, 36.0), K(84.0, 98.0, 50.0), k.y) * (1.0 + leaf * 0.9), clamp(nettle * 1.25, 0.0, 0.9));
  m.h += nettle * (0.24 + leaf * 0.25);
  // The white plates of cow parsley and elder.
  vec4 t = cells(p * 3.1 + 21.0, 1.0);
  float plate = step(0.5, t.z) * (1.0 - smoothstep(0.16, 0.3 + t.w * 0.08, t.x)) * smoothstep(0.16, 0.34, gnoise(p / 3.1 + 44.0) + gSm * 0.2) * vis(0.12);
  m.c = mix(m.c, K(196.0, 196.0, 170.0) * (0.7 + noise(p * 24.0) * 0.5), plate * 0.6);
  m.h += plate * 0.12;
  // Seen from the air rank growth is dull and dark beside a meadow, not brighter.
  m.c = mix(dot(m.c, vec3(0.3, 0.6, 0.1)) * vec3(1.02, 1.02, 0.78), m.c, 0.72) * 0.92;
  return m;
}
Mat wheat(vec2 p, vec4 f) {
  float a = f.y * 3.14159;
  vec2 q = rot(a) * p;
  q.y += gnoise(vec2(q.x / 9.0, q.y / 30.0)) * 0.35;
  // Ripens unevenly: gold on the dry rises, still green in the hollows and under the trees.
  float n = 0.48 + gBig * 0.75 + gMid * 0.8 + (f.z - 0.5) * 0.5;
  vec3 c = mix(K(128.0, 129.0, 70.0), K(172.0, 149.0, 86.0), smoothstep(0.05, 0.75, n));
  c = mix(c, K(188.0, 162.0, 102.0), smoothstep(0.8, 1.3, n));
  // Drill rows, and the slightly different passes of the seed drill with a gap where two passes meet.
  Look b = wheat_(q.yx, uTexel);
  float lane = q.y / 2.4;
  float pass = hash1(vec2(floor(lane), 3.0)) - 0.5, meet = smoothstep(0.44, 0.5, abs(fract(lane) - 0.5)) * vis(0.3) * (0.6 + gSm);
  c *= 1.0 + pass * 0.13 - meet * 0.2;
  // Wind and rain have laid parts of it flat, in swirls with soft edges. Thin and thick patches show the soil below.
  float w = fbm(p / 13.0 + f.zw * 30.0, 4);
  float laid = smoothstep(0.16, 0.34, w + gSm * 0.1 + gFine * 0.03);
  Look flat1 = straw_(p, uTexel * 0.6);
  float sway = gnoise(p / 1.6 + 30.0) * 0.6 + gnoise(vec2(q.x / 4.2, q.y / 1.1) + 8.0) * 0.6;
  float thick = fbm(p / vec2(21.0, 9.0) + f.wz * 17.0, 3);
  c *= 1.0 + thick * 0.55 + gSm * 0.12 + sway * 0.16;
  c = mix(c, K(118.0, 118.0, 64.0), smoothstep(0.05, 0.4, -thick - gMid * 0.3) * 0.6);
  c = mix(c * mix(vec3(1.0), b.c, 0.9), c * 1.06 * mix(vec3(1.0), flat1.c, 0.8) + 0.006, laid);
  float ear = gnoise(p * 2.6) * vis(0.38) * 0.35 + gnoise(p * 1.1 + 40.0) * 0.35;
  c *= 1.0 + ear * mix(0.5, 0.3, laid);
  vec4 t = cells(p * 0.8 + 11.0, 1.0);
  float poppy = step(0.86, t.z) * (1.0 - smoothstep(0.05, 0.1, t.x)) * smoothstep(0.0, 0.3, gnoise(p / 7.0 + 21.0)) * vis(0.12);
  c = mix(c, K(150.0, 52.0, 36.0), poppy * 0.75);
  return Mat(c, mix(1.04 + thick * 0.14 + sway * 0.10, 0.55, laid) + ear * 0.12 + mix(b.h * 0.42, flat1.h * 0.9, laid) - meet * 0.12 + gSm * 0.07, 0.03);
}
/** A hay meadow after the scythe or the mower: pale turf in stripes, and the hay in rows, in small heaps, or already carted away. */
Mat stubble(vec2 p, vec4 f) {
  vec2 q = rot(f.y * 3.14159) * p;
  q.y += gnoise(vec2(q.x / 26.0, q.y / 60.0)) * 1.3 + gnoise(vec2(q.x / 7.0, q.y / 15.0) + 4.0) * 0.22;
  float n = 0.5 + gMid * 0.75 + gBig * 0.5 + gSm * 0.2 + (f.z - 0.5) * 0.25;
  vec3 c = mix(K(120.0, 115.0, 72.0), K(156.0, 142.0, 100.0), smoothstep(0.05, 0.95, n));
  // Damp places are green again after a week.
  c = mix(c, K(90.0, 100.0, 57.0), smoothstep(0.08, 0.6, gnoise(p / 9.5 + 27.0) * 0.8 + gSm * 0.3 + gFine * 0.12) * 0.62);
  // Each pass of the mower lays the stalks the other way, so it catches the light differently.
  float lane = q.y / 1.4, at = floor(lane);
  float way = mod(at, 2.0) * 2.0 - 1.0;
  Look b = grass_(p, uTexel), hayb = straw_(p, uTexel);
  float s = b.h * 8.0, m = gnoise(p * 2.6 + 5.0) * vis(0.4) * 0.45;
  float edge = smoothstep(0.42, 0.5, abs(fract(lane) - 0.5)) * vis(0.25);
  c *= 1.0 + way * 0.055 + (hash1(vec2(at, 5.0)) - 0.5) * 0.10 + m * 0.3 + edge * 0.12 * (0.5 + gSm);
  c *= mix(vec3(1.0), b.c, 0.6);
  float h = 0.06 + b.h * 0.4 + m * 0.03 + edge * 0.025;
  // Hay: k = how much lies here, up = how high.
  float k = 0.0, up = 0.0, rag = gFine * 0.55 + gnoise(p * 4.1 + 9.0) * 0.5;
  if (f.z < 0.42) {
    float gap = 3.1 + f.w * 1.1, u = q.y / gap + gnoise(vec2(q.x / 5.5, floor(q.y / gap) * 3.7)) * 0.07, row = floor(u);
    float d = abs(fract(u) - 0.5) * gap, full = smoothstep(-0.46, -0.26, gnoise(vec2(q.x / 5.2, row * 5.3 + 2.0)) + gnoise(vec2(q.x / 1.3, row * 3.1)) * 0.3 + rag * 0.18);
    float wide = 0.44 + 0.13 * gnoise(vec2(q.x / 1.9, row * 9.1)) + 0.10 * gnoise(vec2(q.x / 0.6, row * 4.7)) + 0.12 * gnoise(p / 6.0 + 14.0);
    k = (1.0 - smoothstep(wide * 0.5, wide * 1.35, d + rag * 0.34)) * full;
    up = k * k * (0.17 + rag * 0.10);
  } else if (f.z < 0.74) {
    vec2 g = vec2(4.6 + f.w * 1.6, 4.2), id = floor(q / g);
    vec3 r = hash3(id + 17.0);
    vec2 o = q - (id + 0.5) * g - (r.xy - 0.5) * vec2(2.2, 1.3);
    float turn1 = atan(o.y, o.x), shag = gnoise(vec2(turn1 * 5.0, length(o) * 1.6) + id * 7.0) * 0.6 + gnoise(vec2(turn1 * 13.0, length(o) * 3.0) + id * 3.0) * 0.4;
    float size = (0.50 + r.z * 0.38) * step(0.2, fract(r.z * 7.3)), d = length(o * vec2(1.0, 0.8 + r.x * 0.45)) + rag * 0.10 + shag * 0.2;
    float dome = clamp(1.0 - sq(d / max(size, 0.01)), 0.0, 1.0);
    k = max(smoothstep(0.0, 0.22, dome), (1.0 - smoothstep(size, size + 0.75, d + rag * 0.3)) * 0.38);
    up = pow(dome, 0.7) * 0.6 * (0.9 + rag * 0.25 + shag * 0.35) + k * 0.03;
  }
  // What the rake has left behind.
  float left = smoothstep(0.30, 0.62, gnoise(vec2(q.x / 2.3, q.y / 0.45)) * 0.7 + gnoise(p / 0.8 + 51.0) * 0.35 + gMid * 0.3) * vis(0.3);
  k = max(k, left * 0.42);
  vec3 hay = mix(K(138.0, 127.0, 84.0), K(184.0, 166.0, 114.0), clamp(0.5 + gMid * 0.6 + rag * 0.4 + (f.w - 0.5) * 0.4, 0.0, 1.0));
  hay *= mix(vec3(1.0), hayb.c, 1.05) * (1.0 + gnoise(p * 5.0 + 3.0) * 0.2);
  return Mat(mix(c, hay, k * 0.92), h + up + left * 0.03 + hayb.h * k * 0.8, 0.03);
}
Mat soil(vec2 p, float damp) {
  vec3 c = mix(K(142.0, 124.0, 97.0), K(91.0, 78.0, 61.0), clamp(damp, 0.0, 1.0));
  c = mix(c, c * vec3(1.05, 0.98, 0.9), smoothstep(-0.3, 0.4, gBig));
  Look b = soil_(p, uTexel);
  c *= mix(vec3(1.0), b.c, 0.9) * (1.0 + gFine * 0.08);
  return Mat(c, b.h * 0.85, 0.08 + damp * 0.1);
}
Mat ploughed(vec2 p, vec4 f) {
  vec2 q = rot(f.y * 3.14159) * p;
  // Horses do not walk along a ruler.
  q.y += gnoise(vec2(q.x / 14.0, q.y / 40.0)) * 0.5 + gnoise(vec2(q.x / 3.3, q.y / 5.0)) * 0.09;
  float damp = 0.35 + gMid * 0.7 + gBig * 0.5 + (f.z - 0.5) * 0.5;
  Mat m = soil(p, damp);
  float line = floor(q.y / 0.36), u = fract(q.y / 0.36 + gFine * 0.08), own = hash1(vec2(line, 4.0)), along = q.x + own * 40.0;
  // Every slice that the share has turned over breaks into lumps, lies higher or lower than the next, and in places rain and frost have levelled them all.
  float lump = gnoise(vec2(along / 0.62, line * 3.1)), hold = clamp(0.62 + gnoise(vec2(along / 3.1, line * 1.7)) * 0.75 + gnoise(p / 5.3 + 31.0) * 0.8 + gMid * 0.4, 0.06, 1.15);
  float ridge = smoothstep(0.0, 0.55 + lump * 0.25, u) * smoothstep(1.0, 0.72, u) * (0.82 + lump * 0.5) * hold * vis(0.32);
  float land = smoothstep(0.42, 0.5, abs(fract(q.y / 9.5) - 0.5));
  m.c *= 0.90 + ridge * 0.22 - land * 0.16 + (own - 0.5) * 0.09 * hold;
  // Dry on top, dark below.
  m.c = mix(m.c, m.c * vec3(0.78, 0.76, 0.74), (1.0 - ridge) * hold * 0.35 * vis(0.32));
  m.h = m.h * 1.2 + ridge * 0.12 - land * 0.12;
  Look rest = straw_(p, uTexel);
  float weed = smoothstep(0.45, 0.75, noise(p * 2.7) + gMid * 0.5 - 0.14);
  m.c = mix(m.c, K(92.0, 98.0, 54.0), weed * 0.22);
  // Stubble that was not turned under.
  m.c = mix(m.c, K(146.0, 128.0, 90.0) * rest.c, smoothstep(0.32, 0.62, gnoise(vec2(q.x / 2.1, q.y / 0.5) + 17.0) + rest.h * 2.0) * 0.42);
  return m;
}
/** Potatoes, beets, cabbages. Drilled four rows at a time, never quite straight, and grown as the soil and the weather let them. */
Mat rowCrop(vec2 p, vec4 f, float gap, vec3 leaf, float tall) {
  vec2 q = rot(f.y * 3.14159) * p;
  q.y += gnoise(vec2(q.x / 18.0, q.y / 40.0)) * 0.5 + gnoise(vec2(q.x / 5.0, q.y / 9.0) + 31.0) * 0.12;
  q.y += (hash1(vec2(floor(q.y / (gap * 4.0)), 51.0)) - 0.5) * gap * 0.22;
  Mat m = soil(p, 0.45 + gMid * 0.6);
  // Lush here, thin and yellow there, and in some places drowned or eaten.
  float vigour = gnoise(p / 8.5 + f.zw * 30.0) * 0.6 + gMid * 0.45 + gBig * 0.35 + gSm * 0.16;
  float line = floor(q.y / gap), across = (fract(q.y / gap) - 0.5) * gap, pace = gap * 0.62;
  float along = q.x / pace + hash1(vec2(line, 7.0)) * 9.0, id = floor(along);
  float best = 0.0; vec3 r = vec3(0.5);
  // Its neighbours in the row too, so that plants grow into each other instead of being cut off where the next one begins.
  for (int i = -1; i <= 1; i++) {
    vec3 k = hash3(vec2(id + float(i), line));
    vec2 d = vec2((along - (id + float(i) + 0.5 + (k.x - 0.5) * 0.55)) * pace, across + (k.y - 0.5) * gap * 0.16);
    float size = gap * (0.36 + k.z * 0.24) * clamp(0.92 + vigour * 0.75, 0.25, 1.2) * step(0.07 - vigour * 0.12, fract(k.z * 17.0));
    float l = length(d), a = atan(d.y, d.x);
    // Leaves stand out all round, each plant in its own way.
    size *= 0.86 + 0.22 * sin(a * (4.0 + floor(k.x * 3.0)) + k.y * 6.3) * vis(gap * 0.3);
    float here = 1.0 - l / max(size, 0.01);
    if (here > best) { best = here; r = k; }
  }
  vec4 t = cells(p / 0.085 + r.xy * 5.0, 1.0);
  float fine = vis(0.075), blade = mix(0.62, smoothstep(0.03, 0.22, t.y - t.x), fine);
  float plant = smoothstep(0.02, 0.20, best + (t.z - 0.5) * 0.22 * fine);
  float closed = clamp(0.62 + vigour * 0.45, 0.12, 0.9);
  plant = mix(closed * smoothstep(0.5, 0.12, abs(across) / gap), plant, vis(gap * 0.8));
  vec3 g = leaf * (0.80 + r.x * 0.24 + (t.z - 0.5) * 0.5 * fine + gMid * 0.25) * (0.62 + 0.5 * blade) * (0.86 + 0.34 * clamp(best * 1.6, 0.0, 1.0));
  g = mix(dot(g, vec3(0.3, 0.6, 0.1)) * vec3(1.05, 1.03, 0.72), g, 0.72);
  g = mix(g, g * vec3(1.5, 1.22, 0.72), smoothstep(0.05, -0.55, vigour + (r.z - 0.5) * 0.3) * 0.75);
  // Between the rows the hoe has been, but not everywhere.
  float weed = smoothstep(0.18, 0.55, gnoise(p / 5.6 + 77.0) + gSm * 0.35 + gFine * 0.2) * (1.0 - plant);
  vec3 ground = mix(m.c * 0.86, K(96.0, 108.0, 58.0) * (0.75 + 0.5 * noise(p * 11.0)), weed * 0.7);
  m.c = mix(ground, g, plant);
  m.h = m.h + (0.05 * (1.0 - abs(across) / gap)) + plant * tall * (0.45 + 0.6 * sqrt(clamp(best, 0.0, 1.0))) * (0.8 + 0.3 * r.y) + (blade - 0.5) * 0.03 * plant * fine;
  m.g = 0.07;
  return m;
}
Mat garden(vec2 p, vec4 f) {
  vec2 q = rot(f.y * 3.14159) * p;
  vec2 size = vec2(4.6, 1.7);
  vec2 cell = floor(q / size);
  vec2 in2 = q - (cell + 0.5) * size;
  vec3 r = hash3(cell + 31.0);
  vec2 e = size * 0.5 - abs(in2) - 0.16 + gFine * 0.06;
  float bed = smoothstep(0.0, 0.12, min(e.x, e.y));
  Mat path = soil(p, 0.1 + gSm * 0.3);
  path.c = mix(path.c * 1.12, K(108.0, 112.0, 66.0), 0.28 + gFine * 0.4);
  vec3 leaf = r.x < 0.25 ? K(92.0, 118.0, 62.0) : r.x < 0.5 ? K(78.0, 102.0, 78.0) : r.x < 0.72 ? K(60.0, 84.0, 40.0) : K(116.0, 122.0, 60.0);
  Mat m = rowCrop(p + r.xy * 3.0, f, 0.34 + r.y * 0.22, leaf, 0.14 + r.z * 0.4);
  if (r.z < 0.16) m = soil(p, 0.75);
  m.h += 0.07;
  if (r.z > 0.86) { float d = step(0.7, noise(p * 9.0)) * vis(0.1); m.c = mix(m.c, r.y > 0.5 ? K(176.0, 72.0, 74.0) : K(214.0, 196.0, 168.0), d * 0.8); }
  return Mat(mix(path.c, m.c, bed), mix(path.h, m.h, bed), 0.06);
}
Mat forest(vec2 p, vec4 f) {
  // Last year's leaves, darker and greyer where it is damp, with moss.
  Look b = litter_(p, uTexel);
  vec3 c = mix(K(96.0, 82.0, 60.0), K(66.0, 58.0, 44.0), clamp(0.5 + gMid * 0.8 + gSm * 0.25, 0.0, 1.0));
  c *= mix(vec3(1.0), b.c, 0.95) * (1.0 + gFine * 0.1);
  c = mix(c, K(76.0, 86.0, 46.0) * (1.0 + gFine * 0.2), smoothstep(0.02, 0.42, gnoise(p / 2.3 + 57.0) + gFine * 0.2) * 0.6);
  float h = b.h * 0.8 + gSm * 0.05;
  // Undergrowth: brambles, ivy and honeysuckle in thickets, with ways between them where deer and men have gone.
  float leaf = (noise(p * 11.0) - 0.5) * vis(0.1) + (noise(p * 5.5 + 7.0) - 0.5) * vis(0.2);
  float under = smoothstep(-0.16, 0.16, gnoise(p / 5.1 + 33.0) * 0.85 + gnoise(p / 1.8 + 12.0) * 0.4 + gFine * 0.14);
  vec3 k = clumps(p + 5.0, 0.85);
  c = mix(c, mix(K(56.0, 71.0, 35.0), K(94.0, 105.0, 55.0), k.y * 0.8 + k.x * 0.2) * (1.0 + leaf * 1.1), under * 0.88);
  h += under * (0.16 + k.x * 0.24 + leaf * 0.22);
  // Ferns: fronds that spread like a star, in groups.
  vec2 q = p * 0.92 + 3.0, cell = floor(q);
  vec3 r = hash3(cell + 13.0);
  vec2 d = fract(q) - 0.5 - (r.xy - 0.5) * 0.5;
  float a = atan(d.y, d.x), l = length(d), frond = pow(0.5 + 0.5 * cos(a * (7.0 + floor(r.x * 3.0)) + r.z * 6.0 + l * 3.0), 1.5);
  float size = (0.24 + 0.2 * r.y) * (0.32 + 0.68 * frond);
  float fern = (1.0 - smoothstep(size * 0.8, size, l)) * step(0.62 - gnoise(p / 6.3 + 80.0) * 0.8, r.z) * vis(0.45);
  c = mix(c, mix(K(72.0, 92.0, 38.0), K(118.0, 128.0, 62.0), l * 2.2 * frond) * (0.9 + leaf * 0.5), fern * 0.85);
  h += fern * (0.34 - l * 0.35);
  return Mat(c, h, 0.05);
}
/** Plates of ice. x = metres to the edge of this one, y and z = metres from its middle, w = chance number. */
vec4 plate(vec2 p, float size, out vec2 r) {
  vec2 q = p / size, b = floor(q), mid = vec2(0.0);
  float d1 = 9.0, d2 = 9.0;
  r = vec2(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = b + vec2(i, j), m = c + 0.5 + (hash2(c + 11.0) - 0.5) * 0.85;
    float d = distance(q, m);
    if (d < d1) { d2 = d1; d1 = d; mid = m; r = hash2(c + 77.0); } else d2 = min(d2, d);
  }
  return vec4((d2 - d1) * 0.5 * size, (q - mid) * size, fract(r.x * 37.0 + r.y * 11.0));
}
/** The top of a floe: snow on grey ice, a rim that has been ground white, silt from the bottom of the river. */
vec3 floe(vec2 p, vec4 a, vec2 r) {
  float lies = smoothstep(-0.3, 0.3, gnoise(p / 1.3 + r * 30.0) + gFine * 0.3 + (r.y - 0.35) * 1.4);
  vec3 c = mix(K(128.0, 146.0, 151.0), K(214.0, 222.0, 229.0), lies) * (0.92 + 0.16 * noise(p * 9.0));
  c = mix(c, K(150.0, 136.0, 112.0), step(0.86, a.w) * 0.5 * smoothstep(-0.2, 0.3, gnoise(p / 0.9 + 60.0)));
  return mix(c, K(232.0, 237.0, 241.0), (1.0 - smoothstep(0.03, 0.34, a.x)) * 0.75);
}
/** Where the river has pushed its ice together: slabs over and under each other, tilted, with black gaps full of crushed pieces. */
Mat jam(vec2 p, vec4 f) {
  vec2 q = p + gnoise2(p / 6.0 + 9.0) * 1.1 + gnoise2(p / 0.9) * 0.08;
  vec2 r, r2;
  vec4 a = plate(q, 3.5, r), b = plate(q + 40.0, 1.25, r2);
  // Some have broken into small ones.
  float whole = a.x;
  if (r.x < 0.36) { b.x = min(b.x, whole); a = b; r = r2; }
  float on = smoothstep(0.02, 0.10, a.x - 0.05 - r.y * 0.10 + gFine * 0.05);
  float turn = a.w * 6.28318, tilt = 0.10 + 0.34 * step(0.4, r.y) * r.y;
  float h = 0.10 + r.x * 0.26 + dot(a.yz, vec2(cos(turn), sin(turn))) * tilt;
  // Crushed ice between them.
  vec4 k = cells(p / 0.3, 1.0);
  float bit = step(0.42, k.z) * smoothstep(0.06, 0.2, k.y - k.x);
  float slush = smoothstep(-0.35, 0.3, gnoise(p / 4.0 + 33.0) + gSm * 0.3);
  vec3 dark = mix(K(44.0, 52.0, 56.0), K(128.0, 140.0, 146.0), slush);
  vec3 gap = mix(dark, K(186.0, 196.0, 202.0) * (0.8 + 0.3 * k.w), bit * 0.85 * vis(0.25));
  gap = mix(gap, mix(dark, K(160.0, 170.0, 176.0), 0.45), 1.0 - vis(0.25));
  return Mat(mix(gap, floe(p, a, r), on), mix(-0.12 + bit * 0.05, h, on), mix(0.6 - bit * 0.4, 0.12, on));
}
Mat water(vec2 p, vec4 f, float deep) {
  // Slow Norman rivers are olive and brown, paler over sand, with long beds of weed that the current combs, and lily pads where it stands still.
  vec2 q = rot(f.y * 3.14159) * p;
  q.y += gnoise(q / vec2(31.0, 17.0)) * 3.5;
  float bar = gnoise(q / vec2(23.0, 6.5) + 3.0) * 0.8 + gnoise(q / vec2(7.0, 2.4) + 8.0) * 0.3;
  vec3 c = mix(K(108.0, 99.0, 68.0), K(38.0, 43.0, 29.0), clamp(deep * 0.92 - bar * 0.3 * (1.3 - deep), 0.0, 1.0));
  float bend = gnoise(q / 2.3 + 40.0);
  float comb = gnoise(vec2(q.x / 3.4, q.y / 0.36 + bend * 1.5)) * 0.65 + gnoise(vec2(q.x / 1.1, q.y / 0.13 + bend * 4.0)) * 0.45 * vis(0.26);
  float weed = smoothstep(-0.05, 0.45, comb) * smoothstep(-0.02, 0.4, gnoise(q / vec2(12.0, 3.6) + 20.0) + bar * 0.35);
  c = mix(c, mix(K(42.0, 56.0, 26.0), K(82.0, 94.0, 42.0), clamp(comb + 0.35, 0.0, 1.0)), weed * (0.62 - uWinter * 0.4));
  c *= 1.0 + gBig * 0.25 + gnoise(vec2(q.x / 6.0, q.y / 0.8)) * 0.1;
  vec4 pad = cells(p * (3.1 + 0.6 * step(0.0, gBig)) + 9.0, 1.0);
  float lily = step(0.3, pad.z) * (1.0 - smoothstep(0.22 + pad.w * 0.16, 0.30 + pad.w * 0.16, pad.x)) * smoothstep(0.22, 0.40, gnoise(p / 5.5 + 66.0) + gSm * 0.12 + (pad.w - 0.5) * 0.2) * vis(0.26) * step(uWinter, 0.0);
  c = mix(c, mix(K(66.0, 86.0, 40.0), K(112.0, 120.0, 66.0), fract(pad.z * 7.0)), lily * 0.88);
  // Floes on a river in winter: a few large ones and strings of small ones where the current is slow.
  if (uWinter > 0.0 && deep > 0.95) {
    float many = gnoise(q / vec2(26.0, 7.0) + 90.0) * 0.6 + gnoise(p / 8.0 + 17.0) * 0.4;
    for (int i = 0; i < 2; i++) {
      vec2 r;
      vec4 a = plate(q + float(i) * 31.0 + gnoise2(p / 1.1) * 0.12, i == 0 ? 3.1 : 1.15, r);
      float on = step((i == 0 ? 0.93 : 0.88) - many * 0.55, r.x) * smoothstep(0.0, 0.05, a.x - (0.12 + r.y * 0.3) * (i == 0 ? 1.5 : 0.6));
      if (on > 0.0) return Mat(mix(c, floe(p, vec4(a.x - 0.2, a.yzw), r), on), mix(-0.12 - deep * 0.3, -0.3 + r.y * 0.05, on), mix(1.0, 0.12, on));
    }
  }
  return Mat(c, -0.12 - deep * 0.3, 1.0 - lily * 0.75);
}
/** Rolled hard by many wheels, all the same way: dark streaks along it, drier in the middle of nothing, wet where the ground has given way. */
Mat airstrip(vec2 p, vec4 f) {
  vec2 q = rot(f.y * 3.14159) * p;
  float damp = 0.46 + gBig * 0.5 + gMid * 0.45 + gnoise(p / 21.0 + 51.0) * 0.4;
  Mat m = soil(p, damp);
  Look grit = gravel_(p, uTexel), old = straw_(p, uTexel);
  m.c *= mix(vec3(1.0), grit.c, 0.45);
  float line = gnoise(vec2(q.x / 34.0, q.y / 0.62)) * 0.62 + gnoise(vec2(q.x / 19.0 + 7.0, q.y / 0.27)) * 0.42;
  float busy = smoothstep(-0.35, 0.35, gnoise(vec2(q.x / 70.0 + 3.0, q.y / 6.5)) + gSm * 0.15);
  float rut = smoothstep(0.08, 0.42, line) * busy * vis(0.35);
  m.c *= 1.0 - rut * 0.30;
  m.h = m.h * 0.5 + grit.h * 0.4 - rut * 0.05;
  float turf = smoothstep(0.22, 0.6, gnoise(p / 4.1 + 90.0) + gSm * 0.4 + old.h * 2.0 - busy * 0.35);
  m.c = mix(m.c, mix(K(112.0, 100.0, 70.0), K(132.0, 118.0, 84.0), 0.5 + gSm * 0.5) * mix(vec3(1.0), old.c, 0.9), turf * 0.6);
  float wet = smoothstep(0.34, 0.5, line * 0.7 + (damp - 0.5) * 0.9 + gSm * 0.2);
  m.c *= 1.0 - wet * 0.26;
  m.g = 0.1 + wet * 0.45;
  return m;
}
Mat mud(vec2 p, vec4 f) {
  // It has wet hollows and drier backs, many metres across. Water stands in the low places, and only there have boots left deep holes.
  float lie = gnoise(p / 27.0 + 13.0) * 0.6 + gnoise(p / 9.5 + 41.0) * 0.45 + gMid * 0.25, damp = smoothstep(-0.35, 0.40, lie);
  Mat m = soil(p, 0.42 + damp * 0.62 + gMid * 0.2);
  float low = gnoise(p / 1.9) * 0.5 + gnoise(p / 0.7) * 0.28 + gMid * 0.35 + (damp - 0.5) * 0.55;
  float pool = smoothstep(0.30, 0.42, low), rim = smoothstep(0.02, 0.32, low);
  // Last year's grass, trodden flat into the earth on the drier parts.
  Look mat1 = straw_(p, uTexel);
  float old = smoothstep(0.10, 0.55, gnoise(p / 3.3 + 23.0) * 0.7 + gSm * 0.35 + (0.5 - damp) * 0.9 + mat1.h * 2.5);
  m.c = mix(m.c, mix(K(112.0, 98.0, 68.0), K(138.0, 124.0, 88.0), 0.5 + gSm * 0.5) * mix(vec3(1.0), mat1.c, 0.9), old * 0.62);
  m.c *= mix(1.0, 0.70, rim * (1.0 - old * 0.5));
  vec4 t = cells(p * 2.6 + gnoise2(p * 0.7) * 0.5, 1.0);
  float trod = smoothstep(-0.05, 0.40, gnoise(p / 6.1 + 77.0) + gnoise(p / 2.3 + 5.0) * 0.5 + (damp - 0.6) * 0.5);
  float step1 = (1.0 - smoothstep(0.1, 0.36, t.x)) * step(0.45, t.z) * vis(0.3) * trod;
  m.c *= 1.0 - step1 * 0.30;
  m.h = m.h - low * 0.10 - step1 * 0.07 + mat1.h * old * 0.6;
  m.g = 0.12 + 0.38 * rim * (1.0 - old * 0.6);
  Mat w = water(p, f, 0.35);
  w.h = -0.05;
  if (uWinter > 0.0) {
    // The puddles have a skin of ice: white and brittle where the water below has drained away, dark in the middle, with cracks.
    vec4 k = cells(p / 0.62 + gnoise2(p / 0.5) * 0.2, 1.0);
    float skin = 1.0 - smoothstep(0.42, 0.62, low), crack = 1.0 - smoothstep(0.0, 0.04, k.y - k.x);
    vec3 iced = mix(K(86.0, 92.0, 92.0), K(178.0, 184.0, 186.0), clamp(skin * 0.8 + gnoise(p / 0.8 + 9.0) * 0.35 + (k.z - 0.5) * 0.3, 0.0, 1.0));
    w.c = mix(w.c, mix(iced, K(206.0, 212.0, 214.0), crack * 0.6 * vis(0.1)), min(uWinter * 1.4, 1.0) * 0.85);
    w.g = mix(1.0, 0.5, uWinter);
    // What is left of the snow: in every hollow and behind every ridge a dirty strip, none where it has been trodden to a paste.
    vec2 q = rot(0.62) * p;
    float rest1 = gnoise(q / vec2(6.2, 2.7) + 33.0) * 0.55 + gnoise(p / 1.5 + 14.0) * 0.36 + gnoise(p / 0.48 + 3.0) * 0.24 + gFine * 0.12 - trod * 0.30 - m.h * 0.8;
    float lies = smoothstep(0.10, 0.20, rest1 - 0.16 * (1.0 - uWinter)) * (1.0 - pool);
    m.c = mix(m.c, mix(K(158.0, 154.0, 148.0), K(219.0, 222.0, 226.0), smoothstep(0.14, 0.42, rest1)) * (0.93 + 0.14 * noise(p * 13.0)), lies * 0.92);
    m.h += lies * 0.05;
    m.g = mix(m.g, 0.1, lies);
  }
  return Mat(mix(m.c, w.c, pool), mix(m.h, w.h, pool), mix(m.g, w.g, pool));
}
/** The edge of a river: sedge and rushes, trampled in places down to the wet silt. */
Mat shore(vec2 p, vec4 f) {
  Mat e = soil(p, 0.95), g = verge(p, f);
  e.c = mix(e.c * vec3(0.86, 0.9, 0.86), K(74.0, 72.0, 52.0), 0.45) * (1.0 + gSm * 0.3 + gFine * 0.15);
  e.g = 0.4; e.h *= 0.5;
  g.c = mix(dot(g.c, vec3(0.3, 0.6, 0.1)) * vec3(1.10, 1.02, 0.72), g.c * vec3(0.84, 0.94, 0.80), 0.42) * 0.9;
  float k = smoothstep(-0.16, 0.12, gnoise(p / 2.1 + 71.0) * 0.7 + gnoise(p / 0.7 + 5.0) * 0.4 + 0.12);
  return Mat(mix(e.c, g.c, k), mix(e.h, g.h * 0.85, k), mix(e.g, g.g, k));
}
Mat stones(vec2 p, float size, vec3 a, vec3 b, vec3 between) {
  vec4 t = cells(p / size, 0.9);
  float s = smoothstep(0.02, 0.2, t.y - t.x) * (1.0 - smoothstep(0.35, 0.62, t.x));
  s *= vis(size);
  vec3 c = mix(between, mix(a, b, t.z) * (0.8 + t.w * 0.4), mix(0.5, s, vis(size)));
  return Mat(c, s * size * (0.2 + t.z * 0.3), 0.08);
}
/** One broken piece of a house: mostly pale stone, some brick, slate and plaster. */
vec3 masonry(float r) {
  vec3 a = mix(K(158.0, 147.0, 126.0), K(118.0, 112.0, 102.0), fract(r * 9.0));
  return r > 0.93 ? K(134.0, 100.0, 82.0) : r > 0.87 ? K(113.0, 109.0, 103.0) : r > 0.79 ? K(182.0, 174.0, 156.0) : a;
}
/** What shelling leaves of a street: dust, chips, and stones of every size lying at every angle. */
Mat debris(vec2 p, vec4 f) {
  // Thrown together in drifts, with ways between them where only dust and chips lie: somebody has walked or driven there since.
  Look b = rubble_(p, uTexel), g = gravel_(p, uTexel);
  float heap = gMid * 0.75 + gSm * 0.45 + gnoise(p / 6.7 + 19.0) * 0.6 + gFine * 0.12;
  float k = smoothstep(-0.38, 0.12, heap + b.h * 1.4);
  vec3 dusty = mix(K(142.0, 129.0, 104.0), K(160.0, 147.0, 120.0), 0.5 + gSm * 0.5) * mix(vec3(1.0), g.c, 0.9);
  vec3 c = b.c * rubble_mean * vec3(1.03, 1.0, 0.91) * (1.0 + gBig * 0.2);
  // Grey dust has settled on everything after the last rain, thicker in some places.
  c = mix(c, dusty, 0.12 + 0.2 * smoothstep(0.0, 0.5, gnoise(p / 3.1 + 60.0)));
  // Bigger pieces: whole lumps of wall and beams, half buried.
  float h = max(heap, 0.0) * 0.16 + b.h * 0.75 * k + g.h * (1.0 - k);
  if (uWinter > 0.0) {
    // A burnt house of logs and clay: ash and charred thatch trodden into the wet earth, no plaster.
    float black = smoothstep(-0.25, 0.35, gnoise(p / 5.0 + 150.0) + gSm * 0.4 + gFine * 0.15);
    dusty = mix(K(92.0, 79.0, 63.0), K(62.0, 56.0, 50.0), black) * mix(vec3(1.0), g.c, 0.9);
    c = mix(c * vec3(0.72, 0.66, 0.58), dusty, 0.45);
    h *= 0.6;
  }
  return Mat(mix(dusty, c, k), h, 0.05);
}
/** A yard in the winter of the Ukraine: black earth, trodden to a paste, frozen and thawed again, with dirty snow where nobody walks and straw against the slipping. */
Mat trodden(vec2 p) {
  Mat m = soil(p, 0.55 + gMid * 0.3);
  m.c = mix(m.c, K(86.0, 74.0, 60.0) * (1.0 + gSm * 0.2 + gFine * 0.16), 0.55);
  // Boots and hooves, thousands of them, and the ruts of sledges and carts that have crossed it.
  vec4 a = cells(p / 0.29 + gFine * 0.2, 1.0), b = cells(p / 0.21 + 40.0, 1.0);
  float busy = smoothstep(-0.35, 0.25, gnoise(p / 4.7 + 23.0) + gMid * 0.4 + gSm * 0.2);
  float prints = (1.0 - smoothstep(0.16, 0.34, a.x)) * step(0.4, a.z) + (1.0 - smoothstep(0.18, 0.3, b.x)) * step(0.62, b.z) * 0.7;
  prints *= busy * vis(0.25);
  float lane = gnoise(p / 11.0 + 5.0) * 6.0 + gnoise(p / 3.9 + 9.0) * 0.5, pair = abs(abs(fract(lane) - 0.5) * 2.2 - 0.32);
  float rut = (1.0 - smoothstep(0.03, 0.10, pair)) * smoothstep(-0.1, 0.25, gnoise(p / 7.0 + 90.0)) * 0.8;
  m.h = m.h * 0.5 - prints * 0.05 - rut * 0.05;
  m.c *= 1.0 - prints * 0.2 - rut * 0.22;
  // Snow that has been walked into it: grey, only in the hollows of the lee, never white.
  float rest1 = smoothstep(0.05, 0.4, gnoise(p / 3.3 + 61.0) * 0.8 + gnoise(p / 1.1 + 12.0) * 0.45 + gFine * 0.25 - busy * 0.35 + 0.06);
  m.c = mix(m.c, K(168.0, 164.0, 158.0) * (0.9 + 0.2 * noise(p * 9.0)), rest1 * (0.72 - prints * 0.4));
  // Water stands in the prints at noon and freezes at night.
  float wet = smoothstep(0.12, 0.42, gnoise(p / 5.1 + 120.0) + gSm * 0.3) * (1.0 - rest1);
  m.c *= 1.0 - wet * 0.26;
  m.g = mix(0.12, 0.6, wet * (0.3 + 0.7 * max(prints, rut)));
  float straw = smoothstep(0.16, 0.5, gnoise(p / 2.4 + 80.0) + gFine * 0.2) * (0.4 + 0.6 * smoothstep(0.35, 0.7, noise(p * 5.0)));
  m.c = mix(m.c, K(176.0, 152.0, 100.0) * straw_(p, uTexel).c, straw * 0.42);
  return m;
}
/** Where carts and lorries have crossed open ground: pairs of tracks that wander, part and cross. x = how much, y = the pressed middle of a track. */
vec2 wheels(vec2 p, float seed) {
  float lane = gnoise(p / 17.0 + seed) * 5.0 + gnoise(p / 5.1 + seed * 2.0) * 0.42, pair = abs(abs(fract(lane) - 0.5) * 2.4 - 0.36);
  // How wide a track is follows from how fast the pattern changes there, so that all of them are about as wide as a wheel.
  float wide = clamp(length(vec2(dFdx(lane), dFdy(lane))) / uTexel * 0.42, 0.04, 0.30);
  float here = smoothstep(-0.12, 0.22, gnoise(p / 13.0 + seed * 3.0));
  return vec2(1.0 - smoothstep(wide * 0.4, wide, pair), 1.0 - smoothstep(0.0, wide * 0.5, pair)) * here;
}
Mat yard(vec2 p, vec4 f) {
  if (uWinter > 0.0) return trodden(p);
  Mat m = soil(p, 0.22 + gMid * 0.6 + gSm * 0.2);
  // Trodden earth and gravel, greyer where wheels stand, with weeds where nobody walks.
  m.c = mix(m.c, mix(K(158.0, 143.0, 116.0), K(136.0, 128.0, 110.0), smoothstep(-0.3, 0.4, gBig + gSm * 0.4)) * (0.95 + gSm * 0.16 + gFine * 0.08) * mix(vec3(1.0), gravel_(p, uTexel).c, 0.9), 0.72);
  float cob = smoothstep(0.02, 0.3, gMid + gBig * 0.4 + (f.w - 0.45));
  Mat s = stones(p, 0.2, K(132.0, 124.0, 108.0), K(154.0, 144.0, 124.0), K(104.0, 90.0, 68.0));
  // Dust and dirt lie over the cobbles, most in the hollows.
  cob *= 0.35 + 0.65 * smoothstep(0.35, -0.25, gSm + gnoise(p / 2.9 + 15.0) * 0.8);
  m = Mat(mix(m.c, s.c, cob * 0.8), mix(m.h * 0.35, s.h, cob), mix(m.g, 0.12, cob));
  m.c *= 0.94 + gFine * 0.12 + (noise(p * 7.0) - 0.5) * 0.16;
  // Darker where the ground stays damp, paler where it is rubbed to dust, and tracks across it.
  float moist = smoothstep(-0.30, 0.38, gnoise(p / 15.0 + 140.0) * 0.8 + gnoise(p / 4.3 + 33.0) * 0.4 + gSm * 0.12);
  m.c *= mix(vec3(0.98, 0.97, 0.95), vec3(0.70, 0.675, 0.63), moist * (1.0 - cob * 0.4));
  vec2 roll = wheels(p, 11.0) * (1.0 - cob * 0.7);
  m.c = mix(m.c, m.c * mix(vec3(0.76, 0.74, 0.71), vec3(1.16, 1.14, 1.10), roll.y), roll.x * 0.55 * vis(0.12));
  m.h -= roll.x * 0.022;
  float weeds = smoothstep(0.16, 0.42, gnoise(p / 5.2 + 61.0) + gFine * 0.22 + (noise(p * 5.0) - 0.5) * 0.2) * (1.0 - cob * 0.6) * (1.0 - roll.x * 0.8);
  m.c = mix(m.c, K(98.0, 104.0, 62.0) * (0.8 + 0.5 * noise(p * 11.0)), weeds * 0.62);
  m.h += weeds * 0.05 * noise(p * 9.0);
  float straw = smoothstep(0.32, 0.62, gnoise(p / 2.6 + 80.0) + gFine * 0.15);
  m.c = mix(m.c, K(184.0, 160.0, 104.0) * straw_(p, uTexel).c, straw * 0.42);
  float wet = smoothstep(0.3, 0.5, gnoise(p / 4.1 + 120.0) + gFine * 0.1);
  m.c = mix(m.c, m.c * vec3(0.55, 0.52, 0.47), wet * 0.7);
  m.g = mix(m.g, 0.5, wet);
  return m;
}
Mat snow(vec2 p, float deep) {
  // The wind has carved it: long swells, small sharp ridges that all point one way, and deep drifts with a crest and a lee side.
  vec2 w = rot(0.62) * p;
  float swell = gnoise(w / vec2(11.0, 5.0)) * 0.6 + gnoise(w / vec2(4.6, 2.3) + 9.0) * 0.4;
  float ridge = 1.0 - abs(gnoise(vec2(w.x / 2.9, w.y / 0.62 + swell * 2.0) + 21.0)) * 2.2;
  ridge = max(ridge, 0.0) * smoothstep(-0.1, 0.4, gnoise(p / 7.0 + 40.0) + gSm * 0.3) * vis(0.4);
  float roll = w.y / 7.5 + gnoise(w / vec2(17.0, 9.0)) * 1.3, at = fract(roll);
  float crest = at < 0.72 ? smoothstep(0.0, 0.72, at) : 1.0 - smoothstep(0.72, 1.0, at);
  float drift = crest * deep * (0.6 + 0.4 * gnoise(p / 13.0 + 3.0));
  // Long drifts across the wind, steep on the side away from it. In low sun they are what one sees of a snowfield from the air.
  float run = w.x / 14.0 + gnoise(w / vec2(34.0, 17.0) + 14.0) * 1.1 + gnoise(w / vec2(7.0, 3.4) + 41.0) * 0.16, at1 = fract(run);
  float dune = (at1 < 0.66 ? smoothstep(0.0, 0.66, at1) : 1.0 - smoothstep(0.66, 1.0, at1)) * smoothstep(-0.22, 0.4, gnoise(w / vec2(30.0, 12.0) + 70.0) + gSm * 0.1) * (1.0 - deep);
  float h = 0.1 + swell * 0.2 + dune * 0.24 + ridge * 0.06 * (1.0 - deep) + drift * 0.55 + deep * 0.22;
  vec3 c = mix(K(196.0, 209.0, 228.0), K(241.0, 243.0, 246.0), clamp(0.42 + swell * 1.0 + dune * 0.4 + ridge * 0.3 + drift * 0.35, 0.0, 1.0));
  // A deep drift is smooth and cold blue, with fine ripples across the wind and a white crest.
  float ripple = sin(w.x * 7.0 + gnoise(w / 1.4) * 3.5) * vis(0.45);
  c = mix(c, mix(K(176.0, 197.0, 226.0), K(240.0, 244.0, 250.0), clamp(crest * 1.15 - 0.18 + ripple * 0.10 + swell * 0.2, 0.0, 1.0)), deep * 0.85);
  h += ripple * 0.012 * deep;
  c *= 1.0 + (noise(p * 19.0) - 0.5) * 0.035;
  // Where it lies thin, last year's grass and clods look out of it.
  float thin = (1.0 - deep) * smoothstep(0.1, 0.52, gMid * 0.9 + gSm * 0.3 - swell * 0.35);
  float stalk = smoothstep(0.12, 0.42, gnoise(p * 6.1) * 0.55 + gnoise(p * 14.0 + 5.0) * 0.45 + strands(p, flow(p), 0.03, 0.2) * 0.35 + thin * 0.2 - 0.04) * thin * vis(0.12);
  c = mix(c, K(142.0, 126.0, 96.0) * (0.75 + 0.5 * noise(p * 23.0)), stalk * 0.8);
  c = mix(c, c * vec3(0.93, 0.92, 0.90), thin * 0.5);
  return Mat(c, h + stalk * 0.02, 0.1);
}
Mat ice(vec2 p) {
  // A frozen pond: dark where the wind has swept it, milky where water froze over snow, long cracks, and drifts that all lie one way.
  vec2 w = rot(0.62) * p;
  // Large open sheets and large drifts, not stripes. Only their edges are drawn out by the wind.
  float swept = gnoise(p / 24.0 + 5.0) * 0.95 + gnoise(p / 9.5 + 61.0) * 0.45 + gnoise(w / vec2(8.5, 3.6) + 11.0) * 0.26 + gnoise(w / vec2(2.6, 1.0) + 3.0) * 0.10 + gFine * 0.04;
  // Sheets that froze at different times, each with its own colour and a clear edge, and in each of them fine clouds of air.
  vec2 far = p + gnoise2(p / 7.0 + 15.0) * 2.4 + gnoise2(p / 1.6 + 4.0) * 0.35;
  float grain = gnoise(p / 0.55 + 8.0) * 0.5 + gnoise(p / 0.21 + 2.0) * 0.35 * vis(0.2) + gnoise(p / 0.08) * 0.25 * vis(0.08);
  float milk = gnoise(far / 9.0 + 71.0) * 0.8 + gnoise(far / 3.1 + 3.0) * 0.4;
  // The edges are frayed by grain and by a slow change on both sides, or the pond would wear camouflage.
  float fray = milk + grain * 0.20;
  float sheet = smoothstep(-0.14, 0.10, fray) * 0.34 + smoothstep(0.20, 0.34, fray) * 0.24 + smoothstep(-0.6, 0.6, gnoise(p / 14.0 + 27.0) + milk * 0.5) * 0.30;
  vec3 c = mix(K(74.0, 86.0, 91.0), K(140.0, 153.0, 158.0), clamp(sheet + grain * 0.30, 0.0, 1.0));
  // Snow dust that the wind pushes over it: long thin tongues with grain in them, no fog.
  float film = gnoise(w / vec2(7.5, 1.7) + 91.0) * 0.55 + gnoise(w / vec2(2.4, 0.5) + 44.0) * 0.38 + gnoise(w / vec2(0.7, 0.16) + 9.0) * 0.26 * vis(0.15) + swept * 0.75;
  float dust = smoothstep(0.0, 0.42, film + grain * 0.34);
  c = mix(c, K(198.0, 207.0, 215.0), dust * 0.74);
  // Bubbles and old frozen holes.
  vec4 u = cells(p / 0.9 + 31.0, 1.0);
  c = mix(c, K(178.0, 192.0, 196.0), step(0.72, u.z) * smoothstep(0.12, 0.4, gnoise(p / 4.7 + 19.0)) * (1.0 - smoothstep(0.02, 0.10 + u.w * u.w * 0.42, u.x + gFine * 0.12)) * 0.38 * vis(0.3));
  vec2 bend = gnoise2(p / 3.1) * 1.1;
  vec4 t = cells((p + bend) / 9.5, 1.0), t2 = cells((p + bend * 0.7) / 3.4 + 7.0, 1.0);
  float crack = max((1.0 - smoothstep(0.0, 0.010, t.y - t.x)), (1.0 - smoothstep(0.0, 0.016, t2.y - t2.x)) * step(0.45, noise(p / 5.0)) * 0.6);
  c = mix(c, K(214.0, 224.0, 228.0), crack * 0.7 * vis(0.14));
  c = mix(c, K(52.0, 62.0, 68.0), (1.0 - smoothstep(0.010, 0.035, t.y - t.x)) * (1.0 - crack) * 0.4 * vis(0.14));
  float s = smoothstep(0.10, 0.24, swept + film * 0.10 + grain * 0.05);
  Mat n = snow(p, 0.0);
  return Mat(mix(c, n.c, s * 0.96), s * (0.05 + n.h * 0.5), mix(0.72, 0.1, s));
}
/** lat = metres from the middle, along = metres along the road, half = half width. */
Mat dirt(vec2 p, vec4 f, float lat, float along, float hw, float traffic) {
  float rutAt = clamp(hw * 0.52, 0.72, 0.95);
  // Every cart takes its own way: the ruts wander, part, run together, and are filled in here and there. From the place and not from the distance to the middle, so that left and right differ.
  float wob = gnoise(p / 5.7) * 0.24 + gnoise(p / 1.7) * 0.08;
  float often = smoothstep(-0.55, 0.25, gnoise(p / 6.9 + 21.0) + gSm * 0.4), other = smoothstep(-0.05, 0.45, gnoise(p / 5.1 + 47.0) + gSm * 0.3);
  float rut = exp(-sq((lat - rutAt + wob) / (0.17 + 0.09 * often))) * (1.0 - gOut) * (0.35 + 0.65 * often);
  float rut2 = exp(-sq((lat - rutAt - 0.46 + wob * 2.4) / 0.15)) * step(1.9, hw) * 0.6 * other * (1.0 - gOut);
  float mid = 1.0 - smoothstep(0.12, 0.5, lat + gFine * 0.16);
  float damp = 0.5 + gMid * 0.7 + gSm * 0.2;
  Mat m = soil(p, 0.1 + damp * 0.18);
  m.c = mix(m.c, K(170.0, 147.0, 113.0) * (1.0 + gSm * 0.1 + gFine * 0.07), 0.62);
  Look b = gravel_(p, uTexel);
  m.c *= mix(vec3(1.0), b.c, 1.0);
  m.h = b.h * 1.4 + m.h * 0.35;
  m.c *= 1.0 - (rut + rut2) * 0.2;
  m.c = mix(m.c, m.c * vec3(1.08, 1.06, 1.02), smoothstep(rutAt + 0.5, hw, lat));
  m.h -= (rut + rut2) * 0.1 - 0.04 * (1.0 - lat / hw);
  float green = mid * (1.0 - traffic) * smoothstep(-0.35, 0.25, gMid + gnoise(vec2(along / 4.0, 9.0)) * 0.5);
  Mat g = grass(p, f, -0.12);
  m.c = mix(m.c, g.c * 1.03, green * 0.8);
  m.h += green * (0.06 + g.h * 0.6);
  float puddle = smoothstep(0.5, 0.95, rut * (0.6 + gnoise(vec2(along / 3.1, 1.0)) * 0.9) + gMid * 0.35 + gFine * 0.14) * smoothstep(0.4, 0.75, f.w + gBig) * 0.8;
  m.c = mix(m.c, mix(m.c * 0.6, K(92.0, 82.0, 64.0), puddle), max(puddle, rut * 0.2));
  m.g = mix(m.g, 0.55, puddle);
  return m;
}
/** How thick the dust lies on the hard road that was painted last. */
float gDust = 0.0;
/** lat = metres from the middle, with a sign: left and right are not the same. */
Mat paved(vec2 p, vec4 f, float y, float along, float hw) {
  // Tarred macadam of the thirties: grey stone chips, bleached by the sun, that six weeks of army traffic have covered with dust and scars.
  Look b = gravel_(p, uTexel);
  float lat = abs(y);
  // Tarred anew every few years, a stretch at a time: here it is still dark, there the stones have come through and it is pale.
  float tarred = smoothstep(-0.12, 0.12, gnoise(vec2(along / 31.0, 4.0 + sign(y) * 0.13)) + gnoise(p / 6.0 + 70.0) * 0.16);
  vec3 c = mix(K(119.0, 112.0, 99.0), K(97.0, 92.0, 84.0), tarred) * (1.0 + gMid * 0.16 + gSm * 0.10) * mix(vec3(1.0), b.c, mix(0.9, 0.55, tarred));
  // Wheels polish two lanes on each side of the middle. What they throw up settles between them and at the edge, drawn out along the way they drive.
  float wind1 = gnoise(p / 9.0) * 0.5;
  float smear = gnoise(vec2(along / 8.5, y * 2.3 + wind1)) * 0.5 + gnoise(vec2(along / 3.4 + 9.0, y * 5.9 + wind1)) * 0.42 + gnoise(vec2(along / 1.5 + 31.0, y * 15.0)) * 0.3 * vis(0.09);
  float lane = exp(-sq((lat - hw * 0.5 + wind1 * 0.3) / 0.46));
  c *= 1.0 - lane * 0.08;
  // It lies between the stones first and covers them last.
  gDust = 0.44 + gBig * 0.36 + smear * 0.62 - lane * 0.38 + smoothstep(hw - 1.3, hw, lat) * 0.3 + (1.0 - smoothstep(0.0, 0.45, lat)) * 0.08;
  c = mix(c, K(158.0, 146.0, 122.0) * mix(vec3(1.0), b.c, 0.7), smoothstep(0.28, 1.0, gDust - b.h * 7.0 + gFine * 0.16) * 0.66);
  // Tank tracks have bitten rows of short scars into the tar.
  float bite = smoothstep(0.35, 0.1, abs(fract(along / 0.155 + gFine * 0.1) - 0.5)) * exp(-sq((lat - 1.18 + gnoise(vec2(along / 8.0, 5.0 + sign(y))) * 0.5) / 0.17)) * smoothstep(0.0, 0.3, gnoise(vec2(along / 13.0, 2.0)) + gSm * 0.3) * vis(0.15);
  c = mix(c, K(176.0, 166.0, 146.0), bite * 0.4);
  // Oil, puddles that have dried, and what horses leave.
  float stain = smoothstep(0.34, 0.6, gnoise(p / 1.3 + 90.0) * 0.8 + gnoise(p / 0.5) * 0.35);
  c *= 1.0 - stain * 0.24;
  // Repairs with straight edges, each in its own grey, and cracks. They lie in the world and not along the road, so that they are not the same on both sides.
  vec2 q = rot(0.6) * p / vec2(3.7, 2.9), id = floor(q), in1 = abs(fract(q) - 0.5);
  vec3 r = hash3(id + 5.0);
  float patch1 = step(0.84, r.z) * (1.0 - smoothstep(-0.01, 0.02, max(in1.x - 0.16 - r.x * 0.24, in1.y - 0.14 - r.y * 0.26) + gFine * 0.012));
  c *= 1.0 - patch1 * (0.05 + r.x * 0.14);
  vec4 t = cells(p / 1.5 + gFine * 0.2, 1.0);
  float crack = (1.0 - smoothstep(0.0, 0.035, t.y - t.x)) * smoothstep(0.1, 0.5, gMid + 0.25) * vis(0.05);
  c *= 1.0 - crack * 0.45;
  // Potholes, filled with stone, and sand along the sides.
  float hole = smoothstep(0.42, 0.52, gnoise(p / 0.95 + 33.0) * 0.8 + gnoise(p / 3.1 + 12.0) * 0.5) * vis(0.4);
  Mat e = soil(p, 0.15);
  c = mix(c, e.c * 0.95, hole * 0.7);
  float edge = smoothstep(hw - 1.0, hw - 0.1, lat + gSm * 0.45 + gFine * 0.15 + smear * 0.3);
  c = mix(c, mix(e.c * 1.12, K(168.0, 152.0, 124.0) * b.c, 0.5), edge * 0.85);
  return Mat(c, 0.05 * (1.0 - sq(lat / hw)) + b.h * 0.5 - crack * 0.015 - hole * 0.05 + edge * e.h * 0.6 - bite * 0.008, 0.12);
}
/** The square of a town: panels of small granite setts between bands of flat stones, sunk here and there, with sand and weeds in the joints. */
Mat square(vec2 p, vec4 f) {
  vec2 q = rot(f.y * 3.14159) * p + vec2(gSm, gFine) * 0.05 + gnoise2(p / 5.0 + 3.0) * 0.22;
  const float P = 5.2;
  vec2 cell = floor(q / P), in1 = q - (cell + 0.5) * P, e = P * 0.5 - abs(in1);
  vec3 panel = hash3(cell + 71.0);
  // The bands are gutters of the same stone: worn, patched, and in places gone.
  float band = (1.0 - smoothstep(0.17, 0.20, min(e.x, e.y))) * smoothstep(-0.25, 0.05, gnoise(p / 3.3 + 50.0) + gSm * 0.3);
  vec2 s = mod(cell.x + cell.y, 2.0) > 0.5 ? q.yx : q;
  float row = floor(s.y / 0.17);
  float x = s.x / 0.24 + hash1(vec2(row, 3.0) + cell);
  vec2 id = vec2(floor(x), row);
  float joint = smoothstep(0.004, 0.03, min(min(fract(x), 1.0 - fract(x)) * 0.24, min(fract(s.y / 0.17), 1.0 - fract(s.y / 0.17)) * 0.17));
  vec3 r = hash3(id + cell * 37.0);
  vec3 stone = mix(K(144.0, 134.0, 116.0), K(104.0, 100.0, 93.0), r.x * 0.75 + panel.x * 0.38);
  stone = mix(stone, K(140.0, 122.0, 104.0), step(0.86, r.y) * 0.7) * (0.92 + 0.16 * r.z);
  // The bands: long flat stones, paler with use.
  float lie = e.x < e.y ? q.y : q.x;
  float slab = floor(lie / 0.7), seam = smoothstep(0.0, 0.02, min(fract(lie / 0.7), 1.0 - fract(lie / 0.7)) * 0.7);
  vec3 flat1 = K(143.0, 136.0, 122.0) * (0.84 + 0.3 * hash1(vec2(slab, cell.x + cell.y * 7.0)));
  float gap = mix(joint, seam, band);
  vec3 c = mix(K(104.0, 95.0, 78.0), mix(stone, flat1, band), mix(0.72, gap, vis(0.14)));
  // Trodden ways are cleaner, sand gathers in the sunken panels, weeds where nobody walks.
  float sink = (panel.y - 0.5) * 0.06 + gMid * 0.05 + gSm * 0.03;
  float sand1 = smoothstep(-0.02, 0.09, -sink + gFine * 0.02 + gSm * 0.02);
  c = mix(c, K(172.0, 156.0, 128.0) * (1.0 + gFine * 0.1 + (noise(p * 17.0) - 0.5) * 0.12), sand1 * mix(0.62, 0.34, joint));
  float weeds = smoothstep(0.12, 0.5, gnoise(p / 6.1 + 91.0) + gFine * 0.25 + band * 0.12) * (1.0 - joint * 0.72);
  c = mix(c, K(92.0, 102.0, 56.0) * (0.8 + 0.4 * noise(p * 13.0)), weeds * 0.8);
  // Horses, carts and a market every week: straw, dung and mud between the stones, a worn way across.
  float muck = smoothstep(-0.05, 0.45, gnoise(p / 7.7 + 131.0) + gSm * 0.25 + gFine * 0.1);
  c = mix(c, K(121.0, 105.0, 80.0) * (1.0 + (noise(p * 9.0) - 0.5) * 0.3), muck * 0.5 * (1.0 - joint * 0.3));
  float litter = smoothstep(0.3, 0.6, gnoise(p / 2.7 + 180.0) + gFine * 0.2);
  c = mix(c, K(172.0, 150.0, 100.0) * (1.0 + strands(p, noise(p * 1.3) * 6.0, 0.03, 0.2) * 0.7), litter * 0.4);
  // Oil, puddles that have dried, soot.
  c *= 1.0 - smoothstep(0.25, 0.62, gnoise(p / 3.4 + 15.0) + gFine * 0.18) * 0.2;
  c *= 1.0 + gBig * 0.12 + gMid * 0.1;
  return Mat(c, 0.05 + sink + gap * 0.016 * vis(0.14) + weeds * 0.02 - r.z * 0.004, 0.12);
}
/** Between a yard and its meadow: short grass with bare, trodden earth between, and gravel that boots have carried out. */
Mat worn(vec2 p, vec4 f) {
  Mat g = grass(p, f, -0.10), e = soil(p, 0.2 + gMid * 0.3);
  vec3 grit = gravel_(p, uTexel).c;
  e.c = mix(e.c, K(150.0, 136.0, 110.0) * (1.0 + gSm * 0.14 + gFine * 0.1), 0.62) * mix(vec3(1.0), grit, 0.9);
  // Clumps hold on, big ones and single tufts.
  float hold = gnoise(p / 2.4 + 17.0) * 0.7 + gnoise(p / 0.8 + 3.0) * 0.55 + gnoise(p / 0.27) * 0.3 * vis(0.25) + gMid * 0.35;
  float k = smoothstep(-0.22, 0.2, hold + 0.02);
  g.c = mix(g.c, dot(g.c, vec3(0.3, 0.6, 0.1)) * vec3(1.16, 1.05, 0.72), 0.3);
  return Mat(mix(e.c, g.c, k * 0.92), mix(e.h * 0.4, g.h + 0.05, k), mix(0.08, g.g, k));
}
/** Where a heap ends: dust on the grass, and the stones that rolled furthest. */
Mat strewn(vec2 p, vec4 f) {
  Mat g = grass(p, f, -0.06);
  float dust = smoothstep(-0.25, 0.35, gnoise(p / 2.9 + 12.0) + gSm * 0.4 + gFine * 0.2);
  g.c = mix(g.c, K(152.0, 142.0, 120.0) * (1.0 + gFine * 0.14), dust * 0.5);
  for (int i = 0; i < 2; i++) {
    vec4 k = cells(p / (i == 0 ? 0.2 : 0.47) + float(i) * 9.0, 1.0);
    float bit = step((i == 0 ? 0.72 : 0.86) - dust * 0.16 - gnoise(p / 1.7 + 41.0) * 0.5, k.z) * smoothstep(0.05, 0.14, k.y - k.x + (k.w - 0.5) * 0.1) * vis(i == 0 ? 0.18 : 0.4);
    g.c = mix(g.c, masonry(k.w) * (0.66 + 0.4 * fract(k.z * 9.0)), bit * 0.85);
    g.h += bit * (i == 0 ? 0.05 : 0.12);
  }
  return g;
}
/** Lanes, yards and gardens of a shelled town: worn setts, trodden earth, plaster dust, and more broken stone the nearer to a heap. */
Mat town(vec2 p, vec4 f) {
  // Somebody owned every piece of it. The plots still show: each has its own ground, and stumps of walls and floors of rooms that are gone lie between them.
  vec2 bent = gnoise2(p / 5.3 + 8.0) * 0.5 + gnoise2(p / 0.9 + 4.0) * 0.07, q = rot(f.y * 3.14159) * p + bent;
  float deep1 = q.y / 12.7 + 0.31, row = floor(deep1), wide1 = q.x / 8.3 + hash1(vec2(row, 5.0)) * 7.0, col = floor(wide1 + 0.5);
  float cut = col + (hash1(vec2(col, row)) - 0.5) * 0.62;
  vec2 plot = vec2(wide1 < cut ? col - 1.0 : col, row);
  float back = 0.5 + (hash1(plot + 17.0) - 0.5) * 0.5;
  float part = step(back, deep1 - row);
  vec3 r = hash3(plot * 3.0 + part + 7.0);
  // Metres to the nearest line between two plots, and which line that is.
  float dx = abs(wide1 - cut) * 8.3, dy = min(min(deep1 - row, row + 1.0 - deep1), abs(deep1 - row - back)) * 12.7;
  // All of that only where houses have really fallen. A whole village has yards and lanes, and few stones.
  float broke = smoothstep(0.24, 0.66, f.z + gSm * 0.12 + gMid * 0.1);
  r = mix(vec3(0.5), r, 0.25 + 0.75 * broke);
  Mat m = yard(p, f), d = debris(p, f);
  // A village in the Ukraine has no stones: what lies about there is clay, ash and thatch.
  if (uWinter > 0.0) {
    float over = smoothstep(0.0, 0.3, gnoise(p / 6.5 + 90.0) * 0.6 + gnoise(p / 2.9 + 41.0) * 0.5 + gFine * 0.14 - 0.14) * broke;
    m = Mat(mix(m.c, d.c, over * 0.8), mix(m.h, d.h * 0.6, over), mix(m.g, d.g, over));
    m.c *= 1.0 - 0.45 * broke * smoothstep(-0.05, 0.4, gnoise(p / 9.0 + 150.0) + gSm * 0.2);
    return m;
  }
  Mat s = square(p + gMid * 0.6, f);
  float laid = smoothstep(-0.03, 0.09, (r.x - 0.58) * 0.6 + gnoise(p / 6.3 + 33.0) * 0.5 + gSm * 0.16 + gFine * 0.05 - 0.16 * (1.0 - broke));
  m = Mat(mix(m.c, s.c, laid * 0.9), mix(m.h, s.h, laid), mix(m.g, s.g, laid));
  // The floor of a kitchen: red clay tiles, swept bare by rain in places.
  vec2 room = vec2(fract(r.y * 7.0) * 2.0 + 0.6, fract(r.z * 5.0) * 1.5 + 0.5);
  float inside = step(0.6, r.y) * step(0.5, broke) * smoothstep(0.0, 0.05, min(dx - room.x * 0.35, dy - room.y * 0.5));
  vec2 t = q / 0.17, t1 = abs(fract(t) - 0.5);
  float left = inside * smoothstep(0.02, 0.16, gnoise(p / 2.6 + r.xy * 40.0) * 0.8 + gSm * 0.25 + gFine * 0.12 - 0.06);
  vec3 clay1 = r.z > 0.35 ? mix(K(134.0, 98.0, 80.0), K(112.0, 84.0, 70.0), hash1(floor(t))) : mix(K(136.0, 130.0, 118.0), K(92.0, 88.0, 82.0), mod(floor(t.x * 0.6) + floor(t.y * 0.6), 2.0));
  m.c = mix(m.c, clay1 * mix(1.0, 0.75 + 0.25 * smoothstep(0.5, 0.44, max(t1.x, t1.y)), vis(0.15)), left * 0.72);
  m.h = mix(m.h, 0.06, left);
  // Dust of falling walls lies over everything, thickest where people do not walk.
  float dust = smoothstep(-0.2, 0.3, gnoise(p / 6.0 + 12.0) * 0.8 + gSm * 0.3 + gFine * 0.12 + (r.z - 0.5) * 0.5);
  m.c = mix(m.c, K(160.0, 150.0, 125.0) * (1.0 + gFine * 0.1 + (noise(p * 13.0) - 0.5) * 0.16), dust * mix(0.14, 0.3, broke));
  float heap = smoothstep(0.0, 0.3, gnoise(p / 8.5 + 90.0) * 0.6 + gnoise(p / 2.9 + 41.0) * 0.5 + gFine * 0.14 + (r.y - 0.5) * 0.36 - 0.05);
  // What stands of the walls between: a line of stones, here a foot high, there gone.
  float on = min(dx, dy), stump = (1.0 - smoothstep(0.17, 0.24, on + gFine * 0.06)) * smoothstep(-0.02, 0.16, gnoise(p / 3.7 + 70.0) + gSm * 0.25 + (r.x - 0.5) * 0.3 - 0.02) * broke;
  float fell = (1.0 - smoothstep(0.2, 1.5, on + gSm * 0.7 + gFine * 0.3)) * smoothstep(-0.2, 0.3, gnoise(p / 4.1 + 70.0) + gSm * 0.25);
  heap = max(heap * mix(0.45, 1.0, broke), fell * 0.85 * broke);
  m = Mat(mix(m.c, d.c, heap * 0.95), mix(m.h, d.h, heap), mix(m.g, d.g, heap));
  vec4 w = cells(q / vec2(0.36, 0.3), 0.8);
  m.c = mix(m.c, mix(K(150.0, 141.0, 122.0), K(116.0, 110.0, 99.0), w.z) * mix(0.62, 1.0, smoothstep(0.02, 0.12, w.y - w.x)), stump * 0.9);
  m.h += stump * (0.14 + 0.12 * w.w);
  // Single stones and slates that flew further.
  for (int i = 0; i < 2; i++) {
    float size = i == 0 ? 0.13 : 0.33;
    vec4 k = cells(p / size + vec2(gFine, gSm) * 0.3 + float(i) * 23.0, 1.0);
    float some = mix(0.975, (i == 0 ? 0.8 : 0.93) - dust * 0.08 - gnoise(p / 2.2 + 41.0) * 0.16, broke);
    float bit = step(some, k.z) * smoothstep(0.05, 0.16, k.y - k.x + (k.w - 0.5) * 0.12) * vis(size * 0.9);
    // Dust has settled on them too.
    m.c = mix(m.c, mix(masonry(k.w), K(150.0, 140.0, 119.0), 0.3) * (0.72 + 0.36 * fract(k.z * 9.0)), bit * 0.85);
    m.h += bit * (i == 0 ? 0.03 : 0.06);
  }
  // A town that has burnt for days: grey plots, soot blown along by the wind, damp where water mains have broken, a path that is trodden pale.
  float ash = smoothstep(-0.1, 0.3, gnoise(p / 23.0 + 9.0) * 0.7 + gnoise(p / 4.5 + 150.0) * 0.4 + gSm * 0.16 + gFine * 0.1 + (r.x - 0.5) * 0.45);
  m.c = mix(m.c, dot(m.c, vec3(0.3, 0.6, 0.1)) * vec3(1.03, 0.96, 0.80), ash * 0.7) * (1.0 - ash * 0.26 * mix(0.35, 1.0, broke));
  float wetp = smoothstep(0.34, 0.46, gnoise(p / 11.0 + 61.0) + gnoise(p / 2.7 + 4.0) * 0.3 + gFine * 0.06);
  m.c *= mix(vec3(1.0), vec3(0.62, 0.59, 0.55), wetp * 0.8);
  m.g = mix(m.g, 0.32, wetp);
  float way = 1.0 - smoothstep(0.02, 0.075, abs(gnoise(p / 26.0 + 77.0) + gnoise(p / 6.0) * 0.06));
  m.c = mix(m.c, K(158.0, 146.0, 122.0) * gravel_(p, uTexel).c, way * 0.5);
  m.h *= 1.0 - way * 0.5;
  return m;
}
Mat sand(vec2 p) {
  Mat m = soil(p, 0.0);
  m.c = K(196.0, 176.0, 136.0) * (1.0 + gSm * 0.1 + gFine * 0.06);
  return m;
}
/** A bed of winter reeds, two metres high: pale straw and grey, feathery plumes that lean with the wind, ice between the stalks where it is thin. */
Mat reeds(vec2 p, vec4 f) {
  Look b = meadow_(p * 0.55, uTexel * 0.55), t = meadow_(p * 1.1 + 9.0, uTexel * 1.1);
  float bed = gnoise(p / 5.5 + 71.0) * 0.7 + gnoise(p / 1.9 + 14.0) * 0.5 + gSm * 0.2;
  vec3 c = mix(K(160.0, 146.0, 116.0), K(206.0, 190.0, 156.0), clamp(0.5 + bed * 0.7 + gMid * 0.4, 0.0, 1.0));
  c *= mix(vec3(1.0), vec3(dot(b.c, vec3(0.3, 0.6, 0.1))), 1.1) * mix(1.0, dot(t.c, vec3(0.3, 0.6, 0.1)), 0.5);
  // The plumes: brown and grey tufts, lighter where the sun shines through them.
  float plume = smoothstep(0.62, 0.86, noise(p * 6.3 + gSm)) * vis(0.12);
  c = mix(c, mix(K(134.0, 112.0, 88.0), K(206.0, 194.0, 170.0), noise(p * 2.7)), plume * 0.55);
  float h = 1.35 + bed * 0.35 + b.h * 1.1 + t.h * 0.3 + plume * 0.12;
  float open = smoothstep(0.34, 0.52, -bed - gFine * 0.1);
  vec3 floor1 = mix(K(116.0, 130.0, 136.0), K(168.0, 178.0, 180.0), 0.5 + gSm * 0.5);
  if (uWinter <= 0.0) floor1 = K(70.0, 64.0, 44.0);
  return Mat(mix(c, floor1, open), mix(h, 0.04, open), mix(0.04, 0.55, open));
}
Mat marsh(vec2 p, vec4 f) {
  Mat m = meadow(p, f), e = verge(p, f);
  Mat w = water(p, f, 0.92);
  float low = gMid + gSm * 0.4 + gFine * 0.07 + gnoise(p / 1.1 + 45.0) * 0.08;
  float k = smoothstep(0.15, 0.20, low);
  // Rushes ring the pools, dark peat between them and the water.
  m.c *= vec3(0.74, 0.76, 0.62);
  float ring = smoothstep(-0.06, 0.08, low);
  m = Mat(mix(m.c, e.c * vec3(0.74, 0.80, 0.66), ring * 0.8), mix(m.h, e.h, ring), 0.06);
  float peat = smoothstep(0.08, 0.15, low);
  m.c = mix(m.c, K(66.0, 58.0, 40.0), peat * 0.8); m.h *= 1.0 - peat * 0.8;
  // Sour ground: brownish and grey green, never lush.
  m.c = mix(vec3(dot(m.c, vec3(0.3, 0.6, 0.1))) * vec3(1.12, 1.0, 0.74), m.c, 0.55) * 0.92;
  w.h = 0.0;
  return Mat(mix(m.c, w.c, k), mix(m.h, 0.0, k), mix(0.1, 1.0, k));
}
`;
