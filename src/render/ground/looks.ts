import * as THREE from 'three';
import TABLE from './looks.json';

/**
 * Pictures of real surfaces: thousands of blades, ears, clods and stones, made by art/textures/ground.py. The painter mixes them with the tints, dry spots
 * and tracks of each field. looks.json: metres that the picture covers, metres that its height spans, mean colour, mean height.
 */
export type LookName = keyof typeof TABLE;
const NAMES = Object.keys(TABLE) as LookName[];
const DOTS = 1024;
export type Looks = Record<LookName, { colour: THREE.Texture; form: THREE.Texture }>;

let known: Promise<Looks> | null = null;
export function loadLooks(): Promise<Looks> {
  const load = async (file: string, space: string) => {
    // Unpacked beside the program, not in its way.
    const answer = await fetch(`${import.meta.env.BASE_URL}textures/${file}.webp`);
    if (!answer.ok) throw new Error(`Could not load the picture ${file}: ${answer.status}`);
    const t = new THREE.Texture(await createImageBitmap(await answer.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
    t.flipY = false;
    t.needsUpdate = true;
    t.colorSpace = space;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  };
  known ??= Promise.all(NAMES.map(async (n) => [n, { colour: await load(n, THREE.SRGBColorSpace), form: await load(`${n}-form`, THREE.NoColorSpace) }] as const)).then((l) => Object.fromEntries(l) as Looks);
  return known;
}

export const lookUniforms = (looks: Looks): Record<string, THREE.IUniform> =>
  Object.fromEntries(NAMES.flatMap((n) => [[`u_${n}`, { value: looks[n].colour }], [`u_${n}F`, { value: looks[n].form }]]));

const f = (v: number) => v.toFixed(5);
/**
 * For every picture a function `Look grass_(vec2 p, float texel)`: c = colour compared with its mean, h = metres above its mean height, n = slope.
 * Two copies, pushed aside by chance and laid over each other in patches, so that nobody sees the pattern come back.
 */
export const LOOKS_GLSL = (only: LookName[] = NAMES): string => /* glsl */ `
struct Look { vec3 c; float h; vec2 n; };
float lookPatch(vec2 p, out vec2 a, out vec2 b) {
  float k = noise(p * 0.23 + 5.0) * 9.0, i = floor(k);
  a = hash2(vec2(i, 3.0)); b = hash2(vec2(i + 1.0, 3.0));
  return smoothstep(0.25, 0.75, k - i);
}
${only.map((n) => {
    const [size, high, r, g, b, mean] = TABLE[n] as [number, number, number, number, number, number];
    return `uniform sampler2D u_${n}, u_${n}F;
const vec3 ${n}_mean = vec3(${f(r)}, ${f(g)}, ${f(b)});
Look ${n}_(vec2 p, float texel) {
  vec2 a, b, q = p * ${f(1 / size)};
  float k = lookPatch(p, a, b), level = max(0.0, log2(texel * ${f(DOTS / size)}) - 0.4);
  vec3 c = mix(textureLod(u_${n}, q + a, level).rgb, textureLod(u_${n}, q + b, level).rgb, k);
  vec3 s = mix(textureLod(u_${n}F, q + a, level).rgb, textureLod(u_${n}F, q + b, level).rgb, k);
  return Look(c / ${n}_mean, s.b * ${f(high)} - ${f(mean)}, s.rg * 2.0 - 1.0);
}`;
  }).join('\n')}
`;
