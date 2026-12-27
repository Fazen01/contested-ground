import * as THREE from 'three';
import { createRng } from '../../shared/index.ts';

/** Material number of the leaves on a vehicle. */
export const LEAF = 14;
type P = [number, number, number];

/**
 * Branches that the crew has cut and stuck on the hull and the turret against aircraft: hazel, oak and beech, some fresh, some a few days old.
 * Each vehicle shows its own choice of them (the shader reads the number of the bundle from the paint). Returns the shape with the branches added.
 * many: how many bundles there are to choose from. rough: fewer and larger leaves, for looking from further away.
 */
export function withBranches(shape: THREE.BufferGeometry, seed: number, many: number, hatch: P | undefined, rough: boolean): THREE.BufferGeometry {
  const rng = createRng(seed).fork('branches');
  const place = shape.getAttribute('position');
  const normal = shape.getAttribute('normal');
  const part = shape.getAttribute('aPart');
  const paint = shape.getAttribute('aPaint');
  const index = shape.index!;
  // Plates of hull and turret that look up or to the side, above the tracks, by size.
  const plates: { t: number; sum: number }[] = [];
  let sum = 0;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let t = 0; t < index.count; t += 3) {
    const [i, j, k] = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
    const mat = part.getY(i);
    if (part.getX(i) > 1 || mat !== 8 && mat !== 13) continue;
    a.fromBufferAttribute(place, i);
    b.fromBufferAttribute(place, j);
    c.fromBufferAttribute(place, k);
    const y = (a.y + b.y + c.y) / 3;
    if (y < 1.05 || normal.getY(i) < -0.1) continue;
    const size = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;
    if (size < 0.004) continue;
    // Less on flat decks, where the crew walks and the engine breathes.
    sum += size * (normal.getY(i) > 0.8 ? 0.45 : 1.3) * (part.getX(i) === 1 ? 1.5 : 1);
    plates.push({ t, sum });
  }
  if (!plates.length) return shape;
  const [pos, nor, parts, paints, faces]: [number[], number[], number[], number[], number[]] = [[], [], [], [], []];
  const first = place.count;
  const point = (p: THREE.Vector3, n: THREE.Vector3, which: number, col: P, id: number) => {
    pos.push(p.x, p.y, p.z);
    nor.push(Math.round(n.x * 127), Math.round(n.y * 127), Math.round(n.z * 127), LEAF);
    parts.push(which, LEAF);
    paints.push(...col.map((v) => Math.round(Math.min(1, v) * 255)), Math.round(id * 255));
    return first + pos.length / 3 - 1;
  };
  for (let q = 0, tries = 0; q < many && tries < many * 6; tries++) {
    const want = rng.next() * sum;
    const plate = plates.find((v) => v.sum >= want)!;
    const [i, j, k] = [index.getX(plate.t), index.getX(plate.t + 1), index.getX(plate.t + 2)];
    let [u, v] = [rng.next(), rng.next()];
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const at = a.fromBufferAttribute(place, i).clone().multiplyScalar(1 - u - v).addScaledVector(b.fromBufferAttribute(place, j), u).addScaledVector(c.fromBufferAttribute(place, k), v);
    if (hatch && Math.hypot(at.x - hatch[0], at.z - hatch[2]) < 0.75) continue;
    const up = new THREE.Vector3(normal.getX(i), normal.getY(i), normal.getZ(i)).normalize();
    const id = q++ / many;
    // A bundle: several boughs stuck behind the same tool or hook, that fan out along the plate, lifted a little at their ends.
    const lead = new THREE.Vector3(rng.range(-1, 1), rng.range(-0.3, 0.6), rng.range(-1, 1));
    const old = rng.next() ** 2;
    const boughs = rough ? 2 : rng.int(3, 4);
    for (let w = 0; w < boughs; w++) {
      const way = lead.clone().addScaledVector(new THREE.Vector3(rng.range(-1, 1), rng.range(-0.6, 0.6), rng.range(-1, 1)), 0.75);
      way.addScaledVector(up, -way.dot(up)).normalize().addScaledVector(up, rng.range(0.08, 0.5)).normalize();
      const long = rng.range(0.6, 1.3);
      const side = new THREE.Vector3().crossVectors(way, up).normalize();
      const along = (t: number) => at.clone().addScaledVector(way, long * t).addScaledVector(up, 0.03 + 0.12 * Math.sin(t * 3) - 0.16 * t * t);
      const leaves = Math.round((rough ? 13 : 34) * long);
      if (!rough) {
        const bark: P = [0.42, 0.33, 0.33];
        const [s0, s1] = [along(0), along(0.8)];
        const thick = side.clone().multiplyScalar(0.012);
        const p = [s0.clone().add(thick), s0.clone().sub(thick), s1.clone().sub(thick.clone().multiplyScalar(0.4)), s1.clone().add(thick.clone().multiplyScalar(0.4))].map((v) => point(v, up, part.getX(i), bark, id)) as [number, number, number, number];
        faces.push(p[0], p[1], p[2], p[0], p[2], p[3]);
      }
      for (let l = 0; l < leaves; l++) {
        const t = 0.12 + (0.88 * (l + 0.6)) / leaves;
        const s = l % 2 ? 1 : -1;
        // Widest in the middle, where the side twigs are.
        const wide = 0.22 * Math.sin(Math.PI * Math.min(1, t * 0.95)) + 0.03;
        const foot = along(t).addScaledVector(side, s * rng.range(0.1, 1) * wide).addScaledVector(up, rng.range(-0.02, 0.07));
        const out = side.clone().multiplyScalar(s * rng.range(0.2, 1.1)).addScaledVector(way, rng.range(0.3, 1.2)).addScaledVector(up, rng.range(-0.4, 0.45)).normalize();
        const size = rng.range(0.11, 0.18) * (rough ? 1.7 : 1) * (1.1 - 0.3 * t);
        const across = new THREE.Vector3().crossVectors(out, up).normalize().multiplyScalar(size * rng.range(0.26, 0.38));
        const n = new THREE.Vector3().crossVectors(across, out).normalize();
        if (n.dot(up) < 0) n.negate();
        // Leaves let light through, so none of them is black: they all look up a little.
        n.addScaledVector(up, 0.5).add(new THREE.Vector3(0, 0.6, 0)).normalize();
        const tone = rng.range(0.36, 0.60) * (0.82 + 0.24 * t);
        const col: P = [tone * (0.95 + old * 0.42), tone * (1.03 - old * 0.08), tone * (0.95 - old * 0.1)];
        const mid = (at: number) => foot.clone().addScaledVector(out, size * at).addScaledVector(n, -size * 0.06);
        const tip = foot.clone().addScaledVector(out, size);
        if (rough) {
          const p = [foot, mid(0.45).add(across), tip, mid(0.45).sub(across)].map((v) => point(v, n, part.getX(i), col, id)) as [number, number, number, number];
          faces.push(p[0], p[1], p[2], p[0], p[2], p[3]);
        } else {
          // Round at the stalk, drawn out to a point.
          const slim = across.clone().multiplyScalar(0.72);
          const p = [foot, mid(0.26).add(across), mid(0.62).add(slim), tip, mid(0.62).sub(slim), mid(0.26).sub(across)].map((v) => point(v, n, part.getX(i), col, id)) as [number, number, number, number, number, number];
          faces.push(p[0], p[1], p[5], p[1], p[2], p[5], p[2], p[4], p[5], p[2], p[3], p[4]);
        }
      }
    }
  }
  return grown(shape, pos, nor, parts, paints, faces);
}

/** The same shape with more on it. */
function grown(shape: THREE.BufferGeometry, pos: number[], nor: number[], parts: number[], paints: number[], faces: number[]): THREE.BufferGeometry {
  const [place, normal, part, paint, index] = [shape.getAttribute('position'), shape.getAttribute('normal'), shape.getAttribute('aPart'), shape.getAttribute('aPaint'), shape.index!];
  const g = new THREE.BufferGeometry();
  const join = (old: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, more: number[], like: Float32ArrayConstructor | Int8ArrayConstructor | Uint8ArrayConstructor, size: number, normalized: boolean) => {
    const from = (old as THREE.BufferAttribute).array;
    const all = new like(from.length + more.length);
    all.set(from as unknown as ArrayLike<number>);
    all.set(more, from.length);
    return new THREE.BufferAttribute(all, size, normalized);
  };
  g.setAttribute('position', join(place, pos, Float32Array, 3, false));
  g.setAttribute('normal', join(normal, nor, Int8Array, 4, true));
  g.setAttribute('aPart', join(part, parts, Uint8Array, 2, false));
  g.setAttribute('aPaint', join(paint, paints, Uint8Array, 4, true));
  const list = new Uint32Array(index.count + faces.length);
  list.set(index.array as unknown as ArrayLike<number>);
  list.set(faces, index.count);
  g.setIndex(new THREE.BufferAttribute(list, 1));
  return g;
}

/** Material number of the lid that lies on the commander's hatch when it is shut. */
export const LID = 5;
/** A round lid with its hinge and handle on the hatch of the turret (or of the hull). The shader shows it only while the hatch is shut. */
export function withLid(shape: THREE.BufferGeometry, hatch: P, turret: boolean): THREE.BufferGeometry {
  const [pos, nor, parts, paints, faces]: [number[], number[], number[], number[], number[]] = [[], [], [], [], []];
  const first = shape.getAttribute('position').count;
  const [x, y, z] = [hatch[0], hatch[1] + 0.055, hatch[2]];
  const point = (p: P, n: P, tone: number) => {
    pos.push(...p);
    nor.push(...n.map((v) => Math.round(v * 127)), LID);
    parts.push(turret ? 1 : 0, LID);
    paints.push(tone, tone, tone, 255);
    return first + pos.length / 3 - 1;
  };
  const sides = 18;
  const ring = (r: number, h: number, up: number, tone: number) => Array.from({ length: sides }, (_, k) => { const a = (k / sides) * Math.PI * 2; const s = Math.sqrt(1 - up * up); return point([x + Math.cos(a) * r, y + h, z + Math.sin(a) * r], [Math.cos(a) * s, up, Math.sin(a) * s], tone); });
  const rings = [ring(0.285, -0.03, 0.1, 118), ring(0.285, 0.012, 0.5, 146), ring(0.255, 0.034, 0.9, 134), ring(0.10, 0.050, 0.99, 128)];
  for (let l = 0; l + 1 < rings.length; l++) for (let k = 0; k < sides; k++) { const [a, b, c, d] = [rings[l]![k]!, rings[l]![(k + 1) % sides]!, rings[l + 1]![(k + 1) % sides]!, rings[l + 1]![k]!]; faces.push(a, d, c, a, c, b); }
  const mid = point([x, y + 0.052, z], [0, 1, 0], 128);
  for (let k = 0; k < sides; k++) faces.push(rings[3]![k]!, mid, rings[3]![(k + 1) % sides]!);
  /** A small block: hinge and handle. */
  const block = (cx: number, cz: number, w: number, d: number, h: number, tone: number) => {
    const [x0, x1, z0, z1, y0, y1] = [x + cx - w / 2, x + cx + w / 2, z + cz - d / 2, z + cz + d / 2, y, y + h];
    for (const [q, n] of [[[[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0]], [[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1]], [[[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1]], [[[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0]], [[[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0]]] as [P[], P][]) {
      const [a, b, c, e] = q.map((p) => point(p, n, tone)) as [number, number, number, number];
      faces.push(a, b, c, a, c, e);
    }
  };
  block(0, 0.27, 0.20, 0.09, 0.05, 140);
  block(0, -0.12, 0.15, 0.022, 0.085, 120);
  return grown(shape, pos, nor, parts, paints, faces);
}
