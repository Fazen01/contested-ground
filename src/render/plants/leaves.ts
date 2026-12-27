import * as THREE from 'three';
import { hash01 } from '../core/noise.ts';

/** How much of the grain a smaller version keeps: 0 = plain average, 1 = one dot out of four. */
const GRAIN = 0.78;
/** The outline keeps less, or it would look eaten by insects. */
const RAGGED = 0.6;

/**
 * The picture of the leaves with its smaller versions. Plain averages turn a spray of a hundred leaves into one smooth lobe that looks like a single
 * leaf half a metre wide. Here every smaller version keeps light and dark dots next to each other, as a photograph taken from the air would.
 */
export function leafPicture(image: CanvasImageSource & { width: number; height: number }): THREE.Texture {
  const canvas = document.createElement('canvas');
  let [w, h] = [image.width, image.height];
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  // Rows of a texture run from bottom to top.
  ctx.translate(0, h);
  ctx.scale(1, -1);
  ctx.drawImage(image, 0, 0);
  let data = new Uint8Array(ctx.getImageData(0, 0, w, h).data);
  const levels = [{ data, width: w, height: h }];
  while (w > 1 || h > 1) {
    const [w1, h1] = [Math.max(1, w >> 1), Math.max(1, h >> 1)];
    const next = new Uint8Array(w1 * h1 * 4);
    for (let y = 0; y < h1; y++) for (let x = 0; x < w1; x++) {
      const at = [0, 1, 2, 3].map((k) => (Math.min(h - 1, y * 2 + (k >> 1)) * w + Math.min(w - 1, x * 2 + (k & 1))) * 4);
      const alpha = at.map((o) => data[o + 3]!);
      const sum = alpha[0]! + alpha[1]! + alpha[2]! + alpha[3]!;
      // Always the same corner would shift the picture, so it changes from dot to dot without a pattern.
      const pick = Math.floor(hash01(x, y, levels.length) * 4);
      const o = (y * w1 + x) * 4;
      for (let c = 0; c < 3; c++) {
        const mean = sum ? at.reduce((a, q, k) => a + data[q + c]! * alpha[k]!, 0) / sum : data[at[0]! + c]!;
        const own = alpha[pick]! > 40 ? data[at[pick]! + c]! : mean;
        next[o + c] = Math.round(mean + (own - mean) * GRAIN);
      }
      next[o + 3] = Math.round(sum / 4 + (alpha[pick]! - sum / 4) * RAGGED);
    }
    [w, h, data] = [w1, h1, next];
    levels.push({ data, width: w, height: h });
  }
  // A canvas forgets the colour of what cannot be seen. It is taken back from the smaller versions, or leaves would get dark rims.
  for (let l = levels.length - 2; l >= 0; l--) {
    const [fine, rough] = [levels[l]!, levels[l + 1]!];
    for (let y = 0; y < fine.height; y++) for (let x = 0; x < fine.width; x++) {
      const o = (y * fine.width + x) * 4;
      if (fine.data[o + 3]! > 24) continue;
      const q = (Math.min(rough.height - 1, y >> 1) * rough.width + Math.min(rough.width - 1, x >> 1)) * 4;
      for (let c = 0; c < 3; c++) fine.data[o + c] = rough.data[q + c]!;
    }
  }
  const picture = new THREE.DataTexture(levels[0]!.data, levels[0]!.width, levels[0]!.height, THREE.RGBAFormat);
  picture.mipmaps = levels as unknown as typeof picture.mipmaps;
  picture.generateMipmaps = false;
  picture.minFilter = THREE.LinearMipmapLinearFilter;
  picture.magFilter = THREE.LinearFilter;
  picture.anisotropy = 4;
  picture.needsUpdate = true;
  return picture;
}

export async function loadLeaves(): Promise<THREE.Texture> {
  const image = await new THREE.ImageLoader().loadAsync(`${import.meta.env.BASE_URL}textures/leaves.png`);
  return leafPicture(image);
}
