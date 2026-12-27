import * as THREE from 'three';
import type { BattleMap, Weather } from '../../shared/index.ts';
import { clamp } from '../../shared/index.ts';
import { NOISE_GLSL, hash01, noiseUniforms } from './noise.ts';

/** Metres after which the pattern of cloud shadows repeats. Larger than any map. */
const SKY = 1680;
/** Soft patches of cloud shadow, worked out once instead of for every pixel. */
function cloudPicture(): THREE.DataTexture {
  const n = 128;
  const data = new Uint8Array(n * n);
  const wave = (x: number, y: number, cells: number, seed: number): number => {
    const [u, v] = [(x / n) * cells, (y / n) * cells];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [f, g] = [u - i, v - j];
    const lean = (di: number, dj: number): number => {
      const a = hash01((i + di) % cells, (j + dj) % cells, seed) * Math.PI * 2;
      return Math.cos(a) * (f - di) + Math.sin(a) * (g - dj);
    };
    const s = f * f * f * (f * (f * 6 - 15) + 10);
    const t = g * g * g * (g * (g * 6 - 15) + 10);
    return (lean(0, 0) * (1 - s) + lean(1, 0) * s) * (1 - t) + (lean(0, 1) * (1 - s) + lean(1, 1) * s) * t;
  };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = 0.62 * wave(x, y, 8, 1) + 0.32 * wave(x, y, 17, 2) + 0.16 * wave(x, y, 34, 3);
    const t = clamp((v + 0.04) / 0.42, 0, 1);
    data[y * n + x] = t * t * (3 - 2 * t) * 255;
  }
  const picture = new THREE.DataTexture(data, n, n, THREE.RedFormat);
  picture.wrapS = picture.wrapT = THREE.RepeatWrapping;
  picture.minFilter = picture.magFilter = THREE.LinearFilter;
  picture.unpackAlignment = 1;
  picture.needsUpdate = true;
  return picture;
}

/** One set of light values, shared by every material in the scene. */
export function createEnv() {
  const v3 = () => ({ value: new THREE.Vector3() });
  return {
    uSunDir: { value: new THREE.Vector3(0.6, 0.5, -0.6).normalize() },
    /** The sun the ground was painted for. A flare moves uSunDir but not this one. */
    uPaintSun: { value: new THREE.Vector3(0.6, 0.5, -0.6).normalize() },
    /** 0 to 1: how much of the light comes from a flare. It then throws the shadows. */
    uLamp: { value: 0 },
    /** How much brighter the sky is towards the sun. It gives shape to what lies in shade. */
    uGlow: { value: 0.5 },
    uSunCol: v3(), uSkyCol: v3(), uBounce: v3(), uHazeCol: v3(),
    uHaze: { value: 0 }, uExposure: { value: 1 }, uSat: { value: 1 }, uContrast: { value: 1 },
    uWet: { value: 0 }, uNight: { value: 0 }, uTime: { value: 0 }, uClouds: { value: 0 }, uCloudPic: { value: cloudPicture() as THREE.Texture },
    ...noiseUniforms(),
    uWind: { value: new THREE.Vector2(1.6, 0.7) },
    uScreen: { value: new THREE.Vector2(1920, 1200) },
    uShadeA: { value: null as THREE.Texture | null }, uShadeB: { value: null as THREE.Texture | null },
    uShadeAM: { value: new THREE.Matrix4() }, uShadeBM: { value: new THREE.Matrix4() },
    /** x = softness in map units, y = depth offset, z = strength, w = metres per texel. */
    uShadeAP: { value: new THREE.Vector4(1 / 4096, 0.0006, 1, 0.1) }, uShadeBP: { value: new THREE.Vector4(1 / 2048, 0.0006, 1, 0.05) },
    uFlarePos: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uFlareCol: { value: [0, 1, 2].map(() => new THREE.Vector3()) },
    uFlares: { value: 0 },
    /** Where leaves draw back above men. x = how far, y = the same, but only below trees and bushes, z = 1 where no shadow of anything that moves can fall. */
    uOpen: { value: null as THREE.Texture | null }, uOpenBox: { value: new THREE.Vector4() },
    /** Reading help: 1 in the middle of the map. x0, y0, x1, y1 of the playable ground in Three.js x and z. */
    uBounds: { value: new THREE.Vector4(-1e6, -1e6, 1e6, 1e6) },
    uSightTex: { value: null as THREE.Texture | null }, uSightBox: { value: new THREE.Vector4() }, uSightOn: { value: 0 },
  };
}
export type Env = ReturnType<typeof createEnv>;

/** Where the sun stands. Radians: azimuth from north, clockwise. Real astronomy for Normandy or Ukraine at 49 degrees north. */
export function sunAt(hour: number, season: BattleMap['season']): { azimuth: number; elevation: number } {
  const summer = season === 'summer' || season === 'autumn';
  const day = season === 'summer' ? 192 : season === 'autumn' ? 285 : 36;
  // Armies in Normandy used double summer time: the sun is highest at about 14:10.
  const noon = summer ? 14.17 : 12.6;
  const lat = (49.1 * Math.PI) / 180;
  const dec = 0.4093 * Math.sin((2 * Math.PI * (day - 81)) / 365);
  const h = ((hour - noon) * Math.PI) / 12;
  const elevation = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h));
  const azimuth = Math.atan2(-Math.sin(h) * Math.cos(dec), Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(h));
  return { azimuth: (azimuth + Math.PI * 2) % (Math.PI * 2), elevation };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** The weather as a mixture: a fog that lifts is half fog and half what comes after it. The shares add up to 1. */
export type Air = Record<Weather, number>;
export const airOf = (weather: Weather, mist?: number): Air => {
  const air: Air = { clear: 0, overcast: 0, rain: 0, fog: 0, snow: 0 };
  // As long as nobody knows what is behind it, it looks grey.
  const fog = mist === undefined ? Number(weather === 'fog') : mist;
  air[weather === 'fog' ? 'overcast' : weather] = 1 - fog;
  air.fog = fog;
  return air;
};
const KINDS = ['clear', 'overcast', 'rain', 'fog', 'snow'] as const;
/** What a value comes to in this air: clear, overcast, rain, fog, snow. */
const inAir = (air: Air, ...values: [number, number, number, number, number]): number => KINDS.reduce((sum, k, i) => sum + air[k] * values[i]!, 0);

export function setLight(env: Env, hour: number, weather: Weather | Air, season: BattleMap['season']): void {
  const air = typeof weather === 'string' ? airOf(weather) : weather;
  const real = sunAt(((hour % 24) + 24) % 24, season);
  const deg = (real.elevation * 180) / Math.PI;
  const day = smooth(-7, -1.5, deg);
  const golden = 1 - smooth(4, 30, deg);
  // The picture we want is low sun. The clock still turns the shadows, but noon is pulled down and dawn is lifted a little,
  // otherwise every hedge would cover its whole field in shadow.
  const elev = ((day > 0.02 ? 23 + Math.max(0, deg) * 0.38 : 38) * Math.PI) / 180;
  const azim = day > 0.02 ? real.azimuth : (215 * Math.PI) / 180;
  env.uSunDir.value.set(Math.sin(azim) * Math.cos(elev), Math.sin(elev), -Math.cos(azim) * Math.cos(elev));

  env.uPaintSun.value.copy(env.uSunDir.value);
  env.uLamp.value = 0;

  const cover = inAir(air, 0, 0.88, 0.98, 0.97, 0.92);
  const sun = (day > 0.02 ? mix(0.5, 1, smooth(-5, 6, deg)) * 3.35 : 0.62) * (1 - cover * 0.86);
  if (day > 0.02) env.uSunCol.value.set(1, mix(0.915, 0.735, golden), mix(0.79, 0.475, golden)).multiplyScalar(sun);
  else env.uSunCol.value.set(0.50, 0.72, 1.12).multiplyScalar(sun);
  const sky = day > 0.02 ? mix(0.55, 1, smooth(-6, 10, deg)) : 0.27;
  env.uSkyCol.value.set(mix(0.40, 0.44, golden), mix(0.52, 0.50, golden), mix(0.70, 0.66, golden)).multiplyScalar(sky);
  env.uSkyCol.value.lerp(new THREE.Vector3(0.95, 0.99, 1.02).multiplyScalar(sky * inAir(air, 1.1, 1.1, 0.78, 0.95, 1.1)), cover * 0.9);
  env.uBounce.value.set(0.34, 0.30, 0.18).multiplyScalar(day > 0.02 ? 0.55 * sky * (1 - cover * 0.4) : 0.05);
  env.uHazeCol.value.set(mix(0.60, 0.80, golden), mix(0.66, 0.66, golden), mix(0.70, 0.50, golden)).multiplyScalar(day > 0.02 ? 0.62 * sky : 0.05);
  env.uHazeCol.value.lerp(new THREE.Vector3(0.56, 0.60, 0.62).multiplyScalar(day > 0.02 ? sky * inAir(air, 0.72, 0.72, 0.5, 0.72, 0.72) : 0.05), cover);
  env.uHaze.value = inAir(air, 0.085, 0.11, 0.13, 0.36, 0.22) * mix(0.8, 1.25, golden);
  env.uNight.value = 1 - day;
  env.uGlow.value = 0.62 * (1 - cover * 0.75);
  // Like a photographer: the open ground always gets about the same exposure, whatever the hour.
  const lum = (v: THREE.Vector3) => v.x * 0.26 + v.y * 0.68 + v.z * 0.06;
  const falls = lum(env.uSunCol.value) * Math.sin(elev) + lum(env.uSkyCol.value);
  const meter = day > 0.02 ? Math.min(1.25, (1.6 / falls) ** 0.9) : 1;
  // Snow throws the light back.
  const white = season === 'winter' ? 0.475 : season === 'thaw' ? 0.8 : 1;
  env.uExposure.value = white * meter * mix(1.02, 0.98, day) * (1 - cover * inAir(air, 0.02, 0.02, -0.12, 0.02, 0.24));
  // Snow would shout the blue of the moonlight.
  env.uSat.value = mix(season === 'winter' ? 0.24 : season === 'thaw' ? 0.32 : 0.5, 0.93, day) * (1 - cover * 0.22);
  env.uContrast.value = mix(mix(1, 1.06, 1 - cover), 1.3, air.rain);
  env.uWet.value = air.rain;
  env.uClouds.value = 0.34 * day * air.clear;
}

/** Shared by every material: light, shadow, haze and the final photographic tone. World = Three.js axes. */
export const LIGHT_GLSL = /* glsl */ `
precision highp float;
precision highp sampler2DShadow;
uniform vec3 uSunDir, uSunCol, uSkyCol, uBounce, uHazeCol;
uniform float uHaze, uExposure, uSat, uContrast, uWet, uNight, uTime, uClouds, uFlares, uSightOn, uLamp, uGlow;
uniform vec2 uWind, uScreen;
uniform sampler2DShadow uShadeA, uShadeB;
uniform mat4 uShadeAM, uShadeBM;
uniform vec4 uShadeAP, uShadeBP, uBounds, uSightBox;
uniform vec4 uFlarePos[3];
uniform vec3 uFlareCol[3];
uniform sampler2D uSightTex, uOpen, uCloudPic;
uniform vec4 uOpenBox;
${NOISE_GLSL}
/** Pictures are read with an explicit level everywhere: otherwise Windows works out both sides of every branch around them. */
float shadeMap(sampler2DShadow map, mat4 m, vec4 par, vec3 wp, vec3 n, float spread) {
  vec4 q4 = m * vec4(wp + n * par.w * 1.4, 1.0);
  vec3 q = q4.xyz / q4.w;
  vec2 edge = abs(q.xy - 0.5);
  if (max(edge.x, edge.y) > 0.495 || q.z > 1.0) return 1.0;
  q.z -= par.y;
  // Every read already blends four dots of the shadow picture.
  if (spread <= 0.0) return textureLod(map, q, 0.0);
  // A square turned a little, so that no edge runs along the rows of the picture.
  vec2 r = par.xx * vec2(0.82, 0.34) * spread, t = vec2(-r.y, r.x);
  return (textureLod(map, vec3(q.xy + r, q.z), 0.0) + textureLod(map, vec3(q.xy - r, q.z), 0.0) + textureLod(map, vec3(q.xy + t, q.z), 0.0) + textureLod(map, vec3(q.xy - t, q.z), 0.0)) * 0.25;
}
vec4 openAt(vec3 wp) { return textureLod(uOpen, (wp.xz - uOpenBox.xy) * uOpenBox.zw, 0.0); }
/** 1 = in the sun, as far as things that never move are concerned. Enough for leaves: nobody sees the shadow of a man on them, nor how soft the edge is. */
float sunlitStill(vec3 wp, vec3 n) { return max(shadeMap(uShadeA, uShadeAM, uShadeAP, wp, n, 0.0), openAt(wp).g * 0.55); }
/** 1 = in the sun. */
float sunlit(vec3 wp, vec3 n) {
  // Where leaves draw back above men, some light falls in.
  vec4 open = openAt(wp);
  float s = max(shadeMap(uShadeA, uShadeAM, uShadeAP, wp, n, 1.3), open.g * 0.55);
  // Most of the ground lies far from anything that moves, and is spared the second look.
  if (s > 0.01 && (open.b < 0.99 || uLamp > 0.0)) s = min(s, shadeMap(uShadeB, uShadeBM, uShadeBP, wp, n, 1.1));
  return s;
}
float cloudShade(vec3 wp) {
  if (uClouds <= 0.0) return 1.0;
  return 1.0 - uClouds * textureLod(uCloudPic, wp.xz / ${SKY}.0 + uWind * uTime * 0.00028, 0.0).r;
}
/** sh = shadow of the first flare. */
vec3 flareLight(vec3 wp, vec3 n, float sh) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < int(uFlares); i++) {
    vec3 d = uFlarePos[i].xyz - wp;
    float l = length(d);
    sum += uFlareCol[i] * max(dot(n, d / l) * 0.85 + 0.15, 0.0) / (1.0 + l * l / (uFlarePos[i].w * uFlarePos[i].w)) * (i == 0 && uLamp > 0.0 ? 0.06 + 0.94 * sh : 1.0);
  }
  return sum;
}
/** Light on a matt surface. sh = sun (0 to 1), ao = open sky (0 to 1). */
vec3 lit(vec3 albedo, vec3 n, float sh, float ao, vec3 wp) {
  float d = max(dot(n, uSunDir), 0.0);
  vec3 l = uSunCol * d * sh * cloudShade(wp);
  l += uSkyCol * (n.y * 0.42 + 0.58 + dot(n.xz, uSunDir.xz) * uGlow * vec3(1.12, 1.0, 0.82)) * ao;
  l += uBounce * (0.65 - n.y * 0.35) * ao;
  if (uFlares > 0.0) l += flareLight(wp, n, sh) * ao;
  return albedo * l;
}
/** Haze, reading help and the tone curve of colour film. Gives finished screen colours. */
vec3 develop(vec3 c, vec3 wp) {
  float away = length(cameraPosition - wp);
  float veil = uHaze * (1.0 - exp(-away / 420.0)) * 1.15;
  // Fog drifts in banks: here one sees nothing, there it opens for a while.
  if (uHaze > 0.23) veil *= 0.68 + 1.0 * textureLod(uCloudPic, wp.xz / 310.0 + uWind * uTime * 0.0011, 0.0).r;
  c = mix(c, uHazeCol, clamp(veil, 0.0, 0.92));
  if (uSightOn > 0.0) {
    vec2 q = (wp.xz - uSightBox.xy) / uSightBox.zw;
    float clear = (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) ? 0.0 : textureLod(uSightTex, q, 0.0).r;
    float g = dot(c, vec3(0.25, 0.6, 0.15));
    c = mix(mix(vec3(g) * vec3(0.86, 0.96, 1.1), c, 0.35) * 0.42, c * 1.06, mix(1.0, clear, uSightOn));
  }
  vec2 out2 = max(uBounds.xy - wp.xz, wp.xz - uBounds.zw);
  float beyond = max(max(out2.x, out2.y), 0.0);
  if (beyond > 0.0) {
    float k = smoothstep(0.0, 9.0, beyond);
    c = mix(c, vec3(dot(c, vec3(0.3, 0.55, 0.15))) * vec3(0.95, 0.93, 0.86), k * 0.8) * mix(1.0, 0.22, k);
    c = mix(c, vec3(0.0065, 0.0068, 0.0052), smoothstep(4.0, 22.0, beyond));
  }
  c *= uExposure;
  float g = dot(c, vec3(0.2627, 0.678, 0.0593));
  // An eye that is used to the dark sees more than a film would: dark earth beside snow is not black.
  float bright = g;
  if (uNight > 0.0) { float lift = pow(clamp(g / 0.2, 0.004, 1.0), -0.21 * uNight * (1.0 - uLamp * 0.6)); c *= lift; g *= lift; }
  // At night only what a fire lights up keeps its colour.
  float warm = uNight > 0.0 ? uNight * smoothstep(0.25, 0.95, (c.r - c.b) / (g + 0.001)) * smoothstep(0.015, 0.12, bright) * (1.0 - uLamp) : 0.0;
  c = max(mix(vec3(g), c, mix(uSat, 0.82, warm)), 0.0);
  // Film curve: soft shoulder, slightly lifted and cool darks, warm lights.
  c = c * (c * 2.35 + 0.045) / (c * (c * 2.2 + 0.56) + 0.105);
  c = clamp(c, 0.0, 1.0);
  c = mix(c, c * c * (3.0 - 2.0 * c), (uContrast - 0.94));
  c = pow(c, vec3(1.0 / 2.2));
  c += (1.0 - c) * vec3(0.012, 0.018, 0.028) * (1.0 - uNight * 0.4);
  // Moonlight is grey, but we remember it blue.
  c = mix(c, c * vec3(0.84, 0.95, 1.10), uNight * 0.7 * (1.0 - uLamp * 0.85) * (1.0 - warm));
  vec2 v = gl_FragCoord.xy / uScreen - 0.5;
  c *= 1.0 - dot(v, v) * 0.34;
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 160.0;
  return c;
}
`;

/** Shader material that knows the light. Give only your own uniforms. All quality levels share the same programs, or changing the level would mean a long wait on Windows. */
export function litMaterial(env: Env, options: {
  vertex: string; fragment: string; uniforms?: Record<string, THREE.IUniform>; defines?: Record<string, string | number>;
  side?: THREE.Side; transparent?: boolean; depthWrite?: boolean; blending?: THREE.Blending; alphaToCoverage?: boolean; polygonOffset?: number;
}): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { ...env, ...options.uniforms },
    defines: options.defines ?? {},
    vertexShader: `precision highp float;\nuniform float uTime;\nuniform vec2 uWind;\n${options.vertex}`,
    fragmentShader: `${LIGHT_GLSL}\n${options.fragment}`,
    side: options.side ?? THREE.FrontSide,
    transparent: options.transparent ?? false,
    depthWrite: options.depthWrite ?? true,
    blending: options.blending ?? THREE.NormalBlending,
  });
  m.alphaToCoverage = options.alphaToCoverage ?? false;
  if (options.polygonOffset) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: options.polygonOffset, polygonOffsetUnits: options.polygonOffset });
  m.toneMapped = false;
  return m;
}
