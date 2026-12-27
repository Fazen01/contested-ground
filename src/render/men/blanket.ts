import * as THREE from 'three';
import { noise01 } from '../core/noise.ts';

/** A blanket over a sleeping man: from the shoulders to the feet, with his hips and knees below it. Same attributes as the weapons, so it is drawn like one. */
export function blanket(): THREE.BufferGeometry {
  const [cols, rows] = [16, 24];
  const pos: number[] = [];
  const paint: number[] = [];
  const index: number[] = [];
  const bump = (x: number, z: number, cx: number, cz: number, rx: number, rz: number) => Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    const v = r / rows;
    const u = (c / cols) * 2 - 1;
    // The edges are never straight, and one corner is pulled up.
    const z = -0.34 + v * 1.42 + (noise01(c * 0.5, v * 3, 1) - 0.5) * 0.10 * (v < 0.1 || v > 0.9 ? 1 : 0.3);
    const x = u * (0.62 + 0.06 * noise01(r * 0.4, 2, 3)) + (noise01(r * 0.35, 5, 2) - 0.5) * 0.14 - 0.10;
    const body = Math.max(0.50 * bump(x, z, 0.0, -0.16, 0.30, 0.46), 0.50 * bump(x, z, 0.0, 0.10, 0.29, 0.28), 0.50 * bump(x, z, -0.20, 0.38, 0.34, 0.34), 0.40 * bump(x, z, 0.10, 0.52, 0.30, 0.46), 0.34 * bump(x, z, -0.10, 0.86, 0.34, 0.36));
    const rim = Math.min(1, (1 - Math.abs(u)) * 5, v * 9, (1 - v) * 9);
    const fold = (noise01(x * 9 + z * 5, z * 3.2, 4) - 0.5) * 0.045 + (noise01(x * 17, z * 7 + x * 5, 6) - 0.5) * 0.016;
    pos.push(x, Math.max(0.012, body * (0.35 + 0.65 * rim) + 0.022 + fold * (0.4 + 0.6 * rim)), z);
    // Hollows between the folds are darker. The last number is the open sky.
    const shade = 0.5 * (0.80 + fold * 3) * (Math.abs(v - 0.9) < 0.025 ? 0.7 : 1);
    paint.push(shade, shade * 0.97, shade * 0.95, Math.min(1, 0.62 + body * 0.9 + fold * 5));
    if (c < cols && r < rows) {
      const a = r * (cols + 1) + c;
      index.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  const n = pos.length / 3;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [0, 12]).flat(), 2));
  g.setAttribute('aPaint', new THREE.Float32BufferAttribute(paint, 4));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
