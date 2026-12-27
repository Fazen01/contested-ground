import * as THREE from 'three';

/** Reads the model files made by art/men/*.py. Blender's axes are turned into Three.js axes here, once. */
export interface Hold {
  left: V3;
  butt: V3;
  muzzle: V3;
  back?: V3;
  /** Height of the grip above ground when the weapon stands on its own legs. */
  ground?: number;
  rest?: V3;
  pistol?: boolean;
  thrown?: boolean;
  mortar?: boolean;
  /** For tubes that rest on the shoulder: how far above the grip. */
  shoulder?: number;
}
export type V3 = [number, number, number];
export interface Model { levels: THREE.BufferGeometry[]; hold?: Hold }
export interface Skeleton { names: string[]; parent: number[]; at: V3[]; to: V3[]; grips: Record<'l' | 'r', { at: V3; axis: V3; palm: V3 }>; eye: V3 }

interface Level { points: number; triangles: number; pos: number; nor: number; paint: number; bone?: number; weight?: number; index: number; wide: boolean; hold?: Hold }
interface Header {
  scale: number;
  models: Record<string, { levels: Level[] }>;
  bones?: { name: string; parent: number; at: V3; to: V3 }[];
  grips?: Skeleton['grips'];
  eye?: V3;
}

/** Men look along -y in Blender and along -z here. Weapons point along +y there and along -z here. */
const manAxes = (v: V3): V3 => [-v[0], v[2], v[1]];
const thingAxes = (v: V3): V3 => [v[0], v[2], -v[1]];

export async function loadModels(url: string, kind: 'man' | 'thing'): Promise<{ models: Record<string, Model>; skeleton: Skeleton | null }> {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`Could not load ${url}: ${answer.status}`);
  const buffer = await answer.arrayBuffer();
  const size = new DataView(buffer).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size))) as Header;
  const base = 4 + size;
  const turn = kind === 'man' ? manAxes : thingAxes;
  const models: Record<string, Model> = {};
  for (const [name, m] of Object.entries(header.models)) {
    const levels = m.levels.map((l) => {
      const pos = new Int16Array(buffer.slice(base + l.pos, base + l.pos + l.points * 8));
      const nor = new Int8Array(buffer.slice(base + l.nor, base + l.nor + l.points * 4));
      for (const a of [pos, nor]) {
        for (let i = 0; i < l.points; i++) {
          const v = turn([a[i * 4]!, a[i * 4 + 1]!, a[i * 4 + 2]!]);
          a.set(v, i * 4);
        }
      }
      const g = new THREE.BufferGeometry();
      // position = metres / scale, w = optional part. normal: w = material.
      const place = new Float32Array(l.points * 3);
      const part = new Uint8Array(l.points * 2);
      for (let i = 0; i < l.points; i++) {
        for (let k = 0; k < 3; k++) place[i * 3 + k] = (pos[i * 4 + k]! / 32767) * header.scale;
        part[i * 2] = pos[i * 4 + 3]!;
        part[i * 2 + 1] = nor[i * 4 + 3]!;
      }
      g.setAttribute('position', new THREE.BufferAttribute(place, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
      g.setAttribute('aPart', new THREE.BufferAttribute(part, 2, false));
      g.setAttribute('aPaint', new THREE.BufferAttribute(new Uint8Array(buffer, base + l.paint, l.points * 4), 4, true));
      if (l.bone !== undefined && l.weight !== undefined) {
        g.setAttribute('aBone', new THREE.BufferAttribute(new Uint8Array(buffer, base + l.bone, l.points * 4), 4, false));
        g.setAttribute('aWeight', new THREE.BufferAttribute(new Uint8Array(buffer, base + l.weight, l.points * 4), 4, true));
      }
      const from = base + l.index;
      const count = l.triangles * 3;
      g.setIndex(new THREE.BufferAttribute(l.wide ? new Uint32Array(buffer.slice(from, from + count * 4)) : new Uint16Array(buffer.slice(from, from + count * 2)), 1));
      return g;
    });
    const hold = m.levels[0]?.hold;
    models[name] = {
      levels,
      ...(hold ? { hold: Object.fromEntries(Object.entries(hold).map(([k, v]) => [k, Array.isArray(v) && typeof v[0] === 'number' ? turn(v as V3) : v])) as unknown as Hold } : {}),
    };
  }
  const skeleton = header.bones && header.grips && header.eye
    ? {
        names: header.bones.map((b) => b.name), parent: header.bones.map((b) => b.parent), at: header.bones.map((b) => turn(b.at)), to: header.bones.map((b) => turn(b.to)),
        grips: Object.fromEntries((['l', 'r'] as const).map((s) => [s, { at: turn(header.grips![s].at), axis: turn(header.grips![s].axis), palm: turn(header.grips![s].palm) }])) as Skeleton['grips'],
        eye: turn(header.eye),
      }
    : null;
  return { models, skeleton };
}
