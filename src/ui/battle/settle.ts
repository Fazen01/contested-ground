/**
 * The first frames paint the ground piece by piece and make the graphics card ready. The loading page stays in front for that moment, so the battle
 * opens finished. A slow machine does not wait longer than a second and a half.
 */
export async function settle(): Promise<void> {
  const from = performance.now();
  for (let i = 0; i < 45 && performance.now() - from < 1500; i++) await new Promise((r) => { requestAnimationFrame(r); });
}

/**
 * How far the graphics card has got with its programs, 0 to 1. The first start on a computer can take most of a minute, and nobody should wonder whether
 * anything still happens. Browsers that cannot tell leave the bar as it is. Returns a function that ends the watching.
 */
export function watchCard(canvas: HTMLCanvasElement, tell: (share: number) => void): () => void {
  const programs: { gl: WebGL2RenderingContext; done: number; of: WebGLProgram; ready: boolean }[] = [];
  const real = canvas.getContext.bind(canvas) as (kind: string, o?: unknown) => RenderingContext | null;
  let hooked = false;
  // The renderer makes its context itself, with its own wishes. So the call is let through, and only its programs are noted.
  canvas.getContext = ((kind: string, o?: unknown) => {
    const gl = real(kind, o) as WebGL2RenderingContext | null;
    if (!gl || hooked || kind !== 'webgl2') return gl;
    hooked = true;
    const can = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
    if (!can) return gl;
    const link = gl.linkProgram.bind(gl);
    gl.linkProgram = (p: WebGLProgram) => { link(p); programs.push({ gl, done: can.COMPLETION_STATUS_KHR, of: p, ready: false }); };
    return gl;
  }) as typeof canvas.getContext;
  let best = 0;
  const timer = setInterval(() => {
    for (const p of programs) p.ready ||= Boolean(p.gl.getProgramParameter(p.of, p.done));
    const share = programs.filter((p) => p.ready).length / Math.max(1, programs.length);
    // New programs may join in. The bar never goes back.
    if (programs.length > 4 && share > best) tell((best = share));
  }, 200);
  return () => { clearInterval(timer); Reflect.deleteProperty(canvas, 'getContext'); };
}

/** What has just been written on the page can be seen after this. */
export async function twoPictures(): Promise<void> {
  for (let i = 0; i < 2; i++) await new Promise((r) => { requestAnimationFrame(r); });
}
