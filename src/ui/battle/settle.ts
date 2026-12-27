/**
 * The first frames paint the ground piece by piece and make the graphics card ready. The loading page stays in front for that moment, so the battle
 * opens finished. A slow machine does not wait longer than a second and a half.
 */
export async function settle(): Promise<void> {
  const from = performance.now();
  for (let i = 0; i < 45 && performance.now() - from < 1500; i++) await new Promise((r) => { requestAnimationFrame(r); });
}
