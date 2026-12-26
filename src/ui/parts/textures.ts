/** Paper and cloth made with code once at the start, as images the style sheet can use. */
function tile(size: number, paint: (px: Uint8ClampedArray, noise: (x: number, y: number, cell: number, seed: number) => number) => void): string {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(size, size);
  const rnd = (x: number, y: number, s: number) => {
    let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  /** Repeats at the tile border. */
  const noise = (x: number, y: number, cell: number, seed: number) => {
    const n = size / cell;
    const gx = x / cell;
    const gy = y / cell;
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    const fx = (gx - ix) ** 2 * (3 - 2 * (gx - ix));
    const fy = (gy - iy) ** 2 * (3 - 2 * (gy - iy));
    const at = (a: number, b: number) => rnd(((a % n) + n) % n, ((b % n) + n) % n, seed);
    return (at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx) * (1 - fy) + (at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx) * fy;
  };
  paint(image.data, noise);
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL('image/png');
}

export function installTextures(): void {
  const size = 384;
  const paper = tile(size, (px, noise) => {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const cloud = noise(x, y, 96, 1) * 0.6 + noise(x, y, 32, 2) * 0.4;
        const fibre = noise(x, y, 2, 3) * 0.5 + noise(x, y, 6, 4) * 0.5;
        const dark = Math.max(0, cloud - 0.45) * 0.09 + Math.max(0, fibre - 0.55) * 0.11;
        px.set([70, 66, 40, dark * 255], (y * size + x) * 4);
      }
    }
  });
  const cloth = tile(size, (px, noise) => {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const weave = ((x >> 1) + (y >> 1)) % 2 ? 1 : 0;
        const v = noise(x, y, 128, 5) * 0.05 + noise(x, y, 2, 6) * 0.045 + weave * 0.012;
        px.set([190, 210, 180, v * 255 * 0.75], (y * size + x) * 4);
      }
    }
  });
  const root = document.documentElement.style;
  root.setProperty('--tex-paper', `url(${paper})`);
  root.setProperty('--tex-cloth', `url(${cloth})`);
}
