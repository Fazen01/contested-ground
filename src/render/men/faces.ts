import * as THREE from 'three';

/** Twelve faces made by art/men/faces.py: how each point of the common head moves, and how its normal turns. Only the army screen comes close enough. */
export interface Faces { points: number; count: number; scale: number; at: Float32Array; shift: Int16Array; turn: Int8Array }

let known: Promise<Faces> | null = null;
export function loadFaces(): Promise<Faces> {
  known ??= (async () => {
    const answer = await fetch(`${import.meta.env.BASE_URL}models/faces.bin`);
    if (!answer.ok) throw new Error(`Could not load the faces: ${answer.status}`);
    const buffer = await answer.arrayBuffer();
    const size = new DataView(buffer).getUint32(0, true);
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size))) as { points: number; faces: string[]; scale: number };
    const [n, m] = [head.points, head.faces.length];
    const base = 4 + size;
    const at = Float32Array.from(new Int16Array(buffer, base, n * 3), (v) => (v / 32767) * 2);
    return { points: n, count: m, scale: head.scale, at, shift: new Int16Array(buffer, base + n * 6, n * m * 3), turn: new Int8Array(buffer, base + n * 6 + n * m * 6, n * m * 3) };
  })();
  return known;
}

const WIDE = 2048;
/** Straps and hair move with the skin below them. Helmet (8) and coat (3) do not. */
const REACH: Record<number, number> = { 0: 0.03, 1: 0.03, 2: 0.03, 7: 0.02, 11: 0.02 };

/**
 * Gives a model its faces: every point of its head learns from the four nearest points of the common head how it moves. The numbers go into a picture
 * that the shader reads: one line of points for each face, first the shift, then the turn of the normal.
 */
export function fitFaces(g: THREE.BufferGeometry, f: Faces): { value: THREE.DataTexture } {
  const done = g.userData['faces'] as { value: THREE.DataTexture } | undefined;
  if (done) return done;
  const cell = 0.02;
  const grid = new Map<string, number[]>();
  const key = (x: number, y: number, z: number) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  for (let i = 0; i < f.points; i++) {
    const k = key(f.at[i * 3]!, f.at[i * 3 + 1]!, f.at[i * 3 + 2]!);
    const list = grid.get(k);
    if (list) list.push(i);
    else grid.set(k, [i]);
  }
  const place = g.getAttribute('position');
  const part = g.getAttribute('aPart');
  const own = new Float32Array(place.count);
  const near: { i: number[]; w: number[] }[] = [];
  for (let v = 0; v < place.count; v++) {
    const [x, y, z] = [place.getX(v), place.getY(v), place.getZ(v)];
    const reach = REACH[part.getY(v)];
    if (reach === undefined || y < 1.45 || y > 1.74) continue;
    const found: { i: number; d: number }[] = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      for (const i of grid.get(key(x + a * cell, y + b * cell, z + c * cell)) ?? []) found.push({ i, d: Math.hypot(f.at[i * 3]! - x, f.at[i * 3 + 1]! - y, f.at[i * 3 + 2]! - z) });
    }
    found.sort((p, q) => p.d - q.d);
    const best = found.slice(0, 4).filter((p) => p.d < reach);
    if (!best.length) continue;
    const w = best.map((p) => 1 / (p.d + 0.0004) ** 2);
    const sum = w.reduce((p, q) => p + q, 0);
    near.push({ i: best.map((p) => p.i), w: w.map((p) => p / sum) });
    own[v] = near.length;
  }
  const n = near.length;
  const high = Math.ceil((n * f.count * 2) / WIDE);
  const data = new Uint16Array(WIDE * high * 4);
  const half = THREE.DataUtils.toHalfFloat;
  for (let k = 0; k < f.count; k++) near.forEach(({ i, w }, v) => {
    const o = (k * n + v) * 2 * 4;
    for (let c = 0; c < 3; c++) {
      let [s, t] = [0, 0];
      i.forEach((p, j) => { s += f.shift[(k * f.points + p) * 3 + c]! * w[j]!; t += f.turn[(k * f.points + p) * 3 + c]! * w[j]!; });
      // In millimetres, because small numbers lose too much in half precision.
      data[o + c] = half((s / 32767) * f.scale * 1000);
      data[o + 4 + c] = half(t / 63);
    }
  });
  const picture = new THREE.DataTexture(data, WIDE, high, THREE.RGBAFormat, THREE.HalfFloatType);
  picture.needsUpdate = true;
  picture.userData = { points: n };
  g.setAttribute('aFace', new THREE.BufferAttribute(own, 1));
  return (g.userData['faces'] = { value: picture });
}

/** Moves a point of the head. a, b: which two faces, by how much. */
export const FACE_GLSL = /* glsl */ `
in float aFace;
uniform highp sampler2D uFaces;
uniform vec2 uFaceSize;  // points of the head, number of faces
vec3 faceAt(float face, float more) { int k = int((face * uFaceSize.x + aFace - 1.0) * 2.0 + more + 0.5); return texelFetch(uFaces, ivec2(k % ${WIDE}, k / ${WIDE}), 0).xyz; }
void wearFace(inout vec3 p, inout vec3 n, float luck) {
  if (aFace < 0.5) return;
  float a = floor(fract(luck * 13.7) * uFaceSize.y), b = floor(fract(luck * 37.3 + 0.21) * uFaceSize.y);
  p += (faceAt(a, 0.0) * 0.82 + faceAt(b, 0.0) * 0.38) * 0.001;
  n = normalize(n + faceAt(a, 1.0) * 0.82 + faceAt(b, 1.0) * 0.38);
}
`;
