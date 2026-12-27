import * as THREE from 'three';

/** Shells for a mortar or a gun, on the way from the rear: three round cases of fibre, strapped to a wooden frame on the back. Same attributes as the weapons, so it is drawn like one. */
export function shellFrame(): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const paint: number[] = [];
  const part: number[] = [];
  const index: number[] = [];
  // Number in the palette of the uniforms.
  const WEB = 12;
  const point = (p: number[], n: number[], mat: number, tint: [number, number, number], open: number): number => {
    pos.push(...p); nor.push(...n); part.push(0, mat); paint.push(...tint, open);
    return pos.length / 3 - 1;
  };
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: number, tint: [number, number, number]) => {
    const faces: [number[], number[][]][] = [
      [[1, 0, 0], [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]], [[-1, 0, 0], [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]]],
      [[0, 1, 0], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]], [[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]],
      [[0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]],
    ];
    for (const [n, corners] of faces) {
      const [a, b, c, d] = corners.map((p) => point(p, n, mat, tint, 0.85)) as [number, number, number, number];
      index.push(a, b, c, a, c, d);
    }
  };
  /** From the bottom to the top: height, radius and tint of each ring. */
  const tube = (cx: number, cz: number, rings: [number, number, [number, number, number]][]) => {
    const sides = 10;
    // It leans back a little at the top.
    const at = (y: number, r: number, a: number) => [cx + Math.cos(a) * r, y, cz + (y - 1.0) * 0.08 + Math.sin(a) * r];
    rings.forEach(([y, r, tint], i) => {
      const next = rings[i + 1];
      if (!next) return;
      const first = pos.length / 3;
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const n = Math.abs(next[0] - y) < 1e-4 ? [0, 1, 0] : [Math.cos(a), 0, Math.sin(a)];
        point(at(y, r, a), n, WEB, tint, 0.9);
        point(at(next[0], next[1], a), n, WEB, tint, 1);
        if (k < sides) { const b = first + k * 2; index.push(b, b + 1, b + 3, b, b + 3, b + 2); }
      }
    });
  };
  for (const x of [-0.15, 0.15]) box(x - 0.022, x + 0.022, 0.98, 1.60, 0.150, 0.175, WEB, [0.44, 0.40, 0.43]);
  for (const y of [1.02, 1.28, 1.54]) box(-0.19, 0.19, y - 0.025, y + 0.025, 0.170, 0.188, WEB, [0.47, 0.43, 0.46]);
  type Tint = [number, number, number];
  const [strap, olive, dark, band, lid]: [Tint, Tint, Tint, Tint, Tint] = [[0.50, 0.48, 0.45], [0.33, 0.34, 0.33], [0.20, 0.20, 0.20], [0.56, 0.48, 0.26], [0.40, 0.40, 0.39]];
  for (const [i, x] of [-0.135, 0, 0.135].entries()) {
    const up = [0.0, 0.03, -0.015][i]!;
    tube(x, 0.255, [[0.99 + up, 0.056, olive], [1.125, 0.056, olive], [1.125, 0.060, strap], [1.155, 0.060, strap], [1.155, 0.056, olive], [1.355, 0.056, olive], [1.355, 0.060, strap], [1.385, 0.060, strap], [1.385, 0.056, olive], [1.44 + up, 0.056, band], [1.48 + up, 0.056, olive], [1.52 + up, 0.063, lid], [1.63 + up, 0.063, lid], [1.63 + up, 0.050, dark], [1.63 + up, 0.044, lid], [1.63 + up, 0.0, lid]]);
  }
  // Two straps around everything, drawn tight over the backs of the cases and down to the frame.
  for (const y of [1.14, 1.37]) {
    const z = 0.255 + (y - 1) * 0.08;
    box(-0.135, 0.135, y - 0.015, y + 0.015, z + 0.056, z + 0.061, WEB, strap);
    for (const x of [-0.196, 0.190]) box(x, x + 0.006, y - 0.015, y + 0.015, 0.18, z + 0.01, WEB, strap);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 2));
  g.setAttribute('aPaint', new THREE.Float32BufferAttribute(paint, 4));
  g.setIndex(index);
  return g;
}
