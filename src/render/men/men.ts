import * as THREE from 'three';
import type { BattleMap, SideView, SoldierView, TeamView, Vec2 } from '../../shared/index.ts';
import { SURFACES, clamp } from '../../shared/index.ts';
import { Banks } from '../core/height.ts';
import type { Env } from '../core/light.ts';
import { litMaterial } from '../core/light.ts';
import { hash01 } from '../core/noise.ts';
import type { Shadows } from '../core/shadows.ts';
import { depthMaterial } from '../core/shadows.ts';
import type { Box } from '../plants/plants.ts';
import type { Model, Skeleton, V3 } from './model.ts';
import { loadModels } from './model.ts';
import type { Person } from './moves.ts';
import { moment } from './moves.ts';
import type { Pose } from './solve.ts';
import { K, KEYS, SLOTS, SLOT_OTHER, SLOT_WEAPON, Solver, apply, euler, m3, mul } from './solve.ts';

export type Nation = 'us' | 'de';
/** Colours as on a photo, in the order of the materials in art/men/soldier.py. */
const COLOURS: Record<Nation, V3[]> = {
  us: [[196, 148, 118], [78, 58, 40], [255, 255, 255], [124, 113, 80], [88, 77, 52], [116, 107, 76], [84, 53, 33], [122, 115, 76], [74, 76, 49], [50, 51, 50], [96, 62, 38], [84, 58, 36], [122, 116, 78], [104, 102, 76], [120, 36, 30], [228, 226, 218]],
  de: [[196, 148, 118], [96, 74, 48], [255, 255, 255], [91, 95, 82], [82, 84, 79], [102, 102, 84], [42, 37, 33], [104, 104, 78], [74, 79, 70], [42, 43, 46], [80, 54, 36], [44, 36, 30], [112, 110, 84], [80, 60, 42], [66, 76, 65], [228, 226, 218]],
};
const PART = { helmet: 1, pack: 2, medic: 3, radio: 4, leader: 5, belt: 6, bandage: 7, sling: 8, cap: 9 } as const;
const ROWS = 512;

export const MAN_VERTEX = /* glsl */ `
in vec2 aPart; in vec4 aPaint;
in vec4 aMan;   // row, optional parts, tone, hidden height
in vec4 aFoot;  // x, ground, z, second tone
uniform highp sampler2D uBones;
uniform vec3 uPalette[16];
#ifdef RIGID
uniform float uSlot;
#else
in vec4 aBone; in vec4 aWeight;
#endif
out vec3 vW; out vec3 vN; out vec3 vC; out vec3 vRest; out vec3 vKind; out float vOver; flat out int vMat;
void main() {
  int row = int(aMan.x + 0.5);
  vec4 a = vec4(0.0), b = vec4(0.0), c = vec4(0.0);
#ifdef RIGID
  int s = int(uSlot + 0.5) * 3;
  a = texelFetch(uBones, ivec2(s, row), 0); b = texelFetch(uBones, ivec2(s + 1, row), 0); c = texelFetch(uBones, ivec2(s + 2, row), 0);
#else
  for (int i = 0; i < 4; i++) {
    if (aWeight[i] <= 0.0) continue;
    int s = int(aBone[i] + 0.5) * 3;
    a += aWeight[i] * texelFetch(uBones, ivec2(s, row), 0); b += aWeight[i] * texelFetch(uBones, ivec2(s + 1, row), 0); c += aWeight[i] * texelFetch(uBones, ivec2(s + 2, row), 0);
  }
#endif
  vec4 p = vec4(position, 1.0);
  vW = vec3(dot(a, p), dot(b, p), dot(c, p));
  int part = int(aPart.x + 0.5);
  if (part > 0 && ((int(aMan.y + 0.5) >> part) & 1) == 0) vW = aFoot.xyz;
  vN = normalize(vec3(dot(a.xyz, normal), dot(b.xyz, normal), dot(c.xyz, normal)));
  int mat = int(aPart.y + 0.5);
  vMat = mat;
  vC = uPalette[mat] * aPaint.rgb * aPaint.rgb * 4.0;
  // The black uniform of the German tank men.
  if ((mat == 3 || mat == 4 || mat == 14) && ((int(aMan.y + 0.5) >> 15) & 1) == 1) vC = vec3(0.024, 0.024, 0.026) * aPaint.rgb * aPaint.rgb * 4.0;
  // No two uniforms have faded alike.
  if (mat == 3) vC *= vec3(1.0 + aMan.z * 0.2, 1.0 + aMan.z * 0.17, 1.0 + aMan.z * 0.1);
  if (mat == 4 || mat == 5 || mat == 8) vC *= vec3(1.0 + aFoot.w * 0.2, 1.0 + aFoot.w * 0.18, 1.0 + aFoot.w * 0.14);
  // Sunburnt, pale, dirty: and hair from fair to black.
  if (mat == 0) vC *= mix(vec3(0.70, 0.64, 0.60), vec3(0.98, 0.96, 0.94), aFoot.w * 0.5 + 0.5);
  if (mat == 1) vC *= mix(vec3(0.35), vec3(2.3, 2.0, 1.5), smoothstep(-0.6, 1.0, aMan.z));
  vKind = vec3(mat <= 2 ? 1.0 : 0.0, mat == 8 || mat == 9 ? 1.0 : mat == 6 || mat == 11 || mat == 10 ? 0.55 : 0.0, aPaint.a);
  vRest = position;
  vOver = vW.y - aFoot.y - aMan.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
export const MAN_FRAGMENT = /* glsl */ `
in vec3 vW; in vec3 vN; in vec3 vC; in vec3 vRest; in vec3 vKind; in float vOver; flat in int vMat;
uniform float uBoost, uDetail;
layout(location = 0) out vec4 o;
void main() {
  if (vOver < 0.0 && vOver < (noise(vW.xz * 11.0) - 0.7) * 0.3) discard;
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  float ao = vKind.z;
  vec3 c = vC;
  if (uDetail > 0.0 && vKind.x < 0.5) {
    // Woven cloth, wear and Norman mud.
    float w = noise(vRest.xy * 210.0 + vRest.z * 90.0) + noise(vRest.zy * 95.0);
    c *= 1.0 + (w - 1.0) * 0.12 * uDetail * (1.0 - vKind.y);
    float blot = noise(vRest.xy * 13.0 + vRest.z * 17.0);
    c *= 0.93 + 0.14 * blot;
#ifdef RIGID
    float along = vRest.z, across = vRest.y * 1.3 + vRest.x;
    if (vMat == 10) {
      // Oiled walnut: long dark streaks, fine pores, darker where hands and years have been.
      float bend = noise(vec2(along * 5.0, across * 9.0)) * 0.5;
      float band = noise(vec2(along * 3.0, across * 62.0 + bend * 7.0)), fine = noise(vec2(along * 22.0, across * 420.0 + bend * 20.0));
      c *= 0.62 + 0.62 * band + 0.24 * (fine - 0.5);
      c = mix(c, c * vec3(0.62, 0.55, 0.5), smoothstep(0.5, 0.9, blot) * 0.6);
      n = normalize(n + vec3(0.0, (fine - 0.5) * 0.10, 0.0));
    } else if (vMat == 9) {
      // Phosphated or blued steel: scratched along, bright where it rubs.
      float scratch = noise(vec2(along * 26.0, across * 700.0)), rub = noise(vRest.zy * 60.0) * 0.6 + noise(vRest.zx * 190.0) * 0.4;
      float bent = clamp(length(fwidth(n)) / max(length(fwidth(vRest)), 1e-5) * 0.0035, 0.0, 1.0);
      c *= 0.86 + 0.28 * scratch;
      c = mix(c, vec3(0.19, 0.185, 0.175), smoothstep(0.35, 0.8, bent * 0.8 + rub * 0.35 - 0.05) * 0.55);
    }
#else
    c = mix(c, vec3(0.20, 0.145, 0.09), smoothstep(0.62, 0.0, vRest.y) * smoothstep(0.25, 0.8, blot) * 0.62);
#endif
  }
  if (vKind.x < 0.5) c *= 1.0 - uWet * 0.22;
  c *= uBoost;
  // Men in the shade of a hedge must still be found.
  vec3 help = c * uSkyCol * (uBoost - 1.0) * 1.6;
  float sun = sunlit(vW, n);
  vec3 l = lit(c, n, sun, 0.35 + 0.65 * ao, vW);
  vec3 v = normalize(cameraPosition - vW), h = normalize(v + uSunDir);
  float gloss = max(vKind.y, uWet * 0.6);
  l += uSunCol * sun * gloss * pow(max(dot(n, h), 0.0), 26.0) * 0.16;
  l += uSkyCol * gloss * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.16;
  if (uDetail > 0.0 && (vMat == 9 || vMat == 8 || vMat == 10)) {
    // The world mirrored in metal and oiled wood: bright sky above, dark grass below, the low sun.
    vec3 r = reflect(-v, n);
    vec3 world = mix(vec3(0.05, 0.06, 0.025), uSkyCol * 1.25 + uHazeCol * 0.35, smoothstep(-0.12, 0.3, r.y)) * (0.4 + 0.6 * ao);
    world += uSunCol * sun * pow(max(dot(r, uSunDir), 0.0), vMat == 9 ? 48.0 : 20.0) * (vMat == 9 ? 1.6 : 0.5);
    float edge = pow(1.0 - max(dot(n, v), 0.0), 4.0);
    l += world * (vMat == 9 ? 0.060 + edge * 0.30 : vMat == 8 ? 0.018 + edge * 0.10 : 0.028 + edge * 0.16) * uDetail;
  }
  l += help;
  // Skin lets some light through.
  l += c * uSunCol * vec3(0.5, 0.18, 0.08) * vKind.x * sun * clamp(0.35 - abs(dot(n, uSunDir)), 0.0, 1.0);
  o = vec4(develop(l, vW), 1.0);
}`;

interface Mind {
  from: Pose;
  last: Pose;
  key: string;
  mix: number;
  span: number;
  x0: number; y0: number; x1: number; y1: number; tick: number;
  heading: number;
  person: Person;
  muzzle: V3 | null;
  seen: number;
  shotAt: number;
  /** Where he has walked through standing crops since the last time it was painted. */
  trail: Vec2[];
}

/** One shape, drawn for many men at once. */
export class Crowd {
  readonly geometry = new THREE.InstancedBufferGeometry();
  private man: THREE.InstancedBufferAttribute;
  private foot: THREE.InstancedBufferAttribute;
  private meshes: THREE.Mesh[] = [];
  count = 0;
  constructor(shape: THREE.BufferGeometry, max: number, material: THREE.Material | null, scene: THREE.Scene, dark: THREE.Material | null, shade: THREE.Scene) {
    this.geometry.index = shape.index;
    for (const [name, a] of Object.entries(shape.attributes)) this.geometry.setAttribute(name, a);
    this.man = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.foot = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    for (const a of [this.man, this.foot]) a.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('aMan', this.man);
    this.geometry.setAttribute('aFoot', this.foot);
    for (const [s, m] of [[scene, material], [shade, dark]] as const) {
      if (!m) continue;
      const mesh = new THREE.Mesh(this.geometry, m);
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      s.add(mesh);
      this.meshes.push(mesh);
    }
  }
  add(row: number, flags: number, tone: number, hidden: number, x: number, h: number, z: number, tone2: number): void {
    const i = this.count++;
    this.man.setXYZW(i, row, flags, tone, hidden);
    this.foot.setXYZW(i, x, h, z, tone2);
  }
  done(): void {
    this.geometry.instanceCount = this.count;
    for (const m of this.meshes) m.visible = this.count > 0;
    this.man.needsUpdate = this.foot.needsUpdate = true;
  }
}

export interface MenAssets { skeleton: Record<Nation, Skeleton>; man: Record<Nation, Model>; weapons: Record<string, Model> }
let assets: Promise<MenAssets> | null = null;
export function loadMen(): Promise<MenAssets> {
  const at = `${import.meta.env.BASE_URL}models/`;
  assets ??= Promise.all([loadModels(`${at}men-us.bin`, 'man'), loadModels(`${at}men-de.bin`, 'man'), loadModels(`${at}weapons.bin`, 'thing')]).then(([us, de, w]) => ({
    skeleton: { us: us.skeleton!, de: de.skeleton! }, man: { us: us.models['man']!, de: de.models['man']! }, weapons: w.models,
  }));
  return assets;
}

/** Whose colours a weapon wears. */
export const germanWeapon = (name: string) => /k98|kar98|g43|mp40|mg42|fg42|p38|panzer|granat|geball|grw|pak/i.test(name);

export const palette = (nation: Nation) => ({ value: COLOURS[nation].map((c) => new THREE.Vector3(...c.map((v) => (v / 255) ** 2.2))) });

export interface Seen { id: string; team: string; own: boolean; x: number; y: number; h: number }

export class Men {
  /** Where everybody on the screen is right now, for the pointer, the marks on the ground and the leaves. */
  readonly seen: Seen[] = [];
  private minds = new Map<string, Mind>();
  private bones = new Float32Array(ROWS * SLOTS * 12);
  private picture: THREE.DataTexture;
  private solvers: Record<Nation, Solver>;
  private bodies: Record<Nation, Crowd[]>;
  private shades: Record<Nation, Crowd[]>;
  private arms = new Map<string, Crowd[]>();
  private map: BattleMap;
  private assets: MenAssets;
  private now = 0;
  private frame = 0;
  private near: boolean;
  private banks: Banks;
  private boost = { value: 1 };
  private detail = { value: 1 };
  private world = m3();
  private turnY = m3();
  private tilt = m3();

  /** Near: true on the army screen, where faces are close enough to look at. */
  constructor(map: BattleMap, env: Env, scene: THREE.Scene, shadows: Shadows, a: MenAssets, near = false) {
    this.map = map;
    this.banks = new Banks(map);
    this.near = near;
    this.assets = a;
    this.picture = new THREE.DataTexture(this.bones, SLOTS * 3, ROWS, THREE.RGBAFormat, THREE.FloatType);
    this.solvers = { us: new Solver(a.skeleton.us), de: new Solver(a.skeleton.de) };
    const common = { uBones: { value: this.picture }, uBoost: this.boost, uDetail: this.detail };
    const crowds = (nation: Nation) => {
      const uniforms = { ...common, uPalette: palette(nation) };
      const material = litMaterial(env, { vertex: MAN_VERTEX, fragment: MAN_FRAGMENT, uniforms, side: THREE.DoubleSide });
      const dark = depthMaterial(MAN_VERTEX, uniforms);
      const levels = a.man[nation].levels;
      return { seen: (near ? levels : levels.slice(1)).map((g) => new Crowd(g, ROWS, material, scene, null, shadows.moving)), dark: levels.slice(2).map((g) => new Crowd(g, ROWS, null, scene, dark, shadows.moving)) };
    };
    const us = crowds('us');
    const de = crowds('de');
    this.bodies = { us: us.seen, de: de.seen };
    this.shades = { us: us.dark, de: de.dark };
    for (const [name, m] of Object.entries(a.weapons)) {
      const uniforms = { ...common, uPalette: palette(germanWeapon(name) ? 'de' : 'us'), uSlot: { value: SLOT_WEAPON } };
      const material = litMaterial(env, { vertex: MAN_VERTEX, fragment: MAN_FRAGMENT, uniforms, defines: { RIGID: 1 }, side: THREE.DoubleSide });
      const dark = depthMaterial(MAN_VERTEX, uniforms, undefined, undefined, { RIGID: 1 });
      this.arms.set(name, m.levels.map((g) => new Crowd(g, 160, material, scene, dark, shadows.moving)));
    }
  }

  /** The gun of this man has just fired. Returns where the muzzle is, if he is on the screen. */
  shot(id: string): V3 | null {
    const m = this.minds.get(id);
    if (!m) return null;
    m.shotAt = this.now;
    return m.seen >= this.frame - 1 ? m.muzzle : null;
  }

  update(view: SideView, blend: number, metresPerPixel: number, box: Box, hatches: Map<string, { at: V3; heading: number }>): void {
    const time = (view.tick + blend) / 10;
    const dt = clamp(time - this.now, 0, 0.5);
    this.now = time;
    this.frame++;
    this.seen.length = 0;
    const level = metresPerPixel < 0.052 ? 0 : metresPerPixel < 0.12 ? 1 : 2;
    // Far away men are drawn a little larger, as on a staff map, so that they can still be found.
    const scale = this.near ? 1 : clamp(1.08 + (metresPerPixel - 0.03) * 5.6, 1.08, 2.2);
    this.boost.value = this.near ? 1 : 1.18 + clamp((metresPerPixel - 0.03) * 4, 0, 0.42);
    this.detail.value = level === 0 ? 1 : 0;
    const all = [...this.bodies.us, ...this.bodies.de, ...this.shades.us, ...this.shades.de, ...[...this.arms.values()].flat()];
    for (const c of all) c.count = 0;
    let row = 0;
    const team = (t: TeamView, own: boolean) => {
      // Who carries whom: a helper on the move with a fallen man at the same spot.
      const loads = new Map<string, SoldierView>();
      const bearers = new Set<string>();
      for (const a of t.soldiers) {
        if (a.health !== 'down') continue;
        const by = t.soldiers.find((b) => b.id !== a.id && b.action === 'help' && Math.hypot(b.at.x - a.at.x, b.at.y - a.at.y) < 0.45);
        if (!by || (this.minds.get(by.id)?.person.speed ?? 0) < 0.15) continue;
        loads.set(a.id, by);
        bearers.add(by.id);
      }
      const nation: Nation = t.template.startsWith('de') || (t.side === 'axis' && !t.template.startsWith('us')) ? 'de' : 'us';
      const tank = /Sherman|Stuart|M10|Panther|Panzer4|Stug/.test(t.template);
      const black = /Panther|Panzer4/.test(t.template);
      for (const s of t.soldiers) {
        const inside = t.vehicle && Math.hypot(s.at.x - t.vehicle.at.x, s.at.y - t.vehicle.at.y) < 2.5 && (t.vehicle.state !== 'abandoned' || s.health === 'dead');
        // Only the commander is seen, from the chest up in his hatch, and only while nobody shoots at him.
        const hatch = inside && s.role === 'vehicleCommander' && s.pinned < 0.15 && s.health === 'fit' ? hatches.get(t.id) : undefined;
        if (inside && !hatch) continue;
        const mind = this.mind(s, view.tick);
        const x = hatch ? hatch.at[0] : mind.x0 + (mind.x1 - mind.x0) * blend;
        const y = hatch ? -hatch.at[2] : mind.y0 + (mind.y1 - mind.y0) * blend;
        const h = hatch ? hatch.at[1] - 1.3 : this.banks.at(x, y) + s.lift;
        if (!hatch) this.seen.push({ id: s.id, team: t.id, own, x, y, h });
        this.advance(mind, hatch ? { ...s, posture: 'stand', action: 'idle', heading: hatch.heading, weapon: '', inBuilding: 'hatch' } : loads.has(s.id) ? { ...s, heading: loads.get(s.id)!.heading } : s, dt, loads.has(s.id) ? 'load' : bearers.has(s.id) ? 'bearer' : null);
        if (x < box.x0 - 3 || x > box.x1 + 3 || y < box.y0 - 3 || y > box.y1 + 3 || row >= ROWS) continue;
        mind.seen = this.frame;
        this.place(mind, mind.person.view, nation, x, y, h, hatch ? 1 : scale, row);
        const luck = mind.person.luck;
        const carried = loads.has(s.id);
        let flags = carried ? 0 : 1 << (tank ? PART.cap : PART.helmet);
        if (black) flags |= 1 << 15;
        if (s.role === 'radioman') flags |= 1 << PART.radio;
        else if (s.role === 'medic') flags |= 1 << PART.medic;
        else if (s.role === 'leader' || (tank && s.role === 'vehicleCommander')) flags |= 1 << PART.leader;
        else if (!inside && !carried && !tank && (luck * 13) % 1 < 0.62) flags |= 1 << PART.pack;
        if ((s.role === 'loader' || s.role === 'ammoBearer' || s.role === 'gunner') && /mg42|m19/.test(s.weapon)) flags |= 1 << PART.belt;
        if (s.health === 'wounded' || carried) flags |= 1 << PART.bandage;
        if (mind.person.slung) flags |= 1 << PART.sling;
        const tone = ((luck * 7) % 1) * 2 - 1;
        const tone2 = ((luck * 31) % 1) * 2 - 1;
        const hidden = s.lift > 0.5 || hatch ? -9 : this.cover(x, y, s) * scale;
        this.bodies[nation][level]!.add(row, flags, tone, hidden, x, h, -y, tone2);
        this.shades[nation][Math.min(level, 1)]!.add(row, flags, tone, -9, x, h, -y, tone2);
        if (!hatch && !carried) this.arms.get(s.weapon)?.[Math.min(level, 2)]?.add(row, flags, 0, hidden, x, h, -y, tone2);
        row++;
      }
    };
    for (const t of view.own) team(t, true);
    for (const c of view.contacts) if (c.team) team(c.team, false);
    for (const c of all) c.done();
    if (row > 0) this.picture.needsUpdate = true;
    if (this.frame % 600 === 0) for (const [id, m] of this.minds) if (m.tick < view.tick - 600) this.minds.delete(id);
  }

  private mind(s: SoldierView, tick: number): Mind {
    let m = this.minds.get(s.id);
    if (!m) {
      let n = 0;
      for (let i = 0; i < s.id.length; i++) n = Math.imul(n ^ s.id.charCodeAt(i), 16777619);
      m = {
        from: new Float32Array(KEYS.length), last: new Float32Array(KEYS.length), key: '', mix: 1, span: 0.4, x0: s.at.x, y0: s.at.y, x1: s.at.x, y1: s.at.y, tick, heading: s.heading,
        person: { view: s, luck: hash01(n, 17), time: 0, walked: 0, speed: 0, since: 9, sinceShot: 9, hold: null, atGun: false, carry: null }, muzzle: null, seen: 0, shotAt: -99, trail: [],
      };
      this.minds.set(s.id, m);
    }
    if (m.tick !== tick) {
      const jump = Math.hypot(s.at.x - m.x1, s.at.y - m.y1) > 3;
      m.x0 = jump ? s.at.x : m.x1;
      m.y0 = jump ? s.at.y : m.y1;
      m.x1 = s.at.x;
      m.y1 = s.at.y;
      this.tread(m, s);
      m.person.speed = (Math.hypot(m.x1 - m.x0, m.y1 - m.y0) * 10) / Math.max(1, tick - m.tick);
      m.tick = tick;
    }
    return m;
  }

  /** Men leave a trail in corn and long grass. */
  private tread(m: Mind, s: SoldierView): void {
    const last = m.trail[m.trail.length - 1];
    if (last && Math.hypot(last.x - s.at.x, last.y - s.at.y) < 0.8) return;
    const tall = this.crop(s.at.x, s.at.y) > 0.3 && !s.inBuilding;
    if (last && Math.hypot(last.x - s.at.x, last.y - s.at.y) > 4) m.trail = [];
    if (tall) m.trail.push({ ...s.at });
    if (m.trail.length > 1 && (!tall || m.trail.length > 24)) {
      this.trails.push(m.trail);
      m.trail = tall ? [{ ...s.at }] : [];
    } else if (!tall) m.trail = [];
  }
  private trails: Vec2[][] = [];
  private flushed = 0;
  /** Fresh trails, handed over every few seconds because painting the ground costs time. */
  takeTrails(): Vec2[][] {
    if (this.now - this.flushed < 3.5 && this.now >= this.flushed) return [];
    this.flushed = this.now;
    for (const m of this.minds.values()) {
      if (m.trail.length < 3) continue;
      this.trails.push(m.trail);
      m.trail = m.trail.slice(-1);
    }
    return this.trails.splice(0);
  }

  /** Lets time pass for one man: turning, walking, and gliding from one way of standing to the next. */
  private advance(m: Mind, s: SoldierView, dt: number, carry: Person['carry']): void {
    const p = m.person;
    p.view = s;
    p.carry = carry;
    p.time += dt;
    p.since += dt;
    p.walked += p.speed * dt;
    p.sinceShot = this.now - m.shotAt;
    p.hold = this.assets.weapons[s.weapon]?.hold ?? null;
    const moving = s.action === 'walk' || s.action === 'run' || s.action === 'crawl';
    p.atGun = p.hold?.ground !== undefined && !moving && s.health !== 'down' && s.health !== 'dead' && (s.posture === 'prone' || p.hold.ground > 0.3 || p.hold.ground === 0);
    const act = s.action === 'fire' ? 'aim' : s.action === 'fall' ? 'hide' : s.action;
    const key = carry ? carry : s.health === 'down' || s.health === 'dead' ? 'fallen' : `${s.posture}${act}${s.nerve === 'surrendered' ? 's' : s.nerve === 'frozen' ? 'f' : ''}${p.atGun ? 'g' : ''}`;
    if (key !== m.key) {
      m.from.set(m.last);
      const quick = m.key === '' || Math.abs(dt) > 0.4;
      m.span = key === 'fallen' || carry ? 0.6 : m.key.slice(0, 4) !== key.slice(0, 4) ? 0.6 : 0.32;
      m.mix = quick ? 1 : 0;
      m.key = key;
      p.since = 0;
    }
    m.mix = Math.min(1, m.mix + dt / m.span);
    let turn = s.heading - m.heading;
    turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
    const rate = (s.posture === 'prone' ? 2.4 : 7) * dt;
    m.heading += key === 'fallen' ? 0 : dt > 0.4 || dt === 0 && m.seen === 0 ? turn : clamp(turn, -rate, rate);
  }

  private place(m: Mind, s: SoldierView, nation: Nation, x: number, y: number, h: number, scale: number, row: number): void {
    const goal = moment(m.person);
    const k = m.mix * m.mix * (3 - 2 * m.mix);
    const p = m.last;
    for (let i = 0; i < p.length; i++) p[i] = m.from[i]! + (goal[i]! - m.from[i]!) * k;
    if (k >= 1) p.set(goal);
    // The ground under him.
    const sin = Math.sin(m.heading);
    const cos = Math.cos(m.heading);
    const g = (dx: number, dy: number) => this.banks.at(x + dx, y + dy);
    const inside = s.lift > 0.3 || s.inBuilding !== undefined;
    const ahead = inside ? 0 : (g(sin * 0.7, cos * 0.7) - g(-sin * 0.7, -cos * 0.7)) / 1.4;
    const right = inside ? 0 : (g(cos * 0.5, -sin * 0.5) - g(-cos * 0.5, sin * 0.5)) / 1.0;
    const lying = m.person.carry === 'load' ? 0 : clamp(1 - (p[K.py]! - 0.2) / 0.2, 0, 1);
    const upright = m.person.carry === 'load' ? 0 : 1 - lying;
    p[K.lfy]! += clamp(-p[K.lfz]! * ahead + p[K.lfx]! * right, -0.3, 0.3) * upright;
    p[K.rfy]! += clamp(-p[K.rfz]! * ahead + p[K.rfx]! * right, -0.3, 0.3) * upright;
    const solver = this.solvers[nation];
    const hold = m.person.hold;
    if (m.person.atGun && hold?.ground !== undefined) {
      // The gun stands on its legs in front of him, and he reaches for it.
      const mortar = hold.mortar;
      p[K.ws] = 0;
      p[K.wl] = 0;
      p[K.wx] = mortar ? 0 : 0.07;
      p[K.wy] = hold.ground + (mortar ? 0.02 : 0);
      p[K.wz] = mortar ? -0.85 : -0.46;
      p[K.wyaw] = 0;
      if (mortar) { p[K.lw] = 0; p[K.rw] = 0; p[K.lhx] = -0.12; p[K.lhy] = 0.62; p[K.lhz] = -0.62; p[K.rhx] = 0.18; p[K.rhy] = 0.5 + 0.3 * Math.exp(-m.person.sinceShot * 2); p[K.rhz] = -0.6; }
    }
    solver.solve(p, hold);
    euler(this.turnY, (m.heading * 180) / Math.PI, 0, 0);
    if (lying > 0) {
      euler(this.tilt, 0, (Math.atan(ahead) * lying * 180) / Math.PI, (-Math.atan(right) * lying * 180) / Math.PI);
      mul(this.world, this.turnY, this.tilt);
    } else this.world.set(this.turnY);
    const size = scale * (0.965 + 0.07 * ((m.person.luck * 53) % 1));
    solver.at[SLOT_OTHER] = [0, -5, 0];
    const l = m.person.luck;
    const vary = (k: number) => ((l * k) % 1) - 0.5;
    Object.assign(solver.build, { headX: 1 + vary(191) * 0.09, headY: 1 + vary(313) * 0.07, headZ: 1 + vary(417) * 0.07, broad: 1 + vary(537) * 0.10 });
    solver.write(this.bones, row * SLOTS * 12, this.world, x, h, -y, size);
    if (hold) {
      const w = solver.at[SLOT_WEAPON]!;
      const q = apply(solver.turn[SLOT_WEAPON]!, ...hold.muzzle);
      const v = apply(this.world, w[0] + q[0], w[1] + q[1], w[2] + q[2]);
      m.muzzle = [x + v[0] * size, h + v[1] * size, -y + v[2] * size];
    }
  }

  /** How high the crop stands, as far as it hides a man. */
  private crop(x: number, y: number): number {
    const code = this.map.surface[clamp(Math.floor(y), 0, this.map.height - 1) * this.map.width + clamp(Math.floor(x), 0, this.map.width - 1)] ?? 0;
    return { wheat: 0.85, tallGrass: 0.4, crops: 0.25, marsh: 0.4 }[SURFACES[code] as string] ?? 0;
  }
  /** Standing corn hides legs. But never so much that the player loses his man. */
  private cover(x: number, y: number, s: SoldierView): number {
    const deep = this.crop(x, y);
    if (!deep) return -9;
    const tall = s.health === 'down' || s.health === 'dead' || s.posture === 'prone' ? 0.09 : s.posture === 'crouch' ? 0.45 : 0.85;
    return Math.min(deep, tall);
  }

  spots(): Vec2[] {
    return this.seen;
  }
}
